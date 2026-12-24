"""Small helper that answers yes/no questions about one hospital file.

It is NOT the real checker (that is Atharv's job A2, with Z3). The generator
uses it only to label each hospital it makes:
  - Does the hacker reach a protected zone at the start?
  - Does every must-work item work at the start?
  - Does ANY safe fix exist?

How "does a safe fix exist" works, in plain words:
  The smallest network that keeps care working allows ONLY the must-work
  connections (exact zone, exact port) and blocks everything else. If the
  hacker can still walk from the hacked zone to a protected zone using only
  those connections, then no fix can trap the hacker without breaking care.
  If the hacker cannot, then "block everything except must-work" is a safe fix.
"""

from __future__ import annotations

from collections import deque

PORT_MIN = 1
PORT_MAX = 65535


def decide(rules: list[dict], frm: str, to: str, port: int) -> str:
    """Return "allow" or "block" for one connection. First match wins."""
    for r in rules:
        lo, hi = r["ports"]
        if r["from"] == frm and r["to"] == to and lo <= port <= hi:
            return r["action"]
    return "block"


def allowed_pair(rules: list[dict], frm: str, to: str) -> bool:
    """True if at least one port from `frm` to `to` is allowed."""
    pair = [r for r in rules if r["from"] == frm and r["to"] == to]
    # Only ports where a rule starts or ends can change the answer, so we
    # test the start of every rule range plus the port just after each end.
    candidates = {PORT_MIN}
    for r in pair:
        lo, hi = r["ports"]
        candidates.add(lo)
        if hi + 1 <= PORT_MAX:
            candidates.add(hi + 1)
    return any(decide(pair, frm, to, p) == "allow" for p in candidates)


def edges(hospital: dict) -> dict[str, set[str]]:
    """Zone -> zones it can reach in one step (any allowed port)."""
    zones = hospital["zones"]
    rules = hospital["rules"]
    out: dict[str, set[str]] = {z: set() for z in zones}
    for a in zones:
        for b in zones:
            if a != b and allowed_pair(rules, a, b):
                out[a].add(b)
    return out


def reachable(graph: dict[str, set[str]], start: str) -> set[str]:
    seen = {start}
    todo = deque([start])
    while todo:
        z = todo.popleft()
        for nxt in graph.get(z, ()):
            if nxt not in seen:
                seen.add(nxt)
                todo.append(nxt)
    return seen


def hacker_reaches(hospital: dict) -> list[str]:
    """Protected zones the hacker reaches with the current rules."""
    seen = reachable(edges(hospital), hospital["infected"])
    return [z for z in hospital["protect"] if z in seen]


def broken_care(hospital: dict) -> list[str]:
    """Names of must-work items that the current rules block."""
    return [
        m["name"]
        for m in hospital["must_work"]
        if decide(hospital["rules"], m["from"], m["to"], m["port"]) != "allow"
    ]


def safe_fix_exists(hospital: dict) -> bool:
    graph: dict[str, set[str]] = {z: set() for z in hospital["zones"]}
    for m in hospital["must_work"]:
        graph[m["from"]].add(m["to"])
    seen = reachable(graph, hospital["infected"])
    return not any(z in seen for z in hospital["protect"])
