import { v2 } from '@agent-board/model';
import { arrowEl, base, boxOf, embedLink, type El } from '../../canvas/elements';
import { TASK_CARD_H, TASK_CARD_W } from './TaskCard';

const ROW_GAP = 300;

/**
 * Builds the Excalidraw scene elements for the epic task map:
 * - Each task is an embeddable card positioned by `v2.autoLayout(state)` (which keeps any
 *   user-saved coordinates in `state.layout`).
 * - Each link is an arrow bound to both task cards: solid for confirmed, dashed grey for proposed.
 * - No longest-path / critical-path styling (brief section 14 decision 10).
 */
export function buildTaskMapScene(state: v2.EpicState): El[] {
  const places = v2.autoLayout(state, { rowGap: ROW_GAP });
  const cardById = new Map<string, El>();
  const elements: El[] = [];

  for (const task of state.tasks) {
    const pos = places[task.id] ?? { x: 40, y: 40 };

    const card = base(task.id, 'embeddable', undefined, {
      x: pos.x,
      y: pos.y,
      width: TASK_CARD_W,
      height: TASK_CARD_H,
      link: embedLink(task.id),
      strokeColor: 'transparent',
      backgroundColor: 'transparent',
      strokeWidth: 0,
      customData: { ab: 'v2-task', taskId: task.id },
    });
    cardById.set(task.id, card);
    elements.push(card);
  }

  for (const link of state.links) {
    const fromEl = cardById.get(link.from);
    const toEl = cardById.get(link.to);
    if (!fromEl || !toEl) continue;

    const isProposed = link.state === 'proposed';
    const arrow = arrowEl(link.id, 'link', {
      from: link.from,
      to: link.to,
      a: boxOf(fromEl),
      b: boxOf(toEl),
      dashed: isProposed,
      locked: true,
      customData: { ab: 'v2-link', linkId: link.id, state: link.state },
    });
    if (isProposed) {
      arrow.strokeStyle = 'dashed';
    }
    elements.push(arrow);
  }

  return elements;
}
