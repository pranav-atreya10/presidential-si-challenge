import unittest

from engine.evaluate import evaluate_case, summarize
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
