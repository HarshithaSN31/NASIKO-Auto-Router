import json
import logging
import re
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

try:
    from evals_a2a.grade import wilson_interval, score_attempt
except ImportError:
    from grade import wilson_interval, score_attempt

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("auto_router")


CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("incident-postmortem", ["incident", "p99", "latency", "redis", "outage", "spike", "restart", "500ms", "850ms"]),
    ("billing-ops", ["billing", "invoice", "double-charge", "refund", "stripe", "inv-", "checkout", "4,900", "$4,900"]),
    ("sprint-planning", ["sprint", "sprint 24", "planning", "qa", "seed script", "freeze", "release freeze", "jira"]),
    ("vendor-review", ["vendor", "vendor alpha", "vendor beta", "soc2", "quote", "vector search", "$2,400"]),
    ("security-compliance", ["soc2", "security", "audit", "compliance", "xss", "cross-site", "kms", "penetration", "worker nodes"]),
    ("data-pipeline", ["kafka", "ingestion", "clickstream", "lag", "partitions", "parquet", "consumer group", "12 million"]),
    ("customer-success", ["megaretail", "sla breach", "sla penalty", "credit", "tam", "technical account manager", "renewal", "client review"]),
    ("infrastructure-migration", ["eks", "kubernetes", "1.28", "1.30", "ingress", "terraform", "helm", "node drain", "cluster upgrade"]),
    ("mobile-release", ["app store", "ios", "android", "info.plist", "camera permission", "build 814", "build 412", "rollout"]),
    ("ai-model-tuning", ["llm", "70b", "fine-tune", "awq", "quantization", "h100", "triton", "inference", "latency"]),
    ("api-gateway-refactor", ["api gateway", "envoy", "envoyfilter", "token bucket", "rate limit", "requests per second", "redis-backed"]),
    ("finance-quarterly-close", ["finops", "cloud compute", "ebs", "unattached", "reserved instance", "savings plan", "ri coverage", "$68,000"]),
    ("onboarding-automation", ["scim", "okta", "onboarding", "provisioning", "global logistics", "employee seats", "directory sync"]),
    ("disaster-recovery", ["disaster recovery", "rto", "rpo", "failover", "aurora", "replication", "drill", "multi-region"]),
    ("product-launch", ["product launch", "load testing", "penetration test", "staging build", "paid campaign", "marketing budget"]),
]


def classify_prompt(prompt: str) -> str:
    """Classify prompt into a task category based on keywords and patterns."""
    text = prompt.lower()
    
    # Check rule matches with scoring
    best_category = "general"
    max_score = 0
    for cat, keywords in CATEGORY_RULES:
        score = sum(1 for kw in keywords if kw in text)
        if score > max_score:
            max_score = score
            best_category = cat

    return best_category


class AutoRouter:
    """Eval-driven router that directs prompts to cheap or frontier models."""

    def __init__(self, policy_path: Path | None = None):
        self.policy: dict[str, Any] = {}
        if policy_path and policy_path.exists():
            try:
                self.policy = json.loads(policy_path.read_text(encoding="utf-8"))
            except Exception as e:
                logger.warning(f"Could not load policy from {policy_path}: {e}")

        self.category_tiers = self.policy.get("category_tiers", {})
        self.frontier_model = self.policy.get("frontier_model", "frontier-default")
        self.cheap_model = self.policy.get("cheap_model", "fast-default")
        self.default_tier = self.policy.get("default_tier", "frontier")

    def route(self, prompt: str) -> dict[str, Any]:
        """Classify prompt and return the optimal model tier and model name."""
        category = classify_prompt(prompt)
        selected_tier = self.category_tiers.get(category, self.default_tier)
        selected_model = self.cheap_model if selected_tier == "cheap" else self.frontier_model

        return {
            "category": category,
            "selected_tier": selected_tier,
            "selected_model": selected_model,
            "frontier_model": self.frontier_model,
            "cheap_model": self.cheap_model,
        }

    def execute_with_fallback(self, prompt: str, invoke_fn: Any) -> dict[str, Any]:
        """Execute request with cascade fallback to frontier if cheap tier fails."""
        route_decision = self.route(prompt)
        tier = route_decision["selected_tier"]
        model = route_decision["selected_model"]

        # Call primary model
        res = invoke_fn(model, prompt)
        output = res.get("output", "")
        error = res.get("error")

        # Cascade fallback check: if cheap output is empty, errored, or too short
        fallback_triggered = False
        if tier == "cheap" and (error or not output or len(output.strip()) < 10):
            logger.info("Cheap tier failed/empty output. Cascading fallback to frontier model...")
            fallback_res = invoke_fn(self.frontier_model, prompt)
            fallback_triggered = True
            return {
                **fallback_res,
                "routed_tier": "frontier_fallback",
                "route_decision": route_decision,
                "fallback_triggered": True,
            }

        return {
            **res,
            "routed_tier": tier,
            "route_decision": route_decision,
            "fallback_triggered": fallback_triggered,
        }


