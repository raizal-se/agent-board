import { v2 } from '@agent-board/model';

export function roleLabel(role: v2.PersonSide | null): string {
  if (role === 'product') return 'Product';
  if (role === 'engineering') return 'Engineering';
  if (role === 'qa') return 'QA';
  if (role === 'sales') return 'Sales';
  return '';
}

/** "Lena", or "Lena (QA)" when the confirmer's side is not the section's owner. */
export function confirmerLabel(c: { person: string; role: v2.PersonSide }, owner: v2.Role | null): string {
  return owner !== null && c.role !== owner ? `${c.person} (${roleLabel(c.role)})` : c.person;
}

const ANCHORS: Record<string, v2.SectionId> = {
  summary: 's1',
  problem: 's2',
  outcome: 's3',
  flows: 's4',
  flow: 's4',
  ux: 's4',
  technical: 's5',
  tech: 's5',
  approach: 's5',
  scope: 's6',
  criteria: 's7',
  'success-criteria': 's7',
  expectations: 's7',
  requirements: 's7',
  timeline: 's8',
  when: 's8',
  assumptions: 's9',
  questions: 's10',
  'open-questions': 's10',
  count: 's10',
  sources: 's11',
  references: 's11',
};

export function sectionForAnchor(anchor: string | undefined | null): v2.SectionId | null {
  if (!anchor) return null;
  const k = anchor.trim().toLowerCase();
  if (ANCHORS[k]) return ANCHORS[k]!;
  if (/^s([1-9]|1[01])$/.test(k)) return k as v2.SectionId;
  const slug = (t: string) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  const found = v2.BRIEF_SECTIONS.find((s) => slug(s.title) === k);
  return found ? found.id : null;
}

export function sectionDefOf(id: v2.SectionId | null): v2.SectionDef | null {
  if (!id) return null;
  return v2.BRIEF_SECTIONS.find((s) => s.id === id) ?? null;
}

export type BriefItem = ReturnType<typeof v2.briefItems>[number];
export type SourceRow = ReturnType<typeof v2.sources>[number];

/** Reads the question prompt from the thread's first message (or falls back to assumption/number). */
export function questionTextOf(state: v2.WithV5, item: BriefItem): string {
  const firstMsg = state.messages.find((m) => m.thread === item.thread.id && m.text.trim().length > 0);
  if (firstMsg) return firstMsg.text.trim();
  if (item.assumption?.text) return item.assumption.text;
  return `Question #${item.thread.number}`;
}

export function statusChipClass(status: v2.SectionStatus | null): string {
  if (status === 'Confirmed') return 'ok';
  if (status === 'Changed') return 'warn';
  return 'wait';
}

export function navStatusClass(status: v2.SectionStatus | null): string {
  if (status === 'Confirmed') return 'st-confirmed';
  if (status === 'Changed') return 'st-changed';
  if (status === 'Draft') return 'st-draft';
  return 'st-gen';
}
