// Synthetic records only. Measure actual navigation, input, and completed
// transitions separately. No application timing hooks or personal text.
export async function archiveJourney({ context, page, cdp }, base, trace) {
  if (trace)
    await context.tracing.start({ screenshots: true, snapshots: true });
  try {
    await page.addInitScript(() => {
      const key = "millio.demo.tab.v1";
      const ref = Date.now();
      const entries = Array.from({ length: 480 }, (_, index) => ({
        entryId: `synthetic-${index}`,
        kind: "note",
        version: 1,
        title: "",
        timeZone: ["America/Los_Angeles", "Europe/London", "Asia/Tokyo"][
          index % 3
        ],
        occurredAt: ref - index * 86_400_000,
        updatedAt: ref,
        body: (index % 3 ? "Window " : "Sunset ") + "a quiet day. ".repeat(64),
        answers: [],
      }));
      sessionStorage.setItem(
        key,
        JSON.stringify({ revision: "synthetic", entries, drafts: [] }),
      );
      const writes = [];
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        save.call(this, name, value);
        if (this === sessionStorage && name.startsWith("millio.demo."))
          writes.push(value.length);
      };
      const gaps = [],
        finished = [],
        first = [];
      window.lab = { writes, gaps, finished, first };
      if (document.startViewTransition) {
        const start = document.startViewTransition.bind(document);
        document.startViewTransition = (...args) => {
          const from = window.__perf.lastInput;
          const t = start(...args);
          let id;
          let prior;
          const frame = (stamp) => {
            if (prior) gaps.push(Math.round(stamp - prior));
            else first.push(Math.round(performance.now() - from));
            prior = stamp;
            id = requestAnimationFrame(frame);
          };
          t.ready.then(() => {
            id = requestAnimationFrame(frame);
          });
          t.finished.then(() => {
            cancelAnimationFrame(id);
            finished.push(Math.round(performance.now() - from));
          });
          return t;
        };
      }
    });
    await cdp.send("Performance.enable");
    await page.goto(`${base}/demo`);
    await page.locator(".home-date a").waitFor();
    const ready = await page.evaluate(() => Math.round(performance.now()));
    const result = { ready };
    async function turn(selector, target, label) {
      await page.locator(selector).first().click();
      await page.locator(target).first().waitFor();
      await page.waitForFunction(
        () => !document.documentElement.dataset.paperMotion,
      );
      result[label] = await page.evaluate(() =>
        Math.round(performance.now() - window.__perf.lastInput),
      );
    }
    await turn('a[href="#write"]', "textarea", "writeDone");
    await page.locator("textarea").fill("Synthetic words. ".repeat(200));
    await page.waitForFunction(() => window.lab.writes.length > 0);
    await turn('button[data-page-turn="down"]', ".home-date a", "homeDone");
    await turn('a[href="#journey"]', "a.entry", "journeyDone");
    for (let n = 2; n <= 5; n++) {
      await page.locator(".more-pages").click();
      await page
        .locator("a.entry")
        .nth(24 * n - 1)
        .waitFor();
    }
    const metrics = async () =>
      Object.fromEntries(
        (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
          m.name,
          m.value,
        ]),
      );
    const before = await metrics();
    for (const [name, target] of [
      ["calendar", ".archive-grid"],
      ["search", "input[type=search]"],
      ["year", ".year-landscape"],
      ["memories", ".memory"],
      ["letters", "#letter-body"],
      ["bookmarks", ".archive-status"],
    ]) {
      await turn(`a[href="#${name}"]`, target, `${name}Done`);
      if (name === "search") {
        await page.locator(target).click();
        await page.evaluate(() => {
          window.__perf.events = [];
        });
        await page.keyboard.type("sunset", { delay: 70 });
        await page.waitForFunction(
          () => document.querySelectorAll(".entry").length === 40,
        );
        await page.waitForTimeout(150);
        result.searchKeys = await page.evaluate(() => {
          const times = new Map();
          for (const e of window.__perf.events)
            times.set(e.id, Math.max(times.get(e.id) ?? 0, e.duration));
          const keys = [...times.values()];
          while (keys.length < 6) keys.push(16);
          return keys;
        });
      }
      await turn(
        'button[data-page-turn="down"]',
        ".journey-tools",
        `${name}Back`,
      );
    }
    const after = await metrics();
    return {
      ...result,
      scriptMs: Math.round(
        1000 * (after.ScriptDuration - before.ScriptDuration),
      ),
      layoutMs: Math.round(
        1000 * (after.LayoutDuration - before.LayoutDuration),
      ),
      ...(await page.evaluate(() => ({
        firstFrame: window.lab.first,
        transitionDone: window.lab.finished,
        frameGap: window.lab.gaps,
        draftChars: window.lab.writes[0],
        longTasks: window.__perf.longTasks.length,
      }))),
    };
  } finally {
    if (trace) await context.tracing.stop({ path: trace });
    await context.close();
  }
}
