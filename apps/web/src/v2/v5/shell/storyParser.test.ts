import { describe, expect, it } from 'vitest';
import { BEAT_CITATIONS, parseStoryMarkdown } from './storyParser';

describe('parseStoryMarkdown', () => {
  it('parses the six-beat story-vN.md format with basis line, image, and italic caption', () => {
    const md = [
      'Based on Brief v3',
      '# Everyone who opens the Epic sees all the work waiting for them.',
      '',
      'At 09:15 on Monday, Theo opens the Epic board and sees For you 3 even though twelve more items wait underneath.',
      '![Epic board today](epic-today.png)',
      '*Today: the badge stops at 3 and hides the rest of the queue.*',
      '',
      'After the change, Theo opens the same Epic board and sees For you 15 with every waiting item grouped in one list.',
      '',
      'Two approvals slipped past the sprint cutoff last week because nobody noticed items below the cap.',
      '',
      'We are not changing email notifications or adding custom filter rules in this release.',
      '',
      'Shipping to the team on 14 Jan.',
    ].join('\n');

    const parsed = parseStoryMarkdown(md);
    expect(parsed.basedOn).toBe(3);
    expect(parsed.beats.map((b) => b.id)).toEqual([
      'headline',
      'today',
      'after',
      'why-now',
      'not-doing',
      'when',
    ]);

    expect(parsed.beats[0]!.text).toBe(
      'Everyone who opens the Epic sees all the work waiting for them.',
    );
    expect(parsed.beats[0]!.cites).toEqual(BEAT_CITATIONS.headline);

    expect(parsed.beats[1]!.image).toEqual({
      alt: 'Epic board today',
      src: 'epic-today.png',
      caption: 'Today: the badge stops at 3 and hides the rest of the queue.',
    });
    expect(parsed.beats[1]!.cites).toEqual(['s2', 's4']);
    expect(parsed.beats[4]!.cites).toEqual(['s6']);
    expect(parsed.beats[5]!.cites).toEqual(['s8']);
  });

  it('attaches a standalone image paragraph and italic caption to the preceding beat', () => {
    const md = [
      'Based on Brief v1',
      '# One clear outcome.',
      '',
      'Today Theo checks three tabs to find open questions.',
      '',
      '![Three tabs](tabs.png)',
      '',
      '*Screenshot from Workshop.*',
      '',
      'After the change Theo sees them in one place.',
    ].join('\n');

    const parsed = parseStoryMarkdown(md);
    expect(parsed.beats[1]!.id).toBe('today');
    expect(parsed.beats[1]!.image).toEqual({
      alt: 'Three tabs',
      src: 'tabs.png',
      caption: 'Screenshot from Workshop.',
    });
    expect(parsed.beats[2]!.id).toBe('after');
    expect(parsed.beats[2]!.text).toBe('After the change Theo sees them in one place.');
  });

  it('keeps a mermaid fence (with blank lines) and a list with the beat before them, line breaks intact', () => {
    const md = [
      'Based on Brief v1',
      '# Headline',
      '',
      'Today Theo **misses** rows.',
      '',
      '```mermaid',
      'flowchart LR',
      '',
      '  A[Open Epic] --> B[For you]',
      '```',
      '',
      'After the change:',
      '',
      '- every row shows',
      '- within one second',
      '',
      'Why now.',
      '',
      'Not doing push.',
      '',
      'Ships 30 January.',
    ].join('\n');
    const { beats } = parseStoryMarkdown(md);
    expect(beats.map((b) => b.id)).toEqual(['headline', 'today', 'after', 'why-now', 'not-doing', 'when']);
    expect(beats[1]!.text).toBe('Today Theo **misses** rows.\n\n```mermaid\nflowchart LR\n\n  A[Open Epic] --> B[For you]\n```');
    expect(beats[2]!.text).toBe('After the change:\n\n- every row shows\n- within one second');
    expect(beats[5]!.text).toBe('Ships 30 January.');
  });
});
