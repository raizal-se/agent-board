import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RunningCli } from './cli';

/**
 * Helpers for the board on the Excalidraw canvas. The canvas draws on a <canvas>, so the checks read
 * the scene through `window.__board.api` (set by BoardCanvas) and use the blocks' own DOM (embeds).
 */

export interface SceneEl {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  name: string | null;
  text: string | null;
  link: string | null;
  frameId: string | null;
  containerId: string | null;
  strokeStyle: string;
  locked: boolean;
  points: [number, number][] | null;
  start: string | null;
  end: string | null;
  ab: Record<string, unknown> | null;
}

/**
 * The scene, or [] until BoardCanvas has set `window.__board` (it does once Excalidraw hands over
 * its API, after the page is online), so a poll over it retries instead of throwing.
 */
export async function scene(page: Page): Promise<SceneEl[]> {
  return page.evaluate(() => {
    const board = (window as unknown as { __board?: { api: { getSceneElements(): Record<string, any>[] } } }).__board;
    if (!board) return [];
    return board.api.getSceneElements().map((e) => ({
      id: e.id,
      type: e.type,
      x: e.x,
      y: e.y,
      width: e.width,
      height: e.height,
      angle: e.angle,
      name: e.name ?? null,
      text: e.originalText ?? e.text ?? null,
      link: e.link ?? null,
      frameId: e.frameId ?? null,
      containerId: e.containerId ?? null,
      strokeStyle: e.strokeStyle,
      locked: !!e.locked,
      points: e.points ?? null,
      start: e.startBinding?.elementId ?? null,
      end: e.endBinding?.elementId ?? null,
      ab: e.customData ?? null,
    }));
  });
}

export const ofKind = (els: SceneEl[], kind: string) => els.filter((e) => e.ab?.ab === kind);
/** The frame with this name. */
export const frameEl = (els: SceneEl[], name: string) => els.find((e) => e.type === 'frame' && e.name === name);
/** The column of a slice (or `~unsorted`) in a frame, by the frame's name. */
export const columnEl = (els: SceneEl[], frame: string, column: string) => {
  const f = frameEl(els, frame);
  return els.find((e) => e.ab?.ab === 'column' && e.ab.column === column && !!f && e.frameId === f.id);
};
/** Whether an element's centre is inside a box. */
export const centreIn = (el: SceneEl | undefined, r: SceneEl | undefined) =>
  !!el && !!r && el.x + el.width / 2 >= r.x && el.x + el.width / 2 <= r.x + r.width && el.y + el.height / 2 >= r.y && el.y + el.height / 2 <= r.y + r.height;
/** The column and the half a file's card is in, from the scene: `{column, side}`, or null. */
export function placeOfPath(els: SceneEl[], path: string): { column: string; side: string } | null {
  const el = byPath(els, path);
  if (!el) return null;
  const column = el.ab?.column as string;
  const col = els.find((e) => e.ab?.ab === 'column' && e.ab.column === column && e.frameId === el.frameId);
  // The card is drawn inside the column it says it is in.
  if (!centreIn(el, col)) return null;
  return { column, side: el.ab?.side as string };
}
export const UNSORTED = '~unsorted';
/** The first feature board: the leftmost frame (then the topmost). */
export function firstFrame(els: SceneEl[]): SceneEl | undefined {
  return els.filter((e) => e.type === 'frame').sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id))[0];
}

/** The scene's view: scroll and zoom. */
export async function view(page: Page): Promise<{ scrollX: number; scrollY: number; zoom: number }> {
  return page.evaluate(() => {
    const s = (window as unknown as { __board: { api: { getAppState(): Record<string, any> } } }).__board.api.getAppState();
    return { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom.value };
  });
}

export const byPath = (els: SceneEl[], path: string) => els.find((e) => e.ab?.ab === 'file' && e.ab.path === path);
/** The text bound to a container (a note's text, a link's label). */
export const boundText = (els: SceneEl[], containerId: string) => els.find((e) => e.type === 'text' && e.containerId === containerId)?.text ?? null;

/** Where a file block is on the board (scene coordinates), rounded. */
export async function placeOf(page: Page, path: string): Promise<{ x: number; y: number } | null> {
  const el = byPath(await scene(page), path);
  return el ? { x: Math.round(el.x), y: Math.round(el.y) } : null;
}

export interface ScreenBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** An element's box on screen. Excalidraw maps a scene point as (point + scroll) * zoom, from the canvas' corner. */
export async function screenBox(page: Page, id: string): Promise<ScreenBox> {
  return page.evaluate((id) => {
    const api = (window as unknown as { __board: { api: { getSceneElements(): Record<string, any>[]; getAppState(): Record<string, any> } } }).__board.api;
    const s = api.getAppState();
    const e = api.getSceneElements().find((x) => x.id === id);
    if (!e) throw new Error(`no element ${id}`);
    const z = s.zoom.value as number;
    return { x: (e.x + s.scrollX) * z + s.offsetLeft, y: (e.y + s.scrollY) * z + s.offsetTop, width: e.width * z, height: e.height * z };
  }, id);
}

