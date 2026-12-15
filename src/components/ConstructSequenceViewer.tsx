import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { ConstructMapDoc, MapFeature } from '../model/mapview';
import { mapDocSequence } from '../model/mapview';

const ZOOMS = [50, 100, 200, 400];
/** Per-base button rendering stays readable only for short documents. */
const LETTER_LIMIT = 480;

type TrackKey = MapFeature['track'];

function baseClass(base: string): string {
  if (base === 'A') return 'csv-a';
  if (base === 'C') return 'csv-c';
  if (base === 'G') return 'csv-g';
  if (base === 'T') return 'csv-t';
  if (base === 'U') return 'csv-u';
  return 'csv-other';
}

function residueClass(residue: string): string {
  if ('AVLIMFWP'.includes(residue)) return 'gsv-hydro';
  if ('STYNQC'.includes(residue)) return 'gsv-polar';
  if ('DE'.includes(residue)) return 'gsv-neg';
  if ('KRH'.includes(residue)) return 'gsv-pos';
  return 'gsv-other';
}

function featurePath(f: MapFeature, length: number, width: number, y: number, h: number): string {
  const x1 = ((Math.max(1, f.start) - 1) / length) * width;
  const x2 = (Math.min(length, f.end) / length) * width;
  const tip = Math.min(10, Math.max(5, (x2 - x1) * 0.14));
  if (x2 - x1 < tip + 4) {
    return `M${x1},${y} H${x2} V${y + h} H${x1} Z`;
  }
  return `M${x1},${y} H${x2 - tip} L${x2},${y + h / 2} L${x2 - tip},${y + h} H${x1} Z`;
}

function lanesFor(features: MapFeature[]): { feature: MapFeature; lane: number }[] {
  const ordered = [...features].sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
  const ends: number[] = [];
  return ordered.map((feature) => {
    let lane = ends.findIndex((end) => end < feature.start);
    if (lane < 0) {
      lane = ends.length;
      ends.push(feature.end);
    } else {
      ends[lane] = feature.end;
    }
    return { feature, lane };
  });
}

function sequenceRows(length: number, perLine: number): { start: number; end: number }[] {
  const rows: { start: number; end: number }[] = [];
  for (let start = 1; start <= length; start += perLine) {
    rows.push({ start, end: Math.min(length, start + perLine - 1) });
  }
  return rows;
}

