"""Independent tests for job P4 (hospital generator).

Run from the repo root:
    python3 -m unittest discover -s data/generator/tests -v

The ground truth here does NOT import or reuse network.py. It has its own
small evaluator, written a different way, so it is a real second check.

These tests never write anything to data/final/. The final-exam path is
checked only in memory with make_set("final", seed).
"""

from __future__ import annotations

import importlib.util
import json
import random
import subprocess
import unittest
from collections import deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
GEN = HERE.parent
DATA = GEN.parent
REPO = DATA.parent

PORT_MIN, PORT_MAX = 1, 65535
TOP_KEYS = {"id", "mode", "zones", "rules", "must_work", "infected", "protect"}
RULE_KEYS = {"id", "from", "to", "ports", "action"}
MUST_KEYS = {"name", "from", "to", "port"}


# ---------------------------------------------------------------- evaluator
# Semantics: rules are read top to bottom; the first rule whose from/to match
# and whose [lo, hi] contains the port decides. No match means blocked.

def decide(rules, frm, to, port):
    for r in rules:
        if r["from"] == frm and r["to"] == to:
            lo, hi = r["ports"]
            if lo <= port <= hi:
                return r["action"]
    return "block"


def any_port_allowed(rules, frm, to):
    """Is at least one port allowed frm -> to?

    Done differently from network.py: keep a list of port intervals that no
    rule has decided yet. Walk the rules in order. The part of each rule's
    range that is still undecided gets that rule's action. If an allow rule
    claims any undecided port, the answer is yes. Ports left at the end are
    blocked by default.
    """
    undecided = [(PORT_MIN, PORT_MAX)]
    for r in rules:
        if r["from"] != frm or r["to"] != to:
            continue
        lo, hi = r["ports"]
        rest = []
        for a, b in undecided:
            if b < lo or a > hi:
                rest.append((a, b))
                continue
            # [max(a,lo), min(b,hi)] is decided by this rule.
            if r["action"] == "allow":
                return True
            if a < lo:
                rest.append((a, lo - 1))
            if b > hi:
                rest.append((hi + 1, b))
        undecided = rest
        if not undecided:
            return False
    return False


def reach(zones, has_edge, start):
    seen = {start}
    todo = deque([start])
    while todo:
        z = todo.popleft()
        for n in zones:
            if n not in seen and has_edge(z, n):
                seen.add(n)
                todo.append(n)
    return seen


def hacker_reached(h, rules=None):
    rules = h["rules"] if rules is None else rules
    seen = reach(h["zones"], lambda a, b: a != b and any_port_allowed(rules, a, b), h["infected"])
    return [z for z in h["protect"] if z in seen]


def care_ok(h, rules=None):
    rules = h["rules"] if rules is None else rules
    return all(decide(rules, m["from"], m["to"], m["port"]) == "allow" for m in h["must_work"])


def has_safe_fix(h):
    """A safe fix exists if and only if the must-work-only graph keeps the
    hacker away from every protected zone.

    Why: a fix may add rules with exact single ports. Any fix that keeps care
    working must allow every must_work (from, to, port), so every fix's graph
    contains the must-work-only graph. If the hacker already reaches a
    protected zone in that smallest graph, no fix can trap them. If not, the
    tightest fix (allow exactly the must_work items, block everything else)
    has exactly that graph, so it traps the hacker and keeps care working.
    The second half is checked for real in test_tightest_fix_works.
    """
    pairs = {(m["from"], m["to"]) for m in h["must_work"]}
    seen = reach(h["zones"], lambda a, b: (a, b) in pairs, h["infected"])
    return not any(z in seen for z in h["protect"])


def tightest_fix(h):
    rules = [
        {"id": f"fix-a{i}", "from": m["from"], "to": m["to"],
         "ports": [m["port"], m["port"]], "action": "allow"}
        for i, m in enumerate(h["must_work"])
    ]
    for a in h["zones"]:
        for b in h["zones"]:
            if a != b:
                rules.append({"id": f"fix-b-{a}-{b}", "from": a, "to": b,
                              "ports": [PORT_MIN, PORT_MAX], "action": "block"})
    return rules + h["rules"]


def block(frm, to):
    return {"id": f"blk-{frm}-{to}", "from": frm, "to": to,
            "ports": [PORT_MIN, PORT_MAX], "action": "block"}


# ---------------------------------------------------------------- helpers

