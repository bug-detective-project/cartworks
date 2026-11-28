import { useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../api/http.ts';
import { requestReturn } from '../api/orders.ts';
import type { Order } from '../api/types.ts';
import { useDialog } from '../hooks/useDialog.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import { QuantityStepper } from './QuantityStepper.tsx';
import styles from './ReturnDialog.module.css';
import ui from './ui.module.css';

const REASONS = ['Arrived damaged', 'Not what I expected', 'Ordered by mistake'];

/** Chooses what goes back from a delivered order. The shop works out the refund; the customer sees it on the order afterwards. */
export function ReturnDialog({ order, onClose, onRequested }: { order: Order; onClose: () => void; onRequested: () => void }) {
  const dialogRef = useDialog<HTMLFormElement>(onClose);
  const returnable = order.items.filter((item) => item.returnableQuantity > 0);
  /** How many units of each chosen line go back. */
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const [problem, setProblem] = useState<string>();
  const [sending, setSending] = useState(false);

  const toggle = (id: number) =>
    setChosen((current) => {
      const { [id]: was, ...rest } = current;
      return was === undefined ? { ...current, [id]: 1 } : rest;
    });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const items = Object.entries(chosen).map(([orderItemId, quantity]) => ({ orderItemId: Number(orderItemId), quantity }));
    if (items.length === 0) {
      setProblem('Choose at least one item');
      return;
    }
    setSending(true);
    setProblem(undefined);
    try {
      await requestReturn(order.id, { items, reason: String(new FormData(event.currentTarget).get('reason')) });
      onRequested();
    } catch (error) {
      setProblem(error instanceof ApiError ? (error.fields.items ?? error.message) : 'The return could not be requested. Try again.');
      setSending(false);
    }
  };

  return (
    <>
      <div className={ui.scrim} onClick={onClose} />
      <form ref={dialogRef} className={ui.dialog} role="dialog" aria-modal="true" aria-label="Request a return" onSubmit={(event) => void submit(event)}>
        <div className={ui.stack} style={{ gap: 4 }}>
          <h2>Request a return</h2>
          <p className={ui.muted}>Returns are free within 30 days of delivery. Choose what goes back.</p>
        </div>
        {returnable.map((item) => {
          const quantity = chosen[item.id];
          return (
            <div key={item.id} className={cx(styles.choice, quantity !== undefined && styles.on)}>
              <label>
                <input type="checkbox" checked={quantity !== undefined} onChange={() => toggle(item.id)} />
                <span>
                  <b>{item.name}</b>
                  <br />
                  <span className={cx(ui.muted, ui.small)}>{`${item.color ? `${item.color} · ` : ''}${item.returnableQuantity} to return`}</span>
                </span>
              </label>
              {quantity !== undefined && item.returnableQuantity > 1 && (
                <QuantityStepper small value={quantity} max={item.returnableQuantity} label={`Quantity of ${item.name} to return`} onChange={(value) => setChosen((current) => ({ ...current, [item.id]: value }))} />
              )}
            </div>
          );
        })}
        <div className={ui.field}>
          <label htmlFor="return-reason">Reason</label>
          <select id="return-reason" name="reason">
            {REASONS.map((reason) => (
              <option key={reason}>{reason}</option>
            ))}
          </select>
        </div>
        {problem && (
          <p className={cx(ui.notice, ui.danger)} role="alert">
            <Icon name="alert" />
            <span>{problem}</span>
          </p>
        )}
        <div className={ui.dialogActions}>
          <button type="button" className={ui.btn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={cx(ui.btn, ui.primary)} disabled={sending}>
            <Icon name="undo" />
            Request return
          </button>
        </div>
      </form>
    </>
  );
}
