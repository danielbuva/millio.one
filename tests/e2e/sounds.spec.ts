import { expect, test } from "@playwright/test";
import { choice, turn } from "./ritual";

const audioPath = /\/original\/[^/]+\.(mp3|wav)$/;

test("unmuting plays one recording per horizontal turn and keeps vertical slides silent", async ({
  page,
  context,
  browserName,
}) => {
  const audio = new Set<string>();
  context.on("request", (request) => {
    if (audioPath.test(request.url()))
      audio.add(new URL(request.url()).pathname);
  });
  await page.addInitScript(() => {
    localStorage.setItem("millio-muted", "true");
    window.recordedPageTurns = [];
    const files = new WeakMap<ArrayBuffer | AudioBuffer, string>();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      files.set(bytes, this.url.split("/").pop() ?? "");
      return bytes;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    let decoded = 0;
    BaseAudioContext.prototype.decodeAudioData = async function (
      bytes,
      ...args
    ) {
      const buffer = await decode.call(this, bytes, ...args);
      const file = files.get(bytes);
      if (file?.startsWith("PageTurn")) {
        files.set(buffer, file);
        document.documentElement.dataset.decoded = String(++decoded);
      }
      return buffer;
    };
    const gains = new WeakMap<AudioNode, GainNode>();
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = new Proxy(connect, {
      apply(target, node, args) {
        if (args[0] instanceof GainNode) gains.set(node, args[0]);
        return Reflect.apply(target, node, args);
      },
    });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      window.recordedPageTurns.push({
        file: (this.buffer && files.get(this.buffer)) || "unknown",
        volume: Number(gains.get(this)?.gain.value.toFixed(3)),
      });
    };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.tagName === "AUDIO") {
        window.recordedPageTurns.push({ file: this.src, volume: this.volume });
      }
      return play.call(this);
    };
  });
  await page.goto("/demo#you");
  await expect(choice(page, "unmute")).toBeVisible();
  if (browserName === "chromium") {
    await expect
      .poll(() =>
        page.evaluate(async () => Boolean(await caches.match("/demo"))),
      )
      .toBe(true);
  }
  expect([...audio]).toEqual([]);
  await choice(page, "unmute").click();
  await expect(page.locator("html")).toHaveAttribute("data-decoded", "4");
  const files = [1, 2, 3, 4].map((n) => `PageTurn${n}.mp3`);
  expect([...audio].sort()).toEqual(files.map((file) => `/original/${file}`));
  for (const [i, screen] of ["home", "mood", "journey", "home"].entries()) {
    await page.evaluate((index) => {
      Math.random = () => (index + 0.5) / 4;
    }, i);
    await turn(page).click();
    await expect(page).toHaveURL(new RegExp(`#${screen}$`));
    await expect
      .poll(() => page.evaluate(() => window.recordedPageTurns.length))
      .toBe(i + 1);
  }
  // Vertical transitions stay silent even when page-turn audio is enabled.
  await page.getByRole("link", { name: /write freely/ }).click();
  await page.getByRole("button", { name: "return home" }).click();
  await page.getByRole("link", { name: "mood", exact: true }).click();
  await page.getByRole("link", { name: /open insights/ }).click();
  await page.getByRole("button", { name: "return to mood" }).click();
  await page.getByRole("button", { name: "sit.", exact: true }).click();
  await page.getByRole("button", { name: "return to mood" }).click();
  await page.getByRole("link", { name: "home", exact: true }).click();
  expect(await page.evaluate(() => window.recordedPageTurns)).toEqual(
    files.map((file) => ({ file, volume: 0.3 })),
  );
  await page.getByRole("link", { name: "you", exact: true }).click();
  await choice(page, "mute").click();
  await turn(page).click();
  await expect(page).toHaveURL(/#home$/);
  expect(await page.evaluate(() => window.recordedPageTurns)).toHaveLength(4);
});

test("Save-Data skips speculative turns and chimes, but explicit playback still works", async ({
  page,
  context,
  browserName,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    });
  });
  const audio: string[] = [];
  context.on("request", (request) => {
    if (audioPath.test(request.url())) audio.push(request.url());
  });
  await page.goto("/demo#breathe");
  await expect(choice(page, "bell")).toHaveAttribute("aria-pressed", "true");
  if (browserName === "chromium") {
    await expect
      .poll(() =>
        page.evaluate(async () => Boolean(await caches.match("/demo"))),
      )
      .toBe(true);
  }
  await choice(page, "5").click();
  expect(audio).toEqual([]);
  await choice(page, "wind").click();
  await expect
    .poll(() => audio.some((url) => url.endsWith("/wind.mp3")))
    .toBe(true);
});

test("only the selected bell warms on entering breathing", async ({ page }) => {
  const chimes = new Set<string>();
  page.on("request", (request) => {
    if (audioPath.test(request.url()) && !request.url().includes("PageTurn"))
      chimes.add(new URL(request.url()).pathname);
  });
  await page.goto("/demo");
  await expect(page.locator(".home-date")).not.toBeEmpty();
  expect([...chimes]).toEqual([]);
  await page.goto("/demo#breathe");
  await expect(choice(page, "bell")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => [...chimes]).toEqual(["/original/bell.mp3"]);
});
