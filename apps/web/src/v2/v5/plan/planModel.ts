import { v2 } from '@agent-board/model';

export const CARD_WIDTH = 290;

export type PlanStatusTone = 'green' | 'blue' | 'amber' | 'red';

export const STATUS_TONE: Record<
  v2.PartStatus | v2.PlanStatusV5 | v2.SectionStatus | v2.ItemStatus,
  PlanStatusTone
> = {
  Agreed: 'green',
  Confirmed: 'green',
  Answered: 'green',
  Draft: 'blue',
  Changed: 'amber',
  Assumed: 'amber',
  Blocks: 'red',
};

export const DIM_POS: Record<v2.PartId, readonly [number, number]> = {
  intention: [380, 40],
  outcome: [380, 420],
  scope: [380, 800],
  commitment: [760, 800],
  context: [1140, 40],
  approach: [1140, 420],
  uncertainty: [1140, 800],
};

export type BriefItem = ReturnType<typeof v2.briefItems>[number];
export type PartStatusInfo = ReturnType<typeof v2.partStatus>;

export interface ParsedScope {
  inList: string[];
  outList: string[];
  extra: string;
}

/**
 * Parse §6 Scope and exclusions text into In and Out lists.
 * Handles prose ("In scope: a; b. Out of scope: c; d.") and markdown bullets/headings.
 */
export function parseScope(text: string): ParsedScope {
  const raw = String(text || '').trim();
  if (!raw) return { inList: [], outList: [], extra: '' };

  const labelRe = /(?:^|\n|\s)(?:\*\*|#{1,4}\s*)?(In scope|Out of scope|Scope in|Scope out|In|Out)(?:\*\*)?\s*:/gi;
  const matches: { kind: 'in' | 'out'; start: number; bodyStart: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = labelRe.exec(raw))) {
    const label = (m[1] ?? '').toLowerCase();
    const kind: 'in' | 'out' = label.includes('out') ? 'out' : 'in';
    matches.push({ kind, start: m.index, bodyStart: m.index + m[0].length });
  }

  if (!matches.length) {
    return { inList: [], outList: [], extra: raw };
  }

  const splitList = (s: string): string[] => {
    const lines = s
      .split(/\n+/)
      .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
      .filter(Boolean);
    const out: string[] = [];
    for (const line of lines) {
      const parts = line
        .split(/(?:[.;]\s+)|(?:,\s+(?=[A-Z]))/)
        .map((x) =>
          x
            .replace(/^\s*and\s+/i, '')
            .replace(/[.;,\s]+$/, '')
            .trim(),
        )
        .filter(Boolean);
      out.push(...parts);
    }
    return out;
  };

  const inList: string[] = [];
  const outList: string[] = [];
  const extra = raw.slice(0, matches[0]?.start ?? 0).trim();
  matches.forEach((cur, idx) => {
    const end = matches[idx + 1]?.start ?? raw.length;
    const items = splitList(raw.slice(cur.bodyStart, end));
    if (cur.kind === 'in') inList.push(...items);
    else outList.push(...items);
  });

  return { inList, outList, extra };
}

export function sectionDef(id: v2.SectionId): v2.SectionDef | undefined {
  return v2.BRIEF_SECTIONS.find((s) => s.id === id);
}

export function partDef(id: v2.PartId): v2.PartDef | undefined {
  return v2.PLAN_PARTS.find((p) => p.id === id);
}

export function dimensionsForSection(sectionId: v2.SectionId | null): v2.PartId[] {
  if (!sectionId) return [];
  return v2.PLAN_PARTS.filter((p) => p.cites.includes(sectionId)).map((p) => p.id);
}

export function blockersForPart(items: readonly BriefItem[], partId: v2.PartId): BriefItem[] {
  if (partId === 'uncertainty') {
    return items.filter((it) => it.status === 'Blocks');
  }
  const part = partDef(partId);
  if (!part) return [];
  return items.filter(
    (it) => it.status === 'Blocks' && it.section !== null && part.cites.includes(it.section),
  );
}

export function roleLabel(role: v2.Role | string): string {
  if (role === 'product') return 'Product';
  if (role === 'engineering') return 'Engineering';
  if (role === 'qa') return 'QA';
  return role;
}

export function itemCode(item: BriefItem): string {
  return `Q${item.thread.number}`;
}

export function itemMessages(state: v2.WithV5, item: BriefItem): v2.Message[] {
  return state.messages.filter((m) => m.thread === item.thread.id);
}

export function itemTitle(state: v2.WithV5, item: BriefItem): string {
  const first = state.messages.find((m) => m.thread === item.thread.id && !m.system);
  const raw = first?.text?.trim() || item.thread.decision?.text?.trim() || item.assumption?.text?.trim() || '';
  if (!raw) return `Question ${itemCode(item)}`;
  const firstLine = (raw.split('\n')[0] ?? '').trim();
  return firstLine.length > 110 ? `${firstLine.slice(0, 107)}…` : firstLine;
}

