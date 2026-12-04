import {
  dedupeCompanyNames,
  dedupePersonNames,
  getDomainClassification,
} from './entityExtractor.ts';
import type {
  CategoryKey,
  CategoryLevel,
  CategoryResult,
  EvidenceItem,
  ForensicAnalysisResponse,
  GeminiAnalysisOutput,
  RuleEngineOutput,
  OverallRiskClassification,
} from './types.ts';

/**
 * Documented, configurable hybrid scoring specification.
 * Kept strictly separated from UI components for independent calibration & testing.
 */
export const SCORING_CONFIG = {
  methodName: 'Weighted 6-Category Hybrid Blend (40% Rule Engine + 60% Gemini Contextual)',
  ruleWeight: 0.4,
  geminiWeight: 0.6,
  categoryWeights: {
    scamIndicator: 0.22,
    financialRisk: 0.22,
    identityPrivacyRisk: 0.18,
    manipulationPressure: 0.14,
    recruiterCredibility: 0.12,
    offerAuthenticity: 0.12,
  } satisfies Record<CategoryKey, number>,
};

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  scamIndicator: 'Scam Indicator',
  manipulationPressure: 'Manipulation & Pressure Tactics',
  financialRisk: 'Financial Risk',
  identityPrivacyRisk: 'Identity & Privacy Risk',
  recruiterCredibility: 'Recruiter & Company Credibility',
  offerAuthenticity: 'Offer Authenticity & Unrealistic Promises',
};

export const OFFICIAL_DISCLAIMER =
  'InternShield identifies potential warning signs based on the information provided. It cannot guarantee that an offer is genuine or fraudulent. Always verify important recruitment information through official channels.';

export const PRELIMINARY_NOTICE =
  'This score is a preliminary risk indicator based on message patterns and context, not a statistically validated probability of fraud.';

export function classifyOverallRisk(score: number): OverallRiskClassification {
  if (score >= 90) return 'Very High';
  if (score >= 70) return 'High';
  if (score >= 30) return 'Moderate';
  if (score >= 20) return 'Low';
  return 'Very Low';
}

export function classifyCategoryLevel(score: number): CategoryLevel {
  if (score >= 70) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function calculateOverallScoreFromCategories(
  categoryScores: Record<CategoryKey, number>
): number {
  const keys = Object.keys(SCORING_CONFIG.categoryWeights) as CategoryKey[];
  const weightedSum = keys.reduce(
    (acc, k) => acc + categoryScores[k] * SCORING_CONFIG.categoryWeights[k],
    0
  );

  const criticalPeak = Math.max(
    categoryScores.financialRisk,
    categoryScores.identityPrivacyRisk,
    categoryScores.scamIndicator
  );

  if (criticalPeak >= 70) {
    return clamp(Math.max(weightedSum, 0.45 * weightedSum + 0.55 * criticalPeak));
  }
  return clamp(weightedSum);
}

/**
 * Finds the exact verbatim substring inside `sourceText` (exact match first,
 * falling back to case-insensitive lookup while preserving original casing).
 * Returns null if the phrase does not actually exist in `sourceText`.
 */
function resolveExactPhrase(sourceText: string, candidate: string): { start: number; end: number; exact: string } | null {
  const cleaned = candidate.trim().replace(/^["']|["']$/g, '').trim();
  if (cleaned.length < 2) return null;

  let idx = sourceText.indexOf(cleaned);
  if (idx === -1) {
    idx = sourceText.toLowerCase().indexOf(cleaned.toLowerCase());
  }
  if (idx === -1) return null;

  return {
    start: idx,
    end: idx + cleaned.length,
    exact: sourceText.slice(idx, idx + cleaned.length),
  };
}

function defaultRecommendationFor(key: CategoryKey): string {
  switch (key) {
    case 'financialRisk':
      return 'Avoid sending upfront training, registration, or equipment payments—even if labelled refundable—until onboarding is confirmed through verified employer channels, as funds sent upfront are difficult to recover.';
    case 'identityPrivacyRisk':
      return 'Wait to share government IDs, OTPs, or banking records until you are inside an authenticated employer HR portal.';
    case 'manipulationPressure':
      return 'Take time to review the correspondence carefully and seek a reasonable written decision window rather than acting under tight countdown pressure.';
    case 'recruiterCredibility':
      return 'Independently look up the organization’s public careers page or official directory to confirm the sender’s identity and domain.';
    case 'offerAuthenticity':
      return 'Request a written role description, reporting structure, and compensation breakdown to compare against standard internship norms.';
    case 'scamIndicator':
    default:
      return 'Cross-check all key offer details—sender address, job posting, and onboarding steps—against the organization’s official careers site before committing.';
  }
}

function calmLowRecommendationFor(key: CategoryKey, hasPublicEmailProvider: boolean): string {
  switch (key) {
    case 'financialRisk':
      return 'No upfront payment, deposit, or fee demands were detected; maintain standard caution if payment requests arise later.';
    case 'identityPrivacyRisk':
      return 'No sensitive ID, OTP, or banking requests were detected; reserve personal credentials for authenticated employer onboarding.';
    case 'manipulationPressure':
      return 'No urgent countdowns or pressure ultimatums were detected; take normal time to review offer details.';
    case 'recruiterCredibility':
      return hasPublicEmailProvider
        ? 'Confirm the sender’s affiliation through the organization’s official website before sharing personal records, as public webmail addresses cannot confirm identity alone.'
        : 'Confirm sender contact details against the organization’s official directory as a routine precaution.';
    case 'offerAuthenticity':
      return 'Review the written role scope, schedule, and team expectations before formally accepting.';
    case 'scamIndicator':
    default:
      return 'No combined scam indicators were observed; perform routine verification via the organization’s official careers page.';
  }
}

const REC_STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'to',
  'of',
  'in',
  'on',
  'for',
  'with',
  'through',
  'via',
  'before',
  'until',
  'any',
  'your',
  'is',
  'are',
  'be',
  'as',
  'by',
  'that',
  'this',
]);

function extractRecTokens(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !REC_STOPWORDS.has(w));
  return new Set(words);
}

