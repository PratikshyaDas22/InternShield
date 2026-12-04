export type AppStage = 'landing' | 'verify' | 'scanning' | 'results';

export type CategoryKey =
  | 'scamIndicator'
  | 'manipulationPressure'
  | 'financialRisk'
  | 'identityPrivacyRisk'
  | 'recruiterCredibility'
  | 'offerAuthenticity';

export type CategoryLevel = 'Low' | 'Medium' | 'High';

export type OverallRiskClassification =
  | 'Very Low'
  | 'Low'
  | 'Moderate'
  | 'High'
  | 'Very High';

export interface CategoryResult {
  key: CategoryKey;
  name: string;
  score: number;
  classification: CategoryLevel;
  evidence: string[];
  explanation: string;
  recommendation: string;
}

export interface EvidenceItem {
  id: number;
  phrase: string;
  categoryKey: CategoryKey;
  categoryName: string;
  score: number;
  classification: CategoryLevel;
  explanation: string;
  recommendation: string;
  source: 'rule' | 'gemini' | 'hybrid';
}

export interface ExtractedDetails {
  companyNames: string[];
  recruiterNames: string[];
  emailAddresses: string[];
  websiteUrls: string[];
  messagingHandles: string[];
  inconsistencies: string[];
}

export interface ForensicAnalysisResponse {
  submittedMessage: string;
  overallScore: number;
  overallClassification: OverallRiskClassification;
  preliminaryNotice: string;
  summary: string;
  categories: CategoryResult[];
  evidenceItems: EvidenceItem[];
  safetyRecommendations: string[];
  extractedDetails: ExtractedDetails;
  verificationLimitations: string;
  disclaimer: string;
  metadata: {
    scoringMethod: string;
    processedAt: string;
  };
}

export const SCANNING_STAGES = [
  { step: 1, label: 'INITIALISING SECURITY PROTOCOL' },
  { step: 2, label: 'EXTRACTING MESSAGE CONTENT' },
  { step: 3, label: 'SCANNING SUSPICIOUS RECRUITMENT PATTERNS' },
  { step: 4, label: 'ANALYSING FINANCIAL AND PRIVACY RISKS' },
  { step: 5, label: 'EXAMINING RECRUITER AND OFFER CREDIBILITY' },
  { step: 6, label: 'CALCULATING RISK INDICATORS' },
  { step: 7, label: 'PREPARING FORENSIC RESULTS' },
] as const;
