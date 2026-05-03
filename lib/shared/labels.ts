const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export function formatRelative(ts: number, now: number = Date.now()): string {
  const diff = now - ts;
  if (diff < HOUR) return Math.max(1, Math.round(diff / 60_000)) + 'm ago';
  if (diff < DAY) return Math.round(diff / HOUR) + 'h ago';
  if (diff < 7 * DAY) return Math.round(diff / DAY) + 'd ago';
  return Math.round(diff / (7 * DAY)) + 'w ago';
}

export function daysOld(ts: number, now: number = Date.now()): number {
  return Math.floor((now - ts) / DAY);
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
