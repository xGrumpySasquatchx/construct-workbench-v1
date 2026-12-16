import proteinExamples from '../data/proteinExamples.json';
import { characterizedTranslations, preferredTranslation } from './sequences';
import { registerExpression } from './expression';
import type {
  ExpressionPlan,
  ExpressionRegistration,
  ProteinAnnotation,
  ProteinDraft,
  ProteinFamily,
  ProteinFeature,
  ProteinRole,
  ReactomeAccession,
  ProteinScheme,
  ProteinSequenceRecord,
  ProteinUse,
} from './types';
import type { NucleotideRegistration, NucleotideTranslation } from './sequences';

export const PROTEIN_FAMILIES: { id: ProteinFamily; label: string }[] = [
  { id: 'receptor', label: 'Receptors' },
  { id: 'human', label: 'Human-derived scaffolds' },
  { id: 'nonhuman', label: 'Non-human-derived scaffolds' },
  { id: 'engineered', label: 'Other engineered scaffolds' },
];

export const PROTEIN_USES: { id: ProteinUse; label: string }[] = [
  { id: 'delivery', label: 'Targeted drug delivery' },
  { id: 'antagonism', label: 'Receptor antagonism or ligand neutralization' },
];

export interface ProteinRecord {
  id: string;
  name: string;
  family: ProteinFamily;
  origin: string;
  summary: string;
  /** Reviewed UniProt example for this receptor or scaffold. */
  example: ProteinSequenceRecord;
}

const EXAMPLES = proteinExamples as Record<string, ProteinSequenceRecord>;

/** Receptors and scaffolds already registered, in the same sense as an antibody panel. */
export const PROTEINS: ProteinRecord[] = [
  {
    id: 'PRT-001',
    name: 'TCR',
    family: 'receptor',
    origin: 'T-cell receptor',
    summary: 'A receptor registered as its own protein. It is not an antibody format.',
    example: EXAMPLES['PRT-001'],
  },
  {
    id: 'PRT-002',
    name: 'Anticalins',
    family: 'human',
    origin: 'Lipocalins',
    summary: 'Customizable binding loops similar to antibody CDRs.',
    example: EXAMPLES['PRT-002'],
  },
  {
    id: 'PRT-003',
    name: 'DARPins',
    family: 'human',
    origin: 'Ankyrin repeat domains',
    summary: 'Designed ankyrin repeat proteins with high stability and specificity.',
    example: EXAMPLES['PRT-003'],
  },
  {
    id: 'PRT-004',
    name: 'Affilin',
    family: 'human',
    origin: 'Ubiquitin or gamma-B-crystallin',
    summary: 'A scaffold engineered from ubiquitin or gamma-B-crystallin.',
    example: EXAMPLES['PRT-004'],
  },
  {
    id: 'PRT-005',
    name: 'Adnectins / Monobodies',
    family: 'human',
    origin: 'Fibronectin type III domain',
    summary: 'These proteins mimic antibody binding sites.',
    example: EXAMPLES['PRT-005'],
  },
  {
    id: 'PRT-006',
    name: 'Avimers',
    family: 'human',
    origin: 'Natural human domains',
    summary: 'Multivalent proteins engineered from natural human domains.',
    example: EXAMPLES['PRT-006'],
  },
  {
    id: 'PRT-007',
    name: 'Kunitz domains',
    family: 'human',
    origin: 'Protease inhibitors',
    summary: 'Proteins with inhibitory properties derived from protease inhibitors.',
    example: EXAMPLES['PRT-007'],
  },
  {
    id: 'PRT-008',
    name: 'Affibodies',
    family: 'nonhuman',
    origin: 'Staphylococcus aureus protein A',
    summary: 'Small and highly stable binding proteins.',
    example: EXAMPLES['PRT-008'],
  },
  {
    id: 'PRT-009',
    name: 'Nanofitins',
    family: 'nonhuman',
    origin: 'Bacterial DNA-binding proteins',
    summary: 'High affinity and stability from a bacterial DNA-binding scaffold.',
    example: EXAMPLES['PRT-009'],
  },
  {
    id: 'PRT-010',
    name: 'Fynomers',
    family: 'engineered',
    origin: 'SH3 domain of the Fyn kinase',
    summary: 'Engineered for ligand binding.',
    example: EXAMPLES['PRT-010'],
  },
  {
    id: 'PRT-011',
    name: 'Knottins',
    family: 'engineered',
    origin: 'Knotted cystine scaffold',
    summary: 'Extremely stable proteins with a knotted structure, used for toxin inhibition or receptor targeting.',
    example: EXAMPLES['PRT-011'],
  },
  {
    id: 'PRT-012',
    name: 'β-Hairpin mimetics',
    family: 'engineered',
    origin: 'β-hairpin peptide structure',
    summary: 'Designed to mimic β-hairpin structures for ligand binding.',
    example: EXAMPLES['PRT-012'],
  },
];

/** Singular and plural forms match, so a search for Affibody finds Affibodies. */
export function proteinSearchText(value: string): string {
  return value.toLowerCase().replace(/ies\b/g, 'y');
}

export function proteinById(id: string): ProteinRecord | undefined {
  return PROTEINS.find((protein) => protein.id === id);
}

export function familyLabel(family: ProteinFamily | null): string {
  return PROTEIN_FAMILIES.find((item) => item.id === family)?.label ?? 'Choose a class';
}

export function proteinUseLabel(use: ProteinUse | null): string {
  return PROTEIN_USES.find((item) => item.id === use)?.label ?? 'Choose a therapeutic area';
}

