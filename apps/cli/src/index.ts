import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { v2 as modelV2 } from '@agent-board/model';
import { DEFAULT_TIMEOUT_MS, durationOf, ownerOf, waitForEvents } from './agent-wait';
import { deprecateInFolder, isV2Folder, promptForFolder, queueForFolder, replyToFolder, restoreInFolder, waitForV2Events, workingForFolder } from './v2';
import { DEFAULT_WEB_DIR, startBoard } from './board';
import { inviteFolder, joinFolder, setupIdentity } from './commands';
import { cancelTicketCli, inviteTicket, listTickets, ticketLine } from './tickets';
import { resolveIdentity } from './config';
import { relayUrlsFromEnv } from './network';
import { startAppServer } from './server';

const USAGE = `agent-board <command>

Commands:
  setup --name <name> --side <side>   save your name and side, and make this device's key
  watch <folder>                      show the folder as a board in the browser, live
  invite <folder>                     share the board of the folder: print the invite link
                                      (or press Invite on the board page)
  invite <folder> --for <name> --side <side>
                                      print a personal invite for one person: they get in
                                      with no click while a member device is online
  invite <folder> --list              show the personal invites that are still open
  invite <folder> --cancel <id>       cancel a personal invite before it is used
  join <invite link> <folder>         join a shared board into the folder, then watch it
  wait <folder>                       for agents: wait for the next event on the board for this
                                      folder's agent (including WORKSHOP BRIEF and UPDATE STORY),
                                      print it with the next step, and exit
  prompt <folder>                     print the Connect-your-agent prompt for this watched folder
  queue <folder>                      for agents (v2): list open requests (queued and taken, with age)
                                      for this folder's agent and exit
  working <folder> --thread <id>      for agents (v2): refresh the heartbeat of open taken requests
                                      in a thread so long jobs do not retry (optional --note "<status>")
  reply <folder> --thread <n> "text"  for agents (v2): post a reply, attach a change card with
                                      your new versions, and move the thread to change-ready
  deprecate <folder> <task>           (v2) hide a task and keep it: it leaves the map and counts,
                                      agents skip it, and it turns read-only. Options:
                                      --reason "<why>", --replaced-by 7,8 (tasks that replace it),
                                      --move-links (move its links to the replacements, as proposals)
  restore <folder> <task>             (v2) show a deprecated task again
  app                                 serve the web app alone (the page an invite link opens)

Options for watch and join:
  --port <n>       port on 127.0.0.1 (default 4747)
  --name <name>    your name on the board (default: ~/.agent-board/config.json, then your OS user)
  --side <side>    product, engineering or qa (default: config, then product). Sales has no
                   agent: a sales person joins in the browser
  --app-url <URL>  the web app that invite links open (default: config appUrl, then
                   https://agent-board-9nb.pages.dev)
  --poll           poll the folder instead of native file events
  --quiet          do not log each file change

Options for invite --for:
  --side <side>     product, engineering, qa or sales: the person can not change it, nor the name.
                    Sales is the customer voice: they join in the browser, with no agent
  --uses <n>        how many devices it lets in (default 1)
  --expires <time>  how long it works, for example 7d or 12h (default 7d, at most 30d)
  A personal invite works for whoever has the link first. If a link leaks, cancel it,
  or remove the device that used it on the board page.

Options for wait:
  --timeout <time>  stop after this time with "nothing new" and exit code 2 (default 30m; 90s, 2h)
  --name <name>     whose agent this is (default: the person \`watch\` runs as for this folder)
  wait exits 0 with the events. Each event is printed once. The board shows "agent listening"
  while wait runs, and "agent working" from the event to the next file change.

Options for app:
  --port <n>       port (default 4748)
  --host <host>    address to listen on (default 127.0.0.1; 0.0.0.0 for other devices)
`;

