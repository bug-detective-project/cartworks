import type { DataSource } from 'typeorm';
import { Category } from './entities/Category.ts';
import { Product } from './entities/Product.ts';
import type { Rating } from './views.ts';

/** The slug of every department, by its id. */
export async function categorySlugs(dataSource: DataSource): Promise<Map<number, string>> {
  const categories = await dataSource.getRepository(Category).find();
  return new Map(categories.map((category) => [category.id, category.slug]));
}

/** The rating of every product that has a review, by product id. */
export async function ratings(dataSource: DataSource, productId?: number): Promise<Map<number, Rating>> {
  const rows: { product_id: number; average: string; count: string }[] = await dataSource.query(
    `select product_id, round(avg(rating), 1) as average, count(*) as count from reviews ${productId === undefined ? '' : 'where product_id = $1'} group by product_id`,
    productId === undefined ? [] : [productId],
  );
  return new Map(rows.map((row) => [row.product_id, { average: Number(row.average), count: Number(row.count) }]));
}

export const NO_RATING: Rating = { average: null, count: 0 };

/** A product on sale, by its slug; undefined when there is none or it is hidden. */
export async function activeProduct(dataSource: DataSource, slug: string): Promise<Product | undefined> {
  return (await dataSource.getRepository(Product).findOneBy({ slug, active: true })) ?? undefined;
}
