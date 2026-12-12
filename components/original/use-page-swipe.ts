import { type RefObject, type TouchEvent, useRef } from "react";
import { type PageDirection, swipeDirection } from "./navigation";

// Tiles and journal entries cover most of the canvas. Keep them swipeable
// while leaving form controls, navigation and text selection to the browser.
const controls = [
  "input",
  "textarea",
  "select",
  "summary",
  "button",
  "a:not(.check-in-tile, .entry)",
  "[contenteditable]",
  "[role=slider]",
  "[role=dialog]",
].join(",");

export function usePageSwipe(
  scrollRef: RefObject<HTMLElement | null>,
  turn: (direction: PageDirection) => void,
  horizontal: boolean,
) {
  const start = useRef<{
    x: number;
    y: number;
    time: number;
    top: number;
    range: number;
  } | null>(null);

  function onTouchStart(event: TouchEvent) {
    start.current = null;
    const pane = scrollRef.current;
    const point = event.touches[0];
    if (
      !pane ||
      event.touches.length !== 1 ||
      point.clientX < 22 ||
      point.clientX > window.innerWidth - 22 ||
      (event.target instanceof Element && event.target.closest(controls)) ||
      window.getSelection()?.isCollapsed === false
    )
      return;
    start.current = {
      x: point.clientX,
      y: point.clientY,
      time: event.timeStamp,
      top: pane.scrollTop,
      range: pane.scrollHeight - pane.clientHeight,
    };
  }

  function onTouchEnd(event: TouchEvent) {
    const first = start.current;
    start.current = null;
    const point = event.changedTouches[0];
    if (!first || !point || event.touches.length !== 0) return;
    const side = swipeDirection(
      point.clientX - first.x,
      point.clientY - first.y,
      event.timeStamp - first.time,
      first.top,
      first.range,
    );
    // A horizontal gesture must never save a page or submit a reflection.
    if (side && (horizontal || side === "up" || side === "down")) turn(side);
  }

  return {
    onTouchStart,
    onTouchEnd,
    onTouchCancel() {
      start.current = null;
    },
  };
}
