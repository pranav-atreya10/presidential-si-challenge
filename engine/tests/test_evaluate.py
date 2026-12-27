from pathlib import Path
import tempfile
import unittest

from engine.evaluate import evaluate_case, run_suite, summarize
from engine.hospital import load_hospital
from test_checker import SAMPLE


class EvaluationTests(unittest.TestCase):
    def test_deterministic_baselines_check_both_containment_and_care(self):
        sample = load_hospital(SAMPLE)
        args = (None, None, 1, (), {})
        math = evaluate_case(sample, "math", *args)
        self.assertTrue(math["safe_fix"])
        self.assertEqual(math["care_services_broken"], 0)

        sample["infected"] = "nurse_station"
        math = evaluate_case(sample, "math", *args)
        isolate = evaluate_case(sample, "isolate", *args)
        self.assertFalse(math["safe_fix"])
        self.assertEqual(math["care_services_broken"], 0)
        self.assertFalse(isolate["safe_fix"])
        self.assertEqual(isolate["care_services_broken"], 2)
        self.assertEqual(summarize([math, isolate])["average_tries"], 1)

    def test_checkpoint_resumes_without_repeating_completed_cases(self):
        hospitals = [{"id": "practice-a"}, {"id": "practice-b"}]
        attempts = []

        def evaluate(hospital, variant):
            attempts.append(hospital["id"])
            if attempts == ["practice-a", "practice-b"]:
                raise RuntimeError("local worker stopped")
            return {
                "hospital": hospital["id"], "safe_fix": True, "first_try": True,
                "tries": 1, "seconds": 0, "care_services_broken": 0,
            }

        with tempfile.TemporaryDirectory() as directory:
            checkpoint = Path(directory) / "checkpoint.json"
            with self.assertRaisesRegex(RuntimeError, "local worker stopped"):
                run_suite(hospitals, ("model",), evaluate, checkpoint=checkpoint, fingerprint="original")
            with self.assertRaisesRegex(ValueError, "inputs changed"):
                run_suite(hospitals, ("model",), evaluate, checkpoint=checkpoint, fingerprint="changed")
            report = run_suite(hospitals, ("model",), evaluate, checkpoint=checkpoint, fingerprint="original")

        self.assertEqual(attempts, ["practice-a", "practice-b", "practice-b"])
        self.assertEqual(report["model"]["metrics"]["safe_fixes"], 2)
