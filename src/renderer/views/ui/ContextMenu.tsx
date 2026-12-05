/**
 * renderer/views/ui/ContextMenu -- Portaled dark FigCraft-token context menu primitive and text-edit menu builder.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Portals to document.body at --z-popover so menus are never clipped by panel overflow or splitters.
 */
import * as RadixContextMenu from '@radix-ui/react-context-menu';
import IconArrowBackUp from '@tabler/icons-react/icons/IconArrowBackUp';
import IconArrowForwardUp from '@tabler/icons-react/icons/IconArrowForwardUp';
import IconCheck from '@tabler/icons-react/icons/IconCheck';
import IconChevronRight from '@tabler/icons-react/icons/IconChevronRight';
import IconClipboard from '@tabler/icons-react/icons/IconClipboard';
import IconClipboardText from '@tabler/icons-react/icons/IconClipboardText';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconPointFilled from '@tabler/icons-react/icons/IconPointFilled';
import IconScissors from '@tabler/icons-react/icons/IconScissors';
import IconSelectAll from '@tabler/icons-react/icons/IconSelectAll';
import { isValidElement } from 'react';
import type { ReactNode, RefObject } from 'react';
import './overlays.css';

export interface ContextMenuItemSpec {
  type?: 'item';
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface ContextMenuSeparatorSpec {
  type: 'separator';
  id?: string;
}

export interface ContextMenuSubmenuSpec {
  type: 'submenu';
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  items: ContextMenuEntry[];
}

export interface ContextMenuCheckboxSpec {
  type: 'checkbox';
  id: string;
  label: string;
  checked: boolean;
  shortcut?: string;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

export interface ContextMenuRadioGroupSpec {
  type: 'radio-group';
  id: string;
  value: string;
  onValueChange?: (val: string) => void;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
}

export type ContextMenuEntry =
  | ContextMenuItemSpec
  | ContextMenuSeparatorSpec
  | ContextMenuSubmenuSpec
  | ContextMenuCheckboxSpec
  | ContextMenuRadioGroupSpec;

export interface ContextMenuProps {
  items: ContextMenuEntry[];
  surface?: 'default' | 'elevated';
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export const TEXT_INPUT_CONTEXT_MENU_LABELS = [
  'Undo',
  'Redo',
  'Cut',
  'Copy',
  'Paste',
  'Paste as Plain Text',
  'Select All'
] as const;

type EditableTextElement = HTMLInputElement | HTMLTextAreaElement;

function isMacOsPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform ?? '');
}

function getPlatformShortcut(win_shortcut: string, mac_shortcut: string): string {
  return isMacOsPlatform() ? mac_shortcut : win_shortcut;
}

function execDocumentCommand(command: string, value?: string): boolean {
  try {
    if (typeof document.execCommand === 'function') {
      return document.execCommand(command, false, value);
    }
  } catch {
    // jsdom and sandboxed contexts may omit or throw from document.execCommand.
  }
  return false;
}

function writeClipboardSafe(text: string): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
  } catch {
    // Ignore clipboard permission errors in non-interactive or headless test environments.
  }
}

function dispatchNativeValueChange(
  element: EditableTextElement,
  next_value: string,
  on_value_change?: (next_value: string) => void
): void {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(element, next_value);
  } else {
    element.value = next_value;
  }
  element.dispatchEvent(new Event('input', { bubbles: true }));
  on_value_change?.(next_value);
}

function replaceSelectionText(
  element: EditableTextElement,
  replacement: string,
  on_value_change?: (next_value: string) => void
): void {
  const start = element.selectionStart ?? element.value.length;
  const end = element.selectionEnd ?? element.value.length;
  const next_value = element.value.slice(0, start) + replacement + element.value.slice(end);
  dispatchNativeValueChange(element, next_value, on_value_change);
  const next_cursor = start + replacement.length;
  try {
    element.setSelectionRange(next_cursor, next_cursor);
  } catch {
    // Ignore selection errors for input types that do not support selection ranges.
  }
}

