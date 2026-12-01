// Start an isolated, persistent local Convex backend with synthetic email delivery.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
const localEnv = () => existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")) : {};

function assertLocal(environment) {
  if (environment.CONVEX_DEPLOY_KEY || environment.CONVEX_SELF_HOSTED_URL || environment.CONVEX_SELF_HOSTED_ADMIN_KEY ||
      (environment.CONVEX_DEPLOYMENT && !environment.CONVEX_DEPLOYMENT.startsWith("anonymous:"))) {
    throw new Error("This rehearsal requires an anonymous local deployment. Run it in a separate checkout.");
  }
  if (environment.NEXT_PUBLIC_CONVEX_URL) {
    const url = new URL(environment.NEXT_PUBLIC_CONVEX_URL);
    if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
      throw new Error("The configured frontend points to a remote backend. Use a separate checkout.");
    }
  }
}

function convex(args) {
  const result = spawnSync("pnpm", ["exec", "convex", ...args], {
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const environment of [process.env, localEnv(), existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {}]) {
  assertLocal(environment);
}
convex(["init"]);
const selected = localEnv();
assertLocal(selected);
if (!selected.CONVEX_DEPLOYMENT?.startsWith("anonymous:") || !selected.NEXT_PUBLIC_CONVEX_URL) {
  throw new Error("Convex did not select an anonymous local instance. No settings were written.");
}
convex(["env", "set", "--from-file", "scripts/rehearsal.env"]);
convex(["dev", "--tail-logs", "disable"]);
