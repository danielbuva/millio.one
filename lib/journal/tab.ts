import { JournalDevice, writerId } from "./device";
import { changeChannel } from "./storage";
import { lockName } from "./editor-lock";

// Only an open browser document retains volatile drafts. The server never
// shares a JournalDevice across requests, and account identities never share one.
const buffers = new Map<string, JournalDevice>();

export function deviceForTab(ownerId: string): JournalDevice {
  if (typeof window === "undefined")
    return new JournalDevice(ownerId, writerId());
  const existing = buffers.get(ownerId);
  if (existing) return existing;
  const device = new JournalDevice(ownerId, writerId());
  let release: (() => void) | undefined;
  let channel: BroadcastChannel | undefined;
  function warn(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = true;
  }

  device.subscribe(() => {
    const { state, durable } = device.getSnapshot();
    if (durable || (!state.drafts.length && !state.queue.length)) {
      if (buffers.get(ownerId) !== device) return;
      buffers.delete(ownerId);
      release?.();
      release = undefined;
      channel?.close();
      channel = undefined;
      window.removeEventListener("beforeunload", warn);
      return;
    }
    if (buffers.get(ownerId) === device) return;
    buffers.set(ownerId, device);
    window.addEventListener("beforeunload", warn);
    // Other tabs should offer the writer a chance to finish before logout.
    // The lock contains only the owner key and is released by the browser
    // automatically if this document closes.
    if (navigator.locks) {
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      navigator.locks
        .request(lockName(ownerId), { mode: "shared" }, () => held)
        .catch(() => {});
    }
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(changeChannel);
      channel.onmessage = (event: MessageEvent<unknown>) => {
        const data = event.data;
        if (
          typeof data === "object" &&
          data !== null &&
          "ownerId" in data &&
          data.ownerId === ownerId &&
          "kind" in data &&
          data.kind === "logout"
        ) {
          device.clearMemory();
        }
      };
    }
  });
  return device;
}
