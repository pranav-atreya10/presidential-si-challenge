"""Try three revisions of the model's optional simulation guidance."""

import argparse
import json
from pathlib import Path

from engine.fixer import ModelUnavailable, ollama_json, ollama_proposer, save_json
from engine.learning import gate_score, load_gate

REVISION_SCHEMA = {
    "type": "object", "required": ["guidance"], "additionalProperties": False,
    "properties": {"guidance": {"type": "string", "minLength": 1, "maxLength": 800}},
}


def revise_guidance(rewrite, score):
    """Keep the current guidance unless a new version strictly improves the gate."""
    current = {"version": 1, "guidance": "", "score": score("", 1)}
    rounds = []
    prior_texts = []
    prior_keys = set()
    for version in range(2, 5):
        for attempt in range(1, 3):
            proposal = rewrite(current.copy(), tuple(prior_texts), version=version, attempt=attempt)
            text = proposal.get("guidance") if isinstance(proposal, dict) else None
            if not isinstance(text, str) or not 1 <= len(text.strip()) <= 800:
                raise ValueError(f"Version {version} needs 1 to 800 characters of guidance")
            text = text.strip()
            normalized = " ".join(text.split()).casefold()
            if normalized not in prior_keys:
                break
        else:
            raise ValueError(f"The model repeated earlier guidance for version {version}")
        prior_texts.append(text)
        prior_keys.add(normalized)
        result = {"version": version, "guidance": text, "score": score(text, version)}
        keep = result["score"] > current["score"]
        rounds.append({**result, "before": current["score"], "kept": keep})
        if keep:
            current = result
    return {"current": current, "rounds": rounds}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lessons", type=Path, help="report from engine.learning")
    parser.add_argument("--gate", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    try:
        report = json.loads(args.lessons.read_text(encoding="utf-8"))
        hospitals = load_gate(args.gate)
        model = report["model"]
        propose = ollama_proposer(model)
        lessons = report["accepted"]

        focus = {
            2: "Give a practical first-match rule strategy.",
            3: "Focus on finding an earlier safe cut when a required care link is on the route.",
            4: "Focus on multiple independent paths and checking the entire proposed overlay.",
        }

        def rewrite(current, earlier, *, version, attempt):
            return ollama_json(
                model,
                "Rewrite brief optional guidance about simulated firewall containment and care. "
                "Return only guidance text in the JSON field. The verifier, mandatory instructions, "
                "approval, and tests are fixed. " + focus[version],
                {
                    "current": current, "lessons": lessons, "gate_size": len(hospitals),
                    "avoid_repeating": earlier, "draft_attempt": attempt,
                },
                REVISION_SCHEMA, max_tokens=260,
            )

        def score(text, version):
            return gate_score(hospitals, model, propose, report["max_tries"], lessons, text, version)

        result = revise_guidance(rewrite, score)
        save_json(args.output, {"model": model, "gate_size": len(hospitals), **result})
    except (KeyError, ModelUnavailable, OSError, RuntimeError, TypeError, ValueError) as error:
        parser.error(str(error))
    print(f"Selected guidance version {result['current']['version']}.")


if __name__ == "__main__":
    main()
