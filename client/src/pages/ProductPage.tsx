import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { getProduct, listCategories, listReviews } from '../api/catalog.ts';
import { ApiError } from '../api/http.ts';
import type { Product, Review } from '../api/types.ts';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { Pill } from '../components/Pill.tsx';
import { QuantityStepper } from '../components/QuantityStepper.tsx';
import type { SignInState } from '../components/RequireAuth.tsx';
import { ReviewForm } from '../components/ReviewForm.tsx';
import { Stars } from '../components/Stars.tsx';
import ui from '../components/ui.module.css';
import { formatDay, formatMoney, initials, plural } from '../format.ts';
import { useResource } from '../hooks/useResource.ts';
import { LOW_STOCK, smallestInstallment } from '../money.ts';
import { MAX_QUANTITY, added } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import styles from './ProductPage.module.css';

/** "or 4 interest-free payments of $32.25", or "from" when the price does not split evenly and the first one is a few cents more. */
function payIn4(priceCents: number): string {
  return `${priceCents % 4 === 0 ? 'of' : 'from'} ${formatMoney(smallestInstallment(priceCents))}`;
}

function Buy({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const [color, setColor] = useState(product.colors[0] ?? null);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const soldOut = product.stock === 0;

  const add = () => {
    dispatch(added({ productId: product.id, slug: product.slug, name: product.name, image: product.images[0] ?? product.image, color, unitPriceCents: product.priceCents, quantity }));
    setJustAdded(true);
  };

  return (
    <>
      {product.colors.length > 0 && (
        <div className={cx(ui.field, styles.color)}>
          <label htmlFor="color">Color</label>
          <select id="color" value={color ?? ''} onChange={(event) => setColor(event.target.value)}>
            {product.colors.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      )}
      <div className={cx(ui.row, ui.wrapRow)}>
        {!soldOut && <QuantityStepper value={quantity} onChange={setQuantity} label="Quantity" max={Math.min(product.stock, MAX_QUANTITY)} />}
        <button type="button" className={cx(ui.btn, ui.primary, ui.lg, ui.grow)} disabled={soldOut} onClick={add}>
          {!soldOut && <Icon name="cart" />}
          {soldOut ? 'Sold out' : 'Add to cart'}
        </button>
      </div>
      <div role="status">
        {justAdded && (
          <p className={cx(ui.notice, ui.ok)}>
            <Icon name="check" />
            <span>
              Added to your cart.{' '}
              <Link className={ui.link} to="/cart">
                View cart
              </Link>
            </span>
          </p>
        )}
      </div>
    </>
  );
}

function Gallery({ product }: { product: Product }) {
  const [shown, setShown] = useState(0);
  const images = product.images.length > 0 ? product.images : [product.image];
  return (
    <div>
      <div className={styles.main}>
        <img src={images[shown]} alt={`${product.name}, photo ${shown + 1} of ${images.length}`} />
      </div>
      {images.length > 1 && (
        <div className={styles.thumbs} role="group" aria-label="Photos">
          {images.map((image, index) => (
            <button key={image} type="button" aria-label={`Photo ${index + 1}`} aria-pressed={index === shown} onClick={() => setShown(index)}>
              <img src={image} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Customers mark what matters in a review with **two asterisks**; the page shows it in bold. */
const withBold = (body: string): string => body.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

function Reviews({ slug, product, onPosted }: { slug: string; product: Product; onPosted: () => void }) {
  const user = useAppSelector((state) => state.session.user);
  const location = useLocation();
  const reviews = useResource<Review[]>(`reviews:${slug}`, (signal) => listReviews(slug, signal), { keepPrevious: true });
  const list = reviews.data ?? [];
  const average = list.length > 0 ? Math.round((list.reduce((sum, review) => sum + review.rating, 0) / list.length) * 10) / 10 : product.ratingAverage;

  return (
    <section className={styles.reviews} id="reviews" aria-label="Customer reviews">
      <div className={cx(ui.card, ui.pad, ui.stack)}>
        <h2>Customer reviews</h2>
        {average === null
          ? <p className={ui.muted}>No reviews yet. Be the first to write one.</p>
          : (
              <>
                <div className={ui.row}>
                  <span className={styles.score}>{average}</span>
                  <span className={ui.stack} style={{ gap: 2 }}>
                    <Stars value={average} />
                    <span className={cx(ui.muted, ui.small)}>{plural(list.length, 'review')}</span>
                  </span>
                </div>
                <div className={styles.bars}>
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = list.filter((review) => review.rating === stars).length;
                    return (
                      <div key={stars}>
                        <span>{stars}</span>
                        <i style={{ '--w': `${list.length === 0 ? 0 : (count / list.length) * 100}%` } as React.CSSProperties} />
                        <span className={ui.muted}>{count}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
        <hr className={ui.divider} />
        {user
          ? (
              <ReviewForm
                slug={slug}
                onPosted={() => {
                  reviews.reload();
                  // The stars at the top of the page count the new review too.
                  onPosted();
                }}
              />
            )
          : (
              <Link className={ui.btn} to="/signin" state={{ from: `${location.pathname}#reviews` } satisfies SignInState}>
                <Icon name="pencil" />
                Sign in to write a review
              </Link>
            )}
      </div>

      <div className={cx(ui.card, ui.pad)}>
        {reviews.error && <p role="alert">The reviews could not be loaded.</p>}
        {list.map((review) => (
          <article key={review.id} className={styles.review}>
            <div className={cx(ui.row, ui.between, ui.wrapRow)}>
              <span className={ui.row} style={{ gap: 8 }}>
                <span className={styles.avatar}>{initials(review.author.replace('.', ''))}</span>
                <b>{review.author}</b>
                {review.verifiedBuyer && (
                  <Pill tone="ok">
                    <Icon name="check" size={13} />
                    Verified buyer
                  </Pill>
                )}
              </span>
              <span className={cx(ui.muted, ui.small)}>{formatDay(review.postedOn)}</span>
            </div>
            <Stars value={review.rating} />
            <h3>{review.title}</h3>
            {/* eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- a review may bring bold */}
            <p className={styles.text} dangerouslySetInnerHTML={{ __html: withBold(review.body) }} />
          </article>
        ))}
      </div>
    </section>
  );
}

export function ProductPage() {
  const { slug = '' } = useParams();
  const product = useResource(`product:${slug}`, (signal) => getProduct(slug, signal));
  const departments = useResource('categories', listCategories).data ?? [];

  if (product.error) {
    const missing = product.error instanceof ApiError && product.error.status === 404;
    return (
      <div className={ui.stack} style={{ justifyItems: 'start' }}>
        <h1>{missing ? 'Product not found' : 'This product could not be loaded'}</h1>
        <Link className={cx(ui.btn, ui.primary)} to="/">
          Back to the shop
        </Link>
      </div>
    );
  }
  if (!product.data) {
    return <p className={ui.muted}>Loading…</p>;
  }
  const item = product.data;
  const department = departments.find((candidate) => candidate.slug === item.category);

  return (
    <>
      <nav className={ui.crumbs} aria-label="Breadcrumb">
        <Link to="/">Shop</Link>
        <Icon name="right" size={14} />
        {department && (
          <>
            <Link to={`/?category=${department.slug}`}>{department.name}</Link>
            <Icon name="right" size={14} />
          </>
        )}
        <span>{item.name}</span>
      </nav>

      <div className={styles.pdp}>
        {/* A product page per address: another product starts with its own first photo, color and quantity. */}
        <Gallery key={item.id} product={item} />
        <div className={styles.info}>
          <div className={ui.stack} style={{ gap: 8, justifyItems: 'start' }}>
            {item.badge && <Pill tone={item.badge === 'Sale' ? 'ok' : 'accent'}>{item.badge}</Pill>}
            <h1>{item.name}</h1>
            {item.ratingAverage !== null && (
              <a className={cx(ui.row, ui.muted, ui.small, styles.rating)} href="#reviews">
                <Stars value={item.ratingAverage} />
                {`${item.ratingAverage} · ${plural(item.ratingCount, 'review')}`}
              </a>
            )}
          </div>
          <div className={styles.price}>
            {formatMoney(item.priceCents)}
            {item.compareAtCents !== null && <s>{formatMoney(item.compareAtCents)}</s>}
          </div>
          <div className={styles.pay4}>
            <Icon name="calendar" />
            <span>
              or <b>{`4 interest-free payments ${payIn4(item.priceCents)}`}</b> with Pay in 4
            </span>
          </div>
          <p className={ui.muted}>{item.description}</p>
          <Buy key={item.id} product={item} />
          <ul className={styles.facts}>
            <li>
              {item.stock === 0
                ? <Pill dot>Sold out</Pill>
                : item.stock < LOW_STOCK
                  ? <Pill tone="warn" dot>{`Only ${item.stock} left`}</Pill>
                  : <Pill tone="ok" dot>In stock</Pill>}
              {item.stock > 0 && <span className={ui.muted}>Ships in 1 to 2 business days</span>}
            </li>
            <li>
              <Icon name="truck" />
              Free shipping on orders over $75
            </li>
            <li>
              <Icon name="undo" />
              Free returns within 30 days
            </li>
          </ul>
        </div>
      </div>

      <Reviews slug={slug} product={item} onPosted={product.reload} />
    </>
  );
}
