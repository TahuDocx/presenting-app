/**
 * renderer/views/control/SettingsModal -- FigCraft #4095 tabbed Settings modal splitting machine vs portable library settings, plus Presenter Clicker Rejection tier 1.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, ShortcutEditorBody, shared/shortcuts, and control/settings stores)
 * Invariant: Machine settings persist to settings.machine.json (appDataDir); portable settings persist to settings.library.json (libraryDir).
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconFolder from '@tabler/icons-react/icons/IconFolder';
import IconLock from '@tabler/icons-react/icons/IconLock';
import IconLogout from '@tabler/icons-react/icons/IconLogout';
import IconRefresh from '@tabler/icons-react/icons/IconRefresh';
import { useEffect, useMemo, useState } from 'react';
import {
  findClickerShortcutConflicts,
  formatShortcutLabel,
  normalizeClickerKeys,
  parseKeyboardEventToShortcut
} from '../../../shared/shortcuts';
import type {
  BackgroundPriority,
  EmptyBackgroundSpec,
  EndOfDeckAction,
  InitialOutputMode,
  LibrarySettings,
  MachineSettings,
  MediaClickBehavior,
  SongEmptySlideMode
} from '../../../shared/types';
import { isMacPlatform } from '../../lib/platform';
import { pickFolderViaIpc } from '../../model/data/library';
import { qrSvgToDataUrl } from '../../model/data/remote';
import { rebuildLibrarySearchIndex } from '../../model/data/songs';
import { useControlStore } from '../../model/stores/control-store';
import type { SettingsTabId } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Badge, Button, Chip, Modal, NumberInput, Select, Toggle } from '../ui';
import type { SelectOption } from '../ui';
import { ShortcutEditorBody } from './ShortcutEditorBody';

interface SettingsNavItem {
  id: SettingsTabId;
  label: string;
  scope: 'machine' | 'library' | 'mixed';
}

const SETTINGS_NAV: readonly SettingsNavItem[] = [
  { id: 'general', label: 'General', scope: 'mixed' },
  { id: 'display', label: 'Display / Output', scope: 'mixed' },
  { id: 'media', label: 'Media', scope: 'library' },
  { id: 'bible', label: 'Bible', scope: 'library' },
  { id: 'audio', label: 'Audio', scope: 'machine' },
  { id: 'remote', label: 'Remote', scope: 'machine' },
  { id: 'reliability', label: 'Reliability', scope: 'library' },
  { id: 'shortcuts', label: 'Shortcuts', scope: 'library' },
  { id: 'clicker', label: 'Presenter Clicker', scope: 'library' }
];

const AUTO_DISPLAY_VALUE = '__auto__';

const THEME_OPTIONS: SelectOption[] = [
  { value: 'dark', label: 'Dark (Studio Default)' },
  { value: 'light', label: 'Light' }
];

const EMPTY_SLIDE_OPTIONS: SelectOption[] = [
  { value: 'none', label: 'None' },
  { value: 'start', label: 'Start of song' },
  { value: 'end', label: 'End of song' },
  { value: 'both', label: 'Start & End' }
];

const END_OF_DECK_OPTIONS: SelectOption[] = [
  { value: 'stop', label: 'Stop at last slide' },
  { value: 'clear', label: 'Clear lyrics' },
  { value: 'advance', label: 'Advance to next item' }
];

const INITIAL_OUTPUT_OPTIONS: SelectOption[] = [
  { value: 'black', label: 'Black screen' },
  { value: 'logo', label: 'Logo screen' }
];

const BG_PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'slide', label: 'Slide background overrides media' },
  { value: 'media', label: 'Media Bin background stays on top' }
];

const EMPTY_BG_MODE_OPTIONS: SelectOption[] = [
  { value: 'black', label: 'Solid Black' },
  { value: 'logo', label: 'Logo Media' },
  { value: 'media', label: 'Custom Media Item' }
];

const CROSS_ITEM_NEXT_OPTIONS: SelectOption[] = [
  { value: 'nextItem', label: 'Show next service item preview' },
  { value: 'blank', label: 'Show blank at item end' }
];

const MEDIA_CLICK_OPTIONS: SelectOption[] = [
  { value: 'singlePreviewDoubleShow', label: 'Single-click preview · Double-click show' },
  { value: 'singleClickShow', label: 'Single-click shows live immediately' }
];

function formatScopeBadge(scope: SettingsNavItem['scope']): string {
  switch (scope) {
    case 'machine':
      return 'This computer';
    case 'library':
      return 'Library (portable)';
    case 'mixed':
      return 'Computer & Library';
  }
}

function formatScopeFooter(scope: SettingsNavItem['scope']): string {
  switch (scope) {
    case 'machine':
      return 'Saved on this computer (settings.machine.json)';
    case 'library':
      return 'Saved in library folder (settings.library.json)';
    case 'mixed':
      return 'Machine settings stay local · Library defaults travel with library folder';
  }
}

/**
 * Render the 900x620 tabbed Settings modal (FigCraft #4095) with machine/portable split,
 * folder relocation, Presenter Clicker Rejection tier-1 Detect & conflict warning, and Shortcuts.
 */