export function newProteinDraft(drafts: ProteinDraft[], basis?: ProteinRecord): ProteinDraft {
  const n =
    drafts.reduce((max, draft) => {
      const matched = /^PRT-R(\d+)$/.exec(draft.id);
      return matched ? Math.max(max, Number(matched[1])) : max;
    }, 0) + 1;
  return {
    id: `PRT-R${String(n).padStart(3, '0')}`,
    name: basis ? `${basis.name} design` : 'New protein',
    family: basis?.family ?? null,
    basisId: basis?.id ?? null,
    use: null,
    note: '',
    sequence: basis?.example ?? null,
    role: null,
    parts: 1,
    translationId: null,
    onPanel: false,
    annotations: basis?.example ? annotationsFromSequence(basis.example) : [],
    hiddenAnnotationTypes: [],
  };
}

export const PROTEIN_ROLES: { id: ProteinRole; label: string; note: string }[] = [
  { id: 'stoichiometry', label: 'Stoichiometry', note: 'Several chains in a fixed ratio, as with a TCR.' },
  { id: 'scaffold', label: 'Scaffold', note: 'A scaffold to build from.' },
  { id: 'antigen', label: 'Antigen', note: 'A protein to make for an assay.' },
];

export const PROTEIN_SCHEMES: { id: ProteinScheme; label: string; note: string }[] = [
  {
    id: 'together',
    label: 'One co-transfection',
    note: 'Parts are the share of each protein in one transfection mix.',
  },
  {
    id: 'separate',
    label: 'One plasmid per protein',
    note: 'Each protein is its own transfection. Parts still record the planned mix.',
  },
];

const AA_LETTERS = /[^ACDEFGHIKLMNPQRSTVWY]/g;

export function proteinRoleLabel(role: ProteinRole | null): string {
  return PROTEIN_ROLES.find((item) => item.id === role)?.label ?? 'Choose how it is cloned';
}

/** The chain annotation that arrives with a brought-in sequence. */
export function chainAnnotation(sequence: ProteinSequenceRecord): ProteinAnnotation {
  const length = sequence.sequence.length || sequence.length;
  return {
    id: 'chain',
    type: 'Chain',
    name: sequence.proteinName || sequence.accession || 'Chain',
    start: 1,
    end: Math.max(1, length),
    note: sequence.functionText,
    visible: true,
  };
}

/** The chain plus every feature that arrived with the sequence. */
export function annotationsFromSequence(sequence: ProteinSequenceRecord): ProteinAnnotation[] {
  const features = sequence.features ?? [];
  return [
    chainAnnotation(sequence),
    ...features.map((feature, index) => ({
      id: `ft-${index + 1}`,
      type: feature.type,
      name: feature.name || feature.type,
      start: feature.start,
      end: feature.end,
      note: feature.note,
      visible: true,
    })),
  ];
}

/** Keep a span inside the sequence. A span that starts past the end is dropped. */
function clampSpan<T extends { start: number; end: number }>(span: T, length: number): T[] {
  if (length < 1 || span.start > length) return [];
  const start = Math.max(1, Math.min(length, Math.round(span.start)));
  const end = Math.max(start, Math.min(length, Math.round(span.end)));
  return [{ ...span, start, end }];
}

/** Keep annotations inside the sequence after an edit. */
export function clampAnnotations(annotations: ProteinAnnotation[], length: number): ProteinAnnotation[] {
  return annotations.flatMap((annotation) => clampSpan(annotation, length));
}

function clampFeatures(features: ProteinFeature[], length: number): ProteinFeature[] {
  return features.flatMap((feature) => clampSpan(feature, length));
}

/** Rows of a wrapped sequence. One row when the line is at least as long as the sequence. */
export function sequenceRows(length: number, perLine: number): { start: number; end: number }[] {
  const size = Math.max(1, Math.floor(perLine));
  const rows: { start: number; end: number }[] = [];
  for (let start = 1; start <= Math.max(1, length); start += size) {
    rows.push({ start, end: Math.min(Math.max(1, length), start + size - 1) });
  }
  return rows;
}

/** UniProt feature-table code for each feature name the REST entry uses. */
const UNIPROT_TYPE_CODES: Record<string, string> = {
  'Initiator methionine': 'INIT_MET',
  Signal: 'SIGNAL',
  'Transit peptide': 'TRANSIT',
  Propeptide: 'PROPEP',
  Chain: 'CHAIN',
  Peptide: 'PEPTIDE',
  'Topological domain': 'TOPO_DOM',
  Transmembrane: 'TRANSMEM',
  Intramembrane: 'INTRAMEM',
  Domain: 'DOMAIN',
  Repeat: 'REPEAT',
  'Zinc finger': 'ZN_FING',
  'DNA binding': 'DNA_BIND',
  Region: 'REGION',
  'Coiled coil': 'COILED',
  Motif: 'MOTIF',
  'Compositional bias': 'COMPBIAS',
  'Active site': 'ACT_SITE',
  'Binding site': 'BINDING',
  Site: 'SITE',
  'Non-standard residue': 'NON_STD',
  'Modified residue': 'MOD_RES',
  Lipidation: 'LIPID',
  Glycosylation: 'CARBOHYD',
  'Disulfide bond': 'DISULFID',
  'Cross-link': 'CROSSLNK',
  'Alternative sequence': 'VAR_SEQ',
  'Natural variant': 'VARIANT',
  Mutagenesis: 'MUTAGEN',
  'Sequence uncertainty': 'UNSURE',
  'Sequence conflict': 'CONFLICT',
  'Non-adjacent residues': 'NON_CONS',
  'Non-terminal residue': 'NON_TER',
  Helix: 'HELIX',
  'Beta strand': 'STRAND',
  Turn: 'TURN',
};

/** Feature-table code plus the UniProt name, so COMPBIAS and Compositional bias are the same type. */
export function annotationTypeLabel(type: string): string {
  const code = UNIPROT_TYPE_CODES[type];
  return code ? `${code} · ${type}` : type;
}

