"""Tests for the notes reader (P5). They use a FAKE model, so no Ollama is needed.

Run from the repo root:
  python3 -m unittest discover -s data/notes_reader/tests -v
"""
import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
READER = HERE.parent
sys.path.insert(0, str(READER))

import confirm  # noqa: E402
import read_notes as rn  # noqa: E402
import score  # noqa: E402

REPO = READER.parents[1]
SAMPLE = REPO / "data" / "sample.json"
EXAMPLES = READER / "examples"
MAIN_NOTES = EXAMPLES / "sample-notes.txt"
TRICKY_NOTES = EXAMPLES / "sample-notes-tricky.txt"
ZONES = json.loads(SAMPLE.read_text())["zones"]


def item(name="Charts", src="nurse_station", dst="chart_server", port=443):
    return {"name": name, "from": src, "to": dst, "port": port}


def fake(reply):
    """A fake model that always gives the same reply and remembers the prompt."""
    seen = {}

    def ask(prompt):
        seen["prompt"] = prompt
        return reply

    ask.seen = seen
    return ask


def triples(items):
    return [(i["from"], i["to"], i["port"]) for i in items]


class ValidatorTests(unittest.TestCase):
    def test_good_item_passes(self):
        ok, bad = rn.validate([item()], ZONES)
        self.assertEqual(ok, [item()])
        self.assertEqual(bad, [])

    def test_zone_must_exist(self):
        ok, bad = rn.validate([item(src="pharmacy_robot")], ZONES)
        self.assertEqual(ok, [])
        self.assertIn('Zone "pharmacy_robot" does not exist in this hospital.', bad[0]["reasons"])

    def test_both_zones_are_checked(self):
        _, bad = rn.validate([item(src="lab", dst="cafe")], ZONES)
        self.assertEqual(len(bad[0]["reasons"]), 2)

    def test_zone_names_are_exact(self):
        # "Chart Server" is not "chart_server". The person can fix it in confirm.py.
        _, bad = rn.validate([item(dst="Chart Server")], ZONES)
        self.assertEqual(len(bad), 1)

    def test_port_must_be_whole_number(self):
        for port in ["443", 443.0, None, True, [443], "https"]:
            with self.subTest(port=port):
                ok, bad = rn.validate([item(port=port)], ZONES)
                self.assertEqual(ok, [])
                self.assertIn("is not a whole number", bad[0]["reasons"][0])

    def test_port_range(self):
        for port in [0, -1, 65536, 99999]:
            with self.subTest(port=port):
                ok, bad = rn.validate([item(port=port)], ZONES)
                self.assertEqual(ok, [])
                self.assertIn("outside 1 to 65535", bad[0]["reasons"][0])
        ok, _ = rn.validate([item(port=1), item(dst="med_pump", port=65535)], ZONES)
        self.assertEqual(len(ok), 2)

    def test_from_and_to_must_differ(self):
        _, bad = rn.validate([item(src="nurse_station", dst="nurse_station")], ZONES)
        self.assertIn("From and to are the same zone (nurse station).", bad[0]["reasons"])

    def test_duplicates_are_dropped_with_reason(self):
        ok, bad = rn.validate([item(name="A"), item(name="B, worded differently")], ZONES)
        self.assertEqual([i["name"] for i in ok], ["A"])
        self.assertEqual(len(bad), 1)
        self.assertIn("Same connection as item 1", bad[0]["reasons"][0])

    def test_same_zones_other_port_is_not_a_duplicate(self):
        ok, _ = rn.validate([item(port=443), item(port=8443)], ZONES)
        self.assertEqual(len(ok), 2)

    def test_needs_a_name(self):
        for name in ["", "   ", None, 5]:
            with self.subTest(name=name):
                _, bad = rn.validate([item(name=name)], ZONES)
                self.assertIn("It has no name.", bad[0]["reasons"])

    def test_not_an_object(self):
        _, bad = rn.validate(["nurse_station -> chart_server 443", 7, None], ZONES)
        self.assertEqual(len(bad), 3)

    def test_output_has_only_the_four_fields(self):
        ok, _ = rn.validate([{**item(name="  Charts "), "confidence": "high"}], ZONES)
        self.assertEqual(ok, [item()])

    def test_rejected_keeps_the_original_item(self):
        raw = item(port="443")
        _, bad = rn.validate([raw], ZONES)
        self.assertEqual(bad[0]["item"], raw)


class PromptTests(unittest.TestCase):
    def setUp(self):
        self.h = rn.load_hospital(SAMPLE)
        self.notes = rn.load_notes(MAIN_NOTES)
        self.prompt = rn.build_prompt(self.h, self.notes)

    def test_lists_every_zone(self):
        for z in ZONES:
            self.assertIn(f"- {z}\n", self.prompt)

    def test_includes_the_notes(self):
        self.assertIn(self.notes.strip(), self.prompt)

    def test_asks_for_the_must_work_fields(self):
        for word in ['"must_work"', '"name"', '"from"', '"to"', '"port"']:
            self.assertIn(word, self.prompt)

    def test_asks_model_not_to_swap_in_other_zones(self):
        self.assertIn("Do not swap in a different zone", self.prompt)

    def test_example_in_prompt_uses_no_sample_zones(self):
        # The worked example must not leak the answer for the sample hospital.
        example = self.prompt.split("Example (")[1].split("Notes:\n")[0]
        for z in ZONES:
            self.assertNotIn(z, example)


