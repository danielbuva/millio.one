const paths = {
  daily: <><path d="M3 23h26M6 19h20M9 19a7 7 0 1 1 14 0M16 3v4M5.4 8.5l2.8 2.8M26.6 8.5l-2.8 2.8M2 15.5l3 .8M30 15.5l-3 .8" /></>,
  nightly: <><path d="M25.5 21A11 11 0 0 1 12 6a11 11 0 1 0 13.5 15Z" /><path d="M23 4v6M20 7h6M28 13v3M26.5 14.5h3" /></>,
  mood: <><circle cx="16" cy="16" r="11" /><path d="M10.5 18.7a6.1 6.1 0 0 0 11 0" /><path d="M12 12.5v1M20 12.5v1" strokeWidth="2.6" /></>,
  breathing: <><path d="M2.5 12h17a4.7 4.7 0 1 0-4.7-4.7M5 16h20a3.6 3.6 0 1 0-3.2-5.3M3 20h13a4.3 4.3 0 1 1-4.4 4.3" /></>,
};

export function PracticeMark({ kind }: { kind: keyof typeof paths }) {
  return <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</svg>;
}