/** UniProt feature name to the annotation type Geneious stores for that feature. */
const GENEIOUS_FEATURE_TYPES: Record<string, string> = {
  'Initiator methionine': 'initiator methionine',
  Signal: 'signal peptide',
  'Transit peptide': 'transit peptide',
  Propeptide: 'propeptide',
  Chain: 'chain',
  Peptide: 'peptide',
  'Topological domain': 'topological domain',
  Transmembrane: 'region spanning transmembrane',
  Intramembrane: 'region within transmembrane',
  Domain: 'domain',
  Repeat: 'repeat',
  'Zinc finger': 'zinc finger region',
  'DNA binding': 'DNA-binding region',
  Region: 'region of interest',
  'Coiled coil': 'coiled-coil region',
  Motif: 'motif of biological interest',
  'Compositional bias': 'compositionally biased region',
  'Active site': 'active site',
  'Binding site': 'binding site',
  Site: 'site of interest',
  'Non-standard residue': 'non-standard amino acid',
  'Modified residue': 'posttranslational modification of a residue',
  Lipidation: 'covalent binding of a lipid moiety',
  Glycosylation: 'glycosylation site',
  'Disulfide bond': 'disulfide bond',
  'Cross-link': 'posttranslationally formed amino acid bonds',
  'Alternative sequence': 'sequence variant',
  'Natural variant': 'sequence variant',
  Mutagenesis: 'site experimentally altered by mutagenesis',
  'Sequence uncertainty': 'uncertainties',
  'Sequence conflict': 'source conflict',
  'Non-adjacent residues': 'non-consecutive',
  'Non-terminal residue': 'not the terminal residue',
  Helix: 'helix',
  'Beta strand': 'strand',
  Turn: 'turn',
};

/** AnnotationTypeDefault colors from Geneious Prime, keyed by the type string Geneious matches. */
const GENEIOUS_TYPE_COLORS: Record<string, string> = {
  cds: '#FFFF00',
  chain: '#00FF00',
  protein: '#00FF00',
  peptide: '#00FF00',
  'signal peptide': '#FF73FF',
  sig_peptide: '#FF73FF',
  propeptide: '#B9E6C8',
  proprotein: '#B9E6C8',
  'topological domain': '#FFCCCC',
  'transmembrane region': '#B40000',
  domain: '#FF6464',
  repeat: '#E7960A',
  repeat_region: '#E7960A',
  'region of interest': '#AAAAAA',
  region: '#AAAAAA',
  misc_feature: '#AAAAAA',
  'coiled-coil region': '#B48CFF',
  'motif of biological interest': '#96008C',
  motif: '#96008C',
  'active site': '#0000FF',
  'binding site': '#B46400',
  'dna binding region': '#B46400',
  'calcium-binding region': '#783200',
  'metal ion binding site': '#783200',
  'covalent binding of a lipid moiety': '#783200',
  'site of interest': '#00008C',
  site: '#00008C',
  'glycosylation site': '#8200FF',
  'disulfide bond': '#FFFF00',
  bond: '#FFFF00',
  'sequence variant': '#FFC800',
  variant: '#FFB400',
  variation: '#FFB400',
  'source conflict': '#FF6400',
  conflict: '#FF6400',
  modified_base: '#FF6400',
  'posttranslational modification of a residue': '#FF0000',
  unsure: '#FFB400',
  helix: '#FF46FF',
  strand: '#E6C300',
  turn: '#2364FF',
  coil: '#CCCCCC',
  'mat_peptide': '#005A28',
};

/** Colors Geneious assigns when a type has no AnnotationTypeDefault entry. Index is abs(hashCode % 24). */
const GENEIOUS_HASH_PALETTE = [
  '#0000FF', '#FF0000', '#FFFF00', '#00FF00', '#FFC800', '#FFAFAF', '#00FFFF', '#FF00FF',
  '#960000', '#A3BF00', '#FFFFB9', '#F0C800', '#008000', '#00978F', '#95E2FF', '#EEEEEE',
  '#919191', '#00009D', '#AD6AFF', '#7A007A', '#AA0000', '#DCAA8C', '#555555', '#2E96FF',
];

function javaStringHash(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash, 31) + value.charCodeAt(index);
  }
  return hash | 0;
}

/** The Geneious annotation color for this feature type. */
export function annotationColor(type: string): string {
  const geneious = (GENEIOUS_FEATURE_TYPES[type] ?? type).toLowerCase();
  const known = GENEIOUS_TYPE_COLORS[geneious];
  if (known) return known;
  return GENEIOUS_HASH_PALETTE[Math.abs(javaStringHash(geneious) % 24)] ?? GENEIOUS_TYPE_COLORS.misc_feature;
}

/** Black or white label, using the same luminance rule as the Geneious sequence viewer. */
export function annotationInk(fill: string): string {
  const value = Number.parseInt(fill.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return red + green + blue > 384 || green > 200 ? '#000000' : '#FFFFFF';
}

/** How many annotations share each type, in type name order. */
export function annotationTypeCounts(annotations: ProteinAnnotation[]): { type: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const annotation of annotations) counts.set(annotation.type, (counts.get(annotation.type) ?? 0) + 1);
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => a.type.localeCompare(b.type));
}

/** Hide or show every annotation of one type. Hidden types stay on the sequence. */
export function setAnnotationTypeShown(hiddenTypes: readonly string[], type: string, shown: boolean): string[] {
  const rest = hiddenTypes.filter((item) => item !== type);
  return shown ? rest : [...rest, type];
}

/** Annotations drawn on the sequence: individually checked, and of a type that is on. */
export function visibleAnnotations(annotations: ProteinAnnotation[], hiddenTypes: readonly string[]): ProteinAnnotation[] {
  const hidden = new Set(hiddenTypes);
  return annotations.filter((annotation) => annotation.visible !== false && !hidden.has(annotation.type));
}

/** The next or previous start of a type, wrapping at the ends of the sequence. */
export function nextAnnotationStart(
  annotations: ProteinAnnotation[],
  type: string,
  cursor: number,
  direction: 1 | -1,
): number | null {
  const starts = [
    ...new Set(annotations.filter((item) => item.type === type && item.visible !== false).map((item) => item.start)),
  ].sort((a, b) => a - b);
  if (!starts.length) return null;
  if (direction > 0) return starts.find((start) => start > cursor) ?? starts[0];
  return [...starts].reverse().find((start) => start < cursor) ?? starts[starts.length - 1];
}

