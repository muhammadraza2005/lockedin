/** The browser tab and history title for each screen. */
export const screenTitle = (path: string[]) =>
  ({ progress: "Progress", habit: "Progress", habits: "Habits", settings: "Settings" })[path[0]] ?? "Today";

/** Which paths exist under /app and /demo. Anything else is a 404. */
export function isScreen(path: string[]): boolean {
  if (path.length === 0) return true;
  if (path[0] === "habit") return path.length === 2;
  return path.length === 1 && ["progress", "habits", "settings"].includes(path[0]);
}
