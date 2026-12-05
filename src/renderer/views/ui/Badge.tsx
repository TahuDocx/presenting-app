/**
 * renderer/views/ui/Badge -- Compact semantic status and metadata badge primitive.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses semantic tone tokens from atoms.css/tokens.css only.
 */
import type { ReactNode } from 'react';
import './atoms.css';

export interface BadgeProps {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
  children: ReactNode;
  className?: string;
}

/**
 * Render a semantic tone badge for status, live indicators, or metadata labels.
 */
export const Badge = ({ tone = 'neutral', children, className }: BadgeProps) => {
  const joined_class = className ? `ui-badge ${className}` : 'ui-badge';

  return (
    <span data-tone={tone} className={joined_class}>
      {children}
    </span>
  );
};
