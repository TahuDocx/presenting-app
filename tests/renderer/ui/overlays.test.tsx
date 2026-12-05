/**
 * tests/renderer/ui/overlays -- Component tests for the 10 Overlay, Menu, and Input UI primitives (M0.2).
 * Layer: tests/renderer  Rank: test  (renders views/ui/* primitives in jsdom with Testing Library)
 * Invariant: Verifies ARIA roles, keyboard navigation, portals, and 7-item text-edit ContextMenu on TextInput/Textarea.
 */
import { createRef, useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ContextMenu,
  TEXT_INPUT_CONTEXT_MENU_LABELS,
  createTextEditContextMenuItems
} from '@/views/ui/ContextMenu';
import type { ContextMenuEntry } from '@/views/ui/ContextMenu';
import { EmptyState } from '@/views/ui/EmptyState';
import { Menubar } from '@/views/ui/Menubar';
import type { MenubarMenuSpec } from '@/views/ui/Menubar';
import { Modal } from '@/views/ui/Modal';
import { Select } from '@/views/ui/Select';
import { Tabs } from '@/views/ui/Tabs';
import { Textarea } from '@/views/ui/Textarea';
import { TextInput } from '@/views/ui/TextInput';
import { ToastHost } from '@/views/ui/ToastHost';
import type { ToastItem } from '@/views/ui/ToastHost';
import { Tooltip } from '@/views/ui/Tooltip';

beforeAll(() => {
  // jsdom omits pointer-capture and scrollIntoView methods used by Radix Select/Menu portals.
  if (typeof Element !== 'undefined') {
    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.setPointerCapture) {
      Element.prototype.setPointerCapture = () => {};
    }
    if (!Element.prototype.releasePointerCapture) {
      Element.prototype.releasePointerCapture = () => {};
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
});

describe('ContextMenu', () => {
  it('opens_portaled_menu_on_right_click_and_supports_items_checkbox_radio_and_submenus', async () => {
    const user = userEvent.setup();
    const onDuplicate = vi.fn();
    const onDelete = vi.fn();
    const onCheckedChange = vi.fn();
    const onAlignChange = vi.fn();
    const onSubAction = vi.fn();

    const entries: ContextMenuEntry[] = [
      { id: 'dup', label: 'Duplicate Slide', shortcut: 'Ctrl+D', onSelect: onDuplicate },
      { type: 'separator', id: 'sep-1' },
      {
        type: 'checkbox',
        id: 'lock',
        label: 'Lock Output',
        checked: false,
        onCheckedChange: onCheckedChange
      },
      {
        type: 'radio-group',
        id: 'align-group',
        value: 'center',
        onValueChange: onAlignChange,
        options: [
          { value: 'left', label: 'Align Left' },
          { value: 'center', label: 'Align Center' }
        ]
      },
      {
        type: 'submenu',
        id: 'more',
        label: 'More Actions',
        items: [{ id: 'sub-export', label: 'Export Slide', onSelect: onSubAction }]
      },
      { id: 'del', label: 'Delete Slide', danger: true, onSelect: onDelete }
    ];

    const { container } = render(
      <ContextMenu items={entries} surface="elevated">
        <div data-testid="ctx-target">Slide Card</div>
      </ContextMenu>
    );

    const target = screen.getByTestId('ctx-target');
    fireEvent.contextMenu(target);

    const menu = await screen.findByRole('menu');
    expect(menu).toBeInTheDocument();
    expect(container.contains(menu)).toBe(false);
    expect(document.body.contains(menu)).toBe(true);
    expect(menu).toHaveAttribute('data-surface', 'elevated');

    expect(within(menu).getByText('Ctrl+D')).toBeInTheDocument();
    const danger_item = within(menu).getByRole('menuitem', { name: /Delete Slide/i });
    expect(danger_item).toHaveAttribute('data-danger', 'true');

    await user.click(within(menu).getByRole('menuitem', { name: /Duplicate Slide/i }));
    expect(onDuplicate).toHaveBeenCalledTimes(1);

    fireEvent.contextMenu(target);
    const menu_reopened = await screen.findByRole('menu');
    await user.click(within(menu_reopened).getByRole('menuitemcheckbox', { name: /Lock Output/i }));
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    fireEvent.contextMenu(target);
    const menu_radio = await screen.findByRole('menu');
    await user.click(within(menu_radio).getByRole('menuitemradio', { name: /Align Left/i }));
    expect(onAlignChange).toHaveBeenCalledWith('left');

    fireEvent.contextMenu(target);
    const menu_sub = await screen.findByRole('menu');
    const sub_trigger = within(menu_sub).getByRole('menuitem', { name: 'More Actions' });
    sub_trigger.focus();
    await user.keyboard('{ArrowRight}');
    const sub_item = await screen.findByRole('menuitem', { name: 'Export Slide' });
    expect(sub_item).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onSubAction).toHaveBeenCalledTimes(1);
  });

  it('exports_exact_7_text_input_labels_and_safe_action_factory', () => {
    expect(TEXT_INPUT_CONTEXT_MENU_LABELS).toEqual([
      'Undo',
      'Redo',
      'Cut',
      'Copy',
      'Paste',
      'Paste as Plain Text',
      'Select All'
    ]);

    const input_ref = createRef<HTMLInputElement>();
    render(<input ref={input_ref} defaultValue="Amazing Grace" />);
    const items = createTextEditContextMenuItems(input_ref);
    const item_labels = items
      .filter((entry): entry is Extract<ContextMenuEntry, { label: string }> => 'label' in entry)
      .map((entry) => entry.label);

    expect(item_labels).toEqual([...TEXT_INPUT_CONTEXT_MENU_LABELS]);
  });
});

