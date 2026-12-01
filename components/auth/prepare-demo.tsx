"use client";

import { useEffect } from "react";

export function PrepareDemo() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) =>
          registration.active?.postMessage({
            type: "prepare-demo",
            cover: matchMedia("(max-width: 490px)").matches ? "pocket" : "wide",
          }),
        )
        .catch(() => undefined);
    }
  }, []);
  return null;
}
