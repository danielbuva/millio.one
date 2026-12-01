export function BrandMark() {
  return (
    <svg aria-hidden="true" width="36" height="31" viewBox="0 0 40 34" fill="none">
      <g stroke="currentColor" strokeLinecap="round" strokeWidth="1.7">
        <path d="M2 21c4.3-6.6 10-10 18-10s13.7 3.4 18 10c-4.4 6.4-10 9.6-18 9.6S6.4 27.4 2 21Z" />
        <path d="M20 2v5M9 5.3l2.1 4.2M31 5.3l-2.1 4.2M2 11.1l3.1 2.2M38 11.1l-3.1 2.2" />
        <circle cx="20" cy="20.8" r="6" />
      </g>
      <circle cx="20" cy="20.8" r="2.6" fill="currentColor" />
    </svg>
  );
}

export function Wordmark() {
  return <span className="wordmark"><BrandMark /><span>millio one.</span></span>;
}
