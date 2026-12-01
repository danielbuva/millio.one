// Advance calendar dates in the viewer's zone so a DST change does not move
// the lower boundary away from local midnight.
export function moodWindow(now: Date) {
  const next = new Date(now);
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() + 1);
  const start = new Date(next);
  start.setDate(start.getDate() - 30);
  return { from: start.getTime(), to: next.getTime() };
}
