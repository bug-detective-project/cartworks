import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { signIn } from '../../../support/app.ts';
import { rows } from '../../../support/database.ts';

/**
 * This Gate 2 does not start from the sample shop: the QA program loads a database written before
 * the change (support/legacy-addresses.sql, every address on one line of text), runs the
 * `npm run db:migrate` of the code under test and only then starts the app.
 */
interface Address {
  label: string;
  street: string;
  unit: string | null;
  city: string;
  state: string;
  zip: string;
  isDefault: boolean;
}
interface Saved extends Address {
  id: number;
}

/** The addresses the old database held, as the shop showed them: who, and the parts of each line. */
const BEFORE: Record<string, Address[]> = {
  'daniel@alderandfinch.example': [{ label: 'Home', street: '88 Lexington Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28801', isDefault: true }],
  'maya.thompson@example.com': [
    { label: 'Home', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806', isDefault: true },
    { label: 'Work', street: '45 Patton Ave', unit: 'Suite 200', city: 'Asheville', state: 'NC', zip: '28801', isDefault: false },
  ],
  'jordan.blake@example.com': [{ label: 'Home', street: '502 Merrimon Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28804', isDefault: true }],
  'hannah.lee@example.com': [
    { label: 'Home', street: '31 Biltmore Ave', unit: 'Unit 5', city: 'Asheville', state: 'NC', zip: '28801', isDefault: false },
    { label: 'Studio', street: '1200 E. Main St', unit: null, city: 'Durham', state: 'NC', zip: '27701-4421', isDefault: true },
  ],
  // Typed with stray spaces into the first version of the form: "  9  Elk Mountain Rd ,  Unit  2 , …".
  'marcus.osei@example.com': [
    { label: 'Cabin', street: '9 Elk Mountain Rd', unit: 'Unit 2', city: 'Weaverville', state: 'NC', zip: '28787', isDefault: true },
    { label: 'Shop', street: '140 Tunnel Rd', unit: null, city: 'Asheville', state: 'NC', zip: '28805', isDefault: false },
  ],
};
/** Elena's only address; the test about changing an address changes it. */
const ELENA = 'elena.ruiz@example.com';
const ELENA_HOME: Address = { label: 'Home', street: '76 Main St', unit: null, city: 'Black Mountain', state: 'NC', zip: '28711', isDefault: true };
/** Sofia had no address saved. */
const SOFIA = 'sofia.petrov@example.com';

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);
/** An address without its id; an empty unit and no unit are the same thing. */
const parts = ({ label, street, unit, city, state, zip, isDefault }: Address): Address => ({ label, street, unit: unit === '' ? null : unit, city, state, zip, isDefault });

async function addressesOf(request: APIRequestContext): Promise<Saved[]> {
  const answer = await request.get('/api/me/addresses');
  expect(answer.status()).toBe(200);
  return (await answer.json()) as Saved[];
}

/** The row of an address as the database keeps it: every column, whatever its name. */
async function stored(email: string, label: string): Promise<Record<string, unknown>> {
  const found = await rows<{ stored: Record<string, unknown> }>(
    'select to_jsonb(a) as stored from addresses a join users u on u.id = a.user_id where u.email = $1 and a.label = $2',
    [email, label],
  );
  expect(found, `the address ${label} of ${email}`).toHaveLength(1);
  return found[0]!.stored;
}

/** Each part is the whole value of a column of its own, and no column holds the address on one line. */
function expectStoredApart(row: Record<string, unknown>, address: Address, who: string): void {
  const texts = Object.values(row).filter((value): value is string => typeof value === 'string');
  for (const part of [address.street, address.city, address.state, address.zip, ...(address.unit ? [address.unit] : [])]) {
    expect(texts, `${who}: a column holding exactly "${part}"`).toContain(part);
  }
  expect(texts.filter((value) => value.includes(address.street) && value.includes(address.zip)), `${who}: a column with the whole address`).toEqual([]);
}

test.describe('Ticket back-9: the address is split without losing any', () => {
  test('every address saved before the change is still there, part by part', async ({ playwright, baseURL }) => {
    for (const [email, expected] of Object.entries(BEFORE)) {
      const customer = await playwright.request.newContext({ baseURL });
      await signIn(customer, email);
      const found = (await addressesOf(customer)).map(parts).sort(byLabel);
      expect(found, email).toEqual([...expected].sort(byLabel));
      await customer.dispose();
    }
  });

  test('the database keeps the parts apart, and the old column is gone', async () => {
    for (const [email, expected] of Object.entries(BEFORE)) {
      for (const address of expected) {
        const row = await stored(email, address.label);
        expect(Object.keys(row), `${email}, ${address.label}`).not.toContain('line');
        expectStoredApart(row, address, `${email}, ${address.label}`);
      }
    }
    // Nothing was added or lost on the way: the nine addresses, and Elena's is the ninth.
    expect(await rows<{ count: string }>('select count(*)::text as count from addresses')).toEqual([{ count: '9' }]);
  });

  test('an address without a unit has none after the change either', async () => {
    for (const [email, label] of [
      ['jordan.blake@example.com', 'Home'],
      ['hannah.lee@example.com', 'Studio'],
      ['marcus.osei@example.com', 'Shop'],
    ] as const) {
      const row = await stored(email, label);
      const texts = Object.values(row).filter((value): value is string => typeof value === 'string');
      // The city did not slide into the unit, and nothing invented one.
      expect(texts.filter((value) => /^(apt|unit|suite)\b/i.test(value)), `${email}, ${label}`).toEqual([]);
    }
  });

  test('the account page shows the old addresses as before', async ({ page }) => {
    await signIn(page.request, 'maya.thompson@example.com');
    await page.goto('/account');
    await expect(page.getByText('214 Haywood Rd')).toBeVisible();
    await expect(page.getByText('Asheville, NC 28806')).toBeVisible();
    await expect(page.getByText('45 Patton Ave')).toBeVisible();
    await expect(page.getByText('Asheville, NC 28801')).toBeVisible();
  });

  test('the shop goes on saving new addresses, with their parts apart', async ({ request }) => {
    await signIn(request, SOFIA);
    expect(await addressesOf(request)).toEqual([]);
    const home: Address = { label: 'Home', street: '18 Charlotte St', unit: 'Apt 2', city: 'Asheville', state: 'NC', zip: '28801', isDefault: true };
    const lake: Address = { label: 'Lake house', street: '7 Shoreline Dr', unit: null, city: 'Lake Lure', state: 'NC', zip: '28746', isDefault: false };
    for (const address of [home, lake]) {
      const answer = await request.post('/api/me/addresses', { data: address });
      expect(answer.status(), address.label).toBe(201);
      expect(parts((await answer.json()) as Saved)).toEqual(address);
    }
    expect((await addressesOf(request)).map(parts).sort(byLabel)).toEqual([home, lake]);
    expectStoredApart(await stored(SOFIA, 'Home'), home, 'a new address');
    expectStoredApart(await stored(SOFIA, 'Lake house'), lake, 'a new address without a unit');
  });

  test('an old address can be changed, and the change is kept', async ({ request }) => {
    await signIn(request, ELENA);
    const [before] = await addressesOf(request);
    expect(parts(before!)).toEqual(ELENA_HOME);

    const moved: Address = { ...ELENA_HOME, street: '80 Main St', unit: 'Unit 4' };
    const answer = await request.put(`/api/me/addresses/${before!.id}`, { data: moved });
    expect(answer.status()).toBe(200);
    expect((await addressesOf(request)).map(parts)).toEqual([moved]);
    expectStoredApart(await stored(ELENA, 'Home'), moved, 'a changed address');
  });
});
