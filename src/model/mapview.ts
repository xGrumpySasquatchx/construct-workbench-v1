import type { ProteinDraft, Seed, Vector } from './types';
import { chosenTranslation } from './proteins';

/** Geneious-style annotation colours (CDS yellow, origin azure, misc grey, plus part hues). */
export const MAP_COLORS = {
  cds: '#F5D76E',
  promoter: '#7EB6FF',
  origin: '#7EC8DC',
  marker: '#D096BB',
  insert: '#5FC5A2',
  backbone: '#A8B3C2',
  domain: '#E89B7B',
  linker: '#B6A2E0',
} as const;

export interface MapFeature {
  id: string;
  name: string;
  start: number;
  end: number;
  color: string;
  track: 'insert' | 'backbone';
}

export interface ConstructMapDoc {
  id: string;
  name: string;
  length: number;
  circular: boolean;
  /** Nucleotide constructs use DNA; protein drafts use amino acids. */
  alphabet: 'dna' | 'protein';
  /** Optional real residues; otherwise a deterministic dummy sequence is synthesized. */
  sequence?: string;
  features: MapFeature[];
  note: string;
}

/** Sequence for a map document: real residues when present, else seeded dummy DNA/protein. */
export function mapDocSequence(doc: ConstructMapDoc): string {
  if (doc.sequence && doc.sequence.length) {
    if (doc.sequence.length === doc.length) return doc.sequence;
    if (doc.sequence.length > doc.length) return doc.sequence.slice(0, doc.length);
    return doc.sequence.padEnd(doc.length, doc.alphabet === 'protein' ? 'A' : 'N');
  }
  if (doc.alphabet === 'protein') {
    const aa = 'ACDEFGHIKLMNPQRSTVWY';
    let h = 0;
    for (let i = 0; i < doc.id.length; i++) h = (h * 33 + doc.id.charCodeAt(i)) >>> 0;
    let out = '';
    for (let i = 0; i < doc.length; i++) {
      h = (h * 1664525 + 1013904223) >>> 0;
      out += aa[h % aa.length];
    }
    return out;
  }
  const bases = 'ACGT';
  let h = 0;
  for (let i = 0; i < doc.id.length; i++) h = (h * 33 + doc.id.charCodeAt(i)) >>> 0;
  const chars = new Array<string>(doc.length);
  for (let i = 0; i < doc.length; i++) {
    h = (h * 1664525 + 1013904223) >>> 0;
    chars[i] = bases[h % 4];
  }
  // Bias insert spans toward AT-rich dummy CDS-like content for readability in the viewer.
  for (const f of doc.features) {
    if (f.track !== 'insert') continue;
    for (let pos = Math.max(1, f.start); pos <= Math.min(doc.length, f.end); pos++) {
      h = (h * 1103515245 + 12345) >>> 0;
      chars[pos - 1] = 'ATGC'[h % 4];
    }
  }
  return chars.join('');
}

const DEMO_VECTOR_IDS = ['pDM-scFv-His', 'pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT'] as const;

function hashLen(seed: string, base: number, span: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return base + (h % span);
}

function feature(
  id: string,
  name: string,
  start: number,
  end: number,
  color: string,
  track: MapFeature['track'],
): MapFeature {
  return { id, name, start, end, color, track };
}

