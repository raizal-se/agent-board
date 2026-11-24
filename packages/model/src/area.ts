import type * as Y from 'yjs';
import type { Device, Side } from './index';

/** The side of a file owner, from the devices map: the half of a slice column the file goes in. */
export function ownerSideOf(doc: Y.Doc, owner: string): Side {
  return doc.getMap<Device>('devices').get(owner)?.side ?? 'product';
}
