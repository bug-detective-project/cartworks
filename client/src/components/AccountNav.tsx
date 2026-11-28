import { NavLink } from 'react-router';
import { initials } from '../format.ts';
import { useAppSelector } from '../store/hooks.ts';
import styles from './AccountNav.module.css';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

/** The menu of the account screens: a column on the side, and a strip above the page on a phone. */
export function AccountNav() {
  const user = useAppSelector((state) => state.session.user);
  return (
    <nav className={cx(ui.card, styles.nav)} aria-label="Account">
      {user && (
        <div className={styles.who}>
          <span className={styles.avatar}>{initials(user.name)}</span>
          <span>
            <b>{user.name}</b>
            <br />
            <span className={cx(ui.muted, ui.small)}>{`Customer since ${user.joinedOn.slice(0, 4)}`}</span>
          </span>
        </div>
      )}
      <NavLink to="/orders">
        <Icon name="package" />
        Orders
      </NavLink>
      <NavLink to="/account">
        <Icon name="user" />
        Profile
      </NavLink>
    </nav>
  );
}
