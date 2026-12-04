// Runs once when the server starts. Schedules a background refresh of everyone's lists.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const hours = Number(process.env.REFRESH_INTERVAL_HOURS ?? 6);
  if (!hours || hours <= 0) return; // set REFRESH_INTERVAL_HOURS=0 to disable

  const { syncStaleUsers } = await import("./lib/sync");
  const intervalMs = hours * 60 * 60 * 1000;
  setInterval(() => {
    syncStaleUsers(intervalMs).catch((err) => console.error("[sync] scheduled refresh failed:", err));
  }, intervalMs).unref();
}
