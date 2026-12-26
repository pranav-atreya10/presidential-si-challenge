import json
from pathlib import Path
import tempfile
import unittest

from engine.fixer import ModelUnavailable, run_fixer, save_json
from engine.hospital import load_hospital
from test_checker import SAMPLE, rule


class FixerTests(unittest.TestCase):
    def setUp(self):
        self.hospital = load_hospital(SAMPLE)
        self.charts = rule("block-charts", "front_desk", "chart_server")
        self.nurses = rule("block-nurses", "front_desk", "nurse_station")

    def test_retries_with_findings_and_saves_verified_result(self):
        def propose(payload):
            self.assertFalse(payload["previous_result"]["trapped"])
            self.assertTrue(payload["previous_result"]["hacker_paths"])
            if not payload["previous_rules"]:
                return {"new_rules": [self.charts], "why": "Block the direct route."}
            return {"new_rules": [self.charts, self.nurses], "why": "Close both entry points."}

        run = run_fixer(self.hospital, "test", propose)
        self.assertEqual((run["result"], run["approval"]), ("passed", "needs_person"))
        self.assertEqual([attempt["trapped"] for attempt in run["tries"]], [False, True])
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "runs" / "demo.json"
            save_json(path, run)
            self.assertEqual(json.loads(path.read_text()), run)

    def test_invalid_then_unsafe_stops_at_limit(self):
        proposals = iter([
            {"new_rules": [{"from": "unknown"}], "why": "Invalid."},
            {"new_rules": [self.charts], "why": "Partial."},
        ])
        run = run_fixer(self.hospital, "test", lambda _: next(proposals), max_tries=2)
        self.assertEqual((run["result"], run["approval"]), ("no_safe_fix", "needs_person"))
        self.assertIn("Rejected", run["tries"][0]["why"])
        self.assertEqual(len(run["tries"]), 2)

    def test_unavailable_model_stops_after_one_attempt(self):
        def unavailable(_):
            raise ModelUnavailable("Model is unavailable.")

        run = run_fixer(self.hospital, "test", unavailable)
        self.assertEqual(run["result"], "no_safe_fix")
        self.assertEqual(len(run["tries"]), 1)
        self.assertEqual(run["tries"][0]["why"], "Model is unavailable.")
