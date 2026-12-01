import { type Browser, devices } from "@playwright/test";

type Shift = PerformanceEntry & { value: number; hadRecentInput: boolean };

declare global {
  interface Window {
    capturePageMetrics: () => { lcp: number | null; cls: number };
  }
}

// The browser exposes these timing entries without collecting page text or user identifiers.
export const mobileNetwork = {
  latency: 150,
  downloadThroughput: 200_000,
  uploadThroughput: 93_750,
};

export async function measureVisit(
  browser: Browser,
  url: string,
  mobileThrottle = false,
) {
  const context = await browser.newContext({
    ...(mobileThrottle
      ? { ...devices["Pixel 7"], serviceWorkers: "block" as const }
      : { viewport: { width: 1440, height: 1000 } }),
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    colorScheme: "light",
  });
  try {
    const page = await context.newPage();
    if (mobileThrottle) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditionsByRule", {
        matchedNetworkConditions: [{ urlPattern: "", ...mobileNetwork }],
      });
    }
    await page.addInitScript(() => {
      let lcp: number | null = null;
      let cls = 0;
      let windowScore = 0;
      let windowStart = 0;
      let lastShift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const shift of list.getEntries() as Shift[]) {
          if (shift.hadRecentInput) continue;
          if (
            shift.startTime - lastShift > 1000 ||
            shift.startTime - windowStart > 5000
          ) {
            windowScore = 0;
            windowStart = shift.startTime;
          }
          windowScore += shift.value;
          lastShift = shift.startTime;
          cls = Math.max(cls, windowScore);
        }
      }).observe({ type: "layout-shift", buffered: true });
      window.capturePageMetrics = () => ({
        lcp: lcp === null ? null : Math.round(lcp),
        cls: Math.round(cls * 10000) / 10000,
      });
    });
    await page.goto(url, { waitUntil: "load" });
    // Fixed observation window makes the quiet-period layout metrics reproducible.
    await page.waitForTimeout(2000);
    return await page.evaluate(() => {
      const [nav] = performance.getEntriesByType(
        "navigation",
      ) as PerformanceNavigationTiming[];
      const resources = performance.getEntriesByType(
        "resource",
      ) as PerformanceResourceTiming[];
      return {
        fcp:
          performance.getEntriesByName("first-contentful-paint")[0]
            ?.startTime ?? null,
        ...window.capturePageMetrics(),
        load: Math.round(nav.loadEventEnd),
        // Decoded bytes compare delivered JavaScript independently of localhost compression.
        jsBytes: resources
          .filter(
            (r) =>
              new URL(r.name).origin === location.origin &&
              new URL(r.name).pathname.endsWith(".js"),
          )
          .reduce((sum, r) => sum + r.decodedBodySize, 0),
      };
    });
  } finally {
    await context.close();
  }
}
