import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

function localConfig(
  value: unknown,
): value is { ports: { cloud: number }; adminKey: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "adminKey" in value &&
    typeof value.adminKey === "string" &&
    "ports" in value &&
    typeof value.ports === "object" &&
    value.ports !== null &&
    "cloud" in value.ports &&
    typeof value.ports.cloud === "number" &&
    Number.isInteger(value.ports.cloud) &&
    value.ports.cloud > 0 &&
    value.ports.cloud < 65536
  );
}

/** Read the loopback test inbox. Neither the local key nor the returned link belongs in a test report. */
export async function latestLocalLink(email: string): Promise<string | null> {
  if (!email.endsWith("@example.invalid"))
    throw new Error("Synthetic email required");
  const config: unknown = JSON.parse(
    await readFile(resolve(".convex/local/default/config.json"), "utf8"),
  );
  if (!localConfig(config))
    throw new Error("Initialize a local Convex deployment first");
  const response = await fetch(
    `http://127.0.0.1:${config.ports.cloud}/api/query`,
    {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Convex ${config.adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        path: "localMail:latest",
        args: { recipient: email },
        format: "json",
      }),
    },
  );
  if (!response.ok) throw new Error("Local test mailbox unavailable");
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== "object" ||
    !("status" in data) ||
    data.status !== "success" ||
    !("value" in data)
  ) {
    throw new Error("Local test mailbox lookup failed");
  }
  if (data.value === null) return null;
  if (
    typeof data.value === "string" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(data.value).hostname)
  )
    return data.value;
  throw new Error("Expected a local test URL");
}
