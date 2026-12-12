// Reproducible lab measurements for Millio One's public journeys.
//
//   pnpm build && pnpm start --port 4317   (NEXT_PUBLIC_CONVEX_URL unset)
//   node scripts/perf/journeys.mjs --runs 7 --out /tmp/perf.json
//
// Every sample uses a fresh browser context. "mobile" emulates a Pixel 7 with
// 4x CPU slowdown, 150 ms latency, 1.6 Mbps down and 0.75 Mbps up. These are
// simulated lab conditions on one host, not physical-device or field data.
import { existsSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { chromium, devices } from "@playwright/test";
import { archiveJourney } from "./archive.mjs";

const { values } = parseArgs({
  options: {
    base: { type: "string", default: "http://127.0.0.1:4317" },
    runs: { type: "string", default: "5" },
    profile: { type: "string", default: "desktop,mobile" },
    only: { type: "string", default: "" },
    out: { type: "string" },
    trace: { type: "string" },
  },
});
const base = values.base;
const runs = Number(values.runs);
const only = new Set(values.only.split(",").filter(Boolean));
const want = (name) => only.size === 0 || only.has(name);

const profiles = {
  desktop: {
    context: { viewport: { width: 1440, height: 1000 } },
    cpu: 1,
    network: null,
  },
  mobile: {
    context: { ...devices["Pixel 7"] },
    cpu: 4,
    network: { latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 },
  },
};

// Collects paint, layout-shift, long-task, event-timing and media start data
// in the page. Nothing here reads page text or user identifiers.
function instrument() {
  const m = {
    lcp: null,
    cls: 0,
    longTasks: [],
    events: [],
    sounds: [],
    lastInput: null,
  };
  window.__perf = m;
  let windowScore = 0;
  let windowStart = 0;
  let lastShift = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) m.lcp = entry.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const shift of list.getEntries()) {
      if (shift.hadRecentInput) continue;
      if (shift.startTime - lastShift > 1000 || shift.startTime - windowStart > 5000) {
        windowScore = 0;
        windowStart = shift.startTime;
      }
      windowScore += shift.value;
      lastShift = shift.startTime;
      m.cls = Math.max(m.cls, windowScore);
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const t of list.getEntries())
      m.longTasks.push({ start: t.startTime, duration: t.duration });
  }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (!e.interactionId) continue;
      m.events.push({
        id: e.interactionId,
        name: e.name,
        start: e.startTime,
        duration: e.duration,
        processing: e.processingEnd - e.processingStart,
        delay: e.processingStart - e.startTime,
      });
    }
  }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  for (const type of ["pointerdown", "keydown"])
    addEventListener(type, (event) => { m.lastInput = event.timeStamp; }, true);
  // Input-to-audible: time from the triggering input until a media element
  // reports "playing", or an AudioBufferSourceNode is started.
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const from = m.lastInput;
    if (from !== null && this.tagName === "AUDIO") {
      this.addEventListener(
        "playing",
        () => m.sounds.push({ kind: "media", latency: performance.now() - from }),
        { once: true },
      );
    }
    return play.apply(this, args);
  };
  if (typeof AudioBufferSourceNode !== "undefined") {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const from = m.lastInput;
      const result = start.apply(this, args);
      if (from !== null) {
        const ctx = this.context;
        const output = (ctx.outputLatency || 0) * 1000 + (ctx.baseLatency || 0) * 1000;
        m.sounds.push({ kind: "webaudio", latency: performance.now() - from + output });
      }
      return result;
    };
  }
}

async function open(browser, profile, { serviceWorkers = "block" } = {}) {
  const context = await browser.newContext({
    ...profile.context,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    colorScheme: "light",
    serviceWorkers,
  });
  await context.addInitScript(instrument);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (profile.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
  if (profile.network) {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, ...profile.network });
  }
  return { context, page, cdp };
}