function featureType(f: MapFeature): string {
  if (f.track === 'insert' && /CDS|slot|ORF|Domain|Signal|Extracellular|TM|Intracellular/i.test(f.name)) {
    if (/signal/i.test(f.name)) return 'Signal';
    if (/domain|extracellular|intracellular|tm/i.test(f.name)) return 'Domain';
    if (/orf|cds|slot|\(/i.test(f.name)) return 'CDS';
  }
  if (/ori|origin/i.test(f.name)) return 'ori';
  if (/promoter|CMV|EF1|T7/i.test(f.name)) return 'promoter';
  if (f.track === 'backbone') return 'misc_feature';
  return 'CDS';
}

function trackLabel(track: TrackKey): string {
  return track === 'insert' ? 'Insert track' : 'Backbone track';
}

function highlightClass(feature: MapFeature, highlight: string): string {
  const query = highlight.trim().toLowerCase();
  if (!query) return '';
  const haystack = `${featureType(feature)} ${feature.name} ${feature.track}`.toLowerCase();
  return haystack.includes(query) ? 'is-hit' : 'is-dim';
}

/** Geneious Prime–style sequence view for a construct map document. */
export function ConstructSequenceViewer({ doc }: { doc: ConstructMapDoc }) {
  const sequence = useMemo(() => mapDocSequence(doc), [doc]);
  const isProtein = doc.alphabet === 'protein';
  const longDoc = sequence.length > LETTER_LIMIT;
  const [zoom, setZoom] = useState(100);
  const [wrapped, setWrapped] = useState(true);
  const [showCircularOverview, setShowCircularOverview] = useState(doc.circular);
  const [showLinearView, setShowLinearView] = useState(true);
  const [showSequence, setShowSequence] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [hiddenTracks, setHiddenTracks] = useState<Set<TrackKey>>(() => new Set());
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(() => new Set());
  const [highlight, setHighlight] = useState('');
  const [cursor, setCursor] = useState(1);
  const [trackWidth, setTrackWidth] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    const update = () => setTrackWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [doc.id, doc.length]);

  const zoomIndex = Math.max(0, ZOOMS.indexOf(zoom));
  const letters = zoom >= 200;
  const cell = letters ? Math.round((zoom / 100) * (isProtein ? 28 : 12)) : Math.round((zoom / 100) * (isProtein ? 18 : 9));
  const at = Math.min(sequence.length, Math.max(1, cursor));

  const visibleFeatures = doc.features.filter(
    (f) => showAnnotations && !hiddenTracks.has(f.track) && !hiddenTypes.has(featureType(f)) && f.end >= f.start,
  );
  const covering = visibleFeatures.filter((f) => f.start <= at && f.end >= at);

  const trackOrder: TrackKey[] = ['insert', 'backbone'];
  const tracksPresent = trackOrder.filter((track) => doc.features.some((f) => f.track === track));
  const typeCounts = new Map<string, number>();
  for (const f of doc.features) {
    const type = featureType(f);
    typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1);
  }
  const types = [...typeCounts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => a.type.localeCompare(b.type));

  const jump = (type: string, direction: 1 | -1) => {
    const starts = [
      ...new Set(doc.features.filter((f) => featureType(f) === type).map((f) => f.start)),
    ].sort((a, b) => a - b);
    if (!starts.length) return;
    const next =
      direction > 0
        ? starts.find((start) => start > at) ?? starts[0]
        : [...starts].reverse().find((start) => start < at) ?? starts[starts.length - 1];
    setCursor(next);
  };

  const useLetterGrid = !longDoc;
  const perLine =
    useLetterGrid && wrapped && trackWidth > 0
      ? Math.max(8, Math.floor((trackWidth - 16) / Math.max(6, cell)))
      : useLetterGrid
        ? sequence.length
        : 0;
  const rows = useLetterGrid ? sequenceRows(sequence.length, Math.max(1, perLine || sequence.length)) : [];

  return (
    <section className="csv gsv" aria-label={`${doc.name} sequence view`}>
      <div className="gsv-toolbar">
        <button
          type="button"
          className="btn sm"
          onClick={() => setZoom(ZOOMS[Math.max(0, zoomIndex - 1)])}
          disabled={zoomIndex <= 0}
        >
          Zoom out
        </button>
        <span className="mono">{zoom}%</span>
        <button
          type="button"
          className="btn sm"
          onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zoomIndex + 1)])}
          disabled={zoomIndex >= ZOOMS.length - 1}
        >
          Zoom in
        </button>
        <button type="button" className="btn sm" aria-pressed={showSequence} onClick={() => setShowSequence((v) => !v)}>
          {isProtein ? 'Amino acids' : 'Sequence'}
        </button>
        <button
          type="button"
          className="btn sm"
          aria-pressed={showAnnotations}
          onClick={() => setShowAnnotations((v) => !v)}
        >
          Annotations
        </button>
        {useLetterGrid ? (
          <button type="button" className="btn sm" aria-pressed={wrapped} onClick={() => setWrapped((v) => !v)}>
            Wrap
          </button>
        ) : null}
      </div>
      <p className="sm gsv-inspect">
        {at} {sequence[at - 1] ?? ''}
        {covering.length ? ` · ${covering.map((f) => f.name).join(', ')}` : ''}
        {` · ${sequence.length.toLocaleString()} ${isProtein ? 'aa' : 'bp'}`}
      </p>
      <div className="gsv-stage csv-stage">
        <div className="gsv-main">
          {showCircularOverview && doc.circular ? (
            <div className="csv-circular-overview" aria-label="Circular overview">
              <SequenceCircularOverview doc={doc} features={visibleFeatures} cursor={at} onCursor={setCursor} />
            </div>
          ) : null}
          {showLinearView && showAnnotations ? (
            <ScaledTracks
              features={visibleFeatures}
              length={sequence.length}
              highlight={highlight}
              onCursor={setCursor}
            />
          ) : null}
          {showSequence ? (
            useLetterGrid ? (
              <div
                ref={trackRef}
                className={`gsv-track csv-track${wrapped ? ' wrap' : ' linear'}`}
                style={{ '--gsv-cell': `${cell}px` } as CSSProperties}
              >
                <div className="gsv-lines">
                  {rows.map((row) => (
                    <SequenceLine
                      key={row.start}
                      row={row}
                      sequence={sequence}
                      isProtein={isProtein}
                      letters={letters}
                      cursor={at}
                      wrapped={wrapped}
                      features={visibleFeatures}
                      highlight={highlight}
                      onCursor={setCursor}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <SequenceWindow
                sequence={sequence}
                isProtein={isProtein}
                cursor={at}
                onCursor={setCursor}
                trackRef={trackRef}
              />
            )
          ) : null}
        </div>
        <aside className="gsv-types csv-options" aria-label="Annotations and Tracks">
          <h4>General</h4>
          <div className="csv-layout-toggles" role="group" aria-label="Circular and Linear">
            <label className={`cmap-check${showCircularOverview && doc.circular ? ' is-on' : ''}${doc.circular ? '' : ' is-disabled'}`}>
              <input
                type="checkbox"
                checked={showCircularOverview && doc.circular}
                disabled={!doc.circular}
                onChange={(event) => setShowCircularOverview(event.target.checked)}
              />
              <span>
                <strong>Circular</strong>
                <em>Overview</em>
              </span>
            </label>
            <label className={`cmap-check${showLinearView ? ' is-on' : ''}`}>
              <input
                type="checkbox"
                checked={showLinearView}
                onChange={(event) => setShowLinearView(event.target.checked)}
              />
              <span>
                <strong>Linear</strong>
                <em>View</em>
              </span>
            </label>
            {useLetterGrid ? (
              <label className={`cmap-check${wrapped ? ' is-on' : ''}`}>
                <input type="checkbox" checked={wrapped} onChange={(event) => setWrapped(event.target.checked)} />
                <span>
                  <strong>Wrap</strong>
                  <em>Fit rows to width</em>
                </span>
              </label>
            ) : null}
          </div>
          <h4>Annotations and Tracks</h4>
          <label className="seq-check">
            <input
              type="checkbox"
              checked={showAnnotations}
              onChange={(event) => setShowAnnotations(event.target.checked)}
            />
            <span>Show annotations</span>
          </label>
          <input
            className="search"
            value={highlight}
            placeholder="Highlight name or type"
            aria-label="Highlight annotations"
            onChange={(event) => setHighlight(event.target.value)}
          />
          <p className="sm">
            Tracks stack under the sequence like Geneious. Uncheck a track or type to hide it; annotations stay on the
            document.
          </p>
          {tracksPresent.length ? (
            <ul className="gsv-type-list" aria-label="Tracks">
              {tracksPresent.map((track) => (
                <li key={track} className="gsv-type-row">
                  <label className="seq-check">
                    <input
                      type="checkbox"
                      checked={!hiddenTracks.has(track)}
                      aria-label={`Show ${track} track`}
                      onChange={(event) => {
                        setHiddenTracks((prev) => {
                          const next = new Set(prev);
                          if (event.target.checked) next.delete(track);
                          else next.add(track);
                          return next;
                        });
                      }}
                    />
                    <span className="gsv-type-name">
                      <span className="nm">{trackLabel(track)}</span>
                      <span className="n">{doc.features.filter((f) => f.track === track).length}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
          <ul className="gsv-type-list">
            {types.map((item) => {
              const color = doc.features.find((f) => featureType(f) === item.type)?.color ?? '#A8B3C2';
              return (
                <li key={item.type} className="gsv-type-row">
                  <label className="seq-check">
                    <input
                      type="checkbox"
                      checked={!hiddenTypes.has(item.type)}
                      aria-label={`Show ${item.type}`}
                      onChange={(event) => {
                        setHiddenTypes((prev) => {
                          const next = new Set(prev);
                          if (event.target.checked) next.delete(item.type);
                          else next.add(item.type);
                          return next;
                        });
                      }}
                    />
                    <span className="gsv-type-swatch" style={{ background: color }} aria-hidden="true" />
                    <span className="gsv-type-name">
                      <span className="nm">{item.type}</span>
                      <span className="n">{item.count}</span>
                    </span>
                  </label>
                  <button type="button" className="btn sm" aria-label={`Previous ${item.type}`} onClick={() => jump(item.type, -1)}>
                    Prev
                  </button>
                  <button type="button" className="btn sm" aria-label={`Next ${item.type}`} onClick={() => jump(item.type, 1)}>
                    Next
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </section>
  );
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

function SequenceCircularOverview({
  doc,
  features,
  cursor,
  onCursor,
}: {
  doc: ConstructMapDoc;
  features: MapFeature[];
  cursor: number;
  onCursor: (position: number) => void;
}) {
  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const band = 11;
  const insert = features.filter((f) => f.track === 'insert');
  const backbone = features.filter((f) => f.track === 'backbone');
  const rings = backbone.length ? [insert, backbone] : [features];
  const cursorA = ((cursor - 1) / Math.max(1, doc.length)) * Math.PI * 2 - Math.PI / 2;

  return (
    <svg className="cmap-svg cmap-circular csv-circ-svg" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${doc.name} circular overview`}>
      <circle cx={cx} cy={cy} r={r} fill="none" className="cmap-backbone-ring" />
      {rings.map((ringFeatures, ring) => {
        const mid = r - (ring === 0 ? band * 0.1 : band * 1.1);
        const r0 = mid - band / 2;
        const r1 = mid + band / 2;
        return ringFeatures.map((f) => {
          const a0 = (f.start / doc.length) * Math.PI * 2 - Math.PI / 2;
          const a1 = Math.max(a0 + 0.02, (f.end / doc.length) * Math.PI * 2 - Math.PI / 2);
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const midA = (a0 + a1) / 2;
          const path = [
            `M${cx + r0 * Math.cos(a0)},${cy + r0 * Math.sin(a0)}`,
            `A${r0},${r0} 0 ${large} 1 ${cx + r0 * Math.cos(a1)},${cy + r0 * Math.sin(a1)}`,
            `L${cx + r1 * Math.cos(a1)},${cy + r1 * Math.sin(a1)}`,
            `A${r1},${r1} 0 ${large} 0 ${cx + r1 * Math.cos(a0)},${cy + r1 * Math.sin(a0)}`,
            'Z',
          ].join(' ');
          const arcLen = (a1 - a0) * mid;
          return (
            <g key={f.id} style={{ cursor: 'pointer' }} onClick={() => onCursor(f.start)}>
              <path d={path} fill={f.color} stroke="rgba(0,0,0,.18)" strokeWidth={0.5}>
                <title>{`${f.name} · ${f.start}–${f.end}`}</title>
              </path>
              {arcLen > 26 ? (
                <text
                  x={cx + mid * Math.cos(midA)}
                  y={cy + mid * Math.sin(midA)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="cmap-feat-label"
                  fill={labelContrast(f.color)}
                  transform={`rotate(${(midA * 180) / Math.PI + 90}, ${cx + mid * Math.cos(midA)}, ${cy + mid * Math.sin(midA)})`}
                >
                  {f.name.length > 12 ? `${f.name.slice(0, 10)}…` : f.name}
                </text>
              ) : null}
            </g>
          );
        });
      })}
      <line
        x1={cx}
        y1={cy}
        x2={cx + (r + 10) * Math.cos(cursorA)}
        y2={cy + (r + 10) * Math.sin(cursorA)}
        className="csv-cursor-ray"
      />
      <text x={cx} y={cy - 4} textAnchor="middle" className="cmap-label">
        {doc.name.length > 22 ? `${doc.name.slice(0, 20)}…` : doc.name}
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" className="cmap-muted">
        {doc.length.toLocaleString()} bp
      </text>
    </svg>
  );
}

function ScaledTracks({
  features,
  length,
  highlight,
  onCursor,
}: {
  features: MapFeature[];
  length: number;
  highlight: string;
  onCursor: (position: number) => void;
}) {
  const tracks: TrackKey[] = ['insert', 'backbone'];
  const width = 320;
  return (
    <div className="gsv-overview csv-overview" aria-label="Annotation tracks">
      <p className="sm">
        {features.length} annotation{features.length === 1 ? '' : 's'} · Geneious-style directed arrows
      </p>
      {tracks.map((track) => {
        const inTrack = features.filter((f) => f.track === track);
        if (!inTrack.length) return null;
        const placed = lanesFor(inTrack);
        const laneCount = placed.reduce((max, item) => Math.max(max, item.lane + 1), 0);
        const rowH = 14;
        const height = 4 + laneCount * (rowH + 4);
        return (
          <div key={track} className="csv-track-row">
            <div className="csv-track-label sm">{track === 'insert' ? 'Insert' : 'Backbone'}</div>
            <svg className="cmap-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${track} track`}>
              <line x1={0} y1={height - 1} x2={width} y2={height - 1} className="cmap-ruler" />
              {placed.map(({ feature, lane }) => {
                const y = 2 + lane * (rowH + 4);
                return (
                  <path
                    key={feature.id}
                    d={featurePath(feature, length, width, y, rowH)}
                    fill={feature.color}
                    stroke="rgba(0,0,0,.25)"
                    strokeWidth={0.6}
                    className={highlightClass(feature, highlight)}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onCursor(feature.start)}
                  >
                    <title>{`${feature.name} · ${feature.start}–${feature.end}`}</title>
                  </path>
                );
              })}
            </svg>
          </div>
        );
      })}
      <div className="gsv-overview-scale" aria-hidden="true">
        <span>1</span>
        <span>{length.toLocaleString()}</span>
      </div>
    </div>
  );
}

function SequenceWindow({
  sequence,
  isProtein,
  cursor,
  onCursor,
  trackRef,
}: {
  sequence: string;
  isProtein: boolean;
  cursor: number;
  onCursor: (position: number) => void;
  trackRef: RefObject<HTMLDivElement | null>;
}) {
  const cols = 60;
  const rows: string[] = [];
  for (let i = 0; i < sequence.length; i += cols) {
    rows.push(sequence.slice(i, i + cols));
  }
  return (
    <div ref={trackRef} className="csv-seq-window" aria-label={isProtein ? 'Amino acids' : 'Nucleotides'}>
      {rows.map((row, index) => {
        const start = index * cols + 1;
        return (
          <div key={start}>
            <span className="sm" style={{ display: 'inline-block', width: 52 }}>
              {start}
            </span>
            {row.split('').map((ch, offset) => {
              const pos = start + offset;
              const cls = isProtein ? residueClass(ch) : baseClass(ch);
              return (
                <button
                  key={pos}
                  type="button"
                  data-pos={pos}
                  className={`gsv-res ${cls}${pos === cursor ? ' on' : ''}`}
                  style={{ width: '1.05ch', minWidth: '1.05ch', display: 'inline-block' }}
                  aria-pressed={pos === cursor}
                  onClick={() => onCursor(pos)}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function SequenceLine({
  row,
  sequence,
  isProtein,
  letters,
  cursor,
  wrapped,
  features,
  highlight,
  onCursor,
}: {
  row: { start: number; end: number };
  sequence: string;
  isProtein: boolean;
  letters: boolean;
  cursor: number;
  wrapped: boolean;
  features: MapFeature[];
  highlight: string;
  onCursor: (position: number) => void;
}) {
  const positions: number[] = [];
  for (let position = row.start; position <= row.end; position += 1) positions.push(position);
  void features;
  void highlight;
  return (
    <div className="gsv-line">
      {wrapped ? <div className="gsv-line-no">{row.start}</div> : null}
      <div className="gsv-row gsv-ruler" aria-hidden="true">
        {positions.map((position) => (
          <span key={position} className="gsv-res">
            {position % 10 === 0 || position === row.start ? position : ''}
          </span>
        ))}
      </div>
      <div className="gsv-row" role="list" aria-label={isProtein ? 'Amino acids' : 'Nucleotides'}>
        {positions.map((position) => {
          const residue = sequence[position - 1] ?? '';
          return (
            <button
              key={position}
              type="button"
              role="listitem"
              data-pos={position}
              className={`gsv-res ${isProtein ? residueClass(residue) : baseClass(residue)}${position === cursor ? ' on' : ''}`}
              aria-pressed={position === cursor}
              onClick={() => onCursor(position)}
            >
              {letters && isProtein ? residue : residue}
            </button>
          );
        })}
      </div>
    </div>
  );
}
