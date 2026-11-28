import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { listCategories, listProducts } from '../api/catalog.ts';
import type { Sort } from '../api/catalog.ts';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { Pill } from '../components/Pill.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { ShopFilters } from '../components/ShopFilters.tsx';
import ui from '../components/ui.module.css';
import { plural } from '../format.ts';
import { useResource } from '../hooks/useResource.ts';
import { priceLabel, ratingLabel, readFilters, withFilters, withoutFilters } from '../shopFilters.ts';
import styles from './ShopPage.module.css';

const SORTS: [Sort, string][] = [
  ['featured', 'Featured'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['top_rated', 'Top rated'],
];

/**
 * The shop window: the filters on the left, the products on the right. The department, the price,
 * the rating, the search and the order all live in the address: a link to it, a reload and Back
 * keep them.
 */
export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { category, minPriceCents, maxPriceCents, minRating } = filters;
  const q = params.get('q') ?? '';
  const sort = (SORTS.find(([value]) => value === params.get('sort'))?.[0] ?? 'featured') satisfies Sort;
  const departments = useResource('categories', listCategories).data ?? [];
  const products = useResource(`products:${[category, q, sort, minPriceCents, maxPriceCents, minRating].join('|')}`, (signal) =>
    listProducts({ category, q, sort: sort === 'featured' ? undefined : sort, minPriceCents, maxPriceCents, minRating }, signal),
  );
  /** Whether the column of filters is open, where it is a panel (narrow screens). */
  const [filtersOpen, setFiltersOpen] = useState(false);

  const department = departments.find((candidate) => candidate.slug === category);
  const items = products.data?.items;
  const price = priceLabel(minPriceCents, maxPriceCents);
  /** The filters in use, each with the address that takes it out. */
  const used: [label: string, search: string][] = [
    ...(category ? [[department?.name ?? category, withFilters(params, { category: undefined })] as [string, string]] : []),
    ...(price ? [[price, withFilters(params, { minPriceCents: undefined, maxPriceCents: undefined })] as [string, string]] : []),
    ...(minRating === undefined ? [] : [[ratingLabel(minRating), withFilters(params, { minRating: undefined })] as [string, string]]),
  ];
  const clear = (
    <Link className={ui.link} to={{ search: withoutFilters(params) }}>
      Clear all filters
    </Link>
  );

  const setSort = (value: string) => {
    const next = new URLSearchParams(params);
    if (value === 'featured') {
      next.delete('sort');
    } else {
      next.set('sort', value);
    }
    setParams(next);
  };

  return (
    <>
      {q
        ? <h1 className={styles.title}>{`Results for “${q}”`}</h1>
        : department
          ? <h1 className={styles.title}>{department.name}</h1>
          : used.length > 0
            ? <h1 className={styles.title}>All products</h1>
            : (
                <section className={styles.hero}>
                  <div className={styles.copy}>
                    <Pill tone="accent">New for winter</Pill>
                    <h1>Cookware that earns its place on the stove</h1>
                    <p>Cast iron, stoneware and wood made to be used every day and handed down.</p>
                    <Link className={ui.btn} to="/products/enameled-dutch-oven-5-5-qt">
                      Shop the Dutch oven
                      <Icon name="right" />
                    </Link>
                  </div>
                  <img src="/images/enameled-dutch-oven-5-5-qt-1.jpg" alt="An enameled Dutch oven" />
                </section>
              )}

      <div className={styles.columns}>
        <ShopFilters id="shop-filters" departments={departments} open={filtersOpen} />

        <div className={styles.results}>
          <div className={styles.toolbar}>
            <p className={cx(ui.muted, ui.small)} aria-live="polite">
              {items ? plural(items.length, 'product') : ' '}
            </p>
            <button type="button" className={cx(ui.btn, ui.sm, styles.toggle)} aria-expanded={filtersOpen} aria-controls="shop-filters" onClick={() => setFiltersOpen((open) => !open)}>
              <Icon name="filter" size={16} />
              {used.length > 0 ? `Filters (${used.length})` : 'Filters'}
            </button>
            <label className={styles.sort}>
              <span className={ui.sr}>Sort by</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                {SORTS.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {used.length > 0 && (
            <div className={styles.used}>
              <ul aria-label="Filters in use">
                {used.map(([label, search]) => (
                  <li key={label} className={styles.usedFilter}>
                    {label}
                    <Link to={{ search }} aria-label={`Remove filter: ${label}`}>
                      <Icon name="x" size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
              {clear}
            </div>
          )}

          {products.error && (
            <div className={cx(ui.notice, ui.danger)} role="alert">
              <span>The products could not be loaded.</span>
              <button type="button" className={ui.link} onClick={products.reload}>
                Try again
              </button>
            </div>
          )}
          {items && items.length === 0 && (
            <div className={cx(ui.card, ui.pad, ui.stack)} style={{ justifyItems: 'start' }}>
              {used.length > 0
                ? (
                    <>
                      <p>No products match these filters.</p>
                      {clear}
                    </>
                  )
                : (
                    <>
                      <p>No products match your search.</p>
                      <Link className={ui.btn} to="/">
                        See all products
                      </Link>
                    </>
                  )}
            </div>
          )}
          {items && items.length > 0 && (
            <div className={styles.grid}>
              {items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