/** Where a span sits on a full-width overview, as fractions of the sequence. */
export function annotationSpan(start: number, end: number, length: number): { left: number; width: number } {
  const safe = Math.max(1, length);
  const from = Math.max(1, Math.min(safe, start));
  const to = Math.max(from, Math.min(safe, end));
  return { left: (from - 1) / safe, width: (to - from + 1) / safe };
}

/** Place every visible annotation on a lane. Overlapping spans use different lanes. */
export function annotationLanes(
  annotations: ProteinAnnotation[],
  range?: { start: number; end: number },
): { annotation: ProteinAnnotation; lane: number; start: number; end: number }[] {
  const clipped = annotations.flatMap((annotation) => {
    if (annotation.visible === false) return [];
    const start = range ? Math.max(annotation.start, range.start) : annotation.start;
    const end = range ? Math.min(annotation.end, range.end) : annotation.end;
    if (end < start) return [];
    return [{ annotation, start, end }];
  });
  const ordered = [...clipped].sort((a, b) => a.start - b.start || a.end - b.end || a.annotation.name.localeCompare(b.annotation.name));
  const laneEnds: number[] = [];
  return ordered.map((item) => {
    let lane = laneEnds.findIndex((end) => end < item.start);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    return { ...item, lane };
  });
}

/** Replace the amino-acid sequence. Reverse translation is derived again from the new residues. */
export function editAminoAcids(draft: ProteinDraft, raw: string): ProteinDraft {
  const sequence = raw.toUpperCase().replace(AA_LETTERS, '');
  if (!sequence || !draft.sequence) return draft;
  const next = {
    ...draft.sequence,
    sequence,
    length: sequence.length,
    features: clampFeatures(draft.sequence.features ?? [], sequence.length),
  };
  return {
    ...draft,
    sequence: next,
    annotations: clampAnnotations(
      draft.annotations.length ? draft.annotations : annotationsFromSequence(next),
      sequence.length,
    ),
  };
}

export function addProteinAnnotation(draft: ProteinDraft, annotation: Omit<ProteinAnnotation, 'id' | 'visible'>): ProteinDraft {
  const length = draft.sequence?.sequence.length ?? 0;
  if (length < 1) return draft;
  const n =
    draft.annotations.reduce((max, item) => {
      const matched = /^ann-(\d+)$/.exec(item.id);
      return matched ? Math.max(max, Number(matched[1])) : max;
    }, 0) + 1;
  const [placed] = clampAnnotations([{ ...annotation, id: `ann-${n}`, visible: true }], length);
  if (!placed) return draft;
  return { ...draft, annotations: [...draft.annotations, placed] };
}

export interface ChosenTranslation {
  category: NucleotideTranslation;
  registration: NucleotideRegistration | null;
  dna: string;
}

/** The preferred codon category, or the registered string the user checked. */
export function chosenTranslation(draftId: string, aminoAcid: string, pick: string | null): ChosenTranslation | null {
  if (!aminoAcid) return null;
  const list = characterizedTranslations(draftId, aminoAcid);
  const preferred = preferredTranslation(list);
  if (!preferred) return null;
  const category =
    list.find((item) => item.id === pick || (item.registrations ?? []).some((registration) => registration.id === pick)) ??
    preferred;
  const registration =
    (category.registrations ?? []).find((item) => item.id === pick) ?? category.registrations?.[0] ?? null;
  return { category, registration, dna: registration?.dna ?? category.dna ?? '' };
}

/** Proteins on the cloning panel, in draft order, with a ratio such as 1:1. */
export function cloningPanel(drafts: ProteinDraft[]): { members: ProteinDraft[]; ratio: string } {
  const members = drafts.filter((draft) => draft.onPanel && draft.sequence);
  const ratio = members.map((draft) => String(draft.parts)).join(':');
  return { members, ratio };
}

/** Register the panel proteins with the current expression choice. Empty when that choice is already stored. */
export function proteinRegister(
  registrations: ExpressionRegistration[],
  expression: ExpressionPlan,
  drafts: ProteinDraft[],
): ExpressionRegistration[] {
  const panel = cloningPanel(drafts);
  return registerExpression(
    registrations,
    expression,
    panel.members.map((draft) => draft.id),
    panel.members.map((draft) => draft.name),
  );
}

export type ProteinSearchBy = 'name' | 'sequence';

/** One row from an internal or UniProt search, ready to copy onto a draft. */
export interface ProteinLookupHit {
  key: string;
  origin: 'internal' | 'uniprot';
  title: string;
  detail: string;
  /** Registered scaffold or receptor, when the hit is one of those classes. */
  basisId: string | null;
  sequence: ProteinSequenceRecord | null;
}

const AMINO_ACIDS = /^[ACDEFGHIKLMNPQRSTVWYXBZUO]+$/;
const CRC_POLY = 0xd8000000;

/** Amino-acid letters only, with FASTA headers and whitespace removed. */
export function aminoAcidSequence(value: string): string | null {
  const body = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('>'))
    .join('');
  const sequence = body.replace(/\s+/g, '').toUpperCase();
  if (sequence.length < 8 || !AMINO_ACIDS.test(sequence)) return null;
  return sequence;
}

