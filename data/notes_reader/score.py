#!/usr/bin/env python3
"""Score a suggested list against what a careful person would pull from the notes.

A match means the same from, to and port. The name can be worded differently.

Run:
  python3 data/notes_reader/score.py \
      data/notes_reader/examples/sample-notes.suggested.json \
      data/notes_reader/examples/sample-notes.expected.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path


def _key(it: dict) -> tuple:
    return (it.get("from"), it.get("to"), it.get("port"))


def score(suggested_items: list[dict], expected_items: list[dict]) -> dict:
    got = {_key(i) for i in suggested_items}
    want = {_key(i) for i in expected_items}
    return {
        "expected": len(want),
        "found": len(got & want),
        "missed": sorted(want - got, key=str),
        "extra": sorted(got - want, key=str),
        "exact": got == want,
    }


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 2:
        print(__doc__)
        return 2
    sug = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
    exp = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    s = score(sug["items"], exp["must_work"])
    print(f"Model: {sug.get('model')}")
    print(f"Found {s['found']} of {s['expected']} real must-work items.")
    print(f"Extra items the person must throw out: {len(s['extra'])} {s['extra'] or ''}")
    print(f"Missed: {len(s['missed'])} {s['missed'] or ''}")
    print(f"Rejected by the validator: {len(sug.get('rejected', []))}")
    print("Exact match." if s["exact"] else "Not an exact match. The person-confirms step must fix it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
