/* The service worker caches the public demo and explicitly named static assets.
   Private journals use their existing owner-scoped opt-in IndexedDB storage. */
const CACHE = "millio-public-shell-v3";
const FALLBACK = "/pwa/offline.html";
const STARTUP_MEDIA = ["Mood.png", "Breathe.png", "Clouds.jpg", "Sparkles.jpg"];
// Only the page knows when mute and Save-Data allow warming these clips.
const TURN_MEDIA = [
  "PageTurn1.mp3",
  "PageTurn2.mp3",
  "PageTurn3.mp3",
  "PageTurn4.mp3",
];
const PLAYBACK_MEDIA = [
  "Clouds.mp4",
  "Sparkles.mp4",
  "bell.mp3",
  "bowl.mp3",
  "chime.mp3",
  "wind.mp3",
  "gong.mp3",
];
const AMBIENT_MEDIA = ["rain", "ocean", "forest", "fireplace"].map(
  (name) => `/ambient/${name}.mp3`,
);
const PUBLIC_MEDIA = new Set([
  ...AMBIENT_MEDIA,
  ...[...STARTUP_MEDIA, ...TURN_MEDIA, ...PLAYBACK_MEDIA].map(
    (name) => `/original/${name}`,
  ),
]);

async function storeMedia(cache, path, response) {
  if (
    response.status === 200 &&
    !response.redirected &&
    /^(image|audio|video)\//.test(response.headers.get("content-type") ?? "") &&
    !/private|no-store/i.test(response.headers.get("cache-control") ?? "")
  ) {
    await cache.put(path, response);
  }
}

async function warmMedia(cache, path) {
  if (await cache.match(path)) return;
  const response = await fetch(path, {
    credentials: "omit",
    redirect: "error",
    cache: "force-cache",
  });
  await storeMedia(cache, path, response);
}

async function mediaResponse(request, path) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(path);
  if (!cached) {
    const response = await fetch(request);
    if (
      (AMBIENT_MEDIA.includes(path) ||
        TURN_MEDIA.includes(path.slice("/original/".length))) &&
      request.credentials === "omit"
    ) {
      await storeMedia(cache, path, response.clone()).catch(() => undefined);
    }
    return response;
  }
  const range = request.headers.get("Range");
  if (!range) return cached;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return fetch(request);
  const body = await cached.blob();
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, body.size - Number(match[2]));
  const end =
    match[1] && match[2]
      ? Math.min(Number(match[2]), body.size - 1)
      : body.size - 1;
  if (start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${body.size}` },
    });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type":
        cached.headers.get("content-type") ?? "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${body.size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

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

async function storeDemo(assets) {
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
  // Do not publish a newly deployed shell with a previous tab's lazy chunks.
  const loaded = new Set(assets);
  for (const path of paths) {
    if (new URL(path).pathname.endsWith(".js") && !loaded.has(path)) return;
  }
  for (const path of loaded) {
    const url = new URL(path);
    if (isBuildAsset(url) && url.pathname.startsWith("/_next/static/chunks/"))
      paths.add(url.href);
  }
  // Install all startup files before replacing the working offline shell.
  await Promise.all(
    [...paths].map(async (path) => {
      if (!(await cache.match(path)))
        await cache.add(new Request(path, { credentials: "omit" }));
    }),
  );
  await Promise.allSettled(
    STARTUP_MEDIA.map((name) => warmMedia(cache, `/original/${name}`)),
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
    event.data?.type === "prepare-demo" &&
    Array.isArray(event.data.assets) &&
    event.source &&
    new URL(event.source.url).origin === self.location.origin &&
    new URL(event.source.url).pathname === "/demo"
  ) {
    event.waitUntil(storeDemo(event.data.assets).catch(() => undefined));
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
  if (!url.search && PUBLIC_MEDIA.has(url.pathname)) {
    event.respondWith(mediaResponse(request, url.pathname));
    if (PLAYBACK_MEDIA.some((name) => url.pathname === `/original/${name}`)) {
      event.waitUntil(
        caches
          .open(CACHE)
          .then((cache) => warmMedia(cache, url.pathname))
          .catch(() => undefined),
      );
    }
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
