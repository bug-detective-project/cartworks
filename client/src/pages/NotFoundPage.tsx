import { Link } from 'react-router';
import ui from '../components/ui.module.css';

export function NotFoundPage() {
  return (
    <div className={ui.stack} style={{ justifyItems: 'start' }}>
      <h1>Page not found</h1>
      <p className={ui.muted}>There is nothing at this address.</p>
      <Link className={`${ui.btn} ${ui.primary}`} to="/">
        Back to the shop
      </Link>
    </div>
  );
}
