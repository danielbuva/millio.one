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

// A complete 0-end range already contains the whole file. Reuse that stream
// for offline playback, without racing the player with a second download.
function completeRecording(response) {
  if (response.status === 200) return response.clone();
  if (response.status !== 206 || response.redirected) return;
  const match = /^bytes 0-(\d+)\/(\d+)$/i.exec(
    response.headers.get("Content-Range") ?? "",
  );
  if (!match || Number(match[1]) + 1 !== Number(match[2])) return;
  const headers = new Headers(response.headers);
  headers.delete("Content-Range");
  return new Response(response.clone().body, { headers });
}

async function mediaResponse(event, path) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const cached = await cache.match(path);
  const range = request.headers.get("Range");
  if (!cached) {
    const playback = PLAYBACK_MEDIA.includes(path.slice("/original/".length));
    // Reconstructing a no-cors video request can strip its Range header.
    // Forward the player's exact byte range on this allowlisted local path.
    const response = playback
      ? await fetch(path, {
          mode: "same-origin",
          credentials: "omit",
          redirect: "error",
          headers: range ? { Range: range } : undefined,
        })
      : await fetch(request);
    if (
      playback ||
      (request.credentials === "omit" &&
        (AMBIENT_MEDIA.includes(path) ||
          TURN_MEDIA.includes(path.slice("/original/".length))))
    ) {
      const copy = completeRecording(response);
      if (copy) {
        event.waitUntil(storeMedia(cache, path, copy).catch(() => undefined));
      }
    }
    // Keep the same response provenance across a sequence of seeks.
    // Chromium can reject a switch from a network response to a synthetic
    // cached slice mid-stream, even when the range and validators match.
    if (playback && response.status === 206)
      return new Response(response.body, {
        status: 206,
        headers: response.headers,
      });
    return response;
  }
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
  // A player's first range may come from the network and the next from
  // storage. Keep Last-Modified and ETag consistent across the two.
  const headers = new Headers(cached.headers);
  headers.delete("Content-Encoding");
  headers.set("Content-Range", `bytes ${start}-${end}/${body.size}`);
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Accept-Ranges", "bytes");
  return new Response(body.slice(start, end + 1), { status: 206, headers });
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
  const legacy = new Set();
  for (const match of html.matchAll(
    /<(?:link|script)\b[^>]*?\s(?:src|href)="([^"]+)"[^>]*>/gi,
  )) {
    const url = new URL(
      match[1].replaceAll("&amp;", "&"),
      self.location.origin,
    );
    if (!isBuildAsset(url)) continue;
    // The hydrated journal is a module-capable client. Avoid fetching the
    // legacy polyfill the browser deliberately skipped, even via assets.
    if (/\snomodule\b/i.test(match[0])) legacy.add(url.href);
    else paths.add(url.href);
  }
  // Do not publish a newly deployed shell with a previous tab's lazy chunks.
  const loaded = new Set(assets);
  for (const path of paths) {
    if (new URL(path).pathname.endsWith(".js") && !loaded.has(path)) return;
  }
  for (const path of loaded) {
    if (legacy.has(path)) continue;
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
    event.respondWith(mediaResponse(event, url.pathname));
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
