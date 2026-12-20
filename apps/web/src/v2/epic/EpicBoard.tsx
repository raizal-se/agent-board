import { v2 } from '@agent-board/model';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BoardConnection } from '../../board/connection';
import { useSession } from '../../peer/useSession';
import { agentsOnBoard, agentWorkByName, allAgentWork } from '../../peer/words';
import { isTypingTarget } from '../canvasZoom';
import { useEpic } from '../state';
import { BriefPage } from '../v5/brief';
import { PlanPage } from '../v5/plan';
import { PresentView } from '../v5/present';
import { BrandMark, V5Icon } from '../v5/shell/icons';
import {
  buildHashRoute,
  callV5Read,
  pageLabel,
  parseHashRoute,
  V5_PAGES,
  type V5Page,
} from '../v5/shell/v5Safe';
import '../v5/shell/shell.css';
import { agentStatusOf } from './agentStatus';
import { ConnectAgentMenu } from './ConnectAgentMenu';
import { ForYou } from './ForYou';
import { InviteMenu } from './InviteMenu';
import { Story } from './Story';
import { Workshop } from './Workshop';
import './epic.css';
import './shared.css';

interface TraceEntry {
  page: V5Page;
  id: string;
}

export function EpicBoard({
  conn,
  me: meOverride,
  initialWorkspace,
}: {
  conn: BoardConnection;
  me?: v2.Actor;
  initialWorkspace?: V5Page | 'tasks';
  /** Legacy v2 props kept optional so untouched v2 test files still typecheck. */
  onOpenTask?: (taskId: string) => void;
  onGoNeed?: (need: v2.NeedItem) => void;
  renderNeedItem?: (need: v2.NeedItem) => ReactNode;
  onOpenAgentRequest?: (item: v2.AgentQueueItem) => void;
  initialBriefOpen?: boolean;
}) {
  const state = useEpic(conn.doc) as v2.WithV5;
  const view = useSession(conn.session);

  const [route, setRoute] = useState<TraceEntry>(() => {
    if (initialWorkspace && initialWorkspace !== 'tasks') return { page: initialWorkspace, id: '' };
    return parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '');
  });
  const [trace, setTrace] = useState<TraceEntry[]>([]);
  const [compact, setCompact] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [forYouOpen, setForYouOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [connectAgentOpen, setConnectAgentOpen] = useState(false);

  const agents = useMemo(() => (conn.session ? agentsOnBoard(view) : []), [conn.session, view]);
  const agentWork = useMemo(() => allAgentWork(view), [view]);

  // Unknown viewer stays read-only (null) so writes are never attributed to someone else.
  const actor = useMemo<v2.Actor | null>(() => {
    if (meOverride) return meOverride;
    if (view.me) {
      const personRecord = state.people.find((p) => p.name === view.me!.name);
      return {
        person: view.me.name,
        side: view.me.side,
        hasAgent: personRecord?.agent ?? view.me.side !== 'sales',
      };
    }
    return null;
  }, [meOverride, view.me, state.people]);

  const actorName = actor?.person ?? '';

  // Re-derive every 30 s so "working" ends 5 minutes after the agent's last activity.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const agentStatus = useMemo(
    () =>
      agentStatusOf({
        person: actorName,
        agents,
        working: agentWorkByName(view).get(actorName)?.working,
        state,
        now,
      }),
    [actorName, agents, view, state, now],
  );
  const briefRequest = actor
    ? v2.agentQueue(state, actor.person).find(
        (item) => item.thread === 'epic' && item.text.startsWith(v2.BRIEF_REQUEST),
      )
    : undefined;
  const processing =
    !!briefRequest &&
    (agentWork.taken.includes(briefRequest.id) || !!agentWork.working[briefRequest.id]);

  const onlinePeople = useMemo<string[]>(() => {
    if (view.peer) {
      const names = [view.peer.me.name];
      for (const o of view.peer.online) {
        if (!names.includes(o.name)) names.push(o.name);
      }
      return names;
    }
    return actor ? [actor.person] : [];
  }, [view.peer, actor]);

  const forYouRows = useMemo(
    () => (actorName ? callV5Read(() => v2.forYou(state, actorName), []) : []),
    [state, actorName],
  );

  const navigate = useCallback((nextPage: V5Page, nextId = '') => {
    const cleanId = nextPage === 'story' ? '' : nextId;
    setPresenting(false);
    setNavOpen(false);
    setRoute((prev) => {
      if (prev.page === nextPage && prev.id === cleanId) return prev;
      setTrace((t) => [...t.slice(-19), prev]);
      return { page: nextPage, id: cleanId };
    });
    try {
      const targetHash = buildHashRoute(nextPage, cleanId);
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    } catch {
      // Ignore history errors in restricted environments.
    }
  }, []);

  const goBack = useCallback(() => {
    setPresenting(false);
    if (trace.length > 0) {
      const prev = trace[trace.length - 1]!;
      setTrace((t) => t.slice(0, -1));
      setRoute(prev);
      try {
        window.history.replaceState(null, '', buildHashRoute(prev.page, prev.id));
      } catch {
        // Ignore history errors.
      }
      return;
    }
    if (route.page !== 'story') {
      navigate('story');
    }
  }, [trace, route.page, navigate]);

  // Keep in sync with browser back/forward or hash links inside sibling views.
  useEffect(() => {
    const onHashChange = () => {
      setPresenting(false);
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Alt+1..Alt+4 switch between Story, Workshop, Brief, Plan (prototype Q16).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || isTypingTarget(e.target)) return;
      const idx = Number(e.key) - 1;
      const target = V5_PAGES[idx];
      if (target) {
        e.preventDefault();
        navigate(target.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const canGoBack = trace.length > 0 || route.page !== 'story';
  const epicTitle = state.epic?.title || 'Agent Board';

  const shellClass = [
    'v5-shell',
    compact ? 'is-compact' : '',
    navOpen ? 'is-nav-open' : '',
    presenting ? 'is-presenting' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClass} data-testid="epic" data-page={route.page}>
      {!presenting && (
        <>
          <aside className="v5-rail" aria-label="Primary navigation" data-testid="v5-sidebar">
            <div className="v5-brand">
              <a className="v5-brand-link" href="?home" data-testid="home-link" title="Home">
                <BrandMark />
                <b>Agent Board</b>
              </a>
              <button
                type="button"
                className="v5-rail-toggle"
                aria-label={compact ? 'Expand navigation' : 'Collapse navigation'}
                title={compact ? 'Expand navigation' : 'Collapse navigation'}
                onClick={() => setCompact((c) => !c)}
              >
                <V5Icon name="panel" size={18} />
              </button>
            </div>

            <nav className="v5-rail-items" aria-label="Epic workspaces">
              {V5_PAGES.map((item) => {
                const active = route.page === item.id;
                return (
                  <a
                    key={item.id}
                    href={buildHashRoute(item.id)}
                    className="v5-rail-item"
                    data-testid={`nav-${item.id}`}
                    aria-current={active ? 'page' : undefined}
                    title={item.label}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.id);
                    }}
                  >
                    <V5Icon name={item.id} size={18} />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </aside>

          {navOpen && (
            <button
              type="button"
              className="v5-nav-backdrop"
              aria-label="Close navigation"
              onClick={() => setNavOpen(false)}
            />
          )}

          <header className="v5-top" data-testid="epic-topbar">
            <button
              type="button"
              className="v5-top-btn v5-mobile-menu-btn"
              aria-label="Navigation"
              onClick={() => setNavOpen((o) => !o)}
            >
              <V5Icon name="menu" size={18} />
            </button>

            <button
              type="button"
              className="v5-top-btn"
              data-testid="v5-back-button"
              aria-label="Back"
              disabled={!canGoBack}
              onClick={goBack}
            >
              <V5Icon name="back" size={18} />
            </button>

            <span className="v5-epic-title" data-testid="epic-title">
              {epicTitle}
            </span>
            <span className="v5-crumb">
              <V5Icon name="right" size={15} />
              {pageLabel(route.page)}
            </span>

            <div className="v5-spacer" />

            <button
              type="button"
              className="v5-top-btn"
              data-testid="for-you-button"
              onClick={() => setForYouOpen(true)}
            >
              <V5Icon name="inbox" size={18} />
              <span>For you</span>
              {forYouRows.length > 0 && (
                <b className="v5-count-badge" data-testid="for-you-count">
                  {forYouRows.length}
                </b>
              )}
            </button>

            <ConnectAgentMenu
              session={conn.session}
              me={actor}
              epicTitle={epicTitle}
              className="v5-top-btn"
              status={actor?.hasAgent ? agentStatus : undefined}
              open={connectAgentOpen}
              onOpenChange={setConnectAgentOpen}
            />

            {conn.session && <InviteMenu session={conn.session} />}

            {onlinePeople.length > 0 && (
              <div className="v5-top-people" aria-label="People here">
                {onlinePeople.map((name) => (
                  <span key={name} className="v5-avatar" title={name}>
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </div>
            )}
          </header>
        </>
      )}

      <main className="v5-view" data-testid="v5-view">
        {presenting ? (
          <PresentView
            doc={conn.doc}
            state={state}
            actor={actorName}
            onClose={() => setPresenting(false)}
          />
        ) : route.page === 'story' ? (
          <Story
            doc={conn.doc}
            state={state}
            actor={actorName}
            agentStatus={agentStatus}
            onConnect={() => setConnectAgentOpen(true)}
            onNavigate={navigate}
          />
        ) : route.page === 'workshop' ? (
          <Workshop
            doc={conn.doc}
            state={state}
            actor={actor}
            agentStatus={agentStatus}
            pending={!!briefRequest}
            processing={processing}
            onConnect={() => setConnectAgentOpen(true)}
            onNavigate={navigate}
          />
        ) : route.page === 'brief' ? (
          <BriefPage
            doc={conn.doc}
            state={state}
            actor={actorName}
            onPresent={() => setPresenting(true)}
            initialSection={route.id || undefined}
            onOpenWorkshop={() => navigate('workshop')}
            onOpenPlan={(id) => navigate('plan', id ?? '')}
          />
        ) : (
          <PlanPage doc={conn.doc} state={state} actor={actorName} />
        )}
      </main>

      {forYouOpen && (
        <ForYou
          state={state}
          actor={actorName}
          rows={forYouRows}
          onNavigate={navigate}
          onClose={() => setForYouOpen(false)}
        />
      )}
    </div>
  );
}
