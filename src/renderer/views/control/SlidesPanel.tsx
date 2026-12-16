/**
 * renderer/views/control/SlidesPanel -- Center slide grid/list stage, arrangement jump pills, and shortcut footer.
 * Layer: renderer/views/control  Rank: 5  (composes SlidesGrid, views/ui/*, control-store, and output-store)
 * Invariant: Footer always renders [data-testid="last-shortcut"] for M0/M1 keyboard diagnostic verification.
 */
import { resolveMediaLoop } from '../../../shared/types';
import type { TemplateContentType } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import {
  buildFlatDeckSlides,
  getSectionColorVar,
  resolveOrderedSections
} from '../../render/group-colors';
import { Badge, Button, Chip, Tabs } from '../ui';
import type { TabItem } from '../ui';
import { SlidesGrid } from './SlidesGrid';

const VIEW_MODE_TABS: TabItem[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' }
];

/**
 * Render the center Slides panel with deck title, clickable arrangement jump pills, Grid/List switcher, SlidesGrid, and shortcut footer.
 */
export function SlidesPanel() {
  const active_deck = useControlStore((s) => s.activeDeck);
  const active_song = useControlStore((s) => s.activeSong);
  const active_presentation = useControlStore((s) => s.activePresentation);
  const active_slide_index = useControlStore((s) => s.activeSlideIndex);
  const selected_slide_index = useControlStore((s) => s.selectedSlideIndex);
  const view_mode = useControlStore((s) => s.viewMode);
  const section_types = useControlStore((s) => s.sectionTypes);
  const media_items = useControlStore((s) => s.mediaItems);
  const status_message = useControlStore((s) => s.statusMessage);
  const last_shortcut = useControlStore((s) => s.lastShortcut);
  const presentSlideAt = useControlStore((s) => s.presentSlideAt);
  const duplicateSlide = useControlStore((s) => s.duplicateSlide);
  const setSectionType = useControlStore((s) => s.setSectionType);
  const deleteSlide = useControlStore((s) => s.deleteSlide);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);
  const setViewMode = useControlStore((s) => s.setViewMode);
  const openQuickEditModal = useControlStore((s) => s.openQuickEditModal);
  const openQuickSlideModal = useControlStore((s) => s.openQuickSlideModal);
  const openSlideEditor = useControlStore((s) => s.openSlideEditor);
  const convertSongToPresentation = useControlStore((s) => s.convertSongToPresentation);
  const setSongSlideBackground = useControlStore((s) => s.setSongSlideBackground);

  const live_template = useOutputStore((s) => s.outputState.template);
  const empty_background = useOutputStore((s) => s.outputState.emptyBackground);
  const templates = useControlStore((s) => s.templates);
  const active_template_override_id = useControlStore((s) => s.activeTemplateOverrideId);
  const default_templates = useSettingsStore((s) => s.library.defaultTemplates);
  const content_type: TemplateContentType =
    active_deck?.kind === 'bible'
      ? 'scripture'
      : active_deck?.kind === 'presentation'
        ? 'presentation'
        : 'song';
  const preferred_template_id = active_template_override_id ?? default_templates[content_type];
  const template =
    templates.find((tpl) => tpl.id === preferred_template_id) ?? live_template;

  const flat_slides = buildFlatDeckSlides(active_deck);
  const ordered_sections = active_deck ? resolveOrderedSections(active_deck) : [];

  // Map each section occurrence in the expanded arrangement to its starting flat slide index.
  const section_start_indices: number[] = [];
  let cursor = 0;
  for (const sec of ordered_sections) {
    section_start_indices.push(cursor);
    cursor += sec.slides.length;
  }

  const active_occurrence_index =
    active_slide_index !== null
      ? section_start_indices.findIndex((start_idx, idx) => {
          const end_idx =
            idx + 1 < section_start_indices.length
              ? section_start_indices[idx + 1]
              : flat_slides.length;
          return active_slide_index >= start_idx && active_slide_index < end_idx;
        })
      : -1;

  const footer_hint =
    status_message === 'Ready'
      ? 'Right-click any slide for actions · Space / → Next'
      : status_message;

  return (
    <section className="studio-panel" data-testid="panel-slides" aria-label="Slides">
      <div className="studio-panel-header studio-slides-panel-header">
        <div className="studio-slides-title-row">
          <div className="studio-slides-header-left">
            <h2 className="studio-deck-title">{active_deck?.title ?? 'No item selected'}</h2>
            {flat_slides.length > 0 && (
              <Badge tone="neutral" className="studio-mono">
                {`${flat_slides.length} ${flat_slides.length === 1 ? 'slide' : 'slides'}`}
              </Badge>
            )}
          </div>
          <div className="studio-slides-header-right">
            <Button
              size="sm"
              variant="secondary"
              data-testid="slides-quick-slide-btn"
              onClick={openQuickSlideModal}
            >
              + Quick Slide
            </Button>
            {active_song && (
              <Button
                size="sm"
                variant="secondary"
                data-testid="slides-quick-edit-btn"
                onClick={() => void openQuickEditModal(active_song.slug)}
              >
                Quick Edit
              </Button>
            )}
            {active_presentation && active_deck?.kind === 'presentation' && (
              <Button
                size="sm"
                variant="secondary"
                data-testid="slides-edit-slide-btn"
                onClick={() => {
                  const target_slide_id =
                    selected_slide_index !== null
                      ? flat_slides[selected_slide_index]?.slide.id
                      : flat_slides[0]?.slide.id;
                  void openSlideEditor({
                    presentationSlug: active_presentation.slug,
                    slideId: target_slide_id
                  });
                }}
              >
                Edit Slide
              </Button>
            )}
            <Tabs
              className="studio-view-mode-tabs"
              items={VIEW_MODE_TABS}
              value={view_mode}
              onValueChange={(next_value) => setViewMode(next_value as 'grid' | 'list')}
              ariaLabel="Slides View Mode"
            />
          </div>
        </div>
        {ordered_sections.length > 0 ? (
          <div className="studio-arrangement-pills" role="group" aria-label="Arrangement Jump">
            {ordered_sections.map((section, occ_idx) => (
              <Chip
                key={`${section.id}-${occ_idx}`}
                className="studio-arrangement-pill"
                selected={active_occurrence_index === occ_idx}
                onClick={() => presentSlideAt(section_start_indices[occ_idx])}
              >
                <span
                  className="studio-section-swatch"
                  style={{ backgroundColor: getSectionColorVar(section.type, section_types) }}
                  aria-hidden="true"
                />
                <span className="studio-arrangement-pill-label">{section.label}</span>
              </Chip>
            ))}
          </div>
        ) : (
          <Badge tone="neutral">Arrangement: --</Badge>
        )}
      </div>

      <div
        className={
          flat_slides.length > 0
            ? 'studio-panel-body studio-slides-body'
            : 'studio-panel-body studio-slides-body studio-panel-body--center'
        }
      >
        <SlidesGrid
          deck={active_deck}
          activeSlideIndex={active_slide_index}
          selectedSlideIndex={selected_slide_index}
          viewMode={view_mode}
          sectionTypes={section_types}
          template={template}
          emptyBackground={empty_background}
          isSongDeck={Boolean(active_song && active_deck?.kind === 'song')}
          mediaItems={media_items}
          onPresentSlide={presentSlideAt}
          onDoubleClickSlide={(index) => presentSlideAt(index, { releaseClear: true })}
          onDuplicateSlide={duplicateSlide}
          onChangeSectionType={setSectionType}
          onDeleteSlide={(slide_id) => {
            const target_flat = flat_slides.find((item) => item.slide.id === slide_id);
            const slide_label = target_flat
              ? `Slide ${target_flat.flatIndex + 1} (${target_flat.sectionLabel})`
              : 'this slide';
            requestDangerConfirm({
              title: 'Delete Slide',
              description: `Do you really want to delete ${slide_label}?`,
              detail: active_deck
                ? `This removes the slide from "${active_deck.title}".`
                : undefined,
              confirmLabel: 'Delete Slide',
              onConfirm: () => deleteSlide(slide_id)
            });
          }}
          onQuickEditSong={
            active_song ? () => void openQuickEditModal(active_song.slug) : undefined
          }
          onOpenInSlideEditor={
            active_presentation && active_deck?.kind === 'presentation'
              ? (slide_id) =>
                  void openSlideEditor({
                    presentationSlug: active_presentation.slug,
                    slideId: slide_id
                  })
              : undefined
          }
          onConvertSongToPresentation={
            active_song
              ? () => {
                  void convertSongToPresentation(active_song.slug).then((created) => {
                    if (created) {
                      void openSlideEditor({ presentationSlug: created.slug });
                    }
                  });
                }
              : undefined
          }
          onAssignSlideBackground={
            active_song
              ? (slide_key, media_item) =>
                  void setSongSlideBackground(active_song.slug, slide_key, {
                    kind: media_item.kind === 'video' ? 'video' : 'image',
                    src: media_item.mediaUrl,
                    fit: 'cover',
                    ...(media_item.kind === 'video'
                      ? { muted: true, loop: resolveMediaLoop(media_item) }
                      : {})
                  })
              : undefined
          }
          onClearSlideBackground={
            active_song
              ? (slide_key) => void setSongSlideBackground(active_song.slug, slide_key, null)
              : undefined
          }
        />
      </div>

      <div className="studio-panel-footer">
        <span>{footer_hint}</span>
        <span>
          Shortcut:{' '}
          <span className="studio-mono" data-testid="last-shortcut">
            {last_shortcut}
          </span>
        </span>
      </div>
    </section>
  );
}