/** UniProt CRC64 of an amino-acid sequence. Insulin's canonical sequence is C2C3B23B85E520E5. */
export function crc64(sequence: string): string {
  const tableH = new Uint32Array(256);
  const tableL = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let partL = i;
    let partH = 0;
    for (let bit = 0; bit < 8; bit += 1) {
      const flag = partL & 1;
      partL >>>= 1;
      if (partH & 1) partL |= 0x80000000;
      partH >>>= 1;
      if (flag) partH ^= CRC_POLY;
    }
    tableH[i] = partH;
    tableL[i] = partL;
  }
  let low = 0;
  let high = 0;
  for (let i = 0; i < sequence.length; i += 1) {
    const carry = (high & 0xff) << 24;
    const nextHigh = high >>> 8;
    const nextLow = (low >>> 8) | carry;
    const index = (low ^ sequence.charCodeAt(i)) & 0xff;
    high = (nextHigh ^ tableH[index]) >>> 0;
    low = (nextLow ^ tableL[index]) >>> 0;
  }
  return high.toString(16).toUpperCase().padStart(8, '0') + low.toString(16).toUpperCase().padStart(8, '0');
}

export function searchInternalProteins(by: ProteinSearchBy, query: string, drafts: ProteinDraft[]): ProteinLookupHit[] {
  const text = query.trim();
  if (!text) return [];
  if (by === 'sequence') {
    const sequence = aminoAcidSequence(text);
    if (!sequence) return [];
    const registered = PROTEINS.flatMap((protein) => {
      const stored = protein.example.sequence;
      if (!stored.includes(sequence)) return [];
      return [registryHit(protein, stored === sequence)];
    });
    const saved = drafts.flatMap((draft) => {
      const stored = draft.sequence?.sequence ?? '';
      if (!stored.includes(sequence)) return [];
      return [draftHit(draft, stored === sequence)];
    });
    return [...registered, ...saved];
  }
  const needle = proteinSearchText(text);
  const classes = PROTEINS.filter((protein) =>
    proteinSearchText([protein.id, protein.name, protein.origin, protein.summary].join(' ')).includes(needle),
  ).map(
    (protein) => registryHit(protein, false),
  );
  const saved = drafts
    .filter((draft) => proteinSearchText(draftSearchText(draft)).includes(needle))
    .map((draft) => draftHit(draft, false));
  return [...classes, ...saved];
}

function registryHit(protein: ProteinRecord, exact: boolean): ProteinLookupHit {
  const sequence = protein.example;
  return {
    key: `registry:${protein.id}`,
    origin: 'internal',
    title: protein.name,
    detail: [
      protein.id,
      sequence.accession,
      protein.origin,
      exact ? 'Exact sequence' : '',
      `${sequence.length} aa`,
    ]
      .filter(Boolean)
      .join(' · '),
    basisId: protein.id,
    sequence,
  };
}

function draftSearchText(draft: ProteinDraft): string {
  const basis = draft.basisId ? proteinById(draft.basisId) : undefined;
  const sequence = draft.sequence;
  return [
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
  ].join(' ');
}

function draftHit(draft: ProteinDraft, exact: boolean): ProteinLookupHit {
  const sequence = draft.sequence;
  const preview = sequence ? sequence.sequence.slice(0, 24) : '';
  return {
    key: `draft:${draft.id}`,
    origin: 'internal',
    title: sequence?.proteinName || draft.name,
    detail: sequence
      ? `${sequence.accession || draft.id} · ${sequence.organism || 'Saved sequence'}${exact ? ' · Exact sequence' : ''} · ${preview}`
      : `${draft.id} · Draft`,
    basisId: draft.basisId,
    sequence,
  };
}

export function applyProteinHit(draft: ProteinDraft, hit: ProteinLookupHit): ProteinDraft {
  const basis = hit.basisId ? proteinById(hit.basisId) : undefined;
  const name = hit.sequence?.proteinName || (hit.basisId && !hit.sequence ? `${hit.title} design` : hit.title);
  const sequence = hit.sequence ?? draft.sequence;
  const replaced = hit.sequence && hit.sequence.sequence !== draft.sequence?.sequence;
  return {
    ...draft,
    name,
    family: basis?.family ?? draft.family,
    basisId: hit.basisId ?? draft.basisId,
    sequence,
    annotations: hit.sequence ? annotationsFromSequence(hit.sequence) : draft.annotations,
    translationId: replaced ? null : draft.translationId,
  };
}

const UNIPROT_ACCESSION =
  /^(?:[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})$/;

/** Entry page for a UniProt accession. Other ids, such as a workbench protein id, have no page. */
export function uniProtEntryUrl(accession: string): string | null {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return null;
  return `https://www.uniprot.org/uniprotkb/${encodeURIComponent(id)}`;
}

const ENSEMBL_GENE = /^ENS[A-Z]*G\d{11}$/;
const TTD_ACCESSION = /^T\d+$/;
const PDB_ACCESSION = /^[0-9][A-Z0-9]{3}$/;
const REACTOME_ACCESSION = /^R-[A-Z]{3}-\d+$/;

/** Entry page for a Reactome stable id such as R-HSA-198175. */
export function reactomeEntryUrl(id: string): string | null {
  const stable = id.trim().toUpperCase();
  if (!REACTOME_ACCESSION.test(stable)) return null;
  return `https://reactome.org/content/detail/${encodeURIComponent(stable)}`;
}

/** Ensembl gene summary. The id is the gene id without a version, such as ENSG00000010810. */
export function ensemblGeneUrl(id: string): string | null {
  const gene = ensemblGeneId(id);
  if (!gene) return null;
  return `https://www.ensembl.org/id/${encodeURIComponent(gene)}`;
}

/** Open Targets target page. The id is the Ensembl gene id. */
export function openTargetsUrl(id: string): string | null {
  const gene = ensemblGeneId(id);
  if (!gene) return null;
  return `https://platform.opentargets.org/target/${encodeURIComponent(gene)}`;
}

/** Therapeutic Target Database target page, such as T17980. */
export function ttdUrl(id: string): string | null {
  const target = id.trim().toUpperCase();
  if (!TTD_ACCESSION.test(target)) return null;
  return `https://ttd.idrblab.cn/data/target/details/${encodeURIComponent(target)}`;
}

