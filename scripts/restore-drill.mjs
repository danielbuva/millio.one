// Exercise recovery only against new, anonymous loopback backends. The script
// has no deployment argument and never reads an existing .env or admin key.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

const root = fileURLToPath(new URL("../", import.meta.url));
const temp = await mkdtemp(join(tmpdir(), "millio-restore-"));
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  CONVEX_AGENT_MODE: "anonymous",
};
const cli = join(root, "node_modules/.bin/convex");
const workers = [];
let cleanup;
function stop() {
  cleanup ??= (async () => {
    for (const { worker } of workers) {
      if (
        worker.pid &&
        worker.exitCode === null &&
        worker.signalCode === null
      ) {
        try {
          process.kill(-worker.pid, "SIGTERM");
        } catch {
          /* Already stopped. */
        }
      }
    }
    await Promise.all(workers.map(({ stopped }) => stopped));
    await rm(temp, { recursive: true, force: true });
  })();
  return cleanup;
}
for (const [signal, code] of [
  ["SIGINT", 130],
  ["SIGTERM", 143],
]) {
  process.once(signal, () => {
    stop().finally(() => process.exit(code));
  });
}

function run(cwd, ...args) {
  const result = spawnSync(cli, args, {
    cwd,
    env,
    encoding: "utf8",
    timeout: 90_000,
  });
  // Never print CLI output containing access tokens, codes, or exported data.
  if (result.status !== 0)
    throw new Error(
      `convex ${args[0]} failed in ${cwd.split("/").at(-1)}. ${result.stderr.replace(/https?:\/\/\S+|eyJ\S+/g, "[redacted]").slice(-400)}`,
    );
  return result.stdout;
}

async function launch(name) {
  const cwd = join(temp, name);
  await mkdir(cwd);
  for (const file of [
    "convex",
    "convex.json",
    "package.json",
    "tsconfig.json",
  ]) {
    await cp(join(root, file), join(cwd, file), { recursive: true });
  }
  await symlink(join(root, "node_modules"), join(cwd, "node_modules"));
  run(cwd, "init");
  const selected = parseEnv(await readFile(join(cwd, ".env.local"), "utf8"));
  assert.match(selected.CONVEX_DEPLOYMENT ?? "", /^anonymous:/);
  const url = new URL(selected.NEXT_PUBLIC_CONVEX_URL ?? selected.CONVEX_URL);
  assert.equal(url.protocol, "http:");
  assert.equal(url.hostname, "127.0.0.1");
  run(cwd, "env", "set", "--from-file", join(root, "scripts/rehearsal.env"));
  const worker = spawn(
    cli,
    ["dev", "--tail-logs", "disable", "--typecheck", "disable"],
    {
      cwd,
      env,
      detached: true,
      stdio: "ignore",
    },
  );
  const stopped = new Promise((resolve) => worker.once("exit", resolve));
  workers.push({ worker, stopped });
  const client = new ConvexHttpClient(url.origin, { logger: false });
  for (let i = 0; ; i++) {
    try {
      if ((await client.query(makeFunctionReference("users:me"), {})) === null)
        break;
    } catch {
      if (worker.exitCode !== null || worker.signalCode !== null || i === 90)
        throw new Error(`${name} backend could not start`);
    }
    await delay(500);
  }
  return { cwd, url: url.origin };
}

async function signIn(instance, email) {
  assert.match(email, /@example\.invalid$/);
  const client = new ConvexHttpClient(instance.url, { logger: false });
  const sent = await client.mutation(
    makeFunctionReference("auth:sendEmailMagicLink"),
    { email },
  );
  assert.ok(sent.success, "local test email must be scheduled");
  const raw = JSON.parse(
    run(
      instance.cwd,
      "run",
      "localMail:latest",
      JSON.stringify({ recipient: email }),
    ),
  );
  const link = new URL(raw);
  assert.equal(link.hostname, "127.0.0.1");
  const session = await client.mutation(
    makeFunctionReference("auth:signInWithEmailMagicLink"),
    {
      emailCode: link.searchParams.get("code"),
      browserSecret: sent.browserSecret,
    },
  );
  assert.equal(session.status, "complete", "fresh email link must verify");
  client.setAuth(session.tokens.accessToken);
  const owner = await client.query(makeFunctionReference("users:me"), {});
  assert.ok(owner?.id);
  return { client, id: owner.id };
}

