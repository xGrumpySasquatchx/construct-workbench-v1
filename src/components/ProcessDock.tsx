import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  STAGES,
  STATUS_LABEL,
  TAB_LABEL,
  TAB_TIP,
  actualsFromLot,
  bottleneck,
  buildTracker,
  chainSchedule,
  cloneStages,
  computeStage,
  fmtDate,
  fmtDays,
  occupancyByStage,
  parseIsoDate,
  parseNumber,
  programDuration,
  remainingTargets,
  weeksToClear,
  type PepTab,
  type Stage,
} from '../model/process';
import { lotsFromWork, workStatusLabel, workerName, type PanelWork, type WorkStatus } from '../model/work';

const TABS: PepTab[] = ['assignment', 'matrix', 'tracker', 'capacity'];
const HEIGHT_KEY = 'protein-chain-workbench-v3-process';
const SIZE_KEY = 'construct-workbench-v1-process-size';
const HEIGHT_DEFAULT = 300;
const DOCK_TITLE = 'Process Matrix & Time Estimator';
const POPOUT_NAME = 'construct-workbench-process-dock';

type DockSize = 'folded' | 'normal' | 'expanded';

function loadSize(): DockSize {
  try {
    const raw = localStorage.getItem(SIZE_KEY);
    if (raw === 'folded' || raw === 'normal' || raw === 'expanded') return raw;
  } catch {
    /* private mode */
  }
  return 'normal';
}