/** A point on screen for a scene point. */
export async function toScreen(page: Page, p: { x: number; y: number }): Promise<{ x: number; y: number }> {
  return page.evaluate((p) => {
    const s = (window as unknown as { __board: { api: { getAppState(): Record<string, any> } } }).__board.api.getAppState();
    const z = s.zoom.value as number;
    return { x: (p.x + s.scrollX) * z + s.offsetLeft, y: (p.y + s.scrollY) * z + s.offsetTop };
  }, p);
}

/** A point in an element to press on: its lower middle, clear of a block's title bar buttons. */
export async function pressPoint(page: Page, id: string): Promise<{ x: number; y: number }> {
  const b = await screenBox(page, id);
  return { x: b.x + b.width / 2, y: b.y + b.height * 0.65 };
}

/** Click an element on the canvas; with `add`, add it to the selection (Shift+click, as in Excalidraw). */
export async function clickEl(page: Page, id: string, add = false): Promise<void> {
  const p = await pressPoint(page, id);
  if (add) await page.keyboard.down('Shift');
  await page.mouse.click(p.x, p.y);
  if (add) await page.keyboard.up('Shift');
}

/** The board id of a file block, by path, once its block is on the canvas. */
export async function idOf(page: Page, path: string): Promise<string> {
  let id: string | undefined;
  await expect
    .poll(async () => (id = byPath(await scene(page), path)?.id), { message: `a block for ${path} on the canvas` })
    .toBeTruthy();
  return id!;
}

/** Wait until BoardCanvas has the Excalidraw API and has set `window.__board` (the helpers read it). */
export async function canvasUp(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => !!(window as unknown as { __board?: unknown }).__board), { message: 'the canvas is up (window.__board set)' })
    .toBe(true);
}

/** Select file blocks in this order, by clicking them on the canvas. */
export async function selectPaths(page: Page, ...paths: string[]): Promise<void> {
  for (const [i, p] of paths.entries()) await clickEl(page, await idOf(page, p), i > 0);
  await expect(page.getByTestId('selection-bar')).toContainText(paths.length === 1 ? paths[0]! : `${paths.length} selected`);
}

export const block = (page: Page, path: string) => page.locator(`[data-testid="block"][data-path="${path}"]`);
/** The head of a slice column (or of Unsorted, with `~unsorted`). */
export const sliceHead = (page: Page, slice: string) => page.locator(`[data-testid="slice-head"][data-slice="${slice}"]`);
/** The questions part of a slice column. */
export const questionsOf = (page: Page, slice: string) => page.locator(`[data-testid="questions"][data-slice="${slice}"]`);
/** A question, by its text. */
export const question = (page: Page, ask: string) => page.getByTestId('question').filter({ has: page.getByTestId('question-ask').getByText(ask, { exact: true }) });

/**
 * Open the board and wait until the doc is on the canvas: `first` has its element in the scene,
 * the board has taken its first view, and every file the CLI exported has its block in the scene.
 * Then, unless `fit` is false, show the whole board (Excalidraw mounts a card only once it has been
 * in view) and wait for `first`'s block to show. With `fit: false` the page keeps its first view.
 */
export async function openBoard(page: Page, cli: RunningCli, first: string, { fit = true }: { fit?: boolean } = {}): Promise<void> {
  await page.goto(cli.url);
  await expect(page.getByTestId('status')).toHaveAttribute('data-status', 'online');
  await canvasUp(page);
  await idOf(page, first);
  await expect
    .poll(() => page.evaluate(() => !!(window as unknown as { __board: { opened?: boolean } }).__board.opened), { message: 'the board took its first view' })
    .toBe(true);
  if (fit) {
    await fitAll(page);
    await expect(block(page, first)).toBeVisible();
  }
  await expect
    .poll(async () => {
      // brief.md and slices.md are proposals, not cards.
      const files = (exported(cli)?.items ?? []).filter((i) => i.kind === 'file' && !i.gone && !PROPOSAL.test(i.path ?? '')).map((i) => i.path!);
      const els = await scene(page);
      return files.filter((p) => !byPath(els, p));
    }, { message: 'every exported file has its block on the canvas' })
    .toEqual([]);
}

/** A proposal file: the page shows it in the brief or as a proposal part, not as a card. */
const PROPOSAL = /(?:^|\/)(?:brief|slices)\.md$/i;

