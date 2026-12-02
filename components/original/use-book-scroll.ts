import { useEffect, useRef } from "react";

export function useBookScroll(active: boolean) {
  const scrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!active || !scrollRef.current) return;
    const pane = scrollRef.current;
    let touch: { x: number; y: number; scrolling: boolean } | null = null;

    function outsidePane(target: EventTarget | null) {
      return (
        target instanceof Element &&
        !pane.contains(target) &&
        !target.closest(".original-sync, [role=dialog], [role=alertdialog]")
      );
    }

    function wheel(event: WheelEvent) {
      if (
        !outsidePane(event.target) ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.shiftKey ||
        event.deltaY === 0
      )
        return;
      const scale =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? pane.clientHeight
            : 1;
      event.preventDefault();
      pane.scrollTop += event.deltaY * scale;
    }

    function startTouch(event: TouchEvent) {
      const point = event.touches[0];
      touch =
        event.touches.length === 1 && outsidePane(event.target)
          ? { x: point.clientX, y: point.clientY, scrolling: false }
          : null;
    }

    function moveTouch(event: TouchEvent) {
      if (!touch || event.touches.length !== 1 || !event.cancelable) return;
      const point = event.touches[0];
      const delta = touch.y - point.clientY;
      if (
        !touch.scrolling &&
        Math.abs(delta) <= Math.max(6, Math.abs(touch.x - point.clientX))
      )
        return;
      touch.scrolling = true;
      touch.y = point.clientY;
      event.preventDefault();
      pane.scrollTop += delta;
    }

    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", startTouch, { passive: true });
    window.addEventListener("touchmove", moveTouch, { passive: false });
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", startTouch);
      window.removeEventListener("touchmove", moveTouch);
    };
  }, [active]);

  return scrollRef;
}
