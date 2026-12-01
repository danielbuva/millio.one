import type { EntryKind } from "@/convex/model";

type SymbolName =
  | EntryKind
  | "today"
  | "history"
  | "patterns"
  | "settings"
  | "arrow"
  | "back"
  | "search"
  | "edit"
  | "leaf"
  | "download";
const paths: Record<SymbolName, React.ReactNode> = {
  today: (
    <>
      <path d="M3 5.5c3.5-.9 6.4-.3 9 1.1 2.6-1.4 5.5-2 9-1.1v14c-3.4-.8-6.3-.4-9 .8-2.7-1.2-5.6-1.6-9-.8zM12 6.6v13.7" />
    </>
  ),
  history: (
    <>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </>
  ),
  patterns: (
    <>
      <path d="M3 17.5 8.5 12l3.5 2 7-8M15 6h4v4" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h7m4 0h5M4 17h3m4 0h9" />
      <circle cx="13" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  daily: (
    <>
      <path d="M3 16h18M5 20h14M7 15a5 5 0 0 1 10 0M12 3v3M3.8 8l2.4 1.5M20.2 8l-2.4 1.5" />
    </>
  ),
  nightly: (
    <path d="M19.7 15.1A8.3 8.3 0 0 1 8.8 4.2 8.3 8.3 0 1 0 19.7 15.1Z" />
  ),
  mood: (
    <>
      <circle cx="12" cy="12" r="8.3" />
      <path d="M7.5 12.8c1.9 4.3 6.9 4.3 9 0" />
    </>
  ),
  breathing: (
    <>
      <path d="M2 9h12c4.6 0 4.3-6.4.4-6.1-1.3 0-2.1.8-2.3 1.7M4 13h14.3c4.3 0 4.1 5.7.8 5.7-1.2 0-2-.5-2.4-1.4M2 17h6c2.7 0 3.1 4 .7 4" />
    </>
  ),
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  back: <path d="M20 12H5m6-6-6 6 6 6" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="m15.4 15.4 4.8 4.8" />
    </>
  ),
  edit: (
    <>
      <path d="m4 19 4.3-1 11.3-11.4-3.2-3.2L5 14.8zM13.8 6l3.3 3.3" />
    </>
  ),
  leaf: (
    <>
      <path d="M4 20c1-8 5-15 15-16 1 9-4 14-12 13M4 20l10-11" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
    </>
  ),
};
export function Glyph({
  name,
  size = 20,
}: {
  name: SymbolName;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
const mouths = [
  "M9 22q6-12 14 0",
  "M9 20q6-6 14 0",
  "M10 18h12",
  "M9 17q6 7 14 0",
  "M8 16q7 14 16 0",
];
export function MoodFace({
  score,
  size = 34,
}: {
  score: number;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
    >
      <circle cx="16" cy="16" r="13.75" />
      <path d={mouths[score - 1]} />
    </svg>
  );
}
