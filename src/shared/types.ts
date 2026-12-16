/**
 * shared/types -- Process-agnostic domain, settings, window, and IPC error contracts.
 * Layer: shared  Rank: 0  (pure TypeScript leaf; zero Node, Electron, or DOM imports)
 * Invariant: External contracts (IPC, persisted JSON, settings) use camelCase fields.
 */

export type AppErrorCode =
  | 'IO_ERROR'
  | 'NOT_FOUND'
  | 'CORRUPT_DATA'
  | 'SCHEMA_TOO_NEW'
  | 'LIBRARY_LOCKED'
  | 'FFMPEG_FAILED'
  | 'INVALID_INPUT'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'PORT_IN_USE'
  | 'INTERNAL';

export interface AppError {
  code: AppErrorCode;
  message: string;
  detail?: string;
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: AppError };

export interface SchemaVersioned {
  schemaVersion: number;
}

export type WindowKind = 'control' | 'output' | 'stage' | 'confidence';

export type StudioMode = 'show' | 'edit' | 'stage';

export type EditModeTarget = 'slide' | 'template';

export type BottomBinTabId =
  | 'songs'
  | 'presentations'
  | 'media'
  | 'bible'
  | 'audio'
  | 'templates'
  | 'timers';

export type InspectorTabId = 'groups' | 'arrangement' | 'metadata' | 'overlays';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  detail?: string;
}

export interface WorkspaceLayoutState {
  leftColumnWidthPx: number;
  rightColumnWidthPx: number;
  libraryTopPct: number;
  previewTopPct: number;
  bottomBinHeightPx: number;
  mediaPreviewWidthPx?: number;
  bottomBinCollapsed: boolean;
  activeBottomTab: BottomBinTabId;
}

export const DEFAULT_WORKSPACE_LAYOUT: WorkspaceLayoutState = {
  leftColumnWidthPx: 260,
  rightColumnWidthPx: 340,
  libraryTopPct: 50,
  previewTopPct: 52,
  bottomBinHeightPx: 256,
  mediaPreviewWidthPx: 220,
  bottomBinCollapsed: false,
  activeBottomTab: 'songs'
};

export type MediaClickBehavior = 'singlePreviewDoubleShow' | 'singleClickShow';

export type BackgroundPriority = 'slide' | 'media';

export type InitialOutputMode = 'black' | 'logo';

export type EndOfDeckAction = 'clear' | 'advance' | 'stop';

export type SongEmptySlideMode = 'none' | 'start' | 'end' | 'both';

export type TemplateContentType = 'song' | 'scripture' | 'presentation' | 'mediaText';

export type DefaultTemplatesMap = Record<TemplateContentType, string>;

export const DEFAULT_TEMPLATES_MAP: DefaultTemplatesMap = {
  song: 'default-song',
  scripture: 'default-scripture',
  presentation: 'title-card',
  mediaText: 'lower-third'
};

/** Offline presentation font families bundled in `resources/fonts/` (M0.2). */
export const BUNDLED_FONT_FAMILIES = [
  'Inter',
  'Noto Sans',
  'Lora',
  'Playfair Display',
  'Montserrat',
  'Bebas Neue',
  'JetBrains Mono'
] as const;

export interface MachineSettings extends SchemaVersioned {
  libraryFolder: string | null;
  lastPlaylistId?: string | null;
  outputMonitor: string | null;
  stageMonitor: string | null;
  confidenceMonitor: string | null;
  remote: {
    enabled: boolean;
    port: number;
  };
  pinLength: number;
  safeAreaPct: number;
  windowBounds?: {
    x: number;
    y: number;
    width: number;
    height: number;
    isMaximized?: boolean;
  };
  workspaceLayout: WorkspaceLayoutState;
}

export interface ClickerRejectionSettings {
  enabled: boolean;
  keys: string[];
}

export interface LibraryLockInfo {
  pid: number;
  host: string;
  user: string;
  startedAt: string;
  heartbeatAt: string;
}

export interface LibraryLockStatus {
  state: 'acquired' | 'locked' | 'overridden';
  readOnly: boolean;
  stale: boolean;
  holder?: LibraryLockInfo;
}

