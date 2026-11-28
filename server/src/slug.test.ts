import { describe, expect, it } from 'vitest';
import { slugOf } from './slug.ts';

describe('the address of a name', () => {
  it('keeps letters and digits, with a hyphen between the words', () => {
    expect(slugOf('Chef\'s Knife, 8 in')).toBe('chefs-knife-8-in');
    expect(slugOf('Coffee & Tea')).toBe('coffee-and-tea');
    expect(slugOf('Enameled Dutch Oven, 5.5 qt')).toBe('enameled-dutch-oven-5-5-qt');
  });

  it('keeps what comes after a comma: two sizes of a set are two addresses', () => {
    expect(slugOf('Dinner Plates, set of 8')).toBe('dinner-plates-set-of-8');
    expect(slugOf('Dinner Plates, set of 4')).not.toBe(slugOf('Dinner Plates, set of 8'));
  });

  it('is empty for a name with nothing to keep', () => {
    expect(slugOf('  —  ')).toBe('');
  });
});