/** RCSB PDB structure page. */
export function pdbUrl(id: string): string | null {
  const structure = id.trim().toUpperCase();
  if (!PDB_ACCESSION.test(structure)) return null;
  return `https://www.rcsb.org/structure/${encodeURIComponent(structure)}`;
}

/** PubMed article page for a numeric PMID. */
export function pubMedUrl(id: string): string | null {
  const pmid = id.trim();
  if (!/^\d+$/.test(pmid)) return null;
  return `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(pmid)}/`;
}

/** Split Function text so each PubMed/PMID citation can be its own link. */
export function linkedFunctionText(text: string): { key: string; text: string; href: string | null }[] {
  const parts: { key: string; text: string; href: string | null }[] = [];
  const pattern = /\b((?:PubMed|PMID):(\d+))\b/gi;
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) {
      parts.push({ key: `${index++}:${last}`, text: text.slice(last, start), href: null });
    }
    parts.push({ key: `${index++}:${match[1]}`, text: match[1] ?? '', href: pubMedUrl(match[2] ?? '') });
    last = start + match[0].length;
  }
  if (last < text.length || parts.length === 0) {
    parts.push({ key: `${index}:${last}`, text: text.slice(last), href: null });
  }
  return parts;
}

export function ensemblGeneId(id: string): string | null {
  const gene = id.trim().toUpperCase().split('.')[0] ?? '';
  return ENSEMBL_GENE.test(gene) ? gene : null;
}

const ENSEMBL_SPECIES: [string, string][] = [
  ['homo sapiens', 'homo_sapiens'],
  ['mus musculus', 'mus_musculus'],
  ['rattus norvegicus', 'rattus_norvegicus'],
];

function ensemblSpecies(organism: string): string | null {
  const name = organism.toLowerCase();
  return ENSEMBL_SPECIES.find(([scientific]) => name.includes(scientific))?.[1] ?? null;
}

export interface UniProtDatabaseIds {
  ensembl: string | null;
  openTargets: string | null;
  pdb: string[];
}

/** Ensembl gene, Open Targets target, and PDB structures named on a UniProt entry. */
export function databaseIdsFromUniProt(entry: unknown): UniProtDatabaseIds {
  const empty = { ensembl: null, openTargets: null, pdb: [] as string[] };
  if (!entry || typeof entry !== 'object') return empty;
  const refs = (entry as { uniProtKBCrossReferences?: unknown }).uniProtKBCrossReferences;
  if (!Array.isArray(refs)) return empty;
  const genes = new Map<string, number>();
  let openTargets: string | null = null;
  const pdb = new Set<string>();
  for (const value of refs) {
    if (!value || typeof value !== 'object') continue;
    const xref = value as { database?: unknown; id?: unknown; properties?: unknown };
    const database = typeof xref.database === 'string' ? xref.database : '';
    const id = typeof xref.id === 'string' ? xref.id : '';
    if (database === 'PDB') {
      const structure = id.trim().toUpperCase();
      if (PDB_ACCESSION.test(structure)) pdb.add(structure);
    } else if (database === 'OpenTargets') {
      openTargets = ensemblGeneId(id) ?? openTargets;
    } else if (database === 'Ensembl' && Array.isArray(xref.properties)) {
      for (const property of xref.properties) {
        if (!property || typeof property !== 'object') continue;
        const row = property as { key?: unknown; value?: unknown };
        if (row.key === 'GeneId' && typeof row.value === 'string') {
          const gene = ensemblGeneId(row.value);
          if (gene) genes.set(gene, (genes.get(gene) ?? 0) + 1);
        }
      }
    }
  }
  const ranked = [...genes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const ensembl =
    openTargets && (!ranked.length || genes.has(openTargets)) ? openTargets : (ranked[0]?.[0] ?? null);
  return { ensembl, openTargets, pdb: [...pdb].sort() };
}

/** The TTD target whose gene name is this symbol. A fuzzy search hit for another gene is left out. */
export function readTtdAccession(payload: unknown, gene: string): string | null {
  const symbol = gene.split(/[;,]/)[0]?.trim().toUpperCase() ?? '';
  if (!symbol || !payload || typeof payload !== 'object') return null;
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return null;
  const hits = results.flatMap((value) => {
    if (!value || typeof value !== 'object') return [];
    const row = value as { target_id?: unknown; gene_name?: unknown };
    const id = typeof row.target_id === 'string' ? row.target_id.trim().toUpperCase() : '';
    const name = typeof row.gene_name === 'string' ? row.gene_name : '';
    const tokens = name
      .split(/[;,]/)
      .map((part) => part.trim().toUpperCase())
      .filter(Boolean);
    if (!ttdUrl(id) || !tokens.includes(symbol)) return [];
    return [{ id, exact: name.trim().toUpperCase() === symbol }];
  });
  return (hits.find((hit) => hit.exact) ?? hits[0])?.id ?? null;
}

async function fetchEnsemblGene(gene: string, organism: string): Promise<string | null> {
  const species = ensemblSpecies(organism);
  const symbol = gene.split(/[;,]/)[0]?.trim() ?? '';
  if (!species || !symbol) return null;
  try {
    const response = await fetch(
      `https://rest.ensembl.org/xrefs/symbol/${species}/${encodeURIComponent(symbol)}?content-type=application/json`,
    );
    if (!response.ok) return null;
    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows)) return null;
    for (const value of rows) {
      if (!value || typeof value !== 'object') continue;
      const row = value as { type?: unknown; id?: unknown };
      if (row.type === 'gene' && typeof row.id === 'string') {
        const id = ensemblGeneId(row.id);
        if (id) return id;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchOpenTargets(ensembl: string): Promise<string | null> {
  const id = ensemblGeneId(ensembl);
  if (!id) return null;
  try {
    const response = await fetch('https://api.platform.opentargets.org/api/v4/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: 'query($id: String!){ target(ensemblId: $id){ id } }',
        variables: { id },
      }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: { target?: { id?: unknown } | null } };
    return payload.data?.target?.id === id ? id : null;
  } catch {
    return null;
  }
}

async function fetchTtd(gene: string): Promise<string | null> {
  const symbol = gene.split(/[;,]/)[0]?.trim() ?? '';
  if (!symbol) return null;
  try {
    const response = await fetch('https://ttd.idrblab.cn/api/ttd/postSearchTargetResult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ keyword: symbol }),
    });
    if (!response.ok) return null;
    return readTtdAccession(await response.json(), symbol);
  } catch {
    return null;
  }
}

function plainText(value: string): string {
  return value.replace(/<[^>]*>/g, '');
}

function residueSpan(name: string): number {
  const match = name.match(/\((\d+)-(\d+)\)/);
  if (!match) return 0;
  return Number(match[2]) - Number(match[1]);
}

/**
 * The protein's own Reactome reference entity.
 * A gene-name match wins. Otherwise the longest chain of this accession wins.
 */
export function readReactomeAccession(payload: unknown, accession: string, gene = ''): ReactomeAccession | null {
  if (!payload || typeof payload !== 'object' || !uniProtEntryUrl(accession)) return null;
  const groups = (payload as { results?: unknown }).results;
  if (!Array.isArray(groups)) return null;
  const wanted = accession.trim().toUpperCase();
  const geneName = gene.split(',')[0]?.trim().toUpperCase() ?? '';
  const candidates = groups.flatMap((group) => {
    if (!group || typeof group !== 'object') return [];
    const entries = (group as { entries?: unknown }).entries;
    if (!Array.isArray(entries)) return [];
    return entries.flatMap((value) => {
      if (!value || typeof value !== 'object') return [];
      const entry = value as { stId?: unknown; name?: unknown; exactType?: unknown; referenceIdentifier?: unknown };
      const id = typeof entry.stId === 'string' ? entry.stId.trim().toUpperCase() : '';
      const name = typeof entry.name === 'string' ? entry.name.trim() : '';
      const reference = typeof entry.referenceIdentifier === 'string' ? plainText(entry.referenceIdentifier).toUpperCase() : '';
      const kind = typeof entry.exactType === 'string' ? entry.exactType : '';
      if (!reactomeEntryUrl(id) || !reference.includes(wanted)) return [];
      if (kind !== 'ReferenceGeneProduct' && kind !== 'ReferenceIsoform') return [];
      return [{ id, name }];
    });
  });
  if (!candidates.length) return null;
  const exact = geneName ? candidates.filter((item) => item.name.toUpperCase() === geneName) : [];
  if (exact.length) return exact[0];
  const prefixed = geneName ? candidates.filter((item) => item.name.toUpperCase().startsWith(geneName)) : [];
  const pool = prefixed.length ? prefixed : candidates;
  return pool.slice().sort((a, b) => residueSpan(b.name) - residueSpan(a.name) || a.name.length - b.name.length)[0];
}

export async function fetchReactomeAccession(accession: string, gene = ''): Promise<ReactomeAccession | null> {
  if (!uniProtEntryUrl(accession)) return null;
  const query = `uniprot:${accession.trim()}`;
  const url = `https://reactome.org/ContentService/search/query?query=${encodeURIComponent(query)}&types=Protein&cluster=false`;
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    return readReactomeAccession(await response.json(), accession, gene);
  } catch {
    return null;
  }
}

