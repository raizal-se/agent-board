import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIdOf, boardMap, ensureBoardId, fileItems, v2 as modelV2, type AgentState, type Device } from '@agent-board/model';
import type { Side as PersonSide } from '@agent-board/sync/peer';
import { devicePk, inviteUrl, parseDuration, type DeviceKey } from '@agent-board/sync/peer';
import type * as Y from 'yjs';
import { agentStateOf, readHeartbeat, writeOwner } from './agent-wait';
import { BoardWriter } from './board-writer';
import { resolveAppUrl, type Identity } from './config';
import {
  forgetNetwork,
  linkOf,
  loadNetwork,
  loadOrCreateDevice,
  newShare,
  saveNetwork,
  startNetwork,
  writerSeal,
  type BoardNetwork,
  type NetworkConfig,
} from './network';
import { startServer, type BoardServer } from './server';
import { applyOutbox } from './tickets';
import { autoExport, autoSave, DOC_FILE, writeExport, EXPORT_FILE, loadDoc, startEpicIfNew, STATE_DIR, type AutoSave } from './store';
import { fileExists, watchFolder } from './watcher';
import { startTrace } from './trace';
import { activeWorkingMap, watchV2Folder, type AgentWorkingInfo } from './v2';

/** The built web app, next to this package in the monorepo (AGENT_BOARD_WEB_DIR for tests). */
export const DEFAULT_WEB_DIR = process.env.AGENT_BOARD_WEB_DIR || fileURLToPath(new URL('../../web/dist', import.meta.url));
/** The CLI entry script next to this package, so local agents run the same checkout as `watch`. */
export const DEFAULT_CLI_BIN = fileURLToPath(new URL('../bin/agent-board.mjs', import.meta.url));

/** Shell command for running this checkout's CLI (`node <absolute path to bin/agent-board.mjs>`). */
export function localCliCommand(binPath: string = DEFAULT_CLI_BIN): string {
  const abs = resolve(binPath);
  const arg = /\s/.test(abs) ? `'${abs.replace(/'/g, "'\\''")}'` : abs;
  return `node ${arg}`;
}

export interface BoardOptions {
  folder: string;
  identity: Identity;
  port: number;
  webDir?: string;
  poll?: boolean;
  renameWindowMs?: number;
  log?: (line: string) => void;
  /** This device's key. Default: ~/.agent-board/device.json, made when the board is first shared. */
  device?: DeviceKey;
  /** Where the web app is served, for invite links made from the page. Default: config `appUrl`, then the hosted app. */
  appUrl?: string;
  /** Nostr relays (tests). Default: AGENT_BOARD_RELAYS, then Trystero's public list. */
  relayUrls?: string[];
  /** Look for a network.json written by `agent-board invite` while the board runs. Default 2000 ms; 0 is off. */
  shareCheckMs?: number;
  /** The guest's check of the board failed: the CLI forgot it. */
  onRejected?: () => void;
  /** Read the heartbeat of `agent-board wait` this often. Default 1000 ms; 0 is off. */
  agentCheckMs?: number;
}

export interface RunningBoard {
  url: string;
  /** The board, as the CLI holds it. */
  doc: Y.Doc;
  server: BoardServer;
  writer: BoardWriter;
  /** Resolves after the first scan of the folder. */
  ready: Promise<void>;
  /** The peer of a shared board, once it runs. */
  network(): BoardNetwork | undefined;
  /** What this person's agent does now, from the heartbeat of `agent-board wait`. */
  agent(): AgentState | null;
  /** Share this board: a new invite link (this device is the creator). Returns the link. */
  share(appUrl?: string): Promise<string>;
  stop(): Promise<void>;
}

