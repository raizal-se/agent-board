import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { HostCli, startApp, type Proc } from './peers';

/**
 * Epic map cards stay sharp when the map zooms (50%–400%, device pixel ratio 2).
 *
 * For each zoom it screenshots, on the Card form UI card (page cover) and the Checkout flow card
 * (diagram cover): the preview, the title, the short description and an arrow. It scores each
 * region's edge sharpness (gradient-weighted mean gradient, per device pixel) and compares it with
 * the same region drawn natively at that size (the stage re-laid out with CSS `zoom` instead of a
 * scale transform). A blurry raster (drawn small, then stretched) has wide, soft edges and a low
 * score; a ratio near 1 means the card is as sharp as it can be. The pixel guard covers the card's
 * own text, the diagram and the arrows, per CSS pixel (so a layer placed at a fraction of a device
 * pixel does not count as blur). The page preview (an iframe) is checked by its structure instead:
 * its render scale follows the zoom, it is drawn with CSS zoom (previewW/420)·k and scaled back by 1/k,
 * and its page still lays out 420 px wide. Headless Chromium draws even a stretched iframe sharply,
 * so pixels cannot tell the two apart there; `CRISP_DIAG=1` still records both (`-stretched.png`)
 * and the page text drawn directly at the right size (`ideal`).
 *
 * `CRISP_DIAG=1` only measures (no assertions) and also records the compositor layers and a
 * "forced repaint" score, to find the cause. Screenshots and `results.json` go to `CRISP_SHOTS_DIR`
 * (default apps/web/test-results/v2-map-crisp).
 *
 * Run from apps/web:
 *   ../../node_modules/.bin/playwright test -c e2e/playwright.config.ts v2-map-crisp.e2e.ts
 */

const DIAG = process.env.CRISP_DIAG === '1';
/** As `thumbRenderScale` in src/v2/epic/mapView.ts. */
const renderScaleFor = (z: number) => (z <= 1 ? 1 : Math.min(4, Math.ceil(z * 2 - 1e-6) / 2));
const SHOTS = process.env.CRISP_SHOTS_DIR || fileURLToPath(new URL('../test-results/v2-map-crisp', import.meta.url));
const ZOOMS = [0.5, 1, 2, 3, 4];
const T = v2.DEMO_IDS.tasks;

function seed(folder: string) {
  const base = Date.now() - 2 * 3600_000;
  const doc = v2.demoEpic({
    id: 'v2-e2e-crisp',
    people: false,
    time: (h, m, sec = 0) => base + ((h - 9) * 3600 + m * 60 + sec) * 1000,
  });
  // A diagram cover on Checkout flow, a page cover on Card form UI.
  v2.setCover(doc, T.flow, 'c-flow-diagram');
  const dir = join(folder, '.agent-board');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
}

async function mapZoom(page: Page): Promise<number> {
  return Number(await page.getByTestId('task-map-view').getAttribute('data-zoom'));
}

