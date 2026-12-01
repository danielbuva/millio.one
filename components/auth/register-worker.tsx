"use client";

import { useEffect } from "react";

export function RegisterWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      // The online application still works when device policy disables workers.
      navigator.serviceWorker
        .register("/pwa/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => undefined);
    }
  }, []);
  return null;
}
