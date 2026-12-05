/**
 * renderer/views/ui/EmptyState -- Centered studio placeholder for empty panels, search results, and bins.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Renders icon, concise title, guidance text, and optional action slot without store dependencies.
 */
import type { ReactNode } from 'react';
import './overlays.css';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  variant?: string;
  className?: string;
}

/**
 * Render a centered empty-state message with optional icon, guidance description, and primary action.
 */
export const EmptyState = ({
  icon,
  title,
  description,
  action,
  variant,
  className
}: EmptyStateProps) => {
  return (
    <div
      className={className ? `ui-empty-state ${className}` : 'ui-empty-state'}
      data-variant={variant}
    >
      {icon && (
        <div className="ui-empty-state-icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="ui-empty-state-title">{title}</h3>
      {description && <p className="ui-empty-state-description">{description}</p>}
      {action !== undefined && <div className="ui-empty-state-action">{action}</div>}
    </div>
  );
};
