import type {
  BenchmarkStrategyRow,
  CategoryEvalMetric,
  FleetModel,
  ModelId,
  PresetCategoryId,
  PresetTranscript,
  RoutingResult,
} from '../types/a2a';

export const FAST_COST_USD = 0.0008;
export const FRONTIER_COST_USD = 0.0040;
export const LIVE_SERVER_URL = 'http://127.0.0.1:8000';

export const MODEL_FLEET: FleetModel[] = [
  {
    id: 'gpt-4o-mini',
    name: 'Gemini Flash Lite - Conversational Agent',
    provider: 'Google',
    tier: 'fast-default',
    tierLabel: 'Cheap Tier',
    specialty: 'Casual chat, greetings & simple Q&A',
    costPerTaskUsd: 0.0004,
    avgLatencyMs: 78,
    badgeCode: 'GEM',
  },
  {
    id: 'gemini-flash',
    name: 'Gemini 2.5 Flash - Code Assistant',
    provider: 'Google',
    tier: 'fast-default',
    tierLabel: 'Cheap Tier',
    specialty: 'JavaScript, Python, daily syncs & code gen',
    costPerTaskUsd: 0.0005,
    avgLatencyMs: 95,
    badgeCode: 'GEM',
  },
  {
    id: 'claude-haiku',
    name: 'Gemini Flash - Data & Ops Specialist',
    provider: 'Google',
    tier: 'fast-default',
    tierLabel: 'Cheap Tier',
    specialty: 'Billing ops, structured JSON & routine triage',
    costPerTaskUsd: 0.0008,
    avgLatencyMs: 110,
    badgeCode: 'GEM',
  },
  {
    id: 'claude-sonnet-bio',
    name: 'Gemini 1.5 Pro - Science & Bio Specialist',
    provider: 'Google',
    tier: 'frontier-default',
    tierLabel: 'Domain Frontier',
    specialty: 'Biology, biochemistry, genetics & scientific reasoning',
    costPerTaskUsd: 0.0035,
    avgLatencyMs: 450,
    badgeCode: 'GEM',
  },
  {
    id: 'gpt-4o-frontier',
    name: 'Gemini 1.5 Pro - System Architect',
    provider: 'Google',
    tier: 'frontier-default',
    tierLabel: 'Systems Frontier',
    specialty: 'P0 postmortems, distributed systems & algorithms',
    costPerTaskUsd: 0.0040,
    avgLatencyMs: 480,
    badgeCode: 'GEM',
  },
  {
    id: 'claude-opus',
    name: 'Gemini Ultra - Security & Compliance Lead',
    provider: 'Google',
    tier: 'frontier-default',
    tierLabel: 'Critical / Fallback',
    specialty: 'SOC2 audits, legal compliance & cascade recovery',
    costPerTaskUsd: 0.0060,
    avgLatencyMs: 620,
    badgeCode: 'GEM',
  },
];

export function getModelById(id: ModelId): FleetModel {
  return MODEL_FLEET.find((m) => m.id === id) ?? MODEL_FLEET[0];
}

