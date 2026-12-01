# Millio One in 2023

Millio started on July 12, 2023. The modernization branches from commit `1233a84`, after 268 commits and a November 2024 fix for gratitude prompts. The original React application, Express API, migrations, seed catalogs, sounds, animations and screenshots remain available at that revision. [Original repository snapshot](https://github.com/danielbuva/millio.one/tree/1233a84e9af70845d616c4e7de1faeda924ff223) · [Original screenshot gallery](https://github.com/danielbuva/millio.one/blob/1233a84e9af70845d616c4e7de1faeda924ff223/README.md)

![Two original monochrome screens. The home view centers morning and evening rituals. The mood view pairs a check-in with a breathing practice.](original-screens.jpg)

The original screens used generous negative space, a time-of-day greeting, lowercase headings, three navigation links and a single question per step. The wireframes specify Visuelt Pro and a grayscale palette. The shipped browser application requested DM Sans. Morning clouds, evening stars and the breathing circle gave the rituals distinct identities. [Wireframes](https://github.com/danielbuva/millio.one/wiki/wireframe) · [Shipped HTML](https://github.com/danielbuva/millio.one/blob/1233a84e9af70845d616c4e7de1faeda924ff223/frontend/public/index.html)

## Behavior inventory

| Ritual | What new entries captured | How history worked |
| --- | --- | --- |
| Morning preparation | Sleep, motivation, focus topics, a topic-specific answer, a gratitude answer, optional readiness | Per-day home availability, date group, topic and gratitude prompt lookup, edit and delete |
| Evening reflection | Rest, stress, productivity, feelings, topics, a day summary, a topic-specific answer, optional readiness | Date group, two responses, edit and delete |
| Mood check-in | One of five feeling levels, descriptions, influences, two guided answers | Date group, detail, edit and delete, arithmetic mean of mood ratings |
| Breathing | Four timed phases, 1–3 minute presets, selectable pace and sound, elapsed duration recorded after a session longer than 20 seconds | Date group, duration, pace, restart and delete |

Scale values were stored as integers from zero to four and displayed as one to five. The creation API's transient type codes sometimes differed from the tables' defaults. Migration classifies entries by source table. The original journal grouped entries using formatted dates without recording an IANA time zone. It also had no durable draft queue. [Original forms](https://github.com/danielbuva/millio.one/tree/1233a84e9af70845d616c4e7de1faeda924ff223/frontend/src/components/Forms) · [API routes](https://github.com/danielbuva/millio.one/tree/1233a84e9af70845d616c4e7de1faeda924ff223/backend/routes/api/journey)

## API and data evidence

The GitHub wiki documents session lookup, sign-in, account creation, historical entry lists and CRUD for the three written rituals. The shipped code also implements breathing create/read/delete, mood averages, prompt lookup and mute preferences. API-level history serialized dates for display, omitted modification timestamps and projected away child IDs. A database snapshot is needed for a lossless migration. [Original API specification](https://github.com/danielbuva/millio.one/wiki/API-Documentation) · [Schema drawing](https://github.com/danielbuva/millio.one/wiki/Database-Schema-Image) · [Model definitions](https://github.com/danielbuva/millio.one/tree/1233a84e9af70845d616c4e7de1faeda924ff223/backend/db/models)

| Source table | Fields and relationships to preserve |
| --- | --- |
| Users | Integer identity, email, display name, mute preference and timestamps. A bcrypt hash authenticated the account. |
| DayCheckIns | Owner, two ratings, nullable readiness, two answers, gratitude version and timestamps. |
| NightCheckIns | Owner, three ratings, nullable readiness, two answers and timestamps. |
| Moods | Owner, rating, two answers, gratitude version and timestamps. |
| Breathes | Owner, elapsed seconds, selected breaths per minute and timestamps. |
| Origins | Topic value and an optional foreign key to a morning, evening or mood entry. |
| Descriptions | Feeling value and an optional foreign key to an evening or mood entry. |
| OriginPrompts | Prompt text by topic and version. Morning used version 0, evening used version 1. |
| TyPrompts | Gratitude prompt text by version, shared by morning and mood entries. |

A clean checkout supplied development SQLite configuration and production PostgreSQL configuration. The domain had no resolvable address from the rehearsal host on December 1, 2026. The owner confirmed that production resources exist. Their availability, schema, accounts and contents were outside this synthetic rehearsal and remain unverified. The immediate public release is the isolated demonstration. A removed development environment file appears in Git history. Provision independent secrets for all modern environments. [Legacy database configuration](https://github.com/danielbuva/millio.one/blob/1233a84e9af70845d616c4e7de1faeda924ff223/backend/config/database.js)

## Reproducing the local baseline

Use a detached checkout and fresh local SQLite file. The historical lockfiles install under Node 24 with npm's legacy peer resolver. Older SQLite bindings may need their package install script. The original dependency tree is for historical reproduction on loopback only.

```sh
git worktree add --detach ../millio-2023 1233a84
cd ../millio-2023/backend
npm ci --legacy-peer-deps
# If sqlite3 reports that its native binding is missing
npm run install --prefix node_modules/sqlite3
export DB_FILE="$PWD/legacy-local.db"
export JWT_SECRET=throwaway-local-rehearsal
export JWT_EXPIRES_IN=3600
npx --no-install sequelize db:migrate
npx --no-install sequelize db:seed:all
PORT=8000 node bin/www
```

In another shell, use `npm ci --legacy-peer-deps` inside the detached checkout's `frontend`, then `BROWSER=none HOST=127.0.0.1 PORT=3803 NODE_OPTIONS=--openssl-legacy-provider npm start`. Open `/login` and use the synthetic “demo user” button. In development, concurrent startup requests occasionally raced the CSRF restore. Reloading `/api/csrf/restore` in the same browser session before submitting fixed the local run. Use `NODE_OPTIONS=--openssl-legacy-provider npm run build` for the original CRA production bundle.

The baseline rehearsal completed all nine schema migrations and nine seeders on SQLite. Chromium reached the signed-in home, loaded populated date groups from the real Express API and opened the breathing setup. A separate PostgreSQL 17 container replayed the same nine migrations to exercise the read-only export. Timing from historical users and hosted production is unavailable. [Migration rehearsal](../migration.md)
