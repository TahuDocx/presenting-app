/**
 * renderer/views/gallery/UiGalleryRoot -- Dev kitchen-sink route (#ui) showcasing all 22 UI primitives.
 * Layer: renderer/views/gallery  Rank: 6  (composes views/ui/* only)
 * Invariant: Exercises Dark/Light parity, focus rings, bundled offline fonts, and dark portaled context menus.
 */
import { useEffect, useState } from 'react';
import IconMusic from '@tabler/icons-react/dist/esm/icons/IconMusic.mjs';
import IconPlayerPlay from '@tabler/icons-react/dist/esm/icons/IconPlayerPlay.mjs';
import IconSearch from '@tabler/icons-react/dist/esm/icons/IconSearch.mjs';
import IconSettings from '@tabler/icons-react/dist/esm/icons/IconSettings.mjs';
import IconSun from '@tabler/icons-react/dist/esm/icons/IconSun.mjs';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  ContextMenu,
  Divider,
  EmptyState,
  IconButton,
  Menubar,
  Modal,
  NumberInput,
  Radio,
  RadioGroup,
  Select,
  Slider,
  Spinner,
  Tabs,
  Textarea,
  TextInput,
  ToastHost,
  Toggle,
  Tooltip
} from '../ui';
import type { ContextMenuEntry, MenubarMenuSpec, ToastItem } from '../ui';

const SAMPLE_MENUS: MenubarMenuSpec[] = [
  {
    id: 'file',
    label: 'File',
    items: [
      { id: 'new-song', label: 'New Song…', shortcut: 'Ctrl+N' },
      { id: 'open-lib', label: 'Relocate Library…' },
      { type: 'separator' },
      { id: 'backup', label: 'Backup Library Now…' }
    ]
  },
  {
    id: 'edit',
    label: 'Edit',
    items: [
      { id: 'undo', label: 'Undo', shortcut: 'Ctrl+Z' },
      { id: 'redo', label: 'Redo', shortcut: 'Ctrl+Y' }
    ]
  },
  {
    id: 'view',
    label: 'View',
    items: [
      { id: 'grid', label: 'Grid View' },
      { id: 'list', label: 'List View' }
    ]
  }
];

const CARD_CONTEXT_ITEMS: ContextMenuEntry[] = [
  { id: 'present', label: 'Present Live', shortcut: 'Enter' },
  { id: 'quick-edit', label: 'Quick Edit Lyrics…', shortcut: 'Ctrl+E' },
  {
    type: 'submenu',
    id: 'section-type',
    label: 'Section Type',
    items: [
      { id: 'verse', label: 'Verse' },
      { id: 'chorus', label: 'Chorus' },
      { id: 'bridge', label: 'Bridge' }
    ]
  },
  { type: 'separator' },
  { id: 'delete', label: 'Delete Slide', danger: true }
];

const INITIAL_TOASTS: ToastItem[] = [
  {
    id: 'toast-1',
    tone: 'info',
    title: 'Design system synced',
    detail: '152 FigCraft variables active'
  },
  {
    id: 'toast-2',
    tone: 'success',
    title: 'Offline fonts loaded',
    detail: '7 bundled font families ready'
  }
];

/**
 * Render the #ui kitchen-sink gallery for visual and manual QA across all 22 UI primitives.
 * Side effect: updates document.documentElement.dataset.theme when Dark/Light mode is toggled.
 */