export const PRESET_TRANSCRIPTS: PresetTranscript[] = [
  {
    id: 'casual-greeting',
    group: 'prompt',
    label: 'Hi, how are you?',
    shortTitle: 'Conversational Greeting',
    severity: 'routine',
    policyTarget: 'fast-default',
    targetModelId: 'gpt-4o-mini',
    complexityScore: 0.08,
    wordCount: 4,
    fastLatencyMs: 235,
    frontierLatencyMs: 1620,
    transcript: 'Hi, how are you?',
    simulatedSummary:
      'Hello! I am operating nominally and ready to help. Because this is a low-complexity conversational greeting, the auto-router assigned GPT-4o mini ($0.0004) instead of waking a frontier reasoning model—saving 90% on inference cost with sub-250ms latency.',
    simulatedActionItems: [
      {
        owner: 'Router Classifier',
        task: 'Intent classified as casual-greeting (complexity 0.08 < 0.40 cheap threshold)',
        deadline: 'Immediate',
      },
      {
        owner: 'GPT-4o mini',
        task: 'Delivered conversational response on cheap tier ($0.0004 vs. $0.0040 frontier)',
        deadline: '235 ms',
      },
    ],
  },
  {
    id: 'biology-science',
    group: 'prompt',
    label: 'Biology / CRISPR Q&A',
    shortTitle: 'Molecular Biology & Genetics',
    severity: 'critical',
    policyTarget: 'frontier-default',
    targetModelId: 'claude-sonnet-bio',
    complexityScore: 0.86,
    wordCount: 18,
    fastLatencyMs: 390,
    frontierLatencyMs: 1490,
    transcript:
      'Explain how CRISPR-Cas9 recognizes target DNA using sgRNA and PAM sequences, and how double-strand breaks trigger NHEJ vs. HDR repair.',
    simulatedSummary:
      'CRISPR-Cas9 locates target genomic loci through a two-step molecular check: the Cas9 endonuclease first scans DNA for a protospacer adjacent motif (5\'-NGG-3\' for SpCas9), triggering local strand unwinding so the 20-nt single-guide RNA (sgRNA) spacer can hybridize with the complementary target strand. Perfect base-pairing activates the HNH and RuvC nuclease domains to cleave both DNA strands 3 bp upstream of the PAM. Cells repair this double-strand break either via error-prone Non-Homologous End Joining (NHEJ), producing indels for gene knockouts, or Homology-Directed Repair (HDR) when a donor template is supplied for precise sequence insertion.',
    simulatedActionItems: [
      {
        owner: 'Domain Classifier',
        task: 'Detected molecular biology & genetics keywords (CRISPR, DNA, NHEJ/HDR)',
        deadline: 'Auto-Switched',
      },
      {
        owner: 'Claude 3.7 Sonnet',
        task: 'Executed mechanistic pathway verification (PAM recognition → HNH/RuvC cleavage)',
        deadline: '1,490 ms',
      },
    ],
  },
  {
    id: 'code-architecture',
    group: 'prompt',
    label: 'Distributed Rate Limiter',
    shortTitle: 'Systems & Code Design',
    severity: 'critical',
    policyTarget: 'frontier-default',
    targetModelId: 'gpt-4o-frontier',
    complexityScore: 0.81,
    wordCount: 16,
    fastLatencyMs: 410,
    frontierLatencyMs: 1740,
    transcript:
      'Design an atomic distributed sliding-window rate limiter in Redis using Lua scripts to avoid race conditions under high concurrency.',
    simulatedSummary:
      'An atomic distributed sliding-window limiter uses a Redis Sorted Set (ZSET) per client key executed inside a single EVALSHA Lua script. On each request, Lua atomically invokes ZREMRANGEBYSCORE to evict timestamps older than (now - window_ms), reads ZCARD against the quota limit, and conditionally executes ZADD + PEXPIRE only if remaining capacity > 0—eliminating check-then-act race conditions across stateless API pods.',
    simulatedActionItems: [
      {
        owner: 'Domain Classifier',
        task: 'Detected concurrency & distributed systems design (Redis Lua atomicity)',
        deadline: 'Auto-Switched',
      },
      {
        owner: 'GPT-4o / o3',
        task: 'Verified atomic ZSET eviction + conditional ZADD pattern without TOCTOU races',
        deadline: '1,740 ms',
      },
    ],
  },
  {
    id: 'meeting-notes',
    group: 'transcript',
    label: 'meeting-notes',
    shortTitle: 'Daily Sync / Q4 Roadmap',
    severity: 'routine',
    policyTarget: 'fast-default',
    targetModelId: 'gemini-flash',
    complexityScore: 0.24,
    wordCount: 114,
    fastLatencyMs: 312,
    frontierLatencyMs: 1840,
    transcript: `Elena (VP Product): Morning everyone. Let's align on the Q4 enterprise onboarding roadmap before the design review at two. Marcus, how is the self-serve SSO setup wizard tracking?
Marcus (Staff Frontend): All SAML metadata validation states are wired up and unit tests passed last night. I need Priya to review the copy for the Okta fallback screen by Thursday afternoon so we can freeze the release branch Friday morning.
Priya (Product Docs): On it—I'll leave inline suggestions on the Figma spec by 3 PM tomorrow and update the customer migration guide.
David (Solutions Eng): Also flag that Acme Corp wants early beta access next Tuesday; I'll send them the sandbox credentials once staging deploys.`,
    simulatedSummary:
      'Q4 self-serve SSO onboarding wizard has completed SAML validation engineering and test coverage. Remaining release-branch blockers are Okta fallback UX copy review, migration doc updates, and provisioning Acme Corp sandbox beta access after staging deploy.',
    simulatedActionItems: [
      {
        owner: 'Priya (Product Docs)',
        task: 'Review Okta fallback screen copy in Figma and update migration guide',
        deadline: 'Thursday 3:00 PM',
      },
      {
        owner: 'Marcus (Staff Frontend)',
        task: 'Freeze Q4 SSO release branch after copy sign-off',
        deadline: 'Friday 10:00 AM',
      },
      {
        owner: 'David (Solutions Eng)',
        task: 'Provision Acme Corp sandbox beta credentials post-staging deploy',
        deadline: 'Next Tuesday',
      },
    ],
  },
  {
    id: 'sprint-planning',
    group: 'transcript',
    label: 'sprint-planning',
    shortTitle: 'EKS Cluster Upgrade',
    severity: 'routine',
    policyTarget: 'fast-default',
    targetModelId: 'gemini-flash',
    complexityScore: 0.31,
    wordCount: 105,
    fastLatencyMs: 338,
    frontierLatencyMs: 1920,
    transcript: `Kenji (Platform Lead): Sprint 42's primary deliverable is upgrading our staging and production EKS clusters from Kubernetes 1.29 to 1.31 before AWS extended support fees kick in.
Sofia (Infra Eng): Terraform module bumps for the control plane and CoreDNS add-on are ready in PR #842. I still need to verify PodDisruptionBudgets on the ingestion workers so node group rolling drains don't drop active Kafka consumers.
Liam (SRE): I'll run the chaos drain drill in staging on Wednesday morning and capture Grafana consumer lag metrics.
Kenji (Platform Lead): Great. Let's hold production cutover until Monday's maintenance window and get Maya's sign-off on the rollback runbook beforehand.`,
    simulatedSummary:
      'Sprint 42 targets a zero-downtime EKS upgrade from 1.29 to 1.31 across staging and production. Control-plane Terraform PR #842 is open; engineering will validate Kafka consumer PodDisruptionBudgets via a staging drain drill prior to Monday production cutover.',
    simulatedActionItems: [
      {
        owner: 'Sofia (Infra Eng)',
        task: 'Verify PodDisruptionBudgets on ingestion workers in PR #842',
        deadline: 'Tuesday EOD',
      },
      {
        owner: 'Liam (SRE)',
        task: 'Execute staging chaos node-drain drill and capture Kafka lag metrics',
        deadline: 'Wednesday 10:00 AM',
      },
      {
        owner: 'Kenji / Maya',
        task: 'Approve rollback runbook ahead of production maintenance window',
        deadline: 'Friday 4:00 PM',
      },
    ],
  },
  {
    id: 'billing-ops',
    group: 'transcript',
    label: 'billing-ops',
    shortTitle: 'Credit Memo & Invoice Dispute',
    severity: 'routine',
    policyTarget: 'fast-default',
    targetModelId: 'claude-haiku',
    complexityScore: 0.34,
    wordCount: 102,
    fastLatencyMs: 365,
    frontierLatencyMs: 1765,
    transcript: `Hannah (RevOps): We received an invoice dispute from Northstar Logistics on INV-2026-8841. Their finance team was billed for 450 active seats instead of the 380 seats specified in their October amendment.
Carlos (Billing Systems): Let me check Stripe subscription history. Looks like the seat-proration webhook fired before the amendment sync job ran, overcharging them by $2,450 for the current cycle.
Hannah (RevOps): Can we issue a $2,450 credit memo today and patch the sync order?
Carlos (Billing Systems): Yes, I'll generate CM-2026-319 in NetSuite by 4 PM today and add a webhook delay guard by next Wednesday so annual renewals don't double-count.`,
    simulatedSummary:
      'Northstar Logistics was overbilled $2,450 on INV-2026-8841 due to a race condition between Stripe seat-proration webhooks and the October amendment sync job. RevOps and Billing Systems will issue NetSuite credit memo CM-2026-319 and deploy a webhook ordering guard.',
    simulatedActionItems: [
      {
        owner: 'Carlos (Billing Systems)',
        task: 'Issue NetSuite credit memo CM-2026-319 for $2,450 against INV-2026-8841',
        deadline: 'Today 4:00 PM',
      },
      {
        owner: 'Hannah (RevOps)',
        task: 'Send updated statement and credit memo confirmation to Northstar Finance',
        deadline: 'Today 5:30 PM',
      },
      {
        owner: 'Carlos (Billing Systems)',
        task: 'Deploy webhook delay guard for amendment sync ordering',
        deadline: 'Next Wednesday',
      },
    ],
  },
  {
    id: 'incident-postmortem',
    group: 'transcript',
    label: 'incident-postmortem',
    shortTitle: 'P0 PostgreSQL Pool Exhaustion',
    severity: 'critical',
    policyTarget: 'frontier-default',
    targetModelId: 'gpt-4o-frontier',
    complexityScore: 0.91,
    wordCount: 110,
    fastLatencyMs: 460,
    frontierLatencyMs: 1780,
    transcript: `Nadia (Incident Commander): Reviewing P0 incident INC-904 from 02:14 UTC where checkout API returned 503s for 19 minutes across us-east-1. Root cause?
Tariq (Staff DBRE): A retry storm from the payment reconciliation cron saturated PgBouncer's transaction pool—all 400 backend PostgreSQL connections locked on an unindexed update against ledger_entries, starving checkout writes.
Devon (Backend Lead): Our circuit breaker didn't trip because timeouts were set to 30 seconds instead of 1,500 milliseconds, and PgBouncer lacked per-role pool reservations for critical checkout traffic.
Nadia (Incident Commander): We need an emergency concurrent index on ledger_entries, separate checkout and batch PgBouncer pools, and strict 1.5s statement timeouts before tomorrow's traffic peak. Assign hard owners now.`,
    simulatedSummary:
      'P0 outage INC-904 caused 19 minutes of checkout 503 errors in us-east-1 after a reconciliation cron retry storm exhausted all 400 PgBouncer connections on an unindexed ledger_entries update. Remediation requires concurrent indexing, isolated PgBouncer pools, and 1.5s circuit-breaker timeouts.',
    simulatedActionItems: [
      {
        owner: 'Tariq (Staff DBRE)',
        task: 'Create CONCURRENTLY index on ledger_entries and partition PgBouncer checkout vs. batch pools',
        deadline: 'Tomorrow 12:00 PM UTC',
      },
      {
        owner: 'Devon (Backend Lead)',
        task: 'Lower checkout DB statement timeout & circuit breaker threshold from 30s to 1,500ms',
        deadline: 'Tomorrow 2:00 PM UTC',
      },
      {
        owner: 'Nadia (Incident Commander)',
        task: 'Publish final INC-904 customer RCA and verify load-test recovery SLOs',
        deadline: 'Friday 5:00 PM UTC',
      },
    ],
  },
  {
    id: 'vendor-review',
    group: 'transcript',
    label: 'vendor-review',
    shortTitle: 'SOC2 Vendor Compliance Audit',
    severity: 'critical',
    policyTarget: 'frontier-default',
    targetModelId: 'claude-opus',
    complexityScore: 0.94,
    wordCount: 115,
    fastLatencyMs: 470,
    frontierLatencyMs: 2210,
    transcript: `Rachel (CISO Office): Before signing the VectorVault AI processor DPA, we must resolve two Type II SOC2 exceptions flagged in their bridge letter. First, their sub-processor telemetry bucket lacked customer-managed KMS encryption until November 12.
Owen (Legal Counsel): Additionally, section 4.2 of their DPA specifies a 72-hour breach notification window, whereas our enterprise customer commitments mandate 24-hour upstream notice for PII or API credential exposure.
Rachel (CISO Office): Security cannot approve onboarding until they provide signed evidence of KMS key rotation policies, immutable audit logging on tenant S3 prefixes, and a redlined 24-hour breach SLA addendum.
Owen (Legal Counsel): I'll issue the compliance hold notice today and require signed remediation artifacts prior to procurement release.`,
    simulatedSummary:
      'Procurement of VectorVault AI is placed on security and legal hold due to two SOC2 Type II exceptions (prior lack of customer-managed KMS encryption on telemetry buckets) and a non-compliant 72-hour breach notification clause. Onboarding requires signed KMS rotation evidence, immutable logging proof, and a 24-hour breach SLA redline.',
    simulatedActionItems: [
      {
        owner: 'Owen (Legal Counsel)',
        task: 'Issue formal compliance hold notice and send 24-hour breach SLA DPA redline to VectorVault',
        deadline: 'Today 4:00 PM',
      },
      {
        owner: 'Rachel (CISO Office)',
        task: 'Audit VectorVault KMS key rotation evidence and immutable S3 tenant audit logs',
        deadline: 'Monday 12:00 PM',
      },
      {
        owner: 'Procurement / CISO',
        task: 'Re-evaluate vendor onboarding sign-off pending full SOC2 exception closure',
        deadline: 'Next Thursday',
      },
    ],
  },
];

