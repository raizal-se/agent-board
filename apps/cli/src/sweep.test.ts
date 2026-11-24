import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { startSweep } from './sweep';
import { tempDir, until, write } from './test-helpers';

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

/** A sweep over `folder`, with the files of `start` known (as after the first scan of the watcher). */
function sweep(folder: string, start: string[]) {
  const known = new Set(start);
  const files: string[] = [];
  const gone: string[] = [];
  stops.push(
    startSweep({
      folder,
      intervalMs: 20,
      ignored: (path, isFile) => path.split('/').some((p) => p.startsWith('.')) || (isFile && !path.endsWith('.md')),
      known: () => known,
      onFile: (path) => {
        known.add(path);
        files.push(path);
      },
      onGone: (path) => {
        known.delete(path);
        gone.push(path);
      },
    }),
  );
  return { files, gone };
}

describe('the sweep (backup for late native events)', () => {
  it('finds a changed file, a new file in a new folder, and a deleted file', async () => {
    const folder = tempDir('sweep');
    write(folder, 'a.md', 'one');
    write(folder, 'sub/b.md', 'two');
    mkdirSync(join(folder, 'empty'));
    const s = sweep(folder, ['a.md', 'sub/b.md']);
    await new Promise((r) => setTimeout(r, 100)); // the first ticks learn the stats; they give nothing
    expect(s.files).toEqual([]);

    write(folder, 'a.md', 'one, longer');
    await until(() => s.files.includes('a.md'), 1000, 'the change of a.md');

    write(folder, 'new/deep/c.md', 'three');
    await until(() => s.files.includes('new/deep/c.md'), 1000, 'the new file in a new folder');

    write(folder, 'empty/d.md', 'four');
    await until(() => s.files.includes('empty/d.md'), 1000, 'the new file in a folder that was empty');

    rmSync(join(folder, 'sub/b.md'));
    await until(() => s.gone.includes('sub/b.md'), 1000, 'the delete of sub/b.md');

    expect(s.files.filter((f) => f === 'a.md')).toHaveLength(1);
  });

  it('ignores hidden folders and files of other types', async () => {
    const folder = tempDir('sweep');
    write(folder, 'a.md', 'one');
    const s = sweep(folder, ['a.md']);
    await new Promise((r) => setTimeout(r, 100));
    write(folder, '.agent-board/x.md', 'hidden');
    writeFileSync(join(folder, 'notes.bin'), 'other type');
    write(folder, 'b.md', 'shown');
    await until(() => s.files.includes('b.md'), 1000, 'b.md');
    await new Promise((r) => setTimeout(r, 100));
    expect(s.files).toEqual(['b.md']);
  });
});
