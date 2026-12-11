/**
 * renderer/views/control/SlidesPanel -- Center slide grid/list stage, arrangement jump pills, and shortcut footer.
 * Layer: renderer/views/control  Rank: 5  (composes SlidesGrid, views/ui/*, control-store, and output-store)
 * Invariant: Footer always renders [data-testid="last-shortcut"] for M0/M1 keyboard diagnostic verification.
 */
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { buildFlatDeckSlides, getSectionColorVar } from '../../render/group-colors';
import { Badge, Chip, Tabs } from '../ui';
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
  const active_slide_index = useControlStore((s) => s.activeSlideIndex);
  const selected_slide_index = useControlStore((s) => s.selectedSlideIndex);
  const view_mode = useControlStore((s) => s.viewMode);
  const section_types = useControlStore((s) => s.sectionTypes);
  const status_message = useControlStore((s) => s.statusMessage);
  const last_shortcut = useControlStore((s) => s.lastShortcut);
  const presentSlideAt = useControlStore((s) => s.presentSlideAt);
  const jumpToSection = useControlStore((s) => s.jumpToSection);
  const duplicateSlide = useControlStore((s) => s.duplicateSlide);
  const setSectionType = useControlStore((s) => s.setSectionType);
  const deleteSlide = useControlStore((s) => s.deleteSlide);
  const setViewMode = useControlStore((s) => s.setViewMode);

  const template = useOutputStore((s) => s.outputState.template);
  const empty_background = useOutputStore((s) => s.outputState.emptyBackground);

  const flat_slides = buildFlatDeckSlides(active_deck);
  const active_section_id =
    active_slide_index !== null && flat_slides[active_slide_index]
      ? flat_slides[active_slide_index].sectionId
      : null;

  const footer_hint =
    status_message === 'Ready'
      ? 'Right-click any slide for actions · Space / → Next'
      : status_message;

  return (
    <section className="studio-panel" data-testid="panel-slides" aria-label="Slides">
      <div className="studio-panel-header studio-slides-panel-header">
        <div className="studio-slides-header-left">
          <h2 className="studio-deck-title">{active_deck?.title ?? 'No item selected'}</h2>
          {flat_slides.length > 0 && (
            <Badge tone="neutral" className="studio-mono">
              {`${flat_slides.length} ${flat_slides.length === 1 ? 'slide' : 'slides'}`}
            </Badge>
          )}
          {active_deck && active_deck.sections.length > 0 ? (
            <div className="studio-arrangement-pills" role="group" aria-label="Arrangement Jump">
              {active_deck.sections.map((section) => (
                <Chip
                  key={section.id}
                  className="studio-arrangement-pill"
                  selected={active_section_id === section.id}
                  onClick={() => jumpToSection(section.id)}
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
        <Tabs
          className="studio-view-mode-tabs"
          items={VIEW_MODE_TABS}
          value={view_mode}
          onValueChange={(next_value) => setViewMode(next_value as 'grid' | 'list')}
          ariaLabel="Slides View Mode"
        />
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
          onPresentSlide={presentSlideAt}
          onDoubleClickSlide={(index) => presentSlideAt(index, { releaseClear: true })}
          onDuplicateSlide={duplicateSlide}
          onChangeSectionType={setSectionType}
          onDeleteSlide={deleteSlide}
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