describe('TextInput & Textarea', () => {
  it('renders_TextInput_with_label_helper_error_and_opens_7_item_dark_ContextMenu_on_right_click', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TextInput
        label="Song Title"
        helperText="Displayed in library"
        errorText="Title is required"
        defaultValue="Holy Forever"
      />
    );

    const input = screen.getByLabelText('Song Title') as HTMLInputElement;
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(screen.queryByText('Displayed in library')).not.toBeInTheDocument();

    const cm_event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    input.dispatchEvent(cm_event);
    expect(cm_event.defaultPrevented).toBe(true);

    const menu = await screen.findByRole('menu');
    expect(container.contains(menu)).toBe(false);
    for (const label of TEXT_INPUT_CONTEXT_MENU_LABELS) {
      expect(within(menu).getByRole('menuitem', { name: label })).toBeInTheDocument();
    }

    await user.click(within(menu).getByRole('menuitem', { name: 'Select All' }));
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('Holy Forever'.length);
  });

  it('renders_Textarea_with_autoGrow_and_opens_7_item_dark_ContextMenu_on_right_click', async () => {
    render(
      <Textarea
        label="Lyrics"
        helperText="Separate slides with a blank line"
        autoGrow
        defaultValue="Verse 1\nAmazing grace"
      />
    );

    const textarea = screen.getByLabelText('Lyrics') as HTMLTextAreaElement;
    expect(screen.getByText('Separate slides with a blank line')).toBeInTheDocument();

    fireEvent.input(textarea, { target: { value: 'Line 1\nLine 2\nLine 3' } });
    fireEvent.contextMenu(textarea);

    const menu = await screen.findByRole('menu');
    for (const label of TEXT_INPUT_CONTEXT_MENU_LABELS) {
      expect(within(menu).getByRole('menuitem', { name: label })).toBeInTheDocument();
    }
  });
});

describe('Menubar', () => {
  it('renders_studio_menus_supports_keyboard_navigation_and_fires_item_actions', async () => {
    const user = userEvent.setup();
    const onNewSong = vi.fn();
    const onToggleGrid = vi.fn();

    const menus: MenubarMenuSpec[] = [
      {
        id: 'file',
        label: 'File',
        items: [
          { id: 'new-song', label: 'New Song', shortcut: 'Ctrl+N', onSelect: onNewSong },
          { type: 'separator', id: 'f-sep' },
          { id: 'settings', label: 'Settings…' }
        ]
      },
      { id: 'edit', label: 'Edit', items: [{ id: 'undo', label: 'Undo' }] },
      {
        id: 'view',
        label: 'View',
        items: [
          {
            type: 'checkbox',
            id: 'grid',
            label: 'Show Grid',
            checked: true,
            onCheckedChange: onToggleGrid
          }
        ]
      },
      { id: 'presentation', label: 'Presentation', items: [{ id: 'next', label: 'Next Slide' }] },
      { id: 'window', label: 'Window', items: [{ id: 'out', label: 'Toggle Output' }] },
      { id: 'help', label: 'Help', items: [{ id: 'about', label: 'About' }] }
    ];

    render(<Menubar menus={menus} />);

    const bar = screen.getByRole('menubar');
    expect(bar).toBeInTheDocument();
    expect(within(bar).getByRole('menuitem', { name: 'File' })).toBeInTheDocument();
    expect(within(bar).getByRole('menuitem', { name: 'Presentation' })).toBeInTheDocument();

    const file_trigger = within(bar).getByRole('menuitem', { name: 'File' });
    await user.click(file_trigger);

    const new_song_item = await screen.findByRole('menuitem', { name: /New Song/i });
    expect(within(new_song_item).getByText('Ctrl+N')).toBeInTheDocument();
    await user.click(new_song_item);
    expect(onNewSong).toHaveBeenCalledTimes(1);

    file_trigger.focus();
    await user.keyboard('{ArrowRight}');
    expect(within(bar).getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
  });
});

describe('Select', () => {
  it('opens_portaled_listbox_and_updates_value_on_option_selection', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const ControlledSelect = () => {
      const [val, setVal] = useState('kjv');
      return (
        <Select
          ariaLabel="Bible Translation"
          value={val}
          onValueChange={(next_val) => {
            setVal(next_val);
            onValueChange(next_val);
          }}
          options={[
            { value: 'kjv', label: 'King James Version' },
            { value: 'web', label: 'World English Bible' },
            { value: 'disabled-tr', label: 'Unavailable', disabled: true }
          ]}
        />
      );
    };

    render(<ControlledSelect />);

    const trigger = screen.getByRole('combobox', { name: 'Bible Translation' });
    expect(trigger).toHaveTextContent('King James Version');

    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    const web_option = within(listbox).getByRole('option', { name: 'World English Bible' });
    await user.click(web_option);

    expect(onValueChange).toHaveBeenCalledWith('web');
    expect(trigger).toHaveTextContent('World English Bible');
  });
});

