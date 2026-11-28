import json
import math
from pathlib import Path
import pytest

from evals_a2a.harvest import build_dataset
from evals_a2a.grade import wilson_interval, score_attempt, evaluate_replay, render_markdown_report, export_routing_policy
from evals_a2a.auto_router import classify_prompt, AutoRouter, simulate_3way_comparison, append_3way_table_to_report


class TestDatasetHarvesting:
    def test_leak_free_dataset_structure(self, tmp_path: Path):
        """Ensure candidate_input does not leak expected keywords or reference answers."""
        sample_file = tmp_path / "sample.jsonl"
        sample_file.write_text(
            json.dumps({
                "id": "task-test-01",
                "category": "incident-review",
                "input_prompt": "Process this transcript:\n[00:00] Alice: The database crashed.\n[00:10] Bob: Let us restart it.",
                "expected_keywords": ["Alice", "Bob", "database"],
                "reference_answer": "Alice reported database crash; Bob suggested restart."
            }) + "\n",
            encoding="utf-8"
        )
        output_file = tmp_path / "dataset.json"
        dataset = build_dataset(sample_file, output_file)

        assert dataset["valid_tasks_harvested"] == 1
        assert dataset["raw_sessions_seen"] == 1
        assert len(dataset["tasks"]) == 1

        task = dataset["tasks"][0]
        assert task["task_id"] == "task-test-01"
        assert task["category"] == "incident-review"

        # Leak-free candidate input validation
        candidate = task["candidate_input"]
        assert "prompt" in candidate
        assert "task_id" in candidate
        assert "expected_keywords" not in candidate
        assert "reference_answer" not in candidate
        assert "required_terms" not in candidate

        # Grading spec separation
        grading = task["grading_spec"]
        assert grading["required_terms"] == ["Alice", "Bob", "database"]
        assert grading["reference_answer"] == "Alice reported database crash; Bob suggested restart."

    def test_harvest_skips_empty_lines_and_validates_prompt(self, tmp_path: Path):
        """Verify empty lines are ignored and records without input_prompt raise ValueError."""
        raw_file = tmp_path / "corrupt.jsonl"
        raw_file.write_text(
            "\n\n" + json.dumps({"id": "task-bad", "category": "broken"}) + "\n",
            encoding="utf-8"
        )
        out_file = tmp_path / "dataset.json"
        with pytest.raises(ValueError, match="missing valid input_prompt"):
            build_dataset(raw_file, out_file)

    def test_sample_conversations_has_15_transcripts_with_90_plus_words(self):
        """Validate sample_conversations.jsonl contains 15 tasks, all meeting 90+ words requirement."""
        root = Path(__file__).resolve().parent.parent / "evals_a2a" / "sample_conversations.jsonl"
        assert root.exists(), f"Missing {root}"

        tasks = []
        with root.open("r", encoding="utf-8-sig") as f:
            for line in f:
                stripped = line.strip()
                if stripped:
                    tasks.append(json.loads(stripped))

        assert len(tasks) == 15, f"Expected 15 tasks, found {len(tasks)}"

        for idx, task in enumerate(tasks, start=1):
            prompt = task["input_prompt"]
            word_count = len(prompt.split())
            assert word_count >= 90, (
                f"Task {task.get('id', idx)} prompt has only {word_count} words (< 90 words)"
            )
            assert len(task.get("expected_keywords", [])) >= 5, (
                f"Task {task.get('id', idx)} should have at least 5 expected keywords"
            )
            assert bool(task.get("reference_answer")), (
                f"Task {task.get('id', idx)} missing reference_answer"
            )


