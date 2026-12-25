import unittest

from engine.guidance import revise_guidance


class GuidanceTests(unittest.TestCase):
    def test_three_versions_keep_only_improvement(self):
        revisions = iter(["target port twice", "block earlier", "block later"])
        scores = {1: 2, 2: 2, 3: 4, 4: 3}
        previous = []

        def rewrite(current, earlier, *, version, attempt):
            previous.append(current["version"])
            return {"guidance": next(revisions)}

        report = revise_guidance(rewrite, lambda _, version: scores[version])
        self.assertEqual(previous, [1, 1, 3])
        self.assertEqual([item["kept"] for item in report["rounds"]], [False, True, False])
        self.assertEqual(report["current"]["version"], 3)

    def test_duplicate_guidance_is_redrafted_before_any_gate_calls(self):
        drafts = iter(["block earlier", " BLOCK   EARLIER ", "keep care links", "check both paths"])
        scored = []
        requests = []

        def rewrite(current, earlier, *, version, attempt):
            requests.append((version, attempt, earlier))
            return {"guidance": next(drafts)}

        def score(text, version):
            scored.append(text)
            return version

        revise_guidance(rewrite, score)
        self.assertEqual(scored, ["", "block earlier", "keep care links", "check both paths"])
        self.assertEqual(requests[2], (3, 2, ("block earlier",)))
