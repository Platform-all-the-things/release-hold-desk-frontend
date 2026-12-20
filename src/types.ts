export type RecommendationVerdict = "release" | "keep_hold" | "escalate";

export type DecisionAction = "approve" | "reject";

export interface EvidenceItem {
  tool: string;
  summary: string;
}

export interface HoldNote {
  author: string;
  text: string;
  at?: string;
}

export interface DecisionRecord {
  decision: DecisionAction;
  by: string;
  comment: string | null;
  at: string;
}

export interface RecommendationRecord {
  holdId: string;
  recommendation: RecommendationVerdict;
  rationale: string;
  evidence: EvidenceItem[];
  confidence?: number;
  at: string;
  decision: DecisionRecord | null;
}

export interface HoldItem {
  id: string;
  orderId: string;
  customerId: string;
  customerName?: string;
  amount?: number;
  currency?: string;
  stage: string;
  reason?: string;
  status: string;
  createdAt?: string;
  releasedBy?: string;
  notes?: HoldNote[];
  recommendation: RecommendationRecord | null;
}

export interface AuditEvent {
  at: string;
  event: "recommended" | "decided" | string;
  holdId: string;
  recommendation?: RecommendationVerdict;
  decision?: DecisionAction;
  by?: string;
  agentRecommended?: RecommendationVerdict;
  comment?: string | null;
}

export interface RuntimeConfig {
  apiBaseUrl: string;
  stage: string;
  availableStages: string[];
  theme: "themeA" | "themeB";
  mockMode: boolean;
  actor: string;
  environment: string;
}

export interface DecisionInput {
  decision: DecisionAction;
  comment?: string;
  actor: string;
}
