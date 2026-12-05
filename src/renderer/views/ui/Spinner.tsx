/**
 * renderer/views/ui/Spinner -- Accessible status spinner primitive in sm/md/lg sizes.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses design tokens from atoms.css/tokens.css only; honors prefers-reduced-motion.
 */
import './atoms.css';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

/**
 * Render an animated loading status indicator with accessible role and label.
 */
export const Spinner = ({ size = 'md', label = 'Loading', className }: SpinnerProps) => {
  const joined_class = className ? `ui-spinner ${className}` : 'ui-spinner';

  return (
    <span role="status" aria-label={label} data-size={size} className={joined_class}>
      <svg
        className="ui-spinner-svg"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeOpacity="0.25"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
};
