import { Icon } from './Icon.tsx';
import styles from './Layout.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerInner}`}>
        <span>© 2026 Alder &amp; Finch · Kitchen and home goods · Asheville, North Carolina</span>
        <span className={styles.perks}>
          <span>
            <Icon name="truck" />
            Free shipping over $75
          </span>
          <span>
            <Icon name="undo" />
            30-day returns
          </span>
          <span>
            <Icon name="shield" />
            Secure checkout
          </span>
        </span>
      </div>
    </footer>
  );
}
