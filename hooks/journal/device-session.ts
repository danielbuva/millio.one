"use client";

import { useConvexConnectionState } from "convex/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { moodWindow } from "@/lib/journal/calendar";
import { deviceForTab } from "@/lib/journal/tab";

export function useDeviceSession(ownerId: string) {
  const [device] = useState(() => deviceForTab(ownerId));
  const snapshot = useSyncExternalStore(
    device.subscribe,
    device.getSnapshot,
    device.getSnapshot,
  );
  const { isWebSocketConnected } = useConvexConnectionState();
  const [browserOnline, setBrowserOnline] = useState(true);
  const online = browserOnline && isWebSocketConnected;
  const [range, setRange] = useState(() => moodWindow(new Date()));
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    const unlisten = device.listen();
    device.refresh().catch(() => {});
    function network() {
      setBrowserOnline(navigator.onLine);
      clock();
    }
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    function clock() {
      if (document.visibilityState !== "visible") return;
      const next = moodWindow(new Date());
      setRange((old) =>
        old.from === next.from && old.to === next.to ? old : next,
      );
    }
    document.addEventListener("visibilitychange", clock);
    const timer = setInterval(clock, 60000);
    return () => {
      live.current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", clock);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      unlisten();
    };
  }, [device]);

  return { device, snapshot, range, online, live };
}
