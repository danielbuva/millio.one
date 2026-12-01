import type { JournalEntry } from "@/convex/model";

export type DraftStatus = "clean" | "writing" | "draft" | "error";
const delay = 180;

// The first edit starts a write immediately. Subsequent keystrokes share a
// trailing write; explicit saves and lifecycle events can flush it early.
export class DraftWriter {
  status: DraftStatus = "clean";
  private waiting: JournalEntry | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private serial = Promise.resolve(true);
  private revision = 0;

  constructor(
    private write: (entry: JournalEntry) => Promise<void>,
    private notify: (status: DraftStatus) => void,
  ) {}

  private report(status: DraftStatus) {
    this.status = status;
    this.notify(status);
  }

  change(entry: JournalEntry) {
    const first = this.revision === 0;
    this.revision++;
    this.waiting = entry;
    this.report("writing");
    clearTimeout(this.timer);
    if (first) this.flush();
    else this.timer = setTimeout(() => this.flush(), delay);
  }

  flush(): Promise<boolean> {
    clearTimeout(this.timer);
    const next = this.waiting;
    if (!next) return this.serial;
    this.waiting = null;
    const version = this.revision;
    this.serial = this.serial.then(async () => {
      try {
        await this.write(next);
        if (version === this.revision) this.report("draft");
        return true;
      } catch {
        if (version === this.revision) {
          this.waiting = next;
          this.report("error");
        }
        return false;
      }
    });
    return this.serial;
  }

  complete() {
    clearTimeout(this.timer);
    this.waiting = null;
    this.revision++;
    this.report("clean");
  }

  get needsFlush() {
    return this.status === "writing" || this.status === "error";
  }
}
