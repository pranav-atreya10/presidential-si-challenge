#!/usr/bin/env python3
"""P5 (spec E9): the person-confirms step.

Shows each item the AI suggested and asks a person: yes, no, or edit.
Only after that does it write a CONFIRMED must-work list (confirmed: true).
Edited items go through the same validator as the AI's items, so a typo
cannot sneak in a zone that does not exist.

It never writes into the hospital file. Copying the confirmed list into a
hospital's "must_work" is a separate, deliberate step a person takes.

Run:
  python3 data/notes_reader/confirm.py data/notes_reader/examples/sample-notes.suggested.json
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

sys.path.insert(0, str(Path(__file__).resolve().parent))
from read_notes import REPO_ROOT, check_item, load_hospital  # noqa: E402

Ask = Callable[[str], str]


def _line(it: dict) -> str:
    return f"{it['name']}: {it['from']} -> {it['to']} port {it['port']}"


def _edit(it: dict, zones: list[str], ask: Ask, say: Callable[[str], None]) -> dict | None:
    """Ask for new values (Enter keeps the old one). Re-check with the validator."""
    while True:
        new = dict(it)
        for key in ("name", "from", "to", "port"):
            val = ask(f"    {key} [{it[key]}]: ").strip()
            if val:
                new[key] = int(val) if key == "port" and val.lstrip("-").isdigit() else val
        clean, reasons = check_item(new, zones)
        if clean is not None:
            return clean
        say("    That edit is not valid:")
        for why in reasons:
            say(f"      {why}")
        again = ask("    Try the edit again? [y/n]: ").strip().lower()
        if again not in ("y", "yes"):
            return None


def review(suggested: dict, zones: list[str], ask: Ask = input, say: Callable[[str], None] = print) -> tuple[list, list]:
    """Go through each item with a person. Returns (kept items, dropped items)."""
    kept: list[dict] = []
    dropped: list[dict] = []
    items = suggested.get("items", [])
    say(f"Suggested by {suggested.get('model', '?')} from {suggested.get('notes_file', '?')}")
    say(f"Hospital zones: {', '.join(zones)}")
    if suggested.get("rejected"):
        say(f"The validator already threw out {len(suggested['rejected'])} item(s):")
        for r in suggested["rejected"]:
            say(f"  x {json.dumps(r['item'])}  ({' '.join(r['reasons'])})")
    say("")
    for n, it in enumerate(items, start=1):
        say(f"[{n}/{len(items)}] {_line(it)}")
        while True:
            a = ask("  Keep it? [y]es / [n]o / [e]dit: ").strip().lower()
            if a in ("y", "yes"):
                kept.append(it)
                break
            if a in ("n", "no"):
                dropped.append(it)
                break
            if a in ("e", "edit"):
                new = _edit(it, zones, ask, say)
                if new is None:
                    say("  Not changed. Choose again.")
                    continue
                say(f"  Edited: {_line(new)}")
                ok = ask("  Keep the edited item? [y/n]: ").strip().lower()
                if ok in ("y", "yes"):
                    kept.append(new)
                    break
                continue
            say("  Please type y, n or e.")
    # The same connection could appear twice after edits. Keep the first one.
    seen, unique = set(), []
    for it in kept:
        key = (it["from"], it["to"], it["port"])
        if key in seen:
            dropped.append(it)
        else:
            seen.add(key)
            unique.append(it)
    return unique, dropped


def main(argv: list[str] | None = None, ask: Ask = input) -> int:
    ap = argparse.ArgumentParser(description="A person confirms a suggested must-work list.")
    ap.add_argument("suggested", help="the .suggested.json file from read_notes.py")
    ap.add_argument("--hospital", help="hospital file (default: the one named in the suggested file)")
    ap.add_argument("--by", help="who is confirming (your name or role)")
    ap.add_argument("--out", help="where to save (default: same name with .confirmed.json)")
    args = ap.parse_args(argv)

    sp = Path(args.suggested)
    suggested = json.loads(sp.read_text(encoding="utf-8"))
    hospital_path = Path(args.hospital) if args.hospital else REPO_ROOT / suggested["hospital_file"]
    hospital = load_hospital(hospital_path)

    kept, dropped = review(suggested, hospital["zones"], ask)
    by = args.by or ask("Your name or role (who confirms this list): ").strip() or "unnamed person"

    print("")
    print(f"Confirmed list ({len(kept)} item(s)):")
    for it in kept:
        print(f"  + {_line(it)}")
    final = ask("Save this confirmed list? [y/n]: ").strip().lower()
    if final not in ("y", "yes"):
        print("Not saved. Nothing changed.")
        return 1

    out = Path(args.out) if args.out else sp.with_name(sp.name.replace(".suggested.json", "") + ".confirmed.json")
    if out.resolve() == hospital_path.resolve():
        raise SystemExit("Refusing to write over the hospital file.")
    result = {
        "kind": "autopatch-confirmed-must-work",
        "confirmed": True,
        "confirmed_by": by,
        "confirmed_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "hospital": suggested.get("hospital", ""),
        "suggested_file": sp.name,
        "model": suggested.get("model", ""),
        "must_work": kept,
        "dropped_by_person": dropped,
    }
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(f"Saved to {out}. The hospital file was not changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
