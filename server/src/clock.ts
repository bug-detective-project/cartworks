/**
 * The shop's calendar. Orders, installments and return windows count in days ('2026-11-27') of the
 * shop's time zone. CARTWORKS_TODAY fixes the day, so a run on any date gives the same installment
 * dates, coupon validity and return deadlines.
 */
export const SHOP_TIME_ZONE = 'America/New_York';
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const dayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SHOP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day of a moment in the shop's time zone, as YYYY-MM-DD. */
export function dayOf(moment: Date): string {
  const parts = dayFormat.formatToParts(moment);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Today in the shop. */
export function today(env: Record<string, string | undefined> = process.env): string {
  const fixed = env.CARTWORKS_TODAY;
  return fixed && DAY.test(fixed) ? fixed : dayOf(new Date());
}

/** The day n days after (or before, for a negative n) a day. */
export function addDays(day: string, n: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** How many days go from one day to another: 1 from Monday to Tuesday, -1 back. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}
