import { useMemo, useState } from 'react';
import type { ConstructMapDoc, MapFeature } from '../model/mapview';
import { ConstructSequenceViewer } from './ConstructSequenceViewer';
import { DockableShell, useDockablePanel } from './panelChrome';

function featurePath(f: MapFeature, length: number, width: number, y: number, h: number): string {
  const x1 = (f.start / length) * width;
  const x2 = (f.end / length) * width;
  const tip = Math.min(10, Math.max(5, (x2 - x1) * 0.14));
  if (x2 - x1 < tip + 4) {
    return `M${x1},${y} H${x2} V${y + h} H${x1} Z`;
  }
  return `M${x1},${y} H${x2 - tip} L${x2},${y + h / 2} L${x2 - tip},${y + h} H${x1} Z`;
}

function labelContrast(hex: string): string {
  const raw = hex.replace('#', '');
  if (raw.length < 6) return '#141414';
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? '#141414' : '#FFFFFF';
}

function tickStep(length: number): number {
  if (length <= 200) return 50;
  if (length <= 1000) return 100;
  if (length <= 5000) return 200;
  if (length <= 15000) return 500;
  return 1000;
}

function LinearMap({ doc, width = 320 }: { doc: ConstructMapDoc; width?: number }) {
  const insert = doc.features.filter((f) => f.track === 'insert');
  const backbone = doc.features.filter((f) => f.track === 'backbone');
  const rows = backbone.length ? [insert, backbone] : [insert.length ? insert : doc.features];
  const rowH = 16;
  const gap = 26;
  const topPad = 22;
  const bottomPad = 18;
  const height = topPad + rows.length * gap + bottomPad;
  const step = tickStep(doc.length);
  const ticks: number[] = [];
  for (let n = 0; n <= doc.length; n += step) ticks.push(n);
  if (ticks[ticks.length - 1] !== doc.length) ticks.push(doc.length);
  const unit = doc.circular ? 'bp' : doc.alphabet === 'protein' ? 'aa' : 'bp';

  return (
    <svg className="cmap-svg cmap-linear" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${doc.name} linear map`}>
      <text x={0} y={12} className="cmap-label">
        {doc.name}
      </text>
      <text x={width} y={12} textAnchor="end" className="cmap-muted">
        {doc.length.toLocaleString()} {unit}
      </text>
      {rows.map((features, row) => {
        const y = topPad + row * gap;
        return (
          <g key={row}>
            <line x1={0} y1={y + rowH / 2} x2={width} y2={y + rowH / 2} className="cmap-backbone" />
            {features.map((f) => {
              const x1 = (f.start / doc.length) * width;
              const x2 = (f.end / doc.length) * width;
              const mid = (x1 + x2) / 2;
              const showLabel = x2 - x1 > 36;
              return (
                <g key={f.id}>
                  <path d={featurePath(f, doc.length, width, y, rowH)} fill={f.color} stroke="rgba(0,0,0,.28)" strokeWidth={0.7}>
                    <title>{`${f.name} · ${f.start}–${f.end}`}</title>
                  </path>
                  {showLabel ? (
                    <text
                      x={mid}
                      y={y + rowH / 2 + 3.5}
                      textAnchor="middle"
                      className="cmap-feat-label"
                      fill={labelContrast(f.color)}
                    >
                      {f.name.length > 18 ? `${f.name.slice(0, 16)}…` : f.name}
                    </text>
                  ) : null}
                </g>
              );
            })}
            {row === rows.length - 1
              ? ticks.map((n) => {
                  const x = (n / doc.length) * width;
                  const edge = n === 0 || n === doc.length;
                  return (
                    <g key={n}>
                      <line x1={x} y1={y + rowH + 2} x2={x} y2={y + rowH + (edge ? 7 : 5)} className="cmap-tick" />
                      {edge || n % (step * 2) === 0 ? (
                        <text x={x} y={y + rowH + 16} textAnchor={n === 0 ? 'start' : n === doc.length ? 'end' : 'middle'} className="cmap-tick-label">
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

function circularArcPath(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
): string {
  const span = a1 - a0;
  const large = span > Math.PI ? 1 : 0;
  return [
    `M${cx + r0 * Math.cos(a0)},${cy + r0 * Math.sin(a0)}`,
    `A${r0},${r0} 0 ${large} 1 ${cx + r0 * Math.cos(a1)},${cy + r0 * Math.sin(a1)}`,
    `L${cx + r1 * Math.cos(a1)},${cy + r1 * Math.sin(a1)}`,
    `A${r1},${r1} 0 ${large} 0 ${cx + r1 * Math.cos(a0)},${cy + r1 * Math.sin(a0)}`,
    'Z',
  ].join(' ');
}

function CircularMap({ doc, size = 180 }: { doc: ConstructMapDoc; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const band = 12;
  const step = tickStep(doc.length);
  const ticks: number[] = [];
  for (let n = 0; n < doc.length; n += step) ticks.push(n);
  const insert = doc.features.filter((f) => f.track === 'insert');
  const backbone = doc.features.filter((f) => f.track === 'backbone');
  const rings: MapFeature[][] = backbone.length ? [insert, backbone] : [doc.features];

  return (
    <svg className="cmap-svg cmap-circular" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${doc.name} circular map`}>
      <circle cx={cx} cy={cy} r={r} fill="none" className="cmap-backbone-ring" />
      {ticks.map((n) => {
        const a = (n / doc.length) * Math.PI * 2 - Math.PI / 2;
        const inner = r + 2;
        const outer = r + 8;
        const labelR = r + 16;
        return (
          <g key={n}>
            <line
              x1={cx + inner * Math.cos(a)}
              y1={cy + inner * Math.sin(a)}
              x2={cx + outer * Math.cos(a)}
              y2={cy + outer * Math.sin(a)}
              className="cmap-tick"
            />
            {n % (step * 2) === 0 || n === 0 ? (
              <text
                x={cx + labelR * Math.cos(a)}
                y={cy + labelR * Math.sin(a)}
                textAnchor="middle"
                dominantBaseline="middle"
                className="cmap-tick-label"
              >
                {n.toLocaleString()}
              </text>
            ) : null}
          </g>
        );
      })}
      {rings.map((features, ring) => {
        const mid = r - (ring === 0 ? band * 0.15 : band * 1.15);
        const r0 = mid - band / 2;
        const r1 = mid + band / 2;
        return features.map((f) => {
          const a0 = (f.start / doc.length) * Math.PI * 2 - Math.PI / 2;
          const a1 = Math.max(a0 + 0.02, (f.end / doc.length) * Math.PI * 2 - Math.PI / 2);
          const midA = (a0 + a1) / 2;
          const arcLen = (a1 - a0) * mid;
          const showLabel = arcLen > 28;
          return (
            <g key={f.id}>
              <path d={circularArcPath(cx, cy, r0, r1, a0, a1)} fill={f.color} stroke="rgba(0,0,0,.18)" strokeWidth={0.5}>
                <title>{`${f.name} · ${f.start}–${f.end}`}</title>
              </path>
              {showLabel ? (
                <text
                  x={cx + mid * Math.cos(midA)}
                  y={cy + mid * Math.sin(midA)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="cmap-feat-label"
                  fill={labelContrast(f.color)}
                  transform={`rotate(${(midA * 180) / Math.PI + 90}, ${cx + mid * Math.cos(midA)}, ${cy + mid * Math.sin(midA)})`}
                >
                  {f.name.length > 14 ? `${f.name.slice(0, 12)}…` : f.name}
                </text>
              ) : null}
            </g>
          );
        });
      })}
      <text x={cx} y={cy - 6} textAnchor="middle" className="cmap-label cmap-center-name">
        {doc.name.length > 28 ? `${doc.name.slice(0, 26)}…` : doc.name}
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" className="cmap-muted">
        {doc.length.toLocaleString()} bp
      </text>
    </svg>
  );
}