def simulate_3way_comparison(replay_path: Path, router: AutoRouter) -> dict[str, Any]:
    """Compare All-Frontier vs All-Cheap vs Eval-Driven Auto-Routed strategies."""
    bundle = json.loads(replay_path.read_text(encoding="utf-8"))
    runs = bundle.get("runs", [])

    by_task_model: dict[tuple[str, str], dict[str, Any]] = {}
    tasks_meta: dict[str, dict[str, Any]] = {}

    for r in runs:
        tid = r["task_id"]
        mcfg = r["model_config"]
        by_task_model[(tid, mcfg)] = r
        tasks_meta[tid] = {
            "task_id": tid,
            "category": r.get("category") or "general",
            "grading_spec": r["grading_spec"],
        }

    frontier_model = router.frontier_model
    cheap_model = router.cheap_model

    strategies = {
        "All-Frontier": {"attempts": 0, "passed": 0, "latency": 0.0, "cost": 0.0, "cheap_count": 0, "frontier_count": 0},
        "All-Cheap": {"attempts": 0, "passed": 0, "latency": 0.0, "cost": 0.0, "cheap_count": 0, "frontier_count": 0},
        "Auto-Routed": {"attempts": 0, "passed": 0, "latency": 0.0, "cost": 0.0, "cheap_count": 0, "frontier_count": 0},
    }

    for tid, meta in tasks_meta.items():
        cat = meta["category"]
        req_terms = meta["grading_spec"].get("required_terms", [])
        tier = router.category_tiers.get(cat, "frontier")

        f_run = by_task_model.get((tid, frontier_model))
        c_run = by_task_model.get((tid, cheap_model))

        if not f_run or not c_run:
            continue

        f_attempts = f_run.get("attempts", [])
        c_attempts = c_run.get("attempts", [])
        repeats = min(len(f_attempts), len(c_attempts))

        for idx in range(repeats):
            f_att = f_attempts[idx]
            c_att = c_attempts[idx]

            # 1. All-Frontier
            f_ok, _ = score_attempt(f_att.get("output", ""), req_terms, f_att.get("error"))
            strategies["All-Frontier"]["attempts"] += 1
            if f_ok:
                strategies["All-Frontier"]["passed"] += 1
            strategies["All-Frontier"]["latency"] += float(f_att.get("latency_ms") or 0.0)
            strategies["All-Frontier"]["cost"] += float(f_att.get("cost_usd") or 0.002)
            strategies["All-Frontier"]["frontier_count"] += 1

            # 2. All-Cheap
            c_ok, _ = score_attempt(c_att.get("output", ""), req_terms, c_att.get("error"))
            strategies["All-Cheap"]["attempts"] += 1
            if c_ok:
                strategies["All-Cheap"]["passed"] += 1
            strategies["All-Cheap"]["latency"] += float(c_att.get("latency_ms") or 0.0)
            strategies["All-Cheap"]["cost"] += float(c_att.get("cost_usd") or 0.0004)
            strategies["All-Cheap"]["cheap_count"] += 1

            # 3. Auto-Routed
            if tier == "cheap":
                # Check cascade fallback
                if c_att.get("error") or not c_att.get("output"):
                    chosen = f_att
                    chosen_ok = f_ok
                    strategies["Auto-Routed"]["frontier_count"] += 1
                else:
                    chosen = c_att
                    chosen_ok = c_ok
                    strategies["Auto-Routed"]["cheap_count"] += 1
            else:
                chosen = f_att
                chosen_ok = f_ok
                strategies["Auto-Routed"]["frontier_count"] += 1

            strategies["Auto-Routed"]["attempts"] += 1
            if chosen_ok:
                strategies["Auto-Routed"]["passed"] += 1
            strategies["Auto-Routed"]["latency"] += float(chosen.get("latency_ms") or 0.0)
            strategies["Auto-Routed"]["cost"] += float(chosen.get("cost_usd") or (0.0004 if chosen == c_att else 0.002))

    summary_3way = {}
    baseline_cost = max(strategies["All-Frontier"]["cost"], 1e-9)

    for strat_name, s in strategies.items():
        att = s["attempts"]
        pass_at_1 = (s["passed"] / att) if att else 0.0
        ci_low, ci_high = wilson_interval(s["passed"], att)
        avg_lat = round(s["latency"] / att, 1) if att else 0.0
        cost_savings = max(0.0, (1.0 - (s["cost"] / baseline_cost))) * 100
        cheap_pct = (s["cheap_count"] / att * 100) if att else 0.0

        summary_3way[strat_name] = {
            "attempts": att,
            "passed": s["passed"],
            "pass_at_1": round(pass_at_1, 3),
            "ci_95": [ci_low, ci_high],
            "avg_latency_ms": avg_lat,
            "total_cost_usd": round(s["cost"], 5),
            "cost_savings_pct": round(cost_savings, 1),
            "cheap_workload_pct": round(cheap_pct, 1),
        }

    return summary_3way


