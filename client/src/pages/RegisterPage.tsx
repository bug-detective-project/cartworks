import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { register as createAccount } from '../api/auth.ts';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import type { SignInState } from '../components/RequireAuth.tsx';
import { TextField } from '../components/TextField.tsx';
import ui from '../components/ui.module.css';
import { registerSchema } from '../forms/schemas.ts';
import type { RegisterValues } from '../forms/schemas.ts';
import { applyServerErrors } from '../forms/serverErrors.ts';
import { useAppDispatch } from '../store/hooks.ts';
import { signedIn } from '../store/sessionSlice.ts';
import styles from './AuthPage.module.css';

export function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const from = (useLocation().state as SignInState | null)?.from;
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { name: '', email: '', password: '' } });

  const submit = handleSubmit(async (values) => {
    setProblem(undefined);
    try {
      dispatch(signedIn(await createAccount(values)));
      await navigate(from ?? '/', { replace: true });
    } catch (error) {
      setProblem(applyServerErrors(error, setError, ['name', 'email', 'password']));
    }
  });

  return (
    <div className={styles.auth}>
      <form className={cx(ui.card, styles.card)} onSubmit={(event) => void submit(event)} noValidate>
        <div className={ui.stack} style={{ gap: 6 }}>
          <h1>Create an account</h1>
          <p className={ui.muted}>Track orders, save addresses and check out faster.</p>
        </div>
        {problem && (
          <p className={cx(ui.notice, ui.danger)} role="alert">
            <Icon name="alert" />
            <span>{problem}</span>
          </p>
        )}
        <TextField label="Full name" autoComplete="name" registration={register('name')} error={formState.errors.name?.message} />
        <TextField label="Email" type="email" autoComplete="email" registration={register('email')} error={formState.errors.email?.message} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          registration={register('password')}
          error={formState.errors.password?.message}
          hint="At least 10 characters."
        />
        <button type="submit" className={cx(ui.btn, ui.primary, ui.lg, ui.block)} disabled={formState.isSubmitting}>
          <Icon name="user" />
          Create account
        </button>
        <hr className={ui.divider} />
        <p className={cx(ui.muted, styles.center)}>
          Already have an account?{' '}
          <Link className={ui.link} to="/signin" state={{ from } satisfies SignInState}>
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
