import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { changePassword, createAddress, deleteAddress, listAddresses, updateAddress, updateMe } from '../api/account.ts';
import { signOut } from '../api/auth.ts';
import type { Address } from '../api/types.ts';
import { forgetDraft } from '../checkoutDraft.ts';
import { AccountNav } from '../components/AccountNav.tsx';
import nav from '../components/AccountNav.module.css';
import { AddressFields } from '../components/AddressFields.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { Pill } from '../components/Pill.tsx';
import { TextField } from '../components/TextField.tsx';
import ui from '../components/ui.module.css';
import { addressSchema, passwordSchema, profileSchema } from '../forms/schemas.ts';
import type { AddressValues, PasswordValues, ProfileValues } from '../forms/schemas.ts';
import { applyServerErrors } from '../forms/serverErrors.ts';
import { useDialog } from '../hooks/useDialog.ts';
import { useResource } from '../hooks/useResource.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { signedIn, signedOut } from '../store/sessionSlice.ts';
import styles from './AccountPage.module.css';

const ROLE_NAME = { customer: 'Customer', staff: 'Staff', owner: 'Owner' } as const;

function Saved({ children }: { children: string | undefined }) {
  return <div role="status">{children && <p className={cx(ui.notice, ui.ok)}>{children}</p>}</div>;
}

function Problem({ children }: { children: string | undefined }) {
  return children
    ? (
        <p className={cx(ui.notice, ui.danger)} role="alert">
          <Icon name="alert" />
          <span>{children}</span>
        </p>
      )
    : null;
}

function Details() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.session.user)!;
  const [saved, setSaved] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, email: user.email, phone: user.phone ?? '' },
  });

  const submit = handleSubmit(async (values) => {
    setSaved(undefined);
    setProblem(undefined);
    try {
      // Name, email and phone: the only things an account changes about itself.
      dispatch(signedIn(await updateMe({ name: values.name, email: values.email, phone: values.phone || null })));
      setSaved('Your details were saved.');
    } catch (error) {
      setProblem(applyServerErrors(error, setError, ['name', 'email', 'phone']));
    }
  });

  return (
    <form className={cx(ui.card, ui.pad, ui.stack)} aria-label="Your details" onSubmit={(event) => void submit(event)} noValidate>
      <h2>Your details</h2>
      <Problem>{problem}</Problem>
      <div className={ui.formGrid}>
        <TextField className={ui.col3} label="Full name" autoComplete="name" registration={register('name')} error={formState.errors.name?.message} />
        <TextField className={ui.col3} label="Email" type="email" autoComplete="email" registration={register('email')} error={formState.errors.email?.message} />
        <TextField className={ui.col3} label="Phone" type="tel" autoComplete="tel" registration={register('phone')} error={formState.errors.phone?.message} />
        {/* Shown, never asked: the role of an account is the owner's to change, in the store admin. */}
        <div className={cx(ui.field, ui.col3)}>
          <span className={ui.label}>Account type</span>
          <div className={cx(ui.row, ui.wrapRow, styles.type)}>
            <Pill>{ROLE_NAME[user.role]}</Pill>
            <span className={cx(ui.muted, ui.small)}>Only the store owner changes this.</span>
          </div>
        </div>
      </div>
      <Saved>{saved}</Saved>
      <div>
        <button type="submit" className={cx(ui.btn, ui.primary)} disabled={formState.isSubmitting}>
          <Icon name="check" />
          Save changes
        </button>
      </div>
    </form>
  );
}

function AddressDialog({ address, onClose, onSaved }: { address: Address | null; onClose: () => void; onSaved: () => void }) {
  const dialogRef = useDialog<HTMLFormElement>(onClose);
  const [problem, setProblem] = useState<string>();
  const title = address ? 'Edit address' : 'Add address';
  const { register, handleSubmit, setError, formState } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: address
      ? { label: address.label, street: address.street, unit: address.unit ?? '', city: address.city, state: address.state, zip: address.zip, isDefault: address.isDefault }
      : { label: '', street: '', unit: '', city: '', state: 'NC', zip: '', isDefault: false },
  });

  const submit = handleSubmit(async ({ unit, ...values }) => {
    setProblem(undefined);
    const body = { ...values, unit: unit || null };
    try {
      await (address ? updateAddress(address.id, body) : createAddress(body));
      onSaved();
    } catch (error) {
      setProblem(applyServerErrors(error, setError, ['label', 'street', 'unit', 'city', 'state', 'zip']));
    }
  });

  return (
    <>
      <div className={ui.scrim} onClick={onClose} />
      <form ref={dialogRef} className={ui.dialog} role="dialog" aria-modal="true" aria-label={title} onSubmit={(event) => void submit(event)} noValidate>
        <h2>{title}</h2>
        <Problem>{problem}</Problem>
        <div className={ui.formGrid}>
          <TextField className={ui.col6} label="Label" placeholder="Home, Work…" registration={register('label')} error={formState.errors.label?.message} />
          <AddressFields register={register} errors={formState.errors} />
        </div>
        <label className={ui.row}>
          <input type="checkbox" {...register('isDefault')} />
          Use as my default address
        </label>
        <div className={ui.dialogActions}>
          <button type="button" className={ui.btn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={cx(ui.btn, ui.primary)} disabled={formState.isSubmitting}>
            <Icon name="check" />
            Save address
          </button>
        </div>
      </form>
    </>
  );
}