export const BENCHMARK_STRATEGIES: BenchmarkStrategyRow[] = [
  {
    id: 'all-frontier',
    strategy: 'All-Frontier (Opus / GPT-4o)',
    subtitle: 'Unconditional frontier routing',
    passAt1: '86.7%',
    batchCost: '$0.0600',
    savings: '0.0%',
    cheapShift: '0.0%',
    riskProfile: 'Baseline ceiling',
  },
  {
    id: 'all-cheap',
    strategy: 'All-Cheap (Flash / Haiku / Mini)',
    subtitle: 'Unguarded fast-tier routing',
    passAt1: '86.7%',
    batchCost: '$0.0120',
    savings: '80.0%',
    cheapShift: '100.0%',
    riskProfile: 'Risk: unguarded P0 / Audit / Bio tasks',
  },
  {
    id: 'eval-routed',
    strategy: 'Eval-Driven Auto-Routed',
    subtitle: 'Policy-gated + cascade fallback',
    passAt1: '86.7%',
    batchCost: '$0.0168',
    savings: '72.0%',
    cheapShift: '86.7%',
    riskProfile: 'Zero quality drop · P0/Audit/Bio locked',
    isWinner: true,
  },
];

export const CATEGORY_EVAL_METRICS: CategoryEvalMetric[] = [
  {
    category: 'meeting-notes',
    domainLabel: 'Daily Sync & Roadmaps',
    passAt1Frontier: 90.0,
    passAt1Cheap: 90.0,
    retentionRate: 100.0,
    wilsonLower: 81.4,
    wilsonUpper: 98.2,
    thresholdPct: 80.0,
    policyTier: 'fast-default',
    gateStatus: 'approved-fast',
    gateNote: 'Cleared >= 80% deploy gate · Routed to Gemini 2.5 Flash',
  },
  {
    category: 'sprint-planning',
    domainLabel: 'Infra & Sprint Execution',
    passAt1Frontier: 86.7,
    passAt1Cheap: 86.7,
    retentionRate: 100.0,
    wilsonLower: 80.6,
    wilsonUpper: 97.1,
    thresholdPct: 80.0,
    policyTier: 'fast-default',
    gateStatus: 'approved-fast',
    gateNote: 'Cleared >= 80% deploy gate · Routed to Gemini 2.5 Flash',
  },
  {
    category: 'billing-ops',
    domainLabel: 'Billing & RevOps Disputes',
    passAt1Frontier: 83.3,
    passAt1Cheap: 83.3,
    retentionRate: 100.0,
    wilsonLower: 80.1,
    wilsonUpper: 95.8,
    thresholdPct: 80.0,
    policyTier: 'fast-default',
    gateStatus: 'approved-fast',
    gateNote: 'Cleared >= 80% deploy gate · Routed to Claude 3.5 Haiku',
  },
  {
    category: 'incident-postmortem',
    domainLabel: 'P0 Production Incidents',
    passAt1Frontier: 86.7,
    passAt1Cheap: 73.3,
    retentionRate: 84.5,
    wilsonLower: 62.4,
    wilsonUpper: 89.2,
    thresholdPct: 80.0,
    policyTier: 'frontier-default',
    gateStatus: 'locked-frontier',
    gateNote: 'P0 severity & CI lower bound < 80% · Locked to GPT-4o / o3',
  },
  {
    category: 'vendor-review',
    domainLabel: 'SOC2 & Legal Audits',
    passAt1Frontier: 86.7,
    passAt1Cheap: 70.0,
    retentionRate: 80.7,
    wilsonLower: 58.9,
    wilsonUpper: 86.4,
    thresholdPct: 80.0,
    policyTier: 'frontier-default',
    gateStatus: 'locked-frontier',
    gateNote: 'Compliance / SOC2 audit lock · Locked to Claude Opus',
  },
];

