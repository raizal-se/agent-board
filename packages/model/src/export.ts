import type * as Y from 'yjs';
import type { AgreeMode } from './agreement';
import { ownerSideOf } from './area';
import { edgesMap, isFileEdge } from './edges';
import { boardIdOf, boardMap } from './index';
import { framesMap, isFileItem, itemsMap } from './items';
import { activeMembers, boardModeOf, peopleOf } from './people';
import { entryText, isComment, isSticky, isThread, type CommentItem } from './native';

export const EXPORT_FORMAT = 'agent-board/1';

const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString());

export function exportBoard(doc: Y.Doc, opts: { mode?: AgreeMode; online?: readonly string[] } = {}) {
  const mode = opts.mode ?? boardModeOf(doc);
  const online = new Set(opts.online ?? []);
  const meta = boardMap<string>(doc, 'meta');
  const all = [...itemsMap(doc).values()].filter(Boolean);

  const files = all
    .filter(isFileItem)
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((f) => ({
      id: f.id,
      kind: 'file' as const,
      type: f.type,
      path: f.path,
      frame: f.frame,
      side: ownerSideOf(doc, f.owner),
      author: `${f.owner}'s agent`,
      author_kind: 'agent' as const,
      owner: f.owner,
      owner_device: f.device ?? null,
      gone: f.gone,
      updated_at: iso(f.updatedAt),
      content: f.text,
    }));

  const stickies = all
    .filter(isSticky)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .map((s) => ({
      id: s.id,
      kind: 'sticky' as const,
      path: null,
      frame: s.frame,
      side: null,
      author: s.author,
      author_kind: 'human' as const,
      owner: null,
      created_at: iso(s.createdAt),
      updated_at: iso(s.updatedAt),
      content: s.text,
    }));

  const threads = new Map<string, CommentItem[]>();
  for (const c of all.filter(isComment)) threads.set(c.target, [...(threads.get(c.target) ?? []), c]);
  const comments = [...threads.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([target, list]) => {
      const t = all.find((i) => isThread(i) && i.target === target);
      const resolved = isThread(t) && t.resolved;
      return {
        target,
        resolved,
        resolved_by: resolved && isThread(t) ? (t.by ?? null) : null,
        comments: list
          .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
          .map((c) => ({ id: c.id, author: c.author, verdict: c.verdict ?? null, text: c.text, entry: entryText(c), at: iso(c.at) })),
      };
    });

  const edges = [...edgesMap(doc).values()]
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((e) =>
      isFileEdge(e)
        ? { id: e.id, source: 'file' as const, from: e.from, to: e.to, to_path: e.toPath, label: e.label, author: null }
        : { id: e.id, source: 'human' as const, from: e.from, to: e.to, to_path: null, label: e.label, author: e.author },
    );

  return {
    format: EXPORT_FORMAT,
    read_only: 'Agents read this file. Never edit it: the board rewrites it after each change.',
    agreement_mode: mode,
    board: { id: boardIdOf(doc) ?? null, name: meta.get('name') ?? null },
    people: peopleOf(doc).map((p) => ({
      name: p.name,
      side: p.side,
      online: online.has(p.name),
      devices: activeMembers(doc)
        .filter((m) => m.name === p.name)
        .map((m) => ({ device: m.pk, kind: m.kind })),
    })),
    frames: [...framesMap(doc).values()].filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)).map((f) => ({ id: f.id, name: f.name })),
    items: [...files, ...stickies],
    edges,
    comments,
  };
}

export type BoardExport = ReturnType<typeof exportBoard>;
