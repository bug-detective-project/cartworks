import { describe, expect, it } from 'vitest';
import { addDays, dayOf, daysBetween, today } from './clock.ts';

describe('the shop calendar', () => {
  it('reads the fixed day', () => {
    expect(today({ CARTWORKS_TODAY: '2026-11-27' })).toBe('2026-11-27');
  });

  it('ignores a fixed day that is not a date', () => {
    expect(today({ CARTWORKS_TODAY: 'tomorrow' })).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('gives New York\'s day at 03:00 UTC', () => {
    expect(dayOf(new Date('2026-11-28T03:00:00Z'))).toBe('2026-11-27');
    expect(dayOf(new Date('2026-11-28T06:00:00Z'))).toBe('2026-11-28');
  });

  it('adds days across a month and a year', () => {
    expect(addDays('2026-11-27', 14)).toBe('2026-12-11');
    expect(addDays('2026-12-25', 14)).toBe('2027-01-08');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts the days from one day to another', () => {
    expect(daysBetween('2026-11-03', '2026-12-03')).toBe(30);
    expect(daysBetween('2026-12-03', '2026-11-03')).toBe(-30);
  });
});