async function loadMetrics(page) {
  return page.evaluate(() => {
    const m = window.__perf;
    const [nav] = performance.getEntriesByType("navigation");
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null;
    const resources = performance.getEntriesByType("resource");
    const same = resources.filter((r) => new URL(r.name).origin === location.origin);
    const js = same.filter((r) => new URL(r.name).pathname.endsWith(".js"));
    const media = same.filter((r) => /\.(mp4|mp3|wav|m4a|webm|ogg|opus)$/.test(new URL(r.name).pathname));
    const blocking = m.longTasks
      .filter((t) => fcp !== null && t.start >= fcp)
      .reduce((sum, t) => sum + Math.max(0, t.duration - 50), 0);
    return {
      ttfb: Math.round(nav.responseStart),
      fcp: fcp === null ? null : Math.round(fcp),
      lcp: m.lcp === null ? null : Math.round(m.lcp),
      cls: Math.round(m.cls * 10000) / 10000,
      tbt: Math.round(blocking),
      longestTask: Math.round(Math.max(0, ...m.longTasks.map((t) => t.duration))),
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
      load: Math.round(nav.loadEventEnd),
      requests: same.length + 1,
      transfer: same.reduce((s, r) => s + r.transferSize, 0) + nav.transferSize,
      jsTransfer: js.reduce((s, r) => s + r.transferSize, 0),
      jsDecoded: js.reduce((s, r) => s + r.decodedBodySize, 0),
      mediaTransfer: media.reduce((s, r) => s + r.transferSize, 0),
      mediaRequests: media.length,
    };
  });
}

// Wait for the first client render that replaced server placeholders.
async function hydratedAt(page, selector) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return Boolean(el?.textContent?.trim());
    },
    selector,
    { timeout: 30_000 },
  );
  return page.evaluate(() => Math.round(performance.now()));
}

async function coldLoad(browser, profile, path, readySelector) {
  const { context, page } = await open(browser, profile);
  try {
    await page.goto(base + path, { waitUntil: "load" });
    const ready = readySelector ? await hydratedAt(page, readySelector) : null;
    // A fixed quiet window captures post-load prefetches, media preload and shifts.
    await page.waitForTimeout(3000);
    return { ...(await loadMetrics(page)), ready };
  } finally {
    await context.close();
  }
}

async function warmLoad(browser, profile, path, readySelector) {
  const { context, page } = await open(browser, profile);
  try {
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    await page.goto(base + path, { waitUntil: "load" });
    const ready = readySelector ? await hydratedAt(page, readySelector) : null;
    await page.waitForTimeout(1500);
    return { ...(await loadMetrics(page)), ready };
  } finally {
    await context.close();
  }
}

// Approximate the paint after an input once the destination has rendered.
async function measureTurn(page, condition) {
  const result = await page.evaluate(
    ({ condition }) =>
      new Promise((resolve) => {
        window.__perf.lastInput = null;
        const check = new Function(`return (${condition})`);
        function cleanup() {
          observer.disconnect();
          clearTimeout(timeout);
          window.removeEventListener("hashchange", finish);
        }
        // Approximates the next paint after the DOM change: one animation frame,
        // then a task, as used by web-vitals style next-paint probes.
        function finish() {
          if (!check()) return;
          cleanup();
          requestAnimationFrame(() =>
            setTimeout(() => {
              const from = window.__perf.lastInput;
              resolve(from === null ? null : Math.round(performance.now() - from));
            }, 0),
          );
        }
        const observer = new MutationObserver(finish);
        observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
        window.addEventListener("hashchange", finish);
        const timeout = setTimeout(() => {
          cleanup();
          resolve(null);
        }, 15000);
      }),
    { condition },
  ).catch(() => null);
  return result;
}

async function interaction(page, act, condition) {
  const done = measureTurn(page, condition);
  await act();
  return done;
}

const headingIs = (text) =>
  `[...document.querySelectorAll('h1')].some(h => h.textContent.trim().startsWith(${JSON.stringify(text)}))`;
const overviewIs = (name) =>
  `document.querySelector('.nav-link-active')?.textContent === ${JSON.stringify(name)}`;

