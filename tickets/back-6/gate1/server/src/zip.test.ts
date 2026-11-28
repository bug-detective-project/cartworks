import { describe, expect, it } from 'vitest';
import { zipProblem } from './zip.ts';

describe('where the shop delivers', () => {
  it('accepts 28806 and 28806-1234', () => {
    expect(zipProblem('28806')).toBeUndefined();
    expect(zipProblem('28806-1234')).toBeUndefined();
    expect(zipProblem(' 28806 ')).toBeUndefined();
  });

  it('refuses 99950 with the message of the mocks', () => {
    expect(zipProblem('99950')).toBe('We don\'t deliver to ZIP code 99950 yet. Check the code or use another address.');
  });

  it('refuses Hawaii and Puerto Rico', () => {
    expect(zipProblem('96815')).toMatch(/^We don't deliver to ZIP code 96815 yet/);
    expect(zipProblem('00901')).toMatch(/^We don't deliver to ZIP code 00901 yet/);
    // 96xxx outside 967 and 968 is not Hawaii.
    expect(zipProblem('96601')).toBeUndefined();
  });

  it('refuses a code that is not a ZIP', () => {
    for (const code of ['2880', '288066', 'ABCDE', '28806-12', '']) {
      expect(zipProblem(code)).toBe('Enter a 5-digit ZIP code');
    }
  });
});