function handleCutAction(
  element: EditableTextElement,
  on_value_change?: (next_value: string) => void
): void {
  element.focus();
  const start = element.selectionStart ?? 0;
  const end = element.selectionEnd ?? 0;
  const selected_text = element.value.slice(start, end);
  if (selected_text) {
    writeClipboardSafe(selected_text);
  }
  const prev_value = element.value;
  execDocumentCommand('cut');
  if (selected_text && element.value === prev_value && !element.readOnly && !element.disabled) {
    replaceSelectionText(element, '', on_value_change);
  }
}

function handleCopyAction(element: EditableTextElement): void {
  element.focus();
  const start = element.selectionStart ?? 0;
  const end = element.selectionEnd ?? 0;
  const selected_text = element.value.slice(start, end);
  if (selected_text) {
    writeClipboardSafe(selected_text);
  }
  execDocumentCommand('copy');
}

function handlePasteAction(
  element: EditableTextElement,
  plain_text_only: boolean,
  on_value_change?: (next_value: string) => void
): void {
  element.focus();
  if (element.readOnly || element.disabled) {
    return;
  }
  const readClipboard =
    typeof navigator !== 'undefined' ? navigator.clipboard?.readText : undefined;
  if (typeof readClipboard === 'function') {
    void readClipboard
      .call(navigator.clipboard)
      .then((raw_text) => {
        const sanitized = plain_text_only ? raw_text.replace(/\r\n/g, '\n') : raw_text;
        replaceSelectionText(element, sanitized, on_value_change);
      })
      .catch(() => {
        execDocumentCommand('paste');
      });
    return;
  }
  execDocumentCommand('paste');
}

/**
 * Build the standard 7-action text editing context menu items for TextInput and Textarea.
 * Side effect: actions focus the target element and read/write clipboard or selection state.
 */
export function createTextEditContextMenuItems(
  target_ref: RefObject<EditableTextElement | null>,
  on_value_change?: (next_value: string) => void
): ContextMenuEntry[] {
  const getTargetElement = (): EditableTextElement | null => target_ref.current;

  return [
    {
      id: 'undo',
      label: 'Undo',
      icon: <IconArrowBackUp size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+Z', '⌘Z'),
      onSelect: () => {
        const el = getTargetElement();
        if (!el) return;
        el.focus();
        execDocumentCommand('undo');
      }
    },
    {
      id: 'redo',
      label: 'Redo',
      icon: <IconArrowForwardUp size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+Y', '⇧⌘Z'),
      onSelect: () => {
        const el = getTargetElement();
        if (!el) return;
        el.focus();
        execDocumentCommand('redo');
      }
    },
    { type: 'separator', id: 'sep-history' },
    {
      id: 'cut',
      label: 'Cut',
      icon: <IconScissors size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+X', '⌘X'),
      onSelect: () => {
        const el = getTargetElement();
        if (el) handleCutAction(el, on_value_change);
      }
    },
    {
      id: 'copy',
      label: 'Copy',
      icon: <IconCopy size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+C', '⌘C'),
      onSelect: () => {
        const el = getTargetElement();
        if (el) handleCopyAction(el);
      }
    },
    {
      id: 'paste',
      label: 'Paste',
      icon: <IconClipboard size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+V', '⌘V'),
      onSelect: () => {
        const el = getTargetElement();
        if (el) handlePasteAction(el, false, on_value_change);
      }
    },
    {
      id: 'paste-plain',
      label: 'Paste as Plain Text',
      icon: <IconClipboardText size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+Shift+V', '⇧⌘V'),
      onSelect: () => {
        const el = getTargetElement();
        if (el) handlePasteAction(el, true, on_value_change);
      }
    },
    { type: 'separator', id: 'sep-selection' },
    {
      id: 'select-all',
      label: 'Select All',
      icon: <IconSelectAll size={16} stroke={2} />,
      shortcut: getPlatformShortcut('Ctrl+A', '⌘A'),
      onSelect: () => {
        const el = getTargetElement();
        if (!el) return;
        el.focus();
        try {
          el.select();
        } catch {
          // Ignore selection errors if element does not support select().
        }
      }
    }
  ];
}

