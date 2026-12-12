import { expect, test } from "@playwright/test";
import { choice } from "./ritual";

declare global {
  interface Window {
    ambientLoops: AudioBufferSourceNode[];
  }
}

test("writing and sitting play only selected recordings and release their audio devices", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.ambientLoops = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (this.loop && this.buffer?.duration) window.ambientLoops.push(this);
    };
  });
  const states = () =>
    page.evaluate(() => window.ambientLoops.map((node) => node.context.state));
  const sound = page.getByRole("combobox", { name: "ambient sound" });
  await page.goto("/demo#home");
  await page.getByRole("link", { name: /write freely/ }).click();
  await expect(sound).toHaveValue("off");
  expect(await states()).toEqual([]);
  await sound.selectOption("rain");
  await expect.poll(states).toEqual(["running"]);
  await choice(page, "return home").click();
  await expect.poll(states).toEqual(["closed"]);
  await page.getByRole("link", { name: "mood", exact: true }).click();
  await choice(page, "sit.").click();
  await expect(sound).toHaveValue("off");
  await sound.selectOption("forest");
  await expect.poll(states).toEqual(["closed", "running"]);
  await page.getByRole("button", { name: /begin sitting/ }).click();
  await page.getByRole("button", { name: /^pause,/ }).click();
  await expect.poll(states).toEqual(["closed", "suspended"]);
  await page.getByRole("button", { name: /^resume,/ }).click();
  await expect.poll(states).toEqual(["closed", "running"]);
  await sound.selectOption("off");
  await expect.poll(states).toEqual(["closed", "closed"]);
});

test("writing gently fades navigation until Escape or a pointer movement", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/demo#write");
  const writing = page.getByRole("textbox", { name: "write freely" });
  const footer = page.locator(".book-footer");
  await writing.fill("A quiet evening.");
  await expect(footer).toHaveCSS("opacity", "0.16");
  await writing.press("Escape");
  await expect(footer).toHaveCSS("opacity", "1");
  await writing.fill("A quiet evening in December.");
  await expect(footer).toHaveCSS("opacity", "0.16");
  await page.mouse.move(25, 35);
  await expect(footer).toHaveCSS("opacity", "1");
  await expect(writing).toBeFocused();
  await expect(writing).toHaveValue("A quiet evening in December.");
});
