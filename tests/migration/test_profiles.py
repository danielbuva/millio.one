import json
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/migration"))
from journal import apply_or_check_profiles, compare_profiles
from transform import IntegrityError, load_snapshot, project


class LegacyProfileTests(unittest.TestCase):
    def setUp(self):
        with (ROOT / "fixtures/legacy/synthetic.jsonl").open() as source:
            self.tables = load_snapshot(source)
        self.bindings_file = ROOT / "fixtures/legacy/bindings.json"
        self.bindings = json.loads(self.bindings_file.read_text())
        list(project(self.tables, self.bindings))

    def test_private_pipe_and_held_owner(self):
        with patch("journal.subprocess.run", side_effect=[
            subprocess.CompletedProcess([], 0, '"applied"', ""),
            subprocess.CompletedProcess([], 0, '"matched"', ""),
        ]) as runner:
            counts = apply_or_check_profiles(self.tables, self.bindings, self.bindings_file, True)
        self.assertEqual(counts, {"applied": 1, "matched": 1})
        self.assertEqual(runner.call_count, 2)
        for call, name, muted in zip(runner.call_args_list, ["Reader One", "Reader Two"], [False, True]):
            self.assertNotIn(name, str(call.args))
            args = json.loads(call.kwargs["input"])
            self.assertEqual(args["displayName"], name)
            self.assertIs(args["muted"], muted)
            self.assertNotIn("email", args)
            self.assertEqual(len(args["emailDigest"]), 64)

    def test_conflict_interrupts_import_and_private_error_text_is_omitted(self):
        with patch("journal.target_call", return_value="conflict") as call:
            with self.assertRaisesRegex(IntegrityError, "legacy user 1 needs review: conflict"):
                apply_or_check_profiles(self.tables, self.bindings, self.bindings_file, True)
            self.assertEqual(call.call_count, 1)
        with patch("journal.subprocess.run", return_value=subprocess.CompletedProcess([], 1, "", "private name")):
            with self.assertRaises(IntegrityError) as error:
                apply_or_check_profiles(self.tables, self.bindings, self.bindings_file, True)
            self.assertNotIn("private name", str(error.exception))

    def test_readback_requires_exact_fields_and_all_attested_owners(self):
        rows = [{"_id": b["ownerId"], "displayName": u["name"], "muted": u["mute"]}
                for b in self.bindings if "ownerId" in b for u in [self.tables["Users"][b["legacyUserId"]]]]
        def compare(users):
            return compare_profiles(self.tables, self.bindings, map(json.dumps, users))
        self.assertEqual(compare([*rows, {"_id": "unrelated"}]), {"matched": 2})
        for bad in [rows[:1], [*rows, rows[1]], [dict(rows[0], muted=0), rows[1]],
                    [dict(rows[0], deleting=True), rows[1]], [dict(rows[1], displayName="New"), rows[0]]]:
            with self.assertRaises(IntegrityError):
                compare(bad)
