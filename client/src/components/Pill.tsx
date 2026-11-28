import type { ReactNode } from 'react';
import { cx } from './cx.ts';
import ui from './ui.module.css';

export type Tone = 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'accent';

/** A short label on a colored pill. The words carry the meaning; the color only helps. */
export function Pill({ tone = 'neutral', dot = false, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={cx(ui.pill, tone !== 'neutral' && ui[tone])}>
      {dot && <span className={ui.dot} />}
      {children}
    </span>
  );
}
