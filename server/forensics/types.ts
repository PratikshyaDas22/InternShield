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

export interface RuleFinding {
  ruleId?: string;
  phrase: string;
  categoryKey: CategoryKey;
  weight: number;
  explanation: string;
  recommendation: string;
}

export interface RuleEngineOutput {
  categoryScores: Record<CategoryKey, number>;
  findings: RuleFinding[];
  extractedDetails: ExtractedDetails;
  legitimateContextSignals: number;
}

export interface GeminiCategoryAssessment {
  score: number;
  explanation: string;
  recommendation: string;
}

export interface GeminiEvidenceAssessment {
  phrase: string;
  categoryKey: CategoryKey;
  score: number;
  explanation: string;
  recommendation: string;
}

export interface GeminiAnalysisOutput {
  summary: string;
  companyNames: string[];
  recruiterNames: string[];
  inconsistencies: string[];
  verificationLimitations: string;
  categories: Record<CategoryKey, GeminiCategoryAssessment>;
  evidence: GeminiEvidenceAssessment[];
  safetyRecommendations: string[];
}
