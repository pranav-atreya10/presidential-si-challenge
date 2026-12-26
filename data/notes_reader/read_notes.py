#!/usr/bin/env python3
"""P5 (spec E9): turn plain-English hospital notes into a SUGGESTED must-work list.

How it works, in simple words:
  1. Read the hospital file (for its zone names) and the notes text file.
  2. Ask a small AI model, running on this computer with Ollama, to pull out
     each connection that patient care needs: name, from, to, port.
  3. Check every item with plain code (the validator below). The AI does not
     check itself. Bad items are moved to "rejected", with the reason in words.
  4. Save a "suggested list" with confirmed: false.

It NEVER writes into the hospital file. A person must look at the list with
confirm.py before it is used.

Only the Python standard library is used. The only network call is to Ollama
on localhost (this computer), not to any real network.

Run:
  python3 data/notes_reader/read_notes.py \
      --hospital data/sample.json \
      --notes data/notes_reader/examples/sample-notes.txt
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

DEFAULT_MODEL = "qwen2.5:1.5b"
# Bump this when the prompt text changes, so saved outputs say which one made them.
PROMPT_VERSION = 2
MODEL_ENV = "AUTOPATCH_NOTES_MODEL"
OLLAMA_URL = "http://localhost:11434"
REPO_ROOT = Path(__file__).resolve().parents[2]

# A "model" is any function that takes the prompt text and returns the reply
# text. The real one calls Ollama. Tests pass in a fake one.
Model = Callable[[str], str]


# ---------------------------------------------------------------- loading ---
def load_hospital(path: str | Path) -> dict:
    """Load a hospital file and make sure it has a list of zone names."""
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"Hospital file not found: {path}")
    except json.JSONDecodeError as e:
        raise SystemExit(f"Hospital file is not valid JSON: {path} ({e})")
    zones = data.get("zones") if isinstance(data, dict) else None
    if not isinstance(zones, list) or not zones or not all(isinstance(z, str) for z in zones):
        raise SystemExit(f"Hospital file has no list of zone names: {path}")
    return data


def load_notes(path: str | Path) -> str:
    try:
        text = Path(path).read_text(encoding="utf-8")
    except FileNotFoundError:
        raise SystemExit(f"Notes file not found: {path}")
    if not text.strip():
        raise SystemExit(f"Notes file is empty: {path}")
    return text


# ----------------------------------------------------------------- prompt ---
def build_prompt(hospital: dict, notes: str) -> str:
    """The exact text sent to the AI model."""
    zones = "\n".join(f"- {z}" for z in hospital["zones"])
    return f"""You help a hospital IT team. Read the notes below, written by hospital staff.
List every network connection that patient care NEEDS to keep working.

The hospital network has these zones (exact names):
{zones}

Answer with JSON only, in this shape:
{{"must_work": [
  {{"name": "short plain-English name of the service",
    "from": "zone that starts the connection",
    "to": "zone it connects to",
    "port": 443}}
]}}

Rules:
- Use the exact zone names from the list above when the notes clearly mean one.
- If the notes name a place that is NOT on the list, write that place as a
  lowercase name with underscores. Do not swap in a different zone.
- "port" is a whole number from the notes, such as 443.
- Only list connections the notes say patient care needs.
  Skip things the notes say are not needed or not important.
- Do not list the same connection twice.
- Every item needs all four fields: name, from, to, port.

Example (a different, made-up hospital with zones lab_pc, lab_server, cafe):
Notes: "lab techs send blood results from the lab PCs to the lab server on
port 5000, that has to work. the cafe tablets dont matter. the x-ray room
sends scans to the lab server too, port 104."
Answer:
{{"must_work": [
  {{"name": "Lab techs send blood results", "from": "lab_pc", "to": "lab_server", "port": 5000}},
  {{"name": "X-ray room sends scans", "from": "x_ray_room", "to": "lab_server", "port": 104}}
]}}
(x_ray_room is not a zone in that hospital, so it is written as the notes say it.)

