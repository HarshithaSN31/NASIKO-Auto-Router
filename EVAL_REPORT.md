# A2A Model Cost vs. Quality Evaluation Report

**Headline Verdict:** fast-default retains 100.0% of frontier-default quality (86.7% vs 86.7%, 95% CI [0.703, 0.947]) at 0.0% cost/task -> PASS_DEPLOY_GATE
**Deploy Gate (`min_retention=0.8`):** PASSED

## Overall Model Comparison

| Model Config | Pass@1 | 95% Wilson CI | All-Runs Consistent | Avg Latency (ms) | Avg Cost / Task (USD) | Top Failure Causes |
|---|---:|---:|---:|---:|---:|---|
| `frontier-default` | 86.7% | 70.3%–94.7% | 86.7% | 94.2 | $0.000000 | missing:Lee (2), missing:Nadia (2), missing:15 minutes (2), missing:60 seconds (2), missing:Brian (2) |
| `fast-default` | 86.7% | 70.3%–94.7% | 86.7% | 87.1 | $0.000000 | missing:Lee (2), missing:Nadia (2), missing:15 minutes (2), missing:60 seconds (2), missing:Brian (2) |

## Category Breakdown & Auto-Routing Policy

| Category | Frontier Pass@1 | Cheap Pass@1 | Quality Retention | Auto-Routed Tier | Selected Model |
|---|---:|---:|---:|:---:|---|
| `ai-model-tuning` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `api-gateway-refactor` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `billing-ops` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `customer-success` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `data-pipeline` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `disaster-recovery` | 0.0% | 0.0% | 0.0% | **FRONTIER** | `frontier-default` |
| `finance-quarterly-close` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `incident-postmortem` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `infrastructure-migration` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `mobile-release` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `onboarding-automation` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `product-launch` | 0.0% | 0.0% | 0.0% | **FRONTIER** | `frontier-default` |
| `security-compliance` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `sprint-planning` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |
| `vendor-review` | 100.0% | 100.0% | 100.0% | **CHEAP** | `fast-default` |


## 3-Way Strategy Comparison: All-Frontier vs. All-Cheap vs. Eval-Driven Auto-Routed

| Strategy | Pass@1 Quality | 95% Wilson CI | Avg Latency | Cost Savings vs Frontier | Workload on Cheap Tier |
|---|---:|---:|---:|---:|---:|
| **All-Frontier** | 86.7% | 70.3%–94.7% | 94.2 ms | 0.0% | 0.0% |
| **All-Cheap** | 86.7% | 70.3%–94.7% | 87.1 ms | 80.0% | 100.0% |
| **Auto-Routed** | 86.7% | 70.3%–94.7% | 88.3 ms | 72.0% | 86.7% |

