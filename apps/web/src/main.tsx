import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@excalidraw/excalidraw/index.css';
import './styles.css';
import { App } from './App';
import { connectBoard } from './board/connection';
import { HomePage } from './home/HomePage';
import { resolveRoute } from './home/route';
import { lastInvite } from './peer/browserPeer';
import { PeerRoot } from './peer/PeerRoot';

const root = createRoot(document.getElementById('root')!);
const render = (node: ReactNode) => root.render(<StrictMode>{node}</StrictMode>);

/** Does a CLI serve this page (`agent-board watch`)? A static host answers with the page instead. */
async function servedByCli(): Promise<boolean> {
  try {
    const r = await fetch('/.cli', { cache: 'no-store' });
    return r.ok && ((await r.json()) as { cli?: unknown }).cli === true;
  } catch {
    return false;
  }
}

async function boot() {
  const { parseInvite } = await import('@agent-board/sync/peer');
  const wantsHome = new URLSearchParams(location.search).has('home');
  const hashInvite = !wantsHome && location.hash.length > 1 ? parseInvite(location.href) : null;
  const isCli = hashInvite ? false : await servedByCli();
  const route = resolveRoute({
    href: location.href,
    search: location.search,
    hash: location.hash,
    isCli,
    lastInvite: lastInvite(),
    parseInvite,
  });

  if (route.screen === 'home') {
    render(<HomePage backHref={route.backHref} />);
    return;
  }
  if (route.screen === 'cli') {
    render(<App conn={connectBoard()} />);
    return;
  }
  render(
    <PeerRoot invite={route.invite} appUrl={route.appUrl}>
      {(conn) => <App conn={conn} />}
    </PeerRoot>,
  );
}

void boot();
