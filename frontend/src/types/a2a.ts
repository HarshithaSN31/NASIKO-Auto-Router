export type ConnectionMode = 'demo' | 'live';

export type PresetCategoryId =
  | 'casual-greeting'
  | 'biology-science'
  | 'code-architecture'
  | 'meeting-notes'
  | 'sprint-planning'
  | 'billing-ops'
  | 'incident-postmortem'
  | 'vendor-review';

export type TierModel = 'fast-default' | 'frontier-default';

export type ModelId =
  | 'gpt-4o-mini'
  | 'gemini-flash'
  | 'claude-haiku'
  | 'claude-sonnet-bio'
  | 'gpt-4o-frontier'
  | 'claude-opus';

export interface FleetModel {
  id: ModelId;
  name: string;
  provider: 'OpenAI' | 'Anthropic' | 'Google';
  tier: TierModel;
  tierLabel: string;
  specialty: string;
  costPerTaskUsd: number;
  avgLatencyMs: number;
  badgeCode: string;
}

export type RoutingOutcome = 'fast-direct' | 'frontier-policy' | 'cascade-fallback';

export interface ActionItem {
  owner: string;
  task: string;
  deadline: string;
}

export interface PresetTranscript {
  id: PresetCategoryId;
  group: 'prompt' | 'transcript';
  label: string;
  shortTitle: string;
  severity: 'routine' | 'critical';
  policyTarget: TierModel;
  targetModelId: ModelId;
  complexityScore: number;
  wordCount: number;
  transcript: string;
  simulatedSummary: string;
  simulatedActionItems: ActionItem[];
  fastLatencyMs: number;
  frontierLatencyMs: number;
}

export interface ModelSwitchEvent {
  id: string;
  timestamp: string;
  promptPreview: string;
  fromModel: FleetModel | null;
  toModel: FleetModel;
  domain: string;
  costUsd: number;
  latencyMs: number;
  cascadeTriggered: boolean;
}

export interface RoutingResult {
  id: string;
  timestamp: string;
  promptPreview: string;
  category: PresetCategoryId | 'custom';
  domainLabel: string;
  complexityScore: number;
  severity: 'routine' | 'critical';
  initialTier: TierModel;
  finalTier: TierModel;
  initialModel: FleetModel;
  finalModel: FleetModel;
  previousModel: FleetModel | null;
  outcome: RoutingOutcome;
  cascadeTriggered: boolean;
  cascadeReason?: string;
  routingReason: string;
  latencyMs: number;
  costUsd: number;
  frontierBaselineUsd: number;
  savingsUsd: number;
  savingsPct: number;
  executiveSummary: string;
  actionItems: ActionItem[];
  sourceMode: ConnectionMode;
  jsonRpcRequest: Record<string, unknown>;
  jsonRpcResponse: Record<string, unknown>;
}

export interface CategoryEvalMetric {
  category: PresetCategoryId;
  domainLabel: string;
  passAt1Frontier: number;
  passAt1Cheap: number;
  retentionRate: number;
  wilsonLower: number;
  wilsonUpper: number;
  thresholdPct: number;
  policyTier: TierModel;
  gateStatus: 'approved-fast' | 'locked-frontier';
  gateNote: string;
}

export interface BenchmarkStrategyRow {
  id: string;
  strategy: string;
  subtitle: string;
  passAt1: string;
  batchCost: string;
  savings: string;
  cheapShift: string;
  riskProfile: string;
  isWinner?: boolean;
}