export function SettingsModal() {
  const open = useControlStore((s) => s.settingsModalOpen);
  const active_tab = useControlStore((s) => s.settingsActiveTab);
  const closeSettingsModal = useControlStore((s) => s.closeSettingsModal);
  const setSettingsActiveTab = useControlStore((s) => s.setSettingsActiveTab);
  const applySettingsUpdate = useControlStore((s) => s.applySettingsUpdate);
  const relocateLibraryFolder = useControlStore((s) => s.relocateLibraryFolder);
  const overrideLibraryLock = useControlStore((s) => s.overrideLibraryLock);
  const resetShortcuts = useControlStore((s) => s.resetShortcuts);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);
  const setClickerDetectActive = useControlStore((s) => s.setClickerDetectActive);
  const clicker_detect_active = useControlStore((s) => s.clickerDetectActive);

  const displays = useControlStore((s) => s.displays);
  const media_items = useControlStore((s) => s.mediaItems);
  const shortcuts = useControlStore((s) => s.shortcuts);
  const library_lock = useControlStore((s) => s.libraryLock);
  const remote_status = useControlStore((s) => s.remoteStatus);
  const loadRemoteStatus = useControlStore((s) => s.loadRemoteStatus);
  const setRemoteEnabled = useControlStore((s) => s.setRemoteEnabled);
  const regenerateRemotePin = useControlStore((s) => s.regenerateRemotePin);
  const revokeRemoteSessions = useControlStore((s) => s.revokeRemoteSessions);
  const selectRemoteInterface = useControlStore((s) => s.selectRemoteInterface);

  const machine = useSettingsStore((s) => s.machine);
  const library = useSettingsStore((s) => s.library);

  const [machine_draft, setMachineDraft] = useState<MachineSettings>(machine);
  const [library_draft, setLibraryDraft] = useState<LibrarySettings>(library);
  const [saving, setSaving] = useState(false);
  const [remote_url_copied, setRemoteUrlCopied] = useState(false);
  const is_mac = isMacPlatform();

  const remote_qr_url = useMemo(
    () => qrSvgToDataUrl(remote_status?.qrSvg ?? null),
    [remote_status?.qrSvg]
  );

  const remote_interface_options = useMemo<SelectOption[]>(
    () =>
      (remote_status?.interfaces ?? []).map((item) => ({
        value: item.address,
        label: `${item.name} (${item.address})`
      })),
    [remote_status?.interfaces]
  );

  useEffect(() => {
    if (open && active_tab === 'remote') {
      void loadRemoteStatus();
    }
  }, [open, active_tab, loadRemoteStatus]);

  useEffect(() => {
    if (open) {
      setMachineDraft({
        ...machine,
        remote: { ...machine.remote },
        workspaceLayout: { ...machine.workspaceLayout }
      });
      setLibraryDraft({
        ...library,
        defaultTemplates: { ...library.defaultTemplates },
        emptyBackground:
          library.emptyBackground.mode === 'media'
            ? { mode: 'media', media: { ...library.emptyBackground.media } }
            : { mode: library.emptyBackground.mode },
        clickerRejection: {
          enabled: library.clickerRejection.enabled,
          keys: [...library.clickerRejection.keys]
        }
      });
      setSaving(false);
    }
  }, [open, machine, library]);

  useEffect(() => {
    if (!open || active_tab !== 'clicker') {
      setClickerDetectActive(false);
    }
  }, [open, active_tab, setClickerDetectActive]);

  // Capture-phase key listener while Detecting presenter clicker keys.
  useEffect(() => {
    if (!open || !clicker_detect_active) {
      return;
    }
    const handleDetectKey = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      const has_modifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      if (event.key === 'Escape' && !has_modifier) {
        setClickerDetectActive(false);
        return;
      }
      const binding = parseKeyboardEventToShortcut(event, is_mac);
      if (!binding) {
        return;
      }
      setLibraryDraft((prev) => ({
        ...prev,
        clickerRejection: {
          ...prev.clickerRejection,
          keys: normalizeClickerKeys([...prev.clickerRejection.keys, binding])
        }
      }));
    };
    window.addEventListener('keydown', handleDetectKey, true);
    return () => {
      window.removeEventListener('keydown', handleDetectKey, true);
    };
  }, [open, clicker_detect_active, is_mac, setClickerDetectActive]);

  const current_nav = SETTINGS_NAV.find((item) => item.id === active_tab) ?? SETTINGS_NAV[0];
  const visual_media_items = useMemo(
    () => media_items.filter((item) => item.kind === 'image' || item.kind === 'video'),
    [media_items]
  );
  const display_options = useMemo<SelectOption[]>(
    () => [
      { value: AUTO_DISPLAY_VALUE, label: 'Automatic (non-primary display)' },
      ...displays.map((d) => ({ value: d.id, label: d.label }))
    ],
    [displays]
  );
  const stage_display_options = useMemo<SelectOption[]>(
    () => [
      { value: AUTO_DISPLAY_VALUE, label: 'Automatic (next free display)' },
      ...displays.map((d) => ({ value: d.id, label: d.label }))
    ],
    [displays]
  );
  const empty_bg_media_options = useMemo<SelectOption[]>(
    () =>
      visual_media_items.map((item) => ({
        value: item.mediaUrl,
        label: item.name
      })),
    [visual_media_items]
  );

  const clicker_conflicts = useMemo(
    () => findClickerShortcutConflicts(library_draft.clickerRejection.keys, shortcuts),
    [library_draft.clickerRejection.keys, shortcuts]
  );

  const [rebuilding_index, setRebuildingIndex] = useState(false);

  const handleRebuildSearchIndex = async (): Promise<void> => {
    setRebuildingIndex(true);
    try {
      const res = await rebuildLibrarySearchIndex();
      if (!res.ok) {
        useToastsStore.getState().reportError(res.error, 'Failed to rebuild search index');
        return;
      }
      useToastsStore.getState().pushToast({
        tone: 'info',
        title: 'Search index rebuilt',
        detail: `${res.data.songsIndexed} songs, ${res.data.presentationsIndexed} presentations in ${res.data.durationMs} ms`
      });
    } finally {
      setRebuildingIndex(false);
    }
  };

  const handlePickLibraryFolder = async (): Promise<void> => {
    const res = await pickFolderViaIpc(
      'Choose Library Folder',
      machine_draft.libraryFolder ?? undefined
    );
    if (res.ok && res.data) {
      await relocateLibraryFolder(res.data);
    }
  };

  const handlePickMediaFolder = async (): Promise<void> => {
    const res = await pickFolderViaIpc(
      'Choose Media Folder',
      library_draft.mediaFolder ?? undefined
    );
    if (res.ok && res.data) {
      setLibraryDraft((prev) => ({ ...prev, mediaFolder: res.data }));
    }
  };

  const handleEmptyBgModeChange = (next_mode: string): void => {
    if (next_mode === 'black') {
      setLibraryDraft((prev) => ({ ...prev, emptyBackground: { mode: 'black' } }));
      return;
    }
    if (next_mode === 'logo') {
      setLibraryDraft((prev) => ({ ...prev, emptyBackground: { mode: 'logo' } }));
      return;
    }
    const first_media = visual_media_items[0];
    if (!first_media) {
      return;
    }
    const spec: EmptyBackgroundSpec = {
      mode: 'media',
      media: {
        kind: first_media.kind === 'video' ? 'video' : 'image',
        src: first_media.mediaUrl,
        fit: 'cover',
        ...(first_media.kind === 'video' ? { muted: true, loop: true } : {})
      }
    };
    setLibraryDraft((prev) => ({ ...prev, emptyBackground: spec }));
  };

  const handleEmptyBgMediaSelect = (media_url: string): void => {
    const found = visual_media_items.find((item) => item.mediaUrl === media_url);
    if (!found) {
      return;
    }
    setLibraryDraft((prev) => ({
      ...prev,
      emptyBackground: {
        mode: 'media',
        media: {
          kind: found.kind === 'video' ? 'video' : 'image',
          src: found.mediaUrl,
          fit: 'cover',
          ...(found.kind === 'video' ? { muted: true, loop: true } : {})
        }
      }
    }));
  };

  const { machine_patch, library_patch, has_changes } = useMemo(() => {
    const next_machine_patch: Partial<MachineSettings> = {};
    if (machine_draft.outputMonitor !== machine.outputMonitor) {
      next_machine_patch.outputMonitor = machine_draft.outputMonitor;
    }
    if (machine_draft.stageMonitor !== machine.stageMonitor) {
      next_machine_patch.stageMonitor = machine_draft.stageMonitor;
    }
    if (machine_draft.confidenceMonitor !== machine.confidenceMonitor) {
      next_machine_patch.confidenceMonitor = machine_draft.confidenceMonitor;
    }
    if (machine_draft.safeAreaPct !== machine.safeAreaPct) {
      next_machine_patch.safeAreaPct = machine_draft.safeAreaPct;
    }
    if (
      machine_draft.remote.enabled !== machine.remote.enabled ||
      machine_draft.remote.port !== machine.remote.port
    ) {
      next_machine_patch.remote = { ...machine_draft.remote };
    }
    if (machine_draft.pinLength !== machine.pinLength) {
      next_machine_patch.pinLength = machine_draft.pinLength;
    }

    const next_library_patch: Partial<LibrarySettings> = {};
    if (!library_lock.readOnly) {
      if (library_draft.theme !== library.theme) next_library_patch.theme = library_draft.theme;
      if (library_draft.mediaFolder !== library.mediaFolder) {
        next_library_patch.mediaFolder = library_draft.mediaFolder;
      }
      if (library_draft.logoMedia !== library.logoMedia) {
        next_library_patch.logoMedia = library_draft.logoMedia;
      }
      if (library_draft.maxLinesPerSlide !== library.maxLinesPerSlide) {
        next_library_patch.maxLinesPerSlide = library_draft.maxLinesPerSlide;
      }
      if (library_draft.defaultSongEmptySlide !== library.defaultSongEmptySlide) {
        next_library_patch.defaultSongEmptySlide = library_draft.defaultSongEmptySlide;
      }
      if (library_draft.endOfDeckAction !== library.endOfDeckAction) {
        next_library_patch.endOfDeckAction = library_draft.endOfDeckAction;
      }
      if (library_draft.initialOutput !== library.initialOutput) {
        next_library_patch.initialOutput = library_draft.initialOutput;
      }
      if (library_draft.crossItemNext !== library.crossItemNext) {
        next_library_patch.crossItemNext = library_draft.crossItemNext;
      }
      if (library_draft.versesPerSlide !== library.versesPerSlide) {
        next_library_patch.versesPerSlide = library_draft.versesPerSlide;
      }
      if (library_draft.showVerseNumbers !== library.showVerseNumbers) {
        next_library_patch.showVerseNumbers = library_draft.showVerseNumbers;
      }
      if (library_draft.autosaveIntervalMs !== library.autosaveIntervalMs) {
        next_library_patch.autosaveIntervalMs = library_draft.autosaveIntervalMs;
      }
      if (library_draft.backupKeepN !== library.backupKeepN) {
        next_library_patch.backupKeepN = library_draft.backupKeepN;
      }
      if (library_draft.confirmOnDelete !== library.confirmOnDelete) {
        next_library_patch.confirmOnDelete = library_draft.confirmOnDelete;
      }
      if (library_draft.reopenLastOnStartup !== library.reopenLastOnStartup) {
        next_library_patch.reopenLastOnStartup = library_draft.reopenLastOnStartup;
      }
      if (library_draft.autoShrinkMinPt !== library.autoShrinkMinPt) {
        next_library_patch.autoShrinkMinPt = library_draft.autoShrinkMinPt;
      }
      if (library_draft.mediaClickBehavior !== library.mediaClickBehavior) {
        next_library_patch.mediaClickBehavior = library_draft.mediaClickBehavior;
      }
      if (library_draft.backgroundPriority !== library.backgroundPriority) {
        next_library_patch.backgroundPriority = library_draft.backgroundPriority;
      }
      if (
        JSON.stringify(library_draft.emptyBackground) !== JSON.stringify(library.emptyBackground)
      ) {
        next_library_patch.emptyBackground = library_draft.emptyBackground;
      }
      if (
        JSON.stringify(library_draft.clickerRejection) !==
        JSON.stringify(library.clickerRejection)
      ) {
        next_library_patch.clickerRejection = {
          enabled: library_draft.clickerRejection.enabled,
          keys: [...library_draft.clickerRejection.keys]
        };
      }
    }

    const dirty =
      Object.keys(next_machine_patch).length > 0 || Object.keys(next_library_patch).length > 0;
    return {
      machine_patch: next_machine_patch,
      library_patch: next_library_patch,
      has_changes: dirty
    };
  }, [machine_draft, machine, library_draft, library, library_lock.readOnly]);

  const commitChanges = async (close_after: boolean): Promise<void> => {
    if (saving) {
      return;
    }
    if (!has_changes) {
      if (close_after) {
        closeSettingsModal();
      }
      return;
    }
    setSaving(true);
    try {
      const ok = await applySettingsUpdate(machine_patch, library_patch);
      if (ok && close_after) {
        closeSettingsModal();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next_open) => {
        if (!next_open) {
          closeSettingsModal();
        }
      }}
      title={
        <span className="studio-settings-title-row">
          <span>Settings</span>
          <Badge tone="neutral" data-testid="settings-scope-badge">
            {formatScopeBadge(current_nav.scope)}
          </Badge>
        </span>
      }
      className="studio-settings-modal"
      footer={
        <div className="studio-settings-footer">
          <span className="studio-mono studio-meta-label">
            {formatScopeFooter(current_nav.scope)}
          </span>
          <div className="studio-settings-footer-actions">
            {active_tab === 'shortcuts' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  requestDangerConfirm({
                    title: 'Reset Keyboard Shortcuts',
                    description: 'Do you really want to reset all keyboard shortcuts to defaults?',
                    detail: 'All custom key bindings you recorded will be replaced.',
                    confirmLabel: 'Reset Defaults',
                    onConfirm: () => resetShortcuts()
                  });
                }}
              >
                Reset Defaults
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              data-testid="settings-cancel"
              onClick={closeSettingsModal}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              data-testid="settings-apply"
              disabled={!has_changes || saving}
              onClick={() => void commitChanges(false)}
            >
              Apply
            </Button>
            <Button
              size="sm"
              variant="primary"
              data-testid="settings-save"
              disabled={saving}
              onClick={() => void commitChanges(true)}
            >
              OK
            </Button>
          </div>
        </div>
      }
    >
      <div className="studio-settings-body" data-testid="settings-modal-body">
        <nav className="studio-settings-nav" aria-label="Settings Categories">
          {SETTINGS_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className="studio-settings-nav-item"
              data-testid={`settings-tab-${item.id}`}
              data-active={String(active_tab === item.id)}
              aria-current={active_tab === item.id ? 'page' : undefined}
              onClick={() => setSettingsActiveTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="studio-settings-content" data-testid={`settings-panel-${active_tab}`}>
          {active_tab === 'general' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">LIBRARY LOCATION (THIS COMPUTER)</div>
                <div className="studio-settings-path-row">
                  <span className="studio-mono studio-settings-path" data-testid="settings-library-folder">
                    {machine_draft.libraryFolder ?? 'Default application data folder'}
                  </span>
                  <div className="studio-settings-row-actions">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handlePickLibraryFolder()}
                    >
                      <IconFolder size={14} stroke={2} />
                      Change Folder…
                    </Button>
                    {machine_draft.libraryFolder && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void relocateLibraryFolder(null)}
                      >
                        Use Default
                      </Button>
                    )}
                  </div>
                </div>
                <div className="studio-settings-field-row">
                  <span>Full-Text Search Index (FTS5)</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={rebuilding_index}
                    data-testid="rebuild-search-index-btn"
                    onClick={() => void handleRebuildSearchIndex()}
                  >
                    <IconRefresh size={14} stroke={2} />
                    {rebuilding_index ? 'Rebuilding…' : 'Rebuild Search Index'}
                  </Button>
                </div>
              </div>

              <div className="studio-settings-card">
                <div className="studio-settings-card-title">STUDIO &amp; SONG DEFAULTS (PORTABLE)</div>
                <div className="studio-settings-field-row">
                  <span>Appearance Theme</span>
                  <Select
                    ariaLabel="Appearance Theme"
                    value={library_draft.theme}
                    options={THEME_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        theme: value === 'light' ? 'light' : 'dark'
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Default Max Lines per Slide</span>
                  <NumberInput
                    ariaLabel="Default Max Lines per Slide"
                    value={library_draft.maxLinesPerSlide}
                    min={1}
                    max={16}
                    step={1}
                    onChange={(val) =>
                      setLibraryDraft((prev) => ({ ...prev, maxLinesPerSlide: val }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Default Song Empty Slide</span>
                  <Select
                    ariaLabel="Default Song Empty Slide"
                    value={library_draft.defaultSongEmptySlide}
                    options={EMPTY_SLIDE_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        defaultSongEmptySlide: value as SongEmptySlideMode
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Auto-Shrink Minimum Size (pt)</span>
                  <NumberInput
                    ariaLabel="Auto-Shrink Minimum Size (pt)"
                    value={library_draft.autoShrinkMinPt}
                    min={8}
                    max={72}
                    step={1}
                    onChange={(val) =>
                      setLibraryDraft((prev) => ({ ...prev, autoShrinkMinPt: val }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>End of Deck Behavior</span>
                  <Select
                    ariaLabel="End of Deck Behavior"
                    value={library_draft.endOfDeckAction}
                    options={END_OF_DECK_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        endOfDeckAction: value as EndOfDeckAction
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Confirm before deleting items</span>
                  <Toggle
                    ariaLabel="Confirm before deleting items"
                    checked={library_draft.confirmOnDelete}
                    onCheckedChange={(checked) =>
                      setLibraryDraft((prev) => ({ ...prev, confirmOnDelete: checked }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Reopen last Service Plan on startup</span>
                  <Toggle
                    ariaLabel="Reopen last Service Plan on startup"
                    checked={library_draft.reopenLastOnStartup}
                    onCheckedChange={(checked) =>
                      setLibraryDraft((prev) => ({ ...prev, reopenLastOnStartup: checked }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {active_tab === 'display' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">MONITOR &amp; SAFE AREA (THIS COMPUTER)</div>
                <div className="studio-settings-field-row">
                  <span>Audience Output Display</span>
                  <Select
                    ariaLabel="Audience Output Display"
                    value={machine_draft.outputMonitor ?? AUTO_DISPLAY_VALUE}
                    options={display_options}
                    onValueChange={(value) =>
                      setMachineDraft((prev) => ({
                        ...prev,
                        outputMonitor: value === AUTO_DISPLAY_VALUE ? null : value
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Stage Display</span>
                  <Select
                    ariaLabel="Stage Display"
                    value={machine_draft.stageMonitor ?? AUTO_DISPLAY_VALUE}
                    options={stage_display_options}
                    onValueChange={(value) =>
                      setMachineDraft((prev) => ({
                        ...prev,
                        stageMonitor: value === AUTO_DISPLAY_VALUE ? null : value
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Confidence Display</span>
                  <Select
                    ariaLabel="Confidence Display"
                    value={machine_draft.confidenceMonitor ?? AUTO_DISPLAY_VALUE}
                    options={stage_display_options}
                    onValueChange={(value) =>
                      setMachineDraft((prev) => ({
                        ...prev,
                        confidenceMonitor: value === AUTO_DISPLAY_VALUE ? null : value
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Title-Safe Foreground Inset (%)</span>
                  <NumberInput
                    ariaLabel="Title-Safe Foreground Inset (%)"
                    value={machine_draft.safeAreaPct}
                    min={0}
                    max={15}
                    step={1}
                    onChange={(val) => setMachineDraft((prev) => ({ ...prev, safeAreaPct: val }))}
                  />
                </div>
              </div>

              <div className="studio-settings-card">
                <div className="studio-settings-card-title">OUTPUT BEHAVIOR (PORTABLE)</div>
                <div className="studio-settings-field-row">
                  <span>Initial Output on Startup</span>
                  <Select
                    ariaLabel="Initial Output on Startup"
                    value={library_draft.initialOutput}
                    options={INITIAL_OUTPUT_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        initialOutput: value as InitialOutputMode
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Background Priority</span>
                  <Select
                    ariaLabel="Background Priority"
                    value={library_draft.backgroundPriority}
                    options={BG_PRIORITY_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        backgroundPriority: value as BackgroundPriority
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Empty Background Fallback</span>
                  <Select
                    ariaLabel="Empty Background Fallback"
                    value={library_draft.emptyBackground.mode}
                    options={EMPTY_BG_MODE_OPTIONS}
                    onValueChange={handleEmptyBgModeChange}
                  />
                </div>
                {library_draft.emptyBackground.mode === 'media' && (
                  <div className="studio-settings-field-row">
                    <span>Fallback Media Item</span>
                    {empty_bg_media_options.length > 0 ? (
                      <Select
                        ariaLabel="Fallback Media Item"
                        value={library_draft.emptyBackground.media.src}
                        options={empty_bg_media_options}
                        onValueChange={handleEmptyBgMediaSelect}
                      />
                    ) : (
                      <span className="studio-meta-label">Import an image/video in Media first</span>
                    )}
                  </div>
                )}
                <div className="studio-settings-field-row">
                  <span>Stage Cross-Item Next Preview</span>
                  <Select
                    ariaLabel="Stage Cross-Item Next Preview"
                    value={library_draft.crossItemNext}
                    options={CROSS_ITEM_NEXT_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        crossItemNext: value === 'blank' ? 'blank' : 'nextItem'
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {active_tab === 'media' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">MEDIA BIN SETTINGS (PORTABLE)</div>
                <div className="studio-settings-path-row">
                  <span className="studio-mono studio-settings-path">
                    {library_draft.mediaFolder ?? 'Default (<library>/media)'}
                  </span>
                  <div className="studio-settings-row-actions">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handlePickMediaFolder()}
                    >
                      <IconFolder size={14} stroke={2} />
                      Change Folder…
                    </Button>
                    {library_draft.mediaFolder && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setLibraryDraft((prev) => ({ ...prev, mediaFolder: null }))
                        }
                      >
                        Use Default
                      </Button>
                    )}
                  </div>
                </div>
                <div className="studio-settings-field-row">
                  <span>Thumbnail Click Behavior</span>
                  <Select
                    ariaLabel="Thumbnail Click Behavior"
                    value={library_draft.mediaClickBehavior}
                    options={MEDIA_CLICK_OPTIONS}
                    onValueChange={(value) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        mediaClickBehavior: value as MediaClickBehavior
                      }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Logo Screen Media</span>
                  <div className="studio-settings-row-actions">
                    <span className="studio-meta-label">
                      {library_draft.logoMedia ? 'Custom media set' : 'Built-in LOGO badge'}
                    </span>
                    {library_draft.logoMedia && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setLibraryDraft((prev) => ({ ...prev, logoMedia: null }))
                        }
                      >
                        Clear Logo
                      </Button>
                    )}
                  </div>
                </div>
                <div className="studio-settings-field-row">
                  <span>Full-Text Search Index (FTS5)</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={rebuilding_index}
                    data-testid="rebuild-search-index-btn"
                    onClick={() => void handleRebuildSearchIndex()}
                  >
                    <IconRefresh size={14} stroke={2} />
                    {rebuilding_index ? 'Rebuilding…' : 'Rebuild Search Index'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {active_tab === 'bible' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">SCRIPTURE DISPLAY (PORTABLE)</div>
                <div className="studio-settings-field-row">
                  <span>Default Verses per Slide</span>
                  <NumberInput
                    ariaLabel="Default Verses per Slide"
                    value={library_draft.versesPerSlide}
                    min={1}
                    max={10}
                    step={1}
                    onChange={(val) =>
                      setLibraryDraft((prev) => ({ ...prev, versesPerSlide: val }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Show Superscript Verse Numbers</span>
                  <Toggle
                    ariaLabel="Show Superscript Verse Numbers"
                    checked={library_draft.showVerseNumbers}
                    onCheckedChange={(checked) =>
                      setLibraryDraft((prev) => ({ ...prev, showVerseNumbers: checked }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {active_tab === 'audio' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">AUDIO ENGINE (THIS COMPUTER)</div>
                <p className="studio-meta-label">
                  All live background audio plays through Control&apos;s single Web Audio host so
                  Output windows never double-play audio. Full audio queue fade curves and output
                  device routing arrive in M21 / M34.1.
                </p>
              </div>
            </div>
          )}

          {active_tab === 'remote' && (
            <div className="studio-settings-section-stack">
              <div className="studio-remote-settings-header">
                <div>
                  <div className="studio-remote-settings-title">Wireless Phone Remote</div>
                  <div className="studio-meta-label">
                    LAN HTTP + WebSocket server (PIN-gated, offline · trusted Wi-Fi / A/V VLAN only)
                  </div>
                </div>
                <Toggle
                  ariaLabel="Enable LAN Remote Server"
                  checked={machine_draft.remote.enabled}
                  onCheckedChange={(checked) => {
                    setMachineDraft((prev) => ({
                      ...prev,
                      remote: { ...prev.remote, enabled: checked }
                    }));
                    void setRemoteEnabled(checked);
                  }}
                />
              </div>

              {remote_status?.error && (
                <div className="studio-remote-error-banner" role="alert">
                  {remote_status.error}
                </div>
              )}

              <div className="studio-remote-settings-grid">
                <div className="studio-settings-section-stack">
                  <div className="studio-settings-card">
                    <div className="studio-settings-card-title">LAN REMOTE URL</div>
                    <div className="studio-remote-url-row">
                      <span className="studio-mono studio-remote-url-text">
                        {remote_status?.url ?? `http://127.0.0.1:${machine_draft.remote.port}`}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!remote_status?.url}
                        onClick={() => {
                          if (!remote_status?.url) {
                            return;
                          }
                          void navigator.clipboard?.writeText(remote_status.url).then(() => {
                            setRemoteUrlCopied(true);
                            setTimeout(() => setRemoteUrlCopied(false), 1500);
                          });
                        }}
                      >
                        <IconCopy size={13} stroke={2} />
                        {remote_url_copied ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                    {remote_interface_options.length > 1 && remote_status?.selectedAddress && (
                      <div className="studio-settings-field-row">
                        <span>Network Interface</span>
                        <Select
                          ariaLabel="LAN Network Interface"
                          value={remote_status.selectedAddress}
                          options={remote_interface_options}
                          onValueChange={(addr) => void selectRemoteInterface(addr)}
                        />
                      </div>
                    )}
                  </div>

                  <div className="studio-settings-card">
                    <div className="studio-settings-card-title">
                      {remote_status?.pinLength ?? machine_draft.pinLength}-DIGIT ACCESS PIN
                    </div>
                    <div className="studio-remote-pin-row">
                      <span
                        className="studio-mono studio-remote-pin-code studio-remote-pin-code--lg"
                        data-testid="remote-settings-pin"
                      >
                        {remote_status?.pin ?? '------'}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void regenerateRemotePin()}
                      >
                        <IconRefresh size={13} stroke={2} />
                        Regenerate PIN
                      </Button>
                    </div>
                  </div>

                  <div className="studio-settings-card">
                    <div className="studio-settings-card-title">NETWORK &amp; RATE LIMIT</div>
                    <div className="studio-settings-field-row">
                      <span>Server Port</span>
                      <NumberInput
                        ariaLabel="Server Port"
                        value={machine_draft.remote.port}
                        min={1}
                        max={65535}
                        step={1}
                        onChange={(val) =>
                          setMachineDraft((prev) => ({
                            ...prev,
                            remote: { ...prev.remote, port: val }
                          }))
                        }
                      />
                    </div>
                    <div className="studio-settings-field-row">
                      <span>Access PIN Length (4–8 digits)</span>
                      <NumberInput
                        ariaLabel="Access PIN Length"
                        value={machine_draft.pinLength}
                        min={4}
                        max={8}
                        step={1}
                        onChange={(val) => setMachineDraft((prev) => ({ ...prev, pinLength: val }))}
                      />
                    </div>
                    <div className="studio-settings-field-row">
                      <span>Rate Limit Lockout</span>
                      <span className="studio-mono">
                        {remote_status?.maxFailedAttempts ?? 5} tries /{' '}
                        {remote_status?.lockoutSeconds ?? 60}s
                      </span>
                    </div>
                    <div className="studio-settings-field-row">
                      <span>Connected Remotes</span>
                      <span className="studio-mono">
                        {remote_status?.connectedClients.length ?? 0} connected
                        {remote_status && remote_status.connectedClients.length > 0
                          ? ` (${remote_status.connectedClients.map((c) => c.label).join(', ')})`
                          : ''}
                      </span>
                    </div>
                    <div className="studio-settings-field-row">
                      <span className="studio-meta-label">
                        Plaintext HTTP/WS on local subnet only
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void revokeRemoteSessions()}
                      >
                        <IconLogout size={13} stroke={2} />
                        Revoke all remote sessions
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="studio-settings-card studio-remote-qr-card">
                  <div className="studio-settings-card-title">SCAN TO CONNECT</div>
                  {remote_qr_url && remote_status?.running ? (
                    <div className="studio-remote-qr-frame studio-remote-qr-frame--lg" data-testid="remote-settings-qr">
                      <img
                        src={remote_qr_url}
                        alt="LAN Remote QR Code"
                        className="studio-remote-qr-img"
                      />
                    </div>
                  ) : (
                    <div className="studio-remote-qr-placeholder" data-testid="remote-settings-qr-off">
                      Enable server to generate QR
                    </div>
                  )}
                  <div className="studio-mono studio-remote-qr-host">
                    {remote_status?.url?.replace(/^https?:\/\//, '') ??
                      `127.0.0.1:${machine_draft.remote.port}`}
                  </div>
                  <div className="studio-meta-label">PIN required on first join</div>
                </div>
              </div>
            </div>
          )}

          {active_tab === 'reliability' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">AUTOSAVE &amp; BACKUPS (PORTABLE)</div>
                <div className="studio-settings-field-row">
                  <span>Autosave Interval (ms)</span>
                  <NumberInput
                    ariaLabel="Autosave Interval (ms)"
                    value={library_draft.autosaveIntervalMs}
                    min={250}
                    max={60000}
                    step={250}
                    onChange={(val) =>
                      setLibraryDraft((prev) => ({ ...prev, autosaveIntervalMs: val }))
                    }
                  />
                </div>
                <div className="studio-settings-field-row">
                  <span>Close-Backups to Retain</span>
                  <NumberInput
                    ariaLabel="Close-Backups to Retain"
                    value={library_draft.backupKeepN}
                    min={1}
                    max={100}
                    step={1}
                    onChange={(val) => setLibraryDraft((prev) => ({ ...prev, backupKeepN: val }))}
                  />
                </div>
              </div>

              <div className="studio-settings-card">
                <div className="studio-settings-card-title">ADVISORY LIBRARY LOCK</div>
                <div className="studio-settings-field-row">
                  <div className="studio-settings-lock-status">
                    <IconLock size={15} stroke={2} />
                    <span>
                      {library_lock.readOnly
                        ? library_lock.stale
                          ? 'Locked (stale lock detected — read-only)'
                          : 'Locked by another instance (read-only)'
                        : 'Writable — this instance holds library.lock'}
                    </span>
                  </div>
                  {library_lock.readOnly && (
                    <Button
                      size="sm"
                      variant="danger"
                      data-testid="settings-override-lock"
                      onClick={() => {
                        requestDangerConfirm({
                          title: 'Override Library Lock',
                          description:
                            'Do you really want to force-override library.lock and enable editing?',
                          detail:
                            'Only override if no other computer or app instance is currently writing to this library folder.',
                          confirmLabel: 'Override Lock',
                          alwaysPrompt: true,
                          onConfirm: async () => {
                            await overrideLibraryLock();
                          }
                        });
                      }}
                    >
                      Override Lock
                    </Button>
                  )}
                </div>
                {library_lock.holder && (
                  <div className="studio-mono studio-meta-label">
                    {`Holder: ${library_lock.holder.user}@${library_lock.holder.host} (PID ${library_lock.holder.pid})`}
                  </div>
                )}
              </div>
            </div>
          )}

          {active_tab === 'shortcuts' && (
            <div className="studio-settings-shortcuts-wrap">
              <ShortcutEditorBody active={open && active_tab === 'shortcuts'} />
            </div>
          )}

          {active_tab === 'clicker' && (
            <div className="studio-settings-section-stack">
              <div className="studio-settings-card">
                <div className="studio-settings-card-title">
                  PRESENTER CLICKER REJECTION — TIER 1 (KEY-LEVEL)
                </div>
                <div className="studio-settings-field-row">
                  <div>
                    <div>Ignore Presenter Clicker Keys</div>
                    <div className="studio-meta-label">
                      While on, detected clicker keys are ignored everywhere in Presenting App.
                    </div>
                  </div>
                  <Toggle
                    ariaLabel="Ignore Presenter Clicker Keys"
                    checked={library_draft.clickerRejection.enabled}
                    onCheckedChange={(checked) =>
                      setLibraryDraft((prev) => ({
                        ...prev,
                        clickerRejection: { ...prev.clickerRejection, enabled: checked }
                      }))
                    }
                  />
                </div>

                <div className="studio-settings-clicker-detect">
                  <Button
                    size="sm"
                    variant={clicker_detect_active ? 'primary' : 'secondary'}
                    data-testid="clicker-detect-btn"
                    onClick={() => setClickerDetectActive(!clicker_detect_active)}
                  >
                    {clicker_detect_active ? 'Press clicker buttons… (Esc to stop)' : 'Detect Clicker Keys'}
                  </Button>
                  {library_draft.clickerRejection.keys.length > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setLibraryDraft((prev) => ({
                          ...prev,
                          clickerRejection: { ...prev.clickerRejection, keys: [] }
                        }))
                      }
                    >
                      Clear Keys
                    </Button>
                  )}
                </div>

                <div className="studio-settings-clicker-keys" data-testid="clicker-keys-list">
                  {library_draft.clickerRejection.keys.length === 0 ? (
                    <span className="studio-meta-label">
                      No clicker keys detected yet. Click &ldquo;Detect Clicker Keys&rdquo; and press
                      Next / Prev / Blank on the speaker&apos;s clicker.
                    </span>
                  ) : (
                    library_draft.clickerRejection.keys.map((binding) => (
                      <Chip
                        key={binding}
                        className="studio-mono"
                        onRemove={() =>
                          setLibraryDraft((prev) => ({
                            ...prev,
                            clickerRejection: {
                              ...prev.clickerRejection,
                              keys: prev.clickerRejection.keys.filter((k) => k !== binding)
                            }
                          }))
                        }
                      >
                        {formatShortcutLabel(binding, is_mac)}
                      </Chip>
                    ))
                  )}
                </div>

                {clicker_conflicts.length > 0 && (
                  <div className="studio-settings-conflict-box" data-testid="clicker-conflict-warning">
                    <div className="studio-settings-conflict-title">
                      <IconAlertTriangle size={14} stroke={2} />
                      <span>Conflicts with active Keyboard Shortcuts</span>
                    </div>
                    <ul className="studio-settings-conflict-list">
                      {clicker_conflicts.map((conflict) => (
                        <li key={`${conflict.actionId}-${conflict.binding}`}>
                          <span className="studio-mono">
                            {formatShortcutLabel(conflict.binding, is_mac)}
                          </span>
                          {` — ${conflict.actionLabel} (rebind shortcut or turn off rejection while operating)`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
