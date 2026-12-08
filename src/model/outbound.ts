import type { Chain, Format, ProteinDraft } from './types';

/** CROs and CDMOs that can make the material. The last group are separate manufacturers. */
export const CRO_VENDORS = [
  { id: 'twist', name: 'Twist' },
  { id: 'genscript', name: 'GenScript' },
  { id: 'azenta', name: 'Azenta/GENEWIZ' },
  { id: 'geneart', name: 'Thermo GeneArt' },
  { id: 'sino', name: 'Sino Biological' },
  { id: 'acro', name: 'ACROBiosystems' },
  { id: 'evitria', name: 'evitria' },
  { id: 'biointron', name: 'Biointron' },
  { id: 'wuxi', name: 'WuXi Biologics PS' },
  { id: 'abzena', name: 'Abzena' },
  { id: 'curia', name: 'Curia' },
  { id: 'lonza', name: 'Lonza' },
  { id: 'samsung', name: 'Samsung Biologics' },
  { id: 'agc', name: 'AGC' },
  { id: 'fujifilm', name: 'Fujifilm Diosynth' },
] as const;

export type VendorId = (typeof CRO_VENDORS)[number]['id'];

export const CHAIN_ROLES = ['HC', 'LC', 'single chain', 'antigen'] as const;
export type ChainRole = (typeof CHAIN_ROLES)[number];

export const SEQUENCE_KINDS = ['amino acid', 'nucleotide'] as const;
export type SequenceKind = (typeof SEQUENCE_KINDS)[number];

export const VECTOR_SOURCES = ['vendor catalog', 'onboarded'] as const;
export type VectorSource = (typeof VECTOR_SOURCES)[number];

export const PURIFICATION_ROUTES = ['Protein A', 'Protein L', 'Ni-IMAC', 'anti-CH1', 'SEC polish'] as const;
export type PurificationRoute = (typeof PURIFICATION_ROUTES)[number];

export const ANALYTICS = [
  { id: 'sds-page', name: 'SDS-PAGE' },
  { id: 'ce-sds', name: 'CE-SDS' },
  { id: 'asec', name: 'aSEC' },
  { id: 'intact-mass', name: 'Intact mass' },
  { id: 'a280', name: 'A280' },
] as const;

export type AnalyticId = (typeof ANALYTICS)[number]['id'];

export const SHIP_TEMPERATURES = ['Ambient', '2–8 °C', 'Frozen'] as const;
export const COA_FORMATS = ['PDF', 'Structured record'] as const;

export interface OutboundChain {
  role: ChainRole;
  kind: SequenceKind;
  sequence: string;
  pairing: string;
}

/** One requested assay, the criterion it must meet, and the result parsed off the CoA. */
export interface AnalyticRequest {
  id: AnalyticId;
  requested: boolean;
  acceptance: string;
  result: string;
}

/**
 * What goes out to a CRO, and what has to come back onto the construct.
 * The internal id and the vendor order id are both kept.
 * Acceptance and the CoA result stay on the analytic so expression and purification
 * can read the certificate without losing the criterion it was judged against.
 */
export interface OutboundSpec {
  id: string;
  vendorId: string;
  constructId: string;
  orderId: string;
  chains: OutboundChain[];
  format: string;
  isotype: string;
  fcMutations: string;
  tag: string;
  tagPosition: string;
  signalPeptide: string;
  vectorSource: VectorSource | '';
  vectorId: string;
  host: string;
  scale: string;
  expectedYield: string;
  purification: PurificationRoute[];
  buffer: string;
  concentration: string;
  endotoxin: string;
  analytics: AnalyticRequest[];
  shipTo: string;
  temperature: string;
  coaFormat: string;
}

export interface OutboundBasis {
  constructId: string;
  chains: OutboundChain[];
  format: string;
  isotype: string;
  fcMutations: string;
  tag: string;
  tagPosition: string;
  signalPeptide: string;
  vectorId: string;
  host: string;
  scale: string;
}

export function vendorName(id: string): string {
  return CRO_VENDORS.find((vendor) => vendor.id === id)?.name ?? id;
}

export function chainRole(fam: Chain['fam']): ChainRole {
  if (fam === 'Light') return 'LC';
  if (fam === 'Heavy' || fam === 'Fab' || fam === 'Cross Fab') return 'HC';
  return 'single chain';
}

export function emptyAnalytics(): AnalyticRequest[] {
  return ANALYTICS.map((item) => ({ id: item.id, requested: false, acceptance: '', result: '' }));
}

export function antibodyBasis(input: {
  panelId: string;
  format?: Format;
  chains: Chain[];
  vectorId: string;
  hostName: string;
  hostScale: string;
}): OutboundBasis {
  const format = input.format;
  const pairing = format?.ratio ?? '';
  return {
    constructId: input.panelId,
    chains: input.chains.map((chain) => ({
      role: chainRole(chain.fam),
      kind: 'amino acid',
      sequence: '',
      pairing,
    })),
    format: format?.name ?? '',
    isotype: format?.cls ?? '',
    fcMutations: format && format.mutset && !/^none\b/i.test(format.mutset) ? format.mutset : '',
    tag: '',
    tagPosition: '',
    signalPeptide: '',
    vectorId: input.vectorId,
    host: input.hostName,
    scale: input.hostScale,
  };
}

