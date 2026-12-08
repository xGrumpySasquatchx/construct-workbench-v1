import { useState, type ReactNode } from 'react';
import { designPlaced, matchFormat } from '../model/design';
import { chainByArchetype, chainUid, newestFirst, requestShelf } from '../model/luma';
import type { LumaBook } from '../model/luma';
import type { DraftMolecule, LumaPanel, PadDesign, RequestDoc, Seed } from '../model/types';
import { TEAM, workStatusLabel, workerName, type PanelWork } from '../model/work';
import { DesignPad } from './DesignPad';
import { MoleculeGlyph } from './MoleculeGlyph';
import { PanelInference } from './PanelInference';

export function RequestRail({
  requests,
  activeId,
  query,
  expanded,
  onFold,
  fold,
  grip,
  onQuery,
  onNew,
  onOpen,
  onDeleteDraft,
  workerId,
  work,
  onWorker,
  onPickUp,
  onPause,
  onDone,
}: {
  requests: RequestDoc[];
  activeId: string | null;
  query: string;
  expanded: boolean;
  onFold: () => void;
  fold: ReactNode;
  grip: ReactNode;
  onQuery: (q: string) => void;
  onNew: () => void;
  onOpen: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  workerId: string;
  work: PanelWork[];
  onWorker: (id: string) => void;
  onPickUp: (id: string) => void;
  onPause: (id: string) => void;
  onDone: (id: string) => void;
}) {
  const q = query.trim().toLowerCase();
  const shown = requests.filter((r) => {
    if (!q) return true;
    return [r.id, r.name, r.panelId ?? '', r.status].join(' ').toLowerCase().includes(q);
  });
  const drafts = shown.filter((r) => r.status === 'draft');
  const registeredRanked = newestFirst(
    shown.filter((r) => r.status === 'registered'),
    (request) => request.createdAt,
  );
  const registeredCut = q
    ? registeredRanked
    : requestShelf(registeredRanked, (request) => request.drafts.length);
  const activeRegistered = !q && activeId ? registeredRanked.find((request) => request.id === activeId) : undefined;
  const registered =
    activeRegistered && !registeredCut.some((request) => request.id === activeId)
      ? [...registeredCut, activeRegistered]
      : registeredCut;
  const olderHidden = q ? 0 : registeredRanked.length - registeredCut.length;

  return (
    <aside className={`panel rail${expanded ? '' : ' is-folded'}`} aria-label="Requests">
      <div className="panel-h" onClick={expanded ? undefined : onFold}>
        <h2>Requests</h2>
        <div className="panel-h-act">
          <button className="btn sm primary" type="button" onClick={onNew}>
            New
          </button>
          {fold}
        </div>
      </div>
      {expanded ? (
        <div className="rail-body">
          <div className="facet">
            <input
              className="search"
              type="search"
              placeholder="Search requests or panel UIDs"
              aria-label="Search requests"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
            />
          </div>
          <RequestGroup title="Drafts" rows={drafts} activeId={activeId} onOpen={onOpen} onDelete={onDeleteDraft} />
          <div className="work-as">
            <label>
              Working as
              <select aria-label="Working as" value={workerId} onChange={(event) => onWorker(event.target.value)}>
                {TEAM.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <RequestGroup
            title="Registered in Luma"
            rows={registered}
            activeId={activeId}
            onOpen={onOpen}
            note={olderHidden ? 'Search to find another panel' : undefined}
            workerId={workerId}
            work={work}
            onPickUp={onPickUp}
            onPause={onPause}
            onDone={onDone}
          />
        </div>
      ) : null}
      {expanded ? grip : null}
    </aside>
  );
}

function RequestGroup({
  title,
  rows,
  activeId,
  onOpen,
  onDelete,
  note,
  workerId,
  work,
  onPickUp,
  onPause,
  onDone,
}: {
  title: string;
  rows: RequestDoc[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onDelete?: (id: string) => void;
  note?: string;
  workerId?: string;
  work?: PanelWork[];
  onPickUp?: (id: string) => void;
  onPause?: (id: string) => void;
  onDone?: (id: string) => void;
}) {
  return (
    <div className="src-folder">
      <div className="src-head" style={{ cursor: 'default' }}>
        <span className="src-name">{title}</span>
        <span className="src-n">{rows.length}</span>
      </div>
      {rows.length ? (
        rows.map((r) => {
          const item = work?.find((entry) => entry.requestId === r.id);
          const mine = Boolean(item && item.assigneeId === workerId);
          return (
            <div key={r.id} className={`req-line${r.id === activeId ? ' on' : ''}`}>
              <button type="button" className="req-row" onClick={() => onOpen(r.id)}>
                <span className="nm">{r.name}</span>
                <span className="sm">
                  {`${r.id}${r.panelId ? ` · ${r.panelId}` : ''} · ${r.drafts.length} molecule${r.drafts.length === 1 ? '' : 's'}`}
                </span>
                {item ? (
                  <span className={`work-chip ${item.status}`}>
                    {workStatusLabel(item.status)} · {workerName(item.assigneeId)}
                  </span>
                ) : null}
              </button>
              {onPickUp ? (
                <div className="req-work">
                  {!item || item.status === 'paused' ? (
                    <button type="button" className="btn sm" onClick={() => onPickUp(r.id)}>
                      Pick up
                    </button>
                  ) : null}
                  {item && item.status === 'assigned' && mine && onPause ? (
                    <button type="button" className="btn sm" onClick={() => onPause(r.id)}>
                      Pause
                    </button>
                  ) : null}
                  {item && item.status !== 'done' && mine && onDone ? (
                    <button type="button" className="btn sm" onClick={() => onDone(r.id)}>
                      Done
                    </button>
                  ) : null}
                </div>
              ) : null}
              {onDelete ? (
                <button
                  type="button"
                  className="req-del"
                  aria-label={`Delete ${r.name}`}
                  onClick={() => onDelete(r.id)}
                >
                  Delete
                </button>
              ) : null}
            </div>
          );
        })
      ) : (
        <div className="src-empty">No requests yet.</div>
      )}
      {note ? <div className="src-empty">{note}</div> : null}
    </div>
  );
}

export function PanelPick({
  panels,
  activeId,
  query,
  onQuery,
  onOpen,
}: {
  panels: LumaPanel[];
  activeId: string | null;
  query: string;
  onQuery: (q: string) => void;
  onOpen: (id: string) => void;
}) {
  const q = query.trim().toLowerCase();
  const shown = panels.filter((p) => {
    if (!q) return true;
    return [p.id, p.name, p.project, p.requestId].join(' ').toLowerCase().includes(q);
  });
  return (
    <div className="facet panel-pick">
      <h3>Registered panels</h3>
      <input
        className="search"
        type="search"
        placeholder="Search panels"
        aria-label="Search registered panels"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      <div className="panel-pick-list">
        {shown.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`req-row${p.id === activeId ? ' on' : ''}`}
            onClick={() => onOpen(p.id)}
          >
            <span className="nm">{p.name}</span>
            <span className="sm">
              {p.id} · {p.moleculeIds.length} molecule{p.moleculeIds.length === 1 ? '' : 's'} · {p.chainIds.length}{' '}
              chain{p.chainIds.length === 1 ? '' : 's'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function RequestBench({
  seed,
  book,
  request,
  design,
  onDesign,
  onRename,
  onTarget,
  onAdd,
  onRegister,
  onOpenMolecule,
  onDeleteDraft,
}: {
  seed: Seed;
  book: LumaBook;
  request: RequestDoc | null;
  design: PadDesign;
  onDesign: (next: PadDesign) => void;
  onRename: (name: string) => void;
  onTarget: (index: 0 | 1, value: string) => void;
  onAdd: () => void;
  onRegister: (draftIds: string[]) => void;
  onOpenMolecule: (draft: DraftMolecule) => void;
  onDeleteDraft: (id: string) => void;
}) {
  const matched = matchFormat(seed, design);
  const chainIds = matched
    ? (design.light === 'common'
        ? matched.chains.filter((id) => {
            const fam = seed.chains.find((c) => c.id === id)?.fam;
            if (fam !== 'Light') return true;
            const lights = matched.chains.filter((x) => seed.chains.find((c) => c.id === x)?.fam === 'Light');
            const keep = lights.includes('CH-18') ? 'CH-18' : lights[0];
            return id === keep;
          })
        : matched.chains
      ).map((id) => ({ archetype: id, uid: chainUid(id), chain: chainByArchetype(book, id) }))
    : [];
  const locked = request?.status === 'registered';
  const sameShape = design.left !== 'empty' && design.left === design.right && design.targets[0] === design.targets[1];
  const [grouped, setGrouped] = useState<string[]>([]);
  const groupKey = request?.id ?? '';
  const [forRequest, setForRequest] = useState(groupKey);
  if (forRequest !== groupKey) {
    setForRequest(groupKey);
    setGrouped([]);
  }
  const toggleGroup = (id: string) =>
    setGrouped((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <main className="panel list req-bench">
      <div className="panel-h">
        <h2>Request</h2>
        {request ? (
          <div className="panel-h-act">
            <span className="mono">{request.id}</span>
            {request.panelId ? <span className="pill on">{request.panelId}</span> : <span className="pill">Draft</span>}
            {!locked ? (
              <button className="btn sm" type="button" onClick={() => onDeleteDraft(request.id)}>
                Delete draft
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="req-body">
        {!request ? (
          <div className="req-empty">
            <p>These are the BioGlyph panels already in Luma. Open one, or create a request and design molecules to group into a new panel.</p>
            <p className="sm">Each panel, molecule, and chain has a UID. A grouped set of molecules is what receives the panel UID.</p>
          </div>
        ) : (
          <>
            <label className="req-name">
              Name
              <input
                className="search"
                value={request.name}
                disabled={locked}
                onChange={(e) => onRename(e.target.value)}
              />
            </label>
            {matched ? (
              <PanelInference
                format={matched}
                chains={seed.chains}
                vectors={seed.vectors}
                moleculeCount={request.drafts.length}
              />
            ) : null}
            <section className="glyph-panel working">
              <div className="glyph-head">
                <h3>
                  {request.name}{' '}
                  <span className="src-n">{request.drafts.length}</span>
                </h3>
                <span className="sm">{`${request.id}${request.panelId ? ` · ${request.panelId}` : ''}`}</span>
              </div>
              {request.drafts.length ? (
                <div className="glyph-grid">
                  {request.drafts.map((draft) => (
                    <MoleculeCard
                      key={draft.id}
                      name={draft.name}
                      uid={draft.id.startsWith('MOL-') ? draft.id : 'UID on registration'}
                      note={draft.formatId ?? 'unmatched'}
                      design={draft.design}
                      selected={grouped.includes(draft.id)}
                      onOpen={() => onOpenMolecule(draft)}
                      onToggle={locked ? undefined : () => toggleGroup(draft.id)}
                    />
                  ))}
                </div>
              ) : (
                <p className="sm">Design a molecule below, then add it to this panel.</p>
              )}
              {!locked ? (
                <div className="req-actions">
                  <button className="btn" type="button" disabled={!matched} onClick={onAdd}>
                    Add molecule
                  </button>
                  <button
                    className="btn primary"
                    type="button"
                    disabled={!grouped.some((id) => request.drafts.find((d) => d.id === id)?.formatId)}
                    onClick={() => onRegister(grouped)}
                  >
                    Assign panel UID{grouped.length ? ` · ${grouped.length}` : ''}
                  </button>
                </div>
              ) : null}
            </section>
            <div className="req-stage">
              <DesignPad design={design} onChange={locked ? () => undefined : onDesign} />
              <aside className="fmt-card">
                <h3>Format</h3>
                <p className="nm">{matched ? matched.name : 'No catalog format yet'}</p>
                <p className="sm">{matched ? matched.id : 'Place a building block to match a format.'}</p>
                <div className={`status-banner ${matched && (design.fc !== 'none' || matched.fc === 'No') ? 'pass' : 'warn'}`}>
                  {!designPlaced(design)
                    ? 'The canvas is empty.'
                    : sameShape
                      ? 'Symmetric arms call for a homodimeric Fc.'
                      : 'Asymmetric arms call for a heterodimeric Fc.'}
                </div>
                <div className="req-targets">
                  <label>
                    Left target
                    <input
                      className="search"
                      value={design.targets[0]}
                      disabled={locked}
                      onChange={(e) => onTarget(0, e.target.value)}
                    />
                  </label>
                  <label>
                    Right target
                    <input
                      className="search"
                      value={design.targets[1]}
                      disabled={locked}
                      onChange={(e) => onTarget(1, e.target.value)}
                    />
                  </label>
                </div>
                <h3>Chains this molecule will carry</h3>
                {chainIds.length ? (
                  <ul className="uid-list">
                    {chainIds.map((c) => (
                      <li key={c.uid}>
                        <span className="mono">{c.uid}</span>
                        <span className="sm">
                          {c.archetype}
                          {c.chain?.constructId ? ` · ${c.chain.constructId}` : ''}
                          {c.chain ? ` · ${c.chain.role === 'reagent' ? 'reagent' : 'campaign'}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="sm">Chain UIDs appear once the format matches.</p>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function MoleculeCard({
  name,
  uid,
  note,
  design,
  selected,
  onOpen,
  onToggle,
}: {
  name: string;
  uid: string;
  note: string;
  design: PadDesign;
  selected?: boolean;
  onOpen: () => void;
  onToggle?: () => void;
}) {
  return (
    <div className={`glyph-card${selected ? ' on' : ''}`}>
      <button type="button" className="glyph-open" onClick={onOpen}>
        <MoleculeGlyph design={design} title={name} />
        <span className="nm">{name}</span>
        <span className="sm">
          {uid} · {note}
        </span>
      </button>
      {onToggle ? (
        <label className="glyph-pick">
          <input type="checkbox" checked={!!selected} onChange={onToggle} />
          Group
        </label>
      ) : null}
    </div>
  );
}
