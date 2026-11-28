import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any

ANSI_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]|\x1b\([A-Za-z]")


def clean_cli_output(raw: str) -> str:
    no_ansi = ANSI_RE.sub("", raw)
    if "resumed above" in no_ansi:
        no_ansi = re.split(r"[·\s]*resumed above[^\n]*", no_ansi)[-1]
    if "Agent:" in no_ansi:
        no_ansi = no_ansi.split("Agent:", 1)[1]

    lines = []
    for line in no_ansi.splitlines():
        stripped = line.strip()
        if (
            not stripped
            or stripped.startswith("❯ you")
            or stripped.startswith("Chatting with")
            or stripped.startswith("Session:")
            or "Type 'exit' to quit" in stripped
            or "is thinking" in stripped
            or stripped == "Goodbye."
            or stripped.endswith("· agent")
            or "resumed above" in stripped
        ):
            if stripped.startswith("❯ you") or stripped == "Goodbye.":
                break
            continue
        lines.append(line)
    return "\n".join(lines).strip()


def invoke_nasiko_agent(agent_id: str, prompt: str, model_config: str) -> dict[str, Any]:
    """Call a deployed Nasiko A2A agent non-interactively via CLI."""
    start = time.perf_counter()
    try:
        if agent_id.startswith("http://") or agent_id.startswith("https://"):
            cmd = ["nasiko", "chat", agent_id, prompt]
        else:
            cmd = ["nasiko", "chat", "-a", agent_id, prompt]
        proc = subprocess.run(
            cmd,
            input="/exit\nexit\nquit\n",
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=45,
        )
        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
        output = clean_cli_output(proc.stdout or "")
        return {
            "output": output,
            "latency_ms": elapsed_ms,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "cost_usd": None,
            "transport": "nasiko_a2a_cli",
            "error": None if output else f"empty_output (rc={proc.returncode})",
        }
    except Exception as cli_err:
        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
        partial = clean_cli_output(getattr(cli_err, "stdout", "") or "")
        return {
            "output": partial,
            "latency_ms": elapsed_ms,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "cost_usd": None,
            "transport": "nasiko_a2a_cli_timeout" if partial else "failed",
            "error": None if partial else str(cli_err),
        }


def run_replay(
    dataset_path: Path,
    output_path: Path,
    agent_id: str,
    models: list[str],
    repeats: int = 2,
) -> dict[str, Any]:
    dataset = json.loads(dataset_path.read_text(encoding="utf-8-sig"))
    results: list[dict[str, Any]] = []

    for model_cfg in models:
        for task in dataset["tasks"]:
            tid = task["task_id"]
            prompt = task["candidate_input"]["prompt"]
            attempts = []
            for run_idx in range(1, repeats + 1):
                res = invoke_nasiko_agent(agent_id, prompt, model_cfg)
                attempts.append({"attempt": run_idx, **res})
                status = f"ok ({len(res['output'])} chars)" if not res["error"] else res["error"][:75]
                print(f"[{model_cfg}] {tid} run {run_idx}/{repeats} -> {res['latency_ms']}ms ({status})")
            results.append(
                {
                    "task_id": tid,
                    "category": task["category"],
                    "model_config": model_cfg,
                    "grading_spec": task["grading_spec"],
                    "attempts": attempts,
                }
            )

    replay_bundle = {
        "agent_id": agent_id,
        "models": models,
        "repeats": repeats,
        "runs": results,
    }
    output_path.write_text(json.dumps(replay_bundle, indent=2, ensure_ascii=False), encoding="utf-8")
    return replay_bundle


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    frontier = os.getenv("EVAL_FRONTIER_MODEL", "frontier-default")
    cheap = os.getenv("EVAL_CHEAP_MODEL", "fast-default")
    agent = os.getenv("EVAL_AGENT_ID", "http://127.0.0.1:8000/")
    run_replay(base / "dataset.json", base / "replay_results.json", agent, [frontier, cheap], repeats=2)
    print(f"Saved replay results -> {base / 'replay_results.json'}")
