/**
 * "Starts in 1h 45m" label for the next-appointment card. Pure, so it is unit-tested.
 * Minutes are rounded up: with 30 s left it still reads "1m", never "0m".
 */
export function formatStartsIn(startTime: Date, now: Date): string {
  const ms = startTime.getTime() - now.getTime();
  if (ms <= 0) return "In progress";

  const totalMinutes = Math.ceil(ms / 60_000);
  if (totalMinutes < 60) return `Starts in ${totalMinutes}m`;

  const totalHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (totalHours < 24) return minutes ? `Starts in ${totalHours}h ${minutes}m` : `Starts in ${totalHours}h`;

  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return hours ? `Starts in ${days}d ${hours}h` : `Starts in ${days}d`;
}