export const UiGalleryRoot = () => {
  const [theme_mode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [toggle_checked, setToggleChecked] = useState<boolean>(true);
  const [checkbox_checked, setCheckboxChecked] = useState<boolean | 'indeterminate'>('indeterminate');
  const [radio_value, setRadioValue] = useState<string>('slide');
  const [number_val, setNumberVal] = useState<number>(4);
  const [slider_val, setSliderVal] = useState<number[]>([72]);
  const [select_val, setSelectVal] = useState<string>('kjv');
  const [text_val, setTextVal] = useState<string>('Amazing Grace');
  const [notes_val, setNotesVal] = useState<string>('Right-click here for dark studio text menu');
  const [is_modal_open, setIsModalOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>(INITIAL_TOASTS);

  useEffect(() => {
    document.documentElement.dataset.theme = theme_mode;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme_mode]);

  return (
    <div
      data-testid="ui-gallery"
      style={{
        minHeight: '100vh',
        background: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--family-ui)',
        padding: 'var(--spacing-24)',
        display: 'grid',
        gap: 'var(--spacing-20)'
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--bg-titlebar)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: 'var(--spacing-10) var(--spacing-16)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-12)' }}>
          <strong style={{ fontSize: 'var(--font-size-16)' }}>presenting-app UI Gallery (#ui)</strong>
          <Badge tone="accent">22 Primitives</Badge>
          <Menubar menus={SAMPLE_MENUS} ariaLabel="Gallery menubar" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-8)' }}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              window.location.hash = '';
            }}
          >
            Back to Dev Harness
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          >
            <IconSun size={16} />
            <span>{theme_mode === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>
          </Button>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--spacing-16)' }}>
        <Card variant="default">
          <div style={{ display: 'grid', gap: 'var(--spacing-12)' }}>
            <strong>Buttons, Badges & Chips</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-8)', alignItems: 'center' }}>
              <Button variant="primary" size="sm">Present</Button>
              <Button variant="secondary" size="sm">Save song</Button>
              <Button variant="ghost" size="sm">Cancel</Button>
              <Button variant="danger" size="sm">Delete</Button>
              <Button variant="primary" size="sm" loading>Transcoding</Button>
              <Tooltip content="Play selected slide" shortcut="Space">
                <IconButton label="Play" icon={<IconPlayerPlay size={16} />} variant="primary" size="sm" />
              </Tooltip>
              <IconButton label="Settings" icon={<IconSettings size={16} />} variant="ghost" size="sm" />
              <Spinner size="sm" />
            </div>
            <Divider />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-6)' }}>
              <Badge tone="neutral">Neutral</Badge>
              <Badge tone="accent">LIVE</Badge>
              <Badge tone="success">Ready</Badge>
              <Badge tone="warning">Out of Folder</Badge>
              <Badge tone="danger">Missing</Badge>
              <Badge tone="info">FTS5</Badge>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-6)' }}>
              <Chip selected onRemove={() => undefined}>Verse 1</Chip>
              <Chip>Chorus</Chip>
              <Chip>Bridge</Chip>
            </div>
          </div>
        </Card>

        <Card variant="elevated">
          <div style={{ display: 'grid', gap: 'var(--spacing-12)' }}>
            <strong>Selection, Toggles & Sliders</strong>
            <div style={{ display: 'flex', gap: 'var(--spacing-16)', alignItems: 'center', flexWrap: 'wrap' }}>
              <Toggle checked={toggle_checked} onCheckedChange={setToggleChecked} label="Audience Output" />
              <Checkbox checked={checkbox_checked} onCheckedChange={setCheckboxChecked} label="Show Verse Numbers" />
            </div>
            <RadioGroup value={radio_value} onValueChange={setRadioValue} ariaLabel="Background priority">
              <div style={{ display: 'flex', gap: 'var(--spacing-12)' }}>
                <Radio value="slide" label="Keep slide background" />
                <Radio value="media" label="Keep playing background" />
              </div>
            </RadioGroup>
            <div style={{ display: 'flex', gap: 'var(--spacing-12)', alignItems: 'center' }}>
              <NumberInput
                label="Max lines per slide"
                value={number_val}
                onChange={setNumberVal}
                min={1}
                max={12}
              />
              <Select
                ariaLabel="Bible translation"
                value={select_val}
                onValueChange={setSelectVal}
                options={[
                  { value: 'kjv', label: 'KJV (King James)' },
                  { value: 'web', label: 'WEB (World English)' }
                ]}
              />
            </div>
            <Slider
              ariaLabel="Master audio volume"
              value={slider_val}
              onValueChange={setSliderVal}
              min={0}
              max={100}
            />
          </div>
        </Card>

        <Card variant="default">
          <div style={{ display: 'grid', gap: 'var(--spacing-12)' }}>
            <strong>Inputs & Dark Context Menus (Right-Click Test)</strong>
            <TextInput
              data-testid="gallery-text-input"
              label="Song Title"
              value={text_val}
              onChange={(event) => setTextVal(event.target.value)}
              helperText="Right-click input for dark studio Undo/Redo/Paste menu"
            />
            <Textarea
              data-testid="gallery-textarea"
              label="Slide Lyrics"
              value={notes_val}
              onChange={(event) => setNotesVal(event.target.value)}
              rows={3}
            />
            <ContextMenu items={CARD_CONTEXT_ITEMS}>
              <Card variant="selected" data-testid="gallery-context-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Right-click this selected Slide Card</span>
                  <IconSearch size={16} />
                </div>
              </Card>
            </ContextMenu>
          </div>
        </Card>

        <Card variant="default">
          <div style={{ display: 'grid', gap: 'var(--spacing-12)' }}>
            <strong>Tabs, Modal, EmptyState & Offline Fonts</strong>
            <Tabs
              defaultValue="media"
              variant="pill"
              items={[
                { value: 'media', label: 'Media', content: <span>Media Bin preview (neutral active border)</span> },
                { value: 'bible', label: 'Bible', content: <span>KJV / WEB FTS5 lookup</span> },
                { value: 'timers', label: 'Timers', content: <span>Countdown & Clock</span> }
              ]}
            />
            <div style={{ display: 'flex', gap: 'var(--spacing-8)' }}>
              <Button variant="secondary" size="sm" onClick={() => setIsModalOpen(true)}>
                Open Modal Dialog
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setToasts((prev) => [
                    ...prev,
                    { id: `toast-${Date.now()}`, tone: 'warning', title: 'Sample toast notification' }
                  ])
                }
              >
                Push Toast
              </Button>
            </div>
            <EmptyState
              icon={<IconMusic size={24} />}
              title="No songs selected"
              description="Choose a song or presentation from the Library."
            />
          </div>
        </Card>
      </div>

      <Card variant="default">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--spacing-12)' }}>
          <div style={{ fontFamily: 'var(--family-ui)' }}>Inter — Studio UI & body text</div>
          <div style={{ fontFamily: 'var(--family-sans-alt)' }}>Noto Sans — International script fallback</div>
          <div style={{ fontFamily: 'var(--family-serif)' }}>Lora — Scripture & classic readings</div>
          <div style={{ fontFamily: 'var(--family-serif-display)' }}>Playfair Display — Liturgy headers</div>
          <div style={{ fontFamily: 'var(--family-display)' }}>Montserrat — Worship display titles</div>
          <div style={{ fontFamily: 'var(--family-condensed)' }}>Bebas Neue — Condensed announcement</div>
          <div style={{ fontFamily: 'var(--family-mono)', fontVariantNumeric: 'tabular-nums' }}>
            JetBrains Mono — 04:59 · [G]
          </div>
        </div>
      </Card>

      <Modal
        open={is_modal_open}
        onOpenChange={setIsModalOpen}
        title="Song Properties"
        description="Edit metadata without altering the immutable song slug."
        footer={
          <div style={{ display: 'flex', gap: 'var(--spacing-8)', justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={() => setIsModalOpen(false)}>Save song</Button>
          </div>
        }
      >
        <TextInput label="Author" defaultValue="John Newton" />
      </Modal>

      <ToastHost
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
      />
    </div>
  );
};
