/**
 * renderer/views/control/WorkspaceLayout -- ProPresenter 7 three-column and collapsible bottom-bin layout with persisted splitters.
 * Layer: renderer/views/control  Rank: 5  (composes PanelRegistry, BottomBin, lib/resize, and settings-store)
 * Invariant: Clamps every drag/keyboard resize through lib/resize and persists to settings.machine.json on commit.
 */
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { WorkspaceLayoutState } from '../../../shared/types';
import {
  WORKSPACE_LIMITS,
  computeBottomBinHeight,
  computeHorizontalColumnWidth,
  computeVerticalSplitPct
} from '../../lib/resize';
import { useSettingsStore } from '../../model/stores/settings-store';
import { BottomBin } from './BottomBin';
import type { PanelRegistry } from './panel-registry';

export interface WorkspaceLayoutProps {
  panelRegistry: PanelRegistry;
}

type SplitterKind = 'left-col' | 'right-col' | 'left-split' | 'right-split' | 'bottom-bin';

interface ActiveDrag {
  kind: SplitterKind;
  startX: number;
  startY: number;
  startLayout: WorkspaceLayoutState;
}

const KEYBOARD_STEP_PX = 16;
const KEYBOARD_STEP_PCT = 4;

/**
 * Render the 3-column ProPresenter studio workspace + collapsible BottomBin separated by drag/keyboard splitters.
 * Side effect: binds temporary window pointermove/pointerup listeners during splitter drags and persists via settings-store.
 */