function isNearDuplicateRec(candidate: string, existingList: string[], threshold = 0.52): boolean {
  const normCand = candidate.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
  if (!normCand) return true;
  const candTokens = extractRecTokens(candidate);

  for (const existing of existingList) {
    const normExist = existing.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
    if (normCand === normExist) return true;
    if (normCand.length >= 35 && (normExist.includes(normCand) || normCand.includes(normExist))) {
      return true;
    }
    const existTokens = extractRecTokens(existing);
    if (candTokens.size === 0 || existTokens.size === 0) continue;
    let intersection = 0;
    for (const t of candTokens) {
      if (existTokens.has(t)) intersection += 1;
    }
    const minSize = Math.min(candTokens.size, existTokens.size);
    const union = candTokens.size + existTokens.size - intersection;
    if ((union > 0 && intersection / union >= threshold) || (minSize > 0 && intersection / minSize >= 0.62)) {
      return true;
    }
  }
  return false;
}

function sanitizeCautiousLanguage(text: string, isRecommendation = false): string {
  let out = text
    .replace(
      /\bthis\s+(?:message|offer|email)\s+is\s+(?:definitely\s+)?(?:a\s+)?(?:fraudulent|fake|scam)(?:\s+(?:job|internship))?\s+(?:offer|message|solicitation)\b/gi,
      'this message contains multiple significant warning signs commonly associated with fraudulent recruitment offers'
    )
    .replace(
      /\bthis\s+is\s+(?:definitely\s+)?(?:a\s+)?(?:scam|fraudulent\s+offer)\b/gi,
      'this message shows warning signs commonly associated with recruitment scams'
    )
    .replace(
      /\b(?:genuine|legitimate|real|reputable)\s+(?:internships?|employers?|companies|recruiters?)\s+(?:almost\s+)?always\s+(?:require|conduct|hold)\s+(?:at\s+least\s+one|an?)\s+interviews?[^.]*\./gi,
      'The absence of an interview or assessment can be a concern when combined with other suspicious indicators.'
    )
    .replace(
      /\brecruitment\s+processes\s+(?:almost\s+)?always\s+involve\s+interviews[^.]*\./gi,
      'The absence of an interview can be a warning sign when combined with other suspicious indicators.'
    )
    .replace(
      /\bnever\s+(?:pay|send)\s+(?:money|fees?|deposits?|charges?)\s+(?:to\s+(?:receive|get|secure|obtain)\s+)?(?:an?\s+)?(?:internship|job(?:\s+training)?|training|offer)[^.]*\.?/gi,
      'Avoid paying upfront fees or deposits—even when described as refundable—before confirming the offer through official employer channels, as recovery is difficult once funds are sent.'
    )
    .replace(/\bnever\s+pay\b/gi, (m) => (m[0] === 'N' ? 'Avoid paying' : 'avoid paying'))
    .replace(/\bnever\s+deposit\b/gi, (m) => (m[0] === 'N' ? 'Avoid depositing' : 'avoid depositing'))
    .replace(/\bnever\s+send\b/gi, (m) => (m[0] === 'N' ? 'Avoid sending' : 'avoid sending'))
    .replace(/\bnever\s+wire\b/gi, (m) => (m[0] === 'N' ? 'Avoid wiring' : 'avoid wiring'))
    .replace(/\bnever\s+transfer\b/gi, (m) => (m[0] === 'N' ? 'Avoid transferring' : 'avoid transferring'))
    .replace(/\bnever\s+share\b/gi, (m) => (m[0] === 'N' ? 'Avoid sharing' : 'avoid sharing'))
    .replace(
      /\b(?:is\s+an?\s+)?(?:unregistered|newly\s+registered|not\s+a\s+registered)\s+(?:company\s+)?domain\b/gi,
      'is an unverified domain'
    )
    .replace(/\bAs an AI,\s*I\b/gi, 'InternShield');

  if (!isRecommendation) {
    out = out
      .replace(
        /\b(uses?|from|via|to|with|shows?|provides?|is)\s+(?:an?\s+)?(?:externally\s+)?verified\s+(?:corporate|company|official|business|legitimate|employer|recruitment)\s+(?:email\s+)?(domain|website|portal|address|channel|contact|recruiter)\b/gi,
        '$1 an unverified company-formatted $2'
      )
      .replace(
        /\b(?:the|this|a)\s+(?:externally\s+)?verified\s+(?:corporate|company|official|business)\s+(?:email\s+)?(domain|website|portal|address)\b/gi,
        'an unverified company-formatted $1'
      )
      .replace(
        /\bthe\s+company'?s\s+verified\s+(website|page|career\s+page)\b/gi,
        'the company’s official $1'
      )
      .replace(
        /\b(?:has\s+been|is)\s+externally\s+verified\b/gi,
        'has not been externally verified'
      );
  }
  return out;
}

