import unittest

from engine.approval import approval_for
from engine.hospital import Assessment


class ApprovalTests(unittest.TestCase):
    def test_approval_table(self):
        hospital = {"must_work": [{"from": "nurse", "to": "charts"}]}
        passing = Assessment((), ())
        failing = Assessment((("guest", "charts"),), ())
        self.assertEqual(approval_for(hospital, passing, [{"from": "guest", "to": "desk"}]), "auto")
        self.assertEqual(approval_for(hospital, passing, [{"from": "guest", "to": "charts"}]), "needs_person")
        self.assertEqual(approval_for(hospital, passing, [{"from": "nurse", "to": "desk"}]), "needs_person")
        self.assertEqual(approval_for(hospital, failing, []), "needs_person")
