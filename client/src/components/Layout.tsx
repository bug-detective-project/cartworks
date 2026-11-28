import { Outlet } from 'react-router';
import { Footer } from './Footer.tsx';
import { Header } from './Header.tsx';
import styles from './Layout.module.css';

/** The frame of every screen: the announcement, the header, the page and the footer. */
export function Layout() {
  return (
    <>
      <a className={styles.skip} href="#content">
        Skip to content
      </a>
      <Header />
      <main id="content" className={`${styles.wrap} ${styles.main}`}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
