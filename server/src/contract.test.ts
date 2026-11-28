import { describe, expect, it } from 'vitest';
import { useApi } from './test/api.ts';
import { compiles, contract, expectContract, inline, operations } from './test/contract.ts';

/** Every operation the screens use, by the name the contract gives it. */
const OPERATIONS = [
  'getToday',
  'register',
  'signIn',
  'signOut',
  'getMe',
  'updateMe',
  'changePassword',
  'listAddresses',
  'createAddress',
  'updateAddress',
  'deleteAddress',
  'listCategories',
  'listProducts',
  'getProduct',
  'listReviews',
  'createReview',
  'validateCoupon',
  'quoteCart',
  'listOrders',
  'createOrder',
  'getOrder',
  'requestReturn',
  'adminSummary',
  'adminListOrders',
  'adminUpdateOrder',
  'adminDecideReturn',
  'adminListProducts',
  'adminCreateProduct',
  'adminUpdateProduct',
  'adminDeleteProduct',
  'adminListCoupons',
  'adminCreateCoupon',
  'adminDeleteCoupon',
  'adminListUsers',
  'adminUpdateRole',
];

describe('the contract', () => {
  it('is an OpenAPI 3.0 document whose references all resolve and whose schemas all compile', () => {
    expect(contract.openapi).toBe('3.0.3');
    expect(() => inline(contract.paths)).not.toThrow();
    for (const schema of Object.values(contract.components.schemas)) {
      expect(compiles(schema)).toBe(true);
    }
  });

  it('names every operation once', () => {
    const names = operations.map((operation) => operation.operationId);
    expect(names).toEqual(OPERATIONS);
    expect(new Set(names).size).toBe(names.length);
  });

  it('documents an answer for every operation, and an error body for every 4xx', () => {
    for (const operation of operations) {
      const statuses = Object.keys(operation.responses);
      expect(statuses.some((status) => status.startsWith('2')), operation.operationId).toBe(true);
      for (const status of statuses.filter((value) => value.startsWith('4'))) {
        expect(operation.responses[status], `${operation.operationId} ${status}`).toEqual({ $ref: '#/components/responses/Error' });
      }
    }
  });

  it('documents 422 for every operation with a value in its path: a value of the wrong shape is refused before the route', () => {
    for (const operation of operations.filter((candidate) => candidate.path.includes('{'))) {
      expect(Object.keys(operation.responses), operation.operationId).toContain('422');
    }
  });
});

describe('a request that breaks the contract', () => {
  const api = useApi();

  it('gets 422 with the field that is missing', async () => {
    const answer = await api.post<{ error: string; fields: Record<string, string> }>('/api/auth/register', { name: 'Ana', password: 'long-enough-1' });
    expect(answer.status).toBe(422);
    expect(Object.keys(answer.body.fields)).toEqual(['email']);
    expect(answer.body.error).toBe('Check the highlighted fields');
  });

  it('gets 422 with every field that is wrong, each with its own message', async () => {
    const answer = await api.post<{ fields: Record<string, string> }>('/api/auth/register', { name: '', email: 'not-an-email', password: 'short' });
    expect(answer.status).toBe(422);
    expect(Object.keys(answer.body.fields).sort()).toEqual(['email', 'name', 'password']);
  });

  it('gets 422 for a path value of the wrong type', async () => {
    const maya = await api.as('maya.thompson@example.com');
    const answer = await maya.delete('/api/me/addresses/first');
    expectContract('deleteAddress', answer);
    expect(answer.status).toBe(422);
  });

  it('lets a field the contract does not name pass', async () => {
    const answer = await api.post('/api/auth/register', { name: 'Ana Lima', email: 'ana@example.com', password: 'long-enough-1', newsletter: true });
    expect(answer.status).toBe(201);
  });
});