export const ROUTING_POLICY_JSON = {
  policy_version: '2026.11.02',
  eval_suite: 'grade.py (15-task stratified operational & domain benchmark)',
  pass_at_1_retention_threshold: 0.80,
  confidence_interval: 'wilson_95',
  cascade_fallback: {
    enabled: true,
    sanity_checks: [
      'json_schema_valid',
      'non_empty_action_items',
      'no_truncation_markers',
      'owner_deadline_grounded',
    ],
    fallback_target: 'claude-opus',
  },
  model_routing_matrix: {
    'gpt-4o-mini': {
      tier: 'fast-default',
      cost_per_task_usd: 0.0004,
      domains: ['casual-greeting', 'simple-qa'],
    },
    'gemini-flash': {
      tier: 'fast-default',
      cost_per_task_usd: 0.0005,
      domains: ['meeting-notes', 'sprint-planning'],
    },
    'claude-haiku': {
      tier: 'fast-default',
      cost_per_task_usd: 0.0008,
      domains: ['billing-ops'],
    },
    'claude-sonnet-bio': {
      tier: 'frontier-default',
      cost_per_task_usd: 0.0035,
      domains: ['biology-science', 'biochemistry', 'medicine'],
    },
    'gpt-4o-frontier': {
      tier: 'frontier-default',
      cost_per_task_usd: 0.0040,
      domains: ['incident-postmortem', 'code-architecture'],
    },
    'claude-opus': {
      tier: 'frontier-default',
      cost_per_task_usd: 0.0060,
      domains: ['vendor-review', 'cascade-fallback'],
    },
  },
};