/** pnpm runs scripts in the package folder; INIT_CWD is where the user typed the command. */
const here = (p: string) => resolve(process.env.INIT_CWD ?? process.cwd(), p);
const out = (line: string) => process.stdout.write(`${line}\n`);

function portOf(v: string | undefined): number {
  const port = Number(v);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`Bad --port: ${v}`);
  return port;
}

const WATCH_OPTIONS = {
  port: { type: 'string', default: '4747' },
  name: { type: 'string' },
  side: { type: 'string' },
  'app-url': { type: 'string' },
  poll: { type: 'boolean', default: false },
  quiet: { type: 'boolean', default: false },
} as const;

async function watch(root: string, values: { port?: string; name?: string; side?: string; 'app-url'?: string; poll?: boolean; quiet?: boolean }) {
  const identity = resolveIdentity({ name: values.name, side: values.side });
  const log = values.quiet ? () => {} : (line: string) => process.stdout.write(`  ${line}\n`);
  let stopping = false;
  let board: Awaited<ReturnType<typeof startBoard>> | undefined;
  const stop = async (code = 0) => {
    if (stopping) return;
    stopping = true;
    await board?.stop();
    process.exit(code);
  };
  board = await startBoard({
    folder: root,
    identity,
    port: portOf(values.port),
    poll: values.poll,
    log,
    appUrl: values['app-url'],
    relayUrls: relayUrlsFromEnv(),
    onRejected: () => {
      out('This board did not let you in, or it is not the board of the invite. The folder forgot it.');
      void stop(1);
    },
  });
  out(`Board: ${board.url}`);
  out(`Watching ${root} as ${identity.name} (${identity.side}). Ctrl+C to stop.`);
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
  await board.ready;
}

async function watchCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: WATCH_OPTIONS });
  if (positionals.length !== 1) throw new Error(`watch takes one folder.\n\n${USAGE}`);
  await watch(here(positionals[0]!), values);
}

async function joinCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: WATCH_OPTIONS });
  if (positionals.length !== 2) throw new Error(`join takes the invite link and a folder.\n\n${USAGE}`);
  const root = here(positionals[1]!);
  const cfg = joinFolder(positionals[0]!, root, { appUrl: values['app-url'] });
  out(cfg.ticket ? 'Joining with a personal invite.' : `Asking to join. A member of the board must let you in (on their board page).`);
  await watch(root, values);
}

function inviteCommand(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      'app-url': { type: 'string' },
      for: { type: 'string' },
      side: { type: 'string' },
      uses: { type: 'string' },
      expires: { type: 'string' },
      list: { type: 'boolean', default: false },
      cancel: { type: 'string' },
    },
  });
  if (positionals.length !== 1) throw new Error(`invite takes one folder.\n\n${USAGE}`);
  const folder = here(positionals[0]!);
  if (values.list) {
    const open = listTickets(folder);
    if (!open.length) out('No open personal invites.');
    for (const t of open) out(ticketLine(t));
    return;
  }
  if (values.cancel !== undefined) {
    const t = cancelTicketCli(folder, values.cancel);
    out(`Cancelled the invite for ${t.name}. A running watch tells the others within 2 s.`);
    return;
  }
  if (values.for !== undefined) {
    const { link, ticket } = inviteTicket(folder, { appUrl: values['app-url'], forName: values.for, side: values.side, uses: values.uses, expires: values.expires });
    out(link);
    out('');
    out(`A personal invite for ${ticket.name} (${ticket.side}): ${ticket.usesLeft} ${ticket.usesLeft === 1 ? 'use' : 'uses'}, until ${new Date(ticket.exp).toISOString().slice(0, 16).replace('T', ' ')} UTC. Id: ${ticket.tid}`);
    out('They get in with no click while a member device is online (a running watch counts).');
    out('Whoever has this link first can use it. Send it to that person only.');
    return;
  }
  const { link, isNew } = inviteFolder(folder, { appUrl: values['app-url'] });
  out(link);
  out('');
  out(isNew ? 'Send this link to the people you work with. You approve each person on the board page.' : 'This board is already shared. This is its link.');
  out('Anyone with this link can ask to join. Only a member can let them in.');
}

