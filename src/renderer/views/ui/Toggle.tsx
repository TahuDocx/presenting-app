/**
 * renderer/views/ui/Toggle -- Radix Switch primitive with optional associated label.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses Radix Switch for accessible role="switch" and keyboard Space/Enter behavior.
 */
import * as Switch from '@radix-ui/react-switch';
import { useId } from 'react';
import './atoms.css';

export interface ToggleProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  ariaLabel?: string;
  state?: string;
  id?: string;
  className?: string;
}

/**
 * Render an accessible switch toggle backed by Radix Switch.
 */
export const Toggle = ({
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  label,
  ariaLabel,
  state,
  id,
  className
}: ToggleProps) => {
  const generated_id = useId();
  const switch_id = id ?? generated_id;
  const field_class = className ? `ui-toggle-field ${className}` : 'ui-toggle-field';

  const switch_node = (
    <Switch.Root
      id={switch_id}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      data-ui-state={state}
      className={label ? 'ui-toggle-root' : className ? `ui-toggle-root ${className}` : 'ui-toggle-root'}
    >
      <Switch.Thumb className="ui-toggle-thumb" />
    </Switch.Root>
  );

  if (!label) {
    return switch_node;
  }

  return (
    <div className={field_class}>
      {switch_node}
      <label htmlFor={switch_id} className="ui-toggle-label">
        {label}
      </label>
    </div>
  );
};
