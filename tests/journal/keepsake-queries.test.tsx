import { getFunctionName } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { KeepsakePage } from "@/hooks/journal/context";
import { useKeepsakes } from "@/hooks/journal/keepsakes";

const active = new Map<string, unknown>();
const responses = new Map<string, unknown>();
function read(query: Parameters<typeof getFunctionName>[0], args: unknown) {
  if (args === "skip") return;
  const name = getFunctionName(query);
  active.set(name, args);
  return responses.get(name);
}
vi.mock("convex/react", () => ({
  useConvex: () => ({}),
  useQuery: (...args: Parameters<typeof read>) => read(...args),
  usePaginatedQuery: (...args: Parameters<typeof read>) => ({
    results: read(...args) ?? [],
    status: args[1] === "skip" ? "LoadingFirstPage" : "Exhausted",
    isLoading: args[1] === "skip",
  }),
}));

// Use the real hook with a recording transport. Count enabled subscriptions,
// including the first page of each paginated query, independently of timing.
let result: ReturnType<typeof useKeepsakes>;
function Probe({
  page,
  entryId,
}: {
  page: KeepsakePage;
  entryId: string | null;
}) {
  result = useKeepsakes("owner", true, { current: true }, page, entryId);
  return null;
}
function render(page: KeepsakePage, entryId: string | null = null) {
  active.clear();
  renderToStaticMarkup(<Probe page={page} entryId={entryId} />);
  return result;
}

it("starts no letter or bookmark subscriptions on ordinary pages", () => {
  render(null);
  expect([...active.keys()]).toEqual([]);
});

it("opens only the requested collection and reuses saved IDs in the archive reader", () => {
  render("letters");
  expect([...active.keys()]).toEqual(["journal:letters"]);
  render("bookmarks");
  expect([...active.keys()]).toEqual(["journal:bookmarks"]);
  render("bookmarks", "a");
  expect([...active.keys()]).toEqual(["journal:bookmarks"]);
});

it("checks exactly one entry and treats an unanswered query as pending", () => {
  responses.clear();
  expect(render("entry", "a").keepsakesLoading).toBe(true);
  expect([...active]).toEqual([
    ["journal:bookmark", { expectedOwnerId: "owner", entryId: "a" }],
  ]);
  responses.set("journal:bookmark", true);
  expect(render("entry", "a").bookmarks).toEqual(["a"]);
  responses.set("journal:bookmark", false);
  const next = render("entry", "b");
  expect(next.bookmarks).toEqual([]);
  expect(next.keepsakesLoading).toBe(false);
});