async function waitCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { timeout: { type: 'string' }, name: { type: 'string' } } });
  if (positionals.length !== 1) throw new Error(`wait takes one folder.\n\n${USAGE}`);
  const folder = here(positionals[0]!);
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  const owner = values.name?.trim() || ownerOf(folder) || resolveIdentity({}).name;
  const stop = new AbortController();
  process.on('SIGINT', () => stop.abort());
  process.on('SIGTERM', () => stop.abort());
  const timeoutMs = values.timeout ? durationOf(values.timeout) : DEFAULT_TIMEOUT_MS;
  const again = `agent-board wait ${positionals[0]}`;
  const r = isV2Folder(folder)
    ? await waitForV2Events({ folder, owner, timeoutMs, again, signal: stop.signal })
    : await waitForEvents({ folder, owner, timeoutMs, again, signal: stop.signal });
  process.stdout.write(r.text);
  process.exit(r.code);
}

function queueCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { name: { type: 'string' } } });
  if (positionals.length !== 1) throw new Error(`queue takes one folder.\n\n${USAGE}`);
  const folder = here(positionals[0]!);
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  const owner = values.name?.trim() || ownerOf(folder) || resolveIdentity({}).name;
  const r = queueForFolder(folder, owner);
  process.stdout.write(r.text);
}

function promptCommand(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { name: { type: 'string' }, side: { type: 'string' } },
  });
  if (positionals.length !== 1) throw new Error(`prompt takes one folder.\n\n${USAGE}`);
  const folder = here(positionals[0]!);
  process.stdout.write(promptForFolder(folder, { name: values.name, side: values.side }));
}

function workingCommand(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      thread: { type: 'string' },
      task: { type: 'string' },
      name: { type: 'string' },
      note: { type: 'string' },
    },
  });
  if (positionals.length !== 1 || !values.thread) {
    throw new Error(`working takes a folder and --thread <id|n|epic> [--note "<short status>"].\n\n${USAGE}`);
  }
  const folder = here(positionals[0]!);
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  const owner = values.name?.trim() || ownerOf(folder) || resolveIdentity({}).name;
  const res = workingForFolder(folder, {
    thread: values.thread,
    task: values.task,
    owner,
    note: values.note,
  });
  const n = res.refreshedIds.length;
  const notePart = res.note ? ` · ${res.note}` : '';
  out(`Working heartbeat recorded for ${res.threadId} (${n} ${n === 1 ? 'request' : 'requests'})${notePart}.`);
}

function replyCommand(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      thread: { type: 'string' },
      task: { type: 'string' },
      name: { type: 'string' },
    },
  });
  if (positionals.length < 2 || !values.thread) {
    throw new Error(`reply takes a folder, --thread <n|id|epic>, and message text.\n\n${USAGE}`);
  }
  const folder = here(positionals[0]!);
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  const text = positionals.slice(1).join(' ').trim();
  const by = values.name?.trim() || ownerOf(folder) || resolveIdentity({}).name;
  const res = replyToFolder(folder, { thread: values.thread, task: values.task, by, text });
  const n = res.change?.length ?? 0;
  const closed = res.closedRequests;
  const base =
    n > 0
      ? `Replied in ${res.threadId} with ${n} ${n === 1 ? 'change' : 'changes'}`
      : `Replied in ${res.threadId}`;
  const closedPart =
    closed > 0 ? ` · closed ${closed} open ${closed === 1 ? 'request' : 'requests'}` : '';
  out(`${base}${closedPart}.`);
  for (const note of res.notes) out(`Note: ${note}`);
}

const TASK_WRITE_OPTIONS = {
  name: { type: 'string' },
  side: { type: 'string' },
} as const;