export function itemDetail(state: v2.WithV5, item: BriefItem): string {
  const first = state.messages.find((m) => m.thread === item.thread.id && !m.system);
  if (!first) return '';
  const lines = first.text.split('\n').slice(1).join('\n').trim();
  return lines;
}

export function itemAddresseeLabel(item: BriefItem): string {
  const to = item.thread.to;
  if (to) {
    if ('person' in to) return to.person;
    return roleLabel(to.side);
  }
  if (item.section) {
    const def = sectionDef(item.section);
    if (def?.owner) return roleLabel(def.owner);
  }
  return 'Product';
}

export function itemRejectedOptions(state: v2.WithV5, item: BriefItem): string[] {
  const dec = item.thread.decision as (v2.Decision & { rejected?: string[] }) | null;
  if (Array.isArray(dec?.rejected) && dec.rejected.length > 0) {
    return dec.rejected;
  }
  // Fallback: check messages for a "Rejected:" line if Lane A records them in thread messages.
  const msgs = itemMessages(state, item);
  const out: string[] = [];
  for (const m of msgs) {
    const match = m.text.match(/Rejected(?:\s+options)?:\s*(.+)/i);
    if (match?.[1]) {
      out.push(
        ...match[1]
          .split(/[;,]/)
          .map((x) => x.trim())
          .filter(Boolean),
      );
    }
  }
  return out;
}

/**
 * Per contract §3 & rubric OA4: Product and Engineering can answer/assume items,
 * plus anyone explicitly addressed (by person or role) or owning the item's section.
 */
export function canResolveItem(
  item: BriefItem,
  actor: string | null,
  role: v2.Role | null,
): boolean {
  if (!actor || !role) return false;
  if (role === 'product' || role === 'engineering') return true;
  const to = item.thread.to;
  if (to) {
    if ('person' in to && to.person === actor) return true;
    if ('side' in to && (to.side as string) === role) return true;
  }
  if (item.section) {
    const def = sectionDef(item.section);
    if (def?.owner === role) return true;
  }
  return false;
}

export function sigSummary(ps: PartStatusInfo): string {
  const pr = ps.product;
  const en = ps.engineering;
  if (pr && en) {
    const ver = ps.agreedVersion ?? Math.max(pr.briefVersion, en.briefVersion);
    return `Agreed by ${pr.person} (Product) + ${en.person} (Engineering) · Brief v${ver}`;
  }
  if (pr) return `Product signed (${pr.person}) · waiting on Engineering`;
  if (en) return `Engineering signed (${en.person}) · waiting on Product`;
  if (ps.status === 'Changed') {
    return ps.agreedVersion
      ? `Changed since Brief v${ps.agreedVersion} · needs Product + Engineering`
      : 'Changed · needs Product + Engineering';
  }
  return 'Needs Product + Engineering';
}

export interface EpicMapNode {
  id: 'plan';
  nodeType: 'epic';
  x: number;
  y: number;
  parent: null;
  kind: string;
  title: string;
  text: string;
  status: v2.PlanStatusV5;
  cites: readonly v2.SectionId[];
}

export interface DimensionMapNode {
  id: v2.PartId;
  nodeType: 'dimension';
  part: v2.PartDef;
  partStatus: PartStatusInfo;
  x: number;
  y: number;
  parent: 'plan';
  kind: string;
  title: string;
  text: string;
  fullText: string;
  status: v2.PartStatus;
  cites: readonly v2.SectionId[];
}

export interface ItemMapNode {
  id: string;
  nodeType: 'item';
  item: BriefItem;
  code: string;
  allDims: v2.PartId[];
  x: number;
  y: number;
  parent: string;
  kind: string;
  title: string;
  text: string;
  fullText: string;
  status: v2.ItemStatus;
  cites: readonly v2.SectionId[];
}

export type PlanMapNode = EpicMapNode | DimensionMapNode | ItemMapNode;

export interface PlanGraph {
  nodes: Record<string, PlanMapNode>;
  keys: string[];
  world: { width: number; height: number };
  items: BriefItem[];
  overallStatus: v2.PlanStatusV5;
  briefVersion: number;
}

