/** Below this many units a product says how few are left. */
export const LOW_STOCK = 5;
/** Orders from this amount of goods ship free. The server decides; the screens only explain. */
export const FREE_SHIPPING_FROM_CENTS = 7500;

/** The smallest of the four payments of an amount: what "4 payments from …" shows. */
export const smallestInstallment = (cents: number): number => Math.floor(cents / 4);
