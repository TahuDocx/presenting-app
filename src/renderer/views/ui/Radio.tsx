/**
 * renderer/views/ui/Radio -- Radix RadioGroup and Radio item primitives.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses Radix RadioGroup for roving-tabindex keyboard arrow navigation and ARIA semantics.
 */
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import type { ReactNode } from 'react';
import { useId } from 'react';
import './atoms.css';

export interface RadioGroupProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
}

export interface RadioProps {
  value: string;
  label?: string;
  selected?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/**
 * Render an accessible radio group container managing single-choice selection and arrow-key navigation.
 */
export const RadioGroup = ({
  value,
  defaultValue,
  onValueChange,
  disabled,
  ariaLabel,
  children,
  className
}: RadioGroupProps) => {
  const joined_class = className ? `ui-radio-group ${className}` : 'ui-radio-group';

  return (
    <RadioGroupPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={joined_class}
    >
      {children}
    </RadioGroupPrimitive.Root>
  );
};

/**
 * Render a single radio option item inside a RadioGroup.
 */
export const Radio = ({
  value,
  label,
  selected,
  disabled,
  id,
  className
}: RadioProps) => {
  const generated_id = useId();
  const radio_id = id ?? generated_id;
  const field_class = className ? `ui-radio-field ${className}` : 'ui-radio-field';

  const radio_node = (
    <RadioGroupPrimitive.Item
      id={radio_id}
      value={value}
      disabled={disabled}
      data-selected={selected ? 'true' : undefined}
      className={label ? 'ui-radio-item' : className ? `ui-radio-item ${className}` : 'ui-radio-item'}
    >
      <RadioGroupPrimitive.Indicator className="ui-radio-indicator" />
    </RadioGroupPrimitive.Item>
  );

  if (!label) {
    return radio_node;
  }

  return (
    <div className={field_class}>
      {radio_node}
      <label htmlFor={radio_id} className="ui-radio-label">
        {label}
      </label>
    </div>
  );
};
