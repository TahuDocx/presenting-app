/**
 * renderer/views/ui/Menubar -- Integrated dark studio menubar primitive built on Radix Menubar.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Replaces native OS/Chromium menus inside the TitleBar with keyboard-navigable portaled menus.
 */
import * as RadixMenubar from '@radix-ui/react-menubar';
import IconCheck from '@tabler/icons-react/icons/IconCheck';
import IconChevronRight from '@tabler/icons-react/icons/IconChevronRight';
import IconPointFilled from '@tabler/icons-react/icons/IconPointFilled';
import type { ReactNode } from 'react';
import './overlays.css';

export interface MenubarItemSpec {
  type?: 'item';
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface MenubarSeparatorSpec {
  type: 'separator';
  id?: string;
}

export interface MenubarSubmenuSpec {
  type: 'submenu';
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  items: MenubarEntry[];
}

export interface MenubarCheckboxSpec {
  type: 'checkbox';
  id: string;
  label: string;
  checked: boolean;
  shortcut?: string;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

export interface MenubarRadioGroupSpec {
  type: 'radio-group';
  id: string;
  value: string;
  onValueChange?: (val: string) => void;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
}

export type MenubarEntry =
  | MenubarItemSpec
  | MenubarSeparatorSpec
  | MenubarSubmenuSpec
  | MenubarCheckboxSpec
  | MenubarRadioGroupSpec;

export interface MenubarMenuSpec {
  id: string;
  label: string;
  disabled?: boolean;
  items: MenubarEntry[];
}

export interface MenubarProps {
  menus: MenubarMenuSpec[];
  state?: string;
  className?: string;
  ariaLabel?: string;
  onValueChange?: (value: string) => void;
}

function renderMenubarEntries(entries: MenubarEntry[]): ReactNode[] {
  return entries.map((entry, idx) => {
    if (entry.type === 'separator') {
      return (
        <RadixMenubar.Separator
          key={entry.id ?? `sep-${idx}`}
          className="ui-menu-separator"
        />
      );
    }

    if (entry.type === 'submenu') {
      return (
        <RadixMenubar.Sub key={entry.id}>
          <RadixMenubar.SubTrigger className="ui-menu-item" disabled={entry.disabled}>
            {entry.icon && <span className="ui-menu-item-icon">{entry.icon}</span>}
            <span className="ui-menu-item-label">{entry.label}</span>
            <span className="ui-menu-item-chevron" aria-hidden="true">
              <IconChevronRight size={14} stroke={2} />
            </span>
          </RadixMenubar.SubTrigger>
          <RadixMenubar.Portal>
            <RadixMenubar.SubContent className="ui-menu-content" sideOffset={4}>
              {renderMenubarEntries(entry.items)}
            </RadixMenubar.SubContent>
          </RadixMenubar.Portal>
        </RadixMenubar.Sub>
      );
    }

    if (entry.type === 'checkbox') {
      return (
        <RadixMenubar.CheckboxItem
          key={entry.id}
          className="ui-menu-item"
          checked={entry.checked}
          disabled={entry.disabled}
          aria-keyshortcuts={entry.shortcut}
          onCheckedChange={entry.onCheckedChange}
        >
          <span className="ui-menu-item-icon" aria-hidden="true">
            <RadixMenubar.ItemIndicator>
              <IconCheck size={14} stroke={2} />
            </RadixMenubar.ItemIndicator>
          </span>
          <span className="ui-menu-item-label">{entry.label}</span>
          {entry.shortcut && (
            <span className="ui-menu-item-shortcut" aria-hidden="true">
              {entry.shortcut}
            </span>
          )}
        </RadixMenubar.CheckboxItem>
      );
    }

    if (entry.type === 'radio-group') {
      return (
        <RadixMenubar.RadioGroup
          key={entry.id}
          value={entry.value}
          onValueChange={entry.onValueChange}
        >
          {entry.options.map((opt) => (
            <RadixMenubar.RadioItem
              key={opt.value}
              value={opt.value}
              disabled={opt.disabled}
              className="ui-menu-item"
            >
              <span className="ui-menu-item-icon" aria-hidden="true">
                <RadixMenubar.ItemIndicator>
                  <IconPointFilled size={12} />
                </RadixMenubar.ItemIndicator>
              </span>
              <span className="ui-menu-item-label">{opt.label}</span>
            </RadixMenubar.RadioItem>
          ))}
        </RadixMenubar.RadioGroup>
      );
    }

    return (
      <RadixMenubar.Item
        key={entry.id}
        className={entry.danger ? 'ui-menu-item ui-menu-item--danger' : 'ui-menu-item'}
        data-danger={entry.danger ? 'true' : undefined}
        disabled={entry.disabled}
        aria-keyshortcuts={entry.shortcut}
        onSelect={entry.onSelect}
      >
        {entry.icon && (
          <span className="ui-menu-item-icon" aria-hidden="true">
            {entry.icon}
          </span>
        )}
        <span className="ui-menu-item-label">{entry.label}</span>
        {entry.shortcut && (
          <span className="ui-menu-item-shortcut" aria-hidden="true">
            {entry.shortcut}
          </span>
        )}
      </RadixMenubar.Item>
    );
  });
}

/**
 * Render an application menubar with keyboard roving focus, shortcuts, separators, and submenus.
 * Side effect: portals menu popups into document.body at --z-popover.
 */
export const Menubar = ({ menus, state, className, ariaLabel, onValueChange }: MenubarProps) => {
  return (
    <RadixMenubar.Root
      className={className ? `ui-menubar ${className}` : 'ui-menubar'}
      data-state={state}
      aria-label={ariaLabel}
      onValueChange={onValueChange}
    >
      {menus.map((menu) => (
        <RadixMenubar.Menu key={menu.id} value={menu.id}>
          <RadixMenubar.Trigger className="ui-menubar-trigger" disabled={menu.disabled}>
            {menu.label}
          </RadixMenubar.Trigger>
          <RadixMenubar.Portal>
            <RadixMenubar.Content
              className="ui-menu-content"
              align="start"
              sideOffset={4}
            >
              {renderMenubarEntries(menu.items)}
            </RadixMenubar.Content>
          </RadixMenubar.Portal>
        </RadixMenubar.Menu>
      ))}
    </RadixMenubar.Root>
  );
};