Notes:
\"\"\"
{notes.strip()}
\"\"\"
"""


# ------------------------------------------------------------ the AI call ---
def ollama_model(model: str, host: str = OLLAMA_URL, timeout: float = 300.0) -> Model:
    """Return a function that sends a prompt to Ollama on this computer."""

    def ask(prompt: str) -> str:
        body = json.dumps(
            {
                "model": model,
                "prompt": prompt,
                "stream": False,
                "format": "json",
                "options": {"temperature": 0, "seed": 7},
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{host.rstrip('/')}/api/generate",
            data=body,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:300]
            raise SystemExit(
                f"Ollama said no ({e.code}): {detail}\n"
                f"Is the model pulled? Try: ollama pull {model}"
            )
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            raise SystemExit(
                f"Could not reach Ollama at {host} ({e}).\n"
                "Start it with: ollama serve"
            )
        return str(data.get("response", ""))

    return ask


# ---------------------------------------------------- reading the AI reply ---
_FENCE = re.compile(r"```(?:json|JSON)?\s*(.*?)```", re.DOTALL)


def _first_json_value(text: str) -> Any:
    """Find the first JSON object or list inside some text."""
    decoder = json.JSONDecoder()
    for i, ch in enumerate(text):
        if ch in "[{":
            try:
                value, _ = decoder.raw_decode(text, i)
                return value
            except json.JSONDecodeError:
                continue
    raise ValueError("no JSON found in the reply")


def parse_reply(reply: str) -> list:
    """Pull the list of items out of a messy model reply.

    Handles: plain JSON, JSON inside ``` code fences, JSON with chatty text
    around it, a bare list, or an object like {"must_work": [...]}.
    Raises ValueError if there is no list of items at all.
    """
    candidates = [m.group(1) for m in _FENCE.finditer(reply)] + [reply]
    value: Any = None
    for text in candidates:
        try:
            value = _first_json_value(text)
            break
        except ValueError:
            continue
    if value is None:
        raise ValueError("the model reply has no JSON in it")

    if isinstance(value, list):
        return value
    if isinstance(value, dict):
        for key in ("must_work", "mustWork", "must-work", "items", "connections", "services"):
            if isinstance(value.get(key), list):
                return value[key]
        # One single item, not in a list.
        if {"from", "to"} <= set(value):
            return [value]
        lists = [v for v in value.values() if isinstance(v, list)]
        if len(lists) == 1:
            return lists[0]
    raise ValueError("the model reply has JSON, but no list of must-work items")


# -------------------------------------------------------------- validator ---
def _zone_words(z: str) -> str:
    return z.replace("_", " ")


def check_item(item: Any, zones: list[str]) -> tuple[dict | None, list[str]]:
    """Check ONE item. Returns (clean item or None, reasons it is bad)."""
    if not isinstance(item, dict):
        return None, ["It is not an item with name, from, to and port."]

    reasons: list[str] = []
    name = item.get("name")
    src = item.get("from")
    dst = item.get("to")
    port = item.get("port")

    if not isinstance(name, str) or not name.strip():
        reasons.append("It has no name.")

    for label, z in (("from", src), ("to", dst)):
        if not isinstance(z, str) or not z.strip():
            reasons.append(f'It has no "{label}" zone.')
        elif z not in zones:
            reasons.append(f'Zone "{z}" does not exist in this hospital.')

    if isinstance(src, str) and src and src == dst:
        reasons.append(f"From and to are the same zone ({_zone_words(src)}).")

    # bool is a kind of int in Python, so rule it out on purpose.
    if isinstance(port, bool) or not isinstance(port, int):
        reasons.append(f"Port {json.dumps(port)} is not a whole number.")
    elif not 1 <= port <= 65535:
        reasons.append(f"Port {port} is outside 1 to 65535.")

    if reasons:
        return None, reasons
    return {"name": name.strip(), "from": src, "to": dst, "port": port}, []


def validate(items: list, zones: list[str]) -> tuple[list[dict], list[dict]]:
    """Check every item. Returns (accepted items, rejected items with reasons).

    This is plain code, not AI. Rules:
      - from and to must be zones in the hospital
      - port must be a whole number from 1 to 65535
      - from and to must be different
      - no duplicates (same from, to and port as an earlier item)
    """
    accepted: list[dict] = []
    rejected: list[dict] = []
    seen: dict[tuple, int] = {}
    for n, raw in enumerate(items, start=1):
        clean, reasons = check_item(raw, zones)
        if clean is not None:
            key = (clean["from"], clean["to"], clean["port"])
            if key in seen:
                reasons = [
                    f"Same connection as item {seen[key]} "
                    f"({_zone_words(key[0])} to {_zone_words(key[1])}, port {key[2]})."
                ]
                clean = None
            else:
                seen[key] = n
                accepted.append(clean)
        if clean is None:
            rejected.append({"item": raw, "reasons": reasons})
    return accepted, rejected


# ----------------------------------------------------------- the full flow ---
def _show_path(p: str | Path) -> str:
    """Path relative to the repo when possible, so saved files stay portable."""
    p = Path(p).resolve()
    try:
        return p.relative_to(REPO_ROOT).as_posix()
    except ValueError:
        return str(p)


def suggest(
    hospital_path: str | Path,
    notes_path: str | Path,
    model: Model,
    model_name: str,
    source: str = "ollama",
) -> dict:
    """Run the whole flow and return the suggested list (not saved yet)."""
    hospital = load_hospital(hospital_path)
    notes = load_notes(notes_path)
    prompt = build_prompt(hospital, notes)

    start = time.monotonic()
    reply = model(prompt)
    seconds = round(time.monotonic() - start, 2)

    parse_error = None
    try:
        raw_items = parse_reply(reply)
    except ValueError as e:
        raw_items, parse_error = [], str(e)

    items, rejected = validate(raw_items, hospital["zones"])
    return {
        "kind": "autopatch-suggested-must-work",
        "confirmed": False,
        "note": "Suggested by an AI model. Not used until a person confirms it with confirm.py.",
        "source": source,
        "model": model_name,
        "prompt_version": PROMPT_VERSION,
        "hospital": hospital.get("id", ""),
        "hospital_file": _show_path(hospital_path),
        "notes_file": _show_path(notes_path),
        "notes_text": notes,
        "made_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "seconds": seconds,
        "items": items,
        "rejected": rejected,
        "parse_error": parse_error,
        "raw_reply": reply,
    }


def default_out(notes_path: str | Path) -> Path:
    p = Path(notes_path)
    return p.with_name(p.stem + ".suggested.json")


def save(result: dict, out: str | Path, hospital_path: str | Path) -> Path:
    out = Path(out)
    if out.resolve() == Path(hospital_path).resolve():
        raise SystemExit("Refusing to write over the hospital file. A person confirms first.")
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Suggest a must-work list from hospital notes.")
    ap.add_argument("--hospital", required=True, help="hospital JSON file, such as data/sample.json")
    ap.add_argument("--notes", required=True, help="plain-English notes text file")
    ap.add_argument(
        "--model",
        default=os.environ.get(MODEL_ENV, DEFAULT_MODEL),
        help=f"Ollama model name (default: ${MODEL_ENV} or {DEFAULT_MODEL})",
    )
    ap.add_argument("--host", default=OLLAMA_URL, help=f"Ollama address (default {OLLAMA_URL})")
    ap.add_argument("--out", help="where to save the suggested list (default: next to the notes)")
    args = ap.parse_args(argv)

    result = suggest(args.hospital, args.notes, ollama_model(args.model, args.host), args.model)
    out = save(result, args.out or default_out(args.notes), args.hospital)

    print(f"Model: {result['model']}  ({result['seconds']} s)")
    if result["parse_error"]:
        print(f"Could not read the model reply: {result['parse_error']}")
    print(f"Suggested items: {len(result['items'])}")
    for it in result["items"]:
        print(f"  + {it['name']}: {it['from']} -> {it['to']} port {it['port']}")
    print(f"Rejected by the validator: {len(result['rejected'])}")
    for r in result["rejected"]:
        print(f"  x {json.dumps(r['item'])}")
        for why in r["reasons"]:
            print(f"      {why}")
    print(f"Saved to {out}  (confirmed: false)")
    print(f"Next: a person checks it with  python3 {_show_path(Path(__file__).with_name('confirm.py'))} {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
