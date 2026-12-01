/* Only public shell HTML and immutable build files may enter this cache.
   The private journal persists in owner-scoped IndexedDB after opt-in. */
const CACHE = "millio-public-shell-v1";
const FALLBACK = "/pwa/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.add(
        new Request(FALLBACK, { credentials: "omit", cache: "reload" }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("millio-public-shell-") && name !== CACHE)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

function isBuildAsset(url) {
  return (
    url.origin === self.location.origin &&
    url.pathname.startsWith("/_next/static/") &&
    /\.(?:js|css|woff2?)$/.test(url.pathname) &&
    [...url.searchParams.keys()].every((key) => key === "dpl")
  );
}

async function storeDemo() {
  const cache = await caches.open(CACHE);
  const shell = await fetch("/demo", {
    credentials: "omit",
    redirect: "error",
    cache: "reload",
  });
  if (
    !shell.ok ||
    !shell.headers.get("content-type")?.includes("text/html") ||
    /private|no-store/i.test(shell.headers.get("cache-control") ?? "")
  )
    return;
  const html = await shell.clone().text();
  const paths = new Set();
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = new URL(
      match[1].replaceAll("&amp;", "&"),
      self.location.origin,
    );
    if (isBuildAsset(url)) paths.add(url.href);
  }
  // Install all startup files before replacing the working offline shell.
  await Promise.all(
    [...paths].map(async (path) => {
      if (!(await cache.match(path)))
        await cache.add(new Request(path, { credentials: "omit" }));
    }),
  );
  await cache.put("/demo", shell);
  const previousAssets = (await cache.keys()).filter((request) =>
    isBuildAsset(new URL(request.url)),
  );
  if (previousAssets.length > 160) {
    for (const request of previousAssets) {
      if (!paths.has(request.url)) await cache.delete(request);
    }
  }
}

self.addEventListener("message", (event) => {
  if (
    event.data === "prepare-demo" &&
    event.source &&
    new URL(event.source.url).origin === self.location.origin
  ) {
    event.waitUntil(storeDemo().catch(() => undefined));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE);
        const demo =
          url.pathname === "/demo" ? await cache.match("/demo") : undefined;
        return demo ?? (await cache.match(FALLBACK)) ?? Response.error();
      }),
    );
    return;
  }
  if (isBuildAsset(url)) {
    // Only consume prewarmed public demo assets. Auth endpoints, RSC streams,
    // and personalized responses never enter Cache Storage.
    event.respondWith(
      caches
        .open(CACHE)
        .then(async (cache) => (await cache.match(request)) ?? fetch(request)),
    );
  }
});