// Same first input and arrow sequence as demo.journey. Wait for each start so
// a later turn can't cancel a cold clip or inherit its "playing" listener.
// No muted breathing primer or timed phase cues in this input latency metric.
async function soundsJourney(browser, profile) {
  const { context, page } = await open(browser, profile);
  try {
    await page.goto(`${base}/demo`);
    await hydratedAt(page, ".home-date");
    await page.waitForTimeout(1500);
    for (let i = 0; i < 18; i++) {
      const side = i % 6 < 3 ? "right" : "left";
      await page.locator(`button.${side}-arrow:visible`).click();
      await page.waitForFunction((n) => window.__perf.sounds.length >= n, i + 1);
      await page.waitForTimeout(250);
    }
    return await page.evaluate(() => {
      const sounds = window.__perf.sounds.map(({ kind, latency }) => ({
        kind, latency: Math.round(latency),
      }));
      if (sounds.length !== 18) throw new Error("Expected one sound per turn");
      return { first: sounds[0].latency, sounds };
    });
  } finally {
    await context.close();
  }
}

// Isolate the first painted server markup from React hydration. Count incorrect
// backgrounds per load (0 or 1), independent of how quickly scripts arrive.
async function themeJourney(browser, profile, theme, expected) {
  const { context, page } = await open(browser, profile);
  try {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.route("**/_next/static/**/*.js*", (route) => route.abort());
    await page.goto(`${base}/demo`);
    await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length);
    return await page.evaluate((color) => {
      const incorrect = ["html", ".millio-theme", "#base"].some(
        (selector) => getComputedStyle(document.querySelector(selector)).backgroundColor !== color,
      );
      return { incorrect: Number(incorrect) };
    }, expected);
  } finally {
    await context.close();
  }
}

async function demoJourney(browser, profile) {
  const { context, page, cdp } = await open(browser, profile);
  try {
    await page.goto(`${base}/demo`, { waitUntil: "load" });
    await hydratedAt(page, ".home-date");
    await page.waitForTimeout(1500);
    const turns = [];
    const sequence = [
      ["right", "mood"],
      ["right", "journey"],
      ["right", "home"],
      ["left", "journey"],
      ["left", "mood"],
      ["left", "home"],
    ];
    for (let lap = 0; lap < 3; lap++) {
      for (const [side, heading] of sequence) {
        const t = await interaction(
          page,
          () => page.locator(`button.${side}-arrow:visible`).click(),
          overviewIs(heading),
        );
        turns.push(t);
        await page.waitForTimeout(250);
      }
    }
    // Journey to an entry and back.
    await page.locator("button.left-arrow:visible").click();
    await page.waitForFunction(overviewIs("journey"));
    await page.waitForTimeout(300);
    const openEntry = await interaction(
      page,
      () => page.locator("a.entry").first().click(),
      `location.hash.startsWith('#entry/') && document.querySelector('.entry-detail-body')`,
    );
    await page.waitForTimeout(300);
    await page.goto(`${base}/demo#mood`);
    await page.waitForFunction(overviewIs("mood"));
    await page.waitForTimeout(300);
    const startMood = await interaction(
      page,
      () => page.locator('a[href="#mood/check-in"]').first().click(),
      headingIs("how are you feeling?"),
    );
    await page.waitForTimeout(300);
    await page.goto(`${base}/demo#breathe`);
    await page.waitForTimeout(800);
    const startBreath = await interaction(
      page,
      () => page.locator("button.right-arrow:visible").click(),
      `!!document.querySelector('.circle-container')`,
    );
    await page.waitForTimeout(1500);
    const data = await page.evaluate(() => {
      const m = window.__perf;
      const byId = new Map();
      for (const e of m.events) byId.set(e.id, Math.max(byId.get(e.id) ?? 0, e.duration));
      return {
        interactions: [...byId.values()],
        sounds: m.sounds.map((s) => ({ kind: s.kind, latency: Math.round(s.latency) })),
      };
    });
    // Extended use: 60 more turns, then compare heap and DOM size.
    await cdp.send("HeapProfiler.enable");
    await cdp.send("HeapProfiler.collectGarbage");
    await page.goto(`${base}/demo`);
    await hydratedAt(page, ".home-date");
    await page.waitForTimeout(500);
    await cdp.send("HeapProfiler.collectGarbage");
    const before = await cdp.send("Runtime.getHeapUsage");
    const domBefore = await cdp.send("Memory.getDOMCounters");
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press(i % 6 < 3 ? "ArrowRight" : "ArrowLeft");
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(500);
    await cdp.send("HeapProfiler.collectGarbage");
    const after = await cdp.send("Runtime.getHeapUsage");
    const domAfter = await cdp.send("Memory.getDOMCounters");
    return {
      turns,
      openEntry,
      startMood,
      startBreath,
      ...data,
      heapGrowthKb: Math.round((after.usedSize - before.usedSize) / 1024),
      heapKb: Math.round(after.usedSize / 1024),
      nodesGrowth: domAfter.nodes - domBefore.nodes,
      listenersGrowth: domAfter.jsEventListeners - domBefore.jsEventListeners,
    };
  } finally {
    await context.close();
  }
}

