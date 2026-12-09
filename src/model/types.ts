import type { OutboundSpec } from './outbound';
import type { PanelWork } from './work';

export type Tier = 1 | 2 | 3 | 4 | 5 | 6;
/** Antibody covers Abs, multispecifics, and ADCs. Protein covers receptors, scaffolds, and antigens. */
export type ProductKind = 'antibody' | 'protein';
export type ProteinFamily = 'receptor' | 'human' | 'nonhuman' | 'engineered';
export type ProteinUse = 'delivery' | 'antagonism';
/** How this protein is taken into cloning: a ratioed complex, a scaffold, or an assay antigen. */
export type ProteinRole = 'stoichiometry' | 'scaffold' | 'antigen';
/** One co-transfection, or one plasmid per protein. */
export type ProteinScheme = 'together' | 'separate';
/** Protein, then the construct scheme, then expression. */
export type ProteinStep = 'protein' | 'con' | 'exp';

/** A span drawn on the sequence view, in 1-based inclusive residues. */
export interface ProteinAnnotation {
  id: string;
  type: string;
  name: string;
  start: number;
  end: number;
  note: string;
  /** Unchecked annotations stay in the list and leave the sequence. */
  visible: boolean;
}

/** A UniProt feature, before it is given an id on the draft. */
export interface ProteinFeature {
  type: string;
  name: string;
  start: number;
  end: number;
  note: string;
}

/** A Reactome reference entity for one protein. */
export interface ReactomeAccession {
  id: string;
  name: string;
}

/** Sequence and metadata brought in from the registry or from UniProt. */
export interface ProteinSequenceRecord {
  origin: 'internal' | 'uniprot';
  accession: string;
  /** Reactome's reference entity for this protein, when Reactome has one. */
  reactome?: ReactomeAccession | null;
  /** Ensembl gene id, such as ENSG00000010810, when Ensembl has the gene. */
  ensembl?: string | null;
  /** Open Targets target id. It is the Ensembl gene id when Open Targets lists the gene. */
  openTargets?: string | null;
  /** Therapeutic Target Database id, such as T17980, when TTD lists the gene. */
  ttd?: string | null;
  /** PDB structure ids for this protein. */
  pdb?: string[];
  entryName: string;
  proteinName: string;
  gene: string;
  organism: string;
  reviewed: boolean;
  length: number;
  sequence: string;
  functionText: string;
  /** Features that arrived with the sequence, such as signal, chain, and disulfide. */
  features: ProteinFeature[];
}

/** A protein the user is designing, before it is registered. */
export interface ProteinDraft {
  id: string;
  name: string;
  family: ProteinFamily | null;
  /** Registered scaffold or receptor this draft started from. */
  basisId: string | null;
  use: ProteinUse | null;
  note: string;
  sequence: ProteinSequenceRecord | null;
  /** Stoichiometry, scaffold, or antigen once this protein is taken into cloning. */
  role: ProteinRole | null;
  /** Share of this protein in the transfection mix. A TCR αβ pair is 1 and 1. */
  parts: number;
  /** Codon category or one registered nucleotide string. Null uses the preferred category. */
  translationId: string | null;
  onPanel: boolean;
  annotations: ProteinAnnotation[];
  /** Types hidden in the sequence viewer. The annotations stay on the sequence. */
  hiddenAnnotationTypes: string[];
}
export type Grain = 'fmt' | 'chn' | 'var' | 'mut' | 'con' | 'exp';

export type TargetClass = 'secreted' | 'intracellular' | 'membrane';
export type HostId = 'ecoli' | 'yeast' | 'insect' | 'mammalian' | 'cellfree';
export type CodonMethod = 'adapt' | 'harmonize' | 'rare' | 'keep';
export type ExpressionMode = 'transient' | 'stable';

export interface ExpressionPlan {
  targetClass: TargetClass | null;
  host: HostId | null;
  codonTable: string | null;
  codon: CodonMethod | null;
  /** One or both production scenarios; empty means none chosen yet. */
  modes: ExpressionMode[];
}

export interface ExpressionRegistration {
  id: string;
  targetClass: TargetClass;
  host: HostId;
  codonTable: string;
  codon: CodonMethod;
  mode: ExpressionMode;
  vectorIds: string[];
  inserts: string[];
  registeredAt: string;
}
export type ArmId = 'left' | 'right';
export type BbKind =
  | 'fab'
  | 'scfab'
  | 'xfab'
  | 'scfv'
  | 'vhh'
  | 'mutein'
  | 'miniprotein'
  | 'denovo'
  | 'reagent'
  | 'tag'
  | 'fc'
  | 'homofc'
  | 'heterofc'
  | 'empty';