/** Ctrl + wheel over `anchor` until the map is at `target` (the point under the pointer stays put). */
async function zoomOn(page: Page, anchor: Locator, target: number) {
  await page.getByTestId('map-zoom-fit').click();
  await page.keyboard.down('Control');
  try {
    for (let i = 0; i < 60; i++) {
      const z = await mapZoom(page);
      if (Math.abs(z - target) < 0.002) break;
      const box = (await anchor.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      const px = Math.max(-50, Math.min(50, -Math.log(target / z) / 0.01));
      await page.mouse.wheel(0, px);
      await page.waitForTimeout(16);
    }
  } finally {
    await page.keyboard.up('Control');
  }
  await page.mouse.move(2, 2);
  expect(Math.abs((await mapZoom(page)) - target)).toBeLessThan(0.01);
}

/** Waits until the zoom has settled and two frames have been drawn. */
async function settle(page: Page) {
  await page.waitForTimeout(700);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

interface Score {
  /** Per device pixel. */
  sharp: number;
  /** Per CSS pixel (2 x 2 device pixels averaged): ignores a resample shift under one device pixel. */
  css: number;
  edges: number;
}

/** Scores PNGs in a plain page (device pixel ratio 1, so one image pixel = one canvas pixel). */
async function scorer(page: Page) {
  const ctx = await page.context().browser()!.newContext({ deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.setContent('<!doctype html><canvas></canvas>');
  return {
    async score(png: Buffer): Promise<Score> {
      return p.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.querySelector('canvas')!;
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const { data, width, height } = g.getImageData(0, 0, img.width, img.height);
        const L = new Float32Array(width * height);
        for (let i = 0; i < width * height; i++) L[i] = 0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!;
        const sharpness = (Y: Float32Array, w: number, h: number) => {
          let s1 = 0;
          let s2 = 0;
          let n = 0;
          for (let y = 0; y < h - 1; y++) {
            for (let x = 0; x < w - 1; x++) {
              const i = y * w + x;
              for (const d of [Math.abs(Y[i + 1]! - Y[i]!), Math.abs(Y[i + w]! - Y[i]!)]) {
                if (d < 6) continue;
                s1 += d;
                s2 += d * d;
                n++;
              }
            }
          }
          return { sharp: s1 > 0 ? s2 / s1 : 0, n };
        };
        const full = sharpness(L, width, height);
        const hw = Math.floor(width / 2);
        const hh = Math.floor(height / 2);
        const H = new Float32Array(hw * hh);
        for (let y = 0; y < hh; y++) {
          for (let x = 0; x < hw; x++) {
            const i = 2 * y * width + 2 * x;
            H[y * hw + x] = (L[i]! + L[i + 1]! + L[i + width]! + L[i + width + 1]!) / 4;
          }
        }
        return { sharp: full.sharp, css: sharpness(H, hw, hh).sharp, edges: full.n };
      }, png.toString('base64'));
    },
    close: () => ctx.close(),
  };
}

/**
 * The box of `inner` (inside `frame`'s page) in main-page pixels. Worked out from the iframe's own
 * box, because Playwright's box for elements in a zoomed and scaled iframe is not reliable.
 */
async function boxInFrame(frame: Locator, inner: Locator) {
  const f = await frame.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.left, y: b.top, k: b.width / 420 };
  });
  const r = await inner.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.left, y: b.top, width: b.width, height: b.height };
  });
  return { x: f.x + r.x * f.k, y: f.y + r.y * f.k, width: r.width * f.k, height: r.height * f.k };
}

type Box = { x: number; y: number; width: number; height: number };
function intersect(a: Box, b: Box): Box {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, width: Math.max(1, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(1, Math.min(a.y + a.height, b.y + b.height) - y) };
}

/** `box` cut to the map view (and to at most 700 x 500). */
async function viewClip(page: Page, box: { x: number; y: number; width: number; height: number }) {
  const v = (await page.getByTestId('task-map-view').boundingBox())!;
  const x = Math.max(box.x, v.x);
  const y = Math.max(box.y, v.y);
  const w = Math.min(box.x + box.width, v.x + v.width) - x;
  const h = Math.min(box.y + box.height, v.y + v.height) - y;
  return { x, y, width: Math.max(1, Math.min(w, 700)), height: Math.max(1, Math.min(h, 500)) };
}

/** The stage drawn natively at the current zoom: CSS zoom instead of a scale transform (the reference). */
async function nativeStage(page: Page, on: boolean) {
  await page.evaluate((enable) => {
    const stage = document.querySelector<HTMLElement>('.ep-map-stage')!;
    const view = document.querySelector<HTMLElement>('[data-testid="task-map-view"]')!;
    const zoom = Number(view.dataset.zoom);
    if (enable) {
      stage.dataset.crispSaved = stage.getAttribute('style') ?? '';
      const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(stage.style.transform);
      const x = m ? Number(m[1]) : 0;
      const y = m ? Number(m[2]) : 0;
      stage.style.transform = 'none';
      stage.style.zoom = String(zoom);
      // Left / top are zoomed too, so divide them back.
      stage.style.left = `${x / zoom}px`;
      stage.style.top = `${y / zoom}px`;
    } else {
      stage.setAttribute('style', stage.dataset.crispSaved ?? '');
    }
  }, on);
  await settle(page);
}

