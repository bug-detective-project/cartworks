import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { Category } from '../api/types.ts';
import { parseMoney } from '../money.ts';
import { PRICE_RANGES, RATINGS, ratingLabel, readFilters, typedMoney, withFilters } from '../shopFilters.ts';
import { cx } from './cx.ts';
import styles from './ShopFilters.module.css';
import { Stars } from './Stars.tsx';
import ui from './ui.module.css';

interface Props {
  id: string;
  departments: Category[];
  /** On a narrow screen the column is a panel the shopper opens; on a wide one it is always there. */
  open: boolean;
}

/**
 * The column of filters of the shop window: department, price and rating. Every choice is a link
 * to the same page with one filter changed, so the address always says what the list shows.
 */
export function ShopFilters({ id, departments, open }: Props) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const filters = readFilters(params);
  const [priceError, setPriceError] = useState(false);
  const anyPrice = filters.minPriceCents === undefined && filters.maxPriceCents === undefined;

  const choice = (label: string, search: string, current: boolean, key: string = label) => (
    <li key={key}>
      <Link className={styles.choice} to={{ search }} aria-current={current ? 'true' : undefined}>
        {label}
      </Link>
    </li>
  );

  const typePrice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const [low, high] = ['low', 'high'].map((name) => String(data.get(name)).trim());
    const [min, max] = [low, high].map((text) => (text === '' ? undefined : parseMoney(text!)));
    const wrong = (low !== '' && min === undefined) || (high !== '' && max === undefined) || (min !== undefined && max !== undefined && min > max);
    setPriceError(wrong);
    if (!wrong) {
      await navigate({ search: withFilters(params, { minPriceCents: min, maxPriceCents: max }) });
    }
  };

  return (
    <aside id={id} className={cx(styles.filters, open && styles.open)} aria-label="Filters">
      <section aria-labelledby="filter-department">
        <h2 id="filter-department">Department</h2>
        <ul>
          {choice('All departments', withFilters(params, { category: undefined }), filters.category === '')}
          {departments.map((department) => choice(department.name, withFilters(params, { category: department.slug }), filters.category === department.slug, department.slug))}
        </ul>
      </section>

      <section aria-labelledby="filter-price">
        <h2 id="filter-price">Price</h2>
        <ul>
          {choice('Any price', withFilters(params, { minPriceCents: undefined, maxPriceCents: undefined }), anyPrice)}
          {PRICE_RANGES.map((range) =>
            choice(range.label, withFilters(params, { minPriceCents: range.min, maxPriceCents: range.max }), filters.minPriceCents === range.min && filters.maxPriceCents === range.max && !anyPrice),
          )}
        </ul>
        {/* The fields start from the address: a new address gives them new values. */}
        <form key={`${filters.minPriceCents}-${filters.maxPriceCents}`} className={styles.range} onSubmit={(event) => void typePrice(event)} noValidate>
          <span className={styles.money}>
            <span aria-hidden="true">$</span>
            <input name="low" inputMode="decimal" placeholder="Min" aria-label="Lowest price" defaultValue={typedMoney(filters.minPriceCents)} aria-invalid={priceError || undefined} aria-describedby={priceError ? 'filter-price-error' : undefined} />
          </span>
          <span className={styles.money}>
            <span aria-hidden="true">$</span>
            <input name="high" inputMode="decimal" placeholder="Max" aria-label="Highest price" defaultValue={typedMoney(filters.maxPriceCents)} aria-invalid={priceError || undefined} aria-describedby={priceError ? 'filter-price-error' : undefined} />
          </span>
          <button type="submit" className={cx(ui.btn, ui.sm)}>
            Go
          </button>
          {priceError && (
            <span id="filter-price-error" className={cx(ui.error, styles.rangeError)} role="alert">
              Enter a range like 25 to 100
            </span>
          )}
        </form>
      </section>

      <section aria-labelledby="filter-rating">
        <h2 id="filter-rating">Customer reviews</h2>
        <ul>
          {choice('Any rating', withFilters(params, { minRating: undefined }), filters.minRating === undefined)}
          {RATINGS.map((stars) => (
            <li key={stars}>
              <Link className={cx(styles.choice, styles.rating)} to={{ search: withFilters(params, { minRating: stars }) }} aria-label={ratingLabel(stars)} aria-current={filters.minRating === stars ? 'true' : undefined}>
                <Stars value={stars} />
                <span>& up</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

    </aside>
  );
}
