import { v2 } from '@agent-board/model';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type * as Y from 'yjs';
import { PlanCard } from './PlanCard';
import { PlanInspector } from './PlanInspector';
import {
  CARD_WIDTH,
  STATUS_TONE,
  blockersForPart,
  buildPlanGraph,
  edgePath,
  itemCode,
  roleLabel,
  type DimensionMapNode,
} from './planModel';
import './plan.css';

export interface PlanPageProps {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string | null;
  onOpenSection?: (sectionId: v2.SectionId) => void;
  onOpenWorkshop?: () => void;
  onOpenHistory?: () => void;
  initialFocus?: string;
}

interface ViewTransform {
  x: number;
  y: number;
  z: number;
}

interface DragState {
  pan?: boolean;
  k?: string;
  x0: number;
  y0: number;
  start: readonly [number, number];
  moved: boolean;
}

export function PlanPage({
  doc,
  state,
  actor,
  onOpenSection,
  onOpenWorkshop,
  onOpenHistory,
  initialFocus,
}: PlanPageProps) {
  const v5 = v2.v5State(state);
  const hasBrief = v5.brief.version > 0;
  const actorRole = actor ? v2.roleOf(state, actor) : null;
  const side: 'product' | 'engineering' | null =
    actorRole === 'product' || actorRole === 'engineering' ? actorRole : null;

  const graph = useMemo(() => (hasBrief ? buildPlanGraph(state) : null), [hasBrief, state]);

  const [positions, setPositions] = useState<Record<string, readonly [number, number]>>({});
  const [undoLayout, setUndoLayout] = useState<Record<string, readonly [number, number]> | null>(
    null,
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [focus, setFocus] = useState<string>(initialFocus || '');
  const [panelKey, setPanelKey] = useState<string>(initialFocus || '');
  const [fullWidth, setFullWidth] = useState<boolean>(false);
  const [filterBlockers, setFilterBlockers] = useState<boolean>(false);
  const [view, setView] = useState<ViewTransform>({ x: 24, y: 24, z: 0.75 });
  const [grabbing, setGrabbing] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');
  const [cardHeights, setCardHeights] = useState<Record<string, number>>({});

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Record<string, HTMLElement | null>>({});
  const pointsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<DragState | null>(null);
  const pinchRef = useRef<number>(0);
  const fittedOnceRef = useRef<boolean>(false);
  const viewRef = useRef<ViewTransform>(view);
  viewRef.current = view;

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const posOf = useCallback(
    (k: string): readonly [number, number] => {
      if (positions[k]) return positions[k];
      const n = graph?.nodes[k];
      return n ? [n.x, n.y] : [0, 0];
    },
    [positions, graph],
  );

  // Measure card heights after layout so Bezier edges anchor to actual card centres.
  useLayoutEffect(() => {
    if (!graph) return;
    const next: Record<string, number> = {};
    let changed = false;
    for (const k of graph.keys) {
      const h = cardElsRef.current[k]?.offsetHeight || 160;
      next[k] = h;
      if (cardHeights[k] !== h) changed = true;
    }
    if (changed) setCardHeights(next);
  });

  const fit = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || !graph || graph.keys.length === 0) return;
    const w2 = stage.clientWidth;
    const h2 = stage.clientHeight;
    if (!w2 || !h2) return;
    const xs = graph.keys.map((k) => posOf(k)[0]);
    const ys = graph.keys.map((k) => posOf(k)[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...graph.keys.map((k) => posOf(k)[0] + CARD_WIDTH));
    const maxY = Math.max(
      ...graph.keys.map((k) => posOf(k)[1] + (cardElsRef.current[k]?.offsetHeight || 180)),
    );
    const contentW = Math.max(1, maxX - minX);
    const contentH = Math.max(1, maxY - minY);
    const z = Math.max(0.45, Math.min(1.0, (w2 - 48) / contentW, (h2 - 90) / contentH));
    setView({
      x: Math.max(20, (w2 - contentW * z) / 2) - minX * z,
      y: Math.max(20, (h2 - 56 - contentH * z) / 2) - minY * z,
      z,
    });
  }, [graph, posOf]);

  useEffect(() => {
    if (hasBrief && graph && !fittedOnceRef.current) {
      fittedOnceRef.current = true;
      fit();
    }
  }, [hasBrief, graph, fit]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const stage = stageRef.current;
    const anchorX = cx ?? (stage ? stage.clientWidth / 2 : 400);
    const anchorY = cy ?? (stage ? stage.clientHeight / 2 : 300);
    setView((prev) => {
      const z = Math.min(2, Math.max(0.25, prev.z * factor));
      return {
        x: anchorX - ((anchorX - prev.x) * z) / prev.z,
        y: anchorY - ((anchorY - prev.y) * z) / prev.z,
        z,
      };
    });
  }, []);

  const centerOn = useCallback(
    (k: string) => {
      const stage = stageRef.current;
      if (!stage || !graph?.nodes[k]) return;
      const [x, y] = posOf(k);
      const z = Math.max(viewRef.current.z, 0.72);
      setView({
        x: stage.clientWidth / 2 - (x + CARD_WIDTH / 2) * z,
        y: stage.clientHeight / 2 - (y + 90) * z,
        z,
      });
    },
    [graph, posOf],
  );

  // Wheel zoom with passive: false so browser page zoom doesn't hijack it.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const rect = stage.getBoundingClientRect();
      zoomAt(
        Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.002)),
        ev.clientX - rect.left,
        ev.clientY - rect.top,
      );
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [zoomAt, hasBrief]);

  const openPanel = useCallback(
    (k: string, wide = false) => {
      setPanelKey(k);
      setFullWidth(wide);
      if (graph?.nodes[k]) setFocus(k);
    },
    [graph],
  );

  const closePanel = useCallback(() => {
    setPanelKey('');
    setFullWidth(false);
  }, []);

  // Escape closes side panel.
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && panelKey) {
        ev.preventDefault();
        closePanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelKey, closePanel]);

  const handlePointerDown = (ev: ReactPointerEvent<HTMLDivElement>) => {
    const target = ev.target as HTMLElement;
    if (ev.button > 0 || target.closest('.v5-plan-tools,button,input,select,textarea,label,a')) {
      return;
    }
    const stage = stageRef.current;
    stage?.setPointerCapture?.(ev.pointerId);
    pointsRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

    if (pointsRef.current.size === 2) {
      const pts = [...pointsRef.current.values()];
      const a = pts[0];
      const b = pts[1];
      if (a && b) {
        pinchRef.current = Math.hypot(a.x - b.x, a.y - b.y);
      }
      dragRef.current = null;
      return;
    }

    const nodeEl = target.closest<HTMLElement>('[data-node]');
    if (nodeEl?.dataset.node) {
      const k = nodeEl.dataset.node;
      dragRef.current = {
        k,
        x0: ev.clientX,
        y0: ev.clientY,
        start: posOf(k),
        moved: false,
      };
    } else {
      dragRef.current = { pan: true, x0: ev.clientX, y0: ev.clientY, start: [0, 0], moved: false };
    }
    setGrabbing(true);
  };

  const handlePointerMove = (ev: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointsRef.current.get(ev.pointerId);
    if (!p) return;
    const dx = ev.clientX - p.x;
    const dy = ev.clientY - p.y;
    p.x = ev.clientX;
    p.y = ev.clientY;

    if (pointsRef.current.size === 2) {
      const pts = [...pointsRef.current.values()];
      const a = pts[0];
      const b = pts[1];
      if (a && b) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const rect = stageRef.current?.getBoundingClientRect();
        if (pinchRef.current && rect) {
          zoomAt(
            dist / pinchRef.current,
            (a.x + b.x) / 2 - rect.left,
            (a.y + b.y) / 2 - rect.top,
          );
        }
        pinchRef.current = dist;
      }
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    if (drag.pan) {
      setView((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
    } else if (drag.k) {
      const tx = ev.clientX - drag.x0;
      const ty = ev.clientY - drag.y0;
      if (!drag.moved && Math.hypot(tx, ty) < 5) return;
      drag.moved = true;
      const z = viewRef.current.z;
      const key = drag.k;
      const nextPos: [number, number] = [
        Math.round(drag.start[0] + tx / z),
        Math.round(drag.start[1] + ty / z),
      ];
      setPositions((prev) => ({ ...prev, [key]: nextPos }));
    }
  };

  const handlePointerRelease = (ev: ReactPointerEvent<HTMLDivElement>) => {
    pointsRef.current.delete(ev.pointerId);
    if (pointsRef.current.size > 0) return;
    const drag = dragRef.current;
    if (drag?.k && !drag.moved) {
      setFocus(drag.k);
    }
    if (drag?.moved) {
      setUndoLayout(null);
    }
    dragRef.current = null;
    pinchRef.current = 0;
    setGrabbing(false);
  };

  const handleStageDoubleClick = (ev: ReactMouseEvent<HTMLDivElement>) => {
    const target = ev.target as HTMLElement;
    const nodeEl = target.closest<HTMLElement>('[data-node]');
    if (nodeEl?.dataset.node && !target.closest('button,input,label')) {
      openPanel(nodeEl.dataset.node, true);
    }
  };

  const handleStageKeyDown = (ev: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = ev.target as HTMLElement;
    if (target.closest('input,textarea,select') || ev.metaKey || ev.ctrlKey) return;
    const key = ev.key.toLowerCase();
    if (key === 'f') fit();
    else if (key === '+' || key === '=') zoomAt(1.2);
    else if (key === '-') zoomAt(1 / 1.2);
    else if (key === '0') zoomAt(1 / viewRef.current.z);
    else return;
    ev.preventDefault();
  };

  const handleAgreePlan = () => {
    if (!actor || !side) return;
    const agreed = v2.agreePlan(doc, { side, person: actor });
    if (agreed.length > 0) {
      setToast(`${roleLabel(side)} agreement recorded (${agreed.length} dimensions).`);
    } else {
      setToast('Nothing to agree right now.');
    }
  };

  const handleAgreePart = (partId: v2.PartId) => {
    if (!actor || !side) return;
    const ok = v2.agreePart(doc, { part: partId, side, person: actor });
    const title = v2.PLAN_PARTS.find((p) => p.id === partId)?.title ?? partId;
    if (ok) {
      setToast(`${roleLabel(side)} agreed ${title}.`);
    } else {
      const check = v2.canAgreePart(state, partId, side);
      setToast(check.reason || `Cannot agree ${title} yet.`);
    }
  };

  const handleAnswerItem = (threadId: string, answer: string, rejected: string[]) => {
    if (!actor) return;
    if (v2.answerQuestion(doc, { thread: threadId, answer, rejected, by: actor })) {
      setToast(`Answered: ${answer}`);
    }
  };

  const handleAssumeItem = (threadId: string, text: string, owner: string) => {
    if (!actor) return;
    if (v2.assumeQuestion(doc, { thread: threadId, text, owner, by: actor })) {
      setToast(`Assumed (owner: ${owner})`);
    }
  };

  const handleAutoLayout = () => {
    setUndoLayout({ ...positions });
    setPositions({});
    setToast('Auto layout applied');
  };

  const handleUndoLayout = () => {
    if (!undoLayout) return;
    setPositions(undoLayout);
    setUndoLayout(null);
  };

  const handleToggleBlockers = () => {
    setFilterBlockers((prev) => {
      const next = !prev;
      if (next) openPanel('issues');
      else if (panelKey === 'issues') closePanel();
      return next;
    });
  };

  if (!hasBrief || !graph) {
    return (
      <div className="v5-plan" data-testid="plan-empty">
        <section className="v5-plan-start">
          <div className="v5-plan-eyebrow">{state.epic?.title || 'Agent Board'}</div>
          <h1>Plan</h1>
          <p>
            Generate a Brief in Workshop to bring the Plan Contract, decisions and unclear items
            into the Plan.
          </p>
          {onOpenWorkshop && (
            <button type="button" className="v5-plan-btn primary" onClick={onOpenWorkshop}>
              Start in Workshop
            </button>
          )}
        </section>
      </div>
    );
  }

  const blockers = graph.items.filter((it) => it.status === 'Blocks');
  const blockingIds = new Set(blockers.map((b) => b.id));

  const dimNodes = v2.PLAN_PARTS.map((p) => graph.nodes[p.id] as DimensionMapNode);
  const unagreedDims = dimNodes.filter((d) => d.status !== 'Agreed');
  const checksForSide = side
    ? unagreedDims.map((d) => ({
        dim: d,
        signed: Boolean(d.partStatus[side]),
        check: v2.canAgreePart(state, d.part.id, side),
      }))
    : [];
  // Dimensions this side still has to sign, and which of those it can sign now.
  const pendingForSide = checksForSide.filter((c) => !c.signed);
  const eligibleForSide = pendingForSide.filter((c) => c.check.ok);
  const heldForSide = pendingForSide.filter((c) => !c.check.ok);
  const alreadySignedAll = side !== null && unagreedDims.length > 0 && pendingForSide.length === 0;
  // What holds the rest: blocking items (Q#) and cited Brief sections not yet Confirmed (§n).
  const heldBy: string[] = [];
  for (const c of heldForSide) {
    for (const b of blockersForPart(graph.items, c.dim.part.id)) {
      const code = itemCode(b);
      if (!heldBy.includes(code)) heldBy.push(code);
    }
    for (const sid of c.dim.part.cites) {
      const def = v2.BRIEF_SECTIONS.find((d) => d.id === sid);
      if (!def || def.owner === null || v2.sectionStatus(state, sid) === 'Confirmed') continue;
      const code = `§${def.n}`;
      if (!heldBy.includes(code)) heldBy.push(code);
    }
  }

  const renderAgreeHeaderControl = () => {
    if (graph.overallStatus === 'Agreed') return null;
    if (!side) {
      return (
        <span className="v5-plan-reason" data-testid="plan-agree-role-note">
          Product and Engineering agree the Plan
        </span>
      );
    }
    if (alreadySignedAll) {
      const other = side === 'product' ? 'Engineering' : 'Product';
      return (
        <span className="v5-plan-reason" data-testid="plan-waiting-other">
          {roleLabel(side)} agreed · waiting on {other}
        </span>
      );
    }
    if (eligibleForSide.length === 0) {
      const why =
        blockers.length > 0
          ? `Resolve ${blockers.map((b) => itemCode(b)).join(', ')} first.`
          : heldForSide[0]?.check.reason || 'Confirm cited Brief sections first.';
      return (
        <>
          <button
            type="button"
            className="v5-plan-btn primary"
            data-testid="agree-plan-button"
            disabled
            title={why}
          >
            Agree as {roleLabel(side)}
          </button>
          <span className="v5-plan-reason" data-testid="plan-agree-reason">
            {why}
          </span>
        </>
      );
    }
    if (heldForSide.length > 0) {
      const held = `${heldForSide.length} held by ${heldBy.join(', ')}`;
      return (
        <>
          <button
            type="button"
            className="v5-plan-btn primary"
            data-testid="agree-plan-button"
            onClick={handleAgreePlan}
            title={`Agrees the ${eligibleForSide.length} dimensions you can agree now.`}
          >
            Agree {eligibleForSide.length} of {pendingForSide.length} as {roleLabel(side)}
          </button>
          <span className="v5-plan-reason" data-testid="plan-agree-held">
            {held}
          </span>
        </>
      );
    }
    return (
      <button
        type="button"
        className="v5-plan-btn primary"
        data-testid="agree-plan-button"
        onClick={handleAgreePlan}
      >
        Agree as {roleLabel(side)}
      </button>
    );
  };

  // Focus ancestor chain for highlighting connected edges.
  const focusPath = new Set<string>();
  let cur: string | null = focus || null;
  while (cur) {
    const curNode = graph.nodes[cur];
    if (!curNode) break;
    focusPath.add(cur);
    cur = curNode.parent;
  }

  const plannerClass = [
    'v5-plan-planner',
    panelKey ? 'has-panel' : '',
    panelKey && fullWidth ? 'wide' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="v5-plan" data-testid="plan-page">
      <div className={plannerClass}>
        <header className="v5-plan-hd">
          <div>
            <div className="v5-plan-eyebrow" data-testid="plan-brief-label">
              {state.epic?.title || 'Epic'} · Plan Contract · Brief v{graph.briefVersion}
            </div>
            <div className="v5-plan-hd-title-row">
              <h1>Plan</h1>
              <span
                className="v5-plan-chip"
                data-testid="plan-overall-status"
                data-tone={STATUS_TONE[graph.overallStatus]}
              >
                {graph.overallStatus}
              </span>
            </div>
            {graph.nodes.plan?.text && (
              <p className="v5-plan-muted v5-plan-sub">{graph.nodes.plan.text}</p>
            )}
          </div>
          <div className="v5-plan-hd-actions">
            {renderAgreeHeaderControl()}
            <button
              type="button"
              className="v5-plan-btn"
              data-testid="plan-blockers-toggle"
              aria-pressed={filterBlockers}
              onClick={handleToggleBlockers}
            >
              {filterBlockers ? 'Show all' : 'Blockers'}{' '}
              <b className="v5-plan-count">{blockers.length}</b>
            </button>
            {onOpenHistory && (
              <button type="button" className="v5-plan-btn" onClick={onOpenHistory}>
                History
              </button>
            )}
          </div>
        </header>

        <div
          ref={stageRef}
          className={`v5-plan-stage v5-plan-dots ${grabbing ? 'grabbing' : ''}`}
          tabIndex={0}
          aria-label="Plan canvas. Drag cards to arrange, drag empty space to pan, wheel or pinch to zoom, F to fit."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerRelease}
          onPointerCancel={handlePointerRelease}
          onDoubleClick={handleStageDoubleClick}
          onKeyDown={handleStageKeyDown}
        >
          <div
            className={`v5-plan-world ${view.z < 0.55 ? 'far' : ''}`}
            style={{
              width: `${graph.world.width}px`,
              height: `${graph.world.height}px`,
              transform: `translate(${view.x}px,${view.y}px) scale(${view.z})`,
            }}
          >
            <svg
              className="v5-plan-edges"
              width={graph.world.width}
              height={graph.world.height}
              aria-hidden="true"
            >
              {graph.keys.map((k) => {
                const node = graph.nodes[k];
                const parentId = node?.parent;
                if (!node || !parentId || !graph.nodes[parentId]) return null;
                const d = edgePath(
                  posOf(parentId),
                  posOf(k),
                  cardHeights[parentId] || 160,
                  cardHeights[k] || 160,
                );
                const risky = node.status === 'Blocks' || node.status === 'Changed';
                const on = focusPath.has(k);
                return (
                  <path
                    key={k}
                    d={d}
                    className={`${risky ? 'risky' : ''} ${on ? 'on' : ''}`.trim()}
                  />
                );
              })}
            </svg>

            {graph.keys.map((k) => {
              const node = graph.nodes[k];
              if (!node) return null;
              const isHit =
                blockingIds.has(k) ||
                (node.nodeType === 'dimension' &&
                  blockersForPart(graph.items, node.part.id).length > 0);
              const childrenIds = graph.keys.filter((c) => graph.nodes[c]?.parent === k);

              return (
                <PlanCard
                  key={k}
                  state={state}
                  graph={graph}
                  node={node}
                  position={posOf(k)}
                  actorRole={actorRole}
                  focused={focus === k}
                  dimmed={filterBlockers && !isHit}
                  expanded={Boolean(expanded[k])}
                  childrenIds={childrenIds}
                  cardRef={(el) => {
                    cardElsRef.current[k] = el;
                  }}
                  onOpen={openPanel}
                  onToggleExpand={(id) => {
                    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
                    setFocus(id);
                  }}
                  onAgreePart={handleAgreePart}
                  onOpenSection={onOpenSection}
                />
              );
            })}
          </div>

          <div className="v5-plan-tools" role="toolbar" aria-label="Canvas">
            <button
              type="button"
              className="v5-plan-btn quiet"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => zoomAt(1 / 1.2)}
            >
              −
            </button>
            <button
              type="button"
              className="v5-plan-btn quiet zoom"
              title="Reset zoom"
              onClick={() => zoomAt(1 / view.z)}
            >
              {Math.round(view.z * 100)}%
            </button>
            <button
              type="button"
              className="v5-plan-btn quiet"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => zoomAt(1.2)}
            >
              +
            </button>
            <button
              type="button"
              className="v5-plan-btn quiet"
              aria-label="Fit map"
              title="Fit map (F)"
              onClick={fit}
            >
              ⤢
            </button>
            <span className="v5-plan-sep" />
            <button type="button" className="v5-plan-btn quiet" onClick={handleAutoLayout}>
              Auto layout
            </button>
            {undoLayout && (
              <button type="button" className="v5-plan-btn quiet" onClick={handleUndoLayout}>
                Undo
              </button>
            )}
          </div>

          <p className="v5-plan-hint">Double-click a card for full width</p>

          {toast && (
            <div className="v5-plan-toast" role="status" aria-live="polite" data-testid="plan-toast">
              {toast}
            </div>
          )}
        </div>

        {panelKey && (
          <PlanInspector
            state={state}
            graph={graph}
            panelKey={panelKey}
            fullWidth={fullWidth}
            actor={actor}
            actorRole={actorRole}
            onClose={closePanel}
            onToggleFullWidth={() => setFullWidth((prev) => !prev)}
            onSelectNode={(id) => openPanel(id, fullWidth)}
            onTraceNode={(id) => {
              setFilterBlockers(false);
              openPanel(id, false);
              centerOn(id);
            }}
            onAgreePart={handleAgreePart}
            onAnswerItem={handleAnswerItem}
            onAssumeItem={handleAssumeItem}
            onOpenSection={onOpenSection}
          />
        )}
      </div>
    </div>
  );
}
