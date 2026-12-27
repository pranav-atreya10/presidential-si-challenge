"""Compare AutoPatch variants on a local set of simulated hospitals."""

import argparse
from collections import defaultdict
from hashlib import sha256
from itertools import count
import json
from pathlib import Path
from statistics import mean
from time import monotonic

from engine.checker import check
from engine.fixer import MAX_TRIES, ModelUnavailable, ollama_proposer, run_fixer, save_json
from engine.hospital import load_hospital

VARIANTS = ("isolate", "math", "model", "lessons", "guidance")


def baseline_rules(hospital, variant):
    """Build deterministic overlays for the two non-model baselines."""
    care = defaultdict(set)
    for service in hospital["must_work"]:
        care[service["from"], service["to"]].add(service["port"])
    links = {(rule["from"], rule["to"]) for rule in hospital["rules"]} | set(care)
    ids = {rule["id"] for rule in hospital["rules"]}
    available = (f"eval-{n}" for n in count(1) if f"eval-{n}" not in ids)

    for source, target in sorted(links):
        pair = source, target
        if variant == "isolate" and hospital["infected"] not in pair:
            continue
        if variant == "math":
            for port in sorted(care[pair]):
                yield {"id": next(available), "from": source, "to": target, "ports": [port, port], "action": "allow"}
        yield {"id": next(available), "from": source, "to": target, "ports": [1, 65535], "action": "block"}


def evaluate_case(hospital, variant, model, propose, max_tries, lessons, guidance):
    started = monotonic()
    if variant in ("isolate", "math"):
        result = check(hospital, list(baseline_rules(hospital, variant)))
        safe = result.passed
        tries = 1
        broken = len(result.broken_care)
    else:
        unavailable = None

        def request(payload):
            nonlocal unavailable
            try:
                return propose(payload)
            except ModelUnavailable as error:
                unavailable = error
                raise

        run = run_fixer(
            hospital, model, request, max_tries=max_tries,
            lessons=lessons if variant in ("lessons", "guidance") else (),
            guidance=guidance["guidance"] if variant == "guidance" else "",
            instructions_version=guidance["version"] if variant == "guidance" else 1,
        )
        if unavailable:
            raise unavailable
        safe = run["result"] == "passed"
        tries = len(run["tries"])
        broken = sum(len(attempt["broken_care"]) for attempt in run["tries"])
    return {
        "hospital": hospital["id"], "safe_fix": safe, "first_try": safe and tries == 1,
        "tries": tries, "seconds": round(monotonic() - started, 3), "care_services_broken": broken,
    }


def summarize(cases):
    return {
        "cases": len(cases),
        "safe_fixes": sum(case["safe_fix"] for case in cases),
        "first_try": sum(case["first_try"] for case in cases),
        "average_tries": round(mean(case["tries"] for case in cases), 3),
        "seconds": round(sum(case["seconds"] for case in cases), 3),
        "care_services_broken": sum(case["care_services_broken"] for case in cases),
    }


def run_suite(hospitals, variants, evaluate, *, checkpoint=None, fingerprint=None):
    """Save each completed case so resuming does not repeat model calls."""
    state = {"fingerprint": fingerprint, "completed": {}}
    if checkpoint is not None:
        if checkpoint.exists():
            state = json.loads(checkpoint.read_text(encoding="utf-8"))
            if state.get("fingerprint") != fingerprint:
                raise ValueError("Checkpoint inputs changed. Use a new checkpoint for a different run.")
        else:
            save_json(checkpoint, state)

    results = {}
    hospital_ids = [hospital["id"] for hospital in hospitals]
    for variant in variants:
        cases = state["completed"].setdefault(variant, [])
        if [case["hospital"] for case in cases] != hospital_ids[:len(cases)]:
            raise ValueError(f"Checkpoint cases do not match the input order for {variant}")
        for hospital in hospitals[len(cases):]:
            cases.append(evaluate(hospital, variant))
            if checkpoint is not None:
                save_json(checkpoint, state)
        metrics = summarize(cases)
        results[variant] = {"metrics": metrics, "cases": cases}
        print(variant, metrics, flush=True)
    return results


def evaluation_fingerprint(hospitals, variants, model, max_tries, lessons, guidance):
    """Identify the exact inputs and engine code that produced a checkpoint."""
    files = ("evaluate.py", "checker.py", "hospital.py", "fixer.py", "approval.py")
    sources = {name: sha256(Path(__file__).with_name(name).read_bytes()).hexdigest() for name in files}
    payload = [hospitals, variants, model, max_tries, lessons, guidance, sources]
    return sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--suite", choices=("practice", "final"), default="practice")
    parser.add_argument("--variant", nargs="+", choices=VARIANTS)
    parser.add_argument("--model")
    parser.add_argument("--lessons", type=Path)
    parser.add_argument("--guidance", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--checkpoint", type=Path, help="local file for resuming after an interruption")
    parser.add_argument("--max-tries", type=int, choices=range(1, MAX_TRIES + 1), default=1)
    args = parser.parse_args()
    if args.checkpoint is not None and args.checkpoint.resolve() == args.output.resolve():
        parser.error("--checkpoint and --output must be different files")
    variants = args.variant or (VARIANTS if args.suite == "final" else ("isolate", "math"))
    if args.suite == "final" and tuple(variants) != VARIANTS:
        parser.error("The final run must compare all five variants together")
    if any(variant in VARIANTS[2:] for variant in variants) and not args.model:
        parser.error("Model variants require --model")
    if {"lessons", "guidance"}.intersection(variants) and args.lessons is None:
        parser.error("Learning variants require --lessons")
    if "guidance" in variants and args.guidance is None:
        parser.error("The guidance variant requires --guidance")
    try:
        paths = sorted(args.directory.glob(f"{args.suite}-*.json"))
        if len(paths) != 30:
            raise ValueError(f"Expected 30 {args.suite}-*.json files")
        hospitals = [load_hospital(path) for path in paths]
        if len({hospital["id"] for hospital in hospitals}) != 30:
            raise ValueError(f"Expected 30 distinct {args.suite} hospital IDs")
        lessons = ()
        guidance = {"guidance": "", "version": 1}
        if args.lessons:
            lesson_report = json.loads(args.lessons.read_text(encoding="utf-8"))
            if lesson_report["model"] != args.model:
                raise ValueError("Lesson report was evaluated with a different model")
            lessons = lesson_report["accepted"]
        if args.guidance:
            guidance_report = json.loads(args.guidance.read_text(encoding="utf-8"))
            if guidance_report["model"] != args.model:
                raise ValueError("Guidance report was evaluated with a different model")
            guidance = guidance_report["current"]
        propose = ollama_proposer(args.model) if args.model else None
        fingerprint = evaluation_fingerprint(
            hospitals, variants, args.model, args.max_tries, lessons, guidance,
        ) if args.checkpoint is not None else None

        def evaluate(hospital, variant):
            return evaluate_case(hospital, variant, args.model, propose, args.max_tries, lessons, guidance)

        results = run_suite(
            hospitals, variants, evaluate, checkpoint=args.checkpoint, fingerprint=fingerprint,
        )
        save_json(args.output, {
            "suite": args.suite, "model": args.model, "max_tries": args.max_tries, "variants": results,
        })
    except (KeyError, ModelUnavailable, OSError, RuntimeError, TypeError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
