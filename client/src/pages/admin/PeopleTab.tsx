import { useState } from 'react';
import { listUsers, updateRole } from '../../api/admin.ts';
import { ApiError } from '../../api/http.ts';
import type { Role, User } from '../../api/types.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { DataTable } from '../../components/DataTable.tsx';
import type { Column } from '../../components/DataTable.tsx';
import { cx } from '../../components/cx.ts';
import { Icon } from '../../components/Icon.tsx';
import { Pill } from '../../components/Pill.tsx';
import ui from '../../components/ui.module.css';
import { formatShortDay, initials } from '../../format.ts';
import { useResource } from '../../hooks/useResource.ts';
import { useAppSelector } from '../../store/hooks.ts';
import styles from './admin.module.css';

const ROLES: [Role, string, string][] = [
  ['owner', 'Owner', 'An owner manages everything, people included.'],
  ['staff', 'Staff', 'Staff can see every order and change products, prices and coupons.'],
  ['customer', 'Customer', 'A customer only sees their own account and orders.'],
];

export function PeopleTab() {
  const me = useAppSelector((state) => state.session.user)!;
  const people = useResource('admin:users', listUsers, { keepPrevious: true });
  /** A change of role waiting for the owner to confirm it. */
  const [asking, setAsking] = useState<{ person: User; role: Role } | null>(null);
  const [problem, setProblem] = useState<string>();

  const confirm = async () => {
    if (!asking) {
      return;
    }
    const { person, role } = asking;
    setAsking(null);
    setProblem(undefined);
    try {
      await updateRole(person.id, role);
    } catch (error) {
      setProblem(error instanceof ApiError ? (error.fields.role ?? error.message) : 'The role could not be changed. Try again.');
    }
    people.reload();
  };

  const columns: Column<User>[] = [
    {
      header: 'Person',
      cell: (person) => (
        <span className={styles.product}>
          <span className={styles.avatar}>{initials(person.name)}</span>
          <span>
            {person.name}
            {person.id === me.id && <span className={cx(ui.muted, ui.small)}> (you)</span>}
          </span>
        </span>
      ),
    },
    { header: 'Email', cell: (person) => person.email },
    { header: 'Joined', cell: (person) => `${formatShortDay(person.joinedOn)}, ${person.joinedOn.slice(0, 4)}` },
    {
      header: 'Role',
      // Nobody changes their own role: an owner who gave it away could leave the shop with no owner.
      cell: (person) =>
        person.id === me.id
          ? <Pill tone="accent">{ROLES.find(([role]) => role === person.role)![1]}</Pill>
          : (
              <select aria-label={`Role of ${person.name}`} value={person.role} onChange={(event) => setAsking({ person, role: event.target.value as Role })}>
                {ROLES.map(([role, name]) => (
                  <option key={role} value={role}>
                    {name}
                  </option>
                ))}
              </select>
            ),
    },
  ];

  return (
    <>
      <p className={ui.notice} style={{ marginBottom: 16 }}>
        <Icon name="shield" />
        <span>
          <b>Owner</b> manages everything, people included. <b>Staff</b> handles orders, products and coupons. <b>Customer</b> only sees their own account.
        </span>
      </p>
      {problem && (
        <p className={cx(ui.notice, ui.danger)} role="alert" style={{ marginBottom: 16 }}>
          {problem}
        </p>
      )}
      {people.error && <p role="alert">The people could not be loaded.</p>}
      {people.data && <DataTable label="People" columns={columns} rows={people.data} rowKey={(person) => person.id} />}

      {asking && (
        <ConfirmDialog title={`Make ${asking.person.name} ${asking.role}?`} confirmLabel="Change role" icon="users" onCancel={() => setAsking(null)} onConfirm={() => void confirm()}>
          {ROLES.find(([role]) => role === asking.role)![2]}
        </ConfirmDialog>
      )}
    </>
  );
}