/** Build a Geneious-like map document for one vector, using seeded dummy lengths. */
export function vectorMapDoc(vector: Vector): ConstructMapDoc {
  const backbone = hashLen(vector.id, 3200, 1800);
  const insert = vector.needsInsert === 'Yes' ? hashLen(`${vector.id}:ins`, 450, 900) : 0;
  const length = backbone + insert;
  const features: MapFeature[] = [];
  let cursor = 1;

  if (vector.promoter) {
    const end = cursor + 180;
    features.push(feature(`${vector.id}-prom`, vector.promoter.split('+')[0].trim(), cursor, end, MAP_COLORS.promoter, 'backbone'));
    cursor = end + 1;
  }

  if (insert > 0) {
    const insertStart = cursor;
    const insertEnd = insertStart + insert - 1;
    features.push(feature(`${vector.id}-ins`, vector.insert || 'Insert', insertStart, insertEnd, MAP_COLORS.insert, 'insert'));
    (vector.slots ?? []).forEach((slot, i) => {
      const span = Math.max(60, Math.floor(insert / Math.max(1, vector.slots.length)));
      const start = insertStart + i * span;
      const end = Math.min(insertEnd, start + span - 12);
      features.push(
        feature(`${vector.id}-slot-${i}`, slot.t + (slot.pos ? ` (${slot.pos})` : ''), start, end, MAP_COLORS.cds, 'insert'),
      );
    });
    cursor = insertEnd + 1;
  }

  if (vector.module && vector.module !== 'None' && !vector.module.startsWith('None')) {
    const end = Math.min(length - 120, cursor + hashLen(vector.module, 500, 400));
    features.push(feature(`${vector.id}-mod`, vector.module.split(',')[0].trim(), cursor, end, MAP_COLORS.domain, 'backbone'));
    cursor = end + 1;
  }

  if (vector.sel) {
    const start = Math.max(cursor, length - 420);
    features.push(feature(`${vector.id}-sel`, vector.sel, start, start + 280, MAP_COLORS.marker, 'backbone'));
  }

  features.push(feature(`${vector.id}-ori`, 'ori', Math.max(1, length - 900), Math.max(80, length - 650), MAP_COLORS.origin, 'backbone'));

  return {
    id: vector.id,
    name: vector.id,
    length,
    circular: true,
    alphabet: 'dna',
    features: features.filter((f) => f.end > f.start && f.start <= length),
    note: [vector.role, vector.fam, vector.method].filter(Boolean).join(' · '),
  };
}

/** Protein drafts become linear maps (no backbone → circular disabled). */
export function proteinMapDoc(draft: ProteinDraft): ConstructMapDoc {
  const sequence = draft.sequence?.sequence ?? '';
  const length = sequence.length || draft.sequence?.length || 240;
  const features: MapFeature[] = (draft.annotations ?? [])
    .filter((a) => a.visible)
    .map((a) =>
      feature(
        a.id,
        a.name || a.type,
        a.start,
        a.end,
        a.type.toLowerCase().includes('link') ? MAP_COLORS.linker : MAP_COLORS.domain,
        'insert',
      ),
    );

  if (!features.length && sequence) {
    const chosen = chosenTranslation(draft.id, sequence, draft.translationId);
    features.push(feature(`${draft.id}-orf`, chosen?.category.name ?? 'ORF', 1, length, MAP_COLORS.cds, 'insert'));
  }

  if (!features.length) {
    features.push(feature(`${draft.id}-orf`, 'ORF (dummy)', 1, length, MAP_COLORS.cds, 'insert'));
  }

  return {
    id: draft.id,
    name: draft.name,
    length,
    circular: false,
    alphabet: 'protein',
    sequence: sequence || undefined,
    features,
    note: [draft.role, draft.sequence?.accession, `${length} aa`].filter(Boolean).join(' · '),
  };
}

/** Antibody construct maps from the build selection, falling back to seeded demo vectors. */
export function antibodyMapDocs(seed: Seed, buildIds: Iterable<string>): ConstructMapDoc[] {
  const byId = Object.fromEntries(seed.vectors.map((v) => [v.id, v]));
  const selected = [...buildIds].map((id) => byId[id]).filter(Boolean) as Vector[];
  if (selected.length) return selected.map(vectorMapDoc);

  const demo = DEMO_VECTOR_IDS.map((id) => byId[id]).filter(Boolean) as Vector[];
  if (demo.length) return demo.map(vectorMapDoc);

  return seed.vectors.slice(0, 2).map(vectorMapDoc);
}

/** Protein maps from the cloning panel, falling back to the active draft or a short dummy. */
export function proteinMapDocs(drafts: ProteinDraft[], activeId: string | null): ConstructMapDoc[] {
  const onPanel = drafts.filter((d) => d.onPanel);
  if (onPanel.length) return onPanel.map(proteinMapDoc);

  const active = drafts.find((d) => d.id === activeId) ?? drafts[0];
  if (active) return [proteinMapDoc(active)];

  return [
    {
      id: 'DEMO-PROT',
      name: 'Demo receptor (seeded)',
      length: 320,
      circular: false,
      alphabet: 'protein',
      features: [
        feature('demo-sig', 'Signal', 1, 18, MAP_COLORS.promoter, 'insert'),
        feature('demo-ecd', 'Extracellular', 19, 210, MAP_COLORS.domain, 'insert'),
        feature('demo-tm', 'TM', 211, 233, MAP_COLORS.marker, 'insert'),
        feature('demo-icd', 'Intracellular', 234, 320, MAP_COLORS.cds, 'insert'),
      ],
      note: 'Dummy map until a protein draft is opened',
    },
  ];
}