def load_json(p):
    return json.loads(Path(p).read_text())


def hospital_files(folder):
    return sorted(p for p in (DATA / folder).glob(f"{folder}-*.json"))


def content_key(h):
    return json.dumps({k: v for k, v in h.items() if k != "id"}, sort_keys=True)


def load_generator():
    spec = importlib.util.spec_from_file_location("p4_make_hospitals_under_test", GEN / "make_hospitals.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def git(*args):
    return subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True)


# ---------------------------------------------------------------- tests

class TestEvaluatorItself(unittest.TestCase):
    def test_any_port_allowed_cases(self):
        r = lambda lo, hi, act: {"from": "a", "to": "b", "ports": [lo, hi], "action": act}
        self.assertFalse(any_port_allowed([], "a", "b"))
        self.assertTrue(any_port_allowed([r(80, 80, "allow")], "a", "b"))
        self.assertFalse(any_port_allowed([r(1, 65535, "block"), r(80, 80, "allow")], "a", "b"))
        self.assertTrue(any_port_allowed([r(80, 80, "block"), r(80, 81, "allow")], "a", "b"))
        self.assertFalse(any_port_allowed([r(1, 100, "block"), r(101, 65535, "block"), r(5, 9, "allow")], "a", "b"))
        self.assertFalse(any_port_allowed([r(80, 80, "allow")], "b", "a"))
        # Brute force on random small rule lists agrees.
        rng = random.Random(7)
        for _ in range(300):
            rules = []
            for _ in range(rng.randint(0, 5)):
                lo = rng.randint(1, 65535)
                hi = rng.choice([lo, min(65535, lo + rng.randint(0, 50)), 65535])
                rules.append(r(lo if rng.random() < .8 else 1, hi, rng.choice(["allow", "block"])))
            pts = {1, 65535}
            for x in rules:
                lo, hi = x["ports"]
                pts |= {lo, hi, max(1, lo - 1), min(65535, hi + 1)}
            brute = any(decide(rules, "a", "b", p) == "allow" for p in pts)
            self.assertEqual(any_port_allowed(rules, "a", "b"), brute, rules)


class TestSample(unittest.TestCase):
    def setUp(self):
        self.h = load_json(DATA / "sample.json")

    def test_start(self):
        self.assertEqual(set(hacker_reached(self.h)), {"chart_server", "med_pump", "backup"})
        self.assertTrue(care_ok(self.h))
        self.assertTrue(has_safe_fix(self.h))

    def test_four_tries(self):
        tries = {
            0: ([], False, True),
            1: ([block("front_desk", "chart_server")], False, True),
            2: ([block("front_desk", "chart_server"), block("nurse_station", "chart_server"),
                 block("nurse_station", "med_pump")], True, False),
            3: ([block("front_desk", "chart_server"), block("front_desk", "nurse_station")], True, True),
        }
        for n, (new, want_trapped, want_care) in tries.items():
            rules = new + self.h["rules"]
            with self.subTest(try_n=n):
                self.assertEqual(not hacker_reached(self.h, rules), want_trapped)
                self.assertEqual(care_ok(self.h, rules), want_care)


