import { Html, Head, Main, NextScript } from "next/document";
import { initialTheme } from "@/styles/initial-theme";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <script id="millio-theme">{initialTheme}</script>
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
