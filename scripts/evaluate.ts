import 'dotenv/config';
import { EVALUATION_DATASET } from '../server/forensics/evaluationDataset.ts';
import { runRuleEngine } from '../server/forensics/ruleEngine.ts';
import { runGeminiAnalysis } from '../server/forensics/geminiAnalyzer.ts';
import {
  calculateOverallScoreFromCategories,
  classifyOverallRisk,
  combineHybridAnalysis,
} from '../server/forensics/scoring.ts';

async function runEvaluation() {
  const useGemini = Boolean(process.env.GEMINI_API_KEY) && process.argv.includes('--hybrid');
  console.log(
    `\nInternShield Evaluation Harness (${useGemini ? 'HYBRID: Rule + Gemini' : 'RULE-ENGINE BASELINE'})\n`
  );

  let passed = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (const sample of EVALUATION_DATASET) {
    const ruleOut = runRuleEngine(sample.message);
    let score = 0;
    let classification = classifyOverallRisk(0);
    let evidencePhrases: string[] = ruleOut.findings.map((f) => f.phrase);
    let combinedCredibility: number | undefined;

    if (useGemini) {
      const geminiOut = await runGeminiAnalysis(sample.message);
      const combined = combineHybridAnalysis(sample.message, ruleOut, geminiOut);
      score = combined.overallScore;
      classification = combined.overallClassification;
      evidencePhrases = combined.evidenceItems.map((e) => e.phrase);
      combinedCredibility = combined.categories.find((c) => c.key === 'recruiterCredibility')?.score;
    } else {
      score = calculateOverallScoreFromCategories(ruleOut.categoryScores);
      classification = classifyOverallRisk(score);
    }

    const [minExp, maxExp] = sample.expectedOverallRange;
    const inRange = score >= minExp && score <= maxExp;
    const isLegitSample = sample.sourceType === 'legitimate-reference';

    if (isLegitSample && score >= 30) falsePositives += 1;
    if (!isLegitSample && sample.expectedOverallRange[0] >= 65 && score < 50) falseNegatives += 1;

    const evidenceMatched = sample.expectedEvidenceSubstrings.every((sub) =>
      evidencePhrases.some((p) => p.toLowerCase().includes(sub.toLowerCase()))
    );

    const credibilityScore = useGemini
      ? combinedCredibility ?? ruleOut.categoryScores.recruiterCredibility
      : ruleOut.categoryScores.recruiterCredibility;
    const credibilityOk =
      sample.id !== 'eval_09_reserved_placeholder_domain' || credibilityScore >= 55;
    const publicEmailOk =
      sample.id !== 'eval_10_public_email_provider' ||
      (score < 30 && ruleOut.categoryScores.scamIndicator < 30 && evidencePhrases.length === 0);
    const extractedCompanies = ruleOut.extractedDetails.companyNames.map((c) => c.toLowerCase());
    const noProductCompanyLeak =
      sample.id !== 'eval_11_legit_with_product_mention' ||
      (!extractedCompanies.some((c) => /internshield|workday|microsoft teams/.test(c)) &&
        extractedCompanies.some((c) => c.includes('cedarridge')));
    const codebridgeNotReservedOk =
      sample.id !== 'eval_12_test08_codebridge_domain' ||
      (!ruleOut.findings.some((f) => f.ruleId === 'cred_reserved_placeholder_domain') &&
        !ruleOut.extractedDetails.inconsistencies.some((i) => /reserved/i.test(i)));
    const noInterviewOmissionOk =
      sample.id !== 'eval_13_legit_no_interview_mentioned' ||
      (score < 30 && ruleOut.findings.length === 0);

    // Verify combineHybridAnalysis score-sync consistency across every sample
    const syntheticGemini = {
      summary: 'Evaluation check.',
      companyNames: ruleOut.extractedDetails.companyNames,
      recruiterNames: ruleOut.extractedDetails.recruiterNames,
      inconsistencies: ruleOut.extractedDetails.inconsistencies,
      verificationLimitations: 'External checks skipped in baseline.',
      categories: {
        scamIndicator: { score: ruleOut.categoryScores.scamIndicator, explanation: 'Check.', recommendation: 'Verify.' },
        manipulationPressure: { score: ruleOut.categoryScores.manipulationPressure, explanation: 'Check.', recommendation: 'Verify.' },
        financialRisk: { score: ruleOut.categoryScores.financialRisk, explanation: 'Check.', recommendation: 'Verify.' },
        identityPrivacyRisk: { score: ruleOut.categoryScores.identityPrivacyRisk, explanation: 'Check.', recommendation: 'Verify.' },
        recruiterCredibility: { score: ruleOut.categoryScores.recruiterCredibility, explanation: 'Check.', recommendation: 'Verify.' },
        offerAuthenticity: { score: ruleOut.categoryScores.offerAuthenticity, explanation: 'Check.', recommendation: 'Verify.' },
      },
      evidence: [],
      safetyRecommendations: [],
    };
    const hybridSynced = combineHybridAnalysis(sample.message, ruleOut, syntheticGemini);
    const catMap = new Map(hybridSynced.categories.map((c) => [c.key, c]));
    const scoresSynced = hybridSynced.evidenceItems.every((ev) => {
      const cat = catMap.get(ev.categoryKey);
      return Boolean(cat) && ev.score === cat!.score && ev.classification === cat!.classification;
    });
    const noAbsoluteNeverPay = !hybridSynced.safetyRecommendations
      .concat(hybridSynced.categories.map((c) => c.recommendation))
      .some((r) => /\bnever\s+(?:pay|deposit)\b/i.test(r));

    const ok =
      inRange &&
      credibilityOk &&
      publicEmailOk &&
      noProductCompanyLeak &&
      codebridgeNotReservedOk &&
      noInterviewOmissionOk &&
      scoresSynced &&
      noAbsoluteNeverPay &&
      (sample.expectedEvidenceSubstrings.length === 0 || evidenceMatched);
    if (ok) passed += 1;

    console.log(
      `[${ok ? 'PASS' : 'WARN'}] ${sample.id} (${sample.sourceType}) => score=${score} (${classification}), credibility=${credibilityScore}, synced=${scoresSynced}, expected=${minExp}-${maxExp}, evidence=${evidencePhrases.length}`
    );
  }

  // Verify Test 5 explanation guards locally (unmentioned interview treated as missing info; "mandatory" alone not treated as manipulation)
  const test5Msg =
    'Dear Candidate, Congratulations on passing initial review for our Data Analyst Internship at Apex Analytics. To finalize your onboarding and cover setup materials, please send a mandatory training fee of $175 to billing@apexanalytics-talent.com.';
  const test5Rule = runRuleEngine(test5Msg);
  const test5Gemini = {
    summary: 'Requests an upfront fee in the absence of a clearly documented interview process.',
    companyNames: ['Apex Analytics'],
    recruiterNames: [],
    inconsistencies: [],
    verificationLimitations: 'External checks skipped.',
    categories: {
      scamIndicator: { score: 78, explanation: 'Upfront fee and unverified email.', recommendation: 'Verify.' },
      manipulationPressure: {
        score: 22,
        explanation: "The use of the word 'mandatory' to describe a payment creates a sense of required action to complete the onboarding process.",
        recommendation: 'Take normal time.',
      },
      financialRisk: { score: 83, explanation: 'Requests a $175 training fee.', recommendation: 'Avoid upfront fee.' },
      identityPrivacyRisk: { score: 12, explanation: 'None.', recommendation: 'Wait.' },
      recruiterCredibility: { score: 45, explanation: 'Unverified email domain.', recommendation: 'Check site.' },
      offerAuthenticity: {
        score: 22,
        explanation: 'The request for a fee for onboarding materials in the absence of a clearly documented interview process is a warning sign regarding the authenticity of the offer.',
        recommendation: 'Review offer terms.',
      },
    },
    evidence: [],
    safetyRecommendations: [
      'Be skeptical of any hiring process that skips standard interview stages and moves directly to payment requests.',
      'Independently search for the company website.',
    ],
  };
  const test5Combined = combineHybridAnalysis(test5Msg, test5Rule, test5Gemini);
  const test5CatMap = new Map(test5Combined.categories.map((c) => [c.key, c]));
  const test5AuthExp = test5CatMap.get('offerAuthenticity')?.explanation ?? '';
  const test5ManipExp = test5CatMap.get('manipulationPressure')?.explanation ?? '';
  const test5GuardsOk =
    !/absence of a clearly documented interview/i.test(test5AuthExp) &&
    /missing information/i.test(test5AuthExp) &&
    !/creates a sense of required action/i.test(test5ManipExp) &&
    /Financial Risk/i.test(test5ManipExp) &&
    !test5Combined.safetyRecommendations.some((r) => /skips standard interview/i.test(r)) &&
    test5CatMap.get('offerAuthenticity')?.score === 13 &&
    test5CatMap.get('manipulationPressure')?.score === 13;

  console.log('\nSummary:');
  console.log(`- Cases within expected range & evidence checks: ${passed}/${EVALUATION_DATASET.length}`);
  console.log(`- Test 5 explanation guards (missing interview info + 'mandatory' not manipulation): ${test5GuardsOk ? 'PASS' : 'FAIL'}`);
  console.log(`- False positives on legitimate references: ${falsePositives}`);
  console.log(`- False negatives on high-risk scams: ${falseNegatives}\n`);
  if (!test5GuardsOk || passed !== EVALUATION_DATASET.length) {
    process.exitCode = 1;
  }
}

runEvaluation().catch((err) => {
  console.error('Evaluation failed:', err);
  process.exit(1);
});
