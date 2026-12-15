import type { v2 } from '@agent-board/model';
import { base, embedLink, type El } from '../../canvas/elements';

/** Marker stored in `customData.ab` on v2 task canvas component embeds. */
export const COMPONENT_EMBED_KIND = 'v2-component';

export interface LiveComponent {
  component: v2.Component;
  version: v2.Version;
}

const DEFAULT_SIZE: Record<v2.ComponentType, { width: number; height: number }> = {
  page: { width: 420, height: 360 },
  diagram: { width: 460, height: 320 },
  markdown: { width: 380, height: 320 },
};

const COL_GAP = 48;
const ROW_GAP = 48;
const MAX_COLS = 3;
const ORIGIN_X = 48;
const ORIGIN_Y = 48;

/** Live (non-gone) components of a task, paired with their current head version. */
export function liveComponentsOf(state: v2.EpicState, taskId: string): LiveComponent[] {
  const out: LiveComponent[] = [];
  for (const component of state.components) {
    if (component.task !== taskId) continue;
    const version = state.versions[component.head];
    if (!version || version.gone) continue;
    out.push({ component, version });
  }
  return out;
}

/** Human-readable actor name: "<name>'s agent" when byAgent, else "<name>". */
export function actorName(by: string, byAgent: boolean): string {
  return byAgent ? `${by}'s agent` : by;
}

/**
 * Header attribution for a component (brief §6):
 * "Dewi's agent" when untouched since creation, or "Dewi's agent, edited by Arif's agent"
 * when someone else wrote the current head version.
 */
export function authorLabelOf(component: v2.Component, version: v2.Version): string {
  const author = actorName(component.author, component.byAgent);
  const editor = actorName(version.by, version.byAgent);
  if (version.prev !== null && editor !== author) {
    return `${author}, edited by ${editor}`;
  }
  return author;
}

/**
 * Chip shown on an edited component's outline (brief §7, plan E1):
 * "+ added by Arif's agent" when the current head is a follow-up edit (not an initial draft or undo).
 */
export function changeChipText(version: v2.Version): string | null {
  if (version.prev === null || version.undoOf !== null) return null;
  return `+ added by ${actorName(version.by, version.byAgent)}`;
}

/**
 * Builds Excalidraw embeddable elements for a task's live components.
 * Any component already positioned on the canvas keeps its current box (`x, y, width, height`).
 */
export function buildTaskScene(
  items: readonly LiveComponent[],
  existing: ReadonlyMap<string, Pick<El, 'x' | 'y' | 'width' | 'height'>>,
): El[] {
  let col = 0;
  let cursorX = ORIGIN_X;
  let cursorY = ORIGIN_Y;
  let rowHeight = 0;

  return items.map(({ component }) => {
    const def = DEFAULT_SIZE[component.type];
    const kept = existing.get(component.id);
    const x = kept ? kept.x : cursorX;
    const y = kept ? kept.y : cursorY;
    const width = kept ? kept.width : def.width;
    const height = kept ? kept.height : def.height;

    if (!kept) {
      rowHeight = Math.max(rowHeight, def.height);
      col++;
      if (col >= MAX_COLS) {
        col = 0;
        cursorX = ORIGIN_X;
        cursorY += rowHeight + ROW_GAP;
        rowHeight = 0;
      } else {
        cursorX += def.width + COL_GAP;
      }
    }

    return base(component.id, 'embeddable', undefined, {
      x,
      y,
      width,
      height,
      strokeColor: 'transparent',
      backgroundColor: 'transparent',
      link: embedLink(component.id),
      customData: { ab: COMPONENT_EMBED_KIND, componentId: component.id },
    });
  });
}