class ParseReplyTests(unittest.TestCase):
    GOOD = [item(), item(name="Pumps", dst="med_pump", port=8443)]

    def test_plain_object(self):
        self.assertEqual(rn.parse_reply(json.dumps({"must_work": self.GOOD})), self.GOOD)

    def test_bare_list(self):
        self.assertEqual(rn.parse_reply(json.dumps(self.GOOD)), self.GOOD)

    def test_code_fence_with_chat(self):
        reply = "Sure! Here is the list:\n```json\n" + json.dumps({"must_work": self.GOOD}, indent=2) + "\n```\nHope this helps."
        self.assertEqual(rn.parse_reply(reply), self.GOOD)

    def test_fence_without_language(self):
        reply = "```\n" + json.dumps(self.GOOD) + "\n```"
        self.assertEqual(rn.parse_reply(reply), self.GOOD)

    def test_json_inside_text_no_fence(self):
        reply = "I found these: " + json.dumps({"must_work": self.GOOD}) + " Let me know!"
        self.assertEqual(rn.parse_reply(reply), self.GOOD)

    def test_skips_broken_braces_before_the_json(self):
        reply = "Notes say {charts} and [pumps]. Answer: " + json.dumps({"must_work": self.GOOD})
        self.assertEqual(rn.parse_reply(reply), self.GOOD)

    def test_other_key_names(self):
        self.assertEqual(rn.parse_reply(json.dumps({"items": self.GOOD})), self.GOOD)
        self.assertEqual(rn.parse_reply(json.dumps({"list": self.GOOD})), self.GOOD)

    def test_single_item_object(self):
        self.assertEqual(rn.parse_reply(json.dumps(item())), [item()])

    def test_no_json_raises(self):
        with self.assertRaises(ValueError):
            rn.parse_reply("I could not find any must-work items, sorry.")

    def test_json_without_a_list_raises(self):
        with self.assertRaises(ValueError):
            rn.parse_reply('{"answer": "none"}')


class FullFlowTests(unittest.TestCase):
    """The whole flow with a FAKE model: no Ollama, no network."""

    def test_main_example_gives_the_two_real_must_work_items(self):
        # A messy, chatty reply with a code fence and a duplicate in it.
        reply = (
            "Here are the connections patient care needs:\n```json\n"
            + json.dumps(
                {
                    "must_work": [
                        item(name="Nurses get into patient charts"),
                        item(name="Med pumps get doses", dst="med_pump", port=8443),
                        item(name="charts again"),
                    ]
                }
            )
            + "\n```"
        )
        model = fake(reply)
        out = rn.suggest(SAMPLE, MAIN_NOTES, model, "fake-model", source="fake")
        sample_must_work = json.loads(SAMPLE.read_text())["must_work"]

        self.assertEqual(triples(out["items"]), triples(sample_must_work))
        self.assertIs(out["confirmed"], False)
        self.assertEqual(out["model"], "fake-model")
        self.assertEqual(out["notes_file"], "data/notes_reader/examples/sample-notes.txt")
        self.assertEqual(out["hospital_file"], "data/sample.json")
        self.assertEqual(len(out["rejected"]), 1)  # the duplicate
        self.assertIn(rn.load_notes(MAIN_NOTES).strip(), model.seen["prompt"])

    def test_expected_file_matches_the_sample_hospital(self):
        exp = json.loads((EXAMPLES / "sample-notes.expected.json").read_text())
        self.assertEqual(triples(exp["must_work"]), triples(json.loads(SAMPLE.read_text())["must_work"]))

    def test_tricky_example_validator_catches_missing_zone(self):
        reply = json.dumps(
            {
                "must_work": [
                    item(),
                    item(name="Pumps", dst="med_pump", port=8443),
                    item(name="Pharmacy robot pulls med orders", src="pharmacy_robot", port=9100),
                    item(name="Charts are #1"),
                ]
            }
        )
        out = rn.suggest(SAMPLE, TRICKY_NOTES, fake(reply), "fake-model", source="fake")
        self.assertEqual(len(out["items"]), 2)
        reasons = [r["reasons"][0] for r in out["rejected"]]
        self.assertIn('Zone "pharmacy_robot" does not exist in this hospital.', reasons)
        self.assertTrue(any(r.startswith("Same connection as item 1") for r in reasons))

    def test_unreadable_reply_gives_empty_list_not_a_crash(self):
        out = rn.suggest(SAMPLE, MAIN_NOTES, fake("no idea"), "fake-model", source="fake")
        self.assertEqual(out["items"], [])
        self.assertTrue(out["parse_error"])
        self.assertEqual(out["raw_reply"], "no idea")

    def test_never_writes_the_hospital_file(self):
        before = SAMPLE.read_bytes()
        out = rn.suggest(SAMPLE, MAIN_NOTES, fake(json.dumps([item()])), "fake-model", source="fake")
        with self.assertRaises(SystemExit):
            rn.save(out, SAMPLE, SAMPLE)
        self.assertEqual(SAMPLE.read_bytes(), before)

    def test_default_output_name(self):
        self.assertEqual(rn.default_out(MAIN_NOTES).name, "sample-notes.suggested.json")

    def test_model_name_comes_from_env(self):
        import os
        from unittest import mock

        with mock.patch.dict(os.environ, {rn.MODEL_ENV: "my-model:7b"}):
            captured = {}

            def fake_ollama(model, host):
                captured["model"] = model
                return fake(json.dumps([item()]))

            with tempfile.TemporaryDirectory() as d, mock.patch.object(rn, "ollama_model", fake_ollama):
                with redirect_stdout(io.StringIO()):
                    rn.main(["--hospital", str(SAMPLE), "--notes", str(MAIN_NOTES), "--out", f"{d}/o.json"])
                saved = json.loads(Path(f"{d}/o.json").read_text())
        self.assertEqual(captured["model"], "my-model:7b")
        self.assertEqual(saved["model"], "my-model:7b")


