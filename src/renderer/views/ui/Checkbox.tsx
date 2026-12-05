/**
 * renderer/views/ui/Checkbox -- Radix Checkbox primitive supporting checked, unchecked, and indeterminate states.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Renders Tabler IconMinus for indeterminate and IconCheck for checked states.
 */
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import IconCheck from '@tabler/icons-react/icons/IconCheck';
import IconMinus from '@tabler/icons-react/icons/IconMinus';
import { useId, useState } from 'react';
import './atoms.css';

export interface CheckboxProps {
  checked?: boolean | 'indeterminate';
  defaultChecked?: boolean | 'indeterminate';
  onCheckedChange?: (checked: boolean | 'indeterminate') => void;
  disabled?: boolean;
  label?: string;
  state?: string;
  id?: string;
  className?: string;
}

/**
 * Render an accessible checkbox with checked and indeterminate visual indicators.
 */
export const Checkbox = ({
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  label,
  state,
  id,
  className
}: CheckboxProps) => {
  const generated_id = useId();
  const checkbox_id = id ?? generated_id;
  const [uncontrolled_checked, setUncontrolledChecked] = useState<boolean | 'indeterminate'>(
    defaultChecked ?? false
  );

  const effective_checked = checked !== undefined ? checked : uncontrolled_checked;
  const is_indeterminate = effective_checked === 'indeterminate';
  const field_class = className ? `ui-checkbox-field ${className}` : 'ui-checkbox-field';

  const handleCheckedChange = (next_checked: boolean | 'indeterminate'): void => {
    if (checked === undefined) {
      setUncontrolledChecked(next_checked);
    }
    onCheckedChange?.(next_checked);
  };

  const checkbox_node = (
    <CheckboxPrimitive.Root
      id={checkbox_id}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={handleCheckedChange}
      disabled={disabled}
      data-ui-state={state}
      className={label ? 'ui-checkbox-root' : className ? `ui-checkbox-root ${className}` : 'ui-checkbox-root'}
    >
      <CheckboxPrimitive.Indicator className="ui-checkbox-indicator">
        {is_indeterminate ? (
          <IconMinus size={12} stroke={2.5} data-icon="indeterminate" aria-hidden="true" />
        ) : (
          <IconCheck size={12} stroke={2.5} data-icon="checked" aria-hidden="true" />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );

  if (!label) {
    return checkbox_node;
  }

  return (
    <div className={field_class}>
      {checkbox_node}
      <label htmlFor={checkbox_id} className="ui-checkbox-label">
        {label}
      </label>
    </div>
  );
};
