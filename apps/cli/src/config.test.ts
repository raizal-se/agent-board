import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SALES_NO_AGENT } from '@agent-board/model';
import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_URL, resolveAppUrl, resolveIdentity } from './config';
import { tempDir } from './test-helpers';

describe('resolveIdentity', () => {
  it('flags win over the config file', () => {
    const file = join(tempDir('ab-cfg-'), 'config.json');
    writeFileSync(file, JSON.stringify({ name: 'Dewi', side: 'engineering' }));
    expect(resolveIdentity({}, file)).toEqual({ name: 'Dewi', side: 'engineering' });
    expect(resolveIdentity({ name: 'Tan', side: 'product' }, file)).toEqual({ name: 'Tan', side: 'product' });
  });

  it('defaults to the OS user and product', () => {
    const id = resolveIdentity({}, join(tempDir('ab-cfg-'), 'missing.json'));
    expect(id.side).toBe('product');
    expect(id.name.length).toBeGreaterThan(0);
  });

  it('rejects an unknown side', () => {
    expect(() => resolveIdentity({ side: 'design' }, '/nonexistent')).toThrow(/--side/);
  });

  it('sales has no agent: --side sales, or sales in the config file, says so', () => {
    expect(() => resolveIdentity({ side: 'sales' }, '/nonexistent')).toThrow(SALES_NO_AGENT);
    const file = join(tempDir('ab-cfg-'), 'config.json');
    writeFileSync(file, JSON.stringify({ name: 'Sari', side: 'sales' }));
    expect(() => resolveIdentity({}, file)).toThrow(SALES_NO_AGENT);
    expect(resolveIdentity({ side: 'product' }, file)).toEqual({ name: 'Sari', side: 'product' });
  });
});

describe('resolveAppUrl', () => {
  it('defaults to the hosted web app', () => {
    expect(DEFAULT_APP_URL).toBe('https://agent-board-9nb.pages.dev');
    expect(resolveAppUrl(undefined, join(tempDir('ab-cfg-'), 'missing.json'))).toBe(DEFAULT_APP_URL);
  });

  it('takes appUrl from the config file, and --app-url over both', () => {
    const file = join(tempDir('ab-cfg-'), 'config.json');
    writeFileSync(file, JSON.stringify({ name: 'Dewi', appUrl: ' https://board.example/app ' }));
    expect(resolveAppUrl(undefined, file)).toBe('https://board.example/app');
    expect(resolveAppUrl('http://127.0.0.1:4748', file)).toBe('http://127.0.0.1:4748');
    expect(resolveAppUrl('  ', file)).toBe('https://board.example/app');
  });

  it('ignores a config appUrl that is not a web address', () => {
    const file = join(tempDir('ab-cfg-'), 'config.json');
    writeFileSync(file, JSON.stringify({ appUrl: 'javascript:alert(1)' }));
    expect(resolveAppUrl(undefined, file)).toBe(DEFAULT_APP_URL);
    writeFileSync(file, JSON.stringify({ appUrl: 42 }));
    expect(resolveAppUrl(undefined, file)).toBe(DEFAULT_APP_URL);
  });
});
