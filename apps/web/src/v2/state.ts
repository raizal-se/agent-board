import { v2 } from '@agent-board/model';
import { useSyncExternalStore } from 'react';
import type * as Y from 'yjs';

/**
 * One store per document, shared by every component that reads it. The store listens to the
 * document from the moment it is made (the first render), not from when a component subscribes,
 * so an update that lands between the first render and the effect is not missed: it moves
 * `version` and clears the cached snapshot, and React's check after subscribing sees it.
 */
interface EpicStore {
  version: number;
  /** `v2.readEpic(doc)` for this version; read on first use after each change. */
  state: v2.EpicState | null;
  callbacks: Set<() => void>;
  subscribe: (cb: () => void) => () => void;
  getEpic: () => v2.EpicState;
  getSchema: () => number | null;
}

const stores = new WeakMap<Y.Doc, EpicStore>();

function storeOf(doc: Y.Doc): EpicStore {
  const existing = stores.get(doc);
  if (existing) return existing;
  const store: EpicStore = {
    version: 0,
    state: null,
    callbacks: new Set(),
    subscribe(cb) {
      store.callbacks.add(cb);
      return () => store.callbacks.delete(cb);
    },
    getEpic() {
      store.state ??= v2.readEpic(doc);
      return store.state;
    },
    getSchema: () => v2.schemaOf(doc),
  };
  // The one listener of this store; it lives as long as the document does.
  doc.on('update', () => {
    store.version++;
    store.state = null;
    for (const cb of [...store.callbacks]) cb();
  });
  stores.set(doc, store);
  return store;
}

/**
 * The whole epic as plain, frozen values (`v2.readEpic`), read again after each change of the
 * document. Between changes it is the same object for every component, so it can go into memo deps.
 */
export function useEpic(doc: Y.Doc): v2.EpicState {
  const store = storeOf(doc);
  return useSyncExternalStore(store.subscribe, store.getEpic);
}

/** `meta.schema` of the document: 2 for a v2 epic, null for a v1 board. Re-renders only when it changes. */
export function useSchema(doc: Y.Doc): number | null {
  const store = storeOf(doc);
  return useSyncExternalStore(store.subscribe, store.getSchema);
}
