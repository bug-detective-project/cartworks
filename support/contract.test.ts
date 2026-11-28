import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contractProblems } from './contract.ts';
import { onMain } from './services.test.ts';

describe('the copy of the contract the QA validates answers with', () => {
  it('is the contract of main, to the letter', () => {
    expect(readFileSync(join(import.meta.dirname, 'openapi.yaml'), 'utf8')).toBe(onMain('server/openapi.yaml'));
  });

  it('accepts an answer the contract describes', () => {
    const summary = { salesTodayCents: 25294, ordersToday: 2, toShip: 2, returnRequests: 1, lowStock: 3 };
    expect(contractProblems('adminSummary', 200, summary)).toEqual([]);
    expect(contractProblems('changePassword', 204, undefined)).toEqual([]);
    expect(contractProblems('changePassword', 422, { error: 'Check the highlighted fields', fields: { currentPassword: 'This is not your current password' } })).toEqual([]);
  });

  it('says what is wrong with an amount in dollars as text', () => {
    const problems = contractProblems('adminSummary', 200, { salesTodayCents: '252.94', ordersToday: 2, toShip: 2, returnRequests: 1, lowStock: 3 });
    expect(problems.join(' ')).toMatch(/salesTodayCents.*integer/);
  });

  it('says so when the contract does not describe the status of the answer', () => {
    expect(contractProblems('changePassword', 200, { changed: false })).toEqual(['changePassword may not answer 200: the contract says 204, 401, 422']);
  });
});
