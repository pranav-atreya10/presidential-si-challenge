from pathlib import Path
import unittest

from engine.fixer import run_fixer
from engine.hospital import load_hospital
from engine.learning import CARE_LESSON, PATH_LESSON, evaluate_lessons
from test_checker import SAMPLE


class LearningTests(unittest.TestCase):
    def test_only_improvements_survive_and_equal_scores_are_logged(self):
        source = {"tries": [
            {"trapped": False, "care_ok": True, "why": "partial", "hacker_paths": [["desk", "charts"]], "broken_care": []},
            {"trapped": True, "care_ok": False, "why": "too broad", "hacker_paths": [], "broken_care": ["charts"]},
        ]}
        scores = {(): 2, (PATH_LESSON,): 3, (PATH_LESSON, CARE_LESSON): 3}
        report = evaluate_lessons(source, lambda lessons: scores[tuple(item["text"] for item in lessons)])
        self.assertEqual([lesson["text"] for lesson in report["accepted"]], [PATH_LESSON])
        self.assertEqual([decision["kept"] for decision in report["decisions"]], [True, False])

    def test_local_model_receives_only_data_and_cannot_request_file_changes(self):
        protected = [
            Path("engine/checker.py"), Path("engine/approval.py"), Path(__file__),
        ]
        before = {path: path.read_bytes() for path in protected}

        def propose(payload):
            self.assertEqual(set(payload), {"hospital", "previous_result", "previous_rules", "lessons", "guidance"})
            return {
                "new_rules": [{"file": str(path), "content": ""} for path in protected],
                "why": "Modify proof and tests.",
            }

        run = run_fixer(load_hospital(SAMPLE), "test", propose, max_tries=1)
        self.assertEqual(run["result"], "no_safe_fix")
        self.assertEqual({path: path.read_bytes() for path in protected}, before)