export function combineHybridAnalysis(
  submittedMessage: string,
  ruleResult: RuleEngineOutput,
  geminiResult: GeminiAnalysisOutput
): ForensicAnalysisResponse {
  // 1. Resolve and deduplicate evidence items without double-counting overlapping spans
  interface SpanCandidate {
    start: number;
    end: number;
    phrase: string;
    categoryKey: CategoryKey;
    score: number;
    explanation: string;
    recommendation: string;
    source: 'rule' | 'gemini' | 'hybrid';
  }

  const candidates: SpanCandidate[] = [];

  for (const rf of ruleResult.findings) {
    const resolved = resolveExactPhrase(submittedMessage, rf.phrase);
    if (!resolved) continue;
    const candidateScore = clamp(Math.max(45, rf.weight * 1.6));
    const overlapping = candidates.find(
      (existing) => !(resolved.end <= existing.start || resolved.start >= existing.end)
    );
    if (overlapping) {
      overlapping.score = clamp(Math.max(overlapping.score, candidateScore));
      continue;
    }
    candidates.push({
      start: resolved.start,
      end: resolved.end,
      phrase: resolved.exact,
      categoryKey: rf.categoryKey,
      score: candidateScore,
      explanation: rf.explanation,
      recommendation: rf.recommendation,
      source: 'rule',
    });
  }

  // Context check: does the message contain any concrete non-platform fraud/risk finding?
  const hasConcreteNonChannelRisk =
    ruleResult.findings.some((f) => f.categoryKey !== 'recruiterCredibility') ||
    ruleResult.categoryScores.financialRisk >= 35 ||
    ruleResult.categoryScores.identityPrivacyRisk >= 35 ||
    ruleResult.categoryScores.manipulationPressure >= 35 ||
    ruleResult.categoryScores.offerAuthenticity >= 35;

  const isStandalonePlatformFalsePositive = (phrase: string, explanation: string, catKey: CategoryKey): boolean => {
    if (hasConcreteNonChannelRisk) return false;
    const combined = `${phrase} ${explanation}`.toLowerCase();
    const mentionsComms =
      /\b(?:whatsapp|telegram|signal|gmail|outlook|hotmail|yahoo|icloud|protonmail|proton\.me|live\.com|messaging|chat|phone)\b/.test(
        combined
      );
    const claimsMonitoringEvasion =
      /(?:avoid|evade|bypass|circumvent)[^.]{0,40}(?:monitoring|oversight|audit|platform|tracking)/i.test(explanation);
    const explicitEvasionInMsg =
      /(?:avoid|bypass|don't\s+tell|off\s+the\s+record|hide\s+from)[^.]{0,30}(?:platform|portal|monitoring)/i.test(
        submittedMessage
      );
    if (claimsMonitoringEvasion && !explicitEvasionInMsg) return true;
    const hasAnonymousChatHandle = /(?:^|[\s(])@[a-z0-9_]{3,}\b(?!\.[a-z]{2,})/i.test(phrase);
    return (
      mentionsComms &&
      (catKey === 'recruiterCredibility' || catKey === 'scamIndicator') &&
      !hasAnonymousChatHandle
    );
  };

  const hasReservedPlaceholderDomain = ruleResult.findings.some(
    (f) => f.ruleId === 'cred_reserved_placeholder_domain'
  );
  const mentionsInterviewTerm =
    /\b(?:interview|screening|assessment|technical\s+test|coding\s+challenge)\b/i.test(
      submittedMessage
    );
  const explicitNoInterviewInRule = ruleResult.findings.some((f) => f.ruleId === 'auth_no_interview');

  const isFalseReservedDomainClaim = (text: string): boolean =>
    !hasReservedPlaceholderDomain &&
    /(?:reserved\s+(?:placeholder|testing|example(?:\.com)?)|placeholder\s+or\s+testing\s+domain|reserved\s+domain)/i.test(
      text
    );

  const INTERVIEW_OMISSION_PATTERN =
    /(?:(?:no|without\s+(?:mentioning\s+)?(?:any|an?)?|absence\s+of|lacks?(?:\s+evidence\s+of)?|skips?)\s+(?:[a-z]+\s+){0,4}(?:interview|assessment|screening)(?:\s+or\s+(?:[a-z]+\s+){0,2}(?:interview|assessment|screening))?(?:s|\s+process|\s+stages?)?)/i;

  const isUnsupportedInterviewAssumption = (text: string): boolean =>
    !mentionsInterviewTerm &&
    !explicitNoInterviewInRule &&
    INTERVIEW_OMISSION_PATTERN.test(text);

  for (const gf of geminiResult.evidence) {
    if (isStandalonePlatformFalsePositive(gf.phrase, gf.explanation, gf.categoryKey)) {
      continue;
    }
    if (gf.categoryKey === 'recruiterCredibility' && isFalseReservedDomainClaim(gf.explanation)) {
      continue;
    }
    if (
      gf.categoryKey === 'offerAuthenticity' &&
      isUnsupportedInterviewAssumption(gf.explanation) &&
      !/salary|stipend|\$|₹|pay|earn|training|guaranteed/i.test(gf.explanation)
    ) {
      continue;
    }

    const resolved = resolveExactPhrase(submittedMessage, gf.phrase);
    if (!resolved) continue;

    // Check if an existing rule span overlaps this span
    const overlapping = candidates.find(
      (existing) => !(resolved.end <= existing.start || resolved.start >= existing.end)
    );
    if (overlapping) {
      // Merge rather than double-count
      overlapping.source = 'hybrid';
      overlapping.score = clamp(Math.max(overlapping.score, gf.score));
      const safeGeminiExplanation =
        gf.explanation &&
        !/(?:avoid|evade|bypass)[^.]{0,30}monitoring/i.test(gf.explanation) &&
        !isFalseReservedDomainClaim(gf.explanation) &&
        !isUnsupportedInterviewAssumption(gf.explanation);
      if (safeGeminiExplanation) {
        overlapping.explanation = gf.explanation;
      }
      if (gf.recommendation && overlapping.categoryKey !== 'financialRisk') {
        overlapping.recommendation = gf.recommendation;
      }
      continue;
    }

    candidates.push({
      start: resolved.start,
      end: resolved.end,
      phrase: resolved.exact,
      categoryKey: gf.categoryKey,
      score: clamp(gf.score),
      explanation: gf.explanation || 'Flagged as a contextual warning sign in this correspondence.',
      recommendation: gf.recommendation || defaultRecommendationFor(gf.categoryKey),
      source: 'gemini',
    });
  }

  // Sort evidence chronologically as it appears in the message and cap at 8 overlays
  candidates.sort((a, b) => a.start - b.start);
  const evidenceItems: EvidenceItem[] = candidates.slice(0, 8).map((c, idx) => ({
    id: idx + 1,
    phrase: c.phrase,
    categoryKey: c.categoryKey,
    categoryName: CATEGORY_LABELS[c.categoryKey],
    score: c.score,
    classification: classifyCategoryLevel(c.score),
    explanation: sanitizeCautiousLanguage(c.explanation),
    recommendation: sanitizeCautiousLanguage(c.recommendation, true),
    source: c.source,
  }));

  // 2. Combine category scores with documented weighting & evidence consistency
  const orderedKeys: CategoryKey[] = [
    'scamIndicator',
    'manipulationPressure',
    'financialRisk',
    'identityPrivacyRisk',
    'recruiterCredibility',
    'offerAuthenticity',
  ];

  const hasPublicEmailProvider = ruleResult.extractedDetails.emailAddresses.some(
    (e) => getDomainClassification(e.split('@')[1] ?? '') === 'free-webmail'
  );
  const onlyPlaceholderCredibility =
    hasReservedPlaceholderDomain &&
    !hasConcreteNonChannelRisk &&
    evidenceItems.every((ev) => ev.categoryKey === 'recruiterCredibility');

  const filteredGeminiInconsistencies = geminiResult.inconsistencies.filter(
    (inc) =>
      !(/(?:avoid|evade|bypass)[^.]{0,40}monitoring/i.test(inc) && !hasConcreteNonChannelRisk) &&
      !isFalseReservedDomainClaim(inc) &&
      !isUnsupportedInterviewAssumption(inc)
  );

  const usedCategoryRecommendations: string[] = [];

  const categories: CategoryResult[] = orderedKeys.map((key) => {
    const ruleScore = ruleResult.categoryScores[key];
    const geminiCat = geminiResult.categories[key];
    const geminiScore = geminiCat.score;

    let blended =
      SCORING_CONFIG.ruleWeight * ruleScore + SCORING_CONFIG.geminiWeight * geminiScore;

    // If deterministic rule engine caught an explicit high-severity pattern (e.g., OTP/advance fee >= 50),
    // prevent contextual dilution below Medium/High threshold.
    if (ruleScore >= 50 && blended < ruleScore * 0.8) {
      blended = Math.max(blended, ruleScore * 0.85);
    }

    // If legitimate signals exist and neither system detected a concrete high-severity pattern, dampen noise
    if (ruleResult.legitimateContextSignals >= 2 && ruleScore < 20 && geminiScore < 35) {
      blended = Math.min(blended, 22);
    }

    let categoryEvidence = evidenceItems
      .filter((ev) => ev.categoryKey === key)
      .map((ev) => ev.phrase);

    // Enforce evidence-to-score consistency so no category claims a high score without supporting evidence:
    if (key === 'scamIndicator') {
      if (evidenceItems.length === 0 || onlyPlaceholderCredibility) {
        // Without concrete scam triggers (or when only a placeholder domain is present), keep Scam Indicator Low
        blended = Math.min(blended, 24);
        categoryEvidence = [];
      } else if (categoryEvidence.length === 0 && blended >= 30) {
        // Scam Indicator is a composite category: populate its supporting evidence with the top flagged scam triggers
        const compositeEvidence = [...evidenceItems]
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .map((ev) => ev.phrase);
        categoryEvidence = compositeEvidence;
      }
    } else if (key === 'recruiterCredibility') {
      const hasInconsistency =
        ruleResult.extractedDetails.inconsistencies.length > 0 ||
        filteredGeminiInconsistencies.length > 0;
      if (hasReservedPlaceholderDomain) {
        blended = Math.max(blended, 58);
      } else if (hasPublicEmailProvider && !hasConcreteNonChannelRisk && categoryEvidence.length === 0) {
        // Public email providers (Gmail/Outlook/etc.) are unverified contact addresses, not fraud evidence
        blended = Math.min(blended, 26);
      } else if (categoryEvidence.length === 0 && ruleScore === 0) {
        // Missing/incomplete info or unfamiliar unverified domain without deception triggers = mild/moderate uncertainty at most, never High
        blended = hasInconsistency ? Math.min(blended, 36) : Math.min(blended, 24);
      } else if (!hasConcreteNonChannelRisk && categoryEvidence.length === 0 && ruleScore <= 35) {
        // Standalone communication channel / missing details cannot elevate Credibility to High fraud
        blended = Math.min(blended, 38);
      }
    } else if (key === 'offerAuthenticity') {
      if (categoryEvidence.length === 0 && ruleScore === 0) {
        blended = Math.min(blended, 22);
      } else {
        // Do not automatically assign High risk simply because an interview was not conducted;
        // require combined indicators (e.g. unrealistic pay, vague training, fee, urgency, or privacy requests).
        const hasOtherAuthSignals =
          ruleResult.findings.some(
            (f) => f.categoryKey === 'offerAuthenticity' && !/interview|resume/i.test(f.phrase)
          ) ||
          categoryEvidence.some((p) => /salary|stipend|\$|₹|pay|earn|training|guaranteed/i.test(p));
        const onlyNoInterviewHit =
          !hasOtherAuthSignals &&
          categoryEvidence.every((p) => /interview|resume|assessment/i.test(p)) &&
          ruleResult.categoryScores.financialRisk < 35 &&
          ruleResult.categoryScores.identityPrivacyRisk < 35 &&
          ruleResult.categoryScores.manipulationPressure < 35;
        if (onlyNoInterviewHit) {
          blended = Math.min(blended, 48);
        }
      }
    } else {
      // Other categories require direct evidence or a matching rule hit to exceed Low (< 25)
      if (categoryEvidence.length === 0 && ruleScore === 0) {
        blended = Math.min(blended, 22);
      }
    }

    const finalCategoryScore = clamp(blended);
    const classification = classifyCategoryLevel(finalCategoryScore);

    // Ensure explanation never contradicts score, uses cautious phrasing, and avoids absolute/unsupported claims
    const ruleFinding = ruleResult.findings.find((f) => f.categoryKey === key);
    const ruleExplanation = ruleFinding?.explanation;
    let explanation =
      finalCategoryScore >= 30 && ruleExplanation && geminiCat.explanation.length < 20
        ? ruleExplanation
        : geminiCat.explanation;

    explanation = sanitizeCautiousLanguage(explanation);

    if (key === 'recruiterCredibility' && !hasReservedPlaceholderDomain && isFalseReservedDomainClaim(explanation)) {
      explanation =
        'The contact address uses an unfamiliar or custom-formatted domain that InternShield cannot verify externally; treat it as unverified until confirmed through official company channels.';
    }

    if (
      key === 'offerAuthenticity' &&
      !mentionsInterviewTerm &&
      !explicitNoInterviewInRule &&
      (isUnsupportedInterviewAssumption(explanation) ||
        (categoryEvidence.length === 0 &&
          ruleScore === 0 &&
          /\b(?:interview|assessment|screening)\b/i.test(explanation)))
    ) {
      if (categoryEvidence.length === 0 && ruleScore === 0) {
        explanation =
          ruleResult.categoryScores.financialRisk >= 50
            ? 'The primary concern in this message is the upfront training or onboarding fee demand, evaluated under Financial Risk. Whether an interview or assessment occurred is not mentioned in the message and is treated as missing information rather than suspicious behaviour.'
            : 'The message does not state whether an interview or assessment occurred, which is treated as missing information rather than evidence of fraud. No explicit unrealistic compensation or guaranteed-placement claims were detected.';
      } else {
        explanation = explanation.replace(
          new RegExp(`[^.]*${INTERVIEW_OMISSION_PATTERN.source}[^.]*\\.?`, 'gi'),
          'Whether an interview occurred is not mentioned in the message (missing information rather than confirmed evidence).'
        );
      }
    }

    if (
      key === 'manipulationPressure' &&
      categoryEvidence.length === 0 &&
      ruleScore === 0 &&
      /\bmandatory\b/i.test(explanation) &&
      !/\b(?:urgent|urgency|deadline|hours?|today\s+only|forfeit|threat|coerc|immediate\s+decision|asap)\b/i.test(
        explanation
      )
    ) {
      explanation =
        'No artificial urgency, deadlines, threats, or coercive pressure to make an immediate decision were detected. A mandatory fee requirement belongs under Financial Risk rather than manipulation pressure.';
    }

    if (
      key === 'recruiterCredibility' &&
      hasReservedPlaceholderDomain &&
      !/(?:placeholder|reserved|testing|\.example|\.test|\.invalid|\.localhost)/i.test(explanation)
    ) {
      explanation =
        ruleExplanation ||
        'The message uses a reserved placeholder or testing domain, which cannot establish the recruiter’s or company’s credibility.';
    }

    if (
      key === 'recruiterCredibility' &&
      hasPublicEmailProvider &&
      !hasConcreteNonChannelRisk &&
      !hasReservedPlaceholderDomain &&
      !/(?:unverified\s+contact|not\s+(?:by\s+itself\s+)?evidence\s+of\s+fraud)/i.test(explanation)
    ) {
      explanation =
        'The message uses a public email provider (such as Gmail or Outlook), which is not by itself evidence of fraud, though it remains an unverified contact address unless independently confirmed.';
    }

    if (onlyPlaceholderCredibility && key === 'scamIndicator') {
      explanation =
        'No direct payment demands, credential-harvesting requests, or coercive pressure tactics were detected; the reserved placeholder domain affects credibility verification rather than confirming active fraud.';
    }

    if (/(?:avoid|evade|bypass)[^.]{0,40}(?:monitoring|oversight)/i.test(explanation) && !hasConcreteNonChannelRisk) {
      explanation =
        'The message mentions an informal communication channel, which by itself is not proof of fraud, though official corporate channels are easier to verify.';
    }

    if (
      key === 'scamIndicator' &&
      finalCategoryScore >= 30 &&
      /(?:no\s+(?:direct\s+)?(?:trigger|scam|warning|specific)|not\s+found|none\s+detected)/i.test(explanation) &&
      categoryEvidence.length > 0
    ) {
      explanation = `Combined warning indicators across the flagged phrases (${categoryEvidence
        .slice(0, 2)
        .map((p) => `"${p}"`)
        .join(', ')}) suggest elevated recruitment risk.`;
    } else if (
      finalCategoryScore < 30 &&
      categoryEvidence.length === 0 &&
      /(?:high\s+risk|strong\s+fraud|scam\s+confirmed)/i.test(explanation)
    ) {
      explanation = 'No direct high-risk warning phrases were detected for this category.';
    }

    // Build tailored, non-repetitive recommendation specific to this category and its evidence
    let recommendation: string;
    if (finalCategoryScore < 30 && categoryEvidence.length === 0) {
      recommendation = calmLowRecommendationFor(key, hasPublicEmailProvider);
    } else {
      const ruleRec = ruleFinding?.recommendation ? sanitizeCautiousLanguage(ruleFinding.recommendation, true) : '';
      const geminiRec = geminiCat.recommendation ? sanitizeCautiousLanguage(geminiCat.recommendation, true) : '';
      const candidateRec =
        key === 'financialRisk' && ruleRec
          ? ruleRec
          : geminiRec || ruleRec || defaultRecommendationFor(key);

      if (isNearDuplicateRec(candidateRec, usedCategoryRecommendations)) {
        const alt =
          ruleRec && !isNearDuplicateRec(ruleRec, usedCategoryRecommendations)
            ? ruleRec
            : defaultRecommendationFor(key);
        recommendation = alt;
      } else {
        recommendation = candidateRec;
      }
    }
    usedCategoryRecommendations.push(recommendation);

    return {
      key,
      name: CATEGORY_LABELS[key],
      score: finalCategoryScore,
      classification,
      evidence: categoryEvidence,
      explanation,
      recommendation,
    };
  });

  // 3. Synchronize evidence item scores/classifications with their parent category score,
  // and calculate overall score consistently from the six category scores
  const categoryByKey = new Map(categories.map((c) => [c.key, c]));
  const syncedEvidenceItems: EvidenceItem[] = evidenceItems.map((ev) => {
    const matchedCategory = categoryByKey.get(ev.categoryKey);
    if (!matchedCategory) return ev;
    return {
      ...ev,
      score: matchedCategory.score,
      classification: matchedCategory.classification,
    };
  });

  const categoryScoreMap = Object.fromEntries(
    categories.map((c) => [c.key, c.score])
  ) as Record<CategoryKey, number>;

  const overallScore = calculateOverallScoreFromCategories(categoryScoreMap);
  const overallClassification = classifyOverallRisk(overallScore);

  // 4. Merge & canonically deduplicate extracted company & recruiter details (only details present in message)
  const mergeUnique = (a: string[], b: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of [...a, ...b]) {
      const cleaned = item.trim();
      if (!cleaned) continue;
      const k = cleaned.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(cleaned);
      }
    }
    return out;
  };

  const inSubmittedMessage = (value: string) =>
    submittedMessage.toLowerCase().includes(value.toLowerCase().replace(/[.,]+$/, ''));

  const companyNames = dedupeCompanyNames([
    ...ruleResult.extractedDetails.companyNames,
    ...geminiResult.companyNames.filter(inSubmittedMessage),
  ]);
  const recruiterNames = dedupePersonNames(
    [
      ...ruleResult.extractedDetails.recruiterNames,
      ...geminiResult.recruiterNames.filter(inSubmittedMessage),
    ],
    companyNames
  );
  const inconsistencies = mergeUnique(
    ruleResult.extractedDetails.inconsistencies,
    filteredGeminiInconsistencies
  ).map((inc) => sanitizeCautiousLanguage(inc));

  const verificationLimitations =
    companyNames.length === 0 &&
    ruleResult.extractedDetails.emailAddresses.length === 0 &&
    ruleResult.extractedDetails.websiteUrls.length === 0
      ? 'Insufficient information to verify recruiter or company credibility. External domain, WHOIS, or registry lookups are not performed by this MVP.'
      : `${sanitizeCautiousLanguage(geminiResult.verificationLimitations)} Note: External company registries, DNS, and domain reputation services were not queried in this MVP.`;

  // 5. Practical, proportionate, non-repetitive safety recommendations
  const safetyRecommendations: string[] = [];
  const categoryRecommendationsList = categories.map((c) => c.recommendation);
  const addSafetyRecIfDistinct = (rawRec: string, allowOverlapWithCategory = false) => {
    const cleaned = sanitizeCautiousLanguage(rawRec, true).trim();
    if (!cleaned) return;
    if (isUnsupportedInterviewAssumption(cleaned)) return;
    if (isNearDuplicateRec(cleaned, safetyRecommendations, 0.55)) return;
    if (!allowOverlapWithCategory && isNearDuplicateRec(cleaned, categoryRecommendationsList, 0.65)) {
      return;
    }
    safetyRecommendations.push(cleaned);
  };

  for (const rec of geminiResult.safetyRecommendations) {
    addSafetyRecIfDistinct(rec, false);
  }
  for (const item of syncedEvidenceItems) {
    if (item.score >= 30 && item.recommendation) {
      addSafetyRecIfDistinct(item.recommendation, false);
    }
  }
  // If high/moderate risk message still needs distinct overall steps, add crisp general steps not duplicating category text
  const generalActionSteps = [
    'Independently look up the company’s official website and careers portal rather than using links or reply addresses solely from the message.',
    'Keep screenshots or copies of correspondence and confirm offer details with a university career center or trusted mentor before sending money or sensitive IDs.',
    'Wait until onboarding is confirmed inside an authenticated employer portal before sharing government IDs, bank accounts, or passcodes.',
  ];
  if (safetyRecommendations.length < 2) {
    for (const step of generalActionSteps) {
      if (safetyRecommendations.length >= 3) break;
      addSafetyRecIfDistinct(step, true);
    }
  }

  let finalSummary = sanitizeCautiousLanguage(geminiResult.summary);
  if (!hasReservedPlaceholderDomain && isFalseReservedDomainClaim(finalSummary)) {
    finalSummary = finalSummary.replace(
      /[^.]*(?:reserved\s+(?:placeholder|testing|example(?:\.com)?)|placeholder\s+or\s+testing\s+domain|reserved\s+domain)[^.]*\.?/gi,
      'Contact domains in the message remain unverified because InternShield performs no external lookup.'
    );
  }
  if (!mentionsInterviewTerm && !explicitNoInterviewInRule && isUnsupportedInterviewAssumption(finalSummary)) {
    finalSummary = finalSummary.replace(
      new RegExp(`[^.]*${INTERVIEW_OMISSION_PATTERN.source}[^.]*\\.?`, 'gi'),
      'The message does not specify whether an interview or assessment occurred.'
    );
  }
  if (
    onlyPlaceholderCredibility &&
    !/(?:placeholder|reserved|testing|\.example|\.test|\.invalid|\.localhost)/i.test(finalSummary)
  ) {
    finalSummary = `${finalSummary} Note: the message relies on a reserved placeholder or testing domain, which cannot establish the recruiter’s or company’s credibility.`;
  }

  return {
    submittedMessage,
    overallScore,
    overallClassification,
    preliminaryNotice: PRELIMINARY_NOTICE,
    summary: finalSummary,
    categories,
    evidenceItems: syncedEvidenceItems,
    safetyRecommendations: safetyRecommendations.slice(0, 5),
    extractedDetails: {
      companyNames,
      recruiterNames,
      emailAddresses: ruleResult.extractedDetails.emailAddresses,
      websiteUrls: ruleResult.extractedDetails.websiteUrls,
      messagingHandles: ruleResult.extractedDetails.messagingHandles,
      inconsistencies,
    },
    verificationLimitations,
    disclaimer: OFFICIAL_DISCLAIMER,
    metadata: {
      scoringMethod: SCORING_CONFIG.methodName,
      processedAt: new Date().toISOString(),
    },
  };
}
