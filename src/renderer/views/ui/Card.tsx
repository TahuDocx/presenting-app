/**
 * renderer/views/ui/Card -- Studio surface container primitive with default, elevated, and selected variants.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Selected variant uses neutral --select-bg / --select-border tokens, never amber --accent-*.
 */
import type { HTMLAttributes } from 'react';
import './atoms.css';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'selected';
  className?: string;
}

/**
 * Render a surface container card supporting default, elevated, and neutral selected variants.
 */
export const Card = ({ variant = 'default', className, children, ...rest }: CardProps) => {
  const joined_class = className ? `ui-card ${className}` : 'ui-card';

  return (
    <div data-variant={variant} className={joined_class} {...rest}>
      {children}
    </div>
  );
};
