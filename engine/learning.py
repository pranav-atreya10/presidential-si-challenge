"""Write lessons from simulation failures and keep them only after gate evaluation."""

import argparse
import json
from pathlib import Path

from engine.fixer import MAX_TRIES, ModelUnavailable, ollama_proposer, run_fixer, save_json
from engine.hospital import load_hospital

CARE_LESSON = (
    "A containment proposal broke required care. Check the exact must-work "
    "ports and block an earlier hop when a protected link must stay open."
)
PATH_LESSON = (
    "A protected zone remained reachable. Address each reported path, "
    "including alternate hops and other allowed ports on a blocked link."
)
FORMAT_LESSON = (
    "A proposal was rejected. Use known zones, new rule IDs, first-match "
    "ordering, and an inclusive range of integer ports."
)


def lessons_from(run):
    for attempt in run["tries"]:
        if attempt["trapped"] and attempt["care_ok"]:
            continue
        if attempt["why"].startswith("Rejected malformed proposal:"):
            yield FORMAT_LESSON
        elif attempt["broken_care"]:
            yield CARE_LESSON
        elif attempt["hacker_paths"]:
            yield PATH_LESSON


def load_gate(directory):
    directory = Path(directory)
    paths = sorted(directory.glob("gate-*.json"))
    if len(paths) != 20:
        raise ValueError("Expected the 20 gate-*.json files in the gate folder")
    hospitals = tuple(load_hospital(path) for path in paths)
    if len({hospital["id"] for hospital in hospitals}) != len(hospitals):
        raise ValueError("Gate hospitals need distinct IDs")
    return hospitals


def gate_score(hospitals, model, propose, max_tries, lessons=(), guidance="", version=1):
    unavailable = None

    def request(payload):
        nonlocal unavailable
        try:
            return propose(payload)
        except ModelUnavailable as error:
            unavailable = error
            raise

    passed = 0
    for hospital in hospitals:
        result = run_fixer(
            hospital, model, request, max_tries=max_tries, lessons=lessons,
            guidance=guidance, instructions_version=version,
        )
        if unavailable:
            raise unavailable
        passed += result["result"] == "passed"
    return passed


def evaluate_lessons(source_run, score):
    """Evaluate each distinct lesson against the same gate as the current lessons."""
    accepted = []
    decisions = []
    candidates = list(dict.fromkeys(lessons_from(source_run)))
    if not candidates:
        return {"accepted": accepted, "decisions": decisions}
    baseline = score(())
    for index, text in enumerate(candidates, 1):
        candidate = {"id": f"L-{index:03}", "text": text}
        evaluated = score((*accepted, candidate))
        keep = evaluated > baseline
        decisions.append({
            **candidate, "before": baseline, "after": evaluated, "kept": keep,
        })
        if keep:
            accepted.append(candidate)
            baseline = evaluated
    return {"accepted": accepted, "decisions": decisions}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("practice_run", type=Path)
    parser.add_argument("--gate", required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--max-tries", type=int, choices=range(1, MAX_TRIES + 1), default=1)
    args = parser.parse_args()
    try:
        source = json.loads(args.practice_run.read_text(encoding="utf-8"))
        if not source["hospital"].startswith("practice-"):
            raise ValueError("Lessons must come from a practice hospital run")
        hospitals = load_gate(args.gate)
        propose = ollama_proposer(args.model)
        report = evaluate_lessons(
            source,
            lambda lessons: gate_score(hospitals, args.model, propose, args.max_tries, lessons),
        )
        save_json(args.output, {
            "model": args.model, "gate_size": len(hospitals), "max_tries": args.max_tries, **report,
        })
    except (KeyError, ModelUnavailable, OSError, RuntimeError, TypeError, ValueError) as error:
        parser.error(str(error))
    print(f"Kept {len(report['accepted'])} of {len(report['decisions'])} lessons.")


if __name__ == "__main__":
    main()
