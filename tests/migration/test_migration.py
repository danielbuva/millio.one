import copy
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/migration"))
from journal import compare, prepare
from transform import IntegrityError, canonical, instant, load_snapshot, project


class LegacyMigrationTests(unittest.TestCase):
    def setUp(self):
        self.source = (ROOT / "fixtures/legacy/synthetic.jsonl").read_text()
        self.tables = load_snapshot(io.StringIO(self.source))
        self.bindings = json.loads((ROOT / "fixtures/legacy/bindings.json").read_text())
        self.docs = list(project(self.tables, self.bindings))

    def test_original_responses_prompts_ratings_and_timestamps(self):
        self.assertEqual({row["kind"] for row in self.docs}, {"daily", "nightly", "mood", "breathing"})
        docs = {row["kind"]: row for row in self.docs}
        morning = docs["daily"]
        self.assertEqual(morning["answers"][0], {"prompt": "What would you like to notice on your next walk?",
                                                "response": "Listen for birds.\nNotice the shadows."})
        self.assertEqual(len(morning["answers"]), 2)
        self.assertIs(morning["reflection"]["prepared"], False)
        self.assertEqual(morning["reflection"]["sleep"], self.tables["DayCheckIns"][1]["sleep"])
        self.assertEqual(morning["reflection"]["origin"], ["work", "nature"])
        self.assertEqual(morning["reflection"]["originPromptVersion"], 0)
        self.assertNotIn("prepared", docs["nightly"]["reflection"])
        self.assertEqual(docs["nightly"]["reflection"]["originPromptVersion"], 1)
        self.assertEqual(docs["mood"]["reflection"]["tyPrompt"], self.tables["Moods"][1]["tyPrompt"])
        self.assertEqual(docs["breathing"]["breathsPerMinute"], 3)
        self.assertNotIn("Felt prepared", docs["nightly"]["searchText"])
        self.assertEqual(morning["ownerId"], "example-first-owner")
        self.assertEqual(docs["nightly"]["ownerId"], "example-second-owner")
        self.assertEqual(docs["nightly"]["occurredAt"] - morning["occurredAt"], 3600_000)
        self.assertEqual(instant("2023-11-05T01:32:00.123456-07:00"), morning["occurredAt"])
        self.assertEqual(instant("2023-11-05T01:31:00-08:00"), morning["updatedAt"])
        self.assertEqual(docs["mood"]["mood"], 5)
        self.assertEqual(docs["breathing"]["durationSeconds"], 125)
        self.assertEqual(docs["breathing"]["paceSeconds"], 5)
        self.assertEqual(len({row["entryId"] for row in self.docs}), 4)

    def test_source_rows_are_losslessly_retained_for_active_owners(self):
        for doc in self.docs:
            archive = json.loads(doc["legacy"])
            src = archive["row"]
            self.assertEqual(src, self.tables[archive["sourceTable"]][src["id"]])
            for table, field in [("Origins", "origins"), ("Descriptions", "descriptions")]:
                for child in archive[field]:
                    self.assertEqual(child, self.tables[table][child["id"]])
            self.assertEqual(doc["timeZone"], "UTC")
            self.assertNotIn("hashedPassword", doc["legacy"])
        self.assertEqual(len(self.docs), 4)

    def test_partial_clipped_or_corrupt_snapshots_fail_closed(self):
        lines = self.source.splitlines(keepends=True)
        for bad in (lines[:-1], lines[:-2] + lines[-1:], lines + [lines[1]], lines[:-1] + [lines[1], lines[-1]]):
            with self.assertRaises(IntegrityError):
                load_snapshot(iter(bad))
        first = next(i for i, line in enumerate(lines) if '"Users"' in line and '"row"' in line)
        leaked = json.loads(lines[first])
        leaked["row"]["hashedPassword"] = "sample"
        lines[first] = canonical(leaked)
        with self.assertRaises(IntegrityError):
            load_snapshot(iter(lines))

    def test_incomplete_ambiguous_or_shared_ownership_is_rejected(self):
        for bindings in (self.bindings[:1],
                         [self.bindings[0], {**self.bindings[1], "ownerId": self.bindings[0]["ownerId"]}, self.bindings[2]],
                         [*self.bindings[:2], {"legacyUserId": 3, "proofRef": "forbidden", "ownerId": "shared-demo"}]):
            with self.assertRaises(IntegrityError):
                list(project(self.tables, bindings))
        self.tables["Moods"][1]["userId"] = 404
        with self.assertRaises(IntegrityError):
            list(project(self.tables, self.bindings))

    def test_orphaned_and_ambiguous_child_relationships_or_prompts_rejected(self):
        for table, key, field, value in [("Origins", 1, "dayId", 404), ("Descriptions", 1, "nightId", 1),
                                         ("Moods", 1, "tyPrompt", 404)]:
            damaged = copy.deepcopy(self.tables)
            damaged[table][key][field] = value
            with self.assertRaises(IntegrityError):
                list(project(damaged, self.bindings))

    def test_readback_detects_missing_mutated_reassigned_and_duplicate_documents(self):
        def check(actual):
            compare(self.docs, map(canonical, actual))
        check([{**d, "_id": str(i), "_creationTime": 1, "occurredAt": float(d["occurredAt"])}
               for i, d in enumerate(reversed(self.docs))])
        for wrong in (self.docs[:-1], self.docs + self.docs[:1],
                      [{**self.docs[0], "ownerId": "other"}, *self.docs[1:]],
                      [{**self.docs[0], "legacy": "{}"}, *self.docs[1:]]):
            with self.assertRaises(IntegrityError):
                check(wrong)

    def test_output_is_reproducible_and_refuses_existing_files(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "entries.jsonl"
            prepare(self.docs, path)
            original = path.read_bytes()
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            with self.assertRaises(FileExistsError):
                prepare([], path)
            self.assertEqual(original, path.read_bytes())
            another = Path(folder) / "new.jsonl"
            prepare(list(project(self.tables, self.bindings)), another)
            self.assertEqual(another.read_bytes(), original)
            self.assertEqual(len(list(path.parent.iterdir())), 2)
