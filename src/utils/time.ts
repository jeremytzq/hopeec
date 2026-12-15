export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

export function minutesToHHMM(totalMin: number): string {
  const wrapped = ((totalMin % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Display like the source sheets: no leading zero on the hour ("9:00", "10:41").
export function displayTime(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  return `${parseInt(h, 10)}:${m}`;
}

// "07:00" -> "7:00 AM", "13:30" -> "1:30 PM"
export function displayTimeWithMeridiem(hhmm: string): string {
  const h = parseInt(hhmm.split(":")[0], 10);
  return `${displayTime(hhmm)} ${h < 12 ? "AM" : "PM"}`;
}

// "09:00" -> "9:00am", "13:05" -> "1:05pm". Used in the brief and email
// summary so both services read like a clock, not a 24-hour stamp.
export function displayTimeCompact(hhmm: string): string {
  const [hs, ms = "00"] = hhmm.split(":");
  const h24 = parseInt(hs, 10) || 0;
  const h12 = h24 % 12 || 12;
  return `${h12}:${ms}${h24 < 12 ? "am" : "pm"}`;
}

// "1st Svc 9:00am · 2nd Svc 11:00am", or null when this week has one service.
export function dualServiceSummary(startTime: string, secondStartTime: string | undefined | null): string | null {
  if (!isSecondServiceStart(secondStartTime) || !startTime) return null;
  return `1st Svc ${displayTimeCompact(startTime)} · 2nd Svc ${displayTimeCompact(secondStartTime)}`;
}

// Duration in minutes -> "H:MM" (e.g. 20 -> "0:20", 65 -> "1:05")
export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

// "2026-08-09" -> "9 August 2026"
export function formatLongDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// "Sunday East Adults 9:30am" -> "East Adults"
export function deriveShortServiceName(serviceName: string): string {
  const stripped = serviceName
    .replace(/^sunday\s+/i, "")
    .replace(/\s*\d{1,2}(:\d{2})?\s*(am|pm)\s*$/i, "")
    .trim();
  return stripped || serviceName;
}

export type Chained = { time: string; durationMin: number };

// Chains a list of durations starting at startTime, returning the computed
// start time for each item plus the end time after the last one.
export function chainTimes(startTime: string, items: { durationMin: number; fixedTime?: string }[]): { times: string[]; endTime: string } {
  let cursor = parseTimeToMinutes(startTime);
  const times: string[] = [];
  for (const item of items) {
    const t = item.fixedTime ? item.fixedTime : minutesToHHMM(cursor);
    times.push(t);
    cursor = (item.fixedTime ? parseTimeToMinutes(item.fixedTime) : cursor) + item.durationMin;
  }
  return { times, endTime: minutesToHHMM(cursor) };
}

// A second service is optional. Older saved weeks omit the field; a cleared
// input stores "". Either one means "this week has a single service".
export function isSecondServiceStart(value: string | undefined | null): value is string {
  return !!value && /^\d{1,2}:\d{2}$/.test(value);
}

// Same durations as the first service, chained from the second service's own
// start. Fixed clock pins belong to the first service only — a second service
// keeps the gaps, not the same wall-clock times.
export function chainSecondServiceTimes(
  secondStartTime: string | undefined | null,
  items: { durationMin: number }[],
): { startTime: string; times: string[]; endTime: string } | null {
  if (!isSecondServiceStart(secondStartTime)) return null;
  const chained = chainTimes(
    secondStartTime,
    items.map((item) => ({ durationMin: item.durationMin })),
  );
  return { startTime: secondStartTime, ...chained };
}
