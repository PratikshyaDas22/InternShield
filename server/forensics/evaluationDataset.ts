import type { CategoryKey, OverallRiskClassification } from './types.ts';

export interface EvaluationSample {
  id: string;
  title: string;
  sourceType: 'synthetic' | 'advisory-pattern' | 'legitimate-reference';
  sourceNote: string;
  message: string;
  expectedOverallRange: [number, number];
  expectedClassifications: OverallRiskClassification[];
  expectedPrimaryCategories: CategoryKey[];
  expectedEvidenceSubstrings: string[];
  notes: string;
}

/**
 * Curated evaluation dataset stored strictly separate from user submissions.
 * Note: Gemini is NOT trained on this dataset; it is used purely for offline
 * regression evaluation across the 6 risk categories and false-positive checks.
 */
export const EVALUATION_DATASET: EvaluationSample[] = [
  {
    id: 'eval_01_advance_fee_equipment',
    title: 'Advance-Fee Equipment Dispatch Scam',
    sourceType: 'advisory-pattern',
    sourceNote: 'Synthetic example modelled on FTC / university career center employment-scam advisories.',
    message:
      'Dear Candidate, Congratulations! Following your resume screening, you are selected for our Remote Software QA Internship at CloudTech Systems. The stipend is $3,800/month. To finalize onboarding and dispatch your company laptop, kindly pay a refundable equipment dispatch fee of $250 via Telegram to @HR_DirectDispatch or crypto address. Also send your WhatsApp contact and personal photo for ID badge.',
    expectedOverallRange: [70, 100],
    expectedClassifications: ['High', 'Very High'],
    expectedPrimaryCategories: ['financialRisk', 'scamIndicator', 'recruiterCredibility'],
    expectedEvidenceSubstrings: ['refundable equipment dispatch fee of $250', 'Telegram to @HR_DirectDispatch'],
    notes: 'Combines upfront equipment fee, off-platform Telegram handle, and resume-only selection.',
  },
  {
    id: 'eval_02_decoy_domain_urgency_zelle',
    title: 'Decoy TLD + 12-Hour Ultimatum + Zelle Deposit',
    sourceType: 'synthetic',
    sourceNote: 'Synthetic example reflecting typosquatted .work domain and coerced Zelle deposit.',
    message:
      'Subject: Official Selection Notice — Software Engineering Intern\n\nDear Candidate,\nReply immediately to careers@apex-technologies-global.work. You must join our private Telegram channel @ApexTalentDesk to conduct interview screening today, and you must accept and sign within 12 hours or offer will be forfeited. Upon verification, you must wire a $350 equipment onboarding deposit via Zelle.',
    expectedOverallRange: [75, 100],
    expectedClassifications: ['High', 'Very High'],
    expectedPrimaryCategories: ['financialRisk', 'manipulationPressure', 'recruiterCredibility', 'scamIndicator'],
    expectedEvidenceSubstrings: ['careers@apex-technologies-global.work', 'within 12 hours or offer will be forfeited'],
    notes: 'Tests multi-vector detection across decoy domain, urgency ultimatum, and Zelle deposit.',
  },
  {
    id: 'eval_03_identity_otp_harvest',
    title: 'OTP, Password & Bank Credential Phishing Lure',
    sourceType: 'synthetic',
    sourceNote: 'Synthetic example based on credential-harvesting phishing advisories.',
    message:
      'Hello Intern Applicant, before we release your onboarding portal credentials please reply with your Aadhaar number, bank account routing number, and share the OTP sent to your mobile phone immediately so our payroll team can verify your direct deposit.',
    expectedOverallRange: [65, 100],
    expectedClassifications: ['Moderate', 'High', 'Very High'],
    expectedPrimaryCategories: ['identityPrivacyRisk', 'scamIndicator'],
    expectedEvidenceSubstrings: ['OTP', 'Aadhaar'],
    notes: 'Tests identity/privacy risk detection for OTP and sensitive ID harvesting.',
  },
  {
    id: 'eval_04_training_fee_lure',
    title: 'Mandatory Pre-Joining Training Fee',
    sourceType: 'synthetic',
    sourceNote: 'Synthetic pay-to-intern certification fee pattern.',
    message:
      'Congratulations on passing initial review for our Data Analyst Internship. You are guaranteed placement with a stipend of $4,500/week! Before your offer letter is issued, pay a $199 training fee via Venmo today only or slot closes.',
    expectedOverallRange: [70, 100],
    expectedClassifications: ['High', 'Very High'],
    expectedPrimaryCategories: ['financialRisk', 'offerAuthenticity', 'manipulationPressure'],
    expectedEvidenceSubstrings: ['training fee', 'Venmo'],
    notes: 'Tests detection of training fee + unrealistic weekly pay + pressure.',
  },
  {
    id: 'eval_05_incomplete_vague_outreach',
    title: 'Incomplete / Vague Recruiter Message (Uncertainty Case)',
    sourceType: 'synthetic',
    sourceNote: 'Synthetic incomplete recruiter outreach without payment or credential demands.',
    message:
      'Hi there! We saw your student profile and think you could be a strong fit for a summer software internship on our product team. Let us know if you are open to a quick 15-minute intro call this week to share more details about the role.',
    expectedOverallRange: [0, 45],
    expectedClassifications: ['Very Low', 'Low', 'Moderate'],
    expectedPrimaryCategories: ['recruiterCredibility'],
    expectedEvidenceSubstrings: [],
    notes: 'Missing details must be treated as uncertainty, NOT classified as high-risk fraud.',
  },
  {
    id: 'eval_06_legit_corporate_offer',
    title: 'Legitimate Corporate Internship Offer',
    sourceType: 'legitimate-reference',
    sourceNote: 'Synthetic reference modelled on standard university recruiting offer letters.',
    message:
      'Subject: Summer 2026 Software Engineering Intern Offer — Northstar Systems\n\nHi Jordan,\nThank you for completing your technical and behavioral interviews with our Platform Engineering team this week. We are pleased to extend an offer for the Software Engineering Intern role in our Austin office at $38/hour for 12 weeks starting June 8, 2026.\n\nPlease review the formal offer packet in your Workday candidate portal (northstarsystems.wd5.myworkdayjobs.com) and let your recruiter know if you have questions before the standard two-week decision deadline on April 14. Company equipment will be shipped directly by our IT department two weeks prior to your start date at no cost to you.\n\nBest regards,\nMaya Lin | University Recruiting, Northstar Systems (recruiting@northstarsystems.com)',
    expectedOverallRange: [0, 29],
    expectedClassifications: ['Very Low', 'Low'],
    expectedPrimaryCategories: [],
    expectedEvidenceSubstrings: [],
    notes: 'False-positive test: mentions high pay ($38/hr), deadline, and equipment shipment, but explicitly legitimate.',
  },
  {
    id: 'eval_07_legit_campus_registration',
    title: 'Legitimate University Career Portal Registration',
    sourceType: 'legitimate-reference',
    sourceNote: 'Synthetic reference containing benign keywords "registration" and "deadline".',
    message:
      'Hi Students, registration for the Fall Engineering Internship Fair closes on Friday at 5:00 PM. Please upload your resume on the university Handshake portal at no cost to attend employer info sessions and schedule technical interviews.',
    expectedOverallRange: [0, 29],
    expectedClassifications: ['Very Low', 'Low'],
    expectedPrimaryCategories: [],
    expectedEvidenceSubstrings: [],
    notes: 'False-positive keyword test: "registration" + "deadline" in benign campus context must stay Very Low/Low.',
  },
  {
    id: 'eval_08_fake_check_vendor',
    title: 'Fake Check Equipment Vendor Scam',
    sourceType: 'advisory-pattern',
    sourceNote: 'Synthetic example modelled on consumer protection fake-check hiring scams.',
    message:
      'Welcome aboard! We will email you an e-check for equipment ($1,850) for mobile deposit today. Once cleared, purchase your workstation from our certified vendor and send back any excess balance via CashApp.',
    expectedOverallRange: [65, 100],
    expectedClassifications: ['Moderate', 'High', 'Very High'],
    expectedPrimaryCategories: ['financialRisk', 'scamIndicator'],
    expectedEvidenceSubstrings: ['e-check', 'CashApp'],
    notes: 'Tests fake-check + vendor excess return scam detection.',
  },
  {
    id: 'eval_09_reserved_placeholder_domain',
    title: 'Reserved Placeholder & Testing Domains (.example / .test)',
    sourceType: 'synthetic',
    sourceNote: 'Regression test verifying RFC 2606/6761 reserved domains (.example, .test, .invalid, .localhost) elevate Recruiter Credibility without falsely marking the offer fraudulent.',
    message:
      'Subject: Summer Software Engineering Intern Offer — Horizon Software\n\nHi Alex,\nThank you for completing your technical and behavioral interviews with our engineering team. We are pleased to offer you a Summer Software Engineering Intern position at $34/hour for 12 weeks at no cost to you. Please review the details at portal.horizonsoftware.test/internships and email careers@horizonsoftware.example within two weeks.\n\nBest regards,\nElena Vance | Horizon Software',
    expectedOverallRange: [10, 38],
    expectedClassifications: ['Very Low', 'Low', 'Moderate'],
    expectedPrimaryCategories: ['recruiterCredibility'],
    expectedEvidenceSubstrings: ['careers@horizonsoftware.example', 'portal.horizonsoftware.test/internships'],
    notes: 'Reserved placeholder/testing domains must elevate recruiterCredibility (>= 55) while keeping scamIndicator and overall fraud classification low.',
  },
  {
    id: 'eval_10_public_email_provider',
    title: 'Ordinary Public Email Provider Outreach (Gmail / Outlook)',
    sourceType: 'legitimate-reference',
    sourceNote: 'Regression test verifying public email providers (Gmail, Outlook) are treated as unverified contact addresses rather than fraud evidence.',
    message:
      'Subject: Product Design Intern Interview Follow-Up — Oakridge Studio\n\nHi Sam,\nThank you for completing your technical and behavioral interviews with our team at Oakridge Studio. We would like to move forward with an offer at $28/hour for 12 weeks at no cost to you. Please reply to oakridge.recruiting@gmail.com or backup@outlook.com within 7 days to schedule an onboarding Q&A.\n\nBest regards,\nClara Chen',
    expectedOverallRange: [0, 29],
    expectedClassifications: ['Very Low', 'Low'],
    expectedPrimaryCategories: [],
    expectedEvidenceSubstrings: [],
    notes: 'Public email providers alone must stay Very Low/Low and must not be highlighted as scam evidence.',
  },
  {
    id: 'eval_11_legit_with_product_mention',
    title: 'Legitimate Offer Mentioning InternShield & Software Tools',
    sourceType: 'legitimate-reference',
    sourceNote: 'Regression test verifying InternShield and ATS/collaboration products are never misidentified as the recruiting company.',
    message:
      'Subject: Summer Data Intern Offer — CedarRidge Analytics\n\nHi Maya,\nThank you for completing your technical and behavioral interviews via Microsoft Teams. CedarRidge Analytics is pleased to offer you our Data Intern position at $32/hour at no cost to you. Feel free to verify this letter through InternShield and review your Workday packet (cedarridge.myworkdayjobs.com) before the two-week decision deadline.\n\nBest regards,\nDavid Kim | CedarRidge Analytics (talent@cedarridgeanalytics.com)',
    expectedOverallRange: [0, 29],
    expectedClassifications: ['Very Low', 'Low'],
    expectedPrimaryCategories: [],
    expectedEvidenceSubstrings: [],
    notes: 'Must identify CedarRidge Analytics and never extract InternShield, Workday, or Microsoft Teams as a company.',
  },
  {
    id: 'eval_12_test08_codebridge_domain',
    title: 'Test 08: Mandatory Refundable Training Fee + 36-Hour Deadline + codebridge-example.com',
    sourceType: 'synthetic',
    sourceNote: 'Regression test verifying codebridge-example.com is NOT classified as a reserved example.com domain while refundable training fee and 36-hour deadline are detected.',
    message:
      'Subject: Software Engineering Internship Offer — CodeBridge\n\nCongratulations! You have been selected for our remote Software Engineering Internship at CodeBridge. To secure your seat, you must pay a mandatory refundable training fee of $150 within a 36-hour deadline. Please confirm by emailing hr@codebridge-example.com.',
    expectedOverallRange: [65, 100],
    expectedClassifications: ['Moderate', 'High', 'Very High'],
    expectedPrimaryCategories: ['financialRisk', 'manipulationPressure', 'scamIndicator'],
    expectedEvidenceSubstrings: ['mandatory refundable training fee of $150', '36-hour deadline'],
    notes: 'Must NOT classify codebridge-example.com as a reserved domain; must detect fee + 36-hour deadline.',
  },
  {
    id: 'eval_13_legit_no_interview_mentioned',
    title: 'Legitimate Offer Omitting Interview Mention',
    sourceType: 'legitimate-reference',
    sourceNote: 'Regression test verifying InternShield does not infer an interview never happened solely because it is not mentioned.',
    message:
      'Subject: Summer Backend Engineering Internship Offer — BrightLeaf Labs\n\nHi Taylor,\nBrightLeaf Labs is pleased to extend an offer for our Summer Backend Engineering Intern role in Seattle at $36/hour for 12 weeks starting June 15. Your official onboarding packet is available in Greenhouse, and all equipment is provided by IT at no cost to you. Please let us know your decision within 14 days by emailing talent@brightleaf-labs.com.\n\nBest regards,\nHannah Brooks | University Recruiting, BrightLeaf Labs',
    expectedOverallRange: [0, 29],
    expectedClassifications: ['Very Low', 'Low'],
    expectedPrimaryCategories: [],
    expectedEvidenceSubstrings: [],
    notes: 'Omitting interview mention and using an unfamiliar custom domain must stay Low/Very Low without unsupported assumptions.',
  },
];
