import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { ConstructMapDoc, MapFeature } from '../model/mapview';
import { mapDocSequence } from '../model/mapview';
import { characterizedTranslations, translateDna } from '../model/sequences';

const ZOOMS = [50, 100, 200, 400];
/** Letter grid stays readable when wrapped; long linear rows still use a window. */
const LINEAR_LETTER_LIMIT = 600;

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

function labelContrast(hex: string): string {
  const raw = hex.replace('#', '');
  if (raw.length < 6) return '#141414';
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? '#141414' : '#FFFFFF';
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

function sequenceRows(length: number, perLine: number): { start: number; end: number }[] {
  const rows: { start: number; end: number }[] = [];
  for (let start = 1; start <= length; start += perLine) {
    rows.push({ start, end: Math.min(length, start + perLine - 1) });
  }
  return rows;
}

function lanesFor(features: MapFeature[], row: { start: number; end: number }): { feature: MapFeature; lane: number; start: number; end: number }[] {
  const overlapping = features
    .filter((f) => f.end >= row.start && f.start <= row.end)
    .map((f) => ({
      feature: f,
      start: Math.max(row.start, f.start),
      end: Math.min(row.end, f.end),
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end || a.feature.name.localeCompare(b.feature.name));
  const ends: number[] = [];
  return overlapping.map((item) => {
    let lane = ends.findIndex((end) => end < item.start);
    if (lane < 0) {
      lane = ends.length;
      ends.push(item.end);
    } else {
      ends[lane] = item.end;
    }
    return { ...item, lane };
  });
}

/** Frame-1 translation glyph under each codon (middle base), Geneious-style. */
function translationAt(dna: string, position: number): string {
  const i = position - 1;
  if (i < 0 || i >= dna.length) return '';
  const codonStart = Math.floor(i / 3) * 3;
  if (i !== codonStart + 1 && !(codonStart + 2 >= dna.length && i === codonStart)) return '';
  const codon = dna.slice(codonStart, codonStart + 3);
  if (codon.length < 3) return '';
  return translateDna(codon);
}

/** Geneious Prime–style sequence view: light track, annotations + residues together, Translation. */
export function ConstructSequenceViewer({ doc }: { doc: ConstructMapDoc }) {
  const sequence = useMemo(() => mapDocSequence(doc), [doc]);
  const isProtein = doc.alphabet === 'protein';
  const [zoom, setZoom] = useState(100);
  const [wrapped, setWrapped] = useState(true);
  const [showCircularOverview, setShowCircularOverview] = useState(false);
  const [showSequence, setShowSequence] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [hiddenTracks, setHiddenTracks] = useState<Set<TrackKey>>(() => new Set());
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(() => new Set());
  const [highlight, setHighlight] = useState('');
  const [cursor, setCursor] = useState(1);
  const [trackWidth, setTrackWidth] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  const reverseDna = useMemo(() => {
    if (!isProtein) return '';
    return characterizedTranslations(doc.id, sequence)[0]?.dna ?? '';
  }, [doc.id, isProtein, sequence]);

  useEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    const update = () => setTrackWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [doc.id, doc.length, wrapped, zoom]);

  const zoomIndex = Math.max(0, ZOOMS.indexOf(zoom));
  const letters = zoom >= 200;
  const cell = letters
    ? Math.round((zoom / 100) * (isProtein ? 28 : 14))
    : Math.round((zoom / 100) * (isProtein ? 18 : 11));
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
    const starts = [...new Set(doc.features.filter((f) => featureType(f) === type).map((f) => f.start))].sort(
      (a, b) => a - b,
    );
    if (!starts.length) return;
    const next =
      direction > 0
        ? starts.find((start) => start > at) ?? starts[0]
        : [...starts].reverse().find((start) => start < at) ?? starts[starts.length - 1];
    setCursor(next);
  };

  // Long plasmids must keep a stable column count — fitting one cell-width into a narrow
  // right column would create thousands of 8-base rows and blow out the panel height.
  const longDoc = sequence.length > LINEAR_LETTER_LIMIT;
  const useLetterGrid = !longDoc || wrapped;
  const fitted =
    useLetterGrid && wrapped && trackWidth > 0
      ? Math.max(8, Math.floor((trackWidth - 16) / Math.max(6, cell)))
      : 0;
  const perLine = !useLetterGrid
    ? 0
    : wrapped
      ? longDoc
        ? Math.max(40, Math.min(60, fitted || 60))
        : Math.max(8, fitted || 40)
      : sequence.length;
  const rows = useLetterGrid ? sequenceRows(sequence.length, Math.max(1, perLine || sequence.length)) : [];

  const translationHint = isProtein
    ? reverseDna
      ? reverseDna.slice((at - 1) * 3, at * 3)
      : ''
    : translationAt(sequence, at);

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
          aria-pressed={showTranslation}
          onClick={() => setShowTranslation((v) => !v)}
          title={isProtein ? 'Show reverse translation under residues' : 'Show amino-acid translation under nucleotides'}
        >
          Translation
        </button>
        <button
          type="button"
          className="btn sm"
          aria-pressed={showAnnotations}
          onClick={() => setShowAnnotations((v) => !v)}
        >
          Annotations
        </button>
        <button
          type="button"
          className="btn sm"
          aria-pressed={!wrapped}
          title="Show the sequence as one unwrapped track"
          onClick={() => setWrapped(false)}
        >
          Unwrap
        </button>
        <button
          type="button"
          className="btn sm"
          aria-pressed={wrapped}
          title="Wrap the sequence into rows"
          onClick={() => setWrapped(true)}
        >
          Wrap
        </button>
      </div>
      <p className="sm gsv-inspect">
        {at} {sequence[at - 1] ?? ''}
        {translationHint ? ` ${translationHint}` : ''}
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
          {showSequence || showAnnotations || showTranslation ? (
            useLetterGrid ? (
              <div
                ref={trackRef}
                className={`gsv-track csv-track csv-geneious${wrapped ? ' wrap' : ' linear'}`}
                style={{ '--gsv-cell': `${cell}px` } as CSSProperties}
              >
                <div className="gsv-lines">
                  {rows.map((row) => (
                    <SequenceLine
                      key={row.start}
                      row={row}
                      sequence={sequence}
                      reverseDna={reverseDna}
                      isProtein={isProtein}
                      letters={letters}
                      cursor={at}
                      wrapped={wrapped}
                      showSequence={showSequence}
                      showTranslation={showTranslation}
                      showAnnotations={showAnnotations}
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
                features={visibleFeatures}
                showAnnotations={showAnnotations}
                showTranslation={showTranslation}
                reverseDna={reverseDna}
              />
            )
          ) : null}
        </div>
        <aside className="gsv-types csv-options" aria-label="Annotations and Tracks">
          <h4>General</h4>
          <div className="csv-layout-toggles" role="group" aria-label="Sequence display">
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
            <label className={`cmap-check${showTranslation ? ' is-on' : ''}`}>
              <input
                type="checkbox"
                checked={showTranslation}
                onChange={(event) => setShowTranslation(event.target.checked)}
              />
              <span>
                <strong>Translation</strong>
                <em>{isProtein ? 'Reverse translation' : 'Amino acids under DNA'}</em>
              </span>
            </label>
            <label className={`cmap-check${wrapped ? ' is-on' : ''}`}>
              <input type="checkbox" checked={wrapped} onChange={(event) => setWrapped(event.target.checked)} />
              <span>
                <strong>Wrap</strong>
                <em>Fit rows to width</em>
              </span>
            </label>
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
          <p className="sm">Annotations draw on the same light sequence track as the residues, like Geneious.</p>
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

function SequenceWindow({
  sequence,
  isProtein,
  cursor,
  onCursor,
  trackRef,
  features,
  showAnnotations,
  showTranslation,
  reverseDna,
}: {
  sequence: string;
  isProtein: boolean;
  cursor: number;
  onCursor: (position: number) => void;
  trackRef: RefObject<HTMLDivElement | null>;
  features: MapFeature[];
  showAnnotations: boolean;
  showTranslation: boolean;
  reverseDna: string;
}) {
  const cols = 60;
  const rows = sequenceRows(sequence.length, cols);
  return (
    <div ref={trackRef} className="csv-seq-window csv-geneious" aria-label={isProtein ? 'Amino acids' : 'Nucleotides'}>
      {rows.map((row) => (
        <SequenceLine
          key={row.start}
          row={row}
          sequence={sequence}
          reverseDna={reverseDna}
          isProtein={isProtein}
          letters={false}
          cursor={cursor}
          wrapped
          showSequence
          showTranslation={showTranslation}
          showAnnotations={showAnnotations}
          features={features}
          highlight=""
          onCursor={onCursor}
        />
      ))}
    </div>
  );
}

function SequenceLine({
  row,
  sequence,
  reverseDna,
  isProtein,
  letters,
  cursor,
  wrapped,
  showSequence,
  showTranslation,
  showAnnotations,
  features,
  highlight,
  onCursor,
}: {
  row: { start: number; end: number };
  sequence: string;
  reverseDna: string;
  isProtein: boolean;
  letters: boolean;
  cursor: number;
  wrapped: boolean;
  showSequence: boolean;
  showTranslation: boolean;
  showAnnotations: boolean;
  features: MapFeature[];
  highlight: string;
  onCursor: (position: number) => void;
}) {
  const positions: number[] = [];
  for (let position = row.start; position <= row.end; position += 1) positions.push(position);
  const lanes = showAnnotations ? lanesFor(features, row) : [];
  const laneCount = lanes.reduce((max, item) => Math.max(max, item.lane + 1), 0);
  const span = `calc(${positions.length} * var(--gsv-cell))`;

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
      {laneCount > 0 ? (
        <div className="gsv-ann" style={{ height: laneCount * 18, width: span }}>
          {lanes.map((item) => (
            <button
              key={item.feature.id}
              type="button"
              className={`gsv-ann-bar csv-ann-arrow ${highlightClass(item.feature, highlight)}`}
              style={{
                background: item.feature.color,
                color: labelContrast(item.feature.color),
                left: `calc(${item.start - row.start} * var(--gsv-cell))`,
                width: `calc(${item.end - item.start + 1} * var(--gsv-cell))`,
                top: item.lane * 18 + 2,
              }}
              title={`${item.feature.name} · ${item.feature.start}–${item.feature.end}`}
              onClick={() => onCursor(item.feature.start)}
            >
              {item.feature.name}
            </button>
          ))}
        </div>
      ) : null}
      {showSequence ? (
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
      ) : null}
      {showTranslation ? (
        <div className="gsv-row gsv-dna csv-translation" aria-label={isProtein ? 'Reverse translation' : 'Translation'}>
          {positions.map((position) => {
            if (isProtein) {
              const codon = reverseDna.slice((position - 1) * 3, position * 3);
              return (
                <span key={position} className={`gsv-res${position === cursor ? ' on' : ''}`}>
                  {codon}
                </span>
              );
            }
            const aa = translationAt(sequence, position);
            return (
              <span key={position} className={`gsv-res${position === cursor ? ' on' : ''}`}>
                {aa}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
