import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createHash } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractMessageDetails } from './server/forensics/entityExtractor.ts';
import { runRuleEngine } from './server/forensics/ruleEngine.ts';
import { runGeminiAnalysis } from './server/forensics/geminiAnalyzer.ts';
import { combineHybridAnalysis } from './server/forensics/scoring.ts';

import {
  buildConfiguredOrigins,
  createApiCorsMiddleware,
  IpConcurrencyLimiter,
  normalizeClientIp,
  resolveTrustProxyHops,
  SlidingWindowRateLimiter,
} from './server/security/requestGuards.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const MAX_MESSAGE_LENGTH = 7000;

// Bounded in-memory sliding-window rate limiter & per-IP concurrency tracker (zero permanent user message storage)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const MAX_TRACKED_IPS = 10_000;
const MAX_CONCURRENT_ANALYSES_PER_IP = 2;

function sendSseEvent(res: Response, eventName: string, payload: unknown) {
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function sanitizeDiagnosticText(text: string): string {
  // Never risk echoing an API key, bearer token, or query key in logs or client messages
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/((?:api[_-]?key|token|secret)\s*[=:]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .slice(0, 300);
}

function parseGeminiErrorDetails(err: unknown): {
  httpStatus?: number;
  apiStatus?: string;
  apiMessage: string;
  networkCode?: string;
} {
  const errObj = err as {
    status?: number;
    code?: string;
    message?: string;
    cause?: { code?: string; message?: string };
  };
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : String(err ?? '');
  let apiStatus: string | undefined;
  let apiMessage = rawMessage;
  let httpStatus = typeof errObj?.status === 'number' ? errObj.status : undefined;

  // @google/genai ApiError often embeds JSON in err.message
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: { code?: number; status?: string; message?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number' && !httpStatus) {
          httpStatus = parsed.error.code;
        }
        if (typeof parsed.error.status === 'string') {
          apiStatus = parsed.error.status;
        }
        if (typeof parsed.error.message === 'string') {
          apiMessage = parsed.error.message;
        }
      }
    } catch {
      // Ignore JSON parse errors on error string
    }
  }

  return {
    httpStatus,
    apiStatus,
    apiMessage: sanitizeDiagnosticText(apiMessage),
    networkCode: errObj?.cause?.code ?? errObj?.code,
  };
}

function mapAnalysisError(err: unknown): { status: number; message: string; diagnostic: string } {
  const details = parseGeminiErrorDetails(err);
  const raw = details.apiMessage;
  const diagnostic = `status=${details.httpStatus ?? 'unknown'} apiStatus=${details.apiStatus ?? 'none'} net=${details.networkCode ?? 'none'} msg=${raw}`;

  if (raw === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 500,
      message: 'The analysis service is currently unavailable due to a server configuration issue.',
      diagnostic,
    };
  }
  if (
    details.httpStatus === 401 ||
    details.httpStatus === 403 ||
    details.apiStatus === 'UNAUTHENTICATED' ||
    details.apiStatus === 'PERMISSION_DENIED' ||
    raw.includes('UNAUTHENTICATED') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid')
  ) {
    return {
      status: 503,
      message: 'The analysis service could not authenticate with the AI provider. Please try again later.',
      diagnostic,
    };
  }
  if (details.httpStatus === 404 || details.apiStatus === 'NOT_FOUND' || raw.includes('NOT_FOUND')) {
    return {
      status: 502,
      message: 'The configured AI analysis model is currently unavailable. Please try again later.',
      diagnostic,
    };
  }
  if (details.httpStatus === 400 || details.apiStatus === 'INVALID_ARGUMENT') {
    return {
      status: 502,
      message: 'The AI analysis service could not process this request. Please try again.',
      diagnostic,
    };
  }
  if (
    details.httpStatus === 429 ||
    details.apiStatus === 'RESOURCE_EXHAUSTED' ||
    raw.includes('RESOURCE_EXHAUSTED')
  ) {
    return {
      status: 429,
      message: 'The analysis service quota or rate limit was reached. Please wait a moment and try again.',
      diagnostic,
    };
  }
  if (raw.includes('GEMINI_REQUEST_TIMEOUT')) {
    return {
      status: 504,
      message: 'The live AI analysis timed out while processing your message. Please try again in a moment.',
      diagnostic,
    };
  }
  if (raw === 'GEMINI_EMPTY_RESPONSE' || raw === 'GEMINI_MALFORMED_JSON') {
    return {
      status: 502,
      message: 'The AI contextual engine returned an incomplete response. Please retry your scan.',
      diagnostic,
    };
  }
  if (
    details.httpStatus === 503 ||
    details.apiStatus === 'UNAVAILABLE' ||
    raw.includes('fetch failed') ||
    Boolean(details.networkCode)
  ) {
    return {
      status: 503,
      message: 'Unable to reach the AI analysis service right now. Please try again in a moment.',
      diagnostic,
    };
  }
  const safeStatus =
    typeof details.httpStatus === 'number' && details.httpStatus >= 400 && details.httpStatus < 600
      ? details.httpStatus
      : 500;
  return {
    status: safeStatus,
    message: 'Live analysis failed due to an unexpected service error. Please try again.',
    diagnostic,
  };
}