class TestDeterministicGradingAndWilsonCI:
    def test_wilson_interval_bounds(self):
        """Verify Wilson 95% confidence interval formula and edge cases."""
        # Zero sample
        assert wilson_interval(0, 0) == (0.0, 0.0)

        # 100% success (10/10)
        low, high = wilson_interval(10, 10)
        assert 0.65 < low < 0.75
        assert high == 1.0

        # 0% success (0/10)
        low, high = wilson_interval(0, 10)
        assert low == 0.0
        assert 0.25 < high < 0.35

        # 50% success (50/100)
        low, high = wilson_interval(50, 100)
        assert 0.40 <= low < 0.50
        assert 0.50 < high <= 0.60
        # Wilson score is symmetric around 0.5 for p=0.5
        assert math.isclose(0.5 - low, high - 0.5, abs_tol=0.01)

    def test_score_attempt_case_insensitive_and_deterministic(self):
        """Check required keywords matching is case-insensitive, complete, and anti-gaming."""
        req = ["October 22", "$40,000", "Priya"]

        # Full match
        passed, missing = score_attempt(
            "Priya presented the launch plan for october 22 with budget of $40,000.",
            req,
            error=None
        )
        assert passed is True
        assert missing == []

        # Partial match
        passed, missing = score_attempt(
            "Priya presented the launch plan for october 22.",
            req,
            error=None
        )
        assert passed is False
        assert missing == ["$40,000"]

        # Errored output
        passed, missing = score_attempt(
            "October 22 $40,000 Priya",
            req,
            error="cli_timeout"
        )
        assert passed is False
        assert "empty_or_errored_output" in missing

        # Empty text
        passed, missing = score_attempt("", req, error=None)
        assert passed is False
        assert "empty_or_errored_output" in missing


class TestDeployGateBlocking:
    def test_deploy_gate_blocks_on_low_retention(self, tmp_path: Path):
        """Verify deploy gate blocks when cheap model retains less than threshold quality."""
        replay_file = tmp_path / "replay.json"
        bundle = {
            "agent_id": "test-agent",
            "models": ["frontier-default", "cheap-default"],
            "repeats": 1,
            "runs": [
                # Frontier passes 2/2
                {
                    "task_id": "t1",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["alpha"]},
                    "attempts": [{"output": "alpha found", "error": None, "latency_ms": 100}]
                },
                {
                    "task_id": "t2",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["beta"]},
                    "attempts": [{"output": "beta found", "error": None, "latency_ms": 100}]
                },
                # Cheap passes 1/2 -> retention = 0.5 / 1.0 = 50% (< 80%)
                {
                    "task_id": "t1",
                    "model_config": "cheap-default",
                    "grading_spec": {"required_terms": ["alpha"]},
                    "attempts": [{"output": "alpha found", "error": None, "latency_ms": 80}]
                },
                {
                    "task_id": "t2",
                    "model_config": "cheap-default",
                    "grading_spec": {"required_terms": ["beta"]},
                    "attempts": [{"output": "wrong output", "error": None, "latency_ms": 80}]
                },
            ]
        }
        replay_file.write_text(json.dumps(bundle), encoding="utf-8")
        eval_result = evaluate_replay(replay_file, min_retention=0.80)

        assert eval_result["gate_passed"] is False
        assert "BLOCK_DEPLOY_GATE" in eval_result["headline"]
        assert eval_result["models"]["frontier-default"]["pass_at_1"] == 1.0
        assert eval_result["models"]["cheap-default"]["pass_at_1"] == 0.5

    def test_deploy_gate_passes_when_retention_exceeds_threshold(self, tmp_path: Path):
        """Verify deploy gate passes when retention is above threshold."""
        replay_file = tmp_path / "replay.json"
        bundle = {
            "agent_id": "test-agent",
            "models": ["frontier-default", "cheap-default"],
            "repeats": 1,
            "runs": [
                {
                    "task_id": "t1",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["key"]},
                    "attempts": [{"output": "key", "error": None, "latency_ms": 120}]
                },
                {
                    "task_id": "t1",
                    "model_config": "cheap-default",
                    "grading_spec": {"required_terms": ["key"]},
                    "attempts": [{"output": "key", "error": None, "latency_ms": 90}]
                },
            ]
        }
        replay_file.write_text(json.dumps(bundle), encoding="utf-8")
        eval_result = evaluate_replay(replay_file, min_retention=0.80)

        assert eval_result["gate_passed"] is True
        assert "PASS_DEPLOY_GATE" in eval_result["headline"]

    def test_render_markdown_report_structure(self, tmp_path: Path):
        """Verify markdown report rendering includes table, headline, and CI intervals."""
        report_file = tmp_path / "EVAL_REPORT.md"
        summary = {
            "headline": "cheap retains 90% of frontier quality -> PASS_DEPLOY_GATE",
            "min_retention_threshold": 0.80,
            "gate_passed": True,
            "models": {
                "frontier-default": {
                    "pass_at_1": 1.0,
                    "ci_95": [0.72, 1.0],
                    "pass_all_runs": 1.0,
                    "avg_latency_ms": 1500.0,
                    "avg_cost_per_task_usd": 0.002,
                    "top_failures": []
                }
            }
        }
        render_markdown_report(summary, report_file)
        content = report_file.read_text(encoding="utf-8")

        assert "# A2A Model Cost vs. Quality Evaluation Report" in content
        assert "PASS_DEPLOY_GATE" in content
        assert "| `frontier-default` | 100.0% | 72.0%–100.0% |" in content


