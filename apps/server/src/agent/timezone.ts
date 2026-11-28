/**
 * Timezone helpers without external dependencies (Intl based).
 * Schedules are stored as { weekday: 1..7 (ISO, Monday = 1), time: "HH:MM" } in the channel timezone.
 */
export interface ScheduleSlot {
  weekday: number;
  time: string;
}

const WEEKDAY_INDEX: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    weekday: 'short',
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: WEEKDAY_INDEX[parts.weekday] || 1,
  };
}

/** Offset (ms) of the zone relative to UTC at the given instant. */
function offsetMs(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Converts a wall-clock time in `timeZone` to a UTC Date (handles DST by double correction). */
export function zonedTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let ts = guess - offsetMs(new Date(guess), timeZone);
  const second = guess - offsetMs(new Date(ts), timeZone);
  if (second !== ts) ts = second;
  return new Date(ts);
}

export function parseTime(time: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((time || '').trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function validateSchedule(schedule: unknown): { ok: boolean; slots: ScheduleSlot[]; error?: string } {
  if (!Array.isArray(schedule)) return { ok: false, slots: [], error: 'Jadval ro‘yxat bo‘lishi kerak' };
  const slots: ScheduleSlot[] = [];
  const seen = new Set<string>();
  for (const raw of schedule) {
    const weekday = Number((raw as any)?.weekday);
    const time = String((raw as any)?.time || '');
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return { ok: false, slots: [], error: `Hafta kuni noto‘g‘ri: ${weekday}` };
    const t = parseTime(time);
    if (!t) return { ok: false, slots: [], error: `Vaqt formati noto‘g‘ri: "${time}" (HH:MM)` };
    const norm = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
    const key = `${weekday}-${norm}`;
    if (seen.has(key)) continue;
    seen.add(key);
    slots.push({ weekday, time: norm });
  }
  slots.sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time));
  return { ok: true, slots };
}

/**
 * Returns upcoming slot instants (UTC) between `from` (inclusive) and `from + horizonMs`, sorted.
 */
export function upcomingSlots(schedule: ScheduleSlot[], timeZone: string, from: Date, horizonMs: number): Date[] {
  const out: Date[] = [];
  const end = from.getTime() + horizonMs;
  const start = zonedParts(from, timeZone);
  // Walk day by day in the zone (local calendar), at most horizon/day + 2 days.
  const days = Math.ceil(horizonMs / 86400000) + 2;
  for (let i = -1; i <= days; i++) {
    const base = new Date(Date.UTC(start.year, start.month - 1, start.day + i, 12, 0, 0));
    const y = base.getUTCFullYear();
    const mo = base.getUTCMonth() + 1;
    const d = base.getUTCDate();
    const isoWeekday = ((base.getUTCDay() + 6) % 7) + 1;
    for (const slot of schedule) {
      if (slot.weekday !== isoWeekday) continue;
      const t = parseTime(slot.time);
      if (!t) continue;
      const instant = zonedTimeToUtc(y, mo, d, t.hour, t.minute, timeZone);
      if (instant.getTime() >= from.getTime() && instant.getTime() <= end) out.push(instant);
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}

export function formatInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('uz-Latn-UZ', {
    timeZone, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date);
}
