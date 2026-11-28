const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
// A day of the shop ("2026-11-27") has no time zone: it is read and shown as that day, in UTC.
const fullDay = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });
const shortDay = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const dateOf = (day: string): Date => new Date(`${day}T00:00:00Z`);

/** A day of the shop some days later: 30 days after "2026-10-27" is "2026-11-26". */
export function addDays(day: string, days: number): string {
  return new Date(dateOf(day).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

/** Cents as the shopper reads them: 128460 is $1,284.60. The app holds cents everywhere else. */
export function formatMoney(cents: number): string {
  return money.format(cents / 100);
}

/** "2026-11-27" as "November 27, 2026". */
export function formatDay(day: string): string {
  return fullDay.format(dateOf(day));
}

/** "2026-11-27" as "Nov 27". */
export function formatShortDay(day: string): string {
  return shortDay.format(dateOf(day));
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

/** The first letter of the first and of the last name: "Maya T. Thompson" is "MT". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return letters.map((word) => word[0]!.toUpperCase()).join('');
}

/** "1 item", "4 items". */
export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
