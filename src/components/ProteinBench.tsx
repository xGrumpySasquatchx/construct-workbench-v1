import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import {
  PROTEIN_FAMILIES,
  PROTEIN_SCHEMES,
  PROTEIN_USES,
  PROTEINS,
  aminoAcidSequence,
  annotationsFromSequence,
  applyProteinHit,
  cloningPanel,
  familyLabel,
  proteinById,
  proteinSearchText,
  proteinUseLabel,
  fetchUniProtEntry,
  searchInternalProteins,
  searchUniProt,
  type ProteinLookupHit,
  type ProteinRecord,
  type ProteinSearchBy,
} from '../model/proteins';
import type { ProteinDraft, ProteinFamily, ProteinScheme, ProteinSequenceRecord, ProteinUse } from '../model/types';
import { TEAM, workStatusLabel, workerName, type PanelWork } from '../model/work';
import { ProteinSequenceViewer } from './ProteinSequenceViewer';
import {
  AccessionLinks,
  EnsemblLink,
  LinkedFunctionText,
  OpenTargetsLink,
  PdbLink,
  ReactomeLink,
  TtdLink,
  UniProtLink,
  linkedDetail,
} from './UniProtLink';

export function ProteinBench({
  drafts,
  activeId,
  expanded,
  wrapStyle,
  fold,
  grip,
  onFold,
  onNew,
  onOpen,
  onDelete,
  onChange,
  scheme,
  viewer,
  workerId,
  work,
  onWorker,
  onPickUp,
  onPause,
  onDone,
}: {
  drafts: ProteinDraft[];
  activeId: string | null;
  expanded: boolean;
  wrapStyle: CSSProperties;
  fold: ReactNode;
  grip: ReactNode;
  onFold: () => void;
  onNew: (basisId?: string) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onChange: (draft: ProteinDraft) => void;
  scheme: ProteinScheme;
  viewer: ReactNode;
  workerId: string;
  work: PanelWork[];
  onWorker: (id: string) => void;
  onPickUp: (id: string) => void;
  onPause: (id: string) => void;
  onDone: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const registered = proteinById(activeId ?? '');
  const draft = drafts.find((item) => item.id === activeId);
  return (
    <>
      <div className="statusbar" role="status">
        <span className="mono">{activeId ?? 'Protein'}</span>
        <span>
          {PROTEINS.length} registered · {drafts.length} draft{drafts.length === 1 ? '' : 's'}
        </span>
        <span className="stat-grow" />
        <span>Open a registered receptor or scaffold, or start a new protein</span>
      </div>
      <div className="wrap" style={wrapStyle}>
        <ProteinRail
          drafts={drafts}
          activeId={activeId}
          query={query}
          expanded={expanded}
          fold={fold}
          grip={grip}
          onFold={onFold}
          onQuery={setQuery}
          onNew={() => onNew()}
          onOpen={onOpen}
          onDelete={onDelete}
          workerId={workerId}
          work={work}
          onWorker={onWorker}
          onPickUp={onPickUp}
          onPause={onPause}
          onDone={onDone}
        />
        <main className="panel list">
          <div className="panel-h">
            <h2>{registered?.name ?? draft?.name ?? 'Protein'}</h2>
            {draft ? (
              <div className="panel-h-act">
                <button className="btn sm" type="button" onClick={() => onDelete(draft.id)}>
                  Delete draft
                </button>
              </div>
            ) : null}
          </div>
          <div className="req-body">
            {registered ? (
              <RegisteredProtein protein={registered} onNew={() => onNew(registered.id)} />
            ) : draft ? (
              <DraftProtein draft={draft} drafts={drafts} onChange={onChange} />
            ) : (
              <div className="req-empty">
                <p>Open a registered receptor or scaffold, or start a new protein.</p>
                <p className="sm">
                  A registered protein keeps its id. A new one stays a draft until you are ready to build from it.
                  Scaffolds are used for targeted drug delivery, and for receptor antagonism or ligand neutralization.
                </p>
              </div>
            )}
            <ProteinPanelNote drafts={drafts} scheme={scheme} />
          </div>
        </main>
        {viewer}
      </div>
    </>
  );
}

function ProteinRail({
  drafts,
  activeId,
  query,
  expanded,
  fold,
  grip,
  onFold,
  onQuery,
  onNew,
  onOpen,
  onDelete,
  workerId,
  work,
  onWorker,
  onPickUp,
  onPause,
  onDone,
}: {
  drafts: ProteinDraft[];
  activeId: string | null;
  query: string;
  expanded: boolean;
  fold: ReactNode;
  grip: ReactNode;
  onFold: () => void;
  onQuery: (query: string) => void;
  onNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  workerId: string;
  work: PanelWork[];
  onWorker: (id: string) => void;
  onPickUp: (id: string) => void;
  onPause: (id: string) => void;
  onDone: (id: string) => void;
}) {
  const q = proteinSearchText(query.trim());
  const draftRows = drafts.filter((draft) => {
    if (!q) return true;
    const basis = draft.basisId ? proteinById(draft.basisId) : undefined;
    const sequence = draft.sequence;
    return proteinSearchText(
      [
        draft.id,
        draft.name,
        draft.note,
        basis?.name ?? '',
        familyLabel(draft.family),
        sequence?.accession ?? '',
        sequence?.entryName ?? '',
        sequence?.proteinName ?? '',
        sequence?.gene ?? '',
        sequence?.organism ?? '',
        sequence?.sequence ?? '',
      ].join(' '),
    ).includes(q);
  });
  return (
    <aside className={`panel rail${expanded ? '' : ' is-folded'}`} aria-label="Proteins">
      <div className="panel-h" onClick={expanded ? undefined : onFold}>
        <h2>Proteins</h2>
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
              placeholder="Search proteins or ids"
              aria-label="Search proteins"
              value={query}
              onChange={(event) => onQuery(event.target.value)}
            />
          </div>
          <div className="src-folder">
            <div className="src-head" style={{ cursor: 'default' }}>
              <span className="src-name">Drafts</span>
              <span className="src-n">{draftRows.length}</span>
            </div>
            {draftRows.length ? (
              draftRows.map((draft) => (
                <div key={draft.id} className={`req-line${draft.id === activeId ? ' on' : ''}`}>
                  <button type="button" className="req-row" onClick={() => onOpen(draft.id)}>
                    <span className="nm">{draft.name}</span>
                    <span className="sm">
                      {draft.id}
                      {draft.sequence?.accession ? ` · ${draft.sequence.accession}` : ` · ${familyLabel(draft.family)}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="req-del"
                    aria-label={`Delete ${draft.name}`}
                    onClick={() => onDelete(draft.id)}
                  >
                    Delete
                  </button>
                </div>
              ))
            ) : (
              <div className="src-empty">No drafts yet.</div>
            )}
          </div>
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
          {PROTEIN_FAMILIES.map((family) => {
            const rows = PROTEINS.filter((protein) => protein.family === family.id).filter((protein) => {
              if (!q) return true;
              return proteinSearchText([protein.id, protein.name, protein.origin, protein.summary].join(' ')).includes(q);
            });
            if (q && !rows.length) return null;
            return (
              <div className="src-folder" key={family.id}>
                <div className="src-head" style={{ cursor: 'default' }}>
                  <span className="src-name">{family.label}</span>
                  <span className="src-n">{rows.length}</span>
                </div>
                {rows.length ? (
                  rows.map((protein) => {
                    const item = work.find((entry) => entry.requestId === protein.id);
                    const mine = Boolean(item && item.assigneeId === workerId);
                    return (
                      <div key={protein.id} className={`req-line${protein.id === activeId ? ' on' : ''}`}>
                        <button type="button" className="req-row" onClick={() => onOpen(protein.id)}>
                          <span className="nm">{protein.name}</span>
                          <span className="sm">
                            {protein.id} · {protein.origin}
                          </span>
                          {item ? (
                            <span className={`work-chip ${item.status}`}>
                              {workStatusLabel(item.status)} · {workerName(item.assigneeId)}
                            </span>
                          ) : null}
                        </button>
                        <div className="req-work">
                          {!item || item.status === 'paused' ? (
                            <button type="button" className="btn sm" onClick={() => onPickUp(protein.id)}>
                              Pick up
                            </button>
                          ) : null}
                          {item && item.status === 'assigned' && mine ? (
                            <button type="button" className="btn sm" onClick={() => onPause(protein.id)}>
                              Pause
                            </button>
                          ) : null}
                          {item && item.status !== 'done' && mine ? (
                            <button type="button" className="btn sm" onClick={() => onDone(protein.id)}>
                              Done
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="src-empty">{q ? 'Nothing matches that search.' : 'No proteins in this family.'}</div>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
      {expanded ? grip : null}
    </aside>
  );
}

function RegisteredProtein({ protein, onNew }: { protein: ProteinRecord; onNew: () => void }) {
  const viewer = useMemo(() => catalogViewerDraft(protein), [protein]);
  return (
    <>
      <p className="mono">{protein.id}</p>
      <p className="sm">{familyLabel(protein.family)} · Registered</p>
      <dl className="infer-dl protein-facts">
        <div>
          <dt>Origin</dt>
          <dd>{protein.origin}</dd>
        </div>
        <div>
          <dt>What it is</dt>
          <dd>{protein.summary}</dd>
        </div>
        <div>
          <dt>Therapeutic areas</dt>
          <dd>{PROTEIN_USES.map((item) => item.label).join('. ')}.</dd>
        </div>
      </dl>
      <BroughtSequence sequence={protein.example} />
      {viewer.sequence ? (
        <ProteinSequenceViewer key={protein.id} draft={viewer} onChange={() => {}} readOnly />
      ) : null}
      <div className="req-actions">
        <button className="btn primary" type="button" onClick={onNew}>
          Start a new protein from this
        </button>
      </div>
    </>
  );
}

/** A registered card can draw its sequence without becoming a draft. */
function catalogViewerDraft(protein: ProteinRecord): ProteinDraft {
  const sequence = protein.example.sequence ? protein.example : null;
  return {
    id: protein.id,
    name: protein.name,
    family: protein.family,
    basisId: protein.id,
    use: null,
    note: '',
    sequence,
    role: null,
    parts: 1,
    translationId: null,
    onPanel: false,
    annotations: sequence ? annotationsFromSequence(sequence) : [],
    hiddenAnnotationTypes: [],
  };
}

function DraftProtein({
  draft,
  drafts,
  onChange,
}: {
  draft: ProteinDraft;
  drafts: ProteinDraft[];
  onChange: (draft: ProteinDraft) => void;
}) {
  const basis = draft.basisId ? proteinById(draft.basisId) : undefined;
  const broughtRef = useRef<HTMLDivElement>(null);
  const shownAccession = useRef(draft.sequence?.accession ?? '');
  useEffect(() => {
    const accession = draft.sequence?.accession ?? '';
    if (accession && accession !== shownAccession.current) {
      broughtRef.current?.scrollIntoView({ block: 'start' });
    }
    shownAccession.current = accession;
  }, [draft.sequence?.accession]);
  return (
    <>
      <p className="mono">{draft.id}</p>
      <p className="sm">Draft. This id stays with the protein when you build from it.</p>
      <ProteinLookup draft={draft} drafts={drafts} onChange={onChange} />
      <div className="protein-fields">
        <label>
          Name
          <input
            className="search"
            value={draft.name}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
          />
        </label>
        <label>
          Class
          <select
            value={draft.family ?? ''}
            onChange={(event) => {
              const family = (event.target.value || null) as ProteinFamily | null;
              const basisStillFits = basis && basis.family === family;
              onChange({ ...draft, family, basisId: basisStillFits ? draft.basisId : null });
            }}
          >
            <option value="">Choose a class</option>
            {PROTEIN_FAMILIES.map((family) => (
              <option key={family.id} value={family.id}>
                {family.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Start from a registered protein
          <select
            value={draft.basisId ?? ''}
            onChange={(event) => {
              const next = proteinById(event.target.value);
              onChange({
                ...draft,
                basisId: next?.id ?? null,
                family: next?.family ?? draft.family,
              });
            }}
          >
            <option value="">None</option>
            {PROTEIN_FAMILIES.map((family) => (
              <optgroup key={family.id} label={family.label}>
                {PROTEINS.filter((protein) => protein.family === family.id).map((protein) => (
                  <option key={protein.id} value={protein.id}>
                    {protein.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Therapeutic area
          <select
            value={draft.use ?? ''}
            onChange={(event) => onChange({ ...draft, use: (event.target.value || null) as ProteinUse | null })}
          >
            <option value="">Choose a therapeutic area</option>
            {PROTEIN_USES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Note
          <textarea
            rows={3}
            value={draft.note}
            onChange={(event) => onChange({ ...draft, note: event.target.value })}
          />
        </label>
      </div>
      {basis ? (
        <p className="sm">
          Based on {basis.name} ({basis.id}). {basis.summary}
        </p>
      ) : null}
      <p className="sm">Chosen area: {proteinUseLabel(draft.use)}.</p>
      {draft.sequence ? (
        <div ref={broughtRef}>
          <BroughtSequence sequence={draft.sequence} />
        </div>
      ) : null}
      {draft.sequence?.sequence ? <ProteinSequenceViewer draft={draft} onChange={onChange} /> : null}
    </>
  );
}

function ProteinPanelNote({ drafts, scheme }: { drafts: ProteinDraft[]; scheme: ProteinScheme }) {
  const panel = cloningPanel(drafts);
  if (!panel.members.length) return null;
  const schemeNote = PROTEIN_SCHEMES.find((item) => item.id === scheme)?.note ?? '';
  return (
    <p className="sm">
      {panel.members.length} protein{panel.members.length === 1 ? '' : 's'} on the construct tab · {panel.ratio || '1'}.{' '}
      {schemeNote}
    </p>
  );
}

function ProteinLookup({
  draft,
  drafts,
  onChange,
}: {
  draft: ProteinDraft;
  drafts: ProteinDraft[];
  onChange: (draft: ProteinDraft) => void;
}) {
  const [source, setSource] = useState<'internal' | 'uniprot'>('internal');
  const [by, setBy] = useState<ProteinSearchBy>('name');
  const [text, setText] = useState('');
  const [reviewed, setReviewed] = useState(true);
  const [hits, setHits] = useState<ProteinLookupHit[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState('');

  useEffect(() => {
    setHits([]);
    setMessage('');
    setText('');
    setBusy(false);
    setPicking('');
  }, [draft.id]);

  function chooseSource(next: 'internal' | 'uniprot') {
    setSource(next);
    setHits([]);
    setMessage('');
  }

  function chooseBy(next: ProteinSearchBy) {
    setBy(next);
    setHits([]);
    setMessage('');
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    const query = text.trim();
    if (query.length < 2) {
      setHits([]);
      setMessage('Enter a name or a sequence.');
      return;
    }
    if (by === 'sequence' && !aminoAcidSequence(query)) {
      setHits([]);
      setMessage('Enter an amino-acid sequence of at least 8 residues.');
      return;
    }
    if (source === 'internal') {
      const found = searchInternalProteins(
        by,
        query,
        drafts.filter((item) => item.id !== draft.id),
      );
      setHits(found);
      setMessage(found.length ? '' : lookupEmpty(source, by));
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const found = await searchUniProt(by, query, reviewed);
      setHits(found);
      setMessage(found.length ? '' : lookupEmpty(source, by));
      if (found.length === 1) await bringIn(found[0]);
    } catch (error) {
      setHits([]);
      setMessage(error instanceof Error ? error.message : 'UniProt could not be reached.');
    } finally {
      setBusy(false);
    }
  }

  async function bringIn(hit: ProteinLookupHit) {
    const base = draft;
    onChange(applyProteinHit(base, hit));
    if (hit.origin !== 'uniprot' || !hit.sequence) return;
    setPicking(hit.key);
    try {
      const sequence = (await fetchUniProtEntry(hit.sequence.accession)) ?? hit.sequence;
      onChange(applyProteinHit(base, { ...hit, sequence }));
    } finally {
      setPicking('');
    }
  }

  const placeholder =
    by === 'sequence'
      ? source === 'uniprot'
        ? 'Full amino-acid sequence'
        : 'Amino-acid sequence already stored'
      : source === 'uniprot'
        ? 'Name, gene, or UniProt accession'
        : 'Name, class, or id';

  return (
    <form className="protein-lookup" onSubmit={search}>
      <span className="protein-lookup-label">Find a protein</span>
      <div className="protein-lookup-modes">
        <button type="button" className="btn sm" aria-pressed={source === 'internal'} onClick={() => chooseSource('internal')}>
          Internal
        </button>
        <button type="button" className="btn sm" aria-pressed={source === 'uniprot'} onClick={() => chooseSource('uniprot')}>
          UniProt
        </button>
        <button type="button" className="btn sm" aria-pressed={by === 'name'} onClick={() => chooseBy('name')}>
          Name
        </button>
        <button type="button" className="btn sm" aria-pressed={by === 'sequence'} onClick={() => chooseBy('sequence')}>
          Sequence
        </button>
      </div>
      <p className="sm">{lookupHint(source, by)}</p>
      <input
        className="search"
        type={by === 'sequence' ? 'text' : 'search'}
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {source === 'uniprot' ? (
        <label className="protein-reviewed">
          <input type="checkbox" checked={reviewed} onChange={(event) => setReviewed(event.target.checked)} />
          Reviewed entries only
        </label>
      ) : null}
      <div>
        <button className="btn sm primary" type="submit" disabled={busy}>
          {busy ? 'Searching UniProt…' : 'Search'}
        </button>
      </div>
      {message ? <p className="sm">{message}</p> : null}
      {hits.length ? (
        <ul className="protein-hits">
          {hits.map((hit) => {
            const bringing = picking === hit.key;
            const parts = linkedDetail(bringing ? '' : hit.detail);
            return (
              <li key={hit.key} className="protein-hit">
                <button
                  type="button"
                  className="req-row"
                  disabled={bringing}
                  onClick={() => {
                    void bringIn(hit);
                  }}
                >
                  <span className="nm">{hit.title}</span>
                  <span className="sm">
                    {bringing
                      ? 'Bringing in every feature…'
                      : parts
                          .filter((part) => !part.href)
                          .map((part) => part.text)
                          .join(' · ')}
                  </span>
                </button>
                <AccessionLinks accession={hit.sequence?.accession ?? ''} reactome={hit.sequence?.reactome} />
              </li>
            );
          })}
        </ul>
      ) : null}
    </form>
  );
}

function BroughtSequence({ sequence }: { sequence: ProteinSequenceRecord }) {
  return (
    <dl className="infer-dl protein-facts">
      <div>
        <dt>UniProt</dt>
        <dd>
          {sequence.accession ? <UniProtLink accession={sequence.accession} /> : null}
          {sequence.entryName ? ` · ${sequence.entryName}` : ''}
          {sequence.reviewed ? ' · Reviewed' : ' · Unreviewed'}
        </dd>
      </div>
      {sequence.reactome ? (
        <div>
          <dt>Reactome</dt>
          <dd>
            <ReactomeLink id={sequence.reactome.id} />
            {sequence.reactome.name ? ` · ${sequence.reactome.name}` : ''}
          </dd>
        </div>
      ) : null}
      {sequence.openTargets ? (
        <div>
          <dt>Open Targets</dt>
          <dd>
            <OpenTargetsLink id={sequence.openTargets} />
          </dd>
        </div>
      ) : null}
      {sequence.ensembl ? (
        <div>
          <dt>Ensembl</dt>
          <dd>
            <EnsemblLink id={sequence.ensembl} />
          </dd>
        </div>
      ) : null}
      {sequence.ttd ? (
        <div>
          <dt>TTD</dt>
          <dd>
            <TtdLink id={sequence.ttd} />
          </dd>
        </div>
      ) : null}
      {sequence.pdb?.length ? (
        <div>
          <dt>PDB</dt>
          <dd className="pdb-links">
            {sequence.pdb.map((id) => (
              <PdbLink key={id} id={id} />
            ))}
          </dd>
        </div>
      ) : null}
      {sequence.gene ? (
        <div>
          <dt>Gene</dt>
          <dd>{sequence.gene}</dd>
        </div>
      ) : null}
      {sequence.organism ? (
        <div>
          <dt>Organism</dt>
          <dd>{sequence.organism}</dd>
        </div>
      ) : null}
      <div>
        <dt>Length</dt>
        <dd>{sequence.length} aa</dd>
      </div>
      {sequence.functionText ? (
        <div>
          <dt>Function</dt>
          <dd>
            <LinkedFunctionText text={sequence.functionText} />
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function lookupHint(source: 'internal' | 'uniprot', by: ProteinSearchBy): string {
  if (source === 'internal' && by === 'name') return 'Matches registered receptors and scaffolds, and proteins already brought in.';
  if (source === 'internal') return 'Matches a sequence already stored on a draft.';
  if (by === 'name') return 'Brings the accession, sequence, and metadata from UniProt.';
  return 'Matches the full UniProt sequence. A fragment is found among proteins already stored here.';
}

function lookupEmpty(source: 'internal' | 'uniprot', by: ProteinSearchBy): string {
  if (source === 'internal' && by === 'sequence') {
    return 'No saved protein has this sequence. Search UniProt with the full sequence, or search by name.';
  }
  if (source === 'uniprot' && by === 'sequence') {
    return 'No UniProt entry has this exact sequence. Search by name or accession, or search proteins already stored here.';
  }
  if (source === 'uniprot') return 'No UniProt entry matched.';
  return 'No registered protein or draft matched.';
}