function copyDocumentStyles(source: Document, target: Document) {
  const theme = source.documentElement.getAttribute('data-theme');
  if (theme) target.documentElement.setAttribute('data-theme', theme);
  else target.documentElement.removeAttribute('data-theme');

  const seen = new Set<string>();
  for (const node of source.head.querySelectorAll('link[rel="stylesheet"], style')) {
    const clone = node.cloneNode(true) as HTMLElement;
    const key =
      clone.tagName === 'LINK'
        ? `link:${(clone as HTMLLinkElement).href}`
        : `style:${clone.textContent?.slice(0, 120) ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    target.head.appendChild(clone);
  }

  for (const sheet of Array.from(source.styleSheets)) {
    const href = sheet.href;
    if (href) {
      if (seen.has(`link:${href}`)) continue;
      const link = target.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      target.head.appendChild(link);
      seen.add(`link:${href}`);
      continue;
    }
    try {
      const css = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      if (!css) continue;
      const key = `style:${css.slice(0, 120)}`;
      if (seen.has(key)) continue;
      const style = target.createElement('style');
      style.textContent = css;
      target.head.appendChild(style);
      seen.add(key);
    } catch {
      /* cross-origin sheet without a usable href */
    }
  }
}

const COLUMN: { status: WorkStatus; title: string; empty: string }[] = [
  { status: 'assigned', title: 'Picked up', empty: 'No one has picked up a panel.' },
  { status: 'paused', title: 'Paused', empty: 'Nothing is paused.' },
  { status: 'done', title: 'Completed', empty: 'Nothing is completed.' },
];

function loadHeight(): number {
  try {
    const n = Number(localStorage.getItem(HEIGHT_KEY));
    if (n >= 180 && n <= 640) return n;
  } catch {
    /* private mode */
  }
  return HEIGHT_DEFAULT;
}

export function ProcessDock({
  work,
  workerId,
  onOpen,
  onPickUp,
  onPause,
  onDone,
  onStage,
}: {
  work: PanelWork[];
  workerId: string;
  onOpen: (requestId: string) => void;
  onPickUp: (requestId: string) => void;
  onPause: (requestId: string) => void;
  onDone: (requestId: string) => void;
  onStage: (requestId: string, stageId: number) => void;
}) {
  const [tab, setTab] = useState<PepTab>('assignment');
  const [size, setSize] = useState<DockSize>(loadSize);
  const [height, setHeight] = useState(loadHeight);
  const [stages, setStages] = useState(() => cloneStages());
  const [rework, setRework] = useState<Record<string, Record<number, string>>>({});
  const [targetOverride, setTargetOverride] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [popped, setPopped] = useState(false);
  const [popMount, setPopMount] = useState<HTMLElement | null>(null);
  const popWindowRef = useRef<Window | null>(null);
  const open = size !== 'folded';
  const expanded = size === 'expanded';

  useEffect(() => {
    try {
      localStorage.setItem(HEIGHT_KEY, String(height));
    } catch {
      /* private mode or quota */
    }
  }, [height]);

  useEffect(() => {
    try {
      localStorage.setItem(SIZE_KEY, size);
    } catch {
      /* private mode or quota */
    }
  }, [size]);

  function expandDock() {
    setSize((current) => (current === 'folded' ? 'normal' : 'expanded'));
  }

  function contractDock() {
    setSize((current) => (current === 'expanded' ? 'normal' : 'folded'));
  }

  useEffect(() => {
    return () => {
      const win = popWindowRef.current;
      if (win && !win.closed) win.close();
      popWindowRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!popped) return;
    const id = window.setInterval(() => {
      const win = popWindowRef.current;
      if (!win || win.closed) {
        popWindowRef.current = null;
        setPopMount(null);
        setPopped(false);
      }
    }, 400);
    return () => window.clearInterval(id);
  }, [popped]);

  function dockBack() {
    const win = popWindowRef.current;
    popWindowRef.current = null;
    setPopMount(null);
    setPopped(false);
    if (win && !win.closed) win.close();
  }

  function popOut() {
    const existing = popWindowRef.current;
    if (existing && !existing.closed) {
      existing.focus();
      return;
    }

    const win = window.open(
      '',
      POPOUT_NAME,
      'popup=yes,width=1180,height=760,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes',
    );
    if (!win) return;

    win.document.open();
    win.document.write('<!doctype html><html><head><meta charset="UTF-8" /></head><body></body></html>');
    win.document.close();
    win.document.title = DOCK_TITLE;
    copyDocumentStyles(document, win.document);
    win.document.body.style.margin = '0';
    win.document.body.style.background = 'var(--paper)';
    win.document.body.style.color = 'var(--ink)';
    win.document.body.style.overflow = 'hidden';
    win.document.body.style.height = '100%';
    win.document.documentElement.style.height = '100%';

    const mount = win.document.createElement('div');
    mount.id = 'process-dock-popout';
    mount.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;padding:8px;box-sizing:border-box;';
    win.document.body.appendChild(mount);

    popWindowRef.current = win;
    setPopMount(mount);
    setPopped(true);
    setSize((current) => (current === 'folded' ? 'normal' : current));
    win.focus();
  }

  const lots = useMemo(() => lotsFromWork(work), [work]);
  const occupancy = useMemo(() => occupancyByStage(lots), [lots]);
  const remaining = useMemo(() => remainingTargets(lots), [lots]);
  const picked = work.filter((item) => item.status === 'assigned').length;
  const paused = work.filter((item) => item.status === 'paused').length;
  const done = work.filter((item) => item.status === 'done').length;
  const selected = work.find((item) => item.requestId === selectedId) ?? work[0];
  const selectedLot = lots.find((lot) => lot.id === selected?.requestId);
  const startKey = selected?.pickedUpAt || '2026-09-01';
  const start = useMemo(() => parseIsoDate(startKey) ?? new Date(2026, 8, 1), [startKey]);
  const baseline = useMemo(() => chainSchedule(stages, start), [stages, start]);
  const actuals = useMemo(
    () => (selectedLot ? actualsFromLot(selectedLot, stages, rework[selectedLot.id] ?? {}) : {}),
    [selectedLot, stages, rework],
  );
  const tracker = useMemo(
    () => (selectedLot ? buildTracker(stages, actuals, baseline, start) : []),
    [selectedLot, stages, actuals, baseline, start],
  );
  const neck = bottleneck(stages);
  const lead = programDuration(stages);
  const last = tracker[tracker.length - 1];
  const targets = targetOverride ?? remaining;

  const startResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const dock = event.currentTarget.closest('.process-dock');
    const measured = dock instanceof HTMLElement ? dock.getBoundingClientRect().height : height;
    const startY = event.clientY;
    const startH = Math.min(640, Math.max(180, Math.round(measured)));
    if (expanded) {
      setSize('normal');
      setHeight(startH);
    }
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    const move = (ev: PointerEvent) => {
      setHeight(Math.min(640, Math.max(180, Math.round(startH + (startY - ev.clientY)))));
    };
    const up = () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  function patchStage(id: number, patch: Partial<Stage>) {
    setStages((prev) => prev.map((stage) => (stage.id === id ? { ...stage, ...patch } : stage)));
  }

  function patchRework(stageId: number, delay: string) {
    if (!selected) return;
    setRework((prev) => ({
      ...prev,
      [selected.requestId]: { ...prev[selected.requestId], [stageId]: delay },
    }));
  }

  function choose(requestId: string) {
    setSelectedId(requestId);
    onOpen(requestId);
  }

  const panel = (
    <section
      className={`process-dock${open || popped ? '' : ' is-folded'}${expanded && !popped ? ' is-expanded' : ''}${popped ? ' is-popped' : ''}`}
      style={!popped && open && !expanded ? { height } : undefined}
      aria-label={DOCK_TITLE}
      aria-expanded={open || popped}
    >
      {open && !popped ? (
        <button
          type="button"
          className="process-grip"
          aria-label="Resize process panel"
          title="Drag to give the process panel more room. Double-click to reset."
          onPointerDown={startResize}
          onDoubleClick={() => {
            setSize('normal');
            setHeight(HEIGHT_DEFAULT);
          }}
        />
      ) : null}
      <div
        className="panel-h"
        onClick={!open && !popped ? () => setSize('normal') : undefined}
        title={!open && !popped ? 'Expand Process Matrix & Time Estimator' : undefined}
      >
        <h2>{DOCK_TITLE}</h2>
        <div className="panel-h-act">
          <span className="sm">
            {picked} picked up · {paused} paused · {done} completed
          </span>
          {popped ? (
            <button className="btn sm" type="button" onClick={dockBack} title="Return this panel to the main window">
              Pop in
            </button>
          ) : (
            <>
              <button
                className="btn sm"
                type="button"
                onClick={popOut}
                title="Open Process Matrix & Time Estimator in its own window"
              >
                Pop out
              </button>
              <button
                className="btn sm"
                type="button"
                disabled={expanded}
                onClick={(event) => {
                  event.stopPropagation();
                  expandDock();
                }}
                title={
                  size === 'folded'
                    ? 'Expand the process panel'
                    : 'Expand the process panel to use most of the window'
                }
              >
                Expand
              </button>
              <button
                className="btn sm"
                type="button"
                disabled={size === 'folded'}
                onClick={(event) => {
                  event.stopPropagation();
                  contractDock();
                }}
                title={
                  expanded
                    ? 'Contract the process panel back to its docked height'
                    : 'Contract the process panel to its header'
                }
              >
                Contract
              </button>
            </>
          )}
        </div>
      </div>
      {open || popped ? (
        <div className="process-body">
          <div className="process-tabs" role="tablist" aria-label="Expression and purification views">
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                title={TAB_TIP[id]}
                onClick={() => setTab(id)}
              >
                {TAB_LABEL[id]}
              </button>
            ))}
          </div>
          {tab === 'assignment' ? (
            <AssignmentTab
              work={work}
              workerId={workerId}
              selectedId={selected?.requestId ?? null}
              onChoose={choose}
              onPickUp={onPickUp}
              onPause={onPause}
              onDone={onDone}
              onStage={onStage}
            />
          ) : null}
          {tab === 'matrix' ? (
            <MatrixTab stages={stages} onPatch={patchStage} neckId={neck.stage.id} occupancy={occupancy} />
          ) : null}
          {tab === 'tracker' && selectedLot && last ? (
            <TrackerTab
              work={work}
              selectedId={selectedLot.id}
              stages={stages}
              tracker={tracker}
              onRework={patchRework}
              baselineFinish={baseline[baseline.length - 1].finish}
              forecastFinish={last.forecastFinish}
              onOpenLot={choose}
            />
          ) : null}
          {tab === 'tracker' && !selectedLot ? (
            <p className="hint">Pick up a registered panel in Antibody, or a registered protein in Protein, to start a tracker.</p>
          ) : null}
          {tab === 'capacity' ? (
            <CapacityTab
              stages={stages}
              lots={lots.length}
              programs={new Set(work.map((item) => item.assigneeId)).size}
              occupancy={occupancy}
              neckId={neck.stage.id}
              neckWeekly={neck.weekly}
              targets={targets}
              remaining={remaining}
              overridden={targetOverride != null}
              onTargets={setTargetOverride}
              start={start}
              lead={lead}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );

  if (popped && popMount) {
    return (
      <>
        <section className="process-dock is-away" aria-label={`${DOCK_TITLE} (popped out)`}>
          <div className="panel-h">
            <h2>{DOCK_TITLE}</h2>
            <div className="panel-h-act">
              <span className="sm">Open in another window</span>
              <button className="btn sm" type="button" onClick={() => popWindowRef.current?.focus()}>
                Focus
              </button>
              <button className="btn sm" type="button" onClick={dockBack}>
                Pop in
              </button>
            </div>
          </div>
        </section>
        {createPortal(panel, popMount)}
      </>
    );
  }

  return panel;
}

function AssignmentTab({
  work,
  workerId,
  selectedId,
  onChoose,
  onPickUp,
  onPause,
  onDone,
  onStage,
}: {
  work: PanelWork[];
  workerId: string;
  selectedId: string | null;
  onChoose: (requestId: string) => void;
  onPickUp: (requestId: string) => void;
  onPause: (requestId: string) => void;
  onDone: (requestId: string) => void;
  onStage: (requestId: string, stageId: number) => void;
}) {
  return (
    <div className="work-board">
      {COLUMN.map((column) => {
        const rows = work.filter((item) => item.status === column.status);
        return (
          <section className="work-col" key={column.status} aria-label={column.title}>
            <h3>
              {column.title}
              <span className="src-n">{rows.length}</span>
            </h3>
            {rows.length ? (
              rows.map((item) => {
                const mine = item.assigneeId === workerId;
                const stage = STAGES.find((entry) => entry.id === item.stageId);
                return (
                  <article key={item.requestId} className={`work-card${item.requestId === selectedId ? ' on' : ''}`}>
                    <button type="button" className="work-open" onClick={() => onChoose(item.requestId)}>
                      <span className="nm">{item.name}</span>
                      <span className="sm">
                        {item.panelId || item.requestId} · {item.wells} molecule{item.wells === 1 ? '' : 's'} ·{' '}
                        {workerName(item.assigneeId)}
                      </span>
                      <span className={`work-chip ${item.status}`}>
                        {workStatusLabel(item.status)}
                        {stage ? ` · ${item.stageId}. ${shortName(stage.name)}` : ''}
                      </span>
                    </button>
                    {item.status !== 'done' && mine ? (
                      <label className="work-stage">
                        Stage
                        <select
                          aria-label={`Stage for ${item.name}`}
                          value={item.stageId}
                          onChange={(event) => onStage(item.requestId, Number(event.target.value))}
                        >
                          {STAGES.filter((entry) => entry.id < 15).map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.id}. {shortName(entry.name)}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    <div className="work-actions">
                      {item.status === 'paused' ? (
                        <button className="btn sm" type="button" onClick={() => onPickUp(item.requestId)}>
                          Pick up
                        </button>
                      ) : null}
                      {item.status === 'assigned' && mine ? (
                        <button className="btn sm" type="button" onClick={() => onPause(item.requestId)}>
                          Pause
                        </button>
                      ) : null}
                      {item.status !== 'done' && mine ? (
                        <button className="btn sm" type="button" onClick={() => onDone(item.requestId)}>
                          Done
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="src-empty">{column.empty}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function MatrixTab({
  stages,
  onPatch,
  neckId,
  occupancy,
}: {
  stages: Stage[];
  onPatch: (id: number, patch: Partial<Stage>) => void;
  neckId: number;
  occupancy: Record<number, number>;
}) {
  return (
    <>
      <div className="pep-scroll">
        <table className="pep-table">
          <thead>
            <tr>
              <th className="pep-sticky">ID</th>
              <th className="pep-sticky-2">Stage</th>
              <th>Actor</th>
              <th>Load</th>
              <th>Pred.</th>
              <th>Opt.</th>
              <th>Likely</th>
              <th>Pess.</th>
              <th>Expected</th>
              <th>σ</th>
              <th>Buffer</th>
              <th>Effective</th>
              <th>Batch</th>
              <th>Wk cap.</th>
              <th>Rework →</th>
              <th>P(rework)</th>
              <th>Rework cost</th>
              <th>E[delay]</th>
            </tr>
          </thead>
          <tbody>
            {stages.map((stage) => {
              const computed = computeStage(stage, stages);
              const load = occupancy[stage.id] ?? 0;
              return (
                <tr key={stage.id} className={stage.id === neckId ? 'pep-bottleneck' : ''} title={stage.notes}>
                  <td className="pep-sticky pep-num">{stage.id}</td>
                  <td className="pep-sticky-2 pep-name">{stage.name}</td>
                  <td className="pep-actor">{stage.actor}</td>
                  <td className={`pep-num${load ? ' pep-strong' : ''}`}>{load || '—'}</td>
                  <td className="pep-num">{stage.predecessor ?? '—'}</td>
                  <td>
                    <NumInput value={stage.optimistic} onChange={(n) => onPatch(stage.id, { optimistic: n ?? 0 })} />
                  </td>
                  <td>
                    <NumInput value={stage.mostLikely} onChange={(n) => onPatch(stage.id, { mostLikely: n ?? 0 })} />
                  </td>
                  <td>
                    <NumInput value={stage.pessimistic} onChange={(n) => onPatch(stage.id, { pessimistic: n ?? 0 })} />
                  </td>
                  <td className="pep-num">{fmtDays(computed.expected)}</td>
                  <td className="pep-num">{fmtDays(computed.stdDev)}</td>
                  <td>
                    <NumInput value={stage.buffer} onChange={(n) => onPatch(stage.id, { buffer: n ?? 0 })} />
                  </td>
                  <td className="pep-num pep-strong">{fmtDays(computed.totalEffective)}</td>
                  <td>
                    <NumInput
                      value={stage.batchCapacity}
                      allowEmpty
                      onChange={(n) => onPatch(stage.id, { batchCapacity: n })}
                    />
                  </td>
                  <td className="pep-num">{fmtDays(computed.weeklyCapacity, 1)}</td>
                  <td className="pep-num">{stage.reworkTarget ?? '—'}</td>
                  <td>
                    {stage.reworkProbability == null ? (
                      '—'
                    ) : (
                      <NumInput
                        value={stage.reworkProbability}
                        onChange={(n) => onPatch(stage.id, { reworkProbability: n ?? 0 })}
                      />
                    )}
                  </td>
                  <td className="pep-num">{computed.reworkCost == null ? '—' : fmtDays(computed.reworkCost)}</td>
                  <td className="pep-num">
                    {computed.expectedReworkDelay == null ? '—' : fmtDays(computed.expectedReworkDelay)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Load is molecules on panels that have been picked up. Paused work stays on its stage. Completed work is in
        storage. Harvest / purify remains the cycle-time bottleneck.
      </p>
    </>
  );
}

function TrackerTab({
  work,
  selectedId,
  stages,
  tracker,
  onRework,
  baselineFinish,
  forecastFinish,
  onOpenLot,
}: {
  work: PanelWork[];
  selectedId: string;
  stages: Stage[];
  tracker: ReturnType<typeof buildTracker>;
  onRework: (stageId: number, delay: string) => void;
  baselineFinish: Date;
  forecastFinish: Date;
  onOpenLot: (id: string) => void;
}) {
  const variance = (forecastFinish.getTime() - baselineFinish.getTime()) / 86_400_000;
  const selected = work.find((item) => item.requestId === selectedId);
  const stageName = stages.find((stage) => stage.id === selected?.stageId)?.name ?? '—';

  return (
    <>
      <div className="pep-lot-list" role="list">
        {work.map((item) => {
          const stage = stages.find((entry) => entry.id === (item.status === 'done' ? 15 : item.stageId));
          const current = item.requestId === selectedId;
          return (
            <button
              key={item.requestId}
              type="button"
              role="listitem"
              className={`pep-lot${current ? ' current' : ''}`}
              onClick={() => onOpenLot(item.requestId)}
            >
              <span className="pep-lot-id">{item.panelId || item.requestId}</span>
              <span className="pep-lot-name">{item.name}</span>
              <span className="pep-lot-meta">
                {item.wells} molecules · {workerName(item.assigneeId)} · {workStatusLabel(item.status)}
              </span>
              <span className="pep-lot-stage">
                {item.status === 'done' ? 15 : item.stageId}. {stage ? shortName(stage.name) : '—'}
              </span>
            </button>
          );
        })}
      </div>
      <div className="pep-kpis">
        <Kpi label="On bench" value={selected?.name ?? '—'} />
        <Kpi label="Now at" value={`${selected?.status === 'done' ? 15 : selected?.stageId ?? '—'} · ${shortName(stageName)}`} />
        <Kpi label="Forecast finish" value={fmtDate(forecastFinish)} />
        <Kpi
          label="Variance vs plan"
          value={`${variance >= 0 ? '+' : ''}${fmtDays(variance)} d`}
          tone={variance > 0.05 ? 'warn' : variance < -0.05 ? 'pass' : undefined}
        />
      </div>
      <div className="pep-scroll">
        <table className="pep-table">
          <thead>
            <tr>
              <th className="pep-sticky">ID</th>
              <th className="pep-sticky-2">Stage</th>
              <th>Status</th>
              <th>Baseline start</th>
              <th>Baseline dur.</th>
              <th>Baseline finish</th>
              <th>Actual start</th>
              <th>Actual dur.</th>
              <th>Rework delay</th>
              <th>Forecast start</th>
              <th>Forecast dur.</th>
              <th>Forecast finish</th>
              <th>Variance</th>
            </tr>
          </thead>
          <tbody>
            {tracker.map((row) => (
              <tr
                key={row.stage.id}
                className={row.stage.id === (selected?.status === 'done' ? 15 : selected?.stageId) ? 'pep-bottleneck' : ''}
                title={row.stage.notes}
              >
                <td className="pep-sticky pep-num">{row.stage.id}</td>
                <td className="pep-sticky-2 pep-name">{row.stage.name}</td>
                <td>
                  <span className={`pep-status ${row.status}`}>{STATUS_LABEL[row.status]}</span>
                </td>
                <td className="pep-date">{fmtDate(row.baselineStart)}</td>
                <td className="pep-num">{fmtDays(row.baselineDuration)}</td>
                <td className="pep-date">{fmtDate(row.baselineFinish)}</td>
                <td className="pep-date">
                  {row.actual.start ? fmtDate(parseIsoDate(row.actual.start) ?? row.forecastStart) : '—'}
                </td>
                <td className="pep-num">{row.actual.duration ? fmtDays(Number(row.actual.duration)) : '—'}</td>
                <td>
                  <div className="pep-rework">
                    <NumInput
                      value={parseNumber(row.actual.reworkDelay) ?? 0}
                      onChange={(n) => onRework(row.stage.id, String(n ?? 0))}
                    />
                    {row.computed.reworkCost != null ? (
                      <button
                        type="button"
                        className="btn sm pep-apply"
                        title={`Apply the rework cost (${fmtDays(row.computed.reworkCost)} d) from the process matrix`}
                        onClick={() => onRework(row.stage.id, String(row.computed.reworkCost))}
                      >
                        Apply
                      </button>
                    ) : null}
                  </div>
                </td>
                <td className="pep-date">{fmtDate(row.forecastStart)}</td>
                <td className="pep-num">{fmtDays(row.forecastDuration)}</td>
                <td className="pep-date">{fmtDate(row.forecastFinish)}</td>
                <td className={`pep-num${row.varianceD > 0.05 ? ' pep-late' : ''}`}>
                  {row.varianceD === 0 ? '0' : `${row.varianceD > 0 ? '+' : ''}${fmtDays(row.varianceD)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Actuals follow the stage on the assignment. Stages before the current one are complete, and the current stage
        is in progress. A completed panel is through storage.
      </p>
    </>
  );
}

function CapacityTab({
  stages,
  lots,
  programs,
  occupancy,
  neckId,
  neckWeekly,
  targets,
  remaining,
  overridden,
  onTargets,
  start,
  lead,
}: {
  stages: Stage[];
  lots: number;
  programs: number;
  occupancy: Record<number, number>;
  neckId: number;
  neckWeekly: number;
  targets: number;
  remaining: number;
  overridden: boolean;
  onTargets: (n: number | null) => void;
  start: Date;
  lead: number;
}) {
  const weeks = weeksToClear(targets, neckWeekly);
  const completion = weeks == null ? null : new Date(start.getTime() + weeks * 7 * 86_400_000);
  const maxWeekly = Math.max(...stages.map((stage) => computeStage(stage, stages).weeklyCapacity));
  const neck = stages.find((stage) => stage.id === neckId);
  const atNeck = occupancy[neckId] ?? 0;

  return (
    <>
      <div className="pep-kpis">
        <label className="pep-kpi" title="Molecules still short of storage. A typed value overrides the assignment count until the field is cleared.">
          <span>Targets planned</span>
          <input
            className="pep-input pep-targets"
            type="number"
            min={0}
            value={targets}
            onChange={(event) => {
              if (event.target.value === '') onTargets(null);
              else onTargets(Number(event.target.value));
            }}
          />
        </label>
        <Kpi label="From assignments" value={`${remaining} molecules · ${lots} panels · ${programs} people`} />
        <Kpi label="Bottleneck" value={neck ? `${neck.id} · ${shortName(neck.name)}` : '—'} tone="warn" />
        <Kpi label="At bottleneck" value={`${atNeck} molecules`} />
        <Kpi label="Bottleneck rate" value={`${fmtDays(neckWeekly, 1)} /wk`} />
        <Kpi label="Weeks to clear" value={weeks == null ? '—' : fmtDays(weeks, 1)} />
        <Kpi label="Est. completion" value={completion ? fmtDate(completion) : '—'} />
        <Kpi label="One-construct lead" value={`${fmtDays(lead, 1)} d`} />
      </div>
      {overridden ? (
        <p className="hint">Targets planned is an override of the {remaining} molecules still short of storage.</p>
      ) : null}
      <div className="pep-scroll">
        <table className="pep-table">
          <thead>
            <tr>
              <th className="pep-sticky">ID</th>
              <th className="pep-sticky-2">Stage</th>
              <th>On hand</th>
              <th>Batch</th>
              <th>Cycle (d)</th>
              <th>Weekly throughput</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {stages.map((stage) => {
              const computed = computeStage(stage, stages);
              const pct = maxWeekly === 0 ? 0 : (computed.weeklyCapacity / maxWeekly) * 100;
              const isNeck = stage.id === neckId;
              const load = occupancy[stage.id] ?? 0;
              return (
                <tr key={stage.id} className={isNeck ? 'pep-bottleneck' : ''} title={stage.notes}>
                  <td className="pep-sticky pep-num">{stage.id}</td>
                  <td className="pep-sticky-2 pep-name">{stage.name}</td>
                  <td className={`pep-num${load ? ' pep-strong' : ''}`}>{load || '—'}</td>
                  <td className="pep-num">{stage.batchCapacity ?? '—'}</td>
                  <td className="pep-num">{fmtDays(computed.totalEffective)}</td>
                  <td>
                    <div className="pep-bar-cell">
                      <div className={`pep-bar${isNeck ? ' hot' : ''}`}>
                        <span style={{ width: `${Math.min(100, pct)}%` }} />
                      </div>
                      <span className="pep-num">{fmtDays(computed.weeklyCapacity, 1)}</span>
                    </div>
                  </td>
                  <td className="pep-flag">{isNeck ? 'bottleneck' : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hint">
        On hand is the molecule count from panels that have been picked up, parked at each stage. Weekly throughput is
        batch size times 7, divided by the effective cycle time.
      </p>
    </>
  );
}

function shortName(name: string): string {
  const cut = name.indexOf('(');
  return (cut > 0 ? name.slice(0, cut) : name).trim();
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'warn' | 'pass' }) {
  return (
    <div className={`pep-kpi${tone ? ` ${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function NumInput({
  value,
  onChange,
  allowEmpty,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  allowEmpty?: boolean;
}) {
  return (
    <input
      className="pep-input"
      type="number"
      step="any"
      value={value ?? ''}
      onChange={(event) => {
        if (allowEmpty && event.target.value === '') onChange(null);
        else {
          const n = Number(event.target.value);
          if (Number.isFinite(n)) onChange(n);
        }
      }}
    />
  );
}