export function WorkspaceLayout({ panelRegistry }: WorkspaceLayoutProps) {
  const persisted_layout = useSettingsStore((s) => s.machine.workspaceLayout);
  const updateWorkspaceLayout = useSettingsStore((s) => s.updateWorkspaceLayout);

  const [drag_layout, setDragLayout] = useState<WorkspaceLayoutState | null>(null);
  const active_drag_ref = useRef<ActiveDrag | null>(null);
  const drag_layout_ref = useRef<WorkspaceLayoutState | null>(null);

  const workspace_ref = useRef<HTMLDivElement | null>(null);
  const left_col_ref = useRef<HTMLDivElement | null>(null);
  const right_col_ref = useRef<HTMLDivElement | null>(null);

  const measureRightColumnMinimums = (): {
    minRightWidthPx: number;
    minPreviewHeightPx: number;
  } => {
    const col = right_col_ref.current;
    if (!col) {
      return {
        minRightWidthPx: WORKSPACE_LIMITS.rightMinPx,
        minPreviewHeightPx: WORKSPACE_LIMITS.previewMinHeightPx
      };
    }

    const transport_el = col.querySelector<HTMLElement>('[data-testid="preview-transport-group"]');
    const states_el = col.querySelector<HTMLElement>('[data-testid="preview-states"]');
    const transport_w = transport_el
      ? Math.max(transport_el.scrollWidth, transport_el.getBoundingClientRect().width)
      : 0;
    const states_w = states_el
      ? Math.max(states_el.offsetWidth, states_el.getBoundingClientRect().width)
      : 0;

    if (transport_w <= 0 || states_w <= 0) {
      return {
        minRightWidthPx: WORKSPACE_LIMITS.rightMinPx,
        minPreviewHeightPx: WORKSPACE_LIMITS.previewMinHeightPx
      };
    }

    return {
      minRightWidthPx: Math.max(
        WORKSPACE_LIMITS.rightMinPx,
        Math.ceil(transport_w + states_w + 32)
      ),
      minPreviewHeightPx: Math.max(
        WORKSPACE_LIMITS.previewMinHeightPx,
        Math.ceil((transport_w * 9) / 16) + 96
      )
    };
  };

  const layout = drag_layout ?? persisted_layout;

  useEffect(() => {
    const computeNextDragLayout = (
      drag: ActiveDrag,
      client_x: number,
      client_y: number
    ): WorkspaceLayoutState => {
      const workspace_rect = workspace_ref.current?.getBoundingClientRect();
      const container_width =
        workspace_rect && workspace_rect.width > 0 ? workspace_rect.width : 1280;
      const container_height =
        workspace_rect && workspace_rect.height > 0 ? workspace_rect.height : 720;
      const delta_x = client_x - drag.startX;
      const delta_y = client_y - drag.startY;

      switch (drag.kind) {
        case 'left-col':
          return {
            ...drag.startLayout,
            leftColumnWidthPx: computeHorizontalColumnWidth(
              drag.startLayout.leftColumnWidthPx,
              delta_x,
              'left',
              container_width,
              drag.startLayout.rightColumnWidthPx
            )
          };
        case 'right-col': {
          const { minRightWidthPx } = measureRightColumnMinimums();
          return {
            ...drag.startLayout,
            rightColumnWidthPx: computeHorizontalColumnWidth(
              drag.startLayout.rightColumnWidthPx,
              delta_x,
              'right',
              container_width,
              drag.startLayout.leftColumnWidthPx,
              minRightWidthPx
            )
          };
        }
        case 'left-split': {
          const left_rect = left_col_ref.current?.getBoundingClientRect();
          const col_height = left_rect && left_rect.height > 0 ? left_rect.height : 500;
          return {
            ...drag.startLayout,
            libraryTopPct: computeVerticalSplitPct(
              drag.startLayout.libraryTopPct,
              delta_y,
              col_height,
              WORKSPACE_LIMITS.libraryMinHeightPx,
              WORKSPACE_LIMITS.serviceMinHeightPx
            )
          };
        }
        case 'right-split': {
          const right_rect = right_col_ref.current?.getBoundingClientRect();
          const col_height = right_rect && right_rect.height > 0 ? right_rect.height : 500;
          const { minPreviewHeightPx } = measureRightColumnMinimums();
          return {
            ...drag.startLayout,
            previewTopPct: computeVerticalSplitPct(
              drag.startLayout.previewTopPct,
              delta_y,
              col_height,
              minPreviewHeightPx,
              WORKSPACE_LIMITS.inspectorMinHeightPx
            )
          };
        }
        case 'bottom-bin':
          return {
            ...drag.startLayout,
            bottomBinHeightPx: computeBottomBinHeight(
              drag.startLayout.bottomBinHeightPx,
              delta_y,
              container_height
            )
          };
      }
    };

    const handlePointerMove = (event: PointerEvent): void => {
      const drag = active_drag_ref.current;
      if (!drag) {
        return;
      }
      const next_layout = computeNextDragLayout(drag, event.clientX, event.clientY);
      drag_layout_ref.current = next_layout;
      setDragLayout(next_layout);
    };

    const handlePointerUp = (): void => {
      const drag = active_drag_ref.current;
      if (!drag) {
        return;
      }
      active_drag_ref.current = null;
      const final_layout = drag_layout_ref.current;
      drag_layout_ref.current = null;
      setDragLayout(null);
      if (final_layout) {
        void updateWorkspaceLayout(final_layout);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [updateWorkspaceLayout]);

  const startSplitterDrag = (
    kind: SplitterKind,
    event: ReactPointerEvent<HTMLDivElement>
  ): void => {
    event.preventDefault();
    active_drag_ref.current = {
      kind,
      startX: event.clientX,
      startY: event.clientY,
      startLayout: persisted_layout
    };
  };

  const handleSplitterKeyDown = (
    kind: SplitterKind,
    event: ReactKeyboardEvent<HTMLDivElement>
  ): void => {
    const workspace_rect = workspace_ref.current?.getBoundingClientRect();
    const container_width =
      workspace_rect && workspace_rect.width > 0 ? workspace_rect.width : 1280;
    const container_height =
      workspace_rect && workspace_rect.height > 0 ? workspace_rect.height : 720;

    if (kind === 'left-col' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? KEYBOARD_STEP_PX : -KEYBOARD_STEP_PX;
      void updateWorkspaceLayout({
        leftColumnWidthPx: computeHorizontalColumnWidth(
          persisted_layout.leftColumnWidthPx,
          delta,
          'left',
          container_width,
          persisted_layout.rightColumnWidthPx
        )
      });
      return;
    }

    if (kind === 'right-col' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? KEYBOARD_STEP_PX : -KEYBOARD_STEP_PX;
      const { minRightWidthPx } = measureRightColumnMinimums();
      void updateWorkspaceLayout({
        rightColumnWidthPx: computeHorizontalColumnWidth(
          persisted_layout.rightColumnWidthPx,
          delta,
          'right',
          container_width,
          persisted_layout.leftColumnWidthPx,
          minRightWidthPx
        )
      });
      return;
    }

    if (kind === 'left-split' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const left_rect = left_col_ref.current?.getBoundingClientRect();
      const col_height = left_rect && left_rect.height > 0 ? left_rect.height : 500;
      const delta = event.key === 'ArrowDown' ? (KEYBOARD_STEP_PCT / 100) * col_height : -(KEYBOARD_STEP_PCT / 100) * col_height;
      void updateWorkspaceLayout({
        libraryTopPct: computeVerticalSplitPct(
          persisted_layout.libraryTopPct,
          delta,
          col_height,
          WORKSPACE_LIMITS.libraryMinHeightPx,
          WORKSPACE_LIMITS.serviceMinHeightPx
        )
      });
      return;
    }

    if (kind === 'right-split' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const right_rect = right_col_ref.current?.getBoundingClientRect();
      const col_height = right_rect && right_rect.height > 0 ? right_rect.height : 500;
      const { minPreviewHeightPx } = measureRightColumnMinimums();
      const delta = event.key === 'ArrowDown' ? (KEYBOARD_STEP_PCT / 100) * col_height : -(KEYBOARD_STEP_PCT / 100) * col_height;
      void updateWorkspaceLayout({
        previewTopPct: computeVerticalSplitPct(
          persisted_layout.previewTopPct,
          delta,
          col_height,
          minPreviewHeightPx,
          WORKSPACE_LIMITS.inspectorMinHeightPx
        )
      });
      return;
    }

    if (kind === 'bottom-bin' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const delta = event.key === 'ArrowUp' ? -KEYBOARD_STEP_PX : KEYBOARD_STEP_PX;
      void updateWorkspaceLayout({
        bottomBinHeightPx: computeBottomBinHeight(
          persisted_layout.bottomBinHeightPx,
          delta,
          container_height
        )
      });
    }
  };

  return (
    <div
      ref={workspace_ref}
      className="studio-workspace"
      data-testid="studio-workspace"
    >
      <div className="studio-top-columns">
        {/* Left Column: Library + Service */}
        <div
          ref={left_col_ref}
          className="studio-column"
          style={{ width: layout.leftColumnWidthPx }}
        >
          <div className="studio-pane-slot" style={{ height: `${layout.libraryTopPct}%` }}>
            {panelRegistry.get('library')?.render()}
          </div>

          <div
            role="separator"
            tabIndex={0}
            aria-orientation="horizontal"
            aria-label="Resize Library and Service panels"
            className="studio-splitter"
            onPointerDown={(event) => startSplitterDrag('left-split', event)}
            onKeyDown={(event) => handleSplitterKeyDown('left-split', event)}
          />

          <div className="studio-pane-slot studio-pane-slot--fill">
            {panelRegistry.get('service')?.render()}
          </div>
        </div>

        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Resize Left sidebar"
          className="studio-splitter"
          onPointerDown={(event) => startSplitterDrag('left-col', event)}
          onKeyDown={(event) => handleSplitterKeyDown('left-col', event)}
        />

        {/* Center Column: Slides */}
        <main className="studio-center-column">
          {panelRegistry.get('slides')?.render()}
        </main>

        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Resize Right sidebar"
          className="studio-splitter"
          onPointerDown={(event) => startSplitterDrag('right-col', event)}
          onKeyDown={(event) => handleSplitterKeyDown('right-col', event)}
        />

        {/* Right Column: Live Preview + Inspector */}
        <div
          ref={right_col_ref}
          className="studio-column"
          style={{ width: layout.rightColumnWidthPx, minWidth: WORKSPACE_LIMITS.rightMinPx }}
        >
          <div
            className="studio-pane-slot studio-pane-slot--preview"
            style={{ height: `${layout.previewTopPct}%` }}
          >
            {panelRegistry.get('preview')?.render()}
          </div>

          <div
            role="separator"
            tabIndex={0}
            aria-orientation="horizontal"
            aria-label="Resize Preview and Inspector panels"
            className="studio-splitter"
            onPointerDown={(event) => startSplitterDrag('right-split', event)}
            onKeyDown={(event) => handleSplitterKeyDown('right-split', event)}
          />

          <div className="studio-pane-slot studio-pane-slot--fill studio-pane-slot--inspector">
            {panelRegistry.get('inspector')?.render()}
          </div>
        </div>
      </div>

      {!layout.bottomBinCollapsed && (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="horizontal"
          aria-label="Resize Bottom Bin"
          className="studio-splitter"
          onPointerDown={(event) => startSplitterDrag('bottom-bin', event)}
          onKeyDown={(event) => handleSplitterKeyDown('bottom-bin', event)}
        />
      )}

      <BottomBin
        panelRegistry={panelRegistry}
        heightPx={layout.bottomBinHeightPx}
        collapsed={layout.bottomBinCollapsed}
        activeTab={layout.activeBottomTab}
      />
    </div>
  );
}
