import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http.ts';
import { applyServerErrors } from './serverErrors.ts';

describe('the errors of the server on a form', () => {
  it('puts each field\'s message on its field', () => {
    const setError = vi.fn();
    const rest = applyServerErrors(new ApiError(422, 'Check the highlighted fields', { zip: 'No delivery there', street: 'Too long' }), setError, ['street', 'zip', 'city']);
    expect(setError.mock.calls).toEqual([
      ['zip', { type: 'server', message: 'No delivery there' }],
      ['street', { type: 'server', message: 'Too long' }],
    ]);
    expect(rest).toBeUndefined();
  });

  it('puts a message without a field on the form', () => {
    const setError = vi.fn();
    expect(applyServerErrors(new ApiError(401, 'Wrong email or password'), setError, ['email', 'password'])).toBe('Wrong email or password');
    expect(setError).not.toHaveBeenCalled();
  });

  it('gives the form the message of a field the form does not have', () => {
    const setError = vi.fn();
    const rest = applyServerErrors(new ApiError(409, 'Some items are no longer available', { items: 'Only 3 left of French Press, 34 oz' }), setError, ['zip']);
    expect(rest).toBe('Only 3 left of French Press, 34 oz');
    expect(setError).not.toHaveBeenCalled();
  });

  it('says something went wrong for an error that is not from the API', () => {
    expect(applyServerErrors(new TypeError('Failed to fetch'), vi.fn(), ['zip'])).toBe('Something went wrong. Check your connection and try again.');
  });
});
