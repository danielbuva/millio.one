import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

// The CLI accepts positional JSON. Read private inputs from a pipe so names and
// identity bindings never appear in the operating system's process arguments.
const [envFile, functionName] = process.argv.slice(2);
if (!["legacy:checkOwner", "legacy:applyProfile"].includes(functionName)) {
  throw new Error("Unsupported migration command");
}
const require = createRequire(import.meta.url);
const manifest = require.resolve("convex/package.json");
const binary = path.resolve(path.dirname(manifest), require(manifest).bin.convex);
process.argv = [process.execPath, binary, "run", "--env-file", envFile, functionName, readFileSync(0, "utf8")];
process.env.CI = "1";
delete process.env.VERCEL;
await import(pathToFileURL(binary).href);
