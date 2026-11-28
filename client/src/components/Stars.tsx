import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

/** A rating as five stars. Screen readers get the number; the stars are decoration. */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const filled = Math.round(value);
  return (
    <span className={ui.stars} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} className={star <= filled ? undefined : ui.starOff}>
          <Icon name="star" size={size} />
        </span>
      ))}
    </span>
  );
}
