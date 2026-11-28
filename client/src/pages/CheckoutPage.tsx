import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { listAddresses } from '../api/account.ts';
import { toCartLines } from '../api/cart.ts';
import { ApiError } from '../api/http.ts';
import { createOrder } from '../api/orders.ts';
import type { Address } from '../api/types.ts';
import { forgetDraft, loadDraft, saveDraft } from '../checkoutDraft.ts';
import { CartNotices } from '../components/CartNotices.tsx';
import { CouponField } from '../components/CouponField.tsx';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { OrderSummary } from '../components/OrderSummary.tsx';
import { Pill } from '../components/Pill.tsx';
import { TextField } from '../components/TextField.tsx';
import ui from '../components/ui.module.css';
import { formatMoney, formatShortDay } from '../format.ts';
import { STATES, shippingSchema } from '../forms/schemas.ts';
import type { ShippingValues } from '../forms/schemas.ts';
import { useQuote } from '../hooks/useQuote.ts';
import { useResource } from '../hooks/useResource.ts';
import { cleared, couponSet } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCartItems, selectCouponCode } from '../store/selectors.ts';
import { signedOut } from '../store/sessionSlice.ts';
import styles from './CheckoutPage.module.css';

const fromAddress = (address: Address) => ({ street: address.street, unit: address.unit ?? '', city: address.city, state: address.state, zipCode: address.zip });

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
  const preferred = saved?.find((address) => address.isDefault) ?? saved?.[0];

  const { register, handleSubmit, setError, setValue, reset, control, formState } = useForm<ShippingValues>({
    resolver: zodResolver(shippingSchema),
    defaultValues: { name: user.name, street: '', unit: '', city: '', state: 'NC', zipCode: '', paymentPlan: 'full', ...draft },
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
    const values = address ? fromAddress(address) : { street: '', unit: '', city: '', zipCode: '' };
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

  const submit = handleSubmit(async ({ paymentPlan, unit, zipCode, ...address }) => {
    setProblem(undefined);
    try {
      // The total on screen goes with the order: if a price changed meanwhile, the server refuses instead of charging another total.
      const order = await createOrder({ items: toCartLines(items), couponCode, paymentPlan, address: { ...address, unit: unit || null, zip: zipCode }, expectedTotalCents: quote?.totalCents });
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
      if (!(error instanceof ApiError)) {
        setProblem({ message: 'Something went wrong. Check your connection and try again.' });
        return;
      }
      if (error.fields.items !== undefined) {
        setProblem({ message: error.fields.items, cart: true });
        return;
      }
      // The server names each field it refused: the form marks it.
      const refused = Object.entries(error.fields);
      for (const [field, message] of refused) {
        setError(field as keyof ShippingValues, { type: 'server', message });
      }
      if (refused.length === 0) {
        setProblem({ message: error.message });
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
              <TextField className={ui.col4} label="Street address" autoComplete="address-line1" registration={register('street')} error={formState.errors.street?.message} />
              <TextField className={ui.col2} label="Apt, suite" autoComplete="address-line2" registration={register('unit')} error={formState.errors.unit?.message} />
              <TextField className={ui.col2} label="City" autoComplete="address-level2" registration={register('city')} error={formState.errors.city?.message} />
              <div className={cx(ui.field, ui.col2, formState.errors.state && ui.invalid)}>
                <label htmlFor="shipping-state">State</label>
                <select id="shipping-state" autoComplete="address-level1" {...register('state')}>
                  {STATES.map((state) => (
                    <option key={state}>{state}</option>
                  ))}
                </select>
              </div>
              <TextField className={ui.col2} label="ZIP code" inputMode="numeric" autoComplete="postal-code" registration={register('zipCode')} error={formState.errors.zipCode?.message} />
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
          <CouponField description={quote?.coupon?.description} />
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
