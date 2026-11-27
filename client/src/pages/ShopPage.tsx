import { Link, useSearchParams } from 'react-router';
import { listCategories, listProducts } from '../api/catalog.ts';
import type { Sort } from '../api/catalog.ts';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { Pill } from '../components/Pill.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import ui from '../components/ui.module.css';
import { plural } from '../format.ts';
import { useResource } from '../hooks/useResource.ts';
import styles from './ShopPage.module.css';

const SORTS: [Sort, string][] = [
  ['featured', 'Featured'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['top_rated', 'Top rated'],
];

/** The shop window. The department, the search and the order live in the address: a link to it, a reload and Back all keep them. */
export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const q = params.get('q') ?? '';
  const sort = (SORTS.find(([value]) => value === params.get('sort'))?.[0] ?? 'featured') satisfies Sort;
  const departments = useResource('categories', listCategories).data ?? [];
  const products = useResource(`products:${category}|${q}|${sort}`, (signal) => listProducts({ category, q, sort: sort === 'featured' ? undefined : sort }, signal));

  /** Changes one part of the address and keeps the others. */
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) {
      next.set(name, value);
    } else {
      next.delete(name);
    }
    setParams(next);
  };
  const department = departments.find((candidate) => candidate.slug === category);
  const items = products.data?.items;

  return (
    <>
      {q
        ? <h1 className={styles.title}>{`Results for “${q}”`}</h1>
        : department
          ? <h1 className={styles.title}>{department.name}</h1>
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

      <div className={styles.toolbar}>
        <div className={styles.chips} role="group" aria-label="Department">
          <button type="button" className={styles.chip} aria-pressed={category === ''} onClick={() => set('category', '')}>
            All
          </button>
          {departments.map((candidate) => (
            <button key={candidate.slug} type="button" className={styles.chip} aria-pressed={category === candidate.slug} onClick={() => set('category', candidate.slug)}>
              {candidate.name}
            </button>
          ))}
        </div>
        <label className={styles.sort}>
          <span className={ui.sr}>Sort by</span>
          <select value={sort} onChange={(event) => set('sort', event.target.value === 'featured' ? '' : event.target.value)}>
            {SORTS.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
      </div>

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
          <p>No products match your search.</p>
          <Link className={ui.btn} to="/">
            See all products
          </Link>
        </div>
      )}
      {items && items.length > 0 && (
        <>
          <p className={cx(ui.muted, ui.small, styles.count)}>{plural(items.length, 'product')}</p>
          <div className={styles.grid}>
            {items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