class TestAutoRouterAndRoutingPolicy:
    def test_routing_policy_assignment_by_category_retention(self, tmp_path: Path):
        """Verify routing_policy maps high-retention categories to cheap and low to frontier."""
        replay_file = tmp_path / "replay.json"
        bundle = {
            "agent_id": "test-agent",
            "models": ["frontier-default", "cheap-default"],
            "repeats": 1,
            "runs": [
                # Category 1: High retention (both pass -> retention = 1.0 >= 0.8)
                {
                    "task_id": "t1",
                    "category": "incident-postmortem",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["p99"]},
                    "attempts": [{"output": "p99 latency", "error": None}]
                },
                {
                    "task_id": "t1",
                    "category": "incident-postmortem",
                    "model_config": "cheap-default",
                    "grading_spec": {"required_terms": ["p99"]},
                    "attempts": [{"output": "p99 latency", "error": None}]
                },
                # Category 2: Low retention (frontier passes, cheap fails -> retention = 0.0 < 0.8)
                {
                    "task_id": "t2",
                    "category": "billing-ops",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["refund"]},
                    "attempts": [{"output": "full refund issued", "error": None}]
                },
                {
                    "task_id": "t2",
                    "category": "billing-ops",
                    "model_config": "cheap-default",
                    "grading_spec": {"required_terms": ["refund"]},
                    "attempts": [{"output": "charge failed", "error": None}]
                },
            ]
        }
        replay_file.write_text(json.dumps(bundle), encoding="utf-8")
        eval_result = evaluate_replay(replay_file, min_retention=0.80)

        policy_file = tmp_path / "routing_policy.json"
        policy = export_routing_policy(eval_result, policy_file)

        assert policy_file.exists()
        assert policy["category_tiers"]["incident-postmortem"] == "cheap"
        assert policy["category_tiers"]["billing-ops"] == "frontier"
        assert policy["frontier_model"] == "frontier-default"
        assert policy["cheap_model"] == "cheap-default"

    def test_classify_prompt_identifies_domains(self):
        """Verify prompt classifier maps text to expected categories."""
        assert classify_prompt("Redis cluster p99 latency spiked to 850ms during incident") == "incident-postmortem"
        assert classify_prompt("Customer double-charge invoice INV-8821 refund on stripe") == "billing-ops"
        assert classify_prompt("Sprint 24 planning release freeze and QA database seed script") == "sprint-planning"
        assert classify_prompt("Selected Vendor Alpha with SOC2 compliance and $2,400 monthly quote") == "vendor-review"
        assert classify_prompt("EKS cluster upgrade from 1.28 to 1.30 with node drain") == "infrastructure-migration"
        assert classify_prompt("Unrelated random generic text without keywords") == "general"

    def test_auto_router_routing_decision(self, tmp_path: Path):
        """Verify AutoRouter selects tier and model based on loaded policy."""
        policy_file = tmp_path / "policy.json"
        policy_file.write_text(json.dumps({
            "version": "1.0",
            "frontier_model": "frontier-default",
            "cheap_model": "fast-default",
            "default_tier": "frontier",
            "category_tiers": {
                "incident-postmortem": "cheap",
                "billing-ops": "frontier"
            }
        }), encoding="utf-8")

        router = AutoRouter(policy_file)

        # Incident prompt -> cheap tier
        decision1 = router.route("Incident postmortem with Redis p99 spike")
        assert decision1["category"] == "incident-postmortem"
        assert decision1["selected_tier"] == "cheap"
        assert decision1["selected_model"] == "fast-default"

        # Billing prompt -> frontier tier
        decision2 = router.route("Billing escalation regarding invoice refund")
        assert decision2["category"] == "billing-ops"
        assert decision2["selected_tier"] == "frontier"
        assert decision2["selected_model"] == "frontier-default"

    def test_auto_router_cascade_fallback_on_cheap_failure(self, tmp_path: Path):
        """Verify cascade fallback invokes frontier model when cheap model returns empty/errored output."""
        policy_file = tmp_path / "policy.json"
        policy_file.write_text(json.dumps({
            "frontier_model": "frontier-default",
            "cheap_model": "fast-default",
            "default_tier": "frontier",
            "category_tiers": {"incident-postmortem": "cheap"}
        }), encoding="utf-8")

        router = AutoRouter(policy_file)

        calls = []

        def mock_invoke(model: str, prompt: str):
            calls.append(model)
            if model == "fast-default":
                # Cheap model fails with empty output
                return {"output": "", "error": "timeout", "latency_ms": 100}
            else:
                # Frontier model succeeds
                return {"output": "Redis pool fixed by Ops.", "error": None, "latency_ms": 300}

        result = router.execute_with_fallback("Incident postmortem with p99 spike", mock_invoke)

        assert calls == ["fast-default", "frontier-default"]
        assert result["fallback_triggered"] is True
        assert result["routed_tier"] == "frontier_fallback"
        assert "Redis pool fixed" in result["output"]

    def test_3way_comparison_simulation(self, tmp_path: Path):
        """Verify 3-way simulation accurately calculates All-Frontier, All-Cheap, and Auto-Routed metrics."""
        replay_file = tmp_path / "replay.json"
        policy_file = tmp_path / "policy.json"

        policy_file.write_text(json.dumps({
            "frontier_model": "frontier-default",
            "cheap_model": "fast-default",
            "category_tiers": {
                "incident-postmortem": "cheap",
                "billing-ops": "frontier"
            }
        }), encoding="utf-8")

        bundle = {
            "runs": [
                # Task 1: incident-postmortem (routed to cheap: cheap passes, frontier passes)
                {
                    "task_id": "t1",
                    "category": "incident-postmortem",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["p99"]},
                    "attempts": [{"output": "p99", "error": None, "latency_ms": 100, "cost_usd": 0.002}]
                },
                {
                    "task_id": "t1",
                    "category": "incident-postmortem",
                    "model_config": "fast-default",
                    "grading_spec": {"required_terms": ["p99"]},
                    "attempts": [{"output": "p99", "error": None, "latency_ms": 50, "cost_usd": 0.0004}]
                },
                # Task 2: billing-ops (routed to frontier: frontier passes, cheap fails)
                {
                    "task_id": "t2",
                    "category": "billing-ops",
                    "model_config": "frontier-default",
                    "grading_spec": {"required_terms": ["refund"]},
                    "attempts": [{"output": "refund", "error": None, "latency_ms": 100, "cost_usd": 0.002}]
                },
                {
                    "task_id": "t2",
                    "category": "billing-ops",
                    "model_config": "fast-default",
                    "grading_spec": {"required_terms": ["refund"]},
                    "attempts": [{"output": "other", "error": None, "latency_ms": 50, "cost_usd": 0.0004}]
                },
            ]
        }
        replay_file.write_text(json.dumps(bundle), encoding="utf-8")

        router = AutoRouter(policy_file)
        results = simulate_3way_comparison(replay_file, router)

        assert "All-Frontier" in results
        assert "All-Cheap" in results
        assert "Auto-Routed" in results

        assert results["All-Frontier"]["pass_at_1"] == 1.0
        assert results["All-Cheap"]["pass_at_1"] == 0.5
        # Auto-routed routed t1 to cheap (pass) and t2 to frontier (pass) -> 100% quality retention!
        assert results["Auto-Routed"]["pass_at_1"] == 1.0
        assert results["Auto-Routed"]["cost_savings_pct"] > 0


class TestLocalAgentA2AProtocol:
    def test_agent_card_structure(self):
        """Verify local agent card conforms to A2A v0.3.0 schema."""
        from evals_a2a.local_agent import AGENT_CARD, extract_action_items

        assert AGENT_CARD["protocolVersion"] == "0.3.0"
        assert "url" in AGENT_CARD
        assert len(AGENT_CARD.get("skills", [])) > 0
        assert "capabilities" in AGENT_CARD

    def test_structured_action_items_extraction(self):
        """Verify dynamic and benchmark action items extraction returns owners and actions."""
        from evals_a2a.local_agent import extract_action_items

        items = extract_action_items("[00:00] Maya: Liam will migrate 14 unindexed collections by Friday.")
        assert len(items) > 0
        assert any("Liam" in item["owner"] or "Maya" in item["owner"] for item in items)


