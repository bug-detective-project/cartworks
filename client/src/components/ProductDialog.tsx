import { useState } from 'react';
import type { FormEvent } from 'react';
import { createProduct, updateProduct } from '../api/admin.ts';
import { ApiError } from '../api/http.ts';
import type { AdminProduct, Category } from '../api/types.ts';
import { useDialog } from '../hooks/useDialog.ts';
import { moneyInput, parseMoney } from '../money.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

interface Props {
  /** The product being edited; null to add one. */
  product: AdminProduct | null;
  departments: Category[];
  onClose: () => void;
  onSaved: () => void;
}

/** The fields this form shows; a refusal about any other goes in the form's notice. */
const FIELDS = ['name', 'description', 'priceCents', 'stock', 'categoryId'];

/** Adds a product or changes one. The price is typed in dollars and sent in cents. */
export function ProductDialog({ product, departments, onClose, onSaved }: Props) {
  const dialogRef = useDialog<HTMLFormElement>(onClose);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const title = product ? 'Edit product' : 'New product';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const description = String(data.get('description')).trim();
    const priceCents = parseMoney(String(data.get('price')));
    const stock = Number(data.get('stock'));
    const found: Record<string, string> = {};
    if (name === '') {
      found.name = 'Enter the name of the product';
    }
    if (description === '') {
      found.description = 'Describe the product in a sentence or two';
    }
    if (priceCents === undefined || priceCents < 1) {
      found.priceCents = 'Enter an amount like 129.00';
    }
    if (String(data.get('stock')).trim() === '' || !Number.isInteger(stock) || stock < 0) {
      found.stock = 'Enter how many units there are';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    const body = { name, description, priceCents: priceCents!, stock, categoryId: Number(data.get('categoryId')), active: data.get('active') === 'on' };
    // An edit sends only what was changed. The list this dialog was opened from may be older than
    // the shop (an order took stock meanwhile): sending every field back would undo that.
    const changes = product && Object.fromEntries(Object.entries(body).filter(([key, value]) => product[key as keyof typeof body] !== value));
    if (changes && Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    setSending(true);
    try {
      await (product ? updateProduct(product.id, changes!) : createProduct(body));
      onSaved();
    } catch (error) {
      const refused = error instanceof ApiError ? error.fields : {};
      // What the server says about something this form has no field for goes above the buttons.
      const elsewhere = Object.entries(refused).filter(([key]) => !FIELDS.includes(key));
      const form = elsewhere.length > 0 ? elsewhere.map(([, message]) => message).join(' ') : Object.keys(refused).length > 0 ? undefined : error instanceof ApiError ? error.message : 'The product could not be saved. Try again.';
      setErrors({ ...Object.fromEntries(Object.entries(refused).filter(([key]) => FIELDS.includes(key))), ...(form && { form }) });
      setSending(false);
    }
  };

  const field = (name: string) => ({ 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': errors[name] ? `product-${name}-error` : undefined }) as const;
  const error = (name: string) =>
    errors[name] && (
      <span id={`product-${name}-error`} className={ui.error}>
        <Icon name="alert" size={15} />
        {errors[name]}
      </span>
    );

  return (
    <>
      <div className={ui.scrim} onClick={onClose} />
      <form ref={dialogRef} className={ui.dialog} role="dialog" aria-modal="true" aria-label={title} onSubmit={(event) => void submit(event)} noValidate>
        <h2>{title}</h2>
        <div className={cx(ui.field, errors.name && ui.invalid)}>
          <label htmlFor="product-name">Name</label>
          <input id="product-name" name="name" defaultValue={product?.name} maxLength={120} {...field('name')} />
          {error('name')}
        </div>
        <div className={cx(ui.field, errors.description && ui.invalid)}>
          <label htmlFor="product-description">Description</label>
          <textarea id="product-description" name="description" defaultValue={product?.description} maxLength={2000} {...field('description')} />
          {error('description')}
        </div>
        <div className={ui.formGrid}>
          <div className={cx(ui.field, ui.col2, errors.priceCents && ui.invalid)}>
            <label htmlFor="product-price">Price</label>
            <input id="product-price" name="price" inputMode="decimal" defaultValue={product ? moneyInput(product.priceCents) : ''} placeholder="129.00" {...field('priceCents')} />
            {error('priceCents')}
          </div>
          <div className={cx(ui.field, ui.col2, errors.stock && ui.invalid)}>
            <label htmlFor="product-stock">Stock</label>
            <input id="product-stock" name="stock" type="number" min={0} step={1} defaultValue={product?.stock} {...field('stock')} />
            {error('stock')}
          </div>
          <div className={cx(ui.field, ui.col2, errors.categoryId && ui.invalid)}>
            <label htmlFor="product-category">Department</label>
            <select id="product-category" name="categoryId" defaultValue={product?.categoryId ?? departments[0]?.id}>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
            {error('categoryId')}
          </div>
        </div>
        <label className={ui.row}>
          <input type="checkbox" name="active" defaultChecked={product?.active ?? true} />
          Show in the shop
        </label>
        {product && (
          <p className={ui.notice}>
            <Icon name="alert" />
            <span>A new price or stock shows in the shop as soon as you save.</span>
          </p>
        )}
        {errors.form && (
          <p className={cx(ui.notice, ui.danger)} role="alert">
            {errors.form}
          </p>
        )}
        <div className={ui.dialogActions}>
          <button type="button" className={ui.btn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={cx(ui.btn, ui.primary)} disabled={sending}>
            <Icon name="check" />
            Save product
          </button>
        </div>
      </form>
    </>
  );
}
