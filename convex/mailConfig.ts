import { env } from "./_generated/server";

function loopback(url: string) {
  const { hostname, protocol } = new URL(url);
  return (
    protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(hostname)
  );
}

export function localTestMailboxEnabled() {
  if (env.MILLIO_TEST_MAILBOX !== "yes") return false;
  if (!loopback(env.CONVEX_CLOUD_URL) || !loopback(env.SITE_URL)) {
    throw new Error(
      "Synthetic email capture requires a loopback backend and frontend",
    );
  }
  return true;
}
