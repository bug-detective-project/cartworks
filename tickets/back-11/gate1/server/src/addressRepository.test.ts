import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { addressRepository } from './addressRepository.ts';
import { resetDatabase } from './db.ts';
import { User } from './entities/User.ts';
import { TODAY } from './test/api.ts';
import { testDataSource } from './test/database.ts';

describe('the addresses of a customer', () => {
  let dataSource: DataSource;
  let maya: number;
  let jordan: number;

  beforeEach(async () => {
    dataSource ??= await testDataSource();
    await resetDatabase(dataSource, TODAY);
    const users = dataSource.getRepository(User);
    maya = (await users.findOneByOrFail({ email: 'maya.thompson@example.com' })).id;
    jordan = (await users.findOneByOrFail({ email: 'jordan.blake@example.com' })).id;
  });
  afterAll(() => dataSource?.destroy());

  const work = { label: 'Studio', street: '12 Wall St', city: 'Asheville', state: 'NC', zip: '28801' };

  it('lists only the user\'s addresses, the default one first', async () => {
    const addresses = addressRepository(dataSource);
    const list = await addresses.listFor(maya);
    expect(list.map((address) => address.label)).toEqual(['Home', 'Work']);
    expect(list[0]).toMatchObject({ street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806', isDefault: true });
    expect(await addresses.listFor(jordan)).not.toContainEqual(expect.objectContaining({ street: '214 Haywood Rd' }));
  });

  it('creates an address without a unit', async () => {
    const created = await addressRepository(dataSource).create(maya, work);
    expect(created).toMatchObject({ ...work, unit: null, isDefault: false });
    expect(await addressRepository(dataSource).listFor(maya)).toHaveLength(3);
  });

  it('keeps a single default address per user', async () => {
    const addresses = addressRepository(dataSource);
    const created = await addresses.create(maya, { ...work, isDefault: true });
    const list = await addresses.listFor(maya);
    expect(list.filter((address) => address.isDefault).map((address) => address.id)).toEqual([created.id]);
    // Another customer's default is not touched.
    expect((await addresses.listFor(jordan)).filter((address) => address.isDefault)).toHaveLength(1);
  });

  it('refuses to update or remove another user\'s address', async () => {
    const addresses = addressRepository(dataSource);
    const [home] = await addresses.listFor(maya);
    expect(await addresses.update(jordan, home!.id, work)).toBeUndefined();
    expect(await addresses.remove(jordan, home!.id)).toBe(false);
    expect((await addresses.listFor(maya))[0]).toMatchObject({ street: '214 Haywood Rd' });
  });

  it('updates and removes the user\'s own address', async () => {
    const addresses = addressRepository(dataSource);
    const [, second] = await addresses.listFor(maya);
    expect(await addresses.update(maya, second!.id, work)).toMatchObject({ id: second!.id, ...work });
    expect(await addresses.remove(maya, second!.id)).toBe(true);
    expect(await addresses.listFor(maya)).toHaveLength(1);
  });
});
