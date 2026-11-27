import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { signIn } from '../api/auth.ts';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import type { SignInState } from '../components/RequireAuth.tsx';
import { TextField } from '../components/TextField.tsx';
import ui from '../components/ui.module.css';
import { signInSchema } from '../forms/schemas.ts';
import type { SignInValues } from '../forms/schemas.ts';
import { applyServerErrors } from '../forms/serverErrors.ts';
import { useAppDispatch } from '../store/hooks.ts';
import { signedIn } from '../store/sessionSlice.ts';
import styles from './AuthPage.module.css';

export function SignInPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  // Where the visitor was going when the shop asked them to sign in: they go back there, not to the home page.
  const from = (useLocation().state as SignInState | null)?.from;
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm<SignInValues>({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } });

  const submit = handleSubmit(async (values) => {
    setProblem(undefined);
    try {
      dispatch(signedIn(await signIn(values)));
      await navigate(from ?? '/', { replace: true });
    } catch (error) {
      setProblem(applyServerErrors(error, setError, ['email', 'password']));
    }
  });

  return (
    <div className={styles.auth}>
      <form className={cx(ui.card, styles.card)} onSubmit={(event) => void submit(event)} noValidate>
        <div className={ui.stack} style={{ gap: 6 }}>
          <h1>Sign in</h1>
          <p className={ui.muted}>Welcome back to Alder &amp; Finch.</p>
        </div>
        {from?.startsWith('/checkout') && (
          <p className={ui.notice}>
            <Icon name="lock" />
            <span>Sign in to finish your order. You will go straight back to checkout, and your cart stays as it is.</span>
          </p>
        )}
        {problem && (
          <p className={cx(ui.notice, ui.danger)} role="alert">
            <Icon name="alert" />
            <span>{problem}</span>
          </p>
        )}
        <TextField label="Email" type="email" autoComplete="email" registration={register('email')} error={formState.errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="current-password" registration={register('password')} error={formState.errors.password?.message} />
        <button type="submit" className={cx(ui.btn, ui.primary, ui.lg, ui.block)} disabled={formState.isSubmitting}>
          <Icon name="lock" />
          Sign in
        </button>
        <hr className={ui.divider} />
        <p className={cx(ui.muted, styles.center)}>
          New here?{' '}
          <Link className={ui.link} to="/register" state={{ from } satisfies SignInState}>
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