export interface CreateAppOptions {
  listen?: boolean;
  analyzer?: typeof runGeminiAnalysis;
  maxRequestsPerWindow?: number;
  maxConcurrentPerIp?: number;
  maxTrackedIps?: number;
  appUrlOverride?: string;
  allowedOriginsOverride?: string;
  trustProxyHopsOverride?: number;
}

export async function createApp(options?: CreateAppOptions) {
  const app = express();
  app.disable('x-powered-by');

  const trustProxyHops =
    typeof options?.trustProxyHopsOverride === 'number'
      ? options.trustProxyHopsOverride
      : resolveTrustProxyHops({
          isProduction,
          kService: process.env.K_SERVICE,
          appletId: process.env.APPLET_ID,
          nginxPort: process.env.NGINX_PORT,
        });
  app.set('trust proxy', trustProxyHops > 0 ? trustProxyHops : false);

  const rateLimiter = new SlidingWindowRateLimiter({
    windowMs: RATE_WINDOW_MS,
    maxRequests: options?.maxRequestsPerWindow ?? RATE_MAX_REQUESTS,
    maxTrackedIps: options?.maxTrackedIps ?? MAX_TRACKED_IPS,
  });
  const concurrencyLimiter = new IpConcurrencyLimiter(
    options?.maxConcurrentPerIp ?? MAX_CONCURRENT_ANALYSES_PER_IP
  );
  const configuredOrigins = buildConfiguredOrigins(
    options?.appUrlOverride ?? process.env.APP_URL,
    options?.allowedOriginsOverride ?? process.env.ALLOWED_ORIGINS
  );
  const analyzeFn = options?.analyzer ?? runGeminiAnalysis;

  const disableHmr =
    process.env.DISABLE_HMR === 'true' ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.APPLET_ID);
  const isAiStudioRuntime = Boolean(process.env.APPLET_ID) || !isProduction;
  const scriptSrc = isAiStudioRuntime ? "'self' https://cdn.jsdelivr.net" : "'self'";
  const connectSrc = isProduction || disableHmr ? "'self'" : "'self' ws: wss:";
  const cspHeader = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://localhost.corp.google.com:26001",
  ].join('; ');

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    res.setHeader('Content-Security-Policy', cspHeader);
    if (isProduction && (req.secure || req.headers['x-forwarded-proto'] === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(
    '/api',
    createApiCorsMiddleware({
      configuredOrigins,
      trustProxyHops,
      localNginxPort: !isProduction ? process.env.NGINX_PORT : undefined,
    })
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const clientIp = normalizeClientIp(req.ip || req.socket.remoteAddress);
    if (rateLimiter.isRateLimited(clientIp)) {
      return res.status(429).json({
        error: 'Too many verification requests. Please wait a minute before scanning another message.',
      });
    }

    if (typeof req.body?.message !== 'string') {
      return res.status(400).json({
        error: 'Please enter an internship or recruitment message to analyse.',
      });
    }

    const rawMessage = req.body.message;
    const trimmed = rawMessage.trim();

    if (!trimmed) {
      return res.status(400).json({
        error: 'Please enter an internship or recruitment message to analyse.',
      });
    }

    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message exceeds the ${MAX_MESSAGE_LENGTH.toLocaleString()}-character limit (${rawMessage.length.toLocaleString()} characters submitted).`,
      });
    }

    const messageHash = createHash('sha256').update(trimmed).digest('hex');
    const slot = concurrencyLimiter.acquire(clientIp, messageHash);
    if (!slot.ok) {
      if (slot.reason === 'duplicate') {
        return res.status(409).json({
          error: 'An analysis for this message is already in progress. Please wait for the active scan to complete.',
        });
      }
      return res.status(429).json({
        error: 'Too many simultaneous verification requests from your connection. Please wait for an active scan to finish.',
      });
    }

    let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
    try {
      const wantsStream = (req.headers.accept ?? '').includes('text/event-stream');
      const requestAbortController = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) {
          requestAbortController.abort();
        }
      });

      if (wantsStream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();
      }

      const emitStage = (step: number, label: string, progress: number) => {
        if (wantsStream && !res.writableEnded) {
          sendSseEvent(res, 'stage', { step, label, progress });
        }
      };

      heartbeatTimer = wantsStream
        ? setInterval(() => {
            if (!res.writableEnded) {
              res.write(': keepalive\n\n');
            }
          }, 4000)
        : undefined;

      try {
        // Stage 1: Initialising Security Protocol
        emitStage(1, 'INITIALISING SECURITY PROTOCOL', 12);

        // Stage 2: Extracting Message Content
        emitStage(2, 'EXTRACTING MESSAGE CONTENT', 25);
        extractMessageDetails(rawMessage);

        // Stage 3: Scanning Suspicious Recruitment Patterns (Rule Engine)
        emitStage(3, 'SCANNING SUSPICIOUS RECRUITMENT PATTERNS', 42);
        const ruleResult = runRuleEngine(rawMessage);

        // Stage 4: Analysing Financial and Privacy Risks (Gemini Contextual Call with controlled retry/fallback)
        emitStage(4, 'ANALYSING FINANCIAL AND PRIVACY RISKS', 58);
        const geminiResult = await analyzeFn(rawMessage, {
          signal: requestAbortController.signal,
          onAttemptUpdate: ({ phase, attempt }) => {
            if (phase === 'primary' && attempt > 1) {
              emitStage(4, 'ANALYSING FINANCIAL AND PRIVACY RISKS', 64);
            } else if (phase === 'fallback') {
              emitStage(4, 'ANALYSING FINANCIAL AND PRIVACY RISKS', attempt === 1 ? 68 : 72);
            }
          },
        });

        // Stage 5: Examining Recruiter and Offer Credibility
        emitStage(5, 'EXAMINING RECRUITER AND OFFER CREDIBILITY', 78);

        // Stage 6: Calculating Risk Indicators (Hybrid Blending & Deduplication)
        emitStage(6, 'CALCULATING RISK INDICATORS', 90);
        const finalReport = combineHybridAnalysis(rawMessage, ruleResult, geminiResult);

        // Stage 7: Preparing Forensic Results
        emitStage(7, 'PREPARING FORENSIC RESULTS', 100);

        if (requestAbortController.signal.aborted || res.writableEnded) {
          return;
        }

        if (wantsStream) {
          sendSseEvent(res, 'result', finalReport);
          return res.end();
        }
        return res.json(finalReport);
      } catch (err: unknown) {
        if (requestAbortController.signal.aborted) {
          if (!res.writableEnded) {
            res.end();
          }
          return;
        }
        const mapped = mapAnalysisError(err);
        // Log only sanitized error diagnostics, never log API keys or user-submitted message text
        console.error(`[/api/analyze] Analysis failed (${mapped.diagnostic})`);

        if (wantsStream) {
          if (!res.writableEnded) {
            sendSseEvent(res, 'error', { error: mapped.message, status: mapped.status });
            return res.end();
          }
          return;
        }
        return res.status(mapped.status).json({ error: mapped.message });
      }
    } finally {
      slot.release();
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
      }
    }
  });

  const httpServer = http.createServer(app);
  // Align Node HTTP timeouts safely within Cloud Run's 300s default execution window
  httpServer.requestTimeout = 180_000;
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;

  const ratePruneTimer = setInterval(() => {
    rateLimiter.pruneExpired();
  }, RATE_WINDOW_MS);
  ratePruneTimer.unref();
  httpServer.on('close', () => {
    clearInterval(ratePruneTimer);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ...(disableHmr ? { ws: false as const, watch: null } : {}),
      },
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-hmr-client-connect',
              enforce: 'post' as const,
              transform(code: string, id: string) {
                if (id.replace(/\\/g, '/').includes('/vite/dist/client/client.mjs')) {
                  return code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled in Cloud Run / AI Studio preview */'
                  );
                }
                return null;
              },
            },
          ]
        : undefined,
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const blockedExactPaths = new Set([
      '/package.json',
      '/package-lock.json',
      '/bun.lock',
      '/bun.lockb',
      '/tsconfig.json',
      '/vite.config.ts',
      '/metadata.json',
      '/server.ts',
    ]);
    const blockedPathPrefixes = ['/server', '/scripts', '/design', '/node_modules'];
    const blockedExtensions = /\.(?:ts|tsx|jsx|map|env|lock|md|ya?ml|toml|sh|log)$/i;

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      let decodedPath = req.path;
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
        return res.status(400).json({ error: 'Invalid request path.' });
      }

      // Deny any dotfile or hidden directory segment (e.g., /.env, /.git/config, /.gitignore)
      if (decodedPath.split('/').some((segment) => segment.startsWith('.') && segment.length > 0)) {
        return res.status(403).json({ error: 'Access denied.' });
      }

      const lowerPath = decodedPath.toLowerCase();
      const isBlockedSrcPath =
        (lowerPath === '/src' || lowerPath.startsWith('/src/')) &&
        !lowerPath.startsWith('/src/assets/');
      if (
        blockedExactPaths.has(lowerPath) ||
        blockedPathPrefixes.some(
          (prefix) => lowerPath === prefix || lowerPath.startsWith(`${prefix}/`)
        ) ||
        isBlockedSrcPath ||
        blockedExtensions.test(lowerPath)
      ) {
        return res.status(404).json({ error: 'Not found.' });
      }

      return next();
    });

    app.use(
      express.static(distDir, {
        dotfiles: 'deny',
        fallthrough: true,
        index: 'index.html',
      })
    );

    // Do not serve SPA index.html for missing static asset files under /assets/*
    app.use('/assets', (_req: Request, res: Response) => {
      return res.status(404).json({ error: 'Asset not found.' });
    });

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }
    const errObj = err as { type?: string; status?: number; statusCode?: number; message?: string };
    const statusCode = errObj?.status ?? errObj?.statusCode;

    if (errObj?.type === 'entity.too.large' || statusCode === 413) {
      return res.status(413).json({
        error: `Request payload exceeds the maximum allowed size. Please keep your message within ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.`,
      });
    }

    if (statusCode === 403) {
      return res.status(403).json({
        error: 'Access denied.',
      });
    }

    if (statusCode === 404) {
      return res.status(404).json({
        error: 'Not found.',
      });
    }

    if (
      errObj?.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && statusCode === 400)
    ) {
      return res.status(400).json({
        error: 'Invalid JSON request body.',
      });
    }

    const safeDiag = sanitizeDiagnosticText(
      typeof errObj?.message === 'string' ? errObj.message : String(err ?? 'Unknown middleware error')
    );
    console.error(`[server] Unhandled middleware error: ${safeDiag}`);

    return res.status(500).json({
      error: 'An unexpected server error occurred. Please try again.',
    });
  });

  if (options?.listen !== false) {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`InternShield server listening on http://0.0.0.0:${PORT}`);
    });
  }

  return { app, httpServer, rateLimiter, concurrencyLimiter, trustProxyHops, configuredOrigins };
}

const isDirectExecution =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  createApp();
}