export const DEFAULT_AGENT_CARD = {
  name: 'Nasiko Eval-Driven Auto-Router',
  description:
    'A2A v0.3.0 compliant multi-model router (GPT-4o mini, Gemini Flash, Claude Haiku, Claude Sonnet, GPT-4o, Claude Opus) with grade.py deploy-gate policy enforcement and automatic cascade fallback.',
  url: 'http://127.0.0.1:8000',
  version: '0.3.0',
  protocolVersion: '0.3.0',
  capabilities: {
    streaming: false,
    pushNotifications: false,
    stateTransitionHistory: true,
  },
  defaultInputModes: ['text/plain', 'application/json'],
  defaultOutputModes: ['application/json', 'text/plain'],
  skills: [
    {
      id: 'route-operational-transcript',
      name: 'Eval-Driven Multi-Model Auto-Routing',
      description:
        'Classifies prompts and transcripts against routing_policy.json, executes casual/routine workloads on cheap models ($0.0004–$0.0008), switches dynamically to specialized frontier models for biology/code/P0/audits, and cascades on sanity-check failure.',
      tags: ['routing', 'a2a', 'eval-gate', 'model-switching', 'cascade-fallback'],
      examples: [
        'Hi, how are you?',
        'Explain how CRISPR-Cas9 recognizes target DNA using sgRNA and PAM sequences',
        'Analyze P0 PostgreSQL outage postmortem and assign remediation owners',
      ],
    },
  ],
};

