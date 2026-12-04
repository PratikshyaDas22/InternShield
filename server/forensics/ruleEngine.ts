import { extractMessageDetails, getDomainClassification } from './entityExtractor.ts';
import type { CategoryKey, RuleEngineOutput, RuleFinding } from './types.ts';

interface PatternRule {
  id: string;
  categoryKey: CategoryKey;
  regex: RegExp;
  weight: number;
  explanation: string;
  recommendation: string;
  /** Optional negative context check to avoid false positives on benign phrasing */
  excludeIfContext?: RegExp;
}

const PATTERN_RULES: PatternRule[] = [
  // Financial Risk
  {
    id: 'fin_upfront_fee',
    categoryKey: 'financialRisk',
    regex:
      /(?:mandatory\s+)?(?:refundable\s+)?(?:equipment|laptop|workstation|onboarding|registration|application|training|processing|security|verification|kit)\s+(?:dispatch\s+)?(?:fee|deposit|charge|payment)(?:\s+of\s+(?:\$|₹|rs\.?|inr|usd|eur)?\s*\d+(?:[.,]\d+)?)?|(?:pay|wire|send|transfer|submit|remit)\s+(?:a\s+|an\s+)?(?:mandatory\s+)?(?:refundable\s+)?(?:\$|₹|rs\.?|inr|usd)?\s*\d+[^.!?\n]{0,45}(?:fee|deposit|equipment|onboarding|training|registration)/gi,
    weight: 72,
    explanation:
      'Demanding an upfront fee, security deposit, or training charge before verified onboarding is a primary warning sign of advance-fee recruitment scams—even when described as refundable, because recovery is difficult once funds are sent to an unverified party and legitimate employers generally cover onboarding and training costs directly.',
    recommendation:
      'Avoid sending upfront training, registration, or equipment fees—even when described as refundable—until onboarding is confirmed through official company channels, as funds transferred upfront are hard to recover.',
    excludeIfContext: /\b(?:no\s+fee|zero\s+cost|at\s+no\s+cost\s+to\s+you|free\s+of\s+charge)\b/i,
  },
  {
    id: 'fin_p2p_crypto',
    categoryKey: 'financialRisk',
    regex:
      /(?:pay|wire|send(?:\s+back)?|transfer|deposit)[^.!?\n]{0,105}\b(?:zelle|venmo|cashapp|cash\s+app|crypto(?:\s+address)?|bitcoin|usdt|ethereum|gift\s*card|western\s+union|upi)\b|\b(?:zelle|venmo|cashapp|crypto\s+address|gift\s*card)\b[^.!?\n]{0,45}(?:deposit|fee|pay|send|onboarding)/gi,
    weight: 52,
    explanation:
      'Requesting recruitment payments over irreversible person-to-person rails (Zelle, Venmo, CashApp, crypto, or gift cards) bypasses standard corporate accounting and buyer protections.',
    recommendation:
      'Avoid transferring hiring-related funds via peer-to-peer apps, cryptocurrency, or gift cards, which offer little or no payment recovery protection.',
  },
  {
    id: 'fin_check_deposit',
    categoryKey: 'financialRisk',
    regex:
      /(?:mobile\s+deposit|e-check|echeck|check\s+for\s+(?:equipment|supplies|software))[^!?\n]{0,140}(?:vendor|purchase|send\s+back|excess)/gi,
    weight: 64,
    explanation:
      'Sending a check to buy equipment from a designated vendor is a classic fake-check scam that leaves the victim liable when the check bounces.',
    recommendation:
      'Avoid depositing checks from an unverified recruiter to buy hardware or forward funds to third-party vendors, as bounced checks leave the recipient liable.',
  },

  // Identity & Privacy Risk
  {
    id: 'priv_otp_password',
    categoryKey: 'identityPrivacyRisk',
    regex:
      /(?:share|send|provide|submit|reply\s+with|enter)[^.!?\n]{0,65}\b(?:otp|one[- ]time\s+password|password|pin\s+code|cvv|atm\s+pin|login\s+credentials?)\b/gi,
    weight: 78,
    explanation:
      'Requesting one-time passcodes (OTPs), account passwords, or payment card security codes is a strong warning sign of credential theft.',
    recommendation:
      'Withhold OTPs, passwords, PINs, and login credentials unless you initiate authentication inside a confirmed employer portal.',
  },
  {
    id: 'priv_sensitive_docs',
    categoryKey: 'identityPrivacyRisk',
    regex:
      /(?:send|submit|upload|provide|share|reply\s+with)[^.!?\n]{0,65}\b(?:aadhaar|aadhar|pan\s+card|ssn|social\s+security|passport\s+(?:scan|copy)|bank\s+(?:account|details|routing|statement)|credit\s+card)\b/gi,
    weight: 56,
    explanation:
      'Requesting government ID scans, Aadhaar/SSN numbers, or banking details over informal channels before verified onboarding creates serious identity-theft exposure.',
    recommendation:
      'Wait to share Aadhaar, SSN, passport scans, or banking details until you have independently confirmed the offer inside an official HR onboarding portal.',
    excludeIfContext: /\bdo\s+not\s+(?:paste|share|send)\b/i,
  },
  {
    id: 'priv_photo_request',
    categoryKey: 'identityPrivacyRisk',
    regex:
      /(?:send|share|upload)\s+(?:your\s+)?(?:(?:whatsapp\s+contact\s+and\s+)?personal\s+photo|selfie|headshot)[^.!?\n]{0,40}(?:badge|verification|onboarding|profile)?/gi,
    weight: 30,
    explanation:
      'Collecting personal photos informally prior to verified HR onboarding can expose candidates to impersonation or follow-up phishing.',
    recommendation:
      'Hold personal photographs until they can be uploaded through an authenticated company onboarding system.',
  },

  // Manipulation & Pressure Tactics
  {
    id: 'manip_forfeit_ultimatum',
    categoryKey: 'manipulationPressure',
    regex:
      /(?:must\s+(?:accept(?:\s+and\s+sign)?|sign|pay|reply|confirm)|respond)\s+(?:immediately|within\s+(?:a\s+)?(?:\d{1,2}[- ]hours?|today)|asap)[^.!?\n]{0,45}(?:or\s+(?:offer|slot|position)\s+(?:will\s+be\s+)?(?:forfeited|cancelled|revoked|given\s+to)|before\s+slot\s+closes)/gi,
    weight: 52,
    explanation:
      'Ultra-compressed ultimatums threatening immediate offer forfeiture are designed to pressure candidates into acting before consulting mentors or career centers.',
    recommendation:
      'Request a reasonable written decision window so you have time to verify the role independently before responding to tight ultimatums.',
  },
  {
    id: 'manip_urgent_pay',
    categoryKey: 'manipulationPressure',
    regex:
      /(?:urgent|immediately|today\s+only|within\s+(?:a\s+)?\d{1,2}[- ]hours?|\d{1,2}[- ]hour\s+(?:deadline|window|limit))[^.!?\n]{0,65}(?:pay|payment|deposit|fee|transfer|wire|send\s+details|confirm|slot\s+closes)|(?:pay|payment|deposit|fee|transfer|wire|confirm|respond)[^.!?\n]{0,65}(?:within\s+(?:a\s+)?\d{1,2}[- ]hours?|\d{1,2}[- ]hour\s+(?:deadline|window|limit)|immediately|today\s+only)/gi,
    weight: 54,
    explanation:
      'Combining artificial urgency or tight hour-based deadlines with payment, confirmation, or sensitive data requests is a common pressure tactic.',
    recommendation:
      'Slow down whenever a tight hour-based deadline pressures you to pay or confirm immediately, as legitimate recruiting timelines allow reasonable review.',
  },

  // Recruiter & Company Credibility
  {
    id: 'cred_anonymous_chat_handle',
    categoryKey: 'recruiterCredibility',
    regex:
      /(?:via|join|on|through|message\s+us\s+on)\s+(?:our\s+private\s+)?(?:telegram|whatsapp|signal|discord)\b(?:\s+channel)?[^.!?\n]{0,35}@[a-z0-9_]+/gi,
    weight: 45,
    explanation:
      'Directing applicants to an anonymous chat handle (@username) instead of a verifiable corporate contact makes recruiter identity difficult to confirm.',
    recommendation:
      'Look up the recruiter via the organization’s official website or corporate directory rather than relying on an informal chat handle.',
  },
  {
    id: 'cred_reserved_placeholder_domain',
    categoryKey: 'recruiterCredibility',
    regex:
      /(?:(?<![a-z0-9.-])(?:[a-z0-9._%+-]+@|(?:https?:\/\/|www\.))?(?:[a-z0-9-]+\.)+(?:example|test|invalid|localhost)\b(?!\.[a-z0-9-])(?:\/[^\s<>()"',;]*)?)|(?:(?<![a-z0-9.-])(?:[a-z0-9._%+-]+@|(?:https?:\/\/|www\.))?(?:[a-z0-9-]+\.)*example\.(?:com|org|net)\b(?!\.[a-z0-9-])(?:\/[^\s<>()"',;]*)?)|(?:(?<![a-z0-9.-])(?:[a-z0-9._%+-]+@|https?:\/\/)localhost(?::\d+)?\b(?!\.[a-z0-9-])(?:\/[^\s<>()"',;]*)?)/gi,
    weight: 56,
    explanation:
      'This contact uses a reserved placeholder or testing domain (.example, .test, .invalid, .localhost, or example.com/.org/.net). Placeholder domains cannot establish the recruiter’s or company’s credibility.',
    recommendation:
      'Treat placeholder or testing domains as unverified and locate the organization’s real public website independently to confirm recruiter contact details.',
  },
  {
    id: 'cred_suspicious_domain',
    categoryKey: 'recruiterCredibility',
    regex: /[a-z0-9._%+-]+@[a-z0-9.-]+\.(?:work|xyz|top|click|icu|buzz|tk|gq)\b/gi,
    weight: 52,
    explanation:
      'The message directs replies to an email domain using a non-standard TLD (.work, .xyz, etc.) often used for short-lived decoy recruitment domains.',
    recommendation:
      'Search independently for the company’s established public domain and contact their listed careers team instead of replying to an unfamiliar TLD.',
  },

  // Offer Authenticity & Unrealistic Promises
  {
    id: 'auth_no_interview',
    categoryKey: 'offerAuthenticity',
    regex:
      /(?:selected|hired|approved|offer(?:ed)?|guaranteed\s+(?:placement|internship|job))\s+(?:immediately\s+)?(?:without\s+(?:any\s+|an?\s+)?interview|no\s+interview\s+(?:is\s+)?required|solely\s+on\s+your\s+resume|following\s+your\s+resume\s+screening)|(?:without\s+(?:any\s+|an?\s+)?interview|no\s+interview\s+required)[^.!?\n]{0,40}\b(?:selected|hired|offer|placement)\b|following\s+your\s+resume\s+screening[^.!?\n]{0,30}\byou\s+are\s+selected\b/gi,
    weight: 26,
    explanation:
      'Extending a formal offer while explicitly skipping an interview or assessment can be a concern when combined with other suspicious indicators such as unusual compensation, vague training arrangements, or upfront payment requests.',
    recommendation:
      'Ask for a written job description, team contacts, and clarity on the selection steps before accepting an offer that explicitly skips evaluation.',
  },
  {
    id: 'auth_vague_training',
    categoryKey: 'offerAuthenticity',
    regex:
      /\b(?:guaranteed\s+(?:placement|internship|job\s+offer)|no\s+prior\s+experience\s+(?:or\s+assessment\s+)?needed|training\s+(?:details|arrangements?)\s+(?:will\s+be\s+shared\s+)?(?:later|after\s+(?:payment|deposit|registration))|mandatory\s+(?:pre-joining|paid)\s+training|brief\s+online\s+training\s+(?:with|and)\s+guaranteed\s+(?:role|placement|job))\b/gi,
    weight: 30,
    explanation:
      'Vague training arrangements or guaranteed placement promises without clear role responsibilities or structured assessment are warning signs commonly associated with unverified offers.',
    recommendation:
      'Request a written training syllabus, role scope, and program confirmation from the organization’s careers page before committing.',
  },
  {
    id: 'auth_unrealistic_pay',
    categoryKey: 'offerAuthenticity',
    regex:
      /(?:\$\s*(?:[2-9],?\d{3}|\d{2},?\d{3})\s*(?:\/|\s+per\s+)\s*(?:week|wk)|(?:\$\s*(?:[6-9],?\d{3}|\d{2},?\d{3})\s*(?:\/|\s+per\s+)\s*(?:month|mo))|\$\s*(?:[89]\d|\d{3,})\s*(?:\/|\s+per\s+)\s*(?:hour|hr)|(?:₹|rs\.?|inr)\s*(?:[6-9]\d,?\d{3}|\d,?\d{2},?\d{3})\s*(?:\/|\s+per\s+)\s*(?:month|mo|week)|earn\s+\$\d{3,4}\s*(?:daily|per\s+day)|guaranteed\s+(?:stipend|salary|placement)\s+(?:with\s+a\s+stipend\s+)?of\s+\$?\d+)/gi,
    weight: 44,
    explanation:
      'Promising unusually high intern compensation compared with typical market benchmarks—especially alongside minimal screening or vague training—is a warning sign commonly associated with deceptive offers.',
    recommendation:
      'Benchmark the advertised stipend against standard intern pay ranges and confirm compensation terms in an official written offer letter.',
  },
];

