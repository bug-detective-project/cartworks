import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './passwords.ts';

describe('passwords', () => {
  it('verifies the password it hashed', async () => {
    const hash = await hashPassword('cartworks-demo');
    expect(hash).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(await verifyPassword('cartworks-demo', hash)).toBe(true);
  });

  it('refuses another password', async () => {
    expect(await verifyPassword('cartworks-dem0', await hashPassword('cartworks-demo'))).toBe(false);
  });

  it('gives two different hashes for the same password', async () => {
    expect(await hashPassword('cartworks-demo')).not.toBe(await hashPassword('cartworks-demo'));
  });

  it('refuses a stored value that is not a hash, without throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });
});