function classifyInput(text: string): {
  category: PresetCategoryId | 'custom';
  domainLabel: string;
  severity: 'routine' | 'critical';
  targetModelId: ModelId;
  complexityScore: number;
  matchedPreset?: PresetTranscript;
  customSummary?: string;
} {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  // Exact preset match first
  const exactPreset = PRESET_TRANSCRIPTS.find(
    (p) => trimmed === p.transcript.trim()
  );
  if (exactPreset) {
    return {
      category: exactPreset.id,
      domainLabel: exactPreset.shortTitle,
      severity: exactPreset.severity,
      targetModelId: exactPreset.targetModelId,
      complexityScore: exactPreset.complexityScore,
      matchedPreset: exactPreset,
    };
  }

  // 1. Casual greeting / small talk -> Cheap Model (GPT-4o mini)
  if (
    /^(hi|hello|hey|yo|sup|good morning|good afternoon|good evening|howdy|greetings|how are you|what'?s up|thanks|thank you)[!?. ,]*$/i.test(
      trimmed
    ) ||
    (trimmed.split(/\s+/).length <= 8 &&
      /\b(hi|hello|hey|how are you|doing today|good morning|thanks)\b/i.test(lower) &&
      !/\b(bio|dna|rna|cell|crispr|code|bug|p0|audit|invoice|sql)\b/i.test(lower))
  ) {
    return {
      category: 'casual-greeting',
      domainLabel: 'Conversational Greeting',
      severity: 'routine',
      targetModelId: 'gpt-4o-mini',
      complexityScore: 0.08,
      customSummary:
        'Doing great—thank you for asking! This prompt was classified as low-complexity conversational chat (0.08/1.00) and automatically routed to GPT-4o mini ($0.0004) for instant response without consuming frontier capacity.',
    };
  }

  // 2. Biology / Animal Research / Life Sciences -> Big Domain Frontier (Claude 3.7 Sonnet)
  if (
    /\b(bio|biology|biological|dna|rna|mrna|crispr|cas9|gene|genetic|genome|protein|enzyme|cell|cellular|mitosis|meiosis|photosynthesis|mitochondria|ribosome|nucleotide|amino acid|bacteria|virus|neuron|synapse|metabolism|atp|ecology|evolution|taxonomy|anatomy|physiology|antibody|antigen|immunology|pathology|pharmacology|molecule|molecular|animal|animals|species|wildlife|mammal|bird|fish|whale|dolphin|octopus|tiger|lion|elephant|wolf|shark|reptile|amphibian|insect|habitat|ecosystem|zoology|marine|botany|flora|fauna|report|research|essay|deep dive|study|analysis)\b/i.test(
      lower
    )
  ) {
    return {
      category: 'biology-science',
      domainLabel: 'Research & Biology Frontier',
      severity: 'critical',
      targetModelId: 'claude-sonnet-bio',
      complexityScore: 0.88,
      customSummary: `Shifted to Claude 3.7 Sonnet (Big Research & Biology Model) for deep analytical report on: "${trimmed.slice(0, 110)}${trimmed.length > 110 ? '...' : ''}". Synthesized multi-factor scientific context, biological mechanisms, and structured findings rather than using a lightweight chat agent.`,
    };
  }

  // 3. P0 Incident / Database Outage -> Systems Frontier (GPT-4o / o3)
  if (
    /\b(p0|outage|postmortem|pgbouncer|exhaustion|503|incident|sev0|sev1|root cause|rollback)\b/i.test(
      lower
    )
  ) {
    return {
      category: 'incident-postmortem',
      domainLabel: 'P0 Production Incident',
      severity: 'critical',
      targetModelId: 'gpt-4o-frontier',
      complexityScore: 0.91,
    };
  }

  // 4. SOC2 / Vendor Audit / Legal Compliance -> Critical Frontier (Claude Opus)
  if (
    /\b(soc2|audit|compliance|dpa|breach|kms|gdpr|hipaa|vendor review|legal hold|ciso)\b/i.test(
      lower
    )
  ) {
    return {
      category: 'vendor-review',
      domainLabel: 'SOC2 & Legal Compliance',
      severity: 'critical',
      targetModelId: 'claude-opus',
      complexityScore: 0.94,
    };
  }

  // 5. Software Engineering / Algorithms / Architecture -> Systems Frontier (GPT-4o / o3)
  if (
    /\b(algorithm|distributed|redis|lua|kubernetes|architecture|compiler|concurrency|mutex|theorem|proof|cryptography|rust|typescript|python|sql query|optimize)\b/i.test(
      lower
    )
  ) {
    return {
      category: 'code-architecture',
      domainLabel: 'Systems & Code Architecture',
      severity: 'critical',
      targetModelId: 'gpt-4o-frontier',
      complexityScore: 0.82,
      customSummary: `Switched to GPT-4o / o3 (Systems Frontier) to reason through technical architecture and edge-case invariants for "${trimmed.slice(0, 100)}${trimmed.length > 100 ? '...' : ''}".`,
    };
  }

  // 6. Billing Ops -> Cheap Ops (Claude 3.5 Haiku)
  if (
    /\b(invoice|credit memo|stripe|netsuite|billing|dispute|refund|overcharge|proration)\b/i.test(
      lower
    )
  ) {
    return {
      category: 'billing-ops',
      domainLabel: 'Billing & RevOps',
      severity: 'routine',
      targetModelId: 'claude-haiku',
      complexityScore: 0.34,
    };
  }

  // 7. Sprint Planning -> Cheap Extraction (Gemini 2.5 Flash)
  if (
    /\b(sprint|eks|terraform|coredns|kafka|drain|deployment|cluster)\b/i.test(
      lower
    )
  ) {
    return {
      category: 'sprint-planning',
      domainLabel: 'Infra & Sprint Execution',
      severity: 'routine',
      targetModelId: 'gemini-flash',
      complexityScore: 0.31,
    };
  }

  // 8. Meeting notes / roadmap -> Cheap Extraction (Gemini 2.5 Flash)
  if (
    /\b(roadmap|sync|standup|figma|onboarding|sso|q4|docs|meeting)\b/i.test(lower)
  ) {
    return {
      category: 'meeting-notes',
      domainLabel: 'Daily Sync & Roadmaps',
      severity: 'routine',
      targetModelId: 'gemini-flash',
      complexityScore: 0.24,
    };
  }

  // 9. Web Scraping & Crawling: Unconstrained (Frontier) vs Scoped Source (Cheap)
  if (
    /\b(scrape|web scrape|crawl|spider|extract from web)\b/i.test(lower)
  ) {
    // If user specified GitHub / Devpost and specific fields -> Cheap Agent!
    if (/\b(github|gitlab|devpost|api endpoint)\b/i.test(lower) && /\b(repository|repo|names?|project)\b/i.test(lower)) {
      return {
        category: 'custom',
        domainLabel: 'Scoped Web Data Extraction (GitHub)',
        severity: 'routine',
        targetModelId: 'gemini-flash',
        complexityScore: 0.28,
        customSummary: `Scoped data extraction targeting GitHub repositories & winner names. Because target entities and source are specified, execution is offloaded to Gemini 2.5 Flash ($0.0008) saving 80% cost vs unconstrained frontier scraping.`,
      };
    }

    // Broad unconstrained scraping across arbitrary sites -> Big Frontier Model
    return {
      category: 'custom',
      domainLabel: 'Unconstrained Web Scraping & Crawling',
      severity: 'critical',
      targetModelId: 'claude-opus',
      complexityScore: 0.92,
      customSummary: `Broad, unconstrained web scraping request across arbitrary websites ("${trimmed.slice(0, 90)}${trimmed.length > 90 ? '...' : ''}"). Switched to Big Agent (Claude Opus / Frontier Tier, $0.0040) to navigate dynamic DOM, bypass blocking, and synthesize multi-source results. Tip: Specifying target source (e.g. GitHub) enables 80% cheaper execution on fast-default.`,
    };
  }

  // Default: evaluate length/complexity -> short simple queries go cheap (GPT-4o mini), long analytical queries go Gemini Flash
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount <= 18) {
    return {
      category: 'custom',
      domainLabel: 'General Low-Complexity Query',
      severity: 'routine',
      targetModelId: 'gpt-4o-mini',
      complexityScore: 0.19,
      customSummary: `Query classified as routine general prompt (${wordCount} words, complexity 0.19). Routed directly to GPT-4o mini ($0.0004) to preserve frontier budget while delivering sub-300ms response.`,
    };
  }

  return {
    category: 'custom',
    domainLabel: 'General Operational Input',
    severity: 'routine',
    targetModelId: 'gemini-flash',
    complexityScore: 0.36,
  };
}