export interface FontCatalog {
  bundled: string[];
  system: string[];
}

export interface RelocateLibraryResult {
  machine: MachineSettings;
  library: LibrarySettings;
  lockStatus: LibraryLockStatus;
  libraryDir: string;
}

export interface LibrarySettings extends SchemaVersioned {
  theme: 'dark' | 'light';
  accent: string;
  mediaFolder: string | null;
  logoMedia: string | null;
  defaultTemplates: DefaultTemplatesMap;
  maxLinesPerSlide: number;
  defaultSongEmptySlide: SongEmptySlideMode;
  endOfDeckAction: EndOfDeckAction;
  initialOutput: InitialOutputMode;
  crossItemNext: 'nextItem' | 'blank';
  versesPerSlide: number;
  showVerseNumbers: boolean;
  autosaveIntervalMs: number;
  backupKeepN: number;
  confirmOnDelete: boolean;
  reopenLastOnStartup: boolean;
  autoShrinkMinPt: number;
  mediaClickBehavior: MediaClickBehavior;
  backgroundPriority: BackgroundPriority;
  emptyBackground: EmptyBackgroundSpec;
  clickerRejection: ClickerRejectionSettings;
  /** User names for the built-in timers, keyed by timer id; missing means the default label. */
  timerNames?: Record<string, string>;
}

export interface Settings {
  machine: MachineSettings;
  library: LibrarySettings;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  appDataDir: string;
  libraryDir: string;
}

export type ShowState = 'program' | 'logo' | 'black' | 'clear';

export type ShortcutArrowPreset = 'leftRight' | 'upDown';

export type ShortcutActionId =
  | 'nextSlide'
  | 'prevSlide'
  | 'nextGroup'
  | 'prevGroup'
  | 'toggleBlack'
  | 'toggleLogo'
  | 'toggleClear'
  | 'clearAll'
  | 'toggleBottomBin'
  | 'newSong'
  | 'toggleCountdownOverlay'
  | 'toggleOutputWindow'
  | 'toggleStageWindow'
  | 'toggleConfidenceWindow'
  | 'countdownStartPause'
  | 'countdownReset'
  | 'quickTextSlide'
  | 'jumpSection1'
  | 'jumpSection2'
  | 'jumpSection3'
  | 'jumpSection4'
  | 'jumpSection5'
  | 'jumpSection6'
  | 'jumpSection7'
  | 'jumpSection8'
  | 'jumpSection9';

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A connected display as reported by the main process (`id` is Electron's display id as a string). */
export interface DisplayInfo {
  id: string;
  label: string;
  bounds: ScreenRect;
  workArea: ScreenRect;
  isPrimary: boolean;
}

/** Which secondary windows are open (Stage/Confidence stay flags until `M8`/`M8.1`). */
export interface WindowsOpenState {
  output: boolean;
  stage: boolean;
  confidence: boolean;
}

export type LibraryChangeKind =
  'songs' | 'presentations' | 'templates' | 'playlists' | 'media' | 'other';

/** One debounced batch of external library-folder edits (paths relative to the library root, `/`-separated). */
export interface LibraryChange {
  kinds: LibraryChangeKind[];
  paths: string[];
}

export interface ShortcutsConfig extends SchemaVersioned {
  arrowPreset: ShortcutArrowPreset;
  bindings: Record<ShortcutActionId, string[]>;
}

export interface BackgroundSpec {
  kind: 'image' | 'video';
  src: string;
  fit?: 'cover' | 'contain';
  muted?: boolean;
  loop?: boolean;
}

export type EmptyBackgroundSpec =
  { mode: 'black' } | { mode: 'logo' } | { mode: 'media'; media: BackgroundSpec };

export interface TransitionSpec {
  type: 'none' | 'fade';
  durationMs: number;
}

export interface TextStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number | string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  lineHeight?: number;
  shadow?: string;
  stroke?: string;
  uppercase?: boolean;
  padding?: number;
  autoShrink?: boolean;
  minSize?: number;
}

