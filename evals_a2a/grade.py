import json
import math
import sys
from pathlib import Path
from typing import Any


def wilson_interval(successes: int, total: int, z: float = 1.96) -> tuple[float, float]:
    """Return lower and upper bounds for a 95% Wilson score confidence interval."""
    if total <= 0:
        return (0.0, 0.0)
    phat = successes / total
    denom = 1.0 + (z * z) / total
    center = phat + (z * z) / (2.0 * total)
    margin = z * math.sqrt((phat * (1.0 - phat) + (z * z) / (4.0 * total)) / total)
    low = max(0.0, (center - margin) / denom)
    high = min(1.0, (center + margin) / denom)
    return (round(low, 3), round(high, 3))


def score_attempt(output_text: str, required_terms: list[str], error: str | None) -> tuple[bool, list[str]]:
    """Deterministic anti-gaming check: no error and required facts/IDs/metrics appear."""
    if error or not output_text or not output_text.strip():
        return (False, ["empty_or_errored_output"])
    normalized = output_text.lower()
    missing = [term for term in required_terms if term.lower() not in normalized]
    return (len(missing) == 0, missing)


def evaluate_replay(replay_path: Path, min_retention: float = 0.80) -> dict[str, Any]:
    bundle = json.loads(replay_path.read_text(encoding="utf-8"))
    by_model: dict[str, list[dict[str, Any]]] = {}
    for item in bundle.get("runs", []):
        by_model.setdefault(item["model_config"], []).append(item)

    summaries: dict[str, dict[str, Any]] = {}
    # Track category breakdowns: {model_cfg: {category: [items]}}
    by_model_category: dict[str, dict[str, list[dict[str, Any]]]] = {}

    for model_cfg, items in by_model.items():
        total_attempts = 0
        passed_attempts = 0
        consistent_tasks = 0
        total_cost = 0.0
        cost_samples = 0
        total_latency = 0.0
        failure_reasons: dict[str, int] = {}

        cat_map: dict[str, list[dict[str, Any]]] = {}

        for item in items:
            cat = str(item.get("category") or "general")
            cat_map.setdefault(cat, []).append(item)

            req_terms = item.get("grading_spec", {}).get("required_terms", [])
            attempts = item.get("attempts", [])
            task_all_passed = len(attempts) > 0
            for att in attempts:
                total_attempts += 1
                total_latency += float(att.get("latency_ms") or 0.0)
                if att.get("cost_usd") is not None:
                    total_cost += float(att["cost_usd"])
                    cost_samples += 1
                ok, missing = score_attempt(att.get("output", ""), req_terms, att.get("error"))
                if ok:
                    passed_attempts += 1
                else:
                    task_all_passed = False
                    for m in missing:
                        key = f"missing:{m}"
                        failure_reasons[key] = failure_reasons.get(key, 0) + 1
            if task_all_passed:
                consistent_tasks += 1

        pass_at_1 = (passed_attempts / total_attempts) if total_attempts else 0.0
        pass_k = (consistent_tasks / len(items)) if items else 0.0
        ci_low, ci_high = wilson_interval(passed_attempts, total_attempts)
        avg_cost_per_task = (total_cost / len(items)) if (items and cost_samples > 0) else 0.0
        avg_latency_ms = round(total_latency / total_attempts, 1) if total_attempts else 0.0

        # Compute per-category stats for this model
        categories_stats: dict[str, dict[str, Any]] = {}
        for cat, c_items in cat_map.items():
            c_att = 0
            c_pass = 0
            c_cost = 0.0
            c_samples = 0
            for ci in c_items:
                r_terms = ci.get("grading_spec", {}).get("required_terms", [])
                for att in ci.get("attempts", []):
                    c_att += 1
                    if att.get("cost_usd") is not None:
                        c_cost += float(att["cost_usd"])
                        c_samples += 1
                    ok, _ = score_attempt(att.get("output", ""), r_terms, att.get("error"))
                    if ok:
                        c_pass += 1
            c_pass_at_1 = (c_pass / c_att) if c_att else 0.0
            c_ci_low, c_ci_high = wilson_interval(c_pass, c_att)
            c_avg_cost = (c_cost / len(c_items)) if (c_items and c_samples > 0) else 0.0
            categories_stats[cat] = {
                "tasks": len(c_items),
                "attempts": c_att,
                "passed_attempts": c_pass,
                "pass_at_1": round(c_pass_at_1, 3),
                "ci_95": [c_ci_low, c_ci_high],
                "avg_cost_per_task_usd": round(c_avg_cost, 6),
            }

        summaries[model_cfg] = {
            "tasks": len(items),
            "attempts": total_attempts,
            "passed_attempts": passed_attempts,
            "pass_at_1": round(pass_at_1, 3),
            "ci_95": [ci_low, ci_high],
            "pass_all_runs": round(pass_k, 3),
            "avg_latency_ms": avg_latency_ms,
            "total_cost_usd": round(total_cost, 6),
            "avg_cost_per_task_usd": round(avg_cost_per_task, 6),
            "top_failures": sorted(failure_reasons.items(), key=lambda x: -x[1])[:5],
            "categories": categories_stats,
        }

    models = list(summaries.keys())
    verdict = "INSUFFICIENT_MODELS"
    gate_passed = True
    headline = ""
    category_routing: dict[str, dict[str, Any]] = {}
    routing_policy: dict[str, str] = {}

    if len(models) >= 2:
        frontier_m, cheap_m = models[0], models[1]
        f_stats, c_stats = summaries[frontier_m], summaries[cheap_m]
        f_score = max(f_stats["pass_at_1"], 1e-9)
        retention = c_stats["pass_at_1"] / f_score
        cost_ratio = (
            (c_stats["avg_cost_per_task_usd"] / f_stats["avg_cost_per_task_usd"])
            if f_stats["avg_cost_per_task_usd"] > 0
            else 0.0
        )
        gate_passed = retention >= min_retention
        verdict = "PASS_DEPLOY_GATE" if gate_passed else "BLOCK_DEPLOY_GATE"
        headline = (
            f"{cheap_m} retains {retention * 100:.1f}% of {frontier_m} quality "
            f"({c_stats['pass_at_1']*100:.1f}% vs {f_stats['pass_at_1']*100:.1f}%, 95% CI {c_stats['ci_95']}) "
            f"at {cost_ratio * 100:.1f}% cost/task -> {verdict}"
        )

        # Generate category-level routing policy
        all_cats = set(f_stats.get("categories", {}).keys()).union(c_stats.get("categories", {}).keys())
        for cat in sorted(all_cats):
            f_cat = f_stats.get("categories", {}).get(cat, {"pass_at_1": 0.0, "ci_95": [0.0, 0.0], "avg_cost_per_task_usd": 0.0})
            c_cat = c_stats.get("categories", {}).get(cat, {"pass_at_1": 0.0, "ci_95": [0.0, 0.0], "avg_cost_per_task_usd": 0.0})
            f_cat_score = max(f_cat["pass_at_1"], 1e-9)
            cat_retention = c_cat["pass_at_1"] / f_cat_score
            selected = "cheap" if cat_retention >= min_retention else "frontier"
            routing_policy[cat] = selected
            category_routing[cat] = {
                "frontier_pass_at_1": f_cat["pass_at_1"],
                "frontier_ci_95": f_cat["ci_95"],
                "cheap_pass_at_1": c_cat["pass_at_1"],
                "cheap_ci_95": c_cat["ci_95"],
                "retention": round(cat_retention, 3),
                "selected_tier": selected,
                "recommended_model": cheap_m if selected == "cheap" else frontier_m,
            }

    return {
        "gate_passed": gate_passed,
        "min_retention_threshold": min_retention,
        "headline": headline,
        "models": summaries,
        "category_routing": category_routing,
        "routing_policy": routing_policy,
    }