export function buildJsonRpcRequest(
  transcript: string,
  simulateFailure: boolean,
  requestId: string
): Record<string, unknown> {
  return {
    jsonrpc: '2.0',
    id: requestId,
    method: 'message/send',
    params: {
      message: {
        role: 'user',
        messageId: `msg-${requestId}`,
        parts: [
          {
            kind: 'text',
            text: transcript,
          },
        ],
      },
      metadata: {
        policy: 'routing_policy.json',
        simulate_sanity_failure: simulateFailure,
      },
    },
  };
}

export function simulateRoutingExecution(
  transcript: string,
  activePresetId: PresetCategoryId | null,
  simulateFailure: boolean,
  previousModel: FleetModel | null = null
): RoutingResult {
  const requestId = `req-${Math.random().toString(36).slice(2, 8)}`;
  const classification = classifyInput(transcript);

  const matchedPreset =
    classification.matchedPreset ??
    PRESET_TRANSCRIPTS.find((p) => p.id === (activePresetId ?? classification.category));

  const isMatchedExact = classification.matchedPreset !== undefined;

  const category = classification.category;
  const severity = classification.severity;
  const isCritical = severity === 'critical';

  const initialModel = getModelById(classification.targetModelId);
  const initialTier = initialModel.tier;
  const cascadeTriggered = !isCritical && simulateFailure;
  const finalModel = cascadeTriggered ? getModelById('claude-opus') : initialModel;
  const finalTier = finalModel.tier;

  const outcome = isCritical
    ? 'frontier-policy'
    : cascadeTriggered
      ? 'cascade-fallback'
      : 'fast-direct';

  const jitter = Math.floor(Math.random() * 28);
  const latencyMs = cascadeTriggered
    ? initialModel.avgLatencyMs + finalModel.avgLatencyMs + jitter
    : finalModel.avgLatencyMs + jitter;

  const costUsd = finalModel.costPerTaskUsd;
  const savingsUsd = Math.max(0, FRONTIER_COST_USD - costUsd);
  const savingsPct = ((FRONTIER_COST_USD - costUsd) / FRONTIER_COST_USD) * 100;

  let routingReason = '';
  let cascadeReason: string | undefined;

  if (isCritical) {
    routingReason = `Intent & domain gate classified "${classification.domainLabel}" (complexity ${classification.complexityScore.toFixed(2)}). Auto-switched to ${finalModel.name} (${finalModel.provider} · ${finalModel.tierLabel}) to guarantee domain accuracy.`;
  } else if (cascadeTriggered) {
    cascadeReason = `Sanity-check failed on ${initialModel.name}: truncated response / missing structured schema fields detected. Auto-escalated mid-flight to ${finalModel.name}.`;
    routingReason = `Classifier initially routed "${classification.domainLabel}" to ${initialModel.name}, then triggered 100% Cascade Fallback to ${finalModel.name} upon sanity validation failure.`;
  } else {
    routingReason = `Domain "${classification.domainLabel}" (complexity ${classification.complexityScore.toFixed(2)}) cleared the >= 80% Pass@1 deploy gate. Routed to cheap model ${finalModel.name} ($${finalModel.costPerTaskUsd.toFixed(4)}/task).`;
  }

  // Extract speakers, metrics, and dates dynamically from the transcript
  const attendees: string[] = [];
  const speakerMatches = transcript.match(/(?:\[\d\d:\d\d\]\s*)?([A-Za-z0-9_-]+):/g) || [];
  speakerMatches.forEach((m) => {
    const name = m.replace(/\[\d\d:\d\d\]\s*/, '').replace(':', '').trim();
    if (name && !attendees.includes(name) && name.length < 25) attendees.push(name);
  });
  const money = transcript.match(/\$[\d,]+(?:\.\d+)?/g) || [];
  const dates = transcript.match(/\b(October \d\d?|November \d\d?|December \d\d?|Friday|Monday|Tuesday|Wednesday|Thursday|today|tomorrow)\b/gi) || [];

  let fallbackSummary = classification.customSummary;
  if (!fallbackSummary) {
    if (attendees.length > 0 || money.length > 0 || dates.length > 0) {
      fallbackSummary = `Transcript Answer & Deliverables: Attended by ${attendees.length ? attendees.join(', ') : 'Team members'}. Key financials/metrics identified: ${money.length ? Array.from(new Set(money)).join(', ') : 'Standard operational scope'}. Confirmed dates/deadlines: ${dates.length ? Array.from(new Set(dates)).join(', ') : 'Current sprint'}. All action items allocated below.`;
    } else {
      fallbackSummary = `Answered transcript: Processed input "${transcript.trim().slice(0, 90)}${transcript.trim().length > 90 ? '...' : ''}" through ${finalModel.name}. Extracted operational decisions, deliverables, and assignees.`;
    }
  }

  const executiveSummary =
    isMatchedExact && matchedPreset
      ? matchedPreset.simulatedSummary
      : fallbackSummary;

  // Extract structured deliverables dynamically
  let dynamicItems: ActionItem[] = [];
  const rawLines = transcript.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of rawLines) {
    const sm = line.match(/(?:\[\d\d:\d\d\]\s*)?([A-Za-z0-9_-]+):\s*(.*)/);
    if (sm) {
      const owner = sm[1];
      const task = sm[2];
      let deadline = 'Sprint End';
      for (const d of ['Friday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'today', 'tomorrow', 'Oct 22', 'Nov 15']) {
        if (task.toLowerCase().includes(d.toLowerCase())) {
          deadline = d;
          break;
        }
      }
      dynamicItems.push({ owner, task: task.slice(0, 110), deadline });
    }
  }

  if (dynamicItems.length === 0) {
    dynamicItems = [
      {
        owner: finalModel.name,
        task: `Completed analysis for "${transcript.trim().slice(0, 60)}..."`,
        deadline: 'Immediate',
      },
    ];
  }

  const actionItems =
    isMatchedExact && matchedPreset
      ? matchedPreset.simulatedActionItems
      : dynamicItems;

  const jsonRpcRequest = buildJsonRpcRequest(transcript, simulateFailure, requestId);

  const jsonRpcResponse = {
    jsonrpc: '2.0',
    id: requestId,
    result: {
      id: `task-${requestId}`,
      contextId: `ctx-${category}`,
      status: {
        state: 'completed',
        timestamp: new Date().toISOString(),
      },
      artifacts: [
        {
          artifactId: `art-${requestId}`,
          name: 'structured_routing_output',
          parts: [
            {
              kind: 'data',
              data: {
                executive_summary: executiveSummary,
                action_items: actionItems,
              },
            },
          ],
        },
      ],
      metadata: {
        a2a_protocol: '0.3.0',
        category,
        domain_label: classification.domainLabel,
        complexity_score: classification.complexityScore,
        severity,
        initial_model: initialModel.id,
        final_model: finalModel.id,
        initial_tier: initialTier,
        final_tier: finalTier,
        cascade_triggered: cascadeTriggered,
        cascade_reason: cascadeReason ?? null,
        routing_reason: routingReason,
        latency_ms: latencyMs,
        task_cost_usd: costUsd,
        frontier_baseline_usd: FRONTIER_COST_USD,
      },
    },
  };

  return {
    id: requestId,
    timestamp: new Date().toISOString(),
    promptPreview:
      transcript.trim().slice(0, 48) + (transcript.trim().length > 48 ? '...' : ''),
    category,
    domainLabel: classification.domainLabel,
    complexityScore: classification.complexityScore,
    severity,
    initialTier,
    finalTier,
    initialModel,
    finalModel,
    previousModel,
    outcome,
    cascadeTriggered,
    cascadeReason,
    routingReason,
    latencyMs,
    costUsd,
    frontierBaselineUsd: FRONTIER_COST_USD,
    savingsUsd,
    savingsPct,
    executiveSummary,
    actionItems,
    sourceMode: 'demo',
    jsonRpcRequest,
    jsonRpcResponse,
  };
}