function Addresses() {
  const addresses = useResource('addresses', listAddresses, { keepPrevious: true });
  /** The address being edited, or 'new'; null when the dialog is closed. */
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [removing, setRemoving] = useState<Address | null>(null);

  return (
    <section className={ui.stack} aria-labelledby="addresses-title">
      <div className={cx(ui.row, ui.between)}>
        <h2 id="addresses-title">Addresses</h2>
        <button type="button" className={ui.btn} onClick={() => setEditing('new')}>
          <Icon name="plus" />
          Add address
        </button>
      </div>
      {addresses.error && <p role="alert">Your addresses could not be loaded.</p>}
      {addresses.data?.length === 0 && <p className={ui.muted}>You have no saved address yet.</p>}
      {addresses.data && addresses.data.length > 0 && (
        <ul className={styles.addresses} aria-label="Addresses">
          {addresses.data.map((address) => (
            <li key={address.id} className={cx(ui.card, styles.address)}>
              <div className={cx(ui.row, ui.between)}>
                <h3>{address.label}</h3>
                {address.isDefault && <Pill tone="ok">Default</Pill>}
              </div>
              <span>{[address.street, address.unit].filter(Boolean).join(', ')}</span>
              <span>{`${address.city}, ${address.state} ${address.zip}`}</span>
              <div className={ui.row} style={{ marginTop: 8 }}>
                <button type="button" className={cx(ui.btn, ui.sm)} onClick={() => setEditing(address)}>
                  <Icon name="pencil" size={16} />
                  Edit
                </button>
                <button type="button" className={cx(ui.btn, ui.sm, ui.ghost, ui.danger)} onClick={() => setRemoving(address)}>
                  <Icon name="trash" size={16} />
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <AddressDialog
          address={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            addresses.reload();
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove this address?"
          confirmLabel="Remove address"
          cancelLabel="Keep it"
          icon="trash"
          danger
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const { id } = removing;
            setRemoving(null);
            void deleteAddress(id).then(addresses.reload, addresses.reload);
          }}
        >
          {`${removing.label}: ${removing.street}`}
        </ConfirmDialog>
      )}
    </section>
  );
}

function Password() {
  const [saved, setSaved] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, setError, reset, formState } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '' } });

  const submit = handleSubmit(async (values) => {
    setSaved(undefined);
    setProblem(undefined);
    try {
      await changePassword(values);
      reset();
      setSaved('Your password was changed.');
    } catch (error) {
      setProblem(applyServerErrors(error, setError, ['currentPassword', 'newPassword']));
    }
  });

  return (
    <form className={cx(ui.card, ui.pad, ui.stack)} aria-label="Password" onSubmit={(event) => void submit(event)} noValidate>
      <h2>Password</h2>
      <Problem>{problem}</Problem>
      <div className={ui.formGrid}>
        <TextField
          className={ui.col3}
          label="Current password"
          type="password"
          autoComplete="current-password"
          registration={register('currentPassword')}
          error={formState.errors.currentPassword?.message}
        />
        <TextField
          className={ui.col3}
          label="New password"
          type="password"
          autoComplete="new-password"
          registration={register('newPassword')}
          error={formState.errors.newPassword?.message}
          hint="At least 10 characters."
        />
      </div>
      <Saved>{saved}</Saved>
      <div>
        <button type="submit" className={ui.btn} disabled={formState.isSubmitting}>
          Change password
        </button>
      </div>
    </form>
  );
}

export function AccountPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  // The shop forgets who was signed in only once this screen is gone. While it is still up, a
  // session with nobody in it reads as an expired one, and the visitor would be sent to sign in
  // again instead of to the shop.
  const leavingRef = useRef(false);
  const [leaveProblem, setLeaveProblem] = useState(false);
  useEffect(
    () => () => {
      if (leavingRef.current) {
        dispatch(signedOut());
      }
    },
    [dispatch],
  );

  const leave = async () => {
    // The session ends on the server; forgetting it only here would leave the cookie working.
    setLeaveProblem(false);
    try {
      await signOut();
    } catch {
      // The cookie still works: showing a guest here would be a lie.
      setLeaveProblem(true);
      return;
    }
    // What was typed at the checkout belongs to this account.
    forgetDraft();
    leavingRef.current = true;
    await navigate('/');
  };

  return (
    <div className={nav.shell}>
      <AccountNav />
      <div className={ui.stack} style={{ gap: 20 }}>
        <h1>Profile</h1>
        <Details />
        <Addresses />
        <Password />
        <div className={cx(ui.card, ui.pad, ui.row, ui.between, ui.wrapRow)}>
          <div>
            <h3>Sign out</h3>
            <p className={cx(ui.muted, ui.small)}>Ends your session on this device.</p>
          </div>
          <button type="button" className={ui.btn} onClick={() => void leave()}>
            <Icon name="logout" />
            Sign out
          </button>
          {leaveProblem && (
            <p className={cx(ui.notice, ui.danger)} role="alert" style={{ flexBasis: '100%' }}>
              You could not be signed out. Try again.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