/** `agent-board watch <folder>`: load the board, watch the folder, serve the page, and join the room of a shared board. */
export async function startBoard(opts: BoardOptions): Promise<RunningBoard> {
  /** The web app in links made from the page: `--app-url`, then config `appUrl`, then the hosted app. */
  const defaultAppUrl = resolveAppUrl(opts.appUrl);
  const folder = resolve(opts.folder);
  const log = opts.log ?? (() => {});
  const webDir = opts.webDir ?? DEFAULT_WEB_DIR;
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  if (!existsSync(join(webDir, 'index.html'))) {
    throw new Error(`The board page is not built (${webDir}). Run: pnpm --filter @agent-board/web build`);
  }
  mkdirSync(join(folder, STATE_DIR), { recursive: true });
  const docFile = join(folder, STATE_DIR, DOC_FILE);
  const doc = loadDoc(docFile);
  const saver = autoSave(doc, docFile);

  const { name, side } = opts.identity;
  // `agent-board wait` reads whose folder this is.
  writeOwner(folder, opts.identity);
  let cfg = loadNetwork(folder);
  let device = opts.device ?? (cfg ? loadOrCreateDevice() : undefined);
  const joined = !!cfg && !!device && cfg.root !== devicePk(device);
  if (cfg && boardIdOf(doc) && boardIdOf(doc) !== cfg.boardId) {
    saver.close();
    throw new Error(`This folder holds another board (${boardIdOf(doc)}), not the shared board ${cfg.boardId}.`);
  }
  // A new folder gets a v2 epic. A joined CLI takes the board from the others instead.
  if (!joined && startEpicIfNew(doc, basename(folder))) log(`New epic: ${basename(folder)}`);
  doc.transact(() => {
    const meta = boardMap<string>(doc, 'meta');
    if (joined) {
      // A joined CLI takes the board's id, name and layout from the others.
      if (!meta.get('id')) meta.set('id', cfg!.boardId);
    } else {
      if (!meta.get('name')) meta.set('name', basename(folder));
      ensureBoardId(doc);
    }
    // The person at this board: the page uses it as the author of what it makes. On a shared board
    // each person has their own: the page gets it from the CLI (the `ctl` channel) instead.
    if (!cfg && meta.get('owner') !== name) meta.set('owner', name);
    const devices = boardMap<Device>(doc, 'devices');
    const prev = devices.get(name);
    if (!prev || prev.side !== side) devices.set(name, { id: name, name, side: side as Device['side'] });
  });

  let net: BoardNetwork | undefined;
  let starting: Promise<void> | undefined;
  let isV2 = modelV2.schemaOf(doc) === modelV2.V2_SCHEMA;
  const sealer = () => (net && device ? writerSeal(doc, device) : undefined);
  const writer = new BoardWriter(doc, {
    owner: name,
    rootName: basename(folder),
    exists: fileExists(folder),
    renameWindowMs: opts.renameWindowMs,
    seal: (item) => sealer()?.seal(item) ?? item,
    retired: (id) => sealer()?.retired(id),
  });
  const online = () => (net ? [name, ...net.state().online.map((o) => o.name)] : undefined);
  const exportFile = join(folder, STATE_DIR, EXPORT_FILE);
  const startV2 = () =>
    watchV2Folder(
      doc,
      folder,
      { person: name, side: side as modelV2.PersonSide, device: device ? devicePk(device) : undefined },
      { poll: opts.poll, renameWindowMs: opts.renameWindowMs, log },
    );
  let exporter = isV2 ? undefined : autoExport(doc, exportFile, 300, online);
  let v2Watcher = isV2 ? startV2() : undefined;
  let watcher = isV2 ? undefined : watchFolder(writer, folder, { poll: opts.poll, log });
  let stopTrace = isV2 ? () => {} : startTrace(doc, log);
  const onDocForV2 = () => {
    if (isV2 || modelV2.schemaOf(doc) !== modelV2.V2_SCHEMA) return;
    isV2 = true;
    doc.off('update', onDocForV2);
    stopTrace();
    stopTrace = () => {};
    exporter?.close();
    exporter = undefined;
    const oldWatcher = watcher;
    watcher = undefined;
    void oldWatcher?.close();
    v2Watcher = startV2();
  };
  if (!isV2) doc.on('update', onDocForV2);

  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((l) => l());

  // The agent's state: listening while a `wait` runs, working from its event to the next file change.
  let agent: AgentState | null = null;
  let agentTaken: string[] = [];
  let agentWorking: Record<string, AgentWorkingInfo> = {};
  const lastChange = () =>
    isV2
      ? Object.values(modelV2.readEpic(doc).versions).reduce(
          (t, v) => (v.by === name && v.byAgent && v.at > t ? v.at : t),
          0,
        )
      : fileItems(doc).reduce((t, f) => (f.owner === name && f.updatedAt > t ? f.updatedAt : t), 0);
  const checkAgent = () => {
    const now = Date.now();
    const next = agentStateOf(readHeartbeat(folder), lastChange(), now);
    const nextWorking = isV2 ? activeWorkingMap(folder, modelV2.readEpic(doc), name, now) : {};
    const nextTaken = Object.keys(nextWorking);
    const workingChanged =
      nextTaken.length !== agentTaken.length ||
      nextTaken.some((id, i) => {
        if (id !== agentTaken[i]) return true;
        const prev = agentWorking[id];
        const cur = nextWorking[id];
        return prev?.at !== cur?.at || prev?.note !== cur?.note;
      });
    if (next === agent && !workingChanged) return;
    agent = next;
    agentTaken = nextTaken;
    agentWorking = nextWorking;
    net?.peer.setAgent(agent);
    net?.peer.setAgentWork({ taken: agentTaken, working: agentWorking });
    changed();
  };
  checkAgent();
  const agentCheck = (opts.agentCheckMs ?? 1000) > 0 ? setInterval(checkAgent, opts.agentCheckMs ?? 1000) : undefined;
  agentCheck?.unref?.();
  let lastOnline = '';
  let netOff: (() => void) | undefined;

  const startNet = async (c: NetworkConfig) => {
    device ??= loadOrCreateDevice();
    net = await startNetwork({
      doc,
      folder,
      cfg: c,
      device,
      identity: opts.identity,
      log,
      relayUrls: opts.relayUrls,
      onRejected: () => {
        forgetNetwork(folder);
        opts.onRejected?.();
      },
    });
    if (net.peer.member) applyOutbox(doc, folder, device);
    net.peer.setAgent(agent);
    net.peer.setAgentWork({ taken: agentTaken, working: agentWorking });
    netOff = net.peer.onChange(() => {
      const names = online()?.join('|') ?? '';
      if (names !== lastOnline) {
        lastOnline = names;
        if (!isV2) writeExport(doc, exportFile, online); // board.json says who is online
      }
      changed();
    });
    // Seal the writes made before the network: every own item gets this device's signature.
    changed();
  };

  const startShared = (c: NetworkConfig) => {
    starting ??= startNet(c).catch((err: Error) => {
      starting = undefined;
      net = undefined;
      log(`Could not start sharing: ${err.message}`);
    });
    return starting;
  };

  let server: BoardServer;
  try {
    server = await startServer({
      doc,
      port: opts.port,
      webDir,
      log,
      session: {
        snapshot: () => {
          const s = net?.state();
          return {
            kind: 'hub',
            me: { name, side },
            boardName: String(boardMap<string>(doc, 'meta').get('name') ?? basename(folder)),
            folder,
            cli: localCliCommand(),
            shared: !!cfg,
            appUrl: cfg?.appUrl ?? defaultAppUrl,
            link: cfg && s?.member ? linkOf(cfg) : null,
            peer: s ?? null,
            ticketLink,
            agent,
            agentTaken,
            agentWorking,
          };
        },
        onChange: (h) => {
          listeners.add(h);
          return () => listeners.delete(h);
        },
        command: (c) => onCommand(c as Command),
      },
    });
  } catch (err) {
    doc.off('update', onDocForV2);
    clearInterval(agentCheck);
    stopTrace();
    await v2Watcher?.close();
    await watcher?.close();
    writer.dispose();
    exporter?.close();
    saver.close();
    throw err;
  }

  type Command = { cmd?: string; pk?: unknown; cursor?: unknown; appUrl?: unknown; rid?: unknown; name?: unknown; side?: unknown; uses?: unknown; expires?: unknown; tid?: unknown };
  /** The last personal invite made from a page, for the page that asked (by its request id). */
  let ticketLink: { rid: string; link: string } | { rid: string; error: string } | null = null;
  const makeTicketFor = (c: Command) => {
    const rid = typeof c.rid === 'string' ? c.rid.slice(0, 64) : '';
    try {
      const p = net?.peer;
      if (!p || !cfg) throw new Error('Share the board first.');
      const ms = typeof c.expires === 'string' ? parseDuration(c.expires) : undefined;
      if (ms === null) throw new Error('Bad end time.');
      const { ticket } = p.makeTicket({
        name: String(c.name ?? ''),
        side: c.side as PersonSide,
        uses: typeof c.uses === 'number' ? c.uses : undefined,
        expiresInMs: ms,
      });
      ticketLink = { rid, link: inviteUrl(cfg.appUrl, { boardId: cfg.boardId, secret: cfg.secret, root: cfg.root, ticket }) };
    } catch (e) {
      ticketLink = { rid, error: (e as Error).message };
    }
  };
  const onCommand = (c: Command) => {
    const p = net?.peer;
    // A pointer moves often and changes nothing in the snapshot: no new snapshot for it.
    if (c.cmd === 'cursor') return void p?.setCursor(c.cursor ?? null);
    if (c.cmd === 'approve' && typeof c.pk === 'string') p?.approve(c.pk);
    else if (c.cmd === 'deny' && typeof c.pk === 'string') p?.deny(c.pk);
    else if (c.cmd === 'revoke' && typeof c.pk === 'string') p?.revoke(c.pk);
    else if (c.cmd === 'remove-person' && typeof c.name === 'string') p?.removePerson(c.name);
    else if (c.cmd === 'ticket') makeTicketFor(c);
    else if (c.cmd === 'cancel-ticket' && typeof c.tid === 'string') p?.cancelTicket(c.tid);
    else if (c.cmd === 'share') void share(typeof c.appUrl === 'string' ? c.appUrl : undefined).catch((e: Error) => log(e.message));
    changed();
  };

  const share = async (appUrl?: string): Promise<string> => {
    if (!cfg) {
      device ??= loadOrCreateDevice();
      cfg = newShare(ensureBoardId(doc), device, appUrl ?? defaultAppUrl);
      saveNetwork(folder, cfg);
    }
    await startShared(cfg);
    changed();
    return linkOf(cfg);
  };

  if (cfg) void startShared(cfg);
  // `agent-board invite` in another terminal writes network.json: pick it up.
  const shareCheck =
    (opts.shareCheckMs ?? 2000) > 0
      ? setInterval(() => {
          // `agent-board invite --for` and `--cancel` write tickets.json: put it into the board.
          if (net?.peer.member && device) applyOutbox(doc, folder, device);
          if (net || starting) return;
          const c = loadNetwork(folder);
          if (c) {
            cfg = c;
            void startShared(c);
          }
        }, opts.shareCheckMs ?? 2000)
      : undefined;
  shareCheck?.unref?.();

  return {
    url: server.url,
    doc,
    server,
    writer,
    ready: v2Watcher ? v2Watcher.ready : watcher!.ready,
    network: () => net,
    agent: () => agent,
    share,
    stop: async () => {
      doc.off('update', onDocForV2);
      clearInterval(shareCheck);
      clearInterval(agentCheck);
      stopTrace();
      await v2Watcher?.close();
      await watcher?.close();
      // Pending deletes stay undecided: if one was half of a rename, the next start still sees
      // the moved file and keeps its block. The first scan then marks the rest gone.
      writer.dispose();
      await starting;
      netOff?.();
      await net?.stop();
      await server.close();
      exporter?.close();
      saver.close();
      doc.destroy();
    },
  };
}

/** Forget a board this folder joined: its copy and its invite. The files stay. */
export function forgetJoinedBoard(folder: string) {
  forgetNetwork(folder);
  rmSync(join(folder, STATE_DIR, DOC_FILE), { force: true });
}