type LayoutMode = 'circular' | 'linear';

function MapLayoutToggle({
  mode,
  onChange,
  canCircular,
  name,
}: {
  mode: LayoutMode;
  onChange: (mode: LayoutMode) => void;
  canCircular: boolean;
  name: string;
}) {
  return (
    <div className="cmap-layout" role="group" aria-label="Map layout">
      <div className="cmap-layout-title">Layout</div>
      <label className={`cmap-check${mode === 'circular' ? ' is-on' : ''}${canCircular ? '' : ' is-disabled'}`}>
        <input
          type="radio"
          name={name}
          checked={mode === 'circular'}
          disabled={!canCircular}
          onChange={() => onChange('circular')}
        />
        <span>
          <strong>Circular</strong>
          <em>Overview ring with annotation arrows</em>
        </span>
      </label>
      <label className={`cmap-check${mode === 'linear' ? ' is-on' : ''}`}>
        <input type="radio" name={name} checked={mode === 'linear'} onChange={() => onChange('linear')} />
        <span>
          <strong>Linear</strong>
          <em>Directed tracks along the backbone</em>
        </span>
      </label>
      {!canCircular ? <p className="sm cmap-layout-note">No circular backbone — linear only.</p> : null}
    </div>
  );
}

function MapCard({
  doc,
  view,
  layout,
  onLayout,
}: {
  doc: ConstructMapDoc;
  view: 'map' | 'sequence';
  layout: LayoutMode;
  onLayout: (mode: LayoutMode) => void;
}) {
  const canCircular = doc.circular;

  return (
    <div className="cmap-card">
      <div className="cmap-card-h">
        <div>
          <div className="cmap-title">{doc.name}</div>
          <div className="sm">{doc.note}</div>
        </div>
      </div>
      {view === 'sequence' ? (
        <ConstructSequenceViewer doc={doc} />
      ) : (
        <div className="cmap-map-stage">
          <div className="cmap-map-canvas">
            {layout === 'circular' ? <CircularMap doc={doc} /> : <LinearMap doc={doc} />}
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
          </div>
          <aside className="cmap-options" aria-label="Map options">
            <div className="cmap-options-h">General</div>
            <MapLayoutToggle mode={layout} onChange={onLayout} canCircular={canCircular} name={`cmap-layout-${doc.id}`} />
            <label className="cmap-check is-on is-static">
              <input type="checkbox" checked readOnly />
              <span>
                <strong>Annotations</strong>
                <em>Colored directed features</em>
              </span>
            </label>
          </aside>
        </div>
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
    id: 'construct-map',
    title: 'Construct Map',
    storageKey: 'construct-workbench-v1-map-size',
    popoutName: 'construct-workbench-construct-map',
  });
  const list = useMemo(() => docs, [docs]);
  const [activeId, setActiveId] = useState(list[0]?.id ?? '');
  const active = list.find((doc) => doc.id === activeId) ?? list[0];
  const [view, setView] = useState<'map' | 'sequence'>('map');
  const [mode, setMode] = useState<LayoutMode>('circular');
  const canCircular = Boolean(active?.circular);
  const layout: LayoutMode = mode === 'circular' && canCircular ? 'circular' : 'linear';

  function chooseLayout(next: LayoutMode) {
    setMode(next);
    setView('map');
  }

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
      <div className="cmap-toolbar" aria-label="Construct map controls">
        <div className="cmap-seg cmap-seg-primary" role="group" aria-label="Circular or Linear">
          <button
            className="btn sm"
            type="button"
            aria-pressed={view === 'map' && layout === 'circular'}
            disabled={!canCircular}
            title={canCircular ? 'Circular construct map' : 'No backbone — linear only'}
            onClick={() => chooseLayout('circular')}
          >
            Circular
          </button>
          <button
            className="btn sm"
            type="button"
            aria-pressed={view === 'map' && layout === 'linear'}
            title="Linear construct map"
            onClick={() => chooseLayout('linear')}
          >
            Linear
          </button>
        </div>
        <div className="cmap-modes" role="tablist" aria-label="Construct view">
          <button
            className="btn sm"
            type="button"
            role="tab"
            aria-selected={view === 'map'}
            aria-pressed={view === 'map'}
            onClick={() => setView('map')}
          >
            Map
          </button>
          <button
            className="btn sm"
            type="button"
            role="tab"
            aria-selected={view === 'sequence'}
            aria-pressed={view === 'sequence'}
            onClick={() => setView('sequence')}
          >
            Sequence
          </button>
        </div>
      </div>
      <p className="sm cmap-lead">
        {demo ? 'Seeded demo maps until a selection is on the bench.' : 'Map overview and Geneious-style sequence for the active construct.'}
      </p>
      {list.length > 1 ? (
        <div className="cmap-modes cmap-docs" role="tablist" aria-label="Construct documents">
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
      <div className="cmap-stack">
        {active ? <MapCard key={active.id} doc={active} view={view} layout={layout} onLayout={chooseLayout} /> : null}
      </div>
    </DockableShell>
  );
}
