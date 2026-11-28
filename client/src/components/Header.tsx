import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { listCategories } from '../api/catalog.ts';
import { firstName, initials, plural } from '../format.ts';
import { useResource } from '../hooks/useResource.ts';
import { useAppSelector } from '../store/hooks.ts';
import { selectCartItems } from '../store/selectors.ts';
import { CartDrawer } from './CartDrawer.tsx';
import { Icon } from './Icon.tsx';
import styles from './Layout.module.css';
import ui from './ui.module.css';

function Search({ onSearch }: { onSearch: (words: string) => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(String(new FormData(event.currentTarget).get('q') ?? '').trim());
  };
  return (
    <form className={styles.search} role="search" onSubmit={submit}>
      <Icon name="search" />
      <input type="search" name="q" aria-label="Search products" placeholder="Search products" />
    </form>
  );
}

export function Header() {
  const user = useAppSelector((state) => state.session.user);
  // The badge of the cart button: what the cart holds.
  const count = useAppSelector(selectCartItems).length;
  const departments = useResource('categories', listCategories).data ?? [];
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  // The menu and the drawer remember where they were opened: following a link closes them.
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const [drawerAt, setDrawerAt] = useState<string | null>(null);
  const menuOpen = menuAt === location.key;
  const drawerOpen = drawerAt === location.key;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuAt(null);
        menuButtonRef.current?.focus();
      }
    };
    // A click anywhere but the menu and its button closes it.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !menuButtonRef.current?.contains(target)) {
        setMenuAt(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen]);

  const onShop = location.pathname === '/';
  const category = onShop ? params.get('category') : null;
  const links = [
    { name: 'Shop all', to: '/', current: onShop && !category },
    ...departments.map((department) => ({ name: department.name, to: `/?category=${department.slug}`, current: category === department.slug })),
  ];
  const search = (words: string) => navigate(words ? `/?q=${encodeURIComponent(words)}` : '/');
  const team = user?.role === 'staff' || user?.role === 'owner';

  return (
    <>
      <div className={styles.announce}>Free shipping on orders over $75 · Pay in 4 interest-free payments</div>
      <header className={styles.header}>
        <div className={`${styles.wrap} ${styles.bar}`}>
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuAt(menuOpen ? null : location.key)}
          >
            <Icon name={menuOpen ? 'x' : 'menu'} size={20} />
          </button>
          <Link className={styles.logo} to="/">
            <span className={styles.mark}>
              <Icon name="leaf" />
            </span>
            Alder &amp; Finch
          </Link>
          <nav className={styles.nav} aria-label="Departments">
            {links.map((link) => (
              <Link key={link.to} to={link.to} aria-current={link.current ? 'page' : undefined}>
                {link.name}
              </Link>
            ))}
          </nav>
          <Search onSearch={search} />
          <div className={styles.actions}>
            {team && (
              <Link className={styles.account} to="/admin" aria-label="Store admin">
                <Icon name="store" />
                Admin
              </Link>
            )}
            {user
              ? (
                  <Link className={styles.account} to="/orders" aria-label={`Your account, ${firstName(user.name)}`}>
                    <span className={styles.avatar}>{initials(user.name)}</span>
                    {firstName(user.name)}
                  </Link>
                )
              : (
                  <Link className={styles.account} to="/signin">
                    <Icon name="user" />
                    Sign in
                  </Link>
                )}
            <button type="button" className={styles.cart} aria-label={`Cart, ${plural(count, 'item')}`} aria-haspopup="dialog" onClick={() => setDrawerAt(location.key)}>
              <Icon name="cart" />
              <span className={styles.cartText}>Cart</span>
              <span className={styles.count}>{count}</span>
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav ref={menuRef} id="mobile-menu" className={styles.mobileMenu} aria-label="Menu">
            <Search onSearch={search} />
            {links.map((link) => (
              <Link key={link.to} to={link.to}>
                {link.name}
              </Link>
            ))}
            {user
              ? (
                  <>
                    <Link to="/orders">
                      <Icon name="package" />
                      My orders
                    </Link>
                    <Link to="/account">
                      <Icon name="user" />
                      Profile and addresses
                    </Link>
                    {team && (
                      <Link to="/admin">
                        <Icon name="store" />
                        Store admin
                      </Link>
                    )}
                  </>
                )
              : (
                  <Link to="/signin">
                    <Icon name="user" />
                    Sign in or create an account
                  </Link>
                )}
          </nav>
        )}
      </header>
      {drawerOpen && <CartDrawer onClose={() => setDrawerAt(null)} />}
      <span className={ui.sr} aria-live="polite">{`${plural(count, 'item')} in your cart`}</span>
    </>
  );
}