export type FcKind = 'homofc' | 'heterofc' | 'none';
export type LightMode = 'common' | 'per-arm' | 'unset';
/** A construct reused across a panel, or one expressed for a single campaign chain. */
export type ChainUse = 'reagent' | 'campaign';

export interface PadDesign {
  left: BbKind;
  right: BbKind;
  fc: FcKind;
  light: LightMode;
  fusedLeft: BbKind[];
  fusedRight: BbKind[];
  /** Blocks joined to the C-terminus of the left and right Fc chains. */
  cLeft: BbKind[];
  cRight: BbKind[];
  /** Target bound to each C-terminal block, in the same order as the blocks. */
  cTargetLeft: string[];
  cTargetRight: string[];
  /** Targets for the left and right arms. */
  targets: [string, string];
}

export interface DraftMolecule {
  id: string;
  name: string;
  design: PadDesign;
  formatId: string | null;
}

export interface RequestDoc {
  id: string;
  name: string;
  createdAt: string;
  status: 'draft' | 'registered';
  panelId: string | null;
  drafts: DraftMolecule[];
}

export interface LumaPanel {
  id: string;
  name: string;
  requestId: string;
  project: string;
  registeredAt: string;
  moleculeIds: string[];
  formatIds: string[];
  chainIds: string[];
  /** Variable-region libraries already in Luma that can fill this panel. */
  libraryIds: string[];
}

export interface LumaMolecule {
  id: string;
  name: string;
  panelId: string;
  formatId: string;
  chainIds: string[];
  design: PadDesign;
}
export type Mark = 'in' | 'out';
export type StockStatus = 'In stock' | 'Low' | 'Used up' | 'Not made';
export type Pairing = 'paired' | 'unpaired';

export interface Format {
  id: string;
  name: string;
  cls: string;
  target: string;
  spec: 'Monospecific' | 'Bispecific' | 'Trispecific';
  val: string;
  half: number;
  full: number;
  trans: number;
  cis: number;
  lcreq: string;
  lcid: string;
  hcreq: string;
  hcid: string;
  mutreq: 'Yes' | 'No';
  mutset: string;
  kih: 'Present' | 'Absent';
  kihass: string;
  chg: 'Present' | 'Absent' | 'Optional';
  chgdet: string;
  k447: string;
  vectors: string[];
  alt: string[];
  chains: string[];
  plasmids: number;
  ratio: string;
  mispair: string;
  capture: string;
  polish: string;
  notes: string;
  fc: 'Yes' | 'No';
  conj: 'Yes' | 'No';
  score: number;
  tierN: Tier;
  tier: string;
  rank: number;
  drivers: string;
}

export interface Chain {
  id: string;
  name: string;
  fam:
    | 'Heavy'
    | 'Light'
    | 'Single chain'
    | 'Single-chain Fc'
    | 'Fc only'
    | 'Fab'
    | 'VHH'
    | 'Cross Fab'
    | 'Mutein'
    | 'De novo';
  half: string;
  cis: string;
  fvmode: string;
  partner: string;
  slots: string;
  module: string;
  crossover: string;
  vectors: string[];
  formats: string[];
  note: string;
  rank: number;
}

export interface VSlot {
  t: 'VH' | 'VL' | 'VHH' | 'ORF';
  pos: string;
  note: string;
}

export interface Vector {
  id: string;
  role: string;
  fam: 'Heavy' | 'Light' | 'Single chain' | 'Fc only';
  insert: string;
  module: string;
  eng: string;
  cat: string;
  numbering: string;
  sp: string;
  method: string;
  o5: string;
  o3: string;
  promoter: string;
  sel: string;
  prota: string;
  protaFull: string;
  iso: string;
  needsInsert: 'Yes' | 'No';
  slots: VSlot[];
  usedby: string[];
  note: string;
  rank: number;
}

export interface Seed {
  formats: Format[];
  chains: Chain[];
  vectors: Vector[];
  partners: [string, string][];
  tiers: Record<string, string>;
}