export function proteinBasis(input: {
  drafts: ProteinDraft[];
  hostName: string;
  hostScale: string;
}): OutboundBasis {
  const members = input.drafts.filter((draft) => draft.onPanel);
  const signal = members
    .flatMap((draft) => draft.sequence?.features ?? [])
    .find((feature) => /signal/i.test(feature.type));
  return {
    constructId: members.map((draft) => draft.id).join('+'),
    chains: members.map((draft) => ({
      role: draft.role === 'antigen' ? 'antigen' : 'single chain',
      kind: 'amino acid',
      sequence: draft.sequence?.sequence ?? '',
      pairing: String(draft.parts),
    })),
    format: '',
    isotype: '',
    fcMutations: '',
    tag: '',
    tagPosition: '',
    signalPeptide: signal?.name ?? '',
    vectorId: '',
    host: input.hostName,
    scale: input.hostScale,
  };
}

export function draftSpec(vendorId: string, basis: OutboundBasis, taken: OutboundSpec[]): OutboundSpec {
  const n = taken.reduce((max, spec) => Math.max(max, Number(spec.id.replace(/\D/g, '')) || 0), 0) + 1;
  return {
    id: `OUT-${String(n).padStart(3, '0')}`,
    vendorId,
    constructId: basis.constructId,
    orderId: '',
    chains: basis.chains.length
      ? basis.chains.map((chain) => ({ ...chain }))
      : [{ role: 'HC', kind: 'amino acid', sequence: '', pairing: '' }],
    format: basis.format,
    isotype: basis.isotype,
    fcMutations: basis.fcMutations,
    tag: basis.tag,
    tagPosition: basis.tagPosition,
    signalPeptide: basis.signalPeptide,
    vectorSource: basis.vectorId ? 'onboarded' : '',
    vectorId: basis.vectorId,
    host: basis.host,
    scale: basis.scale,
    expectedYield: '',
    purification: [],
    buffer: '',
    concentration: '',
    endotoxin: '',
    analytics: emptyAnalytics(),
    shipTo: '',
    temperature: '',
    coaFormat: '',
  };
}

/** Open the spec for this vendor and construct, creating it the first time. */
export function openSpec(
  specs: OutboundSpec[],
  vendorId: string,
  basis: OutboundBasis,
): { specs: OutboundSpec[]; spec: OutboundSpec } {
  const found = specs.find((spec) => spec.vendorId === vendorId && spec.constructId === basis.constructId);
  if (found) return { specs, spec: found };
  const spec = draftSpec(vendorId, basis, specs);
  return { specs: [spec, ...specs], spec };
}

export function replaceSpec(specs: OutboundSpec[], spec: OutboundSpec): OutboundSpec[] {
  return specs.map((item) => (item.id === spec.id ? spec : item));
}

/**
 * Write a parsed certificate back onto the construct.
 * Acceptance criteria stay as they were requested. Only the result and, when present, the order id change.
 */
export function applyCoa(
  spec: OutboundSpec,
  certificate: { orderId?: string; results: { analyticId: string; result: string }[] },
): OutboundSpec {
  return {
    ...spec,
    orderId: certificate.orderId?.trim() ? certificate.orderId.trim() : spec.orderId,
    analytics: spec.analytics.map((item) => {
      const hit = certificate.results.find((row) => row.analyticId === item.id);
      return hit ? { ...item, result: hit.result } : item;
    }),
  };
}

const ROLES = new Set<string>(CHAIN_ROLES);
const KINDS = new Set<string>(SEQUENCE_KINDS);
const SOURCES = new Set<string>(['', ...VECTOR_SOURCES]);
const ROUTES = new Set<string>(PURIFICATION_ROUTES);
const ASSAYS = new Set<string>(ANALYTICS.map((item) => item.id));

export function isOutboundSpec(value: unknown): value is OutboundSpec {
  if (!value || typeof value !== 'object') return false;
  const spec = value as OutboundSpec;
  return (
    typeof spec.id === 'string' &&
    typeof spec.vendorId === 'string' &&
    typeof spec.constructId === 'string' &&
    typeof spec.orderId === 'string' &&
    Array.isArray(spec.chains) &&
    spec.chains.every(
      (chain) =>
        chain &&
        ROLES.has(chain.role) &&
        KINDS.has(chain.kind) &&
        typeof chain.sequence === 'string' &&
        typeof chain.pairing === 'string',
    ) &&
    typeof spec.format === 'string' &&
    typeof spec.isotype === 'string' &&
    typeof spec.fcMutations === 'string' &&
    typeof spec.tag === 'string' &&
    typeof spec.tagPosition === 'string' &&
    typeof spec.signalPeptide === 'string' &&
    SOURCES.has(spec.vectorSource) &&
    typeof spec.vectorId === 'string' &&
    typeof spec.host === 'string' &&
    typeof spec.scale === 'string' &&
    typeof spec.expectedYield === 'string' &&
    Array.isArray(spec.purification) &&
    spec.purification.every((route) => ROUTES.has(route)) &&
    typeof spec.buffer === 'string' &&
    typeof spec.concentration === 'string' &&
    typeof spec.endotoxin === 'string' &&
    Array.isArray(spec.analytics) &&
    spec.analytics.every(
      (item) =>
        item &&
        ASSAYS.has(item.id) &&
        typeof item.requested === 'boolean' &&
        typeof item.acceptance === 'string' &&
        typeof item.result === 'string',
    ) &&
    typeof spec.shipTo === 'string' &&
    typeof spec.temperature === 'string' &&
    typeof spec.coaFormat === 'string'
  );
}