const write = makeFunctionReference("journal:write");
const list = makeFunctionReference("journal:list");
const paginationOpts = { numItems: 10, cursor: null };
function entry(key, kind) {
  return {
    operationId: `put-${key}`,
    entryId: key,
    baseVersion: 0,
    change: {
      type: "put",
      entry: {
        kind,
        title: key,
        body: "A synthetic observation.",
        answers: [],
        occurredAt: 1704106800000,
        timeZone: "America/Los_Angeles",
        ...(kind === "mood" ? { mood: 4 } : {}),
      },
    },
  };
}
const readJournal = (user) =>
  user.client.query(list, { paginationOpts, expectedOwnerId: user.id });

try {
  const source = await launch("source");
  const destination = await launch("destination");
  assert.notEqual(source.url, destination.url);
  const address = "retained@example.invalid";
  const departedAddress = "erased@example.invalid";
  const retained = await signIn(source, address);
  const departed = await signIn(source, departedAddress);
  const first = entry("sample-reflection", "daily");
  const mood = entry("sample-mood", "mood");
  const discarded = entry("discarded-note", "daily");
  for (const [owner, operation] of [
    [retained, first],
    [retained, mood],
    [retained, discarded],
    [departed, entry("temporary", "nightly")],
  ]) {
    const result = await owner.client.mutation(write, {
      ...operation,
      expectedOwnerId: owner.id,
    });
    assert.equal(result.status, "saved");
  }
  const atSnapshot = (await readJournal(retained)).page;
  assert.equal(atSnapshot.length, 3);
  const snapshot = join(temp, "before-deletion.zip");
  run(source.cwd, "export", "--include-file-storage", "--path", snapshot);
  await retained.client.mutation(write, {
    operationId: "erase-note",
    entryId: discarded.entryId,
    baseVersion: 1,
    expectedOwnerId: retained.id,
    change: { type: "delete" },
  });
  const expected = (await readJournal(retained)).page;
  assert.equal(expected.length, 2);
  await departed.client.mutation(makeFunctionReference("account:remove"), {
    confirmation: "DELETE",
    expectedOwnerId: departed.id,
  });
  const ledger = JSON.parse(
    run(
      source.cwd,
      "run",
      "account:erasures",
      JSON.stringify({ paginationOpts }),
    ),
  ).page;
  const entryLedger = JSON.parse(
    run(
      source.cwd,
      "run",
      "account:entryErasures",
      JSON.stringify({ paginationOpts }),
    ),
  ).page;
  assert.equal(entryLedger.length, 1);
  assert.equal(entryLedger[0].entryId, discarded.entryId);
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].ownerId, departed.id);
  run(destination.cwd, "import", snapshot);
  const restored = await signIn(destination, address);
  assert.equal(restored.id, retained.id);
  assert.deepEqual((await readJournal(restored)).page, atSnapshot);
  for (const receipt of entryLedger) {
    run(
      destination.cwd,
      "run",
      "account:replayEntryErasure",
      JSON.stringify(receipt),
    );
    run(
      destination.cwd,
      "run",
      "account:replayEntryErasure",
      JSON.stringify(receipt),
    );
  }
  assert.equal(
    (
      await restored.client.mutation(write, {
        ...first,
        expectedOwnerId: restored.id,
      })
    ).version,
    1,
  );
  assert.deepEqual((await readJournal(restored)).page, expected);
  // A disconnected client may try to replay an old create with a new ID.
  const stale = await restored.client.mutation(write, {
    ...discarded,
    operationId: "replay-old-create",
    expectedOwnerId: restored.id,
  });
  assert.equal(stale.status, "conflict");
  assert.equal(stale.current, null);
  for (const receipt of ledger) {
    run(
      destination.cwd,
      "run",
      "account:replayErasure",
      JSON.stringify(receipt),
    );
    run(
      destination.cwd,
      "run",
      "account:replayErasure",
      JSON.stringify(receipt),
    );
  }
  const fresh = await signIn(destination, departedAddress);
  assert.notEqual(fresh.id, departed.id);
  assert.equal((await readJournal(fresh)).page.length, 0);
  assert.deepEqual((await readJournal(restored)).page, expected);
  const entries = JSON.parse(
    run(destination.cwd, "data", "entries", "--format", "json"),
  );
  const users = JSON.parse(
    run(destination.cwd, "data", "users", "--format", "json"),
  );
  assert.equal(entries.length, 2);
  assert.equal(
    users.some((user) => user._id === departed.id),
    false,
  );
  assert.ok(entries.every((row) => row.ownerId === retained.id));
  process.stdout.write(
    "Restore drill passed: two isolated backends, two owners, four source entries, two surviving entries, preserved owner IDs and write receipt, fresh verified sign-in, one account and one entry erasure each replayed twice.\n",
  );
} finally {
  await stop();
}
