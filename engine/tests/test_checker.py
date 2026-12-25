import json
from pathlib import Path
import random
import tempfile
import unittest

from engine.checker import check, load_hospital
from engine.reference import reference_check

SAMPLE = Path(__file__).with_name("sample.json")


def rule(name, source, target, low=1, high=65535, action="deny"):
    return {
        "id": name, "from": source, "to": target,
        "ports": [low, high], "action": action,
    }


class CheckerTests(unittest.TestCase):
    def test_demo(self):
        hospital = load_hospital(SAMPLE)
        charts = rule("block-charts", "front_desk", "chart_server")
        nurses = rule("isolate-front", "front_desk", "nurse_station")
        care = [
            rule("break-charts", "nurse_station", "chart_server"),
            rule("break-pumps", "nurse_station", "med_pump"),
        ]
        cases = [
            ([], False, True, 3, []),
            ([charts], False, True, 3, []),
            ([charts, *care], True, False, 0, [r["name"] for r in hospital["must_work"]]),
            ([charts, nurses], True, True, 0, []),
        ]
        for rules, trapped, care_ok, count, broken in cases:
            with self.subTest(rules=rules):
                result = check(hospital, rules)
                self.assertEqual((result.trapped, result.care_ok), (trapped, care_ok))
                self.assertEqual(len(result.hacker_paths), count)
                self.assertEqual(list(result.broken_care), broken)
                self.assertEqual(result.passed, trapped and care_ok)
                self.assertEqual(result, reference_check(hospital, rules))
        self.assertIn(
            ("front_desk", "nurse_station", "chart_server"),
            check(hospital, [charts]).hacker_paths,
        )

    def test_first_match_and_default_deny(self):
        hospital = load_hospital(SAMPLE)
        hospital["rules"] = [
            rule("early", "front_desk", "chart_server", 1, 65534),
            rule("late", "front_desk", "chart_server", 1, 65535, "allow"),
        ]
        self.assertFalse(check(hospital).trapped)
        self.assertTrue(check(hospital, [
            rule("last-port", "front_desk", "chart_server", 65535, 65535, "block")
        ]).trapped)
        self.assertFalse(check(hospital).care_ok)

    def test_bad_json_and_bad_zone(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "hospital.json"
            path.write_text("{")
            with self.assertRaisesRegex(ValueError, "JSON"):
                load_hospital(path)
            hospital = load_hospital(SAMPLE)
            hospital["infected"] = "missing"
            path.write_text(json.dumps(hospital))
            with self.assertRaisesRegex(ValueError, "infected"):
                load_hospital(path)

    def test_200_networks_against_reference(self):
        rng = random.Random(20261225)
        for case in range(200):
            zones = [str(n) for n in range(rng.randint(2, 6))]
            rules = []
            for n in range(rng.randint(0, 25)):
                source, target = rng.sample(zones, 2)
                low, high = sorted(rng.choices([1, 2, 443, 8443, 65534, 65535], k=2))
                rules.append(rule(str(n), source, target, low, high, rng.choice(["allow", "deny"])))
            source, target = rng.sample(zones, 2)
            hospital = {
                "id": str(case), "mode": "checkup" if case % 2 else "attack",
                "zones": zones, "rules": rules[2:], "infected": zones[0],
                "protect": rng.sample(zones, rng.randint(1, len(zones))),
                "must_work": [{"name": "care", "from": source, "to": target, "port": rng.choice([1, 443, 65535])}],
            }
            with self.subTest(case=case):
                self.assertEqual(check(hospital, rules[:2]), reference_check(hospital, rules[:2]))
