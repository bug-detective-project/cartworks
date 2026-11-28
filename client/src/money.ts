/** Below this many units a product says how few are left. */
export const LOW_STOCK = 5;
/** Orders from this amount of goods ship free. The server decides; the screens only explain. */
export const FREE_SHIPPING_FROM_CENTS = 7500;

/** The smallest of the four payments of an amount: what "4 payments from …" shows. */
export const smallestInstallment = (cents: number): number => Math.floor(cents / 4);

/** An amount typed in dollars ("129", "129.5", "129.00") as cents; undefined when it is not an amount. */
export function parseMoney(text: string): number | undefined {
  const typed = text.trim().replace(/^\$/, '');
  return /^\d{1,7}(\.\d{1,2})?$/.test(typed) ? Math.round(Number(typed) * 100) : undefined;
}

/** A delivered order may be returned for this many days, the last one included (the server decides; this is to say it on the screen). */
export const RETURN_WINDOW_DAYS = 30;

/** Cents as an amount to type: 12900 is "129.00". */
export const moneyInput = (cents: number): string => (cents / 100).toFixed(2);
