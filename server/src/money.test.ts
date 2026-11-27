import { describe, expect, it } from 'vitest';
import { installments, shippingCents, taxCents } from './money.ts';

describe('tax', () => {
  it('is 7% of the base', () => {
    expect(taxCents(17190)).toBe(1203);
    expect(taxCents(10000)).toBe(700);
    expect(taxCents(0)).toBe(0);
  });

  it('rounds half a cent of tax up', () => {
    expect(taxCents(50)).toBe(4);
    expect(taxCents(150)).toBe(11);
    expect(taxCents(49)).toBe(3);
  });
});

describe('shipping', () => {
  it('is free from $75.00 and $6.95 below', () => {
    expect(shippingCents(7500)).toBe(0);
    expect(shippingCents(7499)).toBe(695);
    expect(shippingCents(0)).toBe(695);
  });
});

describe('Pay in 4', () => {
  it('splits the order of the mocks, two weeks apart from the day of the order', () => {
    expect(installments(18393, '2026-11-27')).toEqual([
      { sequence: 1, dueOn: '2026-11-27', amountCents: 4599 },
      { sequence: 2, dueOn: '2026-12-11', amountCents: 4598 },
      { sequence: 3, dueOn: '2026-12-25', amountCents: 4598 },
      { sequence: 4, dueOn: '2027-01-08', amountCents: 4598 },
    ]);
  });

  it('splits 1 cent into [1, 0, 0, 0]', () => {
    expect(installments(1, '2026-11-27').map((part) => part.amountCents)).toEqual([1, 0, 0, 0]);
  });

  it.each([0, 1, 2, 3, 5, 18393, 99999])('the installments of %i always add up to the total', (total) => {
    const parts = installments(total, '2026-11-27');
    expect(parts).toHaveLength(4);
    expect(parts.reduce((sum, part) => sum + part.amountCents, 0)).toBe(total);
    expect(Math.max(...parts.slice(1).map((part) => part.amountCents))).toBeLessThanOrEqual(parts[0]!.amountCents);
  });
});
