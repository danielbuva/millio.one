export function afterPaint(work: () => void) {
  let idle: number | undefined;
  let frame = requestAnimationFrame(() => {
    if (typeof window.requestIdleCallback === "function")
      idle = requestIdleCallback(work);
    else frame = requestAnimationFrame(work);
  });
  return () => {
    cancelAnimationFrame(frame);
    if (idle !== undefined) cancelIdleCallback(idle);
  };
}