export function buildPlanGraph(state: v2.WithV5): PlanGraph {
  const v5 = v2.v5State(state);
  const items = v2.briefItems(state);
  const overallStatus = v2.planStatusV5(state);
  const briefVersion = v5.brief.version;
  const nodes: Record<string, PlanMapNode> = {};

  const s1Text = v5.brief.sections.s1?.text?.trim() || '';
  const epicSubtitle =
    s1Text.length > 120 ? `${s1Text.slice(0, 117)}…` : s1Text || state.epic?.goal || '';

  const epicNode: EpicMapNode = {
    id: 'plan',
    nodeType: 'epic',
    x: 760,
    y: 420,
    parent: null,
    kind: 'Epic · Plan Contract',
    title: state.epic?.title || 'Plan Contract',
    text: epicSubtitle,
    status: overallStatus,
    cites: ['s1'],
  };
  nodes.plan = epicNode;

  for (const part of v2.PLAN_PARTS) {
    const ps = v2.partStatus(state, part.id);
    const citedTexts = part.cites
      .filter((sid) => sectionDef(sid)?.owner !== null)
      .map((sid) => v5.brief.sections[sid]?.text?.trim() || '')
      .filter(Boolean);
    const fullText = citedTexts.join(' ');
    const [dx, dy] = DIM_POS[part.id];
    nodes[part.id] = {
      id: part.id,
      nodeType: 'dimension',
      part,
      partStatus: ps,
      x: dx,
      y: dy,
      parent: 'plan',
      kind: 'Contract dimension',
      title: part.title,
      text: fullText.length > 175 ? `${fullText.slice(0, 172)}…` : fullText,
      fullText,
      status: ps.status,
      cites: part.cites,
    };
  }

  const childCounts: Record<string, number> = {};
  const placeChild = (parentId: string): [number, number] => {
    const pNode = nodes[parentId] ?? epicNode;
    const idx = childCounts[parentId] || 0;
    childCounts[parentId] = idx + 1;
    if (pNode.x >= 1100) {
      return [1520, Math.max(20, pNode.y - 20 + idx * 205)];
    }
    if (pNode.x <= 420) {
      return [20, Math.max(20, pNode.y - 20 + idx * 205)];
    }
    if (parentId === 'plan') {
      return [760 + idx * 310, 40];
    }
    return [760 + idx * 310, 1120];
  };

  for (const it of items) {
    const matchingDims = dimensionsForSection(it.section);
    const parentId =
      it.status === 'Answered'
        ? 'approach'
        : matchingDims[0] && nodes[matchingDims[0]]
          ? matchingDims[0]
          : 'plan';
    const [cx, cy] = placeChild(parentId);
    const code = itemCode(it);
    const title = itemTitle(state, it);
    const detail = itemDetail(state, it);
    const bodyText =
      it.status === 'Answered'
        ? `Answered: ${it.thread.decision?.text || ''}`
        : it.status === 'Assumed'
          ? `Assumed (${it.assumption?.owner || ''}): ${it.assumption?.text || ''}`
          : detail || 'Blocks agreement until answered or assumed.';

    nodes[it.id] = {
      id: it.id,
      nodeType: 'item',
      item: it,
      code,
      allDims: matchingDims,
      x: cx,
      y: cy,
      parent: parentId,
      kind: it.status === 'Answered' ? `Decision · ${code}` : `Unclear item · ${code}`,
      title,
      text: bodyText.length > 160 ? `${bodyText.slice(0, 157)}…` : bodyText,
      fullText: bodyText,
      status: it.status,
      cites: it.section ? [it.section] : [],
    };
  }

  const keys = Object.keys(nodes);
  const maxX = Math.max(1860, ...keys.map((k) => (nodes[k]?.x ?? 0) + CARD_WIDTH + 60));
  const maxY = Math.max(1060, ...keys.map((k) => (nodes[k]?.y ?? 0) + 280));

  return {
    nodes,
    keys,
    world: { width: maxX, height: maxY },
    items,
    overallStatus,
    briefVersion,
  };
}

export function edgePath(
  parentPos: readonly [number, number],
  childPos: readonly [number, number],
  parentHeight: number,
  childHeight: number,
): string {
  const [x, y] = parentPos;
  const [u, v] = childPos;
  const a = y + parentHeight / 2;
  const b = v + childHeight / 2;

  if (u >= x + CARD_WIDTH - 20) {
    const sx = x + CARD_WIDTH;
    const mid = (sx + u) / 2;
    return `M${sx} ${a} C${mid} ${a} ${mid} ${b} ${u} ${b}`;
  }
  if (u + CARD_WIDTH <= x + 20) {
    const sx = x;
    const tx = u + CARD_WIDTH;
    const mid = (sx + tx) / 2;
    return `M${sx} ${a} C${mid} ${a} ${mid} ${b} ${tx} ${b}`;
  }
  const sx = x + CARD_WIDTH / 2;
  const tx = u + CARD_WIDTH / 2;
  const sy = v > y ? y + parentHeight : y;
  const ty = v > y ? v : v + childHeight;
  const mid = (sy + ty) / 2;
  return `M${sx} ${sy} C${sx} ${mid} ${tx} ${mid} ${tx} ${ty}`;
}
