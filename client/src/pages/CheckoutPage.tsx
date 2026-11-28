import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { listAddresses } from '../api/account.ts';
import { toCartLines, validateCoupon } from '../api/cart.ts';
import { ApiError } from '../api/http.ts';
import { createOrder } from '../api/orders.ts';
import type { Address } from '../api/types.ts';
import { forgetDraft, loadDraft, saveDraft } from '../checkoutDraft.ts';
import { AddressFields } from '../components/AddressFields.tsx';
import { CartNotices } from '../components/CartNotices.tsx';
import couponStyles from '../components/CouponField.module.css';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { OrderSummary } from '../components/OrderSummary.tsx';
import { Pill } from '../components/Pill.tsx';
import { TextField } from '../components/TextField.tsx';
import ui from '../components/ui.module.css';
import { formatMoney, formatShortDay } from '../format.ts';
import { shippingSchema } from '../forms/schemas.ts';
import type { ShippingValues } from '../forms/schemas.ts';
import { applyServerErrors } from '../forms/serverErrors.ts';
import { useQuote } from '../hooks/useQuote.ts';
import { useResource } from '../hooks/useResource.ts';
import { cleared, couponSet } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCartItems, selectCouponCode } from '../store/selectors.ts';
import { signedOut } from '../store/sessionSlice.ts';
import styles from './CheckoutPage.module.css';

const FIELDS = ['name', 'street', 'unit', 'city', 'state', 'zip'] as const;

const fromAddress = (address: Address) => ({ street: address.street, unit: address.unit ?? '', city: address.city, state: address.state, zip: address.zip });

