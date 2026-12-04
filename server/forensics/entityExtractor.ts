import type { ExtractedDetails } from './types.ts';

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'mail.com',
  'yandex.com',
  'gmx.com',
]);

const SUSPICIOUS_TLDS = ['.work', '.xyz', '.top', '.click', '.icu', '.buzz', '.loan', '.gq', '.tk'];

const RESERVED_PLACEHOLDER_TLDS = ['.example', '.test', '.invalid', '.localhost'];
const RESERVED_EXAMPLE_HOSTS = new Set(['localhost', 'example.com', 'example.org', 'example.net']);

export function getDomainClassification(
  hostOrDomain: string
): 'reserved-placeholder' | 'free-webmail' | 'suspicious-tld' | 'unverified-company-formatted' {
  const host = hostOrDomain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .replace(/\.+$/, '');

  if (
    RESERVED_EXAMPLE_HOSTS.has(host) ||
    RESERVED_PLACEHOLDER_TLDS.some((tld) => host.endsWith(tld)) ||
    host.endsWith('.example.com') ||
    host.endsWith('.example.org') ||
    host.endsWith('.example.net')
  ) {
    return 'reserved-placeholder';
  }
  if (FREE_WEBMAIL_DOMAINS.has(host)) {
    return 'free-webmail';
  }
  if (SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))) {
    return 'suspicious-tld';
  }
  return 'unverified-company-formatted';
}

export function isReservedPlaceholderDomain(hostOrDomain: string): boolean {
  return getDomainClassification(hostOrDomain) === 'reserved-placeholder';
}

function cleanPunctuation(value: string): string {
  return value.trim().replace(/^["'(\[]+|[.,;:!?"')\]]+$/g, '').trim();
}

export function normalizeCompanyDedupeKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[.,;:!?'"()]/g, ' ')
    .replace(/\b(inc|incorporated|llc|llp|ltd|limited|corp|corporation|co|company|pvt|plc|gmbh)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NON_EMPLOYER_PRODUCT_NAMES = new Set([
  'internshield',
  'intern shield',
  'workday',
  'greenhouse',
  'lever',
  'ashby',
  'icims',
  'smartrecruiters',
  'handshake',
  'linkedin',
  'indeed',
  'glassdoor',
  'internshala',
  'naukri',
  'whatsapp',
  'telegram',
  'discord',
  'signal',
  'slack',
  'zoom',
  'microsoft teams',
  'google teams',
  'google meet',
  'google forms',
  'google docs',
  'google drive',
  'gmail',
  'outlook',
  'yahoo',
  'github',
  'notion',
  'zelle',
  'venmo',
  'cashapp',
  'cash app',
  'paypal',
  'chatgpt',
  'gemini',
]);

export function isNonEmployerProductName(name: string): boolean {
  const norm = normalizeCompanyDedupeKey(name);
  if (!norm) return true;
  if (NON_EMPLOYER_PRODUCT_NAMES.has(norm)) return true;
  const rawLower = name.trim().toLowerCase();
  if (rawLower.includes('internshield') || rawLower.includes('intern shield')) {
    return true;
  }
  return Array.from(NON_EMPLOYER_PRODUCT_NAMES).some(
    (prod) => norm === prod || norm.startsWith(`${prod} `) || norm.endsWith(` ${prod}`)
  );
}

export function dedupeCompanyNames(items: string[]): string[] {
  const chosen: Array<{ display: string; key: string }> = [];

  for (const raw of items) {
    const cleaned = raw.trim().replace(/[,;:!?]+$/, '').trim();
    if (cleaned.length < 2) continue;
    if (isNonEmployerProductName(cleaned)) continue;
    const key = normalizeCompanyDedupeKey(cleaned);
    if (!key) continue;

    const existingIdx = chosen.findIndex(
      (c) =>
        c.key === key ||
        (key.length >= 5 && c.key.startsWith(`${key} `)) ||
        (c.key.length >= 5 && key.startsWith(`${c.key} `))
    );

    if (existingIdx === -1) {
      chosen.push({ display: cleaned, key });
    } else {
      const existing = chosen[existingIdx];
      // Prefer the fuller corporate form (e.g. "Northstar Systems Inc." over "Northstar Systems"),
      // or if same normalized key, prefer version with proper suffix/period or cleaner casing
      if (
        cleaned.length > existing.display.length &&
        cleaned.toLowerCase().replace(/\./g, '').startsWith(existing.key)
      ) {
        chosen[existingIdx] = { display: cleaned, key };
      }
    }
  }

  return chosen.map((c) => c.display);
}

export function dedupePersonNames(items: string[], companyNames: string[] = []): string[] {
  const companyKeys = new Set(companyNames.map((c) => normalizeCompanyDedupeKey(c)).filter(Boolean));
  const companyRaw = new Set(companyNames.map((c) => c.toLowerCase().replace(/[.,]/g, '').trim()));
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of items) {
    const cleaned = cleanPunctuation(
      raw
        .replace(/^(?:mr|ms|mrs|dr|prof)\.?\s+/i, '')
        .replace(/\s*\([^)]*\)\s*$/g, '')
    );
    if (cleaned.length < 2) continue;
    const norm = cleaned.toLowerCase().replace(/\s+/g, ' ').trim();
    if (companyRaw.has(norm) || companyKeys.has(normalizeCompanyDedupeKey(cleaned))) continue;
    if (/\b(?:systems|technologies|solutions|labs|corp|corporation|inc|llc|ltd|recruiting|portal|workday)\b/i.test(cleaned)) {
      continue;
    }
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(cleaned);
    }
  }

  return out;
}

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const cleaned = item.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function dedupeUrls(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const cleaned = item.trim().replace(/[.,;:!?)]+$/, '');
    if (!cleaned) continue;
    const key = cleaned
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/+$/, '');
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

