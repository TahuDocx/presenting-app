/**
 * renderer/views/control/BottomBin -- Full-width collapsible bottom bin hosting Songs, Presentations, Media, Bible, Audio, Templates, and Timers panels.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, panel-registry, and control/settings stores)
 * Invariant: Renders active panel strictly via PanelRegistry so M38.2 dockable panels reuse identical leaves.
 */
import IconChevronDown from '@tabler/icons-react/icons/IconChevronDown';
import IconChevronUp from '@tabler/icons-react/icons/IconChevronUp';
import type { BottomBinTabId } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { IconButton, Tabs } from '../ui';
import type { TabItem } from '../ui';
import type { PanelRegistry } from './panel-registry';

export interface BottomBinProps {
  panelRegistry: PanelRegistry;
  heightPx?: number;
  collapsed?: boolean;
  activeTab?: BottomBinTabId;
}

const BOTTOM_TABS: TabItem[] = [
  { value: 'songs', label: 'Songs' },
  { value: 'presentations', label: 'Presentations' },
  { value: 'media', label: 'Media' },
  { value: 'bible', label: 'Bible' },
  { value: 'audio', label: 'Audio' },
  { value: 'templates', label: 'Templates' },
  { value: 'timers', label: 'Timers' }
];

const COLLAPSED_HEIGHT_PX = 34;

/**
 * Render the collapsible BottomBin with tab switcher, collapse/expand toggle, and active PanelRegistry content.
 */
export function BottomBin({
  panelRegistry,
  heightPx,
  collapsed,
  activeTab
}: BottomBinProps) {
  const layout = useSettingsStore((s) => s.machine.workspaceLayout);
  const setBottomTab = useControlStore((s) => s.setBottomTab);
  const toggleBottomBin = useControlStore((s) => s.toggleBottomBin);

  const is_collapsed = collapsed ?? layout.bottomBinCollapsed;
  const resolved_height = heightPx ?? layout.bottomBinHeightPx;
  const resolved_tab = activeTab ?? layout.activeBottomTab;
  const active_descriptor = panelRegistry.get(resolved_tab);

  return (
    <section
      className="studio-bottom-bin"
      data-testid="bottom-bin"
      data-collapsed={String(is_collapsed)}
      aria-label="Bottom Bin"
      style={{ height: is_collapsed ? COLLAPSED_HEIGHT_PX : resolved_height }}
    >
      <div className="studio-bottom-bin-bar">
        <Tabs
          className="studio-bottom-tabs"
          items={BOTTOM_TABS}
          value={resolved_tab}
          variant="underline"
          onValueChange={(next_value) => {
            void setBottomTab(next_value as BottomBinTabId);
          }}
          ariaLabel="Bottom Bin Tabs"
        />

        <div className="studio-bottom-bin-actions" data-testid="bottom-bin-actions">
          {active_descriptor?.renderHeaderActions?.()}
          <IconButton
            size="sm"
            label={is_collapsed ? 'Expand Bottom Bin' : 'Collapse Bottom Bin'}
            data-testid="bottom-bin-toggle"
            icon={
              is_collapsed ? (
                <IconChevronUp size={16} stroke={2} />
              ) : (
                <IconChevronDown size={16} stroke={2} />
              )
            }
            onClick={() => {
              void toggleBottomBin();
            }}
          />
        </div>
      </div>

      {!is_collapsed && (
        <div className="studio-bottom-bin-content">
          {active_descriptor ? active_descriptor.render() : null}
        </div>
      )}
    </section>
  );
}
