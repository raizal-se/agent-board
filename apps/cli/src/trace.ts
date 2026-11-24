import type * as Y from 'yjs';

/**
 * AGENT_BOARD_TRACE=1: a timing trace in the log, to find where the time of a file save goes.
 * Each line ends with `t=<ms since epoch>`. It logs the raw file events, the doc updates per
 * second (from the files and from the page), and each stall of the event loop of 100 ms or more.
 */
export const TRACE = process.env.AGENT_BOARD_TRACE === '1';

export const at = () => `t=${Date.now()}`;

export function startTrace(doc: Y.Doc, log: (line: string) => void): () => void {
  if (!TRACE) return () => {};
  let n = 0;
  let bytes = 0;
  const onUpdate = (u: Uint8Array) => {
    n++;
    bytes += u.byteLength;
  };
  doc.on('update', onUpdate);
  const perSecond = setInterval(() => {
    if (n > 0) log(`trace updates ${n} (${bytes} bytes) in 1 s ${at()}`);
    n = 0;
    bytes = 0;
  }, 1000);
  const STEP = 20;
  let last = performance.now();
  const lag = setInterval(() => {
    const now = performance.now();
    const late = now - last - STEP;
    if (late >= 100) log(`trace stall ${Math.round(late)} ms ${at()}`);
    last = now;
  }, STEP);
  perSecond.unref?.();
  lag.unref?.();
  return () => {
    clearInterval(perSecond);
    clearInterval(lag);
    doc.off('update', onUpdate);
  };
}
