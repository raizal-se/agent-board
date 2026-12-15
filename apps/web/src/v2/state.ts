import { v2 } from '@agent-board/model';
import { useMemo, useSyncExternalStore } from 'react';
import type * as Y from 'yjs';

/** A number that changes on each doc update, local or remote, for useSyncExternalStore. */
function useDocVersion(doc: Y.Doc): number {
  const store = useMemo(() => {
    let version = 0;
    return {
      subscribe(cb: () => void) {
        const on = () => {
          version++;
          cb();
        };
        doc.on('update', on);
        return () => doc.off('update', on);
      },
      get: () => version,
    };
  }, [doc]);
  return useSyncExternalStore(store.subscribe, store.get);
}

/**
 * The whole epic as plain values (`v2.readEpic`), read again on each change of the document.
 * Between changes it is the same object, so it can go into memo deps.
 */
export function useEpic(doc: Y.Doc): v2.EpicState {
  const version = useDocVersion(doc);
  return useMemo(() => {
    void version;
    return v2.readEpic(doc);
  }, [doc, version]);
}

/** `meta.schema` of the document: 2 for a v2 epic, null for a v1 board. Re-renders only when it changes. */
export function useSchema(doc: Y.Doc): number | null {
  const store = useMemo(
    () => ({
      subscribe(cb: () => void) {
        doc.on('update', cb);
        return () => doc.off('update', cb);
      },
      get: () => v2.schemaOf(doc),
    }),
    [doc],
  );
  return useSyncExternalStore(store.subscribe, store.get);
}
