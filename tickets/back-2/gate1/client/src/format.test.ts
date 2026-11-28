import { describe, expect, it } from 'vitest';
import { firstName, formatDay, formatMoney, formatShortDay, initials } from './format.ts';

describe('what the screens show', () => {
  it('formats cents as dollars', () => {
    expect(formatMoney(0)).toBe('$0.00');
    expect(formatMoney(5)).toBe('$0.05');
    expect(formatMoney(18393)).toBe('$183.93');
    expect(formatMoney(128460)).toBe('$1,284.60');
  });

  it('formats a day in full and in short, whatever the time zone of the computer', () => {
    expect(formatDay('2026-11-27')).toBe('November 27, 2026');
    expect(formatDay('2027-01-08')).toBe('January 8, 2027');
    expect(formatShortDay('2026-11-27')).toBe('Nov 27');
    expect(formatShortDay('2026-12-01')).toBe('Dec 1');
  });

  it('takes the first name and the initials of a name', () => {
    expect(firstName('Maya Thompson')).toBe('Maya');
    expect(initials('Maya Thompson')).toBe('MT');
    expect(initials('Maya T. Thompson')).toBe('MT');
    expect(initials('Cher')).toBe('C');
  });
});
