/**
 * renderer/views/control/panel-registry -- Modular leaf panel registration contract for M1 and M38.2 dockable panels.
 * Layer: renderer/views/control  Rank: 4  (pure registry over ReactNode descriptors; zero store imports)
 * Invariant: Registers all 11 core workspace panels cleanly so WorkspaceLayout and future dock-trees mount identical views.
 */
import type { ReactNode } from 'react';

export type PanelId =
  | 'service'
  | 'slides'
  | 'preview'
  | 'inspector'
  | 'songs'
  | 'presentations'
  | 'media'
  | 'bible'
  | 'audio'
  | 'templates'
  | 'timers';

export const ALL_PANEL_IDS: readonly PanelId[] = [
  'service',
  'slides',
  'preview',
  'inspector',
  'songs',
  'presentations',
  'media',
  'bible',
  'audio',
  'templates',
  'timers'
] as const;

export type PanelZone =
  | 'left'
  | 'center'
  | 'right-top'
  | 'right-bottom'
  | 'bottom-bin';

export interface PanelDescriptor {
  id: PanelId;
  title: string;
  defaultZone: PanelZone;
  render: () => ReactNode;
  renderHeaderActions?: () => ReactNode;
}

export interface PanelRegistry {
  register: (descriptor: PanelDescriptor) => void;
  get: (id: PanelId) => PanelDescriptor | undefined;
  list: () => PanelDescriptor[];
  listByZone: (zone: PanelZone) => PanelDescriptor[];
  hasAllCorePanels: () => boolean;
}

/**
 * Create an isolated PanelRegistry optionally pre-populated with initial descriptors.
 */
export function createPanelRegistry(entries: readonly PanelDescriptor[] = []): PanelRegistry {
  const descriptors = new Map<PanelId, PanelDescriptor>();

  const register = (descriptor: PanelDescriptor): void => {
    descriptors.set(descriptor.id, descriptor);
  };

  for (const entry of entries) {
    register(entry);
  }

  return {
    register,
    get: (id) => descriptors.get(id),
    list: () => Array.from(descriptors.values()),
    listByZone: (zone) => Array.from(descriptors.values()).filter((item) => item.defaultZone === zone),
    hasAllCorePanels: () => ALL_PANEL_IDS.every((panel_id) => descriptors.has(panel_id))
  };
}