// Measure the three contextual slides from home and mood.
async function shelfJourney(browser, profile) {
  const { context, page } = await open(browser, profile);
  try {
    await page.goto(`${base}/demo#home`);
    await hydratedAt(page, ".home-date");
    const turns = {};
    for (const [name, selector, back] of [
      ["write", 'a[href="#write"]', "down"],
      ["insights", 'a[href="#insights"]', "down"],
      ["sit", ".sit-button", "up"],
    ]) {
      if (name === "insights") await page.locator('a[href="#mood"]').click();
      turns[name] = await interaction(
        page,
        () => page.locator(selector).click(),
        headingIs(`${name}.`),
      );
      if (turns[name] === null) throw new Error(`Could not measure turn to ${name}`);
      await page.locator(`button[data-page-turn="${back}"]`).click();
      await page.waitForFunction(overviewIs(name === "write" ? "home" : "mood"));
    }
    return turns;
  } finally {
    await context.close();
  }
}

// Morning preparation up to the first answer, then type with real key events.
async function typingJourney(browser, profile) {
  const { context, page } = await open(browser, profile);
  try {
    await page.goto(`${base}/demo#morning/check-in`, { waitUntil: "load" });
    const forward = page.locator('button[data-page-turn="right"]');
    for (const level of [4, 3]) {
      await page.getByRole("button", { name: new RegExp(`${level} of 5`) }).click();
      await forward.click();
    }
    await page.getByRole("button", { name: "nature", exact: true }).click();
    await forward.click();
    const box = page.getByRole("textbox");
    await box.click();
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.__perf.events = []; });
    const text = "The kettle warmed while I watched the light change over the roofs.";
    await page.keyboard.type(text, { delay: 45 });
    await page.waitForTimeout(800);
    return page.evaluate((typed) => {
      const byId = new Map();
      for (const e of window.__perf.events) byId.set(e.id, Math.max(byId.get(e.id) ?? 0, e.duration));
      // Event Timing omits interactions under its 16 ms threshold; count those as 16.
      const keys = [...byId.values()];
      while (keys.length < typed) keys.push(16);
      return { keystrokes: keys, keystrokesOver16: keys.filter((d) => d > 16).length };
    }, text.length);
  } finally {
    await context.close();
  }
}

async function landingToSignIn(browser, profile) {
  const { context, page } = await open(browser, profile);
  try {
    await page.goto(`${base}/`, { waitUntil: "load" });
    const arrow = page.locator("button.right-arrow");
    await arrow.waitFor({ state: "visible", timeout: 10_000 });
    await page.waitForTimeout(1200);
    const t = await interaction(
      page,
      () => arrow.click(),
      `location.pathname === '/sign-in' && !!document.querySelector('main, .account-intro, form')`,
    );
    return { toSignIn: t };
  } finally {
    await context.close();
  }
}

