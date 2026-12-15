import { useMemo, useState } from 'react';
import type { ConstructMapDoc, MapFeature } from '../model/mapview';
import { ConstructSequenceViewer } from './ConstructSequenceViewer';
import { DockableShell, useDockablePanel } from './panelChrome';

function featurePath(f: MapFeature, length: number, width: number, y: number, h: number): string {
  const x1 = (f.start / length) * width;
  const x2 = (f.end / length) * width;
  const tip = Math.min(8, Math.max(4, (x2 - x1) * 0.12));
  if (x2 - x1 < tip + 4) {
    return `M${x1},${y} H${x2} V${y + h} H${x1} Z`;
  }
  return `M${x1},${y} H${x2 - tip} L${x2},${y + h / 2} L${x2 - tip},${y + h} H${x1} Z`;
}

function LinearMap({ doc, width = 280 }: { doc: ConstructMapDoc; width?: number }) {
  const insert = doc.features.filter((f) => f.track === 'insert');
  const backbone = doc.features.filter((f) => f.track === 'backbone');
  const rows = backbone.length ? [insert, backbone] : [insert.length ? insert : doc.features];
  const rowH = 15;
  const gap = 18;
  const height = 28 + rows.length * gap + 8;
  return (
    <svg className="cmap-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${doc.name} linear map`}>
      <text x={0} y={12} className="cmap-label">
        {doc.name}
      </text>
      <text x={width} y={12} textAnchor="end" className="cmap-muted">
        {doc.length.toLocaleString()} {doc.circular ? 'bp' : doc.alphabet === 'protein' ? 'aa' : 'bp'}
      </text>
      {rows.map((features, row) => {
        const y = 22 + row * gap;
        return (
          <g key={row}>
            <line x1={0} y1={y + rowH / 2} x2={width} y2={y + rowH / 2} className="cmap-ruler" />
            {features.map((f) => (
              <path key={f.id} d={featurePath(f, doc.length, width, y, rowH)} fill={f.color} stroke="rgba(0,0,0,.2)" strokeWidth={0.6}>
                <title>{`${f.name} · ${f.start}–${f.end}`}</title>
              </path>
            ))}
            {row === 0
              ? [0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const x = t * width;
                  const n = Math.round(t * doc.length);
                  return (
                    <g key={t}>
                      <line x1={x} y1={y + rowH + 1} x2={x} y2={y + rowH + 4} className="cmap-tick" />
                      {t === 0 || t === 1 ? (
                        <text x={x} y={y + rowH + 12} textAnchor={t === 0 ? 'start' : 'end'} className="cmap-tick-label">
                          {n.toLocaleString()}
                        </text>
                      ) : null}
                    </g>
                  );
                })
              : null}
          </g>
        );
      })}
    </svg>
  );
}