function deprecateCommand(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { ...TASK_WRITE_OPTIONS, reason: { type: 'string' }, 'replaced-by': { type: 'string' }, 'move-links': { type: 'boolean', default: false } },
  });
  if (positionals.length !== 2) throw new Error(`deprecate takes a folder and a task (number, id or folder name).\n\n${USAGE}`);
  const folder = here(positionals[0]!);
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  const me = resolveIdentity({ name: values.name?.trim() || ownerOf(folder) || undefined, side: values.side });
  const replacedBy = (values['replaced-by'] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const r = deprecateInFolder(folder, { task: positionals[1]!, by: me.name, side: me.side as modelV2.PersonSide, reason: values.reason, replacedBy, moveLinks: values['move-links'] });
  const reps = r.replacedBy.length ? ` Replaced by ${r.replacedBy.map((t) => `${t.number} · ${t.title}`).join(', ')}.` : '';
  out(`Deprecated task ${r.task.number} · ${r.task.title}.${reps}`);
  if (values['move-links']) {
    out(`Moved ${r.links.remove.length} ${r.links.remove.length === 1 ? 'link' : 'links'}: ${r.links.add.length} new ${r.links.add.length === 1 ? 'proposal' : 'proposals'} to confirm on the board${r.links.skipped.length ? `, ${r.links.skipped.length} skipped (duplicate, self-link or loop)` : ''}.`);
  }
  if (r.delivery === 'inbox') out('The running board applies it.');
}

function restoreCommand(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: TASK_WRITE_OPTIONS });
  if (positionals.length !== 2) throw new Error(`restore takes a folder and a task (number, id or folder name).\n\n${USAGE}`);
  const folder = here(positionals[0]!);
  if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`);
  const me = resolveIdentity({ name: values.name?.trim() || ownerOf(folder) || undefined, side: values.side });
  const r = restoreInFolder(folder, { task: positionals[1]!, by: me.name, side: me.side as modelV2.PersonSide });
  out(`Restored task ${r.task.number} · ${r.task.title}.`);
  if (r.delivery === 'inbox') out('The running board applies it.');
}

function setupCommand(args: string[]) {
  const { values } = parseArgs({ args, options: { name: { type: 'string' }, side: { type: 'string' } } });
  const me = setupIdentity({ name: values.name, side: values.side });
  out(`You are ${me.name} (${me.side}) on this computer.`);
}

async function appCommand(args: string[]) {
  const { values } = parseArgs({ args, options: { port: { type: 'string', default: '4748' }, host: { type: 'string' } } });
  const app = await startAppServer({ webDir: DEFAULT_WEB_DIR, port: portOf(values.port), host: values.host });
  out(`Web app: ${app.url}`);
  out(`Use the address that other people can open as --app-url (for example a tunnel to port ${app.port}).`);
  const stop = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
}

async function main(argv: string[]) {
  // `pnpm start -- watch x` passes the `--` through.
  const [command, ...rest] = argv[0] === '--' ? argv.slice(1) : argv;
  if (!command || command === 'help' || command === '--help') {
    process.stdout.write(USAGE);
    return;
  }
  if (command === 'watch') return watchCommand(rest);
  if (command === 'join') return joinCommand(rest);
  if (command === 'invite') return inviteCommand(rest);
  if (command === 'setup') return setupCommand(rest);
  if (command === 'app') return appCommand(rest);
  if (command === 'wait') return waitCommand(rest);
  if (command === 'prompt') return promptCommand(rest);
  if (command === 'queue') return queueCommand(rest);
  if (command === 'working') return workingCommand(rest);
  if (command === 'reply') return replyCommand(rest);
  if (command === 'deprecate') return deprecateCommand(rest);
  if (command === 'restore') return restoreCommand(rest);
  throw new Error(`Unknown command: ${command}\n\n${USAGE}`);
}

main(process.argv.slice(2)).catch((err: Error) => {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
});
