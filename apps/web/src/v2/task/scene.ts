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
/** Minimum and maximum content surface dimensions when resizing or auto-sizing a component. */
export const MIN_CONTENT_W = 160;
export const MIN_CONTENT_H = 120;
export const MAX_CONTENT_W = 1400;
export const MAX_CONTENT_H = 4000;
export const MIN_ELEMENT_W = MIN_CONTENT_W + PIN_ROOM;
export const MIN_ELEMENT_H = MIN_CONTENT_H + TITLE_ROW;
export const MAX_ELEMENT_W = MAX_CONTENT_W + PIN_ROOM;
export const MAX_ELEMENT_H = MAX_CONTENT_H + TITLE_ROW;

export function clampElementWidth(width: number): number {
  return Math.round(Math.min(MAX_ELEMENT_W, Math.max(MIN_ELEMENT_W, width)));
}

export function clampElementHeight(height: number): number {
  return Math.round(Math.min(MAX_ELEMENT_H, Math.max(MIN_ELEMENT_H, height)));
}

export function clampElementSize(width: number, height: number): { width: number; height: number } {
  return { width: clampElementWidth(width), height: clampElementHeight(height) };
}

export interface BuildTaskSceneOptions {
  /** Saved boxes from `state.componentLayout` (shared across everyone). */
  saved?: Readonly<Record<string, v2.ComponentBox>>;
  /** Measured natural element heights (including TITLE_ROW) for auto-height components. */
  measuredHeights?: Readonly<Record<string, number>>;
  /** Live boxes of components currently being dragged or resized locally. */
  activeBoxes?: ReadonlyMap<string, Pick<El, 'x' | 'y' | 'width' | 'height'>>;
}
const FIRST_PAGE_SIZE = { width: 330 + PIN_ROOM, height: 520 + TITLE_ROW };
const DEFAULT_SIZE: Record<v2.ComponentType, { width: number; height: number }> = {
  page: { width: 240 + PIN_ROOM, height: 260 + TITLE_ROW },
  diagram: { width: 350 + PIN_ROOM, height: 260 + TITLE_ROW },
  markdown: { width: 300 + PIN_ROOM, height: 216 + TITLE_ROW },
};
/** Default content widths for markdown cards with substantial text or GFM tables. */
export const MARKDOWN_LONG_CONTENT_W = 580;
export const MARKDOWN_TABLE_CONTENT_W = 640;
const GFM_TABLE_RE = /^\|.+\|\s*\n\|[\s:|-]+\|/m;

/** Default element width (including PIN_ROOM) for a markdown component based on its content. */
export function defaultMarkdownWidth(text: string): number {
  if (GFM_TABLE_RE.test(text)) return MARKDOWN_TABLE_CONTENT_W + PIN_ROOM;
  if (text.length >= 400 || text.split('\n').length >= 12) return MARKDOWN_LONG_CONTENT_W + PIN_ROOM;
  return DEFAULT_SIZE.markdown.width;
}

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
 * Uses active local drag/resize boxes first, then saved `componentLayout` boxes, then the default
 * flow layout (which uses measured auto-heights so tall markdown/diagram cards never overlap the next row).
 */
export function buildTaskScene(
  items: readonly LiveComponent[],
  options: BuildTaskSceneOptions = {},
): El[] {
  const { saved, measuredHeights, activeBoxes } = options;
  // The first page (if it is first) stands tall on the left; the rest flow in rows to its right.
  const leadIsPage = items[0]?.component.type === 'page';
  const flowX = leadIsPage ? ORIGIN_X + FIRST_PAGE_SIZE.width + COL_GAP : ORIGIN_X;
  const flowWidth = leadIsPage ? FLOW_WIDTH : FLOW_WIDTH + FIRST_PAGE_SIZE.width + COL_GAP;
  let cursorX = flowX;
  let cursorY = ORIGIN_Y;
  let rowHeight = 0;

  return items.map(({ component, version }, i) => {
    const baseDef =
      i === 0 && leadIsPage
        ? FIRST_PAGE_SIZE
        : component.type === 'markdown'
          ? { width: defaultMarkdownWidth(version.text), height: DEFAULT_SIZE.markdown.height }
          : DEFAULT_SIZE[component.type];
    const active = activeBoxes?.get(component.id);
    const savedBox = saved?.[component.id];
    const measured = measuredHeights?.[component.id];
    const autoHeight =
      (component.type === 'markdown' || component.type === 'diagram') &&
      typeof measured === 'number' &&
      Number.isFinite(measured) &&
      measured > 0
        ? clampElementHeight(measured)
        : baseDef.height;

    // Always advance the default flow slot so saving one component's box never pulls
    // later unsaved components on top of it.
    let flowAtX: number;
    let flowAtY: number;
    if (i === 0 && leadIsPage) {
      flowAtX = ORIGIN_X;
      flowAtY = ORIGIN_Y;
    } else {
      if (cursorX > flowX && cursorX + baseDef.width > flowX + flowWidth) {
        cursorX = flowX;
        cursorY += rowHeight + ROW_GAP;
        rowHeight = 0;
      }
      flowAtX = cursorX;
      flowAtY = cursorY;
      cursorX += baseDef.width + COL_GAP;
      rowHeight = Math.max(rowHeight, autoHeight);
    }

    let x: number;
    let y: number;
    let width: number;
    let height: number;

    if (active) {
      x = active.x;
      y = active.y;
      width = active.width;
      height = active.height;
    } else if (savedBox) {
      x = savedBox.x;
      y = savedBox.y;
      width = clampElementWidth(savedBox.w);
      height = savedBox.h !== undefined ? clampElementHeight(savedBox.h) : autoHeight;
    } else {
      x = flowAtX;
      y = flowAtY;
      width = baseDef.width;
      height = autoHeight;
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

/** True when two element lists have the same ids and geometry within 0.5 px. */
export function sameSceneGeometry(a: readonly El[], b: readonly El[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const left = a[i]!;
    const right = b[i]!;
    if (left.id !== right.id) return false;
    if (
      Math.abs(left.x - right.x) >= 0.5 ||
      Math.abs(left.y - right.y) >= 0.5 ||
      Math.abs(left.width - right.width) >= 0.5 ||
      Math.abs(left.height - right.height) >= 0.5
    ) {
      return false;
    }
  }
  return true;
}
