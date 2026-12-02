"""Project the nine-table journal snapshot into versioned Convex documents."""
import json
from collections import defaultdict
from datetime import datetime, timezone

KINDS = {"DayCheckIns": "daily", "NightCheckIns": "nightly", "Moods": "mood", "Breathes": "breathing"}
PARENTS = {"dayId": "DayCheckIns", "nightId": "NightCheckIns", "moodId": "Moods"}
TABLES = {"Users", "Origins", "Descriptions", "OriginPrompts", "TyPrompts", *KINDS}
TITLES = {"daily": "Morning preparation", "nightly": "Evening reflection", "mood": "Mood check-in", "breathing": "Breathing practice"}


class IntegrityError(ValueError):
    """Messages identify a structural problem without including journal text."""


def require(condition, message):
    if not condition:
        raise IntegrityError(message)


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def instant(text):
    try:
        value = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except (TypeError, ValueError, AttributeError):
        raise IntegrityError("Invalid timestamp") from None
    require(value.utcoffset() is not None, "A source timestamp lacks a UTC offset")
    delta = value - datetime(1970, 1, 1, tzinfo=timezone.utc)
    return (delta.days * 86400 + delta.seconds) * 1000 + delta.microseconds // 1000


def load_snapshot(stream):
    counts = json.loads(next(stream))["counts"]
    require(isinstance(counts, dict) and set(counts) == TABLES, "Incomplete table manifest")
    tables = {name: {} for name in TABLES}
    finished = False
    for line in stream:
        require(not finished, "Unexpected data after the snapshot trailer")
        item = json.loads(line)
        if item == {"complete": True}:
            finished = True
            continue
        name, row = item["table"], item["row"]
        require(name in TABLES, "Unknown source table")
        key = row["id"]
        require(type(key) is int and key > 0 and key not in tables[name], "Invalid or duplicate source id")
        if name == "Users":
            require(set(row) == {"id", "email", "name", "mute", "createdAt", "updatedAt"}, "Unexpected identity field")
        instant(row["createdAt"])
        instant(row["updatedAt"])
        tables[name][key] = row
    require(finished, "Missing snapshot trailer")
    require(all(type(counts[t]) is int and counts[t] == len(rows) for t, rows in tables.items()), "Source count mismatch")
    return tables


def related_rows(tables, name):
    result = defaultdict(list)
    for row in sorted(tables[name].values(), key=lambda r: r["id"]):
        links = [(table, row[field]) for field, table in PARENTS.items() if row.get(field) is not None]
        require(len(links) == 1, "Child must link to exactly one entry")
        table, key = links[0]
        require(key in tables[table], "Orphaned child")
        require(name != "Descriptions" or table != "DayCheckIns", "Invalid description parent")
        require(isinstance(row["value"], str), "Missing selection value")
        result[table, key].append(row)
    return result


def prompt_index(rows, fields):
    result = {}
    for row in rows.values():
        key = tuple(row[k] for k in fields)
        require(key not in result, "Ambiguous prompt lookup")
        require(isinstance(row["prompt"], str), "Missing prompt text")
        result[key] = row
    return result


def described_list(rows):
    words = [row["value"] for row in rows]
    if len(words) <= 2:
        return " and ".join(words)
    return ", ".join(words[:-1]) + ", and " + words[-1]


