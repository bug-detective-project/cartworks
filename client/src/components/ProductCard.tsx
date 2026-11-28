import { Link } from 'react-router';
import type { ProductSummary } from '../api/types.ts';
import { formatMoney } from '../format.ts';
import { LOW_STOCK } from '../money.ts';
import { added } from '../store/cartSlice.ts';
import { useAppDispatch } from '../store/hooks.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import { Pill } from './Pill.tsx';
import type { Tone } from './Pill.tsx';
import styles from './ProductCard.module.css';
import { Stars } from './Stars.tsx';
import ui from './ui.module.css';

/** What the card says over the photo: how little is left wins over the shop's own label. */
function label(product: ProductSummary): { text: string; tone: Tone } | undefined {
  if (product.stock === 0) {
    return { text: 'Sold out', tone: 'neutral' };
  }
  if (product.stock < LOW_STOCK) {
    return { text: `Only ${product.stock} left`, tone: 'warn' };
  }
  return product.badge ? { text: product.badge, tone: product.badge === 'Sale' ? 'ok' : 'accent' } : undefined;
}

export function ProductCard({ product }: { product: ProductSummary }) {
  const dispatch = useAppDispatch();
  const badge = label(product);
  const add = () =>
    dispatch(
      added({
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.image,
        color: product.colors[0] ?? null,
        unitPriceCents: product.priceCents,
        quantity: 1,
      }),
    );

  return (
    <article className={cx(ui.card, styles.card)}>
      <Link className={styles.photo} to={`/products/${product.slug}`} tabIndex={-1} aria-hidden="true">
        {product.image && <img src={product.image} alt="" loading="lazy" />}
        {badge && (
          <span className={styles.badge}>
            <Pill tone={badge.tone}>{badge.text}</Pill>
          </span>
        )}
      </Link>
      <div className={styles.body}>
        <h3 className={styles.name}>
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        <div className={styles.meta}>
          {product.ratingAverage === null
            ? 'No reviews yet'
            : (
                <>
                  <Stars value={product.ratingAverage} size={14} />
                  {`${product.ratingAverage} (${product.ratingCount})`}
                </>
              )}
        </div>
        <div className={styles.buy}>
          <span className={styles.price}>
            {formatMoney(product.priceCents)}
            {product.compareAtCents !== null && <s>{formatMoney(product.compareAtCents)}</s>}
          </span>
          {product.stock > 0 && (
            <button type="button" className={cx(ui.btn, ui.sm, styles.add)} aria-label={`Add ${product.name} to cart`} onClick={add}>
              <Icon name="plus" size={16} />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