function CircularMap({ doc, size = 160 }: { doc: ConstructMapDoc; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const band = 10;
  const features = doc.features;
  return (
    <svg className="cmap-svg cmap-circular" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${doc.name} circular map`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--ink)" strokeWidth={3} />
      {features.map((f) => {
        const a0 = (f.start / doc.length) * Math.PI * 2 - Math.PI / 2;
        const a1 = (f.end / doc.length) * Math.PI * 2 - Math.PI / 2;
        const r0 = r - band / 2;
        const r1 = r + band / 2;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p = [
          `M${cx + r0 * Math.cos(a0)},${cy + r0 * Math.sin(a0)}`,
          `A${r0},${r0} 0 ${large} 1 ${cx + r0 * Math.cos(a1)},${cy + r0 * Math.sin(a1)}`,
          `L${cx + r1 * Math.cos(a1)},${cy + r1 * Math.sin(a1)}`,
          `A${r1},${r1} 0 ${large} 0 ${cx + r1 * Math.cos(a0)},${cy + r1 * Math.sin(a0)}`,
          'Z',
        ].join(' ');
        return (
          <path key={f.id} d={p} fill={f.color} stroke="rgba(0,0,0,.15)" strokeWidth={0.5}>
            <title>{`${f.name} · ${f.start}–${f.end}`}</title>
          </path>
        );
      })}
      <text x={cx} y={cy - 4} textAnchor="middle" className="cmap-label">
        {doc.name}
      </text>
      <text x={cx} y={cy + 12} textAnchor="middle" className="cmap-muted">
        {doc.length.toLocaleString()} bp
      </text>
    </svg>
  );
}

function MapCard({ doc }: { doc: ConstructMapDoc }) {
  const [view, setView] = useState<'map' | 'sequence'>('sequence');
  const [mode, setMode] = useState<'circular' | 'linear'>(doc.circular ? 'circular' : 'linear');
  const canCircular = doc.circular;
  return (
    <div className="cmap-card">
      <div className="cmap-card-h">
        <div>
          <div className="cmap-title">{doc.name}</div>
          <div className="sm">{doc.note}</div>
        </div>
        <div className="cmap-modes" role="group" aria-label="Construct view">
          <button
            className="btn sm"
            type="button"
            aria-pressed={view === 'sequence'}
            onClick={() => setView('sequence')}
          >
            Sequence
          </button>
          <button className="btn sm" type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>
            Map
          </button>
        </div>
      </div>
      {view === 'sequence' ? (
        <ConstructSequenceViewer doc={doc} />
      ) : (
        <>
          <div className="cmap-modes cmap-map-modes" role="group" aria-label="Map layout">
            <button
              className="btn sm"
              type="button"
              aria-pressed={mode === 'circular'}
              disabled={!canCircular}
              title={canCircular ? 'Circular map' : 'No backbone — linear only'}
              onClick={() => setMode('circular')}
            >
              Circular
            </button>
            <button
              className="btn sm"
              type="button"
              aria-pressed={mode === 'linear'}
              onClick={() => setMode('linear')}
            >
              Linear
            </button>
          </div>
          {mode === 'circular' && canCircular ? <CircularMap doc={doc} /> : <LinearMap doc={doc} />}
          <ul className="cmap-legend">
            {doc.features.slice(0, 8).map((f) => (
              <li key={f.id}>
                <span className="cmap-swatch" style={{ background: f.color }} />
                <span>{f.name}</span>
                <span className="sm">
                  {f.start}–{f.end}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function ConstructMapPanel({
  docs,
  demo,
}: {
  docs: ConstructMapDoc[];
  demo?: boolean;
}) {
  const chrome = useDockablePanel({
    title: 'Construct Map',
    storageKey: 'construct-workbench-v1-map-size',
    popoutName: 'construct-workbench-construct-map',
  });
  const list = useMemo(() => docs, [docs]);
  // Sequence cards are tall; show one at a time so the Geneious layout stays readable in the right column.
  const [activeId, setActiveId] = useState(list[0]?.id ?? '');
  const active = list.find((doc) => doc.id === activeId) ?? list[0];

  return (
    <DockableShell
      title="Construct Map"
      chrome={chrome}
      meta={
        <span className="sm">
          {list.length} map{list.length === 1 ? '' : 's'}
          {demo ? ' · seeded' : ''}
        </span>
      }
    >
      <p className="sm cmap-lead">
        {demo
          ? 'Seeded demo constructs until a selection is on the bench. Sequence view follows Geneious Prime annotations and tracks; Map stays circular when a backbone is present.'
          : 'Sequence view matches Geneious-style annotations, tracks, and layout. Map stays circular when a backbone is present; otherwise linear.'}
      </p>
      {list.length > 1 ? (
        <div className="cmap-modes" role="tablist" aria-label="Construct documents">
          {list.map((doc) => (
            <button
              key={doc.id}
              className="btn sm"
              type="button"
              role="tab"
              aria-selected={active?.id === doc.id}
              aria-pressed={active?.id === doc.id}
              onClick={() => setActiveId(doc.id)}
            >
              {doc.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="cmap-stack">{active ? <MapCard key={active.id} doc={active} /> : null}</div>
    </DockableShell>
  );
}
