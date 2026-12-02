#!/usr/bin/env python3
"""Prepare and verify a journal migration, or explicitly apply verified profile preferences."""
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


def profiles(tables, bindings):
    # project() validates the complete attestation map before any command runs.
    for binding in bindings:
        if binding.get("hold") is True:
            continue
        source_id = binding["legacyUserId"]
        user = tables["Users"][source_id]
        require(isinstance(user["name"], str) and type(user["mute"]) is bool,
                f"Invalid profile fields for legacy user {source_id}")
        email = user["email"].strip().lower()
        yield source_id, {
            "ownerId": binding["ownerId"], "emailDigest": hashlib.sha256(email.encode()).hexdigest(),
            "displayName": user["name"], "muted": user["mute"],
        }


def target_call(env_path, function, args):
    runner = Path(__file__).with_name("private-run.mjs").resolve()
    result = subprocess.run(["node", str(runner), str(env_path), function], input=canonical(args),
                            cwd=env_path.parent, capture_output=True, text=True)
    require(result.returncode == 0, "Target call failed. Check the isolated deployment and its environment file.")
    return json.loads(result.stdout)


def apply_or_check_profiles(tables, bindings, env_file, apply):
    env_path = Path(env_file).resolve()
    require(env_path.is_file(), "Missing deployment environment file")
    outcomes = {"applied": 0, "matched": 0} if apply else {"verified": 0}
    for source_id, profile in list(profiles(tables, bindings)):
        if apply:
            status = target_call(env_path, "legacy:applyProfile", profile)
            require(status in ("applied", "matched"),
                    f"Profile for legacy user {source_id} needs review: " +
                    (status if status in ("conflict", "unsupported", "unverified") else "unknown response"))
            outcomes[status] += 1
        else:
            args = {field: profile[field] for field in ("ownerId", "emailDigest")}
            require(target_call(env_path, "legacy:checkOwner", args) is True,
                    f"Target identity preflight failed for legacy user {source_id}")
            outcomes["verified"] += 1
    return outcomes


def compare_profiles(tables, bindings, lines):
    expected = {profile["ownerId"]: (source_id, profile)
                for source_id, profile in profiles(tables, bindings)}
    seen = set()
    for line in lines:
        user = json.loads(line)
        owner_id = user["_id"]
        if owner_id not in expected:
            continue
        source_id, profile = expected[owner_id]
        require(owner_id not in seen and not user.get("deleting") and
                user.get("displayName") == profile["displayName"] and user.get("muted") is profile["muted"],
                f"Target profile differs for legacy user {source_id}")
        seen.add(owner_id)
    require(seen == set(expected), "Target snapshot is missing a verified profile")
    return {"matched": len(seen)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["prepare", "verify", "check-owners", "apply-profiles", "verify-profiles"])
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("bindings", type=Path)
    parser.add_argument("target", help="New JSONL path, exported Convex ZIP, or deployment env file")
    args = parser.parse_args()
    with args.snapshot.open(encoding="utf-8") as stream:
        tables = load_snapshot(stream)
    bindings = json.loads(args.bindings.read_text(encoding="utf-8"))
    docs = list(project(tables, bindings))
    profile_counts = {}
    if args.command == "prepare":
        prepare(docs, Path(args.target))
    elif args.command == "verify":
        with zipfile.ZipFile(args.target) as snapshot:
            if "entries/documents.jsonl" not in snapshot.namelist():
                require(not docs, "Target snapshot lacks the entries table")
            else:
                with snapshot.open("entries/documents.jsonl") as stream:
                    compare(docs, stream)
    elif args.command == "verify-profiles":
        with zipfile.ZipFile(args.target) as snapshot:
            if "users/documents.jsonl" in snapshot.namelist():
                with snapshot.open("users/documents.jsonl") as stream:
                    profile_counts = compare_profiles(tables, bindings, stream)
            else:
                profile_counts = compare_profiles(tables, bindings, [])
    else:
        profile_counts = apply_or_check_profiles(tables, bindings, args.target, args.command == "apply-profiles")
    counts = {name: len(rows) for name, rows in sorted(tables.items())}
    total_entries = sum(counts[table] for table in KINDS)
    report = {"source": counts, "migrating": len(docs), "held": total_entries - len(docs)}
    if profile_counts:
        report["profiles"] = profile_counts
    print(canonical(report))


if __name__ == "__main__":
    try:
        main()
    except IntegrityError as error:
        sys.exit(str(error))
    except (KeyError, TypeError, IndexError, ValueError, StopIteration, OSError, zipfile.BadZipFile):
        sys.exit("Invalid input, output path, or unreadable snapshot. Check the private files and export status.")
