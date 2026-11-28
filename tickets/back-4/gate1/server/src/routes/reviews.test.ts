import { describe, expect, it } from 'vitest';
import { Review } from '../entities/Review.ts';
import { useApi } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

interface ReviewView {
  author: string;
  rating: number;
  title: string;
  body: string;
  verifiedBuyer: boolean;
  postedOn: string;
}

const DUTCH_OVEN = '/api/products/enameled-dutch-oven-5-5-qt';
const review = { rating: 5, title: 'Sunday roast', body: 'Browned the chicken and roasted it in the same pot.' };

describe('the reviews of a product', () => {
  const api = useApi();

  it('lists the newest first, with the first name and the initial of who wrote each', async () => {
    const answer = await api.get<ReviewView[]>(`${DUTCH_OVEN}/reviews`);
    expectContract('listReviews', answer);
    expect(answer.body.map((item) => [item.author, item.rating, item.postedOn])).toEqual([
      ['Hannah L.', 5, '2026-11-18'],
      ['Marcus O.', 4, '2026-11-09'],
      ['Sofia P.', 5, '2026-10-30'],
    ]);
    expect(answer.body[0]).toMatchObject({ title: 'Worth every dollar', verifiedBuyer: true });
    expect(answer.body[1]!.verifiedBuyer).toBe(false);
  });

  it('answers 404 for the reviews of an unknown product', async () => {
    expect((await api.get('/api/products/flying-carpet/reviews')).status).toBe(404);
    expect((await (await api.as('maya.thompson@example.com')).post('/api/products/flying-carpet/reviews', review)).status).toBe(404);
  });

  it('needs a session to post', async () => {
    const answer = await api.post(`${DUTCH_OVEN}/reviews`, review);
    expectContract('createReview', answer);
    expect(answer.status).toBe(401);
  });

  it('posts a review dated today, first in the list, and counts it in the rating at once', async () => {
    const before = (await api.get<{ ratingCount: number }>(DUTCH_OVEN)).body;
    const jordan = await api.as('jordan.blake@example.com');
    const posted = await jordan.post<ReviewView>(`${DUTCH_OVEN}/reviews`, { ...review, rating: 1 });
    expectContract('createReview', posted);
    expect(posted.status).toBe(201);
    expect(posted.body).toMatchObject({ author: 'Jordan B.', rating: 1, postedOn: '2026-11-27', verifiedBuyer: false });

    expect((await api.get<ReviewView[]>(`${DUTCH_OVEN}/reviews`)).body[0]).toMatchObject({ author: 'Jordan B.', title: 'Sunday roast' });
    // The product was read before the review: the cache must not keep the old rating.
    expect((await api.get(DUTCH_OVEN)).body).toMatchObject({ ratingCount: before.ratingCount + 1, ratingAverage: 3.8 });
  });

  it('marks the review of someone who received the product as a verified buyer', async () => {
    const maya = await api.as('maya.thompson@example.com');
    const posted = await maya.post<ReviewView>('/api/products/wool-throw-blanket/reviews', review);
    expect(posted.body.verifiedBuyer).toBe(true);
    // Her order with the Dutch oven is still processing.
    expect((await maya.post<ReviewView>(`${DUTCH_OVEN}/reviews`, review)).body.verifiedBuyer).toBe(false);
  });

  it('stores the text as it was sent, markup included', async () => {
    const maya = await api.as('maya.thompson@example.com');
    const body = 'Loved it <img src=x onerror=alert(1)> and it is **heavy** & <b>solid</b>';
    const posted = await maya.post<ReviewView>(`${DUTCH_OVEN}/reviews`, { ...review, body });
    expect(posted.body.body).toBe(body);
    expect((await api.dataSource().getRepository(Review).findOneByOrFail({ title: 'Sunday roast' })).body).toBe(body);
  });

  it('refuses a rating outside 1 to 5, and an empty text', async () => {
    const maya = await api.as('maya.thompson@example.com');
    for (const [change, field] of [[{ rating: 6 }, 'rating'], [{ rating: 0 }, 'rating'], [{ rating: 4.5 }, 'rating'], [{ body: '' }, 'body'], [{ title: '   ' }, 'title'], [{ body: '  \n ' }, 'body']] as const) {
      const answer = await maya.post<{ fields: Record<string, string> }>(`${DUTCH_OVEN}/reviews`, { ...review, ...change });
      expect(answer.status).toBe(422);
      expect(Object.keys(answer.body.fields)).toEqual([field]);
    }
  });
});
