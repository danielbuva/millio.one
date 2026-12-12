import { expect, it, vi } from "vitest";
import { prepareDemo } from "@/components/auth/prepare-demo";

it("prepares a replacement demo worker while the journal is still open", async () => {
  const original = { postMessage: vi.fn() };
  const replacement = { postMessage: vi.fn() };
  const workers = Object.assign(new EventTarget(), {
    ready: Promise.resolve({ active: original }),
    controller: original,
  });
  const controller = new AbortController();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal("navigator", { serviceWorker: workers });
  vi.stubGlobal("location", { pathname: "/demo" });
  vi.stubGlobal("document", { querySelectorAll: () => [] });
  try {
    await prepareDemo(async () => {}, controller.signal);
    expect(original.postMessage).toHaveBeenCalledOnce();
    workers.controller = replacement;
    workers.dispatchEvent(new Event("controllerchange"));
    expect(replacement.postMessage).toHaveBeenCalledWith({
      type: "prepare-demo",
      assets: [],
    });
    controller.abort();
    workers.controller = original;
    workers.dispatchEvent(new Event("controllerchange"));
    expect(original.postMessage).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
