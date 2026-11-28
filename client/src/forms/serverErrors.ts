import { ApiError } from '../api/http.ts';

/**
 * Shows what the server refused on the form that sent it. The server answers `fields`, one message
 * per field, with the field names of the contract; the forms name their fields the same way, so
 * each message lands on its own field. What has no field on this form is returned, for the form
 * to show as a whole.
 */
export function applyServerErrors<Name extends string>(
  error: unknown,
  setError: (name: Name, error: { type: string; message: string }) => void,
  names: readonly Name[],
): string | undefined {
  if (!(error instanceof ApiError)) {
    return 'Something went wrong. Check your connection and try again.';
  }
  let rest: string | undefined;
  let placed = 0;
  for (const [field, message] of Object.entries(error.fields)) {
    if ((names as readonly string[]).includes(field)) {
      setError(field as Name, { type: 'server', message });
      placed += 1;
    } else {
      rest ??= message;
    }
  }
  return rest ?? (placed > 0 ? undefined : error.message);
}