export type LayoutElementType =
  'content' | 'text' | 'copyright' | 'image' | 'shape' | 'media' | 'timer';

export interface LayoutElement {
  id: string;
  type: LayoutElementType;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  rotation?: number;
  opacity?: number;
  fill?: string;
  stroke?: string;
  shadow?: string;
  radius?: number;
  src?: string;
  isBackground?: boolean;
  locked?: boolean;
  hidden?: boolean;
  style: TextStyle;
  text?: string;
}

export interface Template extends SchemaVersioned {
  id: string;
  name: string;
  tags?: string[];
  category?: string;
  transition: TransitionSpec;
  showVerseNumbers?: boolean;
  elements: LayoutElement[];
}

export interface TemplateCorruptSummary {
  id: string;
  fileName: string;
  message: string;
}

export interface TemplateListResult {
  templates: Template[];
  corrupt: TemplateCorruptSummary[];
}

export interface VerseSpan {
  verseNumber?: number;
  text: string;
}

export interface BibleTranslationInfo {
  id: string;
  name: string;
  abbreviation: string;
  language: string;
  bookCount: number;
}

export interface BibleBook {
  id: number;
  name: string;
  shortName: string;
  aliases: string[];
  chapterCount: number;
}

export interface BibleVerse {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface ParsedBibleReference {
  bookId: number;
  bookName: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  wholeChapter: boolean;
  normalizedRef: string;
}

export interface BibleLookupResult {
  translationId: string;
  translationAbbreviation: string;
  reference: ParsedBibleReference;
  verses: BibleVerse[];
}

export type MediaKind = 'image' | 'video' | 'audio';

export type MediaCodecStatus = 'native' | 'needs-transcode' | 'unknown';

export interface MediaRecord {
  id: string;
  name: string;
  filePath: string;
  kind: MediaKind;
  collections: string[];
  sizeBytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  videoCodec?: string;
  audioCodec?: string;
  container?: string;
  codecStatus: MediaCodecStatus;
  codecWarning?: string;
  /** Per-media loop preference persisted in media.json (video defaults to true; audio defaults to false). */
  loop?: boolean;
  addedAt: string;
}

/**
 * Resolve effective playback loop setting for a media item (video defaults to true; audio defaults to false; image never loops).
 */
export function resolveMediaLoop(media: Pick<MediaRecord, 'kind' | 'loop'>): boolean {
  if (media.kind === 'video') {
    return media.loop !== false;
  }
  if (media.kind === 'audio') {
    return Boolean(media.loop);
  }
  return false;
}

export interface MediaItem extends MediaRecord {
  mediaUrl: string;
  isOutsideMediaFolder: boolean;
  missingOnDisk: boolean;
}

export interface MediaLibraryFile extends SchemaVersioned {
  collections: string[];
  items: MediaRecord[];
}

export interface MediaLibrarySnapshot {
  collections: string[];
  items: MediaItem[];
  mediaFolder: string;
}

export type MediaTranscodeStatus = 'queued' | 'running' | 'completed' | 'cancelled' | 'error';

export interface MediaTranscodeProgress {
  mediaId: string;
  status: MediaTranscodeStatus;
  percent: number;
  outputPath?: string;
  message?: string;
}

export interface ImportMediaResult {
  snapshot: MediaLibrarySnapshot;
  imported: MediaItem[];
}

export type ServiceItemKind =
  'song' | 'presentation' | 'verse' | 'media' | 'audio' | 'countdown' | 'note';

export interface ServiceBiblePayload {
  translationId: string;
  translationAbbreviation: string;
  reference: string;
  verses: BibleVerse[];
}

export interface ServiceItem {
  id: string;
  kind: ServiceItemKind;
  title: string;
  subtitle?: string;
  note?: string;
  songSlug?: string;
  presentationSlug?: string;
  bibleRef?: ServiceBiblePayload;
  mediaId?: string;
  mediaKind?: MediaKind;
  mediaSrc?: string;
  mediaName?: string;
  durationSec?: number;
}

export interface ServicePlaylist extends SchemaVersioned {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  items: ServiceItem[];
}

export interface ServicePlaylistSummary {
  id: string;
  name: string;
  itemCount: number;
  updatedAt: string;
  corrupt?: boolean;
  errorMessage?: string;
}

export interface PlaylistListResult {
  playlists: ServicePlaylistSummary[];
  corruptCount: number;
}

export interface Slide {
  id: string;
  lines: string[];
  notes?: string;
  dwellMs?: number;
  elements?: LayoutElement[];
  background?: BackgroundSpec;
  verseSpans?: VerseSpan[];
  reference?: string;
}

export interface Section {
  id: string;
  label: string;
  type: string;
  slides: Slide[];
}

export interface DeckItem {
  id: string;
  kind: 'song' | 'presentation' | 'bible';
  title: string;
  author?: string;
  key?: string;
  ccli?: string;
  copyright?: string;
  sections: Section[];
  arrangement?: string[];
}

export interface SectionTypeDef {
  id: string;
  label: string;
  colorToken: string;
  customColor?: string;
}

export interface SectionTypesFile extends SchemaVersioned {
  types: SectionTypeDef[];
}

export interface SongMeta extends SchemaVersioned {
  slug: string;
  title: string;
  author?: string;
  ccli?: string;
  key?: string;
  copyright?: string;
  transpose?: number;
  capo?: number;
  tags: string[];
  collections: string[];
  defaultTemplate?: string;
  arrangement?: string[];
  lastBackground?: BackgroundSpec | null;
  /** Per-slide song backgrounds keyed by `"<section label>#<1-based slide index>"` (M11). */
  slideBackgrounds?: Record<string, BackgroundSpec>;
  /** ISO time the song last went live (drives the Library `Recent` filter). */
  lastPresentedAt?: string;
  maxLinesPerSlide?: number;
  sectionTypes?: Record<string, string>;
}

export interface Song extends SongMeta {
  lyricsRaw: string;
  sections: Section[];
}

export interface SongSummary {
  slug: string;
  title: string;
  author?: string;
  key?: string;
  ccli?: string;
  tags: string[];
  collections: string[];
  slideCount: number;
  lastPresentedAt?: string;
  corrupt?: boolean;
  errorMessage?: string;
}

export interface SongListResult {
  songs: SongSummary[];
  corruptCount: number;
}

export interface ImportSongInput {
  lyricsText: string;
  titleFallback?: string;
  maxLinesPerSlide?: number;
  sectionTypes?: Record<string, string>;
}

export interface SaveSongInput {
  slug: string;
  meta: Omit<SongMeta, 'slug' | 'schemaVersion'>;
  lyricsRaw: string;
}

export interface CreateSongInput {
  title?: string;
  maxLinesPerSlide?: number;
  lyricsText?: string;
  author?: string;
  ccli?: string;
  key?: string;
  copyright?: string;
  tags?: string[];
}

export interface UpdateSongPropertiesInput {
  slug: string;
  title: string;
  author?: string;
  ccli?: string;
  key?: string;
  copyright?: string;
  tags: string[];
  maxLinesPerSlide?: number;
}

export interface Presentation extends SchemaVersioned {
  slug: string;
  title: string;
  tags: string[];
  collections: string[];
  defaultTemplate?: string;
  sections: Section[];
  createdAt: string;
  updatedAt: string;
  lastPresentedAt?: string;
}

export interface PresentationSummary {
  slug: string;
  title: string;
  tags: string[];
  collections: string[];
  slideCount: number;
  previewLines?: string[];
  updatedAt: string;
  lastPresentedAt?: string;
  corrupt?: boolean;
  errorMessage?: string;
}

export interface PresentationListResult {
  presentations: PresentationSummary[];
  corruptCount: number;
}

export interface CreatePresentationSlideInput {
  sectionLabel?: string;
  title?: string;
  body?: string;
}

export interface CreatePresentationInput {
  title: string;
  tags?: string[];
  collections?: string[];
  defaultTemplate?: string;
  slides?: CreatePresentationSlideInput[];
}

export interface SavePresentationInput {
  slug: string;
  title: string;
  tags: string[];
  collections: string[];
  defaultTemplate?: string;
  sections: Section[];
}

export interface SlideContent {
  id: string;
  title?: string;
  songKey?: string;
  sectionLabel?: string;
  sectionType?: string;
  slideNumber?: number;
  totalSlides?: number;
  lines: string[];
  notes?: string;
  copyright?: string;
  elements?: LayoutElement[];
  background?: BackgroundSpec;
  verseSpans?: VerseSpan[];
  reference?: string;
  isNextItemPreview?: boolean;
}

export type StageItemKind = 'current' | 'next' | 'clock' | 'countdown' | 'timer' | 'message' | 'text';

export interface StageItem {
  id: string;
  kind: StageItemKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  text?: string;
  fill?: string;
  borderColor?: string;
  radius?: number;
  style?: TextStyle;
}

export interface StageLayoutCorruptSummary {
  id: string;
  fileName: string;
  message: string;
}

export interface StageLayoutListResult {
  layouts: StageLayout[];
  corrupt: StageLayoutCorruptSummary[];
}

export interface StageLayout extends SchemaVersioned {
  id: string;
  name: string;
  items: StageItem[];
}

/** Default Stage Display layout matching FigCraft `04 Screens` `#4051` (960x540 -> 16:9 normalized). */
export const DEFAULT_STAGE_LAYOUT: StageLayout = {
  schemaVersion: 1,
  id: 'default-stage',
  name: 'Default Stage',
  items: [
    { id: 'stage-current', kind: 'current', x: 0.025, y: 0.037, w: 0.608, h: 0.563 },
    { id: 'stage-next', kind: 'next', x: 0.654, y: 0.037, w: 0.321, h: 0.563 },
    { id: 'stage-clock', kind: 'clock', x: 0.025, y: 0.637, w: 0.296, h: 0.193, label: 'CLOCK' },
    {
      id: 'stage-countdown',
      kind: 'countdown',
      x: 0.342,
      y: 0.637,
      w: 0.291,
      h: 0.193,
      label: 'COUNTDOWN'
    },
    {
      id: 'stage-timer',
      kind: 'timer',
      x: 0.654,
      y: 0.637,
      w: 0.321,
      h: 0.193,
      label: 'ELAPSED TIMER'
    },
    {
      id: 'stage-message',
      kind: 'message',
      x: 0.025,
      y: 0.863,
      w: 0.95,
      h: 0.1,
      label: 'SPEAKER CUE'
    }
  ]
};

export interface ConfidenceLayout extends SchemaVersioned {
  id: string;
  name: string;
  backgroundColor: string;
  showHeader: boolean;
  showSongMeta: boolean;
  showSlideCounter: boolean;
  showTimer: boolean;
  showNext: boolean;
  currentFontSize: number;
  nextFontSize: number;
  /** Reserved for M25 ChordPro musician chords above lyrics. */
  showChords: boolean;
}

/** Default Confidence Display layout matching FigCraft `04 Screens` `#4080` (`confidencelayouts/default.json`). */
export const DEFAULT_CONFIDENCE_LAYOUT: ConfidenceLayout = {
  schemaVersion: 1,
  id: 'default',
  name: 'Default Confidence',
  backgroundColor: '#000000',
  showHeader: true,
  showSongMeta: true,
  showSlideCounter: true,
  showTimer: true,
  showNext: true,
  currentFontSize: 96,
  nextFontSize: 48,
  showChords: false
};

export interface AudioState {
  src: string | null;
  status: 'idle' | 'playing' | 'paused';
  volume: number;
  loop?: boolean;
}

export type TimerKind = 'countdown' | 'countdownTo' | 'elapsed' | 'clock';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'done';
export type TimerOverlayPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
export type ClockFormat = 'auto' | '12h' | '24h';

export interface TimerState {
  id: string;
  label?: string;
  kind: TimerKind;
  status: TimerStatus;
  startedAtEpochMs?: number;
  targetEpochMs?: number;
  /** Target wall-clock time string (`"HH:MM"` 24h) for `countdownTo` timers. */
  targetTimeText?: string;
  durationMs?: number;
  pausedRemainingMs?: number;
  showOnOutput: boolean;
  showOnStage: boolean;
  allowOverrun?: boolean;
  /** Optional threshold (ms) for `elapsed` timers: once reached/exceeded, turns red & blinks while running. */
  elapsedThresholdMs?: number;
  /** Optional 12h/24h override for `clock` timers (`'auto'` follows OS locale). */
  clockFormat?: ClockFormat;
  position?: TimerOverlayPosition;
  endMessage?: string;
}

export interface TickerState {
  text: string;
  position: 'top' | 'bottom';
  mode: 'scroll' | 'static';
  speedPxPerSec?: number;
  visible: boolean;
}

export interface AlertState {
  text: string;
  visible: boolean;
  expiresAtEpochMs?: number;
}

export interface PropItem {
  id: string;
  label: string;
  src?: string;
  text?: string;
  visible: boolean;
}

export interface ScreenOverride {
  template?: Template;
  background?: BackgroundSpec | null;
  safeAreaPct?: number;
}

export interface LayerClearedFlags {
  bg: boolean;
  content: boolean;
  message: boolean;
  overlay: boolean;
  audio: boolean;
}

export type ClearLayerTarget = 'bg' | 'content' | 'message' | 'overlay' | 'audio' | 'all';

export type BackgroundSource = 'slide' | 'media';

export interface OutputDeckSection {
  index: number;
  label: string;
  type: string;
  colorCss: string;
  active: boolean;
}

export interface OutputArrangementSection {
  label: string;
  type: string;
  colorCss: string;
}

export interface OutputDeckArrangement {
  songSlug: string;
  songTitle: string;
  /** Canonical song sections available to add/repeat in lyrics.txt order. */
  availableSections: OutputArrangementSection[];
  /** Current playback sequence (custom arrangement when set, else canonical order). */
  order: string[];
  /** True when a custom arrangement override is saved on song.json. */
  hasCustomArrangement: boolean;
  /** True when Control's library lock is read-only. */
  readOnly?: boolean;
}

export interface OutputState {
  showState: ShowState;
  /** Independent Clear hold flag so Clear stays active underneath mutually exclusive Black/Logo overrides. */
  clearHeld?: boolean;
  /** Idle startup screen shown until the operator first presents a slide or background (null once live). */
  idleOutput?: InitialOutputMode | null;
  background: BackgroundSpec | null;
  backgroundSource: BackgroundSource | null;
  emptyBackground: BackgroundSpec | null;
  /** Resolved `settings.logoMedia` rendered when `showState === 'logo'` (null = built-in LOGO badge). */
  logoMedia?: BackgroundSpec | null;
  backgroundPriority: BackgroundPriority;
  content: SlideContent;
  audio: AudioState;
  template: Template;
  /** Active Stage Display layout synced one-way from Control to StageRoot (M10). */
  stageLayout?: StageLayout;
  nextPreview?: SlideContent;
  /** Title of the upcoming service item when `settings.library.crossItemNext === 'nextItem'`. */
  nextItemTitle?: string;
  /** Active deck section jump targets synced one-way for wireless remotes (M18). */
  deckSections?: OutputDeckSection[];
  /** Active song arrangement metadata synced one-way for wireless remotes (M19+). */
  deckArrangement?: OutputDeckArrangement | null;
  timers: TimerState[];
  message?: TickerState;
  alert?: AlertState;
  props?: PropItem[];
  freeze?: boolean;
  /** Title-safe inset percentage (`0..15`) applied to foreground layers while backgrounds stay full-bleed. */
  safeAreaPct?: number;
  screenOverrides?: Record<string, ScreenOverride>;
  cleared: LayerClearedFlags;
  rev: number;
}

export const DEFAULT_TEMPLATE: Template = {
  schemaVersion: 1,
  id: 'default-song',
  name: 'Default Center',
  transition: { type: 'fade', durationMs: 300 },
  elements: [
    {
      id: 'el-content',
      type: 'content',
      x: 0.08,
      y: 0.14,
      w: 0.84,
      h: 0.72,
      z: 1,
      style: {
        fontFamily: 'Inter, sans-serif',
        fontSize: 64,
        fontWeight: 600,
        color: '#FFFFFF',
        align: 'center',
        lineHeight: 1.25,
        shadow: '0 4px 20px rgba(0, 0, 0, 0.75)',
        autoShrink: true,
        minSize: 16
      }
    }
  ]
};

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.mkv', '.avi', '.m4v']);

function isVideoMediaSrc(media_src: string): boolean {
  const clean_src = media_src.split('?')[0].split('#')[0].toLowerCase();
  for (const ext of VIDEO_EXTENSIONS) {
    if (clean_src.endsWith(ext)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolve portable EmptyBackgroundSpec + logoMedia into a render-ready BackgroundSpec (or null for blank black).
 */
export function resolveLogoMedia(logo_media: string | null | undefined): BackgroundSpec | null {
  const trimmed_logo = logo_media?.trim();
  if (!trimmed_logo) {
    return null;
  }
  return {
    kind: isVideoMediaSrc(trimmed_logo) ? 'video' : 'image',
    src: trimmed_logo,
    fit: 'contain',
    muted: true,
    loop: true
  };
}

export function resolveEmptyBackground(
  spec: EmptyBackgroundSpec,
  logo_media: string | null
): BackgroundSpec | null {
  switch (spec.mode) {
    case 'black':
      return null;
    case 'logo':
      return resolveLogoMedia(logo_media);
    case 'media':
      return spec.media;
  }
}

/**
 * Extract the primary slide-owned or template-owned background (`isBackground: true` image/media)
 * as a persistent BackgroundSpec, or return null if the slide has no background of its own.
 */
export function extractSlideBackground(
  content: SlideContent,
  template: Template
): BackgroundSpec | null {
  if (content.background && typeof content.background.src === 'string' && content.background.src.length > 0) {
    return content.background;
  }

  const elements = content.elements ?? template.elements;
  const bg_elements = elements
    .filter(
      (el) =>
        el.isBackground === true &&
        el.hidden !== true &&
        (el.type === 'image' || el.type === 'media') &&
        typeof el.src === 'string' &&
        el.src.length > 0
    )
    .sort((a, b) => b.z - a.z);

  const primary = bg_elements[0];
  if (!primary || !primary.src) {
    return null;
  }

  if (primary.type === 'media') {
    return {
      kind: 'video',
      src: primary.src,
      fit: 'cover',
      muted: true,
      loop: true
    };
  }

  return {
    kind: 'image',
    src: primary.src,
    fit: 'cover'
  };
}

export interface BackupArchiveInfo {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
  includeMedia: boolean;
  entryCount: number;
}

export interface CreateBackupOptions {
  includeMedia?: boolean;
  destinationPath?: string;
}

export interface RestoreBackupResult {
  restoredFiles: number;
  sourcePath: string;
  includeMedia: boolean;
}

export interface RecoverySessionSnapshot extends SchemaVersioned {
  savedAt: string;
  activePlaylistId: string | null;
  activeServiceItemId: string | null;
  activeDeckKind: 'song' | 'presentation' | 'bible' | null;
  activeDeckSlug: string | null;
  activeSlideIndex: number | null;
  outputState: OutputState;
}

export interface RemoteInterfaceInfo {
  name: string;
  address: string;
  url: string;
}

export interface RemoteConnectedClient {
  id: string;
  ip: string;
  label: string;
  connectedAt: string;
}

export interface RemoteServerStatus {
  enabled: boolean;
  running: boolean;
  port: number;
  pin: string;
  pinLength: number;
  selectedAddress: string | null;
  url: string | null;
  qrSvg: string | null;
  interfaces: RemoteInterfaceInfo[];
  connectedClients: RemoteConnectedClient[];
  maxFailedAttempts: number;
  lockoutSeconds: number;
  error?: string | null;
}

export type RemoteCommand =
  | { type: 'nextSlide' }
  | { type: 'prevSlide' }
  | { type: 'nextGroup' }
  | { type: 'jumpToSection'; index: number }
  | { type: 'setShowState'; showState: ShowState }
  | { type: 'clearLayer'; layer: keyof LayerClearedFlags }
  | { type: 'clearAll' }
  | { type: 'triggerServiceItem'; itemId: string }
  | { type: 'addSong'; slug: string }
  | { type: 'addPassage'; translationId: string; reference: string }
  | { type: 'timerStartPause'; timerId: string }
  | { type: 'timerReset'; timerId: string }
  | { type: 'setSongArrangement'; slug: string; arrangement: string[] | null };

/** One service plan row as the phone remote sees it (M19). */
export interface RemoteServiceItem {
  id: string;
  kind: ServiceItemKind;
  title: string;
  subtitle?: string;
}

/** Service plan snapshot Control publishes to phone remotes (M19). */
export interface RemoteServiceSnapshot {
  playlistName: string | null;
  items: RemoteServiceItem[];
  activeItemId: string | null;
  /** Index the next phone add lands at (after the live item, else the end). */
  insertIndex: number;
}

/** Song search hit returned to the phone remote (M19). */
export interface RemoteSongHit {
  slug: string;
  title: string;
  author?: string;
  key?: string;
}

/** Item kind indexed in `library.sqlite` FTS5 search (M15). */
export type SearchItemKind = 'song' | 'presentation';

/** Ranked FTS5 match returned by `search:query` (M15). */
export interface SearchLibraryHit {
  kind: SearchItemKind;
  slug: string;
  rank: number;
}

/** Response returned by `search:query` (M15). */
export interface SearchLibraryResponse {
  query: string;
  songSlugs: string[];
  presentationSlugs: string[];
  hits: SearchLibraryHit[];
}

/** Summary returned by `search:rebuild` (M15). */
export interface RebuildSearchIndexResult {
  songsIndexed: number;
  presentationsIndexed: number;
  durationMs: number;
}

/** Read-only queries a phone remote may ask the main process (M19). */
export type RemoteQuery =
  | { kind: 'searchSongs'; text: string }
  | { kind: 'listTranslations' }
  | { kind: 'lookupPassage'; translationId: string; reference: string };

export type RemoteQueryData =
  | { kind: 'searchSongs'; songs: RemoteSongHit[] }
  | { kind: 'listTranslations'; translations: BibleTranslationInfo[] }
  | { kind: 'lookupPassage'; result: BibleLookupResult };

export type RemoteWsServerMessage =
  | {
      type: 'state';
      outputState: OutputState;
      outputsOpen?: Partial<WindowsOpenState>;
    }
  | { type: 'service'; service: RemoteServiceSnapshot }
  | { type: 'queryResult'; id: number; ok: true; data: RemoteQueryData }
  | { type: 'queryResult'; id: number; ok: false; error: string }
  | { type: 'revoked'; reason: string }
  | { type: 'error'; message: string };

export type RemoteWsClientMessage =
  | { type: 'command'; command: RemoteCommand }
  | { type: 'query'; id: number; query: RemoteQuery }
  | { type: 'ping' };

/**
 * Create the initial OutputState for Control startup.
 * D21 invariant: background starts null (no background played), not showState 'clear'.
 * D23 invariant: emptyBackground holds the resolved fallback when background is null.
 */
export function createInitialOutputState(
  background_priority: BackgroundPriority = 'slide',
  empty_background: BackgroundSpec | null = null,
  logo_media: BackgroundSpec | null = null,
  idle_output: InitialOutputMode | null = 'black',
  safe_area_pct = 0
): OutputState {
  return {
    showState: 'program',
    clearHeld: false,
    idleOutput: idle_output,
    background: null,
    backgroundSource: null,
    emptyBackground: empty_background,
    logoMedia: logo_media,
    backgroundPriority: background_priority,
    content: {
      id: 'empty',
      lines: []
    },
    audio: {
      src: null,
      status: 'idle',
      volume: 1
    },
    template: DEFAULT_TEMPLATE,
    timers: [],
    safeAreaPct: safe_area_pct,
    cleared: {
      bg: false,
      content: false,
      message: false,
      overlay: false,
      audio: false
    },
    rev: 0
  };
}