function renderContextMenuEntries(entries: ContextMenuEntry[], surface: 'default' | 'elevated'): ReactNode[] {
  return entries.map((entry, idx) => {
    if (entry.type === 'separator') {
      return (
        <RadixContextMenu.Separator
          key={entry.id ?? `sep-${idx}`}
          className="ui-menu-separator"
        />
      );
    }

    if (entry.type === 'submenu') {
      return (
        <RadixContextMenu.Sub key={entry.id}>
          <RadixContextMenu.SubTrigger
            className="ui-menu-item"
            disabled={entry.disabled}
          >
            {entry.icon && <span className="ui-menu-item-icon">{entry.icon}</span>}
            <span className="ui-menu-item-label">{entry.label}</span>
            <span className="ui-menu-item-chevron" aria-hidden="true">
              <IconChevronRight size={14} stroke={2} />
            </span>
          </RadixContextMenu.SubTrigger>
          <RadixContextMenu.Portal>
            <RadixContextMenu.SubContent
              className="ui-menu-content"
              data-surface={surface}
              sideOffset={4}
            >
              {renderContextMenuEntries(entry.items, surface)}
            </RadixContextMenu.SubContent>
          </RadixContextMenu.Portal>
        </RadixContextMenu.Sub>
      );
    }

    if (entry.type === 'checkbox') {
      return (
        <RadixContextMenu.CheckboxItem
          key={entry.id}
          className="ui-menu-item"
          checked={entry.checked}
          disabled={entry.disabled}
          aria-keyshortcuts={entry.shortcut}
          onCheckedChange={entry.onCheckedChange}
        >
          <span className="ui-menu-item-icon" aria-hidden="true">
            <RadixContextMenu.ItemIndicator>
              <IconCheck size={14} stroke={2} />
            </RadixContextMenu.ItemIndicator>
          </span>
          <span className="ui-menu-item-label">{entry.label}</span>
          {entry.shortcut && (
            <span className="ui-menu-item-shortcut" aria-hidden="true">
              {entry.shortcut}
            </span>
          )}
        </RadixContextMenu.CheckboxItem>
      );
    }

    if (entry.type === 'radio-group') {
      return (
        <RadixContextMenu.RadioGroup
          key={entry.id}
          value={entry.value}
          onValueChange={entry.onValueChange}
        >
          {entry.options.map((opt) => (
            <RadixContextMenu.RadioItem
              key={opt.value}
              value={opt.value}
              disabled={opt.disabled}
              className="ui-menu-item"
            >
              <span className="ui-menu-item-icon" aria-hidden="true">
                <RadixContextMenu.ItemIndicator>
                  <IconPointFilled size={12} />
                </RadixContextMenu.ItemIndicator>
              </span>
              <span className="ui-menu-item-label">{opt.label}</span>
            </RadixContextMenu.RadioItem>
          ))}
        </RadixContextMenu.RadioGroup>
      );
    }

    return (
      <RadixContextMenu.Item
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
      </RadixContextMenu.Item>
    );
  });
}

/**
 * Portaled dark context menu built on Radix ContextMenu with icons, shortcuts, checkboxes, radios, and submenus.
 * Side effect: portals menu content into document.body on right-click and suppresses native contextmenu.
 */
export const ContextMenu = ({
  items,
  surface = 'elevated',
  disabled = false,
  className,
  children
}: ContextMenuProps) => {
  const trigger_node = isValidElement(children) ? (
    <RadixContextMenu.Trigger asChild disabled={disabled}>
      {children}
    </RadixContextMenu.Trigger>
  ) : (
    <RadixContextMenu.Trigger disabled={disabled}>
      <span>{children}</span>
    </RadixContextMenu.Trigger>
  );

  return (
    <RadixContextMenu.Root>
      {trigger_node}
      <RadixContextMenu.Portal>
        <RadixContextMenu.Content
          className={className ? `ui-menu-content ${className}` : 'ui-menu-content'}
          data-surface={surface}
        >
          {renderContextMenuEntries(items, surface)}
        </RadixContextMenu.Content>
      </RadixContextMenu.Portal>
    </RadixContextMenu.Root>
  );
};
