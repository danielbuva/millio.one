"use client";

import { useEffect } from "react";

export function PrepareDemo() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) =>
          registration.active?.postMessage({ type: "prepare-demo" }),
        )
        .catch(() => undefined);
    }
  }, []);
  return null;
}
