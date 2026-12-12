// Stable wire-size proxy. Check the exact JS and CSS referenced by the static
// demo, before speculative/offline downloads, independent of network timing.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const root = process.argv[2] ?? ".next";
const html = readFileSync(join(root, "server/pages/demo.html"), "utf8").replace(
  /<script\b[^>]*\snomodule\b[^>]*>/gi,
  "",
);
const paths = new Set(
  Array.from(
    html.matchAll(/(?:src|href)="\/_next\/(static\/[^"?]+\.(?:css|js))[?"]/g),
    (m) => m[1],
  ),
);
for (const [type, max] of [
  ["js", 156000],
  ["css", 9500],
]) {
  let compressed = 0;
  let requests = 0;
  let decoded = 0;
  for (const path of paths) {
    if (!path.endsWith(`.${type}`)) continue;
    const file = readFileSync(join(root, path));
    decoded += file.length;
    compressed += gzipSync(file, { level: 6 }).byteLength;
    requests++;
  }
  console.log(type, { requests, decoded, compressed, max });
  if (!requests || compressed > max) process.exitCode = 1;
}