/**
 * The ideal for the page preview's text: the same HTML in a plain iframe whose content the browser
 * lays out at 420 px and draws directly at the size the map shows it (no stretched picture).
 */
async function idealPageText(page: Page, html: string, zoom: number, clip: { width: number; height: number }, pageScale: number) {
  const p = await page.context().newPage();
  try {
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.setContent('<!doctype html><body style="margin:0;background:#fff"><iframe sandbox="allow-scripts" style="border:0;width:420px;height:360px"></iframe></body>');
    await p.locator('iframe').evaluate((f, a) => {
      (f as HTMLIFrameElement).style.zoom = String(a.z);
      (f as HTMLIFrameElement).srcdoc = a.html;
    }, { z: pageScale * zoom, html });
    const label = p.frameLocator('iframe').locator('label').first();
    await expect(label).toBeVisible();
    await settle(p);
    const b = await boxInFrame(p.locator('iframe'), label);
    return await p.screenshot({ clip: { x: b.x, y: b.y, width: Math.min(clip.width, 1440 - b.x), height: Math.min(clip.height, 900 - b.y) } });
  } finally {
    await p.close();
  }
}

/** Paints the stage again without changing it (finds a raster scale that was kept from an earlier zoom). */
async function forceRepaint(page: Page) {
  await page.evaluate(() => {
    const stage = document.querySelector<HTMLElement>('.ep-map-stage')!;
    stage.style.opacity = '0.999';
    void stage.offsetHeight;
  });
  await settle(page);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.ep-map-stage')!.style.opacity = '';
  });
  await settle(page);
}

/** The compositor layers inside the map (for the diagnosis). */
async function layers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.getDocument');
  await cdp.send('LayerTree.enable');
  const tree = await new Promise<{ layers?: { layerId: string; backendNodeId?: number; width: number; height: number; drawsContent: boolean; transform?: number[] }[] }>((resolve) => {
    cdp.once('LayerTree.layerTreeDidChange', resolve);
    void page.evaluate(() => {
      document.body.style.outline = '1px solid transparent';
    });
  });
  const out: { name: string; size: string; reasons: string[]; transform?: number[] }[] = [];
  for (const l of tree.layers ?? []) {
    if (!l.drawsContent) continue;
    let name = '';
    if (l.backendNodeId) {
      try {
        const d = await cdp.send('DOM.describeNode', { backendNodeId: l.backendNodeId });
        const attrs = d.node.attributes ?? [];
        const cls = attrs[attrs.indexOf('class') + 1];
        name = `${d.node.nodeName.toLowerCase()}${cls && attrs.includes('class') ? `.${cls.split(' ').join('.')}` : ''}`;
      } catch {
        name = '?';
      }
    }
    let reasons: string[] = [];
    try {
      reasons = (await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId })).compositingReasonIds ?? [];
    } catch {
      /* not in this Chrome */
    }
    out.push({ name, size: `${l.width}x${l.height}`, reasons, transform: l.transform });
  }
  await cdp.detach();
  return out;
}

/** rAF intervals while the map zooms in 30 Ctrl + wheel steps (smoothness). */
async function zoomFrames(page: Page, anchor: Locator) {
  await page.getByTestId('map-zoom-fit').click();
  await settle(page);
  const box = (await anchor.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: boolean };
    w.__frames = [];
    w.__stop = false;
    let last = performance.now();
    const tick = (t: number) => {
      w.__frames.push(t - last);
      last = t;
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.keyboard.down('Control');
  for (let i = 0; i < 30; i++) {
    await page.mouse.wheel(0, i < 15 ? -40 : 40);
    await page.waitForTimeout(16);
  }
  await page.keyboard.up('Control');
  const frames = await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: boolean };
    w.__stop = true;
    return w.__frames.slice(1);
  });
  frames.sort((a, b) => a - b);
  return { frames: frames.length, p95: frames[Math.floor(frames.length * 0.95)] ?? 0, max: frames[frames.length - 1] ?? 0 };
}

