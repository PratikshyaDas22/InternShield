import { useEffect, useRef, useState } from 'react';
import { ForensicCanvas3D } from './components/ForensicCanvas3D';
import { Header } from './components/Header';
import { LandingStage } from './components/LandingStage';
import { VerifyStage } from './components/VerifyStage';
import { ScanningStage } from './components/ScanningStage';
import { ResultsStage } from './components/ResultsStage';
import type { AppStage, ForensicAnalysisResponse } from './types/forensics';

function isValidForensicResponse(data: unknown): data is ForensicAnalysisResponse {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.submittedMessage === 'string' &&
    typeof obj.overallScore === 'number' &&
    Number.isFinite(obj.overallScore) &&
    typeof obj.overallClassification === 'string' &&
    typeof obj.preliminaryNotice === 'string' &&
    typeof obj.summary === 'string' &&
    Array.isArray(obj.categories) &&
    obj.categories.length === 6 &&
    Array.isArray(obj.evidenceItems) &&
    Array.isArray(obj.safetyRecommendations) &&
    typeof obj.extractedDetails === 'object' &&
    obj.extractedDetails !== null &&
    typeof obj.verificationLimitations === 'string' &&
    typeof obj.disclaimer === 'string'
  );
}

export default function App() {
  const [stage, setStage] = useState<AppStage>('landing');
  const [messageInput, setMessageInput] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<ForensicAnalysisResponse | null>(null);
  const [scanStep, setScanStep] = useState<number>(1);
  const [scanProgress, setScanProgress] = useState<number>(10);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isScanningRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      isScanningRef.current = false;
    };
  }, []);

  const handleNavigate = (nextStage: AppStage) => {
    setStage(nextStage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    isScanningRef.current = false;
    setIsScanning(false);
    setMessageInput('');
    setAnalysisResult(null);
    setScanError(null);
    handleNavigate('landing');
  };

  const handleCancelScan = () => {
    abortControllerRef.current?.abort();
    isScanningRef.current = false;
    setIsScanning(false);
    setScanError(null);
    handleNavigate('verify');
  };

  const runLiveScan = async (textToAnalyze: string) => {
    if (isScanningRef.current) {
      return;
    }
    isScanningRef.current = true;
    setIsScanning(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setScanError(null);
    setScanStep(1);
    setScanProgress(10);
    setStage('scanning');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({ message: textToAnalyze }),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') ?? '';

      if (!response.ok && !contentType.includes('text/event-stream')) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(
          typeof errPayload?.error === 'string'
            ? errPayload.error
            : `Unable to complete analysis (HTTP ${response.status}).`
        );
      }

      // Standard JSON fallback if proxy buffered response
      if (contentType.includes('application/json')) {
        const data: unknown = await response.json();
        if (!isValidForensicResponse(data)) {
          throw new Error('The analysis service returned an incomplete response. Please retry.');
        }
        setAnalysisResult(data);
        setStage('results');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (!response.body) {
        throw new Error('Connection interrupted before receiving analysis data.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedResult = false;

      const processEventBlock = (rawEvent: string) => {
        const lines = rawEvent.split(/\r?\n/);
        let eventType = 'message';
        const dataLines: string[] = [];

        for (const rawLine of lines) {
          const line = rawLine.replace(/\r$/, '');
          if (!line || line.startsWith(':')) continue;
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }

        const dataStr = dataLines.join('\n');
        if (!dataStr) return;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(dataStr) as Record<string, unknown>;
        } catch {
          throw new Error(`Received malformed server stream event (${eventType}). Please retry.`);
        }

        if (eventType === 'stage') {
          if (typeof parsed.step === 'number') setScanStep(parsed.step);
          if (typeof parsed.progress === 'number') setScanProgress(parsed.progress);
        } else if (eventType === 'error') {
          throw new Error(
            typeof parsed.error === 'string'
              ? parsed.error
              : 'Analysis failed while processing the message.'
          );
        } else if (eventType === 'result') {
          if (!isValidForensicResponse(parsed)) {
            throw new Error('The analysis service returned an incomplete result payload. Please retry.');
          }
          receivedResult = true;
          setAnalysisResult(parsed);
          setStage('results');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (value) {
          buffer += decoder.decode(value, { stream: !done });
        } else if (done) {
          buffer += decoder.decode();
        }

        const events = buffer.split(/\r?\n\r?\n/);
        buffer = done ? '' : (events.pop() ?? '');

        for (const rawEvent of events) {
          if (rawEvent.trim()) {
            processEventBlock(rawEvent);
          }
        }

        if (done) break;
      }

      if (!receivedResult && !controller.signal.aborted) {
        throw new Error('The analysis stream ended unexpectedly before results were prepared.');
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Network error while connecting to the InternShield analysis service.';
      setScanError(message);
    } finally {
      if (abortControllerRef.current === controller) {
        isScanningRef.current = false;
        setIsScanning(false);
      }
    }
  };

  // Subtle checked pattern ONLY on Landing and Offer Verification screens
  const showCheckedPattern = stage === 'landing' || stage === 'verify';

  return (
    <div
      className={`min-h-screen flex flex-col justify-between relative text-[#DDE3E8] selection:bg-[#E88800] selection:text-[#120112] ${
        showCheckedPattern ? 'checked-pattern-bg' : ''
      }`}
    >
      <ForensicCanvas3D subtle={stage !== 'landing'} />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Header
          stage={stage}
          onNavigate={handleNavigate}
          onReset={handleReset}
          onCancelScan={handleCancelScan}
        />

        <main className="flex-1 flex flex-col justify-center px-3 sm:px-6 md:px-12 py-8 md:py-12">
          {stage === 'landing' && (
            <LandingStage onStartVerification={() => handleNavigate('verify')} />
          )}

          {stage === 'verify' && (
            <VerifyStage
              message={messageInput}
              onChangeMessage={setMessageInput}
              isSubmitting={isScanning}
              onStartScan={(text) => {
                void runLiveScan(text);
              }}
            />
          )}

          {stage === 'scanning' && (
            <ScanningStage
              currentStep={scanStep}
              progress={scanProgress}
              error={scanError}
              isScanning={isScanning}
              onRetry={() => {
                void runLiveScan(messageInput);
              }}
              onBackToVerify={() => {
                setScanError(null);
                handleNavigate('verify');
              }}
            />
          )}

          {stage === 'results' && analysisResult && (
            <ResultsStage
              result={analysisResult}
              onVerifyAnother={() => handleNavigate('verify')}
            />
          )}
        </main>

        <footer className="w-full py-4 text-center border-t border-[#DDE3E8]/20 bg-[#250821]/90">
          <span className="font-mono text-xs text-[#A5B0B9] tracking-widest uppercase">
            {stage === 'verify'
              ? 'SAFEGUARDING TALENT • PROCESSED VIA GEMINI FOR ANALYSIS'
              : 'INTERNSHIELD • Recruitment Risk Analysis'}
          </span>
        </footer>
      </div>
    </div>
  );
}