def project(tables, bindings):
    owners = {}
    for item in bindings:
        source_id = item["legacyUserId"]
        require(source_id in tables["Users"] and source_id not in owners, "Unexpected or duplicate legacy owner")
        if item.get("hold") is True:
            require("ownerId" not in item and isinstance(item.get("reason"), str) and item["reason"].strip(), "Invalid held binding")
            owners[source_id] = None
            continue
        require(tables["Users"][source_id]["email"].strip().lower() != "demo@user.io", "The shared legacy demo must be held")
        target_id = item["ownerId"]
        require(isinstance(target_id, str) and target_id.strip(), "Missing target owner")
        require(isinstance(item.get("proofRef"), str) and item["proofRef"].strip(), "Missing ownership attestation")
        owners[source_id] = target_id
    require(set(owners) == set(tables["Users"]), "One or more legacy accounts lack an attested binding")
    active = [owner for owner in owners.values() if owner is not None]
    require(len(set(active)) == len(active), "Multiple legacy accounts mapped to one target")
    origins = related_rows(tables, "Origins")
    descriptions = related_rows(tables, "Descriptions")
    topics = prompt_index(tables["OriginPrompts"], ["type", "version"])
    gratitude = prompt_index(tables["TyPrompts"], ["version"])
    for table, kind in KINDS.items():
        for key, row in sorted(tables[table].items()):
            require(row["userId"] in owners, "Entry has an unknown owner")
            group = origins[table, key]
            feelings = descriptions[table, key]
            answers, used_prompts = [], []
            extra = {}

            def answer(label, response):
                require(isinstance(label, str) and isinstance(response, str), "Missing prompt or response")
                answers.append({"prompt": label, "response": response})

            def resolve(index, lookup):
                require(lookup in index, "Entry points to a missing prompt")
                record = index[lookup]
                used_prompts.append(record)
                return record["prompt"]

            if kind == "breathing":
                require(type(row["duration"]) is int and 0 < row["duration"] <= 86400, "Invalid session duration")
                require(row["pace"] in (3, 4, 5), "Unknown legacy breathing pace")
                extra = {"durationSeconds": row["duration"], "paceSeconds": {3: 5, 4: 4, 5: 3}[row["pace"]],
                         "breathsPerMinute": row["pace"]}
            else:
                if kind == "mood":
                    require(type(row["feeling"]) is int and row["feeling"] in range(5), "Invalid mood rating")
                    extra["mood"] = row["feeling"] + 1
                    wording = ("Think how " + described_list(group) + " is bringing the feeling of being "
                               + described_list(feelings)) if group and feelings else "Why did it make you feel that way?"
                    answer(wording, row["prompt1"])
                else:
                    require(group, "Reflection missing its topic")
                    topic = resolve(topics, (group[-1]["value"], int(kind == "nightly")))
                    if kind == "daily":
                        answer(topic, row["prompt1"])
                    else:
                        answer("Summarize your day.", row["prompt1"])
                        answer(topic, row["prompt2"])
                if kind in ("mood", "daily"):
                    answer(resolve(gratitude, (row["tyPrompt"],)), row["prompt2"])
                reflection = {"origin": [item["value"] for item in group],
                              "description": [item["value"] for item in feelings]}
                for values in reflection.values():
                    require(len(values) <= 3 and len(set(values)) == len(values), "Invalid selection list")
                if kind != "mood":
                    reflection["originPromptVersion"] = int(kind == "nightly")
                if kind in ("mood", "daily"):
                    reflection["tyPrompt"] = row["tyPrompt"]
                for field in ("sleep", "motivation", "rest", "stress", "productive"):
                    if field in row:
                        require(type(row[field]) is int and row[field] in range(5), "Invalid reflection rating")
                        reflection[field] = row[field]
                if row.get("prepared") is not None:
                    require(type(row["prepared"]) is bool, "Invalid preparation flag")
                    reflection["prepared"] = row["prepared"]
                extra["reflection"] = reflection

            archive = canonical({"sourceTable": table, "row": row, "origins": group, "descriptions": feelings, "prompts": used_prompts})
            title = TITLES[kind]
            search = "\n".join(x for x in [title, *(item["value"] for item in [*group, *feelings]), *(v for a in answers for v in (a["prompt"], a["response"]))] if x)
            require(len(archive.encode()) < 800_000, "Source archive requires manual review for document size")
            require(all(len(a["prompt"].encode("utf-16-le")) // 2 <= 400 and
                        len(a["response"].encode("utf-16-le")) // 2 <= 6000 for a in answers),
                    "Legacy content exceeds supported editor bounds")
            if owners[row["userId"]] is None:
                continue
            yield {
                "ownerId": owners[row["userId"]], "entryId": f"legacy-{kind}-{key}", "kind": kind,
                "occurredAt": instant(row["createdAt"]), "updatedAt": instant(row["updatedAt"]),
                "timeZone": "UTC", "title": title, "body": "", "version": 1, "answers": answers,
                "legacy": archive, "searchText": search, **extra
            }