export function extractMessageDetails(text: string): ExtractedDetails {
  // Emails
  const emailMatches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
  const emailAddresses = unique(emailMatches);

  // Website URLs (including bare reserved/testing hosts like portal.horizon.example, without matching substrings inside hyphenated domains like codebridge-example.com)
  const urlMatches =
    text.match(
      /(?:https?:\/\/|www\.)[^\s<>()"',;]+|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+\/(?:[^\s<>()"',;]*)|(?<![a-zA-Z0-9.-])(?:[a-zA-Z0-9-]+\.)+(?:example|test|invalid|localhost)\b(?!\.[a-zA-Z0-9-])(?=$|[\s/:?#.,;!)>'"])|(?<![a-zA-Z0-9.-])(?:[a-zA-Z0-9-]+\.)*example\.(?:com|org|net)\b(?!\.[a-zA-Z0-9-])(?=$|[\s/:?#.,;!)>'"])/gi
    ) ?? [];
  const websiteUrls = dedupeUrls(
    urlMatches.filter((u) => !emailAddresses.some((e) => e.toLowerCase().includes(u.toLowerCase())))
  );

  // Messaging handles (e.g., @HR_DirectDispatch near Telegram/WhatsApp/Discord)
  const handleMatches = text.match(/(?:^|[\s(])(@[a-zA-Z0-9_]{3,32})\b/g) ?? [];
  const messagingHandles = unique(
    handleMatches
      .map((m) => m.trim().replace(/^\(/, ''))
      .filter((h) => !emailAddresses.some((e) => e.toLowerCase().endsWith(h.toLowerCase())))
  );

  // Heuristic company name extraction (keep full corporate suffix inside capture group 1, single-line only)
  const companyCandidates: string[] = [];
  const companyPatterns = [
    /\b(?:at|from|with|join|for)[ \t]+([A-Z][A-Za-z0-9&.-]*(?:[ \t]+[A-Z][A-Za-z0-9&.-]*){0,3}[ \t]+(?:Systems|Technologies|Tech|Solutions|Labs|Corp|Corporation|Inc\.?|LLC|Ltd\.?|Global|Group|Studio|Studios|Interactive|Software|Digital|Works|Partners)(?:[ \t]+(?:Inc\.?|LLC|Ltd\.?|Corp\.?))?)/g,
    /\b([A-Z][A-Za-z0-9&.-]*(?:[ \t]+[A-Z][A-Za-z0-9&.-]*){0,2}[ \t]+(?:Systems|Technologies|Solutions|Labs|Corp|Inc\.?|LLC|Ltd\.?)(?:[ \t]+(?:Inc\.?|LLC|Ltd\.?))?)/g,
    /(?:Offer|Internship|Recruiting)[ \t]*[—–-]+[ \t]*([A-Z][A-Za-z0-9&.-]+(?:[ \t]+[A-Z][A-Za-z0-9&.-]+){0,3})/g,
  ];
  const NON_COMPANY_TOKENS = new Set([
    'remote',
    'hybrid',
    'onsite',
    'on-site',
    'urgent',
    'immediate',
    'paid',
    'unpaid',
    'summer',
    'fall',
    'spring',
    'winter',
    'software',
    'engineering',
    'engineer',
    'intern',
    'internship',
    'position',
    'role',
    'candidate',
    'team',
    'department',
  ]);

  for (const pattern of companyPatterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (match[1]) {
        const candidate = match[1].replace(/[,;:!?]+$/, '').trim();
        const lowerWords = candidate.toLowerCase().split(/\s+/);
        const allStopwords = lowerWords.every((w) => NON_COMPANY_TOKENS.has(w));
        if (candidate.length >= 3 && candidate.length <= 60 && !allStopwords) {
          companyCandidates.push(candidate);
        }
      }
    }
  }
  const companyNames = dedupeCompanyNames(companyCandidates).slice(0, 5);

  // Heuristic recruiter name extraction (supports newline or inline signoffs, single-line name only)
  const recruiterCandidates: string[] = [];
  const signoffRegex =
    /(?:regards|sincerely|thanks|best|warmly)[ \t]*,?[ \t]*(?:\r?\n+|,[ \t]*|[ \t]+)([A-Z][a-z]+(?:[ \t]+[A-Z][a-z]+){1,2})/g;
  let signMatch: RegExpExecArray | null;
  while ((signMatch = signoffRegex.exec(text)) !== null) {
    if (signMatch[1]) {
      recruiterCandidates.push(signMatch[1].trim());
    }
  }
  const recruiterNames = dedupePersonNames(recruiterCandidates, companyNames).slice(0, 3);

  // Deterministic inconsistencies (never claim external verification!)
  const inconsistencies: string[] = [];

  for (const email of emailAddresses) {
    const domain = email.split('@')[1]?.toLowerCase() ?? '';
    const classification = getDomainClassification(domain);
    if (classification === 'reserved-placeholder') {
      inconsistencies.push(
        `Email address (${email}) uses a reserved placeholder or testing domain (${domain}), which cannot establish recruiter or company identity.`
      );
    } else if (classification === 'free-webmail') {
      inconsistencies.push(
        `Contact uses a public email provider (${email}), which is not by itself evidence of fraud, though it remains an unverified contact address unless independently confirmed.`
      );
    } else if (classification === 'suspicious-tld') {
      inconsistencies.push(
        `Email domain (${domain}) uses a low-cost top-level domain frequently seen in disposable recruitment lures.`
      );
    }
  }

  for (const url of websiteUrls) {
    const classification = getDomainClassification(url);
    if (classification === 'reserved-placeholder') {
      inconsistencies.push(
        `Referenced URL (${url}) uses a reserved placeholder or testing domain, which cannot establish a genuine company website.`
      );
    } else if (classification === 'suspicious-tld') {
      inconsistencies.push(`Referenced URL (${url}) uses an uncommon or high-risk domain suffix.`);
    }
  }

  const nonPlaceholderEmails = emailAddresses.filter((e) => !isReservedPlaceholderDomain(e.split('@')[1] ?? ''));
  if (companyNames.length > 0 && nonPlaceholderEmails.length > 0) {
    const companyToken = companyNames[0].toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
    const matchesCompany = nonPlaceholderEmails.some((email) => {
      const domain = email.split('@')[1]?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
      return companyToken.length >= 4 && domain.includes(companyToken);
    });
    const usesFreeMail = nonPlaceholderEmails.some(
      (e) => getDomainClassification(e.split('@')[1] ?? '') === 'free-webmail'
    );
    if (!matchesCompany && !usesFreeMail && companyToken.length >= 4) {
      inconsistencies.push(
        `Sender email domain does not clearly match the stated organization name (${companyNames[0]}).`
      );
    }
  }

  if (companyNames.length === 0 && emailAddresses.length === 0 && websiteUrls.length === 0) {
    inconsistencies.push(
      'Insufficient company name, official domain, or verifiable recruiter contact details provided in the message.'
    );
  }

  return {
    companyNames,
    recruiterNames,
    emailAddresses,
    websiteUrls,
    messagingHandles,
    inconsistencies: unique(inconsistencies),
  };
}