export interface Exported {
  agreement_mode: string;
  items: {
    id: string;
    kind: string;
    path: string | null;
    gone?: boolean;
    frame: string | null;
    content: string;
    author?: string;
    slice: string | null;
    side: string | null;
  }[];
  comments: { target: string; resolved: boolean; comments: { author: string; text: string; verdict: string | null; entry: string }[] }[];
  edges: { source: string; label: string }[];
  brief: Record<string, { problem: string; goal: string; limits: string; ready: { by: string } | null; source_item: string | null }>;
  slices: {
    id: string;
    frame: string;
    title: string;
    goal: string;
    order: number;
    status: string;
    product: { id: string; path: string }[];
    engineering: { id: string; path: string }[];
    open_questions: number;
    accepts: { name: string; side: string }[];
    agreement: { current: boolean; accepts: { name: string; side: string }[] } | null;
  }[];
  unsorted: Record<string, { product: { path: string }[]; engineering: { path: string }[]; questions: string[] }>;
  questions: { id: string; slice: string | null; to: string; ask: string; state: string; answer: { text: string; by: string; suggested_by: unknown } | null }[];
  milestone: { slice: string; title: string }[];
}

/** The JSON export the CLI writes for agents. */
export function exported(cli: RunningCli): Exported | undefined {
  try {
    return JSON.parse(readFileSync(join(cli.folder, '.agent-board', 'board.json'), 'utf8')) as Exported;
  } catch {
    return undefined;
  }
}

/**
 * Every test: no page errors, and no request to anything but the board's own origin (fonts,
 * libraries and embeds all come from the CLI).
 */
export function guardPage(getCli: () => RunningCli | undefined): void {
  let errors: string[] = [];
  let outside: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors = [];
    outside = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      const url = r.url();
      if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) return;
      const cli = getCli();
      if (cli && new URL(url).origin !== new URL(cli.url).origin) outside.push(url);
    });
  });
  test.afterEach(async () => {
    await getCli()?.stop();
    expect(errors, 'no errors in the page').toEqual([]);
    expect(outside, 'no requests to anything but the board').toEqual([]);
  });
}

/**
 * Fit the whole board in view. Excalidraw renders an embed only once it has been in view, so a
 * block that arrives below the first view needs this before its DOM can be checked.
 */
export async function fitAll(page: Page): Promise<void> {
  await page.evaluate(() => {
    const api = (window as unknown as { __board: { api: { scrollToContent(t?: unknown, o?: Record<string, unknown>): void } } }).__board.api;
    api.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.9 });
  });
}

/**
 * Show the elements with these ids, as large as fits. Excalidraw renders an embed only once it is
 * in view, so a part must be shown before its buttons can be clicked.
 */
export async function showIds(page: Page, ids: string[], factor = 0.9): Promise<void> {
  await expect.poll(async () => (await scene(page)).filter((e) => ids.includes(e.id)).length, { message: `elements ${ids.join(', ')} on the canvas` }).toBe(ids.length);
  await page.evaluate(
    ({ ids, factor }) => {
      const api = (window as unknown as { __board: { api: { getSceneElements(): { id: string }[]; scrollToContent(t?: unknown, o?: Record<string, unknown>): void } } }).__board.api;
      const els = api.getSceneElements().filter((e) => ids.includes(e.id));
      api.scrollToContent(els, { fitToViewport: true, viewportZoomFactor: factor });
    },
    { ids, factor },
  );
}

/** Show the column of a slice (or Unsorted) of a frame, by the frame's name, and the session bar and brief over it. */
export async function showColumn(page: Page, frame: string, column: string, withTop = false): Promise<void> {
  let ids: string[] = [];
  await expect
    .poll(async () => {
      const els = await scene(page);
      const f = frameEl(els, frame);
      const col = columnEl(els, frame, column);
      ids = f && col ? [col.id, ...(withTop ? [`${f.id}~bar`, `${f.id}~brief`] : [])] : [];
      return ids.length > 0;
    }, { timeout: 30_000, message: `the ${column} column of ${frame}` })
    .toBe(true);
  await showIds(page, ids);
}

/** Show the session bar and the brief of a frame. */
export async function showTop(page: Page, frame: string): Promise<void> {
  // A page that joined a moment ago may not have the frame yet: wait for it.
  let id = '';
  await expect
    .poll(async () => (id = frameEl(await scene(page), frame)?.id ?? ''), { timeout: 30_000, message: `the frame ${frame}` })
    .not.toBe('');
  await showIds(page, [`${id}~bar`, `${id}~brief`]);
}

/** The screenshots for the report: apps/web/test-results/screens/. */
export const SHOTS = fileURLToPath(new URL('../test-results/screens/', import.meta.url));

/** Save a screenshot of the page in SHOTS. */
export async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, name) });
}
