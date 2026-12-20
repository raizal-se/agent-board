import { readFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import { SALES_NO_AGENT, type Side } from '@agent-board/model';

/** Sides that can run a CLI/agent: product, engineering, or qa. */
export type CliSide = Side | 'qa';

export interface Identity {
  name: string;
  side: CliSide;
}

export const CONFIG_DIR = process.env.AGENT_BOARD_HOME ?? join(homedir(), '.agent-board');
export const CONFIG_FILE = join(CONFIG_DIR, 'config.json');

function isSide(v: unknown): v is CliSide {
  return v === 'product' || v === 'engineering' || v === 'qa';
}

function osUserName(): string {
  try {
    return userInfo().username || 'me';
  } catch {
    return 'me';
  }
}

/** The web app the invite links open, when neither `--app-url` nor the config names one. */
export const DEFAULT_APP_URL = 'https://agent-board-9nb.pages.dev';

function readConfig(configFile: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(readFileSync(configFile, 'utf8'));
    if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
  } catch {
    // no config file, or not JSON: use the defaults
  }
  return {};
}

/**
 * The address of the web app in invite links: `--app-url` wins, then `appUrl` in
 * `~/.agent-board/config.json`, then {@link DEFAULT_APP_URL}.
 */
export function resolveAppUrl(flag?: string, configFile = CONFIG_FILE): string {
  if (flag?.trim()) return flag.trim();
  const v = readConfig(configFile).appUrl;
  if (typeof v === 'string' && /^https?:\/\//.test(v.trim())) return v.trim();
  return DEFAULT_APP_URL;
}

/**
 * Name and side: flags win, then `~/.agent-board/config.json` (`{ "name": "...", "side": "product" }`),
 * then the OS user name and side `product`.
 */
export function resolveIdentity(flags: { name?: string; side?: string }, configFile = CONFIG_FILE): Identity {
  const config = readConfig(configFile);
  // Sales is the customer voice: a person in the browser, with no agent (design 16.9).
  if (flags.side === 'sales' || (flags.side === undefined && config.side === 'sales')) throw new Error(SALES_NO_AGENT);
  if (flags.side !== undefined && !isSide(flags.side)) throw new Error(`--side must be product, engineering or qa, not "${flags.side}"`);
  const name = flags.name?.trim() || (typeof config.name === 'string' && config.name.trim()) || osUserName();
  const side: CliSide = (flags.side as CliSide | undefined) ?? (isSide(config.side) ? config.side : 'product');
  return { name, side };
}
