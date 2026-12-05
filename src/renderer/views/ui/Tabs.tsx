/**
 * renderer/views/ui/Tabs -- Studio tab bar & panel primitive built on Radix Tabs.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Active tabs use neutral --select-bg / --select-border indicators, never live-only amber accent.
 */
import * as RadixTabs from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import './overlays.css';

export interface TabItem {
  value: string;
  label: string;
  content?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: 'default' | 'pill' | 'underline';
  ariaLabel?: string;
  className?: string;
}

/**
 * Render keyboard-navigable tabs with neutral active styling and optional tab panels.
 */
export const Tabs = ({
  items,
  value,
  defaultValue,
  onValueChange,
  variant = 'default',
  ariaLabel,
  className
}: TabsProps) => {
  const resolved_default =
    value === undefined ? (defaultValue ?? items[0]?.value) : undefined;

  return (
    <RadixTabs.Root
      className={className ? `ui-tabs ${className}` : 'ui-tabs'}
      value={value}
      defaultValue={resolved_default}
      onValueChange={onValueChange}
    >
      <RadixTabs.List
        className="ui-tabs-list"
        data-variant={variant}
        aria-label={ariaLabel}
      >
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="ui-tabs-trigger"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) =>
        item.content !== undefined ? (
          <RadixTabs.Content
            key={item.value}
            value={item.value}
            className="ui-tabs-panel"
          >
            {item.content}
          </RadixTabs.Content>
        ) : null
      )}
    </RadixTabs.Root>
  );
};
