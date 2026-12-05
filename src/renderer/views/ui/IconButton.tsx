/**
 * renderer/views/ui/IconButton -- Accessible icon button primitive with required label and optional inline text.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Always exposes aria-label and title for accessible icon-only controls.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './atoms.css';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: ReactNode;
  variant?: 'ghost' | 'primary';
  size?: 'sm' | 'md';
  inlineLabel?: string;
}

/**
 * Render an icon button with guaranteed aria-label/title and optional compact inline label.
 */
export const IconButton = ({
  label,
  icon,
  variant = 'ghost',
  size = 'md',
  inlineLabel,
  type = 'button',
  className,
  ...rest
}: IconButtonProps) => {
  const joined_class = className ? `ui-icon-btn ${className}` : 'ui-icon-btn';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      data-variant={variant}
      data-size={size}
      data-has-label={inlineLabel ? 'true' : 'false'}
      className={joined_class}
      {...rest}
    >
      {icon}
      {inlineLabel && <span>{inlineLabel}</span>}
    </button>
  );
};
