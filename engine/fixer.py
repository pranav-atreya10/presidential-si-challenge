"""Propose and verify firewall changes for a local hospital simulation."""

import argparse
from http.client import HTTPConnection, HTTPException
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from time import monotonic

from engine.approval import approval_for
from engine.checker import check
from engine.hospital import load_hospital

MAX_TRIES = 5
INSTRUCTIONS = (
    "You propose first-match firewall rules for a fictional hospital simulator. "
    "Contain the compromised zone without disrupting any must_work connection. "
    "Return a full replacement proposal each time. New rules go before original rules. "
    "Use the first blocked hop that preserves care, considering all protected routes and "
    "all allowed ports. Use only named zones, unique new rule IDs, and inclusive ports "
    "between 1 and 65535. Each action is allow or block. Do not propose actions outside the simulation."
)
RESPONSE_SCHEMA = {
    "type": "object",
    "required": ["new_rules", "why"],
    "properties": {
        "why": {"type": "string"},
        "new_rules": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "from", "to", "ports", "action"],
                "properties": {
                    **{key: {"type": "string"} for key in ("id", "from", "to")},
                    "ports": {
                        "type": "array", "minItems": 2, "maxItems": 2,
                        "items": {"type": "integer", "minimum": 1, "maximum": 65535},
                    },
                    "action": {"enum": ["allow", "block"]},
                },
                "additionalProperties": False,
            },
        },
    },
    "additionalProperties": False,
}


class ModelUnavailable(Exception):
    """The local model could not complete a request."""


def ollama_json(model, system, payload, schema, *, max_tokens=600):
    connection = HTTPConnection("127.0.0.1", 11434, timeout=120)
    try:
        request = json.dumps({
            "model": model, "stream": False, "think": False, "system": system,
            "prompt": json.dumps(payload, ensure_ascii=False),
            "format": schema,
            "options": {"temperature": 0, "seed": 42, "num_predict": max_tokens},
        })
        connection.request("POST", "/api/generate", request, {"Content-Type": "application/json"})
        response = connection.getresponse()
        data = json.loads(response.read())
        if response.status != 200:
            raise ModelUnavailable(f"Ollama returned HTTP {response.status}")
        if not isinstance(data, dict) or not isinstance(data.get("response"), str):
            raise ModelUnavailable("Ollama returned no proposal text")
        return json.loads(data["response"])
    except (OSError, HTTPException) as error:
        raise ModelUnavailable(f"Could not reach local Ollama: {error}") from error
    finally:
        connection.close()


def ollama_proposer(model):
    def propose(payload):
        return ollama_json(model, INSTRUCTIONS, payload, RESPONSE_SCHEMA)

    return propose


def run_fixer(hospital, model, propose, *, max_tries=MAX_TRIES, lessons=(), instructions_version=1, guidance=""):
    """Return the section 5 replay; a model can only send proposed rule data."""
    if type(max_tries) is not int or not 1 <= max_tries <= MAX_TRIES:
        raise ValueError(f"max_tries must be an integer from 1 to {MAX_TRIES}")
    baseline = check(hospital)
    run = {
        "hospital": hospital["id"],
        "model": model,
        "instructions_version": instructions_version,
        "lessons_used": [lesson["id"] for lesson in lessons],
        "tries": [],
        "result": "no_safe_fix",
        "approval": "needs_person",
    }
    feedback = baseline.replay_fields()
    for attempt in range(1, max_tries + 1):
        started = monotonic()
        new_rules = []
        result = baseline
        unavailable = False
        if baseline.passed:
            why = "The starting rules already contain the compromise and preserve care."
        else:
            payload = {
                "hospital": hospital, "previous_result": feedback,
                "previous_rules": run["tries"][-1]["new_rules"] if run["tries"] else [],
                "lessons": [lesson["text"] for lesson in lessons], "guidance": guidance,
            }
            try:
                proposal = propose(payload)
                if not isinstance(proposal, dict) or not isinstance(proposal.get("why"), str):
                    raise ValueError("the proposal needs a short reason")
                candidate = proposal.get("new_rules")
                if not isinstance(candidate, list):
                    raise ValueError("the proposal needs a new_rules array")
                result = check(hospital, candidate)
                new_rules = candidate
                why = proposal["why"][:500]
                feedback = result.replay_fields()
            except ValueError as error:
                why = f"Rejected malformed proposal: {error}"
                feedback = {**baseline.replay_fields(), "error": why}
            except ModelUnavailable as error:
                why = str(error)
                unavailable = True

        run["tries"].append({
            "n": attempt, "new_rules": new_rules, "why": why,
            **result.replay_fields(), "seconds": round(monotonic() - started, 3),
        })
        if result.passed:
            run["result"] = "passed"
            run["approval"] = approval_for(hospital, result, new_rules)
            break
        if unavailable:
            break
    return run


def save_json(path, value):
    """Publish a complete JSON file even if a writer stops halfway through."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
    try:
        temporary.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hospital")
    parser.add_argument("--model", required=True, help="name of an installed Ollama model")
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--max-tries", type=int, choices=range(1, MAX_TRIES + 1), default=MAX_TRIES)
    args = parser.parse_args()
    try:
        hospital = load_hospital(args.hospital)
        run = run_fixer(hospital, args.model, ollama_proposer(args.model), max_tries=args.max_tries)
        save_json(args.output, run)
    except (OSError, RuntimeError, ValueError) as error:
        parser.error(str(error))
    print(f"{run['result']} ({run['approval']}) — {args.output}")
    return 0 if run["result"] == "passed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