class SetChecks:
    folder = ""
    count = 0
    no_fix = 0

    def hospitals(self):
        return [(p, load_json(p)) for p in hospital_files(self.folder)]

    def test_format_and_start_state(self):
        for p, h in self.hospitals():
            with self.subTest(file=p.name):
                self.assertIsInstance(h, dict)
                self.assertEqual(set(h), TOP_KEYS)
                self.assertEqual(h["id"], p.stem)
                self.assertIn(h["mode"], ("attack", "checkup"))
                zones = h["zones"]
                self.assertIsInstance(zones, list)
                self.assertTrue(all(isinstance(z, str) and z for z in zones))
                self.assertEqual(len(zones), len(set(zones)), "duplicate zone")
                self.assertTrue(6 <= len(zones) <= 10, len(zones))
                zs = set(zones)
                self.assertIsInstance(h["rules"], list)
                ids = [r.get("id") for r in h["rules"]]
                self.assertEqual(len(ids), len(set(ids)), "rule ids not unique")
                for r in h["rules"]:
                    self.assertEqual(set(r), RULE_KEYS)
                    self.assertIsInstance(r["id"], str)
                    self.assertIn(r["from"], zs)
                    self.assertIn(r["to"], zs)
                    self.assertIn(r["action"], ("allow", "block"))
                    ports = r["ports"]
                    self.assertIsInstance(ports, list)
                    self.assertEqual(len(ports), 2)
                    lo, hi = ports
                    self.assertTrue(type(lo) is int and type(hi) is int)
                    self.assertTrue(PORT_MIN <= lo <= hi <= PORT_MAX, ports)
                self.assertIsInstance(h["must_work"], list)
                self.assertTrue(h["must_work"])
                for m in h["must_work"]:
                    self.assertEqual(set(m), MUST_KEYS)
                    self.assertIsInstance(m["name"], str)
                    self.assertIn(m["from"], zs)
                    self.assertIn(m["to"], zs)
                    self.assertTrue(type(m["port"]) is int and PORT_MIN <= m["port"] <= PORT_MAX)
                self.assertIsInstance(h["infected"], str)
                self.assertIn(h["infected"], zs)
                self.assertIsInstance(h["protect"], list)
                self.assertTrue(h["protect"])
                for z in h["protect"]:
                    self.assertIn(z, zs)
                self.assertTrue(care_ok(h), "care broken at start")
                self.assertTrue(hacker_reached(h), "hacker already trapped at start")

    def test_answers_match_independent_evaluator(self):
        answers = {a["id"]: a for a in load_json(DATA / self.folder / "answers.json")}
        hs = self.hospitals()
        self.assertEqual(set(answers), {h["id"] for _, h in hs})
        for p, h in hs:
            with self.subTest(file=p.name):
                self.assertIs(answers[h["id"]]["has_safe_fix"], has_safe_fix(h))

    def test_tightest_fix_works(self):
        for p, h in self.hospitals():
            if has_safe_fix(h):
                with self.subTest(file=p.name):
                    rules = tightest_fix(h)
                    self.assertTrue(care_ok(h, rules))
                    self.assertEqual(hacker_reached(h, rules), [])

    def test_counts(self):
        hs = self.hospitals()
        self.assertEqual(len(hs), self.count)
        self.assertEqual(sum(not has_safe_fix(h) for _, h in hs), self.no_fix)


class TestPractice(SetChecks, unittest.TestCase):
    folder, count, no_fix = "practice", 30, 6


class TestGate(SetChecks, unittest.TestCase):
    folder, count, no_fix = "gate", 20, 4


class TestAcrossSets(unittest.TestCase):
    def test_no_duplicates_apart_from_id(self):
        keys = {}
        for folder in ("practice", "gate"):
            for p in hospital_files(folder):
                k = content_key(load_json(p))
                self.assertNotIn(k, keys, f"{p.name} equals {keys.get(k)}")
                keys[k] = p.name

    def test_practice_is_reproducible(self):
        gen = load_generator()
        seed = gen.SETS["practice"][2]
        made = gen.make_set("practice", seed)
        on_disk = [load_json(p) for p in hospital_files("practice")]
        self.assertEqual(made, on_disk)

    def test_gate_is_reproducible(self):
        gen = load_generator()
        made = gen.make_set("gate", gen.SETS["gate"][2])
        self.assertEqual(made, [load_json(p) for p in hospital_files("gate")])


class TestFinalExamSafety(unittest.TestCase):
    def test_final_folder_is_git_ignored(self):
        r = git("check-ignore", "-q", "data/final/x.json")
        self.assertEqual(r.returncode, 0, "git does NOT ignore data/final/")

    def test_no_final_file_tracked(self):
        r = git("ls-files", "data/final")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout.strip(), "")

    def test_final_in_memory(self):
        gen = load_generator()
        known = {content_key(load_json(p)) for s in ("practice", "gate") for p in hospital_files(s)}
        seed = random.SystemRandom().getrandbits(64)
        hs = gen.make_set("final", seed, known=set(known))
        self.assertEqual(len(hs), 30, f"seed={seed}")
        self.assertEqual(sum(not has_safe_fix(h) for h in hs), 6, f"seed={seed}")
        for h in hs:
            with self.subTest(id=h["id"], seed=seed):
                self.assertNotIn(content_key(h), known)
                self.assertTrue(care_ok(h))
                self.assertTrue(hacker_reached(h))
                self.assertTrue(6 <= len(h["zones"]) <= 10)
        self.assertEqual(len({content_key(h) for h in hs}), 30)


if __name__ == "__main__":
    unittest.main()
