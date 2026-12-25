import unittest

from engine.guidance import revise_guidance


class GuidanceTests(unittest.TestCase):
    def test_three_versions_keep_only_improvement(self):
        revisions = iter(["target port twice", "block earlier", "block later"])
        scores = {1: 2, 2: 2, 3: 4, 4: 3}
        previous = []

        def rewrite(current):
            previous.append(current["version"])
            return {"guidance": next(revisions)}

        report = revise_guidance(rewrite, lambda _, version: scores[version])
        self.assertEqual(previous, [1, 1, 3])
        self.assertEqual([item["kept"] for item in report["rounds"]], [False, True, False])
        self.assertEqual(report["current"]["version"], 3)
