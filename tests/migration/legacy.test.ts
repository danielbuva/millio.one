import { execFileSync } from "node:child_process";
import { it } from "vitest";

it("preserves source records and reconciles the migration against a target snapshot", () => {
  execFileSync(
    "python3",
    ["-B", "-m", "unittest", "discover", "-s", "tests/migration"],
    {
      stdio: "pipe",
    },
  );
});