const UNIPROT_SEARCH = 'https://rest.uniprot.org/uniprotkb/search';
const UNIPROT_FIELDS = [
  'accession',
  'id',
  'protein_name',
  'gene_names',
  'organism_name',
  'length',
  'cc_function',
  'reviewed',
  'sequence',
  'ft_init_met',
  'ft_signal',
  'ft_transit',
  'ft_propep',
  'ft_chain',
  'ft_peptide',
  'ft_topo_dom',
  'ft_transmem',
  'ft_intramem',
  'ft_domain',
  'ft_repeat',
  'ft_zn_fing',
  'ft_dna_bind',
  'ft_region',
  'ft_coiled',
  'ft_motif',
  'ft_compbias',
  'ft_act_site',
  'ft_binding',
  'ft_site',
  'ft_non_std',
  'ft_mod_res',
  'ft_lipid',
  'ft_carbohyd',
  'ft_disulfid',
  'ft_crosslnk',
  'ft_var_seq',
  'ft_variant',
  'ft_mutagen',
  'ft_conflict',
  'ft_non_ter',
  'ft_non_cons',
  'ft_unsure',
  'ft_helix',
  'ft_turn',
  'ft_strand',
].join(',');

export function parseUniProtSearch(payload: unknown): ProteinSequenceRecord[] {
  if (!payload || typeof payload !== 'object') return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((entry) => {
    const record = readUniProtEntry(entry);
    return record ? [record] : [];
  });
}

export function uniProtHits(records: ProteinSequenceRecord[]): ProteinLookupHit[] {
  return records.map((sequence) => ({
    key: `uniprot:${sequence.accession}`,
    origin: 'uniprot' as const,
    title: sequence.proteinName || sequence.accession,
    detail: [
      sequence.accession,
      sequence.entryName,
      sequence.gene,
      sequence.organism,
      sequence.reviewed ? 'Reviewed' : 'Unreviewed',
      sequence.length ? `${sequence.length} aa` : '',
      sequence.sequence.slice(0, 24),
    ]
      .filter(Boolean)
      .join(' · '),
    basisId: null,
    sequence,
  }));
}

