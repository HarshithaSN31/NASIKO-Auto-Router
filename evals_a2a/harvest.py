import json
from pathlib import Path
from typing import Any


def build_dataset(input_jsonl: Path, output_json: Path) -> dict[str, Any]:
    """Convert raw conversation/session logs into a leak-free replay dataset."""
    tasks: list[dict[str, Any]] = []
    total_sessions = 0

    with input_jsonl.open("r", encoding="utf-8-sig") as handle:
        for line_num, raw_line in enumerate(handle, start=1):
            stripped = raw_line.strip()
            if not stripped:
                continue
            total_sessions += 1
            record = json.loads(stripped)

            prompt = record.get("input_prompt") or record.get("prompt")
            if not prompt or not isinstance(prompt, str):
                raise ValueError(f"Line {line_num} missing valid input_prompt")

            task_id = str(record.get("id") or f"task-{line_num:03d}")
            category = str(record.get("category") or "general")
            required_terms = list(record.get("expected_keywords") or [])
            reference_answer = str(record.get("reference_answer") or "")

            tasks.append(
                {
                    "task_id": task_id,
                    "category": category,
                    "candidate_input": {
                        "task_id": task_id,
                        "prompt": prompt,
                    },
                    "grading_spec": {
                        "required_terms": required_terms,
                        "reference_answer": reference_answer,
                    },
                }
            )

    dataset = {
        "source_file": str(input_jsonl),
        "raw_sessions_seen": total_sessions,
        "valid_tasks_harvested": len(tasks),
        "tasks": tasks,
    }
    output_json.write_text(json.dumps(dataset, indent=2), encoding="utf-8")
    return dataset


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    result = build_dataset(base / "sample_conversations.jsonl", base / "dataset.json")
    print(
        f"Harvested {result['valid_tasks_harvested']} tasks from "
        f"{result['raw_sessions_seen']} sessions -> {base / 'dataset.json'}"
    )
