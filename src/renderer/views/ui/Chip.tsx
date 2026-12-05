/**
 * renderer/views/ui/Chip -- Selectable and removable tag/filter chip primitive.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Selected state uses neutral --select-bg / --select-border tokens; remove button stops click propagation.
 */
import IconX from '@tabler/icons-react/icons/IconX';
import type { MouseEvent, ReactNode } from 'react';
import './atoms.css';

export interface ChipProps {
  selected?: boolean;
  disabled?: boolean;
  state?: string;
  onClick?: () => void;
  onRemove?: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Render a tag or filter chip with neutral selection styling and optional isolated remove action.
 */
export const Chip = ({
  selected = false,
  disabled = false,
  state,
  onClick,
  onRemove,
  children,
  className
}: ChipProps) => {
  const joined_class = className ? `ui-chip ${className}` : 'ui-chip';

  const handleRemoveClick = (event: MouseEvent<HTMLButtonElement>): void => {
    event.stopPropagation();
    if (!disabled) {
      onRemove?.();
    }
  };

  return (
    <div
      data-selected={selected ? 'true' : 'false'}
      data-disabled={disabled ? 'true' : 'false'}
      data-state={state}
      className={joined_class}
    >
      {onClick ? (
        <button
          type="button"
          className="ui-chip-trigger"
          disabled={disabled}
          aria-pressed={selected}
          onClick={onClick}
        >
          {children}
        </button>
      ) : (
        <span className="ui-chip-label">{children}</span>
      )}
      {onRemove && (
        <button
          type="button"
          aria-label="Remove"
          className="ui-chip-remove"
          disabled={disabled}
          onClick={handleRemoveClick}
        >
          <IconX size={12} stroke={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
