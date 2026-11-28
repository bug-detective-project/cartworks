import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

interface Props {
  value: number;
  onChange: (value: number) => void;
  /** What is being counted, for the name of the group: "Quantity of Stoneware Cup & Saucer". */
  label: string;
  min?: number;
  max?: number;
  small?: boolean;
}

/** A number with a button on each side. Both are real buttons: the keyboard and a screen reader reach them. */
export function QuantityStepper({ value, onChange, label, min = 1, max = 99, small = false }: Props) {
  return (
    <div className={cx(ui.qty, small && ui.qtySm)} role="group" aria-label={label}>
      <button type="button" aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" size={16} />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
