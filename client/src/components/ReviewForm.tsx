import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { createReview } from '../api/catalog.ts';
import { ApiError } from '../api/http.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

const RATINGS = [5, 4, 3, 2, 1];

/** Writes a review of a product. The text goes to the server exactly as typed. */
export function ReviewForm({ slug, onPosted }: { slug: string; onPosted: () => void }) {
  const id = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get('title') ?? '').trim();
    const body = String(data.get('body') ?? '');
    const missing = { ...(title === '' && { title: 'Give your review a title' }), ...(body.trim() === '' && { body: 'Write a few words about the product' }) };
    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      return;
    }
    setSending(true);
    setErrors({});
    try {
      await createReview(slug, { rating: Number(data.get('rating')), title, body });
      form.reset();
      onPosted();
    } catch (problem) {
      setErrors(problem instanceof ApiError && Object.keys(problem.fields).length > 0 ? problem.fields : { form: 'Your review could not be posted. Try again.' });
    } finally {
      setSending(false);
    }
  };

  const error = (field: string) =>
    errors[field] && (
      <span id={`${id}-${field}-error`} className={ui.error}>
        <Icon name="alert" size={15} />
        {errors[field]}
      </span>
    );
  const described = (field: string) => ({ 'aria-invalid': errors[field] ? true : undefined, 'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined }) as const;

  return (
    <form className={ui.stack} onSubmit={(event) => void submit(event)} noValidate>
      <h3>Write a review</h3>
      <div className={ui.field}>
        <label htmlFor={`${id}-rating`}>Rating</label>
        <select id={`${id}-rating`} name="rating" defaultValue="5">
          {RATINGS.map((rating) => (
            <option key={rating} value={rating}>{`${rating} star${rating === 1 ? '' : 's'}`}</option>
          ))}
        </select>
      </div>
      <div className={cx(ui.field, errors.title && ui.invalid)}>
        <label htmlFor={`${id}-title`}>Title</label>
        <input id={`${id}-title`} name="title" maxLength={120} {...described('title')} />
        {error('title')}
      </div>
      <div className={cx(ui.field, errors.body && ui.invalid)}>
        <label htmlFor={`${id}-body`}>Your review</label>
        <textarea id={`${id}-body`} name="body" maxLength={2000} placeholder="What did you cook in it?" {...described('body')} />
        {error('body')}
      </div>
      {errors.form && (
        <p className={cx(ui.notice, ui.danger)} role="alert">
          {errors.form}
        </p>
      )}
      <button type="submit" className={cx(ui.btn, ui.primary)} disabled={sending}>
        <Icon name="pencil" />
        Post review
      </button>
    </form>
  );
}
