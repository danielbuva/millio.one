#!/usr/bin/env python3
"""Prepare or reconcile a migration; writes only to a new local file."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

from transform import IntegrityError, KINDS, canonical, load_snapshot, project, require


def compare(docs, lines):
    # System fields are assigned by Convex. Every application field must match.
    wanted = {d["entryId"]: canonical(d) for d in docs}
    def convex_number(text):
        # Convex serializes every v.number() as float64, including whole timestamps.
        value = float(text)
        return int(value) if value.is_integer() else value

    for line in lines:
        actual = json.loads(line, parse_float=convex_number)
        actual.pop("_id", None)
        actual.pop("_creationTime", None)
        require(wanted.pop(actual["entryId"], None) == canonical(actual),
                "Target has an extra, duplicate, reassigned or changed entry")
    require(not wanted, "Target is missing entries")


def prepare(docs, path):
    # Atomic publication without clobbering a previous plan, even after interruption.
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            for doc in docs:
                handle.write(canonical(doc) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
            os.link(temporary, path)
        finally:
            temporary.unlink()


def preflight(tables, bindings, env_file):
    env_path = Path(env_file).resolve()
    require(env_path.is_file(), "Missing deployment environment file")
    for binding in bindings:
        if binding.get("hold"):
            continue
        email = tables["Users"][binding["legacyUserId"]]["email"].strip().lower()
        args = {"ownerId": binding["ownerId"], "emailDigest": hashlib.sha256(email.encode()).hexdigest()}
        result = subprocess.run(["pnpm", "exec", "convex", "run", "--env-file", str(env_path),
                                 "legacy:checkOwner", canonical(args)], cwd=env_path.parent, capture_output=True, text=True)
        require(result.returncode == 0 and result.stdout.strip() == "true", "Target identity preflight failed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["prepare", "verify", "check-owners"])
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("bindings", type=Path)
    parser.add_argument("target", help="New JSONL path, exported Convex ZIP, or deployment env file")
    args = parser.parse_args()
    with args.snapshot.open(encoding="utf-8") as stream:
        tables = load_snapshot(stream)
    bindings = json.loads(args.bindings.read_text(encoding="utf-8"))
    docs = list(project(tables, bindings))
    if args.command == "prepare":
        prepare(docs, Path(args.target))
    elif args.command == "verify":
        with zipfile.ZipFile(args.target) as snapshot:
            if "entries/documents.jsonl" not in snapshot.namelist():
                require(not docs, "Target snapshot lacks the entries table")
            else:
                with snapshot.open("entries/documents.jsonl") as stream:
                    compare(docs, stream)
    else:
        preflight(tables, bindings, args.target)
    counts = {name: len(rows) for name, rows in sorted(tables.items())}
    total_entries = sum(counts[table] for table in KINDS)
    print(canonical({"source": counts, "migrating": len(docs), "held": total_entries - len(docs)}))


if __name__ == "__main__":
    try:
        main()
    except IntegrityError as error:
        sys.exit(str(error))
    except (KeyError, TypeError, IndexError, ValueError, StopIteration, OSError, zipfile.BadZipFile):
        sys.exit("Invalid input, output path, or unreadable snapshot. Check the private files and export status.")