class SavedOutputTests(unittest.TestCase):
    """Saved .suggested.json files (real model runs) must be honest and valid."""

    def test_saved_outputs_are_unconfirmed_and_pass_the_validator(self):
        files = sorted(EXAMPLES.glob("*.suggested.json"))
        for f in files:
            with self.subTest(file=f.name):
                d = json.loads(f.read_text())
                self.assertIs(d["confirmed"], False)
                self.assertTrue(d["model"])
                ok, bad = rn.validate(d["items"], ZONES)
                self.assertEqual(ok, d["items"])  # nothing in "items" fails the validator


class ConfirmTests(unittest.TestCase):
    def suggested(self, items):
        return {"model": "fake", "notes_file": "n.txt", "items": items, "rejected": []}

    def run_review(self, items, answers):
        answers = iter(answers)
        return confirm.review(self.suggested(items), ZONES, ask=lambda _: next(answers), say=lambda _: None)

    def test_yes_and_no(self):
        a, b = item(), item(name="Extra", src="chart_server", dst="med_pump", port=9100)
        kept, dropped = self.run_review([a, b], ["y", "n"])
        self.assertEqual(kept, [a])
        self.assertEqual(dropped, [b])

    def test_edit_is_validated(self):
        # First edit names a zone that does not exist, so it is refused; second edit is good.
        bad_pump = item(name="Pumps", dst="med_pump", port=9999)
        answers = ["e", "", "", "pump_room", "", "y", "", "", "", "8443", "y"]
        kept, _ = self.run_review([bad_pump], answers)
        self.assertEqual(kept, [item(name="Pumps", dst="med_pump", port=8443)])

    def test_asks_again_on_unknown_answer(self):
        kept, _ = self.run_review([item()], ["maybe", "y"])
        self.assertEqual(kept, [item()])

    def test_writes_confirmed_list_and_not_the_hospital(self):
        before = SAMPLE.read_bytes()
        with tempfile.TemporaryDirectory() as d:
            sp = Path(d) / "x.suggested.json"
            sp.write_text(json.dumps({**self.suggested([item()]), "hospital": "sample", "hospital_file": "data/sample.json"}))
            answers = iter(["y", "yes"])
            with redirect_stdout(io.StringIO()):
                code = confirm.main([str(sp), "--by", "nurse manager"], ask=lambda _: next(answers))
            out = json.loads((Path(d) / "x.confirmed.json").read_text())
        self.assertEqual(code, 0)
        self.assertIs(out["confirmed"], True)
        self.assertEqual(out["confirmed_by"], "nurse manager")
        self.assertEqual(out["must_work"], [item()])
        self.assertEqual(SAMPLE.read_bytes(), before)

    def test_saying_no_at_the_end_saves_nothing(self):
        with tempfile.TemporaryDirectory() as d:
            sp = Path(d) / "x.suggested.json"
            sp.write_text(json.dumps({**self.suggested([item()]), "hospital_file": "data/sample.json"}))
            answers = iter(["y", "n"])
            with redirect_stdout(io.StringIO()):
                code = confirm.main([str(sp), "--by", "me"], ask=lambda _: next(answers))
            self.assertEqual(code, 1)
            self.assertFalse((Path(d) / "x.confirmed.json").exists())


class ScoreTests(unittest.TestCase):
    def test_score(self):
        s = score.score([item(name="x"), item(dst="med_pump", port=9100)], [item(), item(dst="med_pump", port=8443)])
        self.assertEqual(s["found"], 1)
        self.assertEqual(len(s["extra"]), 1)
        self.assertEqual(len(s["missed"]), 1)
        self.assertFalse(s["exact"])


if __name__ == "__main__":
    unittest.main()