export function CheckoutPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.session.user)!;
  const items = useAppSelector(selectCartItems);
  const couponCode = useAppSelector(selectCouponCode);
  const { quote, error: quoteError, reload: quoteAgain } = useQuote();
  const saved = useResource('addresses', listAddresses).data;
  const [draft] = useState(() => loadDraft(user.id));
  const [problem, setProblem] = useState<{ message: string; cart?: boolean }>();

  const [codeError, setCodeError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const applyCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const wanted = String(new FormData(event.currentTarget).get('code') ?? '').trim();
    if (wanted === '') {
      setCodeError('Enter a coupon code');
      return;
    }
    setSending(true);
    setCodeError(null);
    try {
      const accepted = await validateCoupon(wanted, toCartLines(items));
      dispatch(couponSet(accepted.code));
    } catch (reason) {
      setCodeError(reason instanceof ApiError ? (reason.fields.code ?? reason.message) : 'The coupon could not be checked. Try again.');
    } finally {
      setSending(false);
    }
  };
  const removeCoupon = () => {
    setCodeError(null);
    dispatch(couponSet(null));
  };
  const preferred = saved?.find((address) => address.isDefault) ?? saved?.[0];

  const { register, handleSubmit, setError, setValue, reset, control, formState } = useForm<ShippingValues>({
    resolver: zodResolver(shippingSchema),
    defaultValues: { name: user.name, street: '', unit: '', city: '', state: 'NC', zip: '', paymentPlan: 'full', ...draft },
  });
  const typed = useWatch({ control });
  const plan = typed.paymentPlan;
  // The list says what the fields hold: a saved address while they are exactly that address, "A new address" otherwise.
  const chosen = saved?.find((address) => Object.entries(fromAddress(address)).every(([field, value]) => (typed[field as keyof ShippingValues] ?? '') === value))?.id ?? '';

  // The default address fills the form once, unless something was already typed in this visit.
  useEffect(() => {
    if (preferred && !draft && !formState.isDirty) {
      reset({ name: user.name, paymentPlan: 'full', ...fromAddress(preferred) });
    }
    // Only when the saved addresses arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps, @eslint-react/exhaustive-deps
  }, [saved]);

  useEffect(() => {
    saveDraft(user.id, typed);
  }, [typed, user.id]);

  const chooseSaved = (id: number | '') => {
    const address = saved?.find((candidate) => candidate.id === id);
    // "A new address" starts from empty fields (the state stays: most orders go to the same one).
    const values = address ? fromAddress(address) : { street: '', unit: '', city: '', zip: '' };
    for (const [field, value] of Object.entries(values)) {
      setValue(field as keyof ShippingValues, value, { shouldDirty: true, shouldValidate: address !== undefined && formState.isSubmitted });
    }
  };

  if (items.length === 0) {
    return (
      <div className={ui.stack} style={{ justifyItems: 'start' }}>
        <h1>Checkout</h1>
        <p className={ui.muted}>Your cart is empty</p>
        <Link className={cx(ui.btn, ui.primary)} to="/">
          Continue shopping
        </Link>
      </div>
    );
  }

  const submit = handleSubmit(async ({ paymentPlan, unit, ...address }) => {
    setProblem(undefined);
    try {
      // The total on screen goes with the order: if a price changed meanwhile, the server refuses instead of charging another total.
      const order = await createOrder({ items: toCartLines(items), couponCode, paymentPlan, address: { ...address, unit: unit || null }, expectedTotalCents: quote?.totalCents });
      forgetDraft();
      await navigate(`/orders/${order.id}`, { state: { placed: true } });
      dispatch(cleared());
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        // The session ended while the form was open. The shop asks to sign in again and comes
        // back here: the cart is in the browser and the address typed is in the draft.
        dispatch(signedOut());
        return;
      }
      if (error instanceof ApiError && error.fields.couponCode) {
        dispatch(couponSet(null));
        setProblem({ message: `${error.fields.couponCode} It was removed from your order.` });
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        // The stock or a price changed: the summary shows the totals of now.
        quoteAgain();
      }
      const message = applyServerErrors(error, setError, FIELDS);
      if (message) {
        setProblem({ message, cart: error instanceof ApiError && error.fields.items !== undefined });
      }
    }
  });

  const first = quote?.installments[0];
  return (
    <>
      <div className={ui.pageTitle}>
        <h1>Checkout</h1>
        <Link className={ui.link} to="/cart">
          Back to cart
        </Link>
      </div>

      <div className={styles.columns}>
        <form id="checkout" className={ui.stack} onSubmit={(event) => void submit(event)} noValidate>
          <CartNotices />
          {problem && (
            <div className={cx(ui.notice, ui.danger)} role="alert">
              <Icon name="alert" />
              <span>
                {problem.message}{' '}
                {problem.cart && (
                  <Link className={ui.link} to="/cart">
                    Review your cart
                  </Link>
                )}
              </span>
            </div>
          )}

          <section className={cx(ui.card, ui.pad, ui.stack)} aria-labelledby="shipping-title">
            <h2 id="shipping-title">Shipping address</h2>
            <div className={ui.formGrid}>
              {saved && saved.length > 0 && (
                <div className={cx(ui.field, ui.col6)}>
                  <label htmlFor="saved-address">Saved address</label>
                  <select id="saved-address" value={chosen} onChange={(event) => chooseSaved(event.target.value === '' ? '' : Number(event.target.value))}>
                    <option value="">A new address</option>
                    {saved.map((address) => (
                      <option key={address.id} value={address.id}>{`${address.label} · ${address.street}`}</option>
                    ))}
                  </select>
                </div>
              )}
              <TextField className={ui.col6} label="Full name" autoComplete="name" registration={register('name')} error={formState.errors.name?.message} />
              <AddressFields register={register} errors={formState.errors} />
            </div>
          </section>

          <section className={cx(ui.card, ui.pad, ui.stack)} aria-labelledby="payment-title">
            <h2 id="payment-title">Payment</h2>
            <label className={cx(styles.choice, plan === 'full' && styles.on)}>
              <input type="radio" value="full" {...register('paymentPlan')} />
              <span>
                <b>Pay in full</b>
                <br />
                <span className={cx(ui.muted, ui.small)}>{quote ? `One payment of ${formatMoney(quote.totalCents)} today.` : 'One payment today.'}</span>
              </span>
            </label>
            <label className={cx(styles.choice, plan === 'pay_in_4' && styles.on)}>
              <input type="radio" value="pay_in_4" {...register('paymentPlan')} />
              <span>
                <b>Pay in 4</b> <Pill tone="accent">No interest</Pill>
                <br />
                <span className={cx(ui.muted, ui.small)}>Four payments, one every two weeks. The first is charged today.</span>
              </span>
            </label>
            {plan === 'pay_in_4' && quote && (
              <ol className={styles.schedule} aria-label="Pay in 4 schedule">
                {quote.installments.map((part) => (
                  <li key={part.sequence}>
                    <span className={cx(ui.muted, ui.small)}>{part.sequence === 1 ? 'Today' : formatShortDay(part.dueOn)}</span>
                    <b>{formatMoney(part.amountCents)}</b>
                  </li>
                ))}
              </ol>
            )}
            <fieldset className={styles.card}>
              <legend className={ui.label}>Card</legend>
              <div className={ui.formGrid}>
                <div className={cx(ui.field, ui.col6)}>
                  <label htmlFor="card-number">Card number</label>
                  <input id="card-number" inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" />
                </div>
                <div className={cx(ui.field, ui.col3)}>
                  <label htmlFor="card-expires">Expires</label>
                  <input id="card-expires" autoComplete="off" placeholder="08 / 29" />
                </div>
                <div className={cx(ui.field, ui.col3)}>
                  <label htmlFor="card-code">Security code</label>
                  <input id="card-code" inputMode="numeric" autoComplete="off" placeholder="123" />
                </div>
              </div>
              <p className={cx(ui.muted, ui.small, ui.row)} style={{ gap: 6 }}>
                <Icon name="shield" size={16} />
                This is a practice store: no card is ever charged, and these three fields are sent nowhere.
              </p>
            </fieldset>
          </section>
        </form>

        <aside className={cx(ui.card, ui.pad, ui.stack, styles.summary)} aria-label="Order summary">
          <h2>Order summary</h2>
          {quote && (
            <ul className={ui.stack} style={{ gap: 12 }}>
              {quote.lines.map((line) => (
                <li key={`${line.productId}:${line.color ?? ''}`} className={ui.mini}>
                  <span className={ui.thumb}>
                    <img src={line.image} alt="" />
                  </span>
                  <span>
                    <b>{line.name}</b>
                    <br />
                    <span className={ui.muted}>{line.color ? `${line.color} · Qty ${line.quantity}` : `Qty ${line.quantity}`}</span>
                  </span>
                  <b>{formatMoney(line.lineTotalCents)}</b>
                </li>
              ))}
            </ul>
          )}
          <hr className={ui.divider} />
          {couponCode
            ? (
                <div className={ui.stack} style={{ gap: 8 }}>
                  <span className={ui.label}>Coupon code</span>
                  <div className={couponStyles.applied}>
                    <span className={ui.row} style={{ gap: 8 }}>
                      <Icon name="tag" />
                      <span>{quote?.coupon?.description ? `${couponCode} · ${quote.coupon.description}` : couponCode}</span>
                    </span>
                    <button type="button" className={cx(ui.btn, ui.ghost, ui.sm)} aria-label="Remove coupon" onClick={removeCoupon}>
                      Remove
                    </button>
                  </div>
                </div>
              )
            : (
                <form className={cx(ui.field, codeError && ui.invalid)} onSubmit={(event) => void applyCoupon(event)} noValidate>
                  <label htmlFor="checkout-coupon">Coupon code</label>
                  <div className={couponStyles.row}>
                    <input id="checkout-coupon" name="code" placeholder="Enter code" autoComplete="off" aria-invalid={codeError ? true : undefined} aria-describedby={codeError ? 'checkout-coupon-error' : undefined} />
                    <button type="submit" className={ui.btn} disabled={sending}>
                      Apply
                    </button>
                  </div>
                  {codeError && (
                    <span id="checkout-coupon-error" className={ui.error} role="alert">
                      <Icon name="alert" size={15} />
                      {codeError}
                    </span>
                  )}
                </form>
              )}
          <OrderSummary quote={quote} error={quoteError} taxLabel="Tax" />
          {plan === 'pay_in_4' && first && (
            <div className={cx(ui.row, ui.between)}>
              <span className={ui.muted}>Due today</span>
              <b>{formatMoney(first.amountCents)}</b>
            </div>
          )}
          <button type="submit" form="checkout" className={cx(ui.btn, ui.primary, ui.lg, ui.block)} disabled={formState.isSubmitting}>
            <Icon name="lock" />
            Place order
          </button>
        </aside>
      </div>
    </>
  );
}
