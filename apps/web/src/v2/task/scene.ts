import type { v2 } from '@agent-board/model';
import { base, embedLink, type El } from '../../canvas/elements';

/** Marker stored in `customData.ab` on v2 task canvas component embeds. */
export const COMPONENT_EMBED_KIND = 'v2-component';

export interface LiveComponent {
  component: v2.Component;
  version: v2.Version;
}

/**
 * Element sizes include the component's title row (TITLE_ROW px) above its white box.
 * Sizes follow the design's task board: the first page is a tall phone-like screen, later
 * pages are small state screens, diagrams and markdown notes sit between them.
 */
export const TITLE_ROW = 26;
/** Room on the right of each box for its thread pins, which stick out of the box's edge. */
export const PIN_ROOM = 14;
const FIRST_PAGE_SIZE = { width: 330 + PIN_ROOM, height: 520 + TITLE_ROW };
const DEFAULT_SIZE: Record<v2.ComponentType, { width: number; height: number }> = {
  page: { width: 240 + PIN_ROOM, height: 260 + TITLE_ROW },
  diagram: { width: 350 + PIN_ROOM, height: 260 + TITLE_ROW },
  markdown: { width: 300 + PIN_ROOM, height: 216 + TITLE_ROW },
};

const COL_GAP = 40 - PIN_ROOM;
const ROW_GAP = 40;
/** Width of the flow area to the right of the first page (two small components per row). */
const FLOW_WIDTH = 640 + 2 * PIN_ROOM;
const ORIGIN_X = 40;
const ORIGIN_Y = 40;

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
  // The first page (if it is first) stands tall on the left; the rest flow in rows to its right.
  const leadIsPage = items[0]?.component.type === 'page';
  const flowX = leadIsPage ? ORIGIN_X + FIRST_PAGE_SIZE.width + COL_GAP : ORIGIN_X;
  const flowWidth = leadIsPage ? FLOW_WIDTH : FLOW_WIDTH + FIRST_PAGE_SIZE.width + COL_GAP;
  let cursorX = flowX;
  let cursorY = ORIGIN_Y;
  let rowHeight = 0;

  return items.map(({ component }, i) => {
    const kept = existing.get(component.id);
    let def = DEFAULT_SIZE[component.type];
    let at = { x: 0, y: 0 };
    if (i === 0 && leadIsPage) {
      def = FIRST_PAGE_SIZE;
      at = { x: ORIGIN_X, y: ORIGIN_Y };
    } else {
      if (cursorX > flowX && cursorX + def.width > flowX + flowWidth) {
        cursorX = flowX;
        cursorY += rowHeight + ROW_GAP;
        rowHeight = 0;
      }
      at = { x: cursorX, y: cursorY };
      if (!kept) {
        cursorX += def.width + COL_GAP;
        rowHeight = Math.max(rowHeight, def.height);
      }
    }

    return base(component.id, 'embeddable', undefined, {
      x: kept ? kept.x : at.x,
      y: kept ? kept.y : at.y,
      width: kept ? kept.width : def.width,
      height: kept ? kept.height : def.height,
      strokeColor: 'transparent',
      backgroundColor: 'transparent',
      link: embedLink(component.id),
      customData: { ab: COMPONENT_EMBED_KIND, componentId: component.id },
    });
  });
}