export interface InventoryRecord {
  location: string;
  position: string;
  volumeUl: number;
  concentrationNgUl: number;
  plasmidUg: number;
  glycerolStock: boolean;
}

export interface InventoryBook {
  chains: Record<string, InventoryRecord>;
  constructs: Record<string, InventoryRecord>;
}

export interface Mutation {
  id: string;
  name: string;
  purpose: string;
  domain: string;
  positions: string;
  numbering: string;
  partner: string;
  prota: string;
  pi: string;
  carried: string;
  assay: string;
  notes: string;
  rank: number;
  cls: string;
}

export interface VRegion {
  id: string;
  name: string;
  clone: string;
  t: 'VH' | 'VL' | 'VHH' | 'ORF';
  target: string;
  pairing: Pairing;
  partner: string;
  source: string;
  project: string;
  date: string;
  notes: string;
}

export type PanelOrigin = 'luma';

export interface VPanel {
  id: string;
  name: string;
  origin: PanelOrigin;
  target: string;
  project: string;
  date: string;
  clones: string[];
  notes: string;
}

export type Marks = Record<string, Mark>;

export interface Sel {
  fmt: Marks;
  chn: Marks;
  con: Marks;
  mut: Marks;
}

export interface Preset {
  name: string;
  n: number;
  sel: Sel;
}

export interface State {
  kind: ProductKind;
  sel: Sel;
  variants: string;
  library: string;
  assign: Record<string, Record<string, string>>;
  presets: Preset[];
  grain: Grain;
  hideOut: boolean;
  panels: string[];
  activePanelId: string | null;
  activeRequestId: string | null;
  requests: RequestDoc[];
  userPanels: LumaPanel[];
  userMolecules: LumaMolecule[];
  expression: ExpressionPlan;
  expressionRegistrations: ExpressionRegistration[];
  chainRatios: Record<string, number>;
  /** Construct id to combination key. Constructs that share a key are co-transfected. */
  constructGroups: Record<string, string>;
  /** How many constructs express one molecule. Null until the scientist picks a scheme. */
  constructCount: number | null;
  /** Color, fluorescence, and DNA methods designated for the antibody constructs. */
  constructScreens: string[];
  /** Color, fluorescence, and DNA methods designated for the protein constructs. */
  proteinConstructScreens: string[];
  /** Chain id to the nucleotide translation chosen for that chain. */
  sequencePicks: Record<string, string>;
  proteinDrafts: ProteinDraft[];
  activeProteinId: string | null;
  /** Expression strategy for the protein cloning panel. */
  proteinExpression: ExpressionPlan;
  /** One co-transfection, or one plasmid per protein. */
  proteinScheme: ProteinScheme;
  /** Protein, construct, or expression. */
  proteinStep: ProteinStep;
  /** Expression registrations for the protein panel, kept apart from antibody registrations. */
  proteinExpressionRegistrations: ExpressionRegistration[];
  /** Person currently picking up registered panels. */
  workerId: string;
  /** Panels claimed from Registered in Luma, shared with the process panel. */
  work: PanelWork[];
  /** Outbound CRO specifications, including the acceptance criteria a CoA is written back onto. */
  outboundSpecs: OutboundSpec[];
}

export interface Model {
  inF: Set<string>;
  outF: Set<string>;
  inC: Set<string>;
  outC: Set<string>;
  inV: Set<string>;
  outV: Set<string>;
  reachF: Set<string>;
  reachC: Set<string>;
  reachV: Set<string>;
  claimC: Set<string>;
  claimV: Set<string>;
  buildC: Set<string>;
  buildV: Set<string>;
  inM: Set<string>;
  outM: Set<string>;
  reachM: Set<string>;
  claimM: Set<string>;
  buildM: Set<string>;
  blocked: Set<string>;
  conflicts: string[];
  focused: boolean;
}

export interface BuildSlot {
  key: string;
  vec: string;
  i: number;
  t: VSlot['t'];
  pos: string;
  note: string;
  arm: string;
  prod: string;
  product: string;
  label: string;
}

export interface GaalInsert {
  slot: string;
  domain: string;
  part: string;
}

export interface GaalJob {
  job: 'golden_gate_assembly';
  library: 'GaaL';
  backbone: string;
  enzyme: string;
  overhang5: string;
  overhang3: string;
  selection: string;
  inserts: GaalInsert[];
  product: string;
  annotate: string[];
}