function stats(values) {
  const xs = values.filter((v) => typeof v === "number").sort((a, b) => a - b);
  if (!xs.length) return null;
  const q = (p) => xs[Math.min(xs.length - 1, Math.floor(p * (xs.length - 1) + 0.5))];
  return { n: xs.length, min: xs[0], median: q(0.5), p75: q(0.75), p90: q(0.9), max: xs.at(-1) };
}

function summarize(samples) {
  const keys = Object.keys(samples[0] ?? {});
  return Object.fromEntries(
    keys.map((k) => {
      const flat = samples.flatMap((s) => (Array.isArray(s[k]) ? s[k] : [s[k]]));
      const nums = flat.filter((v) => typeof v === "number");
      if (nums.length) return [k, stats(nums)];
      const objects = flat.filter((s) => s && typeof s === "object");
      if (objects.length && "latency" in objects[0]) {
        const kinds = [...new Set(objects.map((o) => o.kind))];
        return [k, Object.fromEntries(kinds.map((kind) => [kind, stats(objects.filter((o) => o.kind === kind).map((o) => o.latency))]))];
      }
      return [k, objects];
    }),
  );
}

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
// Without an explicit binary, use Playwright's full Chromium ("new headless")
// rather than chromium-headless-shell: on macOS the shell closes the page
// mid-run in the throttled mobile typing journey, and full Chromium matches
// the Chrome for Testing build used for the recorded baseline.
const browser = await chromium.launch({
  executablePath,
  channel: executablePath ? undefined : "chromium",
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const report = { date: new Date().toISOString(), browser: browser.version(), runs, base, results: {} };
try {
  for (const name of values.profile.split(",")) {
    const profile = profiles[name];
    const r = {};
    const repeat = async (label, fn) => {
      if (!want(label)) return;
      const samples = [];
      for (let i = 0; i < runs; i++) samples.push(await fn());
      r[label] = { summary: summarize(samples), samples };
      process.stderr.write(`${name} ${label} done\n`);
    };
    await repeat("landing.cold", () => coldLoad(browser, profile, "/", null));
    await repeat("demo.cold", () => coldLoad(browser, profile, "/demo", ".home-date"));
    await repeat("demo.warm", () => warmLoad(browser, profile, "/demo", ".home-date"));
    await repeat("sounds", () => soundsJourney(browser, profile));
    await repeat("theme.light", () => themeJourney(browser, profile, "light", "rgb(255, 255, 255)"));
    await repeat("theme.dim", () => themeJourney(browser, profile, "dim", "rgb(21, 32, 43)"));
    await repeat("demo.journey", () => demoJourney(browser, profile));
    await repeat("demo.shelf", () => shelfJourney(browser, profile));
    await repeat("demo.typing", () => typingJourney(browser, profile));
    await repeat("landing.signin", () => landingToSignIn(browser, profile));
    let trace = values.trace && `${values.trace}-${name}.zip`;
    await repeat("demo.archive", async () => {
      const result = await archiveJourney(await open(browser, profile), base, trace);
      trace = undefined;
      return result;
    });
    report.results[name] = r;
  }
} finally {
  await browser.close();
}

const text = JSON.stringify(report, null, 2);
if (values.out) writeFileSync(values.out, `${text}\n`);
for (const [name, r] of Object.entries(report.results)) {
  console.log(`\n# ${name}`);
  for (const [label, { summary }] of Object.entries(r)) {
    const fmt = (k, s) => `${k}=${s.median}${s.max !== s.median ? `(p90 ${s.p90}, max ${s.max})` : ""}`;
    const parts = Object.entries(summary).flatMap(([k, s]) =>
      s && typeof s === "object" && "median" in s
        ? [fmt(k, s)]
        : s && typeof s === "object" && !Array.isArray(s)
          ? Object.entries(s).map(([kind, v]) => fmt(`${k}.${kind}`, v))
          : [],
    );
    console.log(`${label}: ${parts.join("  ")}`);
  }
}
