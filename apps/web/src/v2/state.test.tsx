// @vitest-environment jsdom
import { v2 } from '@agent-board/model';
import { act, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { useEpic, useSchema } from './state';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Two copies of one epic that pass every update to each other, like two people online. */
function twoCopies(): [Y.Doc, Y.Doc] {
  const a = v2.demoEpic();
  const b = new Y.Doc();
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  a.on('update', (u: Uint8Array, origin: unknown) => origin !== 'remote' && Y.applyUpdate(b, u, 'remote'));
  b.on('update', (u: Uint8Array, origin: unknown) => origin !== 'remote' && Y.applyUpdate(a, u, 'remote'));
  return [a, b];
}

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(node: React.ReactNode): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(node));
  cleanup = () => {
    act(() => root.unmount());
    el.remove();
  };
  return el;
}

describe('useEpic', () => {
  it('re-renders on a remote addMessage', () => {
    const [mine, theirs] = twoCopies();
    let renders = 0;
    function Thread1() {
      const s = useEpic(mine);
      renders++;
      const msgs = s.messages.filter((m) => m.thread === v2.DEMO_IDS.thread1);
      return <p>{`${msgs.length}: ${msgs.at(-1)?.text}`}</p>;
    }
    const el = mount(<Thread1 />);
    expect(el.textContent).toBe('6: Updated: required for guests only.');
    const before = renders;

    act(() => {
      v2.addMessage(theirs, { thread: v2.DEMO_IDS.thread1, by: 'Nia', byAgent: false, to: 'thread', text: 'Looks good.' });
    });
    expect(el.textContent).toBe('7: Looks good.');
    expect(renders).toBe(before + 1);
  });

  it('shows an update that arrives after the first render, before the hook subscribes', () => {
    const [mine, theirs] = twoCopies();
    let sent = false;
    function Thread1() {
      const s = useEpic(mine);
      // Layout effects run before the passive effect in which the hook subscribes.
      useLayoutEffect(() => {
        if (sent) return;
        sent = true;
        v2.addMessage(theirs, { thread: v2.DEMO_IDS.thread1, by: 'Nia', byAgent: false, to: 'thread', text: 'Early.' });
      }, []);
      return <p>{s.messages.filter((m) => m.thread === v2.DEMO_IDS.thread1).length}</p>;
    }
    const el = mount(<Thread1 />);
    expect(sent).toBe(true);
    expect(el.textContent).toBe('7');
  });

  it('all users of one doc share one snapshot', () => {
    const doc = v2.demoEpic();
    const seen: v2.EpicState[] = [];
    function Probe() {
      seen.push(useEpic(doc));
      return null;
    }
    mount(
      <>
        <Probe />
        <Probe />
      </>,
    );
    expect(seen[0]).toBe(seen[1]);
  });

  it('keeps the same snapshot while nothing changes', () => {
    const doc = v2.demoEpic();
    const seen: v2.EpicState[] = [];
    function Probe({ n }: { n: number }) {
      seen.push(useEpic(doc));
      return <p>{n}</p>;
    }
    const el = document.createElement('div');
    const root = createRoot(el);
    act(() => root.render(<Probe n={1} />));
    act(() => root.render(<Probe n={2} />));
    act(() => root.unmount());
    expect(seen[0]).toBe(seen[1]);
  });
});

describe('useSchema', () => {
  it('is null for a v1 board and turns 2 when the epic arrives', () => {
    const doc = new Y.Doc();
    function Schema() {
      return <p>{String(useSchema(doc))}</p>;
    }
    const el = mount(<Schema />);
    expect(el.textContent).toBe('null');
    act(() => Y.applyUpdate(doc, Y.encodeStateAsUpdate(v2.demoEpic())));
    expect(el.textContent).toBe('2');
  });
});
