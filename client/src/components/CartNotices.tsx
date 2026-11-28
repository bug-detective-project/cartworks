import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { dismissed } from '../store/noticesSlice.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

/** What the shop changed in the cart on its own (a price, a coupon), until the customer dismisses it. */
export function CartNotices() {
  const dispatch = useAppDispatch();
  const notices = useAppSelector((state) => state.notices);
  if (notices.length === 0) {
    return null;
  }
  return (
    <div className={cx(ui.notice, ui.warn)} role="status">
      <Icon name="alert" />
      <span style={{ flex: 1 }}>
        {notices.map((notice) => (
          <span key={notice} style={{ display: 'block' }}>
            {notice}
          </span>
        ))}
      </span>
      <button type="button" className={cx(ui.btn, ui.ghost, ui.sm)} onClick={() => dispatch(dismissed())}>
        Dismiss
      </button>
    </div>
  );
}
