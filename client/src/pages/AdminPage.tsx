import { Link, useParams } from 'react-router';
import { Icon } from '../components/Icon.tsx';
import type { IconName } from '../components/Icon.tsx';
import ui from '../components/ui.module.css';
import { useAppSelector } from '../store/hooks.ts';
import { CouponsTab } from './admin/CouponsTab.tsx';
import { OrdersTab } from './admin/OrdersTab.tsx';
import { PeopleTab } from './admin/PeopleTab.tsx';
import { ProductsTab } from './admin/ProductsTab.tsx';
import styles from './admin/admin.module.css';
import { NotFoundPage } from './NotFoundPage.tsx';

const TABS: { id: string; name: string; icon: IconName; ownerOnly?: boolean; screen: () => React.ReactNode }[] = [
  { id: 'orders', name: 'Orders', icon: 'package', screen: () => <OrdersTab /> },
  { id: 'products', name: 'Products', icon: 'store', screen: () => <ProductsTab /> },
  { id: 'coupons', name: 'Coupons', icon: 'tag', screen: () => <CouponsTab /> },
  { id: 'people', name: 'People and roles', icon: 'users', ownerOnly: true, screen: () => <PeopleTab /> },
];

/** The store admin, for the shop's team. People and roles is the owner's alone: to staff the tab and its address do not exist. */
export function AdminPage() {
  const user = useAppSelector((state) => state.session.user)!;
  const { tab = 'orders' } = useParams();
  const tabs = TABS.filter((candidate) => !candidate.ownerOnly || user.role === 'owner');
  const current = tabs.find((candidate) => candidate.id === tab);
  if (!current) {
    return <NotFoundPage />;
  }

  return (
    <>
      <div className={ui.pageTitle}>
        <div>
          <div className={ui.row} style={{ gap: 10 }}>
            <h1>Store admin</h1>
            <span className={styles.badge}>{user.role === 'owner' ? 'Owner' : 'Staff'}</span>
          </div>
          <p className={ui.muted}>{`Signed in as ${user.name}`}</p>
        </div>
      </div>
      <nav className={styles.tabs} aria-label="Store admin">
        {tabs.map((candidate) => (
          // The current tab is marked here and not by the router: "Orders" is also the address without a tab.
          <Link key={candidate.id} to={`/admin/${candidate.id}`} aria-current={candidate.id === current.id ? 'page' : undefined}>
            <Icon name={candidate.icon} />
            {candidate.name}
          </Link>
        ))}
      </nav>
      {current.screen()}
    </>
  );
}
