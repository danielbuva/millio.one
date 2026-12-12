import localFont from "next/font/local";

export const sans = localFont({
  src: "../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--millio-sans",
});
