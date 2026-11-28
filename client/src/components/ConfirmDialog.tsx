import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useDialog } from '../hooks/useDialog.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import type { IconName } from './Icon.tsx';
import ui from './ui.module.css';

interface Props {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  icon?: IconName;
  /** A removal: the confirm button is red. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Asks before something that cannot be undone. The focus starts on the button that keeps things
 * as they are, so Enter by habit removes nothing.
 */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel = 'Cancel', icon, danger = false, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useDialog<HTMLDivElement>(onCancel, cancelRef);
  return (
    <>
      <div className={ui.scrim} onClick={onCancel} />
      <div ref={dialogRef} className={ui.dialog} role="alertdialog" aria-modal="true" aria-label={title}>
        <div className={ui.stack} style={{ gap: 4 }}>
          <h2>{title}</h2>
          {children && <div className={ui.muted}>{children}</div>}
        </div>
        <div className={ui.dialogActions}>
          <button ref={cancelRef} type="button" className={ui.btn} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={cx(ui.btn, danger ? cx(ui.danger, ui.solid) : ui.primary)} onClick={onConfirm}>
            {icon && <Icon name={icon} />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