/** Name, gene, or accession search, or an exact full-sequence match by UniProt CRC64. */
export async function searchUniProt(by: ProteinSearchBy, query: string, reviewed: boolean): Promise<ProteinLookupHit[]> {
  const text = query.trim();
  if (text.length < 2) return [];
  let expression = text;
  if (by === 'sequence') {
    const sequence = aminoAcidSequence(text);
    if (!sequence) throw new Error('Paste an amino-acid sequence of at least 8 residues.');
    expression = `checksum:${crc64(sequence)}`;
  }
  if (reviewed && !/reviewed\s*:/i.test(expression)) expression = `${expression} AND reviewed:true`;
  const url = new URL(UNIPROT_SEARCH);
  url.searchParams.set('query', expression);
  url.searchParams.set('fields', UNIPROT_FIELDS);
  url.searchParams.set('format', 'json');
  url.searchParams.set('size', '8');
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error('UniProt could not be reached.');
  }
  if (!response.ok) throw new Error(`UniProt returned ${response.status}.`);
  return uniProtHits(parseUniProtSearch(await response.json()));
}

/** The full UniProt entry, including every feature type on that accession. */
export async function fetchUniProtEntry(accession: string): Promise<ProteinSequenceRecord | null> {
  const id = accession.trim();
  if (!id) return null;
  let response: Response;
  try {
    response = await fetch(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(id)}.json`);
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const record = readUniProtEntry(await response.json());
  if (!record) return null;
  const [reactome, ensembl, ttd] = await Promise.all([
    fetchReactomeAccession(record.accession, record.gene),
    record.ensembl ? Promise.resolve(record.ensembl) : fetchEnsemblGene(record.gene, record.organism),
    fetchTtd(record.gene),
  ]);
  record.reactome = reactome;
  record.ensembl = ensembl;
  record.ttd = ttd;
  if (record.ensembl && !record.openTargets) {
    record.openTargets = await fetchOpenTargets(record.ensembl);
  }
  return record;
}

function readUniProtEntry(entry: unknown): ProteinSequenceRecord | null {
  if (!entry || typeof entry !== 'object') return null;
  const row = entry as {
    primaryAccession?: unknown;
    uniProtkbId?: unknown;
    entryType?: unknown;
    organism?: { scientificName?: unknown };
    proteinDescription?: {
      recommendedName?: { fullName?: { value?: unknown } };
      submissionNames?: { fullName?: { value?: unknown } }[];
    };
    genes?: { geneName?: { value?: unknown } }[];
    comments?: { commentType?: unknown; texts?: { value?: unknown }[] }[];
    sequence?: { value?: unknown; length?: unknown };
    features?: unknown;
  };
  const accession = typeof row.primaryAccession === 'string' ? row.primaryAccession : '';
  if (!accession) return null;
  const recommended = row.proteinDescription?.recommendedName?.fullName?.value;
  const submitted = row.proteinDescription?.submissionNames?.[0]?.fullName?.value;
  const proteinName = typeof recommended === 'string' ? recommended : typeof submitted === 'string' ? submitted : accession;
  const gene = (row.genes ?? [])
    .map((item) => (typeof item.geneName?.value === 'string' ? item.geneName.value : ''))
    .filter(Boolean)
    .join(', ');
  const organism = typeof row.organism?.scientificName === 'string' ? row.organism.scientificName : '';
  const functionText = (row.comments ?? [])
    .filter((comment) => comment.commentType === 'FUNCTION')
    .flatMap((comment) => comment.texts ?? [])
    .map((item) => (typeof item.value === 'string' ? item.value : ''))
    .filter(Boolean)
    .join(' ');
  const sequence = typeof row.sequence?.value === 'string' ? row.sequence.value : '';
  const length = typeof row.sequence?.length === 'number' ? row.sequence.length : sequence.length;
  const entryType = typeof row.entryType === 'string' ? row.entryType : '';
  const databases = databaseIdsFromUniProt(entry);
  return {
    origin: 'uniprot',
    accession,
    entryName: typeof row.uniProtkbId === 'string' ? row.uniProtkbId : '',
    proteinName,
    gene,
    organism,
    reviewed: entryType.toLowerCase().includes('reviewed') && !entryType.toLowerCase().includes('unreviewed'),
    length,
    sequence,
    functionText,
    features: readUniProtFeatures(row, length),
    reactome: null,
    ensembl: databases.ensembl,
    openTargets: databases.openTargets,
    ttd: null,
    pdb: databases.pdb,
  };
}

function locationNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function readUniProtFeatures(row: { features?: unknown }, length: number): ProteinFeature[] {
  if (!Array.isArray(row.features) || length < 1) return [];
  return row.features.flatMap((value) => {
    if (!value || typeof value !== 'object') return [];
    const feature = value as {
      type?: unknown;
      description?: unknown;
      ligand?: { name?: unknown };
      alternativeSequence?: { originalSequence?: unknown; alternativeSequences?: unknown };
      location?: { start?: { value?: unknown }; end?: { value?: unknown }; position?: { value?: unknown } };
    };
    const type = typeof feature.type === 'string' ? feature.type : '';
    const position = locationNumber(feature.location?.position?.value);
    const startValue = locationNumber(feature.location?.start?.value);
    const endValue = locationNumber(feature.location?.end?.value);
    let start = startValue ?? position;
    let end = endValue ?? start;
    if (!type || start == null || end == null) return [];
    if (end < start) [start, end] = [end, start];
    if (end < 1 || start > length) return [];
    start = Math.max(1, start);
    end = Math.min(length, end);
    const description = typeof feature.description === 'string' ? feature.description.trim() : '';
    const ligand = typeof feature.ligand?.name === 'string' ? feature.ligand.name : '';
    const original =
      typeof feature.alternativeSequence?.originalSequence === 'string'
        ? feature.alternativeSequence.originalSequence
        : '';
    const alternatives = Array.isArray(feature.alternativeSequence?.alternativeSequences)
      ? feature.alternativeSequence.alternativeSequences.filter(
          (item): item is string => typeof item === 'string' && item.length > 0,
        )
      : [];
    const change = original && alternatives.length ? `${original}→${alternatives.join('/')}` : '';
    return [
      {
        type,
        name: change || description || ligand || type,
        start,
        end: Math.min(end, length),
        note: [change ? description : '', change || description ? ligand : ''].filter(Boolean).join(' · '),
      },
    ];
  });
}
