export type WCAGLevel = 'A' | 'AA' | 'AAA';
export type WCAGPrinciple = 'Perceivable' | 'Operable' | 'Understandable' | 'Robust';
export type IssueImpact = 'critical' | 'serious' | 'moderate' | 'minor';
export type ViolationStatus = 'failed' | 'manual_review' | 'passed' | 'not_applicable' | 'could_not_determine';
export type ScanStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

export interface WCAGCriterion {
  id: string; // e.g. "1.1.1"
  num: string;
  name: string; // e.g. "Non-text Content"
  level: WCAGLevel;
  principle: WCAGPrinciple;
  url: string;
  description: string;
}

export interface AIRemediation {
  explanation: string;
  whyItMatters: string;
  recommendedFix: string;
  correctedCode: string;
  verificationSteps: string[];
}

export interface ViolationItem {
  id: string;
  scanPageId?: string;
  pageUrl: string;
  ruleId: string;
  wcagCriterion: string; // "1.1.1 Non-text Content"
  wcagLevel: WCAGLevel;
  principle: WCAGPrinciple;
  impact: IssueImpact;
  status: ViolationStatus;
  description: string;
  help?: string;
  helpUrl?: string;
  html?: string;
  target?: string;
  failureSummary?: string;
  explanation?: string;
  whyItMatters?: string;
  correctedCode?: string;
  verification?: string;
  screenshotPath?: string;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  createdAt?: string;
}

export interface ScannedPageItem {
  id: string;
  url: string;
  depth: number;
  title: string;
  statusCode: number;
  loadTimeMs: number;
  screenshotPath?: string;
  htmlSnapshot?: string;
  violationsCount: {
    critical: number;
    serious: number;
    moderate: number;
    minor: number;
    total: number;
  };
  score: number;
}

export interface PrincipleScore {
  name: WCAGPrinciple;
  passed: number;
  failed: number;
  manualReview: number;
  percentage: number;
}

export interface ManualReviewItem {
  criterion: string; // "2.4.3 Focus Order"
  level: WCAGLevel;
  principle: WCAGPrinciple;
  title: string;
  whyManual: string;
  verificationSteps: string[];
  affectedPagesCount: number;
  w3cUrl: string;
}

export interface ScanSummary {
  pagesScanned: number;
  totalPagesDiscovered: number;
  totalIssues: number;
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
  manualReview: number;
  automatedPassedCount: number;
  score: number;
  durationSeconds: number;
}

export interface ScanDetails {
  id: string;
  userId: string;
  sourceUrl: string;
  normalizedUrl: string;
  status: ScanStatus;
  crawlDepth: number;
  wcagLevel: WCAGLevel;
  followSubdomains: boolean;
  summary: ScanSummary;
  principles: Record<WCAGPrinciple, PrincipleScore>;
  pages: ScannedPageItem[];
  violations: ViolationItem[];
  manualReviewItems: ManualReviewItem[];
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface ScanConfig {
  url: string;
  depth?: number;
  wcagLevel?: WCAGLevel;
  followSubdomains?: boolean;
  maxPages?: number;
  aiEnabled?: boolean;
}

export interface UserSession {
  userId: string;
  email: string;
  name: string;
}
