/**
 * renderer/views/ui/Select -- Portaled studio dropdown select primitive built on Radix Select.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Dropdown content portals to document.body at --z-popover with keyboard typeahead support.
 */
import * as RadixSelect from '@radix-ui/react-select';
import IconCheck from '@tabler/icons-react/icons/IconCheck';
import IconChevronDown from '@tabler/icons-react/icons/IconChevronDown';
import './overlays.css';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  state?: string;
  className?: string;
}

/**
 * Render an accessible Radix Select trigger with a portaled option list.
 * Side effect: portals option listbox into document.body when opened.
 */
export const Select = ({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = 'Select…',
  disabled = false,
  ariaLabel,
  state,
  className
}: SelectProps) => {
  return (
    <RadixSelect.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
    >
      <RadixSelect.Trigger
        className={className ? `ui-select-trigger ${className}` : 'ui-select-trigger'}
        aria-label={ariaLabel}
        data-state={state}
      >
        <RadixSelect.Value placeholder={placeholder} />
        <RadixSelect.Icon className="ui-select-icon" aria-hidden="true">
          <IconChevronDown size={16} stroke={2} />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className="ui-select-content" position="popper" sideOffset={4}>
          <RadixSelect.Viewport>
            {options.map((opt) => (
              <RadixSelect.Item
                key={opt.value}
                value={opt.value}
                disabled={opt.disabled}
                className="ui-select-item"
              >
                <RadixSelect.ItemText>{opt.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="ui-select-indicator" aria-hidden="true">
                  <IconCheck size={14} stroke={2} />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
};
