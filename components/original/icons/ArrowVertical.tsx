// The original page arrow, turned to point up or down. The stem is shorter so
// it sits above the header or below the bottom navigation without crowding it.
export default function ArrowVertical({ up }: { up?: boolean }) {
  return (
    <svg
      width="24"
      height="52"
      viewBox="0 0 24 52"
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={up ? undefined : { transform: "rotate(180deg)" }}
    >
      <path
        d="M10.9393 0.93934C11.5251 0.353553 12.4749 0.353553 13.0607 0.93934L22.6066 10.4853C23.1924 11.0711 23.1924 12.0208 22.6066 12.6066C22.0208 13.1924 21.0711 13.1924 20.4853 12.6066L12 4.12132L3.51472 12.6066C2.92894 13.1924 1.97919 13.1924 1.3934 12.6066C0.807618 12.0208 0.807618 11.0711 1.3934 10.4853L10.9393 0.93934ZM10.5 52L10.5 2L13.5 2L13.5 52L10.5 52Z"
        fill="currentColor"
      />
    </svg>
  );
}