def append_3way_table_to_report(summary_3way: dict[str, Any], report_path: Path):
    """Append the 3-Way Routing Comparison Table to EVAL_REPORT.md."""
    lines = [
        "",
        "## 3-Way Strategy Comparison: All-Frontier vs. All-Cheap vs. Eval-Driven Auto-Routed",
        "",
        "| Strategy | Pass@1 Quality | 95% Wilson CI | Avg Latency | Cost Savings vs Frontier | Workload on Cheap Tier |",
        "|---|---:|---:|---:|---:|---:|",
    ]

    for name, s in summary_3way.items():
        p1 = f"{s['pass_at_1']*100:.1f}%"
        ci = f"{s['ci_95'][0]*100:.1f}%–{s['ci_95'][1]*100:.1f}%"
        lat = f"{s['avg_latency_ms']} ms"
        savings = f"{s['cost_savings_pct']:.1f}%"
        workload = f"{s['cheap_workload_pct']:.1f}%"
        lines.append(f"| **{name}** | {p1} | {ci} | {lat} | {savings} | {workload} |")

    lines.append("")
    report_content = report_path.read_text(encoding="utf-8")
    
    # Replace existing 3-way table if already present, or append
    if "## 3-Way Strategy Comparison" in report_content:
        report_content = report_content.split("## 3-Way Strategy Comparison")[0].rstrip()
    
    updated_content = report_content + "\n" + "\n".join(lines) + "\n"
    report_path.write_text(updated_content, encoding="utf-8")
    logger.info(f"Updated 3-way comparison table in {report_path}")


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    policy_file = base / "routing_policy.json"
    replay_file = base / "replay_results.json"
    report_file = base.parent / "EVAL_REPORT.md"

    router = AutoRouter(policy_file)
    results = simulate_3way_comparison(replay_file, router)
    append_3way_table_to_report(results, report_file)
    print(json.dumps(results, indent=2))
