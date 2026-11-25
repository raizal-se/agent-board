import { statSync } from 'node:fs';
import { join } from 'node:path';
import { createBoardDoc, SALES_NO_AGENT } from '@agent-board/model';
import { decodeTicket, devicePk, makeRoot, newDeviceKey, parseInvite, ticketCancelsMap, ticketsMap } from '@agent-board/sync/peer';
import { describe, expect, it } from 'vitest';
import { inviteFolder, joinFolder } from './commands';
import { linkOf, loadNetwork } from './network';
import { DOC_FILE, loadDoc, saveDoc, STATE_DIR } from './store';
import { tempDir } from './test-helpers';
import { applyOutbox, cancelTicketCli, inviteTicket, listTickets, ticketLine, TICKETS_FILE } from './tickets';

const device = newDeviceKey();
const dev = () => device;
const APP = 'https://app.example/board';

describe('invite --for', () => {
  it('prints a 4-part link with a ticket for that person: 1 use, 7 days by default', () => {
    const folder = tempDir('ab-t-');
    const now = 1_700_000_000_000;
    const { link, tid } = inviteTicket(folder, { appUrl: APP, forName: 'Budi', side: 'engineering', device: dev, now });
    expect(link.split('#')[1]!.split('.')).toHaveLength(4);
    const inv = parseInvite(link)!;
    const t = decodeTicket(inv.ticket)!;
    expect(t).toMatchObject({ tid, name: 'Budi', side: 'engineering', uses: 1, exp: now + 7 * 86_400_000, by: devicePk(device), boardId: inv.boardId });
    // The plain link stays as it is.
    expect(parseInvite(inviteFolder(folder, { device: dev }).link)!.ticket).toBeUndefined();
    expect(statSync(join(folder, STATE_DIR, TICKETS_FILE)).mode & 0o077).toBe(0);
  });

  it('takes --uses and --expires; refuses more than 30 days, a bad side, and no name', () => {
    const folder = tempDir('ab-t-');
    const now = 1_700_000_000_000;
    const { link } = inviteTicket(folder, { appUrl: APP, forName: 'Budi', side: 'product', uses: '3', expires: '12h', device: dev, now });
    expect(decodeTicket(parseInvite(link)!.ticket)).toMatchObject({ uses: 3, exp: now + 12 * 3_600_000 });
    expect(() => inviteTicket(folder, { forName: 'Budi', side: 'product', expires: '31d', device: dev })).toThrow(/30 days/);
    expect(() => inviteTicket(folder, { forName: 'Budi', side: 'design', device: dev })).toThrow(/--side/);
    expect(() => inviteTicket(folder, { forName: ' ', side: 'product', device: dev })).toThrow(/name/);
    expect(() => inviteTicket(folder, { forName: 'Budi', side: 'product', expires: 'soon', device: dev })).toThrow(/--expires/);
  });

  it('refuses a device that is not on the board', () => {
    const folder = tempDir('ab-t-');
    const host = inviteFolder(tempDir('ab-t-'), { appUrl: APP, device: dev });
    joinFolder(host.link, folder);
    const other = newDeviceKey();
    expect(() => inviteTicket(folder, { forName: 'Budi', side: 'product', device: () => other })).toThrow(/not on the board/);
  });

  it('a joined device that is on the board can invite; its plain link has no ticket', () => {
    const hostFolder = tempDir('ab-t-');
    const host = inviteFolder(hostFolder, { appUrl: APP, device: dev });
    const folder = tempDir('ab-t-');
    const me = newDeviceKey();
    // Joined with a personal invite, then let in: the board copy has this device on the list.
    const withTicket = inviteTicket(hostFolder, { forName: 'Tan', side: 'engineering', device: dev }).link;
    joinFolder(withTicket, folder);
    expect(loadNetwork(folder)!.ticket).toBeDefined();
    expect(parseInvite(linkOf(loadNetwork(folder)!))!.ticket).toBeUndefined();
    const doc = createBoardDoc();
    doc.getMap('meta').set('id', host.cfg.boardId);
    makeRoot(doc, device, { name: 'Raizal', side: 'engineering', kind: 'cli' });
    doc.getMap('members').set(devicePk(me), { pk: devicePk(me), name: 'x', side: 'product', kind: 'cli', by: null, at: 1, sig: '' });
    saveDoc(doc, join(folder, STATE_DIR, DOC_FILE));
    // A forged entry does not count.
    expect(() => inviteTicket(folder, { forName: 'Budi', side: 'product', device: () => me })).toThrow(/not on the board/);
  });
});

describe('invite --for --side sales', () => {
  it('makes a sales invite for the browser; a CLI join with it says that sales has no agent', () => {
    const folder = tempDir('ab-t-');
    const { link, ticket } = inviteTicket(folder, { appUrl: APP, forName: 'Sari', side: 'sales', device: dev });
    expect(ticket.side).toBe('sales');
    expect(decodeTicket(parseInvite(link)!.ticket)).toMatchObject({ name: 'Sari', side: 'sales' });
    expect(() => joinFolder(link, tempDir('ab-t-'))).toThrow(SALES_NO_AGENT);
    expect(listTickets(folder, { device: dev }).map((t) => [t.name, t.side])).toEqual([['Sari', 'sales']]);
  });
});

describe('invite --list and --cancel', () => {
  it('lists the open invites, cancels one by id, and a running watch puts both into the board', () => {
    const folder = tempDir('ab-t-');
    const now = 1_700_000_000_000;
    const budi = inviteTicket(folder, { appUrl: APP, forName: 'Budi', side: 'engineering', device: dev, now });
    const sari = inviteTicket(folder, { forName: 'Sari', side: 'product', uses: '2', device: dev, now: now + 1 });
    const open = listTickets(folder, { device: dev, now: now + 2 });
    expect(open.map((t) => [t.name, t.side, t.usesLeft])).toEqual([
      ['Sari', 'product', 2],
      ['Budi', 'engineering', 1],
    ]);
    expect(ticketLine(open[0]!, now + 2)).toMatch(new RegExp(`^${sari.tid}  Sari \\(product\\)  2 uses left  ends in 7d`));

    expect(cancelTicketCli(folder, budi.tid, { device: dev, now: now + 3 }).name).toBe('Budi');
    expect(listTickets(folder, { device: dev, now: now + 4 }).map((t) => t.name)).toEqual(['Sari']);
    expect(() => cancelTicketCli(folder, budi.tid, { device: dev, now: now + 5 })).toThrow(/No open invite/);
    expect(() => cancelTicketCli(folder, 'nope', { device: dev, now: now + 5 })).toThrow(/No open invite/);

    // What `watch` does every 2 s.
    const doc = loadDoc(join(folder, STATE_DIR, DOC_FILE));
    expect(applyOutbox(doc, folder, device)).toBe(true);
    expect([...ticketsMap(doc).keys()].sort()).toEqual([budi.tid, sari.tid].sort());
    expect(ticketCancelsMap(doc).get(budi.tid)).toMatchObject({ by: devicePk(device) });
    expect(applyOutbox(doc, folder, device)).toBe(false);
    // The board keeps no signature: the board file can not be used as a link.
    expect(JSON.stringify(ticketsMap(doc).toJSON())).not.toContain('"sig"');
  });

  it('expired invites are not listed', () => {
    const folder = tempDir('ab-t-');
    const now = 1_700_000_000_000;
    inviteTicket(folder, { appUrl: APP, forName: 'Budi', side: 'product', expires: '1h', device: dev, now });
    expect(listTickets(folder, { device: dev, now: now + 2 * 3_600_000 })).toEqual([]);
  });
});
