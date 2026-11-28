import { UnprocessableError } from './errors.ts';

/**
 * Text fields without the spaces around them. A field left with nothing is refused on its own
 * name, with the words given for it: the contract's minLength counts spaces too, so "   " passes
 * it and would be stored as an empty text.
 */
export function filled<Field extends string>(values: Record<Field, string>, messages: Record<Field, string>): Record<Field, string> {
  const trimmed = Object.fromEntries(Object.entries<string>(values).map(([field, value]) => [field, value.trim()])) as Record<Field, string>;
  const empty = Object.keys(trimmed).filter((field) => trimmed[field as Field] === '');
  if (empty.length > 0) {
    throw new UnprocessableError(Object.fromEntries(empty.map((field) => [field, messages[field as Field]])));
  }
  return trimmed;
}