test('v2 epic map: cards stay sharp from 50% to 400% (device pixel ratio 2)', async ({ browser }) => {
  test.setTimeout(240_000);
  mkdirSync(SHOTS, { recursive: true });
  const relay: LocalRelay = await startLocalNostrRelay();
  const app: Proc & { url: string } = await startApp();
  const host = new HostCli(relay.url, `${app.url}/`, 'product', 'Dewi');
  seed(host.folder);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const sc = await scorer(page);

  try {
    await host.start();
    await page.goto(host.url);
    await page.getByTestId('show-task-map').click({ timeout: 25_000 });
    await expect(page.getByTestId('task-map')).toBeVisible({ timeout: 20_000 });

    const uiCard = page.getByTestId(`task-card-${T.ui}`);
    const flowCard = page.getByTestId(`task-card-${T.flow}`);
    await expect(uiCard.getByTestId('page-thumb')).toBeVisible();
    await expect(flowCard.locator('.ep-thumb-diagram svg')).toBeVisible({ timeout: 15_000 });
    await expect(uiCard.getByTestId('task-description')).toBeVisible();
    // Give the page covers time to load and draw.
    await page.waitForTimeout(1500);

    const stage = page.locator('.ep-map-stage');
    const pageFrame = uiCard.frameLocator('[data-testid="page-thumb"] iframe');
    const pageLabel = pageFrame.locator('label').first();
    await expect(pageLabel).toBeVisible();
    const pageIframe = uiCard.locator('[data-testid="page-thumb"] iframe');
    const pageHtml = (await pageIframe.getAttribute('srcdoc'))!;
    // Each region is zoomed on itself (`anchor`), so it is still on screen at 400%.
    const regions: { key: string; anchor: Locator; el: Locator }[] = [
      { key: 'page-preview', anchor: uiCard.locator('.ep-pv'), el: uiCard.locator('.ep-pv') },
      { key: 'page-text', anchor: uiCard.locator('.ep-pv'), el: pageLabel },
      { key: 'title', anchor: uiCard.locator('.ep-nt'), el: uiCard.locator('.ep-nt') },
      { key: 'description', anchor: uiCard.getByTestId('task-description'), el: uiCard.getByTestId('task-description') },
      { key: 'diagram-preview', anchor: flowCard.locator('.ep-pv'), el: flowCard.locator('.ep-pv') },
      { key: 'arrow', anchor: flowCard, el: page.locator(`.ep-map-arrows path[data-from="${T.flow}"]`).first() },
    ];

    const results: Record<string, unknown>[] = [];
    for (const zoom of ZOOMS) {
      for (const r of regions) {
        await zoomOn(page, r.anchor, zoom);
        await settle(page);
        const stageStyle = await stage.evaluate((el) => ({ willChange: getComputedStyle(el).willChange, transform: (el as HTMLElement).style.transform, zoom: getComputedStyle(el).zoom }));
        // The arrow's box can be large: score a strip around its middle, inside the view.
        const clip = r.key === 'page-text' ? await viewClip(page, intersect(await boxInFrame(pageIframe, pageLabel), (await uiCard.locator('.ep-pv').boundingBox())!)) : await r.el.evaluate((el) => {
          const b = el.getBoundingClientRect();
          const v = document.querySelector('[data-testid="task-map-view"]')!.getBoundingClientRect();
          const x = Math.max(b.left, v.left);
          const y = Math.max(b.top, v.top);
          const w = Math.min(b.right, v.right) - x;
          const h = Math.min(b.bottom, v.bottom) - y;
          return { x, y, width: Math.max(1, Math.min(w, 700)), height: Math.max(1, Math.min(h, 500)) };
        });
        const name = `${r.key}-${Math.round(zoom * 100)}`;
        const shipped = await page.screenshot({ clip, path: join(SHOTS, `${name}.png`) });
        const shippedScore = await sc.score(shipped);

        // The page text has a true ideal: the same HTML drawn directly at this size.
        let idealScore: Score | null = null;
        let frameInfo: Record<string, unknown> | null = null;
        if (r.key === 'page-text') {
          const thumb = uiCard.getByTestId('page-thumb');
          const previewW = Number(await thumb.getAttribute('data-preview-width'));
          const pageScale = previewW / 420;
          const renderScale = Number(await thumb.getAttribute('data-render-scale'));
          expect(renderScale, `page preview draws at ${renderScaleFor(zoom)}x at ${zoom * 100}%`).toBe(renderScaleFor(zoom));
          // The preview's page still lays out 420 px wide (CSS zoom changes its drawing size, not its layout).
          expect(await pageFrame.locator('html').evaluate(() => window.innerWidth)).toBe(420);
          // The iframe is drawn at the render scale and scaled back: zoom (previewW/420)·k, scale(1/k),
          // and on screen it is the preview's width times the map zoom.
          const k = renderScaleFor(zoom);
          const f = await pageIframe.evaluate((el) => {
            const cs = getComputedStyle(el);
            return { zoom: Number(cs.zoom), transform: cs.transform, screenW: el.getBoundingClientRect().width };
          });
          frameInfo = { ...f, previewW, frameDpr: await pageFrame.locator('html').evaluate(() => window.devicePixelRatio) };
          expect(f.zoom).toBeCloseTo(pageScale * k, 3);
          if (k === 1) expect(f.transform).toBe('none');
          else expect(Number(/^matrix\(([-\d.e]+)/.exec(f.transform)?.[1])).toBeCloseTo(1 / k, 3);
          expect(Math.abs(f.screenW - previewW * zoom)).toBeLessThan(2);
          if (DIAG) idealScore = await sc.score(await idealPageText(page, pageHtml, zoom, clip, pageScale));
        }

        // Page previews: also the old way (the iframe drawn at 420 x 360 and stretched by the map's
        // scale), to check the fix makes a real difference where stretching would show.
        let stretchedScore: Score | null = null;
        if (DIAG && r.key.startsWith('page-')) {
          const sel = `[data-testid="task-card-${T.ui}"] [data-testid="page-thumb"] iframe`;
          const previewW = Number(await uiCard.getByTestId('page-thumb').getAttribute('data-preview-width'));
          await page.evaluate(({ q, scale }) => {
            const f = document.querySelector<HTMLIFrameElement>(q)!;
            f.dataset.crispSaved = f.getAttribute('style') ?? '';
            f.style.zoom = '';
            f.style.transform = `scale(${scale})`;
          }, { q: sel, scale: previewW / 420 });
          await settle(page);
          stretchedScore = await sc.score(await page.screenshot({ clip, path: join(SHOTS, `${name}-stretched.png`) }));
          await page.evaluate((q) => {
            const f = document.querySelector<HTMLIFrameElement>(q)!;
            f.setAttribute('style', f.dataset.crispSaved ?? '');
          }, sel);
          await settle(page);
        }

        let repaintScore: Score | null = null;
        if (DIAG) {
          await forceRepaint(page);
          repaintScore = await sc.score(await page.screenshot({ clip }));
        }

        await nativeStage(page, true);
        const native = await page.screenshot({ clip, path: join(SHOTS, `${name}-native.png`) });
        const nativeScore = await sc.score(native);
        await nativeStage(page, false);

        const row = {
          zoom,
          region: r.key,
          shipped: +shippedScore.sharp.toFixed(2),
          native: +nativeScore.sharp.toFixed(2),
          nativeCss: +nativeScore.css.toFixed(2),
          shippedCss: +shippedScore.css.toFixed(2),
          ratio: +(shippedScore.sharp / Math.max(1e-6, nativeScore.sharp)).toFixed(3),
          // The same, per CSS pixel: what the assertion uses (a stretched picture loses here too).
          ratioCss: +(shippedScore.css / Math.max(1e-6, nativeScore.css)).toFixed(3),
          ...(idealScore ? { ideal: +idealScore.sharp.toFixed(2), idealCss: +idealScore.css.toFixed(2) } : {}),
          ...(stretchedScore ? { stretched: +stretchedScore.sharp.toFixed(2), stretchedCss: +stretchedScore.css.toFixed(2) } : {}),
          ...(repaintScore ? { afterRepaint: +repaintScore.sharp.toFixed(2) } : {}),
          edges: shippedScore.edges,
          ...(frameInfo ? { frame: frameInfo } : {}),
          stage: stageStyle,
        };
        results.push(row);
        console.log(JSON.stringify(row));
      }
      if (DIAG && (zoom === 2 || zoom === 4)) {
        await zoomOn(page, uiCard.locator('.ep-pv'), zoom);
        await settle(page);
        const l = await layers(page);
        results.push({ zoom, layers: l });
        console.log(JSON.stringify({ zoom, layers: l }));
      }
    }

    const smooth = await zoomFrames(page, uiCard);
    results.push({ smooth });
    console.log(JSON.stringify({ smooth }));

    // Idle map: no will-change on the stage, so the browser draws it again at the new zoom.
    await page.getByTestId('map-zoom-fit').click();
    await settle(page);
    expect(await stage.evaluate((el) => getComputedStyle(el).willChange)).toBe('auto');

    writeFileSync(join(SHOTS, 'results.json'), JSON.stringify(results, null, 2));

    // Pixels: a loose guard for the card's own text and lines. The page preview is checked by its
    // structure above (render scale, zoom, size): in headless Chromium even a stretched iframe
    // scores like a sharp one, so its pixel scores are reported only.
    if (!DIAG) {
      for (const row of results) {
        if (typeof row.ratioCss !== 'number' || String(row.region).startsWith('page-')) continue;
        const at = `${row.region} at ${Math.round((row.zoom as number) * 100)}%`;
        expect.soft(row.ratioCss, `${at} is as sharp as drawn natively`).toBeGreaterThan(0.8);
      }
    }
  } finally {
    await sc.close();
    await ctx.close();
    await host.stop();
    await app.stop();
    await relay.close();
  }
});

test('v2 epic map: resizing a task card makes room, persists on reload, arrows meet its edge, and undo restores it', async ({ browser }) => {
  test.setTimeout(90_000);
  const relay: LocalRelay = await startLocalNostrRelay();
  const app: Proc & { url: string } = await startApp();
  const host = new HostCli(relay.url, `${app.url}/`, 'product', 'Product lead');
  seed(host.folder);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  try {
    await host.start();
    await page.goto(host.url);
    await page.getByTestId('show-task-map').click({ timeout: 25_000 });
    await expect(page.getByTestId('task-map')).toBeVisible({ timeout: 20_000 });

    const flowSlot = page.locator(`[data-map-task="${T.flow}"]`);
    const uiSlot = page.locator(`[data-map-task="${T.ui}"]`);
    const flowCard = page.getByTestId(`task-card-${T.flow}`);
    const handle = page.getByTestId(`task-resize-handle-${T.flow}`);
    await expect(flowCard).toBeVisible();
    await expect(flowCard).toHaveAttribute('data-card-width', '200');

    const uiLeftBefore = await uiSlot.evaluate((el) => parseFloat((el as HTMLElement).style.left));

    const dragHandleBy = async (dxScreen: number) => {
      await flowCard.hover();
      const box = (await handle.boundingBox())!;
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + dxScreen / 2, cy + 4, { steps: 4 });
      await page.mouse.move(cx + dxScreen, cy + 6, { steps: 4 });
      await page.mouse.up();
    };

    const expectNoCardIntersections = async () => {
      const boxes = await page.locator('[data-map-task]').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            id: (el as HTMLElement).dataset.mapTask ?? '',
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
          };
        }),
      );
      expect(boxes.length).toBeGreaterThanOrEqual(5);
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          const hit = a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
          expect(hit, `cards ${a.id} and ${b.id} must not intersect`).toBe(false);
        }
      }
    };

    const checkArrowMeetsEdge = async () => {
      const slotGeom = await flowSlot.evaluate((el) => ({
        left: parseFloat((el as HTMLElement).style.left),
        width: parseFloat((el as HTMLElement).style.width),
      }));
      const arrowStartX = await page
        .locator(`.ep-map-arrows path[data-from="${T.flow}"]`)
        .first()
        .evaluate((el) => {
          const d = el.getAttribute('d') ?? '';
          const m = /^M([-\d.]+)/.exec(d);
          return m ? Number(m[1]) : NaN;
        });
      expect(Math.abs(arrowStartX - (slotGeom.left + slotGeom.width))).toBeLessThanOrEqual(2);
    };

    // Widen flow all the way to 480 px so it pushes into its right-hand neighbours.
    await dragHandleBy(320);

    // Still on the epic map (dragging the handle did not open the task).
    await expect(page.getByTestId('task-map')).toBeVisible();
    const resizedWidth = Number(await flowCard.getAttribute('data-card-width'));
    expect(resizedWidth).toBe(480);
    await expect(page.getByTestId('map-resize-toast')).toBeVisible();

    // Right-hand neighbours moved aside: no two card boxes intersect, and arrows meet flow's edge.
    const uiLeftAfter = await uiSlot.evaluate((el) => parseFloat((el as HTMLElement).style.left));
    expect(uiLeftAfter).toBeGreaterThan(uiLeftBefore);
    await expectNoCardIntersections();
    await checkArrowMeetsEdge();

    // Wait briefly for sync to flush to disk, then reload and verify persistence.
    await page.waitForTimeout(500);
    await page.reload();
    await page.getByTestId('show-task-map').click({ timeout: 25_000 });
    await expect(flowCard).toBeVisible({ timeout: 20_000 });
    expect(Number(await flowCard.getAttribute('data-card-width'))).toBe(resizedWidth);
    await expectNoCardIntersections();
    await checkArrowMeetsEdge();

    // Reset back to default, widen again, and verify "Resized · Undo" restores width and places.
    await flowCard.hover();
    await handle.dblclick();
    await expect(flowCard).toHaveAttribute('data-card-width', '200');
    const uiLeftBeforeSecond = await uiSlot.evaluate((el) => parseFloat((el as HTMLElement).style.left));

    // Arrange first so ui is back at its normal column gap next to flow, then widen flow into ui.
    await page.getByTestId('map-arrange').click();
    const uiLeftArranged = await uiSlot.evaluate((el) => parseFloat((el as HTMLElement).style.left));
    expect(uiLeftArranged).toBeLessThanOrEqual(uiLeftBeforeSecond);

    await dragHandleBy(320);
    await expect(flowCard).toHaveAttribute('data-card-width', '480');
    await expectNoCardIntersections();
    const uiLeftPushed = await uiSlot.evaluate((el) => parseFloat((el as HTMLElement).style.left));
    expect(uiLeftPushed).toBeGreaterThan(uiLeftArranged);

    await page.getByTestId('map-resize-undo').click();
    await expect(flowCard).toHaveAttribute('data-card-width', '200');
    const uiLeftUndone = await uiSlot.evaluate((el) => parseFloat((el as HTMLElement).style.left));
    expect(uiLeftUndone).toBe(uiLeftArranged);
    await checkArrowMeetsEdge();
  } finally {
    await ctx.close();
    await host.stop();
    await app.stop();
    await relay.close();
  }
});
