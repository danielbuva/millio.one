export type PageDirection = "left" | "right";

const reservedTarget = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "summary",
  "[contenteditable]:not([contenteditable=false])",
  "[role=button]",
  "[role=slider]",
  "[role=tab]",
  "[role=radio]",
  "[role=checkbox]",
  "[role=dialog]",
].join(",");

export function pageDirection(event: KeyboardEvent): PageDirection | null {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.target instanceof Element && event.target.closest(reservedTarget))
  ) {
    return null;
  }
  switch (event.key) {
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
    case "Enter":
      return "right";
    default:
      return null;
  }
}
