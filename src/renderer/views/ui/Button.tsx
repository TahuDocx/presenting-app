/**
 * renderer/views/ui/Button -- Studio action button primitive with variants, sizes, and loading spinner.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses design tokens from atoms.css/tokens.css only; loading state disables interaction and sets aria-busy.
 */
import type { ButtonHTMLAttributes } from 'react';
import './atoms.css';
import { Spinner } from './Spinner';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  state?: string;
}

/**
 * Render a studio button with primary/secondary/ghost/danger variants and inline loading feedback.
 */
export const Button = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  state,
  disabled = false,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) => {
  const is_disabled = Boolean(disabled || loading);
  const joined_class = className ? `ui-btn ${className}` : 'ui-btn';

  return (
    <button
      type={type}
      disabled={is_disabled}
      aria-busy={loading ? true : undefined}
      data-variant={variant}
      data-size={size}
      data-state={state}
      className={joined_class}
      {...rest}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
};