const LEGITIMATE_CONTEXT_PATTERNS: RegExp[] = [
  /\b(?:technical\s+and\s+behavioral\s+interviews?|panel\s+interview|coding\s+assessment|completing\s+your\s+interviews?)\b/i,
  /\b(?:workday|greenhouse|lever|ashby|icims|smartrecruiters|myworkdayjobs\.com|handshake)\b/i,
  /\b(?:at\s+no\s+cost\s+to\s+you|at\s+no\s+cost|no\s+fee|free\s+of\s+charge|we\s+never\s+charge)\b/i,
  /\b(?:two[- ]week\s+decision|7\s+days?|14\s+days?|two\s+weeks?\s+to\s+decide)\b/i,
];

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function runRuleEngine(rawMessage: string): RuleEngineOutput {
  const extractedDetails = extractMessageDetails(rawMessage);
  const findings: RuleFinding[] = [];
  const categoryScores: Record<CategoryKey, number> = {
    scamIndicator: 0,
    manipulationPressure: 0,
    financialRisk: 0,
    identityPrivacyRisk: 0,
    recruiterCredibility: 0,
    offerAuthenticity: 0,
  };

  let legitimateContextSignals = 0;
  for (const legitRegex of LEGITIMATE_CONTEXT_PATTERNS) {
    if (legitRegex.test(rawMessage)) {
      legitimateContextSignals += 1;
    }
  }

  for (const rule of PATTERN_RULES) {
    if (rule.excludeIfContext && rule.excludeIfContext.test(rawMessage)) {
      continue;
    }

    rule.regex.lastIndex = 0;
    const maxMatches = rule.id === 'cred_reserved_placeholder_domain' ? 2 : 1;
    let matchCount = 0;
    let match: RegExpExecArray | null;
    while (matchCount < maxMatches && (match = rule.regex.exec(rawMessage)) !== null) {
      if (match[0]) {
        const matchedPhrase = match[0].trim();
        findings.push({
          ruleId: rule.id,
          phrase: matchedPhrase,
          categoryKey: rule.categoryKey,
          weight: rule.weight,
          explanation: rule.explanation,
          recommendation: rule.recommendation,
        });
        if (matchCount === 0) {
          categoryScores[rule.categoryKey] += rule.weight;
        }
        matchCount += 1;
      }
    }
  }

  const hasReservedPlaceholderDomain = findings.some(
    (f) => f.ruleId === 'cred_reserved_placeholder_domain'
  );
  const onlyCredibilityFindings =
    findings.length > 0 && findings.every((f) => f.categoryKey === 'recruiterCredibility');

  const hasPublicEmailProvider = extractedDetails.emailAddresses.some(
    (e) => getDomainClassification(e.split('@')[1] ?? '') === 'free-webmail'
  );

  // Contextual credibility adjustments (uncertainty & unverified public email vs deception)
  if (extractedDetails.inconsistencies.length > 0 && findings.length > 0) {
    categoryScores.recruiterCredibility += Math.min(20, extractedDetails.inconsistencies.length * 10);
  } else if (hasPublicEmailProvider && findings.length === 0) {
    // Public email provider (Gmail/Outlook/etc.) alone = unverified contact, not evidence of fraud
    categoryScores.recruiterCredibility = Math.max(categoryScores.recruiterCredibility, 24);
  } else if (
    extractedDetails.companyNames.length === 0 &&
    extractedDetails.emailAddresses.length === 0 &&
    extractedDetails.websiteUrls.length === 0
  ) {
    // Missing details alone = mild/moderate uncertainty, never proof of fraud
    categoryScores.recruiterCredibility = Math.max(categoryScores.recruiterCredibility, 32);
  }

  // Context rule: single mild indicator without co-occurring scam markers stays bounded
  const distinctFlaggedCategories = (Object.keys(categoryScores) as CategoryKey[]).filter(
    (k) => k !== 'scamIndicator' && categoryScores[k] >= 25
  ).length;

  const maxNonScamScore = Math.max(
    categoryScores.financialRisk,
    categoryScores.identityPrivacyRisk,
    categoryScores.manipulationPressure,
    categoryScores.recruiterCredibility,
    categoryScores.offerAuthenticity
  );

  // Scam Indicator aggregates co-occurring warning signs or severe advance-fee / OTP hits.
  // If there are zero pattern findings or only a reserved placeholder domain, keep Scam Indicator Low.
  if (findings.length === 0) {
    categoryScores.scamIndicator = 0;
  } else if (onlyCredibilityFindings && hasReservedPlaceholderDomain) {
    categoryScores.scamIndicator = 15;
  } else if (distinctFlaggedCategories >= 3) {
    categoryScores.scamIndicator = Math.max(82, Math.round(maxNonScamScore * 0.95));
  } else if (
    distinctFlaggedCategories === 2 &&
    (categoryScores.financialRisk >= 65 || categoryScores.identityPrivacyRisk >= 65)
  ) {
    categoryScores.scamIndicator = Math.max(84, Math.round(maxNonScamScore * 0.95));
  } else if (distinctFlaggedCategories === 2 || maxNonScamScore >= 60) {
    categoryScores.scamIndicator = Math.max(68, Math.round(maxNonScamScore * 0.85));
  } else if (distinctFlaggedCategories === 1) {
    categoryScores.scamIndicator = Math.round(maxNonScamScore * 0.55);
  }

  // Legitimate context dampening when no high-severity financial/OTP/credential triggers exist
  // (Never suppress reserved placeholder domain credibility risk even when wording is polite.)
  const hasHardRedFlag =
    categoryScores.financialRisk >= 50 || categoryScores.identityPrivacyRisk >= 55;
  if (!hasHardRedFlag && legitimateContextSignals >= 2) {
    (Object.keys(categoryScores) as CategoryKey[]).forEach((key) => {
      if (key === 'recruiterCredibility' && hasReservedPlaceholderDomain) {
        return;
      }
      categoryScores[key] = Math.round(categoryScores[key] * 0.4);
    });
  }

  // Clamp all category scores 0..100
  (Object.keys(categoryScores) as CategoryKey[]).forEach((key) => {
    categoryScores[key] = clampScore(categoryScores[key]);
  });

  return {
    categoryScores,
    findings,
    extractedDetails,
    legitimateContextSignals,
  };
}
