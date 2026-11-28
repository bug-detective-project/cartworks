import { formatMoney } from './format.ts';

/** The filters of the shop window. They live in the address, so a link, a reload and Back all keep them. */
export interface ShopFilters {
  category: string;
  /** Both ends of a price range are inside it. */
  minPriceCents: number | undefined;
  maxPriceCents: number | undefined;
  /** That many stars and up. */
  minRating: number | undefined;
}

export const FILTER_NAMES = ['category', 'minPriceCents', 'maxPriceCents', 'minRating'] as const;

/** The price ranges offered in the list; any other range is typed. */
export const PRICE_RANGES: { label: string; min?: number; max?: number }[] = [
  { label: 'Under $25', max: 2500 },
  { label: '$25 to $50', min: 2500, max: 5000 },
  { label: '$50 to $100', min: 5000, max: 10000 },
  { label: '$100 & above', min: 10000 },
];

export const RATINGS = [4, 3, 2, 1];

/** A whole number of the address, or undefined when it is missing or is not one. */
function whole(params: URLSearchParams, name: string, lowest: number, highest: number): number | undefined {
  const text = params.get(name) ?? '';
  const value = Number(text);
  return /^\d{1,9}$/.test(text) && value >= lowest && value <= highest ? value : undefined;
}

export function readFilters(params: URLSearchParams): ShopFilters {
  return {
    category: params.get('category') ?? '',
    minPriceCents: whole(params, 'minPriceCents', 0, 100_000_000),
    maxPriceCents: whole(params, 'maxPriceCents', 0, 100_000_000),
    minRating: whole(params, 'minRating', 1, 5),
  };
}

/** The address with some filters changed: an empty or missing value takes the filter out, everything else stays. */
export function withFilters(params: URLSearchParams, changes: Partial<Record<(typeof FILTER_NAMES)[number], string | number | undefined>>): string {
  const next = new URLSearchParams(params);
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined || value === '') {
      next.delete(name);
    } else {
      next.set(name, String(value));
    }
  }
  return next.toString();
}

/** The address with every filter of the list taken out; the search and the order stay. */
export const withoutFilters = (params: URLSearchParams): string => withFilters(params, Object.fromEntries(FILTER_NAMES.map((name) => [name, undefined])));

/** Cents as a short amount: 2500 is "$25", 2550 is "$25.50". */
export const shortMoney = (cents: number): string => formatMoney(cents).replace(/\.00$/, '');

/** Cents as what is typed in a price field: 2500 is "25". */
export const typedMoney = (cents: number | undefined): string => (cents === undefined ? '' : (cents / 100).toFixed(2).replace(/\.00$/, ''));

/** A price range in words, the same in the list and in the filters in use. */
export function priceLabel(min: number | undefined, max: number | undefined): string | undefined {
  const range = PRICE_RANGES.find((candidate) => candidate.min === min && candidate.max === max);
  if (range) {
    return range.label;
  }
  if (min !== undefined && max !== undefined) {
    return `${shortMoney(min)} to ${shortMoney(max)}`;
  }
  if (max !== undefined) {
    return `Under ${shortMoney(max)}`;
  }
  return min === undefined ? undefined : `${shortMoney(min)} & above`;
}

export const ratingLabel = (stars: number): string => `${stars} ${stars === 1 ? 'star' : 'stars'} & up`;