def export_routing_policy(eval_summary: dict[str, Any], output_path: Path) -> dict[str, Any]:
    """Export the category routing policy to JSON for the auto-router."""
    models = list(eval_summary.get("models", {}).keys())
    frontier_model = models[0] if len(models) >= 1 else "frontier-default"
    cheap_model = models[1] if len(models) >= 2 else "fast-default"

    policy_payload = {
        "version": "1.0",
        "min_retention_threshold": eval_summary.get("min_retention_threshold", 0.80),
        "frontier_model": frontier_model,
        "cheap_model": cheap_model,
        "default_tier": "frontier",
        "category_tiers": eval_summary.get("routing_policy", {}),
        "category_details": eval_summary.get("category_routing", {}),
    }
    output_path.write_text(json.dumps(policy_payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return policy_payload


def render_markdown_report(eval_summary: dict[str, Any], out_md: Path) -> None:
    lines = [
        "# A2A Model Cost vs. Quality Evaluation Report",
        "",
        f"**Headline Verdict:** {eval_summary.get('headline') or 'Pending multi-model run'}",
        f"**Deploy Gate (`min_retention={eval_summary['min_retention_threshold']}`):** "
        f"{'PASSED' if eval_summary['gate_passed'] else 'BLOCKED'}",
        "",
        "## Overall Model Comparison",
        "",
        "| Model Config | Pass@1 | 95% Wilson CI | All-Runs Consistent | Avg Latency (ms) | Avg Cost / Task (USD) | Top Failure Causes |",
        "|---|---:|---:|---:|---:|---:|---|",
    ]
    for model_name, s in eval_summary.get("models", {}).items():
        fails = ", ".join(f"{k} ({v})" for k, v in s.get("top_failures", [])) or "None"
        lines.append(
            f"| `{model_name}` | {s['pass_at_1']*100:.1f}% | {s['ci_95'][0]*100:.1f}%–{s['ci_95'][1]*100:.1f}% | "
            f"{s['pass_all_runs']*100:.1f}% | {s['avg_latency_ms']} | ${s['avg_cost_per_task_usd']:.6f} | {fails} |"
        )

    # Category breakdown table
    cat_routing = eval_summary.get("category_routing", {})
    if cat_routing:
        lines.extend([
            "",
            "## Category Breakdown & Auto-Routing Policy",
            "",
            "| Category | Frontier Pass@1 | Cheap Pass@1 | Quality Retention | Auto-Routed Tier | Selected Model |",
            "|---|---:|---:|---:|:---:|---|",
        ])
        for cat, det in cat_routing.items():
            f_p = f"{det['frontier_pass_at_1']*100:.1f}%"
            c_p = f"{det['cheap_pass_at_1']*100:.1f}%"
            ret = f"{det['retention']*100:.1f}%"
            tier = f"**{det['selected_tier'].upper()}**"
            model = f"`{det['recommended_model']}`"
            lines.append(f"| `{cat}` | {f_p} | {c_p} | {ret} | {tier} | {model} |")

    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    threshold = float(sys.argv[1]) if len(sys.argv) > 1 else 0.80
    summary = evaluate_replay(base / "replay_results.json", min_retention=threshold)
    export_routing_policy(summary, base / "routing_policy.json")
    render_markdown_report(summary, base.parent / "EVAL_REPORT.md")
    print(json.dumps(summary, indent=2))
    if not summary["gate_passed"]:
        sys.exit(1)