describe('Tabs', () => {
  it('switches_active_tab_via_click_and_keyboard_arrows_using_neutral_variant', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <Tabs
        variant="pill"
        defaultValue="groups"
        onValueChange={onValueChange}
        items={[
          { value: 'groups', label: 'Groups', content: <div>Groups Panel</div> },
          { value: 'meta', label: 'Metadata', content: <div>Metadata Panel</div> },
          { value: 'notes', label: 'Notes', content: <div>Notes Panel</div> }
        ]}
      />
    );

    const tablist = screen.getByRole('tablist');
    expect(tablist).toHaveAttribute('data-variant', 'pill');

    const groups_tab = screen.getByRole('tab', { name: 'Groups' });
    const meta_tab = screen.getByRole('tab', { name: 'Metadata' });
    expect(groups_tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Groups Panel');

    await user.click(meta_tab);
    expect(onValueChange).toHaveBeenCalledWith('meta');
    expect(meta_tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Metadata Panel');

    meta_tab.focus();
    await user.keyboard('{ArrowRight}');
    const notes_tab = screen.getByRole('tab', { name: 'Notes' });
    expect(notes_tab).toHaveFocus();
    expect(notes_tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Notes Panel');
  });
});

describe('Tooltip', () => {
  it('displays_portaled_tooltip_with_shortcut_on_focus_or_hover', async () => {
    const user = userEvent.setup();

    render(
      <Tooltip content="Next Slide" shortcut="Space" placement="bottom" delayDuration={0}>
        <button type="button">Next</button>
      </Tooltip>
    );

    const trigger = screen.getByRole('button', { name: 'Next' });
    await user.hover(trigger);

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Next Slide');
    expect(tooltip).toHaveTextContent('Space');
  });
});

describe('Modal', () => {
  it('renders_open_dialog_with_variant_and_closes_on_Escape_and_close_button', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <Modal
        open={false}
        onOpenChange={onOpenChange}
        title="Delete Song"
        description="This removes the song from your library."
        variant="danger"
        footer={<button type="button">Confirm Delete</button>}
      >
        <p>Are you sure?</p>
      </Modal>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <Modal
        open={true}
        onOpenChange={onOpenChange}
        title="Delete Song"
        description="This removes the song from your library."
        variant="danger"
        footer={<button type="button">Confirm Delete</button>}
      >
        <p>Are you sure?</p>
      </Modal>
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('data-variant', 'danger');
    expect(within(dialog).getByText('Delete Song')).toBeInTheDocument();
    expect(within(dialog).getByText('This removes the song from your library.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Confirm Delete' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    onOpenChange.mockClear();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('ToastHost', () => {
  it('renders_all_tones_prop_driven_and_invokes_onDismiss', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    const toasts: ToastItem[] = [
      { id: 't-info', tone: 'info', title: 'Library indexed', detail: '42 songs ready' },
      { id: 't-ok', tone: 'success', title: 'Backup saved' },
      { id: 't-warn', tone: 'warning', title: 'Media outside folder' },
      { id: 't-err', tone: 'error', title: 'FFmpeg failed', detail: 'Exit code 1' }
    ];

    render(<ToastHost toasts={toasts} onDismiss={onDismiss} />);

    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).toBeInTheDocument();

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-tone', 'error');
    expect(alert).toHaveTextContent('FFmpeg failed');
    expect(alert).toHaveTextContent('Exit code 1');

    const statuses = screen.getAllByRole('status');
    expect(statuses).toHaveLength(3);
    expect(statuses[0]).toHaveAttribute('data-tone', 'info');
    expect(statuses[1]).toHaveAttribute('data-tone', 'success');
    expect(statuses[2]).toHaveAttribute('data-tone', 'warning');

    await user.click(screen.getByRole('button', { name: 'Dismiss Backup saved' }));
    expect(onDismiss).toHaveBeenCalledWith('t-ok');
  });
});

describe('EmptyState', () => {
  it('renders_icon_title_description_and_action_slot', () => {
    render(
      <EmptyState
        icon={<span data-testid="empty-icon" />}
        title="No songs yet"
        description="Import lyrics or create a new song to get started."
        action={<button type="button">New Song</button>}
        variant="panel"
      />
    );

    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();
    expect(screen.getByText('No songs yet')).toBeInTheDocument();
    expect(screen.getByText('Import lyrics or create a new song to get started.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New Song' })).toBeInTheDocument();
  });
});
