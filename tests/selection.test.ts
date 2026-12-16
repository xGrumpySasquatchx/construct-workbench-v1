import inventoryJson from '../src/data/inventory.json';
import mutationsJson from '../src/data/mutations.json';
import seedJson from '../src/data/seed.json';
import vregionsJson from '../src/data/vregions.json';
import panelsJson from '../src/data/panels.json';
import { addToLibrary, applyClones, applyPanels, filterCatalog, insertsByVector, permuteCount, removeFromLibrary, variantList, vregionText } from '../src/model/library';
import { compileSearch, panelMatches, searchCatalog, treeCatalog } from '../src/model/vsearch';
import { locationLine, stockLine, stockStatus } from '../src/model/inventory';
import { applyMutations, mutationRelevant, specificVectorIds } from '../src/model/mutations';
import { EMPTY_DESIGN, designForFormat, fvForWell, joinCTerm, matchFormat, removeCTerm, setBlockTarget } from '../src/model/design';
import { classifyFormat, constructSchemes, constructsProduced, polypeptides, rankConstructs } from '../src/model/inference';
import { levelSteps, showDesignSteps } from '../src/model/levels';
import { bottleneck, remainingTargets, STAGES } from '../src/model/process';
import {
  completeWork,
  lotsFromWork,
  pauseWork,
  pickUp,
  proteinWorkRequest,
  registrationWorkRequest,
  setWorkStage,
} from '../src/model/work';
import { CRO_VENDORS, antibodyBasis, applyCoa, chainRole, openSpec } from '../src/model/outbound';
import { chainRegions, characterizedTranslations, insertsOf, nucleotideTranslations, rankTone, registeredStrings, translateDna } from '../src/model/sequences';
import { cellOutline, lattice } from '../src/model/glyph';
import { archetypeIdsOf, assembleBook, chainUid, newestFirst, newRequest, registerRequest, requestShelf } from '../src/model/luma';
import { chooseConstruct, constructElementString, searchConstructs } from '../src/model/constructs';
import { emptySel, matchingIds, resolve, sortedIds } from '../src/model/selection';
import {
  EMPTY_EXPRESSION,
  registerExpression,
  scenarioLabel,
  toggleExpressionMode,
  withHost,
} from '../src/model/expression';
import { groupConstructs, planCombinations, ungroupConstructs } from '../src/model/combinations';
import { textPdf } from '../src/model/pdf';
import { proteinGaalCsv, proteinGaalJobs } from '../src/model/gaal';
import { proteinRecipeLines, recipeLines } from '../src/model/recipe';
import { planChainRatios } from '../src/model/ratio';
import { keptScreens, screenById, screenSummary, toggleScreen } from '../src/model/screens';
import {
  PROTEIN_FAMILIES,
  PROTEIN_USES,
  PROTEINS,
  aminoAcidSequence,
  annotationColor,
  annotationInk,
  annotationLanes,
  annotationSpan,
  annotationTypeCounts,
  annotationTypeLabel,
  annotationsFromSequence,
  nextAnnotationStart,
  setAnnotationTypeShown,
  visibleAnnotations,
  applyProteinHit,
  cloningPanel,
  crc64,
  editAminoAcids,
  newProteinDraft,
  parseUniProtSearch,
  proteinById,
  proteinSearchText,
  searchInternalProteins,
  sequenceRows,
  databaseIdsFromUniProt,
  ensemblGeneUrl,
  linkedFunctionText,
  openTargetsUrl,
  pdbUrl,
  pubMedUrl,
  readReactomeAccession,
  readTtdAccession,
  reactomeEntryUrl,
  ttdUrl,
  uniProtEntryUrl,
  uniProtHits,
} from '../src/model/proteins';
import { buildSlots, slotsFor } from '../src/model/slots';
import { facetTokens, rowHasFacet } from '../src/model/facets';
import type { InventoryBook, Mutation, Seed, Sel, VPanel, VRegion } from '../src/model/types';

const seed = seedJson as unknown as Seed;
const mutations = mutationsJson as Mutation[];
const inventory = inventoryJson as InventoryBook;
const catalog = vregionsJson as VRegion[];
const panels = panelsJson as VPanel[];

function modelOf(patch: (s: Sel) => void) {
  const s = selWith(patch);
  return applyMutations(resolve(seed, s), seed, s, mutations);
}

function check(name: string, ok: boolean, detail?: string) {
  if (!ok) throw new Error(`fail  ${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`pass  ${name}${detail ? ` — ${detail}` : ''}`);
}

function selWith(patch: (s: Sel) => void): Sel {
  const s = emptySel();
  patch(s);
  return s;
}

const m1 = resolve(seed, selWith((s) => { s.fmt['F-001'] = 'in'; }));
check(
  'a format claims both chains and both plasmids',
  sortedIds(m1.buildC).join(',') === 'CH-01,CH-18' &&
    sortedIds(m1.buildV).join(',') === 'pDM-HC-IgG1-WT,pDM-LC-kappa-WT',
  `${sortedIds(m1.buildC).join(',')} · ${sortedIds(m1.buildV).join(',')}`,
);

const m2 = resolve(
  seed,
  selWith((s) => {
    s.fmt['F-001'] = 'in';
    s.chn['CH-19'] = 'in';
  }),
);
check(
  'including a chain does not hide its siblings',
  sortedIds(m2.buildC).join(',') === 'CH-01,CH-18,CH-19' &&
    m2.buildV.has('pDM-HC-IgG1-WT') &&
    m2.buildV.has('pDM-LC-kappa-WT') &&
    m2.buildV.has('pDM-LC-lambda-WT'),
  sortedIds(m2.buildC).join(', '),
);

const m3 = resolve(
  seed,
  selWith((s) => {
    s.fmt['F-001'] = 'in';
    s.chn['CH-19'] = 'in';
    s.chn['CH-18'] = 'out';
  }),
);
check(
  'ruling out a chain drops its plasmid',
  sortedIds(m3.buildC).join(',') === 'CH-01,CH-19' &&
    sortedIds(m3.buildV).join(',') === 'pDM-HC-IgG1-WT,pDM-LC-lambda-WT',
  `${sortedIds(m3.buildC).join(',')} · ${sortedIds(m3.buildV).join(',')}`,
);

const m4 = resolve(
  seed,
  selWith((s) => {
    s.fmt['F-001'] = 'in';
    s.chn['CH-02'] = 'in';
  }),
);
const knob = ['pDM-HC-IgG1-KNOB', 'pDM-HC-IgG1-KNOB-LALAPG', 'pDM-HC-IgG1-KNOB-chgA', 'pDM-HC-IgG1-KNOB-THIOMAB'];
check(
  'an ambiguous chain add claims nothing',
  sortedIds(m4.buildV).join(',') === 'pDM-HC-IgG1-WT,pDM-LC-kappa-WT' &&
    knob.every((id) => m4.reachV.has(id)),
);
const chainLed = resolve(
  seed,
  selWith((s) => {
    s.chn['CH-01'] = 'in';
    s.chn['CH-18'] = 'in';
  }),
);
check(
  'included chains open their variable-region slots',
  sortedIds(chainLed.buildV).join(',') === 'pDM-HC-IgG1-WT,pDM-LC-kappa-WT' &&
    slotsFor(seed, 'F-001').length > 0 &&
    buildSlots(seed, chainLed.buildV).map((s) => s.t).sort().join(',') === 'VH,VL',
  buildSlots(seed, chainLed.buildV).map((s) => s.t).join(','),
);
const m4b = resolve(
  seed,
  selWith((s) => {
    s.fmt['F-001'] = 'in';
    s.chn['CH-02'] = 'in';
    s.con['pDM-HC-IgG1-KNOB'] = 'in';
  }),
);
check(
  'the chosen knob plasmid then joins the build',
  m4b.buildV.has('pDM-HC-IgG1-KNOB') && m4b.buildV.has('pDM-HC-IgG1-WT') && m4b.buildV.has('pDM-LC-kappa-WT'),
);

const m5 = resolve(seed, selWith((s) => { s.fmt['F-001'] = 'in'; }));
check(
  'cascade narrows downstream',
  m5.reachC.size === 3 && m5.reachV.size === 3,
  `${m5.reachC.size} of ${seed.chains.length} chains, ${m5.reachV.size} of ${seed.vectors.length} vectors`,
);

const m6 = resolve(seed, selWith((s) => { s.fmt['F-017'] = 'in'; }));
check('four-plasmid format pulls four plasmids', m6.buildV.size === 4, String(m6.buildV.size));

const formatChains = new Set(seed.formats.flatMap((f) => f.chains));
check(
  'every chain id appears in some format',
  seed.chains.every((c) => formatChains.has(c.id)),
);
const formatVecs = new Set(seed.formats.flatMap((f) => [...f.vectors, ...(f.alt ?? [])]));
check(
  'every vector id is reachable from some format',
  seed.vectors.every((v) => formatVecs.has(v.id)),
);

const s18 = slotsFor(seed, 'F-018');
check(
  'slot inversion is flagged on the CrossMab heavy vector',
  s18.some((s) => s.vec === 'pDM-HC-IgG1-HOLE-VHcross' && s.t === 'VL' && /supply the VL/i.test(s.note)),
);
check(
  'slot inversion is flagged on the CrossMab light vector',
  s18.some((s) => s.vec === 'pDM-LC-VHcross' && s.t === 'VH' && /supply the VH/i.test(s.note)),
);

const s35 = slotsFor(seed, 'F-035');
check('trispecific expands to six slots', s35.length === 6, String(s35.length));
check(
  'three of those slots sit on HC-B',
  s35.filter((s) => s.product === 'HC-B').length === 3,
  s35.map((s) => `${s.label}:${s.product}`).join(', '),
);

const lalapg = mutations.find((m) => m.name === 'LALA-PG');
const knobSet = mutations.find((m) => m.name === 'Knob');
const holeSet = mutations.find((m) => m.name === 'Hole');
check('mutation reference loaded 31 sets', mutations.length === 31, String(mutations.length));
check('LALA-PG maps onto its IgG1 vector', !!lalapg && specificVectorIds(lalapg, seed).includes('pDM-HC-IgG1-LALAPG'));

const silenced = modelOf((s) => {
  s.fmt['F-002'] = 'in';
});
check(
  'silenced IgG1 claims LALA-PG and leaves Knob out of reach',
  !!lalapg && silenced.claimM.has(lalapg.id) && !!knobSet && !silenced.reachM.has(knobSet.id),
);

const kih = modelOf((s) => {
  s.fmt['F-016'] = 'in';
});
check(
  'KiH format puts Knob and Hole in the build',
  !!knobSet && !!holeSet && kih.buildM.has(knobSet.id) && kih.buildM.has(holeSet.id),
);

const picked = modelOf((s) => {
  s.fmt['F-001'] = 'in';
  if (lalapg) s.mut[lalapg.id] = 'in';
});
check(
  'including LALA-PG on a WT format does not force an unavailable plasmid',
  picked.buildV.has('pDM-HC-IgG1-WT') && !picked.buildV.has('pDM-HC-IgG1-LALAPG'),
);

check('kappa WT is on the shelf', stockStatus(inventory.constructs['pDM-LC-kappa-WT']) === 'In stock');
check('hole plasmid is used up', stockStatus(inventory.constructs['pDM-HC-IgG1-HOLE']) === 'Used up');
check(
  'used-up stock line tells you to make more',
  stockLine(inventory.constructs['pDM-HC-IgG1-HOLE']) === 'Used up — make more',
);
check(
  'in-stock location names the box',
  locationLine(inventory.constructs['pDM-LC-kappa-WT']) === 'Freezer B / rack 4 / box 12 / D6',
);
check('untracked chain is not made yet', stockStatus(inventory.chains['CH-15']) === 'Not made');

const paired = filterCatalog(catalog, 'TfR1', 'paired');
const unpaired = filterCatalog(catalog, '', 'unpaired');
check(
  'paired TfR1 search returns VH and VL together',
  paired.some((v) => v.name === 'aTfR1-01-VH') && paired.some((v) => v.name === 'aTfR1-01-VL'),
);
check('unpaired filter keeps VHH and drops paired VH', unpaired.some((v) => v.t === 'VHH') && unpaired.every((v) => v.pairing === 'unpaired'));
check(
  'adding a pair is idempotent',
  addToLibrary(addToLibrary('', ['aTfR1-01-VH', 'aTfR1-01-VL']), ['aTfR1-01-VH']) === 'aTfR1-01-VH\naTfR1-01-VL\n',
);
check(
  'unticking a clone drops it from the library',
  removeFromLibrary('aTfR1-01-VH\naTfR1-01-VL\n', ['aTfR1-01-VH']) === 'aTfR1-01-VL, VL\n',
);
check(
  'catalog search text does not carry a library source tag',
  catalog.every((v) => !vregionText(v).includes('Geneious')),
);
check('every V region has a project and a date', catalog.every((v) => !!v.project && /^\d{4}-\d{2}-\d{2}$/.test(v.date)));
check('every panel has a project and a date', panels.every((p) => !!p.project && /^\d{4}-\d{2}-\d{2}$/.test(p.date)));

const byId = searchCatalog(catalog, compileSearch('id:VR-001', [], 'all'));
check(
  'id search keeps the paired partner with the hit',
  byId.some((v) => v.name === 'aTfR1-01-VH') && byId.some((v) => v.name === 'aTfR1-01-VL') && byId.length === 2,
);
check(
  'target field search finds CD3ε',
  searchCatalog(catalog, compileSearch('target:CD3', [], 'all')).some((v) => v.target === 'CD3ε'),
);
check(
  'project field search finds the TCE CD3 set',
  searchCatalog(catalog, compileSearch('project:TCE', [], 'all')).every((v) => v.project === 'TCE CD3') &&
    searchCatalog(catalog, compileSearch('project:TCE', [], 'all')).length === 61,
);
const after = searchCatalog(catalog, compileSearch('date:>=2025-03-01', [], 'all'));
check(
  'date after March 2025 is the later CD20 set',
  after.length > 0 && after.every((v) => v.date >= '2025-03-01' && v.project === 'CD20 campaign'),
);
const anyQ = compileSearch('', [
  { id: 'a', field: 'target', op: 'contains', value: 'HER2' },
  { id: 'b', field: 'project', op: 'contains', value: 'TfR1' },
], 'any');
check(
  'match-any combines target HER2 or project TfR1',
  searchCatalog(catalog, anyQ).some((v) => v.target === 'HER2') &&
    searchCatalog(catalog, anyQ).some((v) => v.project === 'TfR1 campaign'),
);
check(
  'panel search by id and project',
  panelMatches(panels[0]!, compileSearch('id:PN-BG-CD3', [], 'all')) &&
    panelMatches(panels.find((p) => p.id === 'PN-LU-TFR1')!, compileSearch('project:TfR1', [], 'all')),
);
const tree = treeCatalog(catalog);
check(
  'tree splits paired and unpaired and groups by target',
  tree[0]?.pairing === 'paired' &&
    tree[1]?.pairing === 'unpaired' &&
    (tree[0]?.targets[0]?.groups.length ?? 0) >= 10 &&
    tree[1]?.targets.some((t) => t.groups.some((g) => g.items[0]?.t === 'VHH')),
);

const cd3cd20 = applyPanels(catalog, panels, ['PN-BG-CD3', 'PN-LU-CD20'], []);
check('30 CD3 × 10 CD20 is 300 builds', permuteCount([30, 10]) === 300);
check(
  'ticking the Luma CD3 and CD20 panels enumerates every pair',
  variantList(cd3cd20.variants).length === 300 &&
    cd3cd20.variants.includes('aCD3-01 × aCD20-01') &&
    cd3cd20.variants.includes('aCD3-30 × aCD20-10'),
);
check(
  'panel apply loads both arms into the library',
  cd3cd20.library.includes('aCD3-01-VH') && cd3cd20.library.includes('aCD20-10-VL'),
);

const mabSlots = slotsFor(seed, 'F-001');
const mabVh = mabSlots.find((s) => s.t === 'VH');
const mabVl = mabSlots.find((s) => s.t === 'VL');
const pd1Pair = catalog.filter((v) => v.clone === 'aPD1-01');
const pd1On = applyClones(pd1Pair, mabSlots, '', '', {}, true);
check(
  'ticking paired PD-1 on a mAb names the build',
  pd1On.variants.includes('aPD1-01') && pd1On.library.includes('aPD1-01-VH') && pd1On.library.includes('aPD1-01-VL'),
);
check(
  'that PD-1 pair fills the mAb VH and VL slots',
  !!mabVh &&
    !!mabVl &&
    pd1On.assign['aPD1-01']?.[mabVh.key] === 'aPD1-01-VH' &&
    pd1On.assign['aPD1-01']?.[mabVl.key] === 'aPD1-01-VL',
  JSON.stringify(pd1On.assign['aPD1-01']),
);
const pd1Inserts = insertsByVector(mabSlots, pd1On.variants, pd1On.assign);
check(
  'those PD-1 names land on the mAb plasmids',
  (pd1Inserts['pDM-HC-IgG1-WT'] ?? []).includes('aPD1-01-VH') &&
    (pd1Inserts['pDM-LC-kappa-WT'] ?? []).includes('aPD1-01-VL'),
  JSON.stringify(pd1Inserts),
);
const pd1Off = applyClones(pd1Pair, mabSlots, pd1On.library, pd1On.variants, pd1On.assign, false);
check(
  'unticking PD-1 drops it from the build',
  !pd1Off.library.includes('aPD1-01') && pd1Off.variants === '' && !pd1Off.assign['aPD1-01'],
);
const pd1Panel = applyPanels(catalog, panels, ['PN-LU-PD1'], mabSlots);
check(
  'the PD-1 Luma panel assigns the pair onto a mAb',
  variantList(pd1Panel.variants).join() === 'aPD1-01' &&
    !!mabVh &&
    !!mabVl &&
    pd1Panel.assign['aPD1-01']?.[mabVh.key] === 'aPD1-01-VH' &&
    pd1Panel.assign['aPD1-01']?.[mabVl.key] === 'aPD1-01-VL',
);

const open = resolve(seed, emptySel());
check(
  'with nothing picked every mutation is available',
  mutations.every((m) => mutationRelevant(m, seed, open)),
);

const msabIds = new Set(seed.formats.filter((f) => f.cls === 'MsAb' || f.cls === 'ADC / MsAb').map((f) => f.id));
const msab = resolve(seed, emptySel(), { formats: msabIds });
check(
  'MsAb focus does not offer a conventional heavy as a pick',
  !msab.reachC.has('CH-01'),
);
check(
  'MsAb focus keeps knob, hole, and common light chain in play',
  msab.reachC.has('CH-02') && msab.reachC.has('CH-03') && msab.reachC.has('CH-20'),
);
const kihClc = resolve(seed, selWith((s) => { s.fmt['F-016'] = 'in'; }));
check(
  'KiH common-LC format claims knob and hole, not a stray mAb heavy',
  kihClc.buildC.has('CH-02') && kihClc.buildC.has('CH-03') && !kihClc.reachC.has('CH-01'),
);

const twoPlasmidKih = matchingIds(
  seed.formats,
  {
    cls: new Set(['MsAb']),
    spec: new Set(['Bispecific']),
    kih: new Set(['Present']),
    fc: new Set(['Yes']),
    plasmids: new Set(['2']),
  },
  '',
  (f) => f.id,
);
check(
  'MsAb KiH Fc two-plasmid focus includes scFv-Fc plus Fab, VHH, Cross Fab, mutein, and de novo',
  ['F-036', 'F-047', 'F-048', 'F-049', 'F-050', 'F-051'].every((id) => twoPlasmidKih.has(id)) &&
    twoPlasmidKih.size === 6,
  [...twoPlasmidKih].sort().join(','),
);
const two = resolve(seed, emptySel(), { formats: twoPlasmidKih });
const twoChainIds = ['CH-31', 'CH-32', 'CH-33', 'CH-34', 'CH-35', 'CH-36', 'CH-37', 'CH-38', 'CH-39', 'CH-40', 'CH-41', 'CH-42'];
check(
  'that focus offers scFv-Fc, Fab, VHH, Cross Fab, mutein, and de novo chain picks',
  twoChainIds.every((id) => two.reachC.has(id)) && two.reachC.size === 12,
  [...two.reachC].sort().join(','),
);
const twoFams = new Set(seed.chains.filter((c) => two.reachC.has(c.id)).map((c) => c.fam));
check(
  'those chains are labeled as the requested building blocks',
  twoFams.has('Fab') &&
    twoFams.has('VHH') &&
    twoFams.has('Cross Fab') &&
    twoFams.has('Mutein') &&
    twoFams.has('De novo') &&
    seed.chains.some((c) => two.reachC.has(c.id) && c.name.includes('scFv-Fc')),
);
check(
  'that focus offers both scFv-Fc plasmids',
  two.reachV.has('pDM-scFvFc-IgG1-KNOB-LALAPG') && two.reachV.has('pDM-scFvFc-IgG1-HOLE-LALAPG'),
);
const scfvFc = resolve(seed, selWith((s) => { s.fmt['F-036'] = 'in'; }));
check(
  'including the two-plasmid KiH scFv-Fc claims both arms and both plasmids',
  scfvFc.buildC.has('CH-31') && scfvFc.buildC.has('CH-32') && scfvFc.buildV.size === 2,
);
check('that format has V slots to assign', slotsFor(seed, 'F-036').length === 4, String(slotsFor(seed, 'F-036').length));
for (const [fid, c1, c2, nSlots] of [
  ['F-047', 'CH-33', 'CH-34', 4],
  ['F-048', 'CH-35', 'CH-36', 2],
  ['F-049', 'CH-37', 'CH-38', 4],
  ['F-050', 'CH-39', 'CH-40', 2],
  ['F-051', 'CH-41', 'CH-42', 2],
] as const) {
  const m = resolve(seed, selWith((s) => { s.fmt[fid] = 'in'; }));
  check(
    `including ${fid} claims both building-block arms`,
    m.buildC.has(c1) && m.buildC.has(c2) && m.buildV.size === 2 && slotsFor(seed, fid).length === nSlots,
    `chains ${[...m.buildC].join(',')} plasmids ${m.buildV.size} slots ${slotsFor(seed, fid).length}`,
  );
}

const dart = resolve(seed, selWith((s) => { s.fmt['F-033'] = 'in'; }));
check(
  'DART demo claims both chains and both plasmids',
  dart.buildC.has('CH-29') && dart.buildC.has('CH-30') && dart.buildV.has('pDM-DART-A') && dart.buildV.has('pDM-DART-B'),
);

for (const cls of [...new Set(seed.formats.map((f) => f.cls))].sort()) {
  const f = seed.formats.find((x) => x.cls === cls);
  if (!f) continue;
  const m = resolve(seed, selWith((s) => { s.fmt[f.id] = 'in'; }));
  const nSlots = slotsFor(seed, f.id).length;
  check(
    `${cls} demo (${f.id}) walks chains, plasmids, and V slots`,
    m.buildC.size > 0 && m.buildV.size > 0 && nSlots > 0,
    `chains ${[...m.buildC].join(',')} plasmids ${m.buildV.size} slots ${nSlots}`,
  );
}

check(
  'numbering facet exposes IMGT as its own token',
  mutations.some((m) => facetTokens(m.numbering).includes('IMGT')) &&
    mutations.some((m) => m.numbering === 'Kabat / IMGT'),
);
check(
  'an IMGT numbering filter matches Kabat / IMGT rows',
  rowHasFacet({ numbering: 'Kabat / IMGT' }, 'numbering', new Set(['IMGT'])),
);
check(
  'n/a numbering stays one token',
  facetTokens('n/a').join() === 'n/a' && !facetTokens('n/a').includes('n'),
);
check(
  'slash-space numbering splits IMGT without breaking n/a',
  facetTokens('Kabat / IMGT').join() === 'Kabat,IMGT',
);

const book = assembleBook(seed, inventory, mutations, panels, {
  requests: [],
  panels: [],
  molecules: [],
});
const formatIds = new Set(book.molecules.map((m) => m.formatId));
check(
  'every format is a molecule in a Luma panel',
  seed.formats.every((f) => formatIds.has(f.id)) && book.panels.length > 0,
  `${book.molecules.length} molecules in ${book.panels.length} panels`,
);
const catalogCounts = book.panels
  .filter((panel) => /^PN-\d+$/.test(panel.id))
  .map((panel) => panel.moleculeIds.length);
const newest = newestFirst(
  [
    { id: 'PN-001', registeredAt: '2026-01-15' },
    { id: 'PN-029', registeredAt: '2026-01-15' },
    { id: 'PN-R001', registeredAt: '2026-10-01' },
  ],
  (panel) => panel.registeredAt,
);
check(
  'the request list leads with the newest panel, and a later id wins on the same day',
  newest.map((panel) => panel.id).join() === 'PN-R001,PN-029,PN-001',
);
const shelf = requestShelf(book.requests, (request) => request.drafts.length);
const shelfCounts = shelf.map((request) => request.drafts.length);
const withFresh = requestShelf(
  [
    ...book.requests.map((request) => ({ id: request.id, createdAt: request.createdAt, n: request.drafts.length })),
    { id: 'REQ-R009', createdAt: '2026-10-02', n: 3 },
  ],
  (request) => request.n,
);
check(
  'the request shelf mixes simple and complex panels, and keeps a newly registered panel',
  shelf.length === 10 &&
    Math.min(...shelfCounts) === 1 &&
    Math.max(...shelfCounts) === 96 &&
    shelfCounts.filter((count) => count <= 17).length >= 4 &&
    shelfCounts.filter((count) => count >= 80).length >= 4 &&
    withFresh.length === 10 &&
    withFresh[0].id === 'REQ-R009' &&
    withFresh.some((request) => request.n === 1) &&
    withFresh.some((request) => request.n === 96),
  shelf.map((request) => `${request.panelId ?? request.id}:${request.drafts.length}`).join(', '),
);
check(
  'catalog requests spread unique molecules across a 96-well plate',
  catalogCounts.length > 1 &&
    catalogCounts.every((count) => count >= 1 && count <= 96) &&
    catalogCounts.includes(1) &&
    catalogCounts.includes(96) &&
    new Set(catalogCounts).size > 10,
  catalogCounts.join(','),
);
const fvKey = (design: (typeof book.molecules)[number]['design']) =>
  [design.targets.join('~'), design.cTargetLeft.join('~'), design.cTargetRight.join('~')].join('|');
let wellsAreUnique = true;
let sameFormatDiffers = false;
for (const panel of book.panels) {
  const mols = book.molecules.filter((molecule) => molecule.panelId === panel.id);
  const keys = mols.map((molecule) => fvKey(molecule.design));
  if (new Set(keys).size !== mols.length) wellsAreUnique = false;
  const byFormat = new Map<string, string[]>();
  for (const molecule of mols) {
    const list = byFormat.get(molecule.formatId) ?? [];
    list.push(fvKey(molecule.design));
    byFormat.set(molecule.formatId, list);
  }
  for (const list of byFormat.values()) {
    if (list.length > 1 && new Set(list).size === list.length) sameFormatDiffers = true;
  }
}
check(
  'each panel well is a unique molecule, even when the format repeats',
  wellsAreUnique && sameFormatDiffers,
);
const bispecific = formatOf('F-029');
const bispecificSchemes = constructSchemes(polypeptides(bispecific.format, bispecific.chains).length);
const fourApart = bispecificSchemes.find((scheme) => scheme.label === '1×1×1×1');
const twoByTwo = bispecificSchemes.find((scheme) => scheme.label === '2×2');
check(
  'a bispecific panel builds one construct set per well, so 1×1×1×1 and 2×2 scale with the plate',
  !!fourApart &&
    !!twoByTwo &&
    constructsProduced(polypeptides(bispecific.format, bispecific.chains), fourApart, 86) === 344 &&
    constructsProduced(polypeptides(bispecific.format, bispecific.chains), twoByTwo, 86) === 172,
);
const dekk = formatOf('F-024');
const dekkChains = polypeptides(dekk.format, dekk.chains);
const dekkPair = constructSchemes(dekkChains.length).find((scheme) => scheme.label === '1×1');
const dekkDesign = designForFormat(dekk.format, dekk.chains);
check(
  'a universal light chain is built once while each well keeps its own heavy-chain Fv',
  !!dekkPair &&
    constructsProduced(dekkChains, dekkPair, 52) === 53 &&
    fvForWell(dekkDesign, 'A1').targets[0] !== fvForWell(dekkDesign, 'A2').targets[0],
);
check(
  'every chain and construct shares the panel graph',
  seed.chains.every((c) => book.chains.some((l) => l.archetypeId === c.id && l.moleculeIds.length > 0)) &&
    seed.vectors.every((v) => book.constructs.some((c) => c.id === v.id && c.chainIds.length > 0)),
);
check(
  'every mutation is carried by a construct',
  mutations.every((m) => book.constructs.some((c) => c.mutationIds.includes(m.id))),
);
check(
  'variable-region libraries attach to a panel that needs them',
  panels.every((p) => book.panels.some((panel) => panel.libraryIds.includes(p.id))),
);
const igg = book.panels.find((p) => p.name === 'IgG mAb');
const iggChains = igg ? [...(archetypeIdsOf(book, igg.id) ?? [])] : [];
const iggFams = new Set(iggChains.map((id) => seed.chains.find((c) => c.id === id)?.fam));
check(
  'an IgG panel only offers heavy and light chains',
  !!igg &&
    iggChains.includes('CH-01') &&
    iggChains.includes('CH-18') &&
    iggFams.size === 2 &&
    iggFams.has('Heavy') &&
    iggFams.has('Light'),
  [...iggFams].join(','),
);
const vhh = book.panels.find((p) => p.formatIds.includes('F-048'));
const vhhChains = vhh ? [...(archetypeIdsOf(book, vhh.id) ?? [])] : [];
check(
  'a VHH panel does not offer a conventional Fab chain',
  !!vhh && vhhChains.includes('CH-35') && !vhhChains.includes('CH-01') && !vhhChains.includes('CH-18'),
);
const fabDesign = {
  ...EMPTY_DESIGN,
  left: 'fab' as const,
  right: 'fab' as const,
  fc: 'homofc' as const,
  light: 'common' as const,
  targets: ['HER2', 'HER2'] as [string, string],
};
const denovoFmt = seed.formats.find((f) => f.id === 'F-051');
const denovoDesign = denovoFmt ? designForFormat(denovoFmt, seed.chains) : null;
const denovoCell = lattice('denovo').cells[0];
const heteroCells = lattice('heterofc').cells;
check(
  'a de novo Fc draws a designed protein on each arm and each CH3',
  !!denovoDesign &&
    denovoDesign.left === 'denovo' &&
    denovoDesign.right === 'denovo' &&
    denovoDesign.fc === 'heterofc' &&
    denovoDesign.cLeft[0] === 'denovo' &&
    denovoDesign.cRight[0] === 'denovo' &&
    denovoDesign.targets[0] === denovoDesign.targets[1] &&
    !!denovoCell?.circle &&
    heteroCells.some((cell) => cell.kih === 'knob') &&
    heteroCells.some((cell) => cell.kih === 'hole') &&
    !!denovoCell &&
    cellOutline(denovoCell, lattice('denovo')).startsWith('M'),
);
function formatOf(id: string) {
  const format = seed.formats.find((item) => item.id === id);
  if (!format) throw new Error(id);
  const chains = seed.chains.filter((chain) => format.chains.includes(chain.id));
  return { format, chains };
}
const iggFmt = formatOf('F-001');
const silencedFmt = formatOf('F-002');
const fragmentFmt = formatOf('F-012');
const biteFmt = formatOf('F-032');
const fusionFmt = formatOf('F-015');
const kihFmt = formatOf('F-016');
check(
  'a wild-type IgG is an effector-competent heavy and kappa pair',
  classifyFormat(iggFmt.format, iggFmt.chains).id === 'F1' &&
    polypeptides(iggFmt.format, iggFmt.chains).map((chain) => chain.id).join(',') === 'CH-01,CH-18',
);
check(
  'a silenced IgG, a fragment, a BiTE, an Fc-fusion, and a knob-in-hole each take their format class',
  classifyFormat(silencedFmt.format, silencedFmt.chains).id === 'F2' &&
    classifyFormat(fragmentFmt.format, fragmentFmt.chains).id === 'F3' &&
    classifyFormat(biteFmt.format, biteFmt.chains).id === 'F6' &&
    classifyFormat(fusionFmt.format, fusionFmt.chains).id === 'F4' &&
    classifyFormat(kihFmt.format, kihFmt.chains).id === 'F5' &&
    polypeptides(kihFmt.format, kihFmt.chains).map((chain) => chain.id).join(',') === 'CH-02,CH-03,CH-18',
);
const stableIgG = rankConstructs(iggFmt.format, iggFmt.chains, seed.vectors, 'U3');
const transientIgG = rankConstructs(iggFmt.format, iggFmt.chains, seed.vectors, 'U2');
const sharedMarker = seed.vectors.map((vector) =>
  vector.id === 'pDM-LC-kappa-WT' ? { ...vector, sel: 'Puromycin' } : vector,
);
const collided = rankConstructs(iggFmt.format, iggFmt.chains, sharedMarker, 'U3');
check(
  'a stable pool keeps distinct markers and a transient run does not score them',
  stableIgG[0]?.markers === 'Pass' &&
    stableIgG[0]?.vectors.some((vector) => vector.vectorId === 'pDM-HC-IgG1-WT') &&
    stableIgG[0]?.vectors.some((vector) => vector.vectorId === 'pDM-LC-kappa-WT') &&
    transientIgG[0]?.markers === 'n/a' &&
    collided.some((row) => row.markers === 'Fail') &&
    collided[0]?.markers === 'Pass' &&
    collided[0]?.vectors.some((vector) => vector.marker === 'Blasticidin'),
);
check(
  'a molecule can be expressed as one plasmid per chain or as fewer multi-chain plasmids',
  constructSchemes(polypeptides(iggFmt.format, iggFmt.chains).length)
    .map((scheme) => scheme.label)
    .join(',') === '2,1×1' &&
    constructSchemes(polypeptides(kihFmt.format, kihFmt.chains).length)
      .map((scheme) => scheme.label)
      .join(',') === '3,1×1×1' &&
    constructSchemes(4)
      .map((scheme) => `${scheme.count}:${scheme.label}`)
      .join(',') === '1:4,2:2×2,4:1×1×1×1' &&
    constructSchemes(0).length === 0,
);
const commonLight = seed.chains.find((chain) => chain.id === 'CH-20');
const registeredHeavy = seed.chains.find((chain) => chain.id === 'CH-01');
const commonTranslations = nucleotideTranslations(commonLight!, 52);
const heavyTranslations = nucleotideTranslations(registeredHeavy!, 49);
check(
  'a universal light chain has more than one characterized nucleotide translation, and one of them is preferred',
  commonTranslations.length > 1 &&
    commonTranslations.filter((item) => item.preferred).length === 1 &&
    commonTranslations.every((item) => item.molecules > 0 && item.contribution.length > 0),
  commonTranslations.map((item) => item.name).join(', '),
);
check(
  'a chain registered before has one preferred translation, and an unregistered chain has none',
  heavyTranslations.length === 1 &&
    heavyTranslations[0].preferred &&
    heavyTranslations[0].molecules === 49 &&
    nucleotideTranslations(registeredHeavy!, 0).length === 0,
);
const iggWells = book.molecules.filter((molecule) => molecule.panelId === 'PN-005');
const heavyRegions = chainRegions(registeredHeavy!, iggWells);
const multiFv = heavyRegions[0];
const singleFv = heavyRegions.find((region) => region.nucleotides.length === 1);
const mutein = seed.chains.find((chain) => chain.id === 'CH-39');
const designed = seed.chains.find((chain) => chain.id === 'CH-41');
const stump = seed.chains.find((chain) => chain.id === 'CH-17');
const muteinWells = book.molecules.filter((molecule) => molecule.formatId === 'F-050').slice(0, 6);
const muteinRegions = chainRegions(mutein!, muteinWells);
const designedWells = book.molecules.filter((molecule) => molecule.formatId === 'F-051').slice(0, 4);
const designedRegions = chainRegions(designed!, designedWells);
const holeChain = seed.chains.find((chain) => chain.id === 'CH-42');
const holeRegions = chainRegions(holeChain!, designedWells);
const sharedLight = chainRegions(commonLight!, iggWells);
check(
  'each well has its own amino-acid Fv, and some of those Fvs have more than one nucleotide string',
  heavyRegions.length === iggWells.length &&
    new Set(heavyRegions.map((region) => region.aminoAcid)).size === heavyRegions.length &&
    multiFv.nucleotides.length === 3 &&
    multiFv.nucleotides.filter((item) => item.preferred).length === 1 &&
    multiFv.nucleotides.every((item) => item.dna && translateDna(item.dna) === multiFv.aminoAcid) &&
    new Set(multiFv.nucleotides.map((item) => item.dna)).size === 3 &&
    !!singleFv &&
    singleFv.nucleotides.length === 1 &&
    (multiFv.nucleotides[0].registrations?.length ?? 0) === multiFv.nucleotides[0].molecules &&
    (multiFv.nucleotides[0].registrations ?? []).every((item) => translateDna(item.dna) === multiFv.aminoAcid),
  `${heavyRegions.length} Fvs, one with ${multiFv?.nucleotides.length ?? 0} nucleotide strings`,
);
check(
  'a variable domain ranks CDR1, CDR2, and CDR3 apart from the chain translation',
  multiFv.cdrs.map((cdr) => cdr.name).join(',') === 'CDR1,CDR2,CDR3' &&
    multiFv.cdrs[0].end < multiFv.cdrs[1].start &&
    multiFv.cdrs[1].end < multiFv.cdrs[2].start &&
    multiFv.cdrs.every(
      (cdr) =>
        cdr.start >= 1 &&
        cdr.end <= multiFv.aminoAcid.length &&
        cdr.aminoAcid === multiFv.aminoAcid.slice(cdr.start - 1, cdr.end) &&
        cdr.nucleotides.length === 3 &&
        cdr.nucleotides.filter((item) => item.preferred).length === 1 &&
        cdr.nucleotides.every((item) => item.dna && translateDna(item.dna) === cdr.aminoAcid) &&
        new Set(cdr.nucleotides.map((item) => item.dna)).size === 3 &&
        !cdr.nucleotides.some((item) => multiFv.nucleotides.some((chain) => chain.id === item.id)),
    ) &&
    new Set(multiFv.cdrs.flatMap((cdr) => cdr.nucleotides.map((item) => item.id))).size === 9 &&
    muteinRegions.every((region) => region.cdrs.length === 0) &&
    designedRegions.every((region) => region.cdrs.length === 0) &&
    sharedLight[0].cdrs.length === 3,
  multiFv.cdrs.map((cdr) => `${cdr.name} ${cdr.start}-${cdr.end}`).join(', '),
);
const seven = registeredStrings('demo', 'ACDEFGHIKLMNPQRSTVWY', 1, 7);
check(
  'a ranking is green, then yellow, then red',
  rankTone(0, 3) === 'high' &&
    rankTone(1, 3) === 'mid' &&
    rankTone(2, 3) === 'low' &&
    rankTone(0, 1) === 'high' &&
    rankTone(0, 2) === 'high' &&
    rankTone(1, 2) === 'low' &&
    multiFv.nucleotides[0].molecules > 0 &&
    multiFv.cdrs.every((cdr) => cdr.nucleotides.every((item) => item.molecules > 0)),
);
check(
  'a codon category of seven strings can be opened so the sixth is its own choice',
  seven.length === 7 &&
    seven[5].n === 6 &&
    new Set(seven.map((item) => item.id)).size === 7 &&
    new Set(seven.map((item) => item.dna)).size === 7 &&
    seven.every((item) => translateDna(item.dna) === 'ACDEFGHIKLMNPQRSTVWY' && item.note.length > 0) &&
    new Set(seven.map((item) => item.note)).size === 7,
);
check(
  'a mutein and a de novo protein are building blocks with their own amino-acid sequence',
  insertsOf(mutein!).some((insert) => insert.kind === 'Mutein') &&
    insertsOf(designed!).some((insert) => insert.kind === 'De novo') &&
    muteinRegions.length > 0 &&
    muteinRegions.every((region) => region.kind === 'Mutein' && region.aminoAcid.length === 48) &&
    designedRegions.length > 0 &&
    designedRegions.every((region) => region.kind === 'De novo' && region.aminoAcid.length === 48) &&
    insertsOf(stump!).length === 0 &&
    designedRegions.length === designedWells.length &&
    holeRegions.length === designedWells.length &&
    new Set([...designedRegions, ...holeRegions].map((region) => region.uid)).size ===
      designedRegions.length + holeRegions.length &&
    designedRegions.every((region, index) => region.uid === `${designedWells[index].id} · LCH-CH-41`) &&
    holeRegions.every((region, index) => region.uid === `${designedWells[index].id} · LCH-CH-42`),
);
check(
  'a universal light chain is one amino-acid sequence with more than one nucleotide string',
  sharedLight.length === 1 &&
    sharedLight[0].well === null &&
    sharedLight[0].nucleotides.length > 1 &&
    sharedLight[0].nucleotides.every((item) => item.dna && translateDna(item.dna) === sharedLight[0].aminoAcid),
);
check(
  'variable regions and mutations are tabs only while a panel is designed on the fly',
  levelSteps(false).map((step) => step.g).join(',') === 'fmt,chn,con,exp' &&
    levelSteps(true).map((step) => step.g).join(',') === 'fmt,chn,var,mut,con,exp' &&
    levelSteps(false).map((step) => step.lvl).join(',') === ',1,2,3' &&
    showDesignSteps('fmt', 52, 0) &&
    !showDesignSteps('chn', 52, 0) &&
    showDesignSteps('chn', 0, null) &&
    !showDesignSteps('fmt', 52, null) &&
    showDesignSteps('chn', 2, null, true) &&
    showDesignSteps('mut', 2, 2, true) &&
    !showDesignSteps('chn', 2, null, false),
);
const matched = matchFormat(seed, fabDesign);
check('a Fab / Homo-Fc design matches wild-type IgG', matched?.id === 'F-001', matched?.id);
const both = joinCTerm({ ...EMPTY_DESIGN, fc: 'heterofc' }, ['left', 'right'], 'scfv', 'CD3');
const rightOnly = removeCTerm(both, 'left', 0);
const named = setBlockTarget(rightOnly, 'cRight', 0, 'PD-1');
const replaced = joinCTerm(both, ['left'], 'vhh', 'HER2');
check(
  'each CH3 takes one C-terminal block and keeps its own target',
  both.cLeft.length === 1 &&
    both.cRight.length === 1 &&
    rightOnly.cLeft.length === 0 &&
    rightOnly.cRight[0] === 'scfv' &&
    named.cTargetRight[0] === 'PD-1' &&
    replaced.cLeft.length === 1 &&
    replaced.cLeft[0] === 'vhh' &&
    replaced.cRight[0] === 'scfv',
);
const kappa = book.chains.find((c) => c.id === chainUid('CH-18'));
check(
  'the conventional kappa light chain is a reusable reagent construct',
  !!kappa && kappa.role === 'reagent' && kappa.constructId === 'pDM-LC-kappa-WT' && kappa.moleculeIds.length > 4,
  `${kappa?.constructId} · ${kappa?.moleculeIds.length}`,
);
const focused = resolve(seed, emptySel(), igg ? { formats: new Set(igg.formatIds) } : undefined);
check(
  'selecting the IgG panel hides VHH, scFv, and mutein chains',
  focused.reachC.has('CH-01') &&
    focused.reachC.has('CH-18') &&
    !focused.reachC.has('CH-35') &&
    !focused.reachC.has('CH-27') &&
    !focused.reachC.has('CH-39'),
);

const minted = registerRequest(
  book,
  {
    id: 'REQ-R001',
    name: 'HER2 IgG',
    createdAt: '2026-09-28',
    status: 'draft',
    panelId: null,
    drafts: [{ id: 'd1', name: 'HER2 IgG', design: fabDesign, formatId: 'F-001' }],
  },
  seed,
);
check(
  'registering a request mints connected panel, molecule, and chain UIDs',
  !!minted &&
    minted.panel.id === 'PN-R001' &&
    minted.molecules[0].id === 'MOL-PN-R001-1' &&
    minted.molecules[0].chainIds.includes(chainUid('CH-18')) &&
    minted.molecules[0].chainIds.includes(chainUid('CH-01')) &&
    !minted.molecules[0].chainIds.includes(chainUid('CH-19')),
  minted?.molecules[0].chainIds.join(','),
);
const grouped = registerRequest(
  book,
  {
    id: 'REQ-R002',
    name: 'Two molecules',
    createdAt: '2026-09-28',
    status: 'draft',
    panelId: null,
    drafts: [
      { id: 'd1', name: 'Keep', design: fabDesign, formatId: 'F-001' },
      { id: 'd2', name: 'Leave', design: fabDesign, formatId: 'F-001' },
    ],
  },
  seed,
  ['d1'],
);
check(
  'a grouped molecule receives the panel UID and the rest stay on the request',
  !!grouped &&
    grouped.molecules.length === 1 &&
    grouped.molecules[0].panelId === grouped.panel.id &&
    grouped.remaining.length === 1 &&
    grouped.remaining[0].id === 'd2' &&
    grouped.request.id !== 'REQ-R002',
  `${grouped?.request.id} · ${grouped?.remaining.map((d) => d.id).join(',')}`,
);

const started = newRequest([], []);
const nextWork = newRequest([started.request], [started.panel]);
const kept = registerRequest(
  book,
  {
    ...started.request,
    drafts: [
      { id: 'd1', name: 'Keep', design: fabDesign, formatId: 'F-001' },
      { id: 'd2', name: 'Leave', design: fabDesign, formatId: 'F-001' },
    ],
  },
  seed,
  ['d1'],
);
check(
  'a new request is born with a request number and a panel number that registration keeps',
  started.request.id === 'REQ-R001' &&
    started.request.panelId === 'PNL-001' &&
    started.panel.id === 'PNL-001' &&
    started.panel.requestId === 'REQ-R001' &&
    nextWork.request.id === 'REQ-R002' &&
    nextWork.panel.id === 'PNL-002' &&
    !!kept &&
    kept.request.id === 'REQ-R001' &&
    kept.panel.id === 'PNL-001' &&
    kept.molecules[0].id === 'MOL-PNL-001-1' &&
    kept.molecules[0].panelId === 'PNL-001' &&
    kept.remaining.length === 1,
  `${started.request.id} · ${started.panel.id} · ${kept?.panel.id}`,
);

const secreted = withHost(
  { ...EMPTY_EXPRESSION, targetClass: 'secreted', codon: 'adapt', modes: ['transient'] },
  'mammalian',
);
const firstBatch = registerExpression([], secreted, ['pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT'], ['VH', 'VL']);
const first = firstBatch[0];
const again = registerExpression(firstBatch, secreted, ['pDM-LC-kappa-WT', 'pDM-HC-IgG1-WT'], ['VH', 'VL']);
const recodedBatch = registerExpression(
  firstBatch,
  { ...secreted, codon: 'harmonize' },
  ['pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT'],
  ['VH', 'VL'],
);
const recoded = recodedBatch[0];
const stableBatch = registerExpression(
  [...firstBatch, ...recodedBatch],
  { ...secreted, modes: ['stable'] },
  ['pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT'],
  ['VH', 'VL'],
);
const stable = stableBatch[0];
const bothBatch = registerExpression(
  [],
  { ...secreted, modes: ['transient', 'stable'] },
  ['pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT'],
  ['VH', 'VL'],
);
check(
  'expression registration records the host, codon choice, and production scenario once',
  !!first &&
    first.id === 'EXP-001' &&
    first.host === 'mammalian' &&
    first.codonTable === 'human' &&
    first.mode === 'transient' &&
    first.vectorIds.join(',') === 'pDM-HC-IgG1-WT,pDM-LC-kappa-WT' &&
    again.length === 0 &&
    recoded?.id === 'EXP-002' &&
    recoded.codon === 'harmonize' &&
    stable?.id === 'EXP-003' &&
    stable.mode === 'stable' &&
    bothBatch.length === 2 &&
    bothBatch[0].mode === 'transient' &&
    bothBatch[1].mode === 'stable',
  `${first?.id} · ${recoded?.id} · ${stable?.id} · ${bothBatch.map((record) => record.mode).join('+')}`,
);
const membrane = withHost({ ...EMPTY_EXPRESSION, targetClass: 'membrane' }, 'ecoli');
check(
  'a membrane target keeps E. coli selectable and names its codon table',
  membrane.host === 'ecoli' && membrane.codonTable === 'ecoli-k12',
);
check(
  'production scenarios accept shift multi-select of transient and stable',
  toggleExpressionMode(['transient'], 'stable', true).join() === 'transient,stable' &&
    toggleExpressionMode(['transient', 'stable'], 'stable', true).join() === 'transient' &&
    toggleExpressionMode(['transient'], 'stable', false).join() === 'stable' &&
    scenarioLabel(['transient', 'stable']) === 'Transient + Stable',
);

const iggRatio = planChainRatios(seed, ['CH-01', 'CH-18'], new Set(['pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT']), {});
const iggParts = Object.fromEntries(iggRatio.rows.map((row) => [row.chainId, row.parts]));
check(
  'an IgG build starts from the catalog heavy to light ratio',
  iggRatio.catalog === 'HC:LC 1:1.5' && iggParts['CH-01'] === 1 && iggParts['CH-18'] === 1.5,
  `${iggRatio.formatId} · ${JSON.stringify(iggParts)}`,
);
const kihRatio = planChainRatios(seed, ['CH-02', 'CH-03', 'CH-18'], new Set(), {});
const kihParts = Object.fromEntries(kihRatio.rows.map((row) => [row.chainId, row.parts]));
check(
  'a knob and hole build gives the common light chain twice the heavy-chain parts',
  kihParts['CH-02'] === 1 && kihParts['CH-03'] === 1 && kihParts['CH-18'] === 2,
  `${kihRatio.formatId} · ${JSON.stringify(kihParts)}`,
);
const edited = planChainRatios(seed, ['CH-01', 'CH-18'], new Set(), { 'CH-18': 2 });
check(
  'a chain ratio override replaces the catalog part',
  edited.rows.find((row) => row.chainId === 'CH-18')?.parts === 2 &&
    edited.rows.find((row) => row.chainId === 'CH-18')?.overridden === true,
);
const arms = planChainRatios(seed, ['CH-31', 'CH-32'], new Set(), {});
check(
  'two scFv-Fc arms share the catalog one-to-one ratio',
  arms.rows.every((row) => row.parts === 1) && arms.catalog === 'Arm A:Arm B 1:1',
  arms.formatId ?? '',
);

const iggVectors = ['pDM-HC-IgG1-WT', 'pDM-LC-kappa-WT'];
const together = planCombinations(iggVectors, {}, false);
const split = ungroupConstructs({}, iggVectors, ['pDM-LC-kappa-WT'], false);
const splitPlan = planCombinations(iggVectors, split, false);
const rejoined = groupConstructs(split, iggVectors, iggVectors, false);
check(
  'an IgG co-transfection can be ungrouped and related again',
  together.length === 1 &&
    together[0].label === 'One co-transfection' &&
    splitPlan.length === 2 &&
    splitPlan[1].vectorIds.join() === 'pDM-LC-kappa-WT' &&
    Object.keys(rejoined).length === 0 &&
    planCombinations(iggVectors, rejoined, false).length === 1,
  splitPlan.map((combo) => combo.vectorIds.join('+')).join(' | '),
);
const duo = ['pDM-HC-IgG1-DuoA', 'pDM-HC-IgG1-DuoB', 'pDM-LC-kappa-WT', 'pDM-LC-kappa-WT2'];
const duoRatio = planChainRatios(seed, ['CH-06', 'CH-18', 'CH-19'], new Set(duo), {});
const apart = planCombinations(duo, {}, duoRatio.separate);
const related = groupConstructs({}, duo, ['pDM-HC-IgG1-DuoA', 'pDM-LC-kappa-WT'], true);
const relatedPlan = planCombinations(duo, related, true);
check(
  'a separate-transfection catalog can relate two constructs and leave the others apart',
  duoRatio.separate &&
    apart.length === duo.length &&
    relatedPlan.length === 3 &&
    relatedPlan.some((combo) => combo.vectorIds.length === 2),
  `${apart.length} · ${relatedPlan.map((combo) => combo.vectorIds.length).join(',')}`,
);

const recipe = recipeLines({
  generatedOn: '2026-10-01',
  activePanelId: 'PN-005',
  panels: [
    {
      id: 'PN-005',
      name: 'IgG mAb',
      requestId: 'REQ-005',
      project: 'mAb',
      molecules: [{ id: 'MOL-F-001', name: 'IgG1 mAb · A1', formatId: 'F-001' }],
      chains: [],
    },
    {
      id: 'PN-R001',
      name: 'Second panel',
      requestId: 'REQ-R001',
      project: 'mAb',
      molecules: [{ id: 'MOL-R001', name: 'Custom', formatId: 'F-001' }],
      chains: [{ id: 'LCH-CH-01', name: 'Heavy chain, conventional' }],
    },
  ],
  buildChains: [{ id: 'CH-01', name: 'Heavy chain, conventional' }],
  regions: [{ vector: 'pDM-HC-IgG1-WT', domain: 'VH', insert: 'aPD1-01-VH' }],
  mutations: [],
  combinations: [{ label: 'One co-transfection', members: 'pDM-HC-IgG1-WT + pDM-LC-kappa-WT' }],
  ratioLines: ['CH-01 1 · CH-18 1.5'],
  expressionLines: ['Transient', 'Mammalian'],
});
const recipePdf = new TextDecoder().decode(textPdf(recipe));
check(
  'a protein recipe report is a PDF with one chapter per panel',
  recipe.some((line) => line.includes('Panel  IgG mAb')) &&
    recipe.some((line) => line.includes('Panel  Second panel')) &&
    recipe.some((line) => line.includes('One co-transfection')) &&
    recipe.some((line) => line === '  Transient') &&
    recipePdf.startsWith('%PDF-1.4') &&
    recipePdf.includes('IgG mAb') &&
    recipePdf.includes('Second panel') &&
    recipePdf.includes('%%EOF'),
);

const constructById = searchConstructs(seed.vectors, 'pDM-HC-IgG1-LALAPG');
const constructByElements = searchConstructs(seed.vectors, 'IgG1, Puromycin, L234A');
const constructHeavy = searchConstructs(seed.vectors, 'Heavy chain');
const constructWt = seed.vectors.find((vector) => vector.id === 'pDM-HC-IgG1-WT');
check(
  'construct library search matches an id, a comma-separated element list, or a collection',
  constructById.length === 1 &&
    constructById[0].id === 'pDM-HC-IgG1-LALAPG' &&
    constructByElements.some((vector) => vector.id === 'pDM-HC-IgG1-LALAPG') &&
    !constructByElements.some((vector) => vector.id === 'pDM-HC-IgG1-WT') &&
    constructHeavy.length > 0 &&
    constructHeavy.every((vector) => vector.role.toLowerCase().includes('heavy chain')) &&
    !constructHeavy.some((vector) => vector.role === 'Light chain') &&
    searchConstructs(seed.vectors, '   ').length === 0 &&
    !!constructWt &&
    constructElementString(constructWt).includes('IgG1') &&
    constructElementString(constructWt).includes('Puromycin'),
);
const swapped = chooseConstruct({}, seed.chains, 'pDM-HC-IgG1-LALAPG', new Set(['pDM-HC-IgG1-WT']));
const swappedModel = resolve(
  seed,
  selWith((s) => {
    s.chn['CH-01'] = 'in';
    Object.assign(s.con, swapped);
  }),
);
check(
  'choosing a library construct replaces the one already in the build on that chain',
  swapped['pDM-HC-IgG1-LALAPG'] === 'in' &&
    swapped['pDM-HC-IgG1-WT'] === 'out' &&
    sortedIds(swappedModel.buildV).join(',') === 'pDM-HC-IgG1-LALAPG',
  sortedIds(swappedModel.buildV).join(','),
);
const darpin = proteinById('PRT-003');
const proteinDraft = newProteinDraft([], darpin);
check(
  'a protein can be a registered receptor or scaffold, or a new draft started from one',
  PROTEIN_FAMILIES.map((family) => family.label).join(' · ') ===
    'Receptors · Human-derived scaffolds · Non-human-derived scaffolds · Other engineered scaffolds' &&
    PROTEINS.some((protein) => protein.family === 'receptor' && protein.name === 'TCR') &&
    ['Anticalins', 'DARPins', 'Affilin', 'Adnectins', 'Avimers', 'Kunitz', 'Affibodies', 'Nanofitins', 'Fynomers', 'Knottins', 'β-Hairpin'].every(
      (name) => PROTEINS.some((protein) => protein.name.includes(name)),
    ) &&
    new Set(PROTEINS.map((protein) => protein.id)).size === PROTEINS.length &&
    PROTEIN_USES.map((item) => item.label).join(' · ') ===
      'Targeted drug delivery · Receptor antagonism or ligand neutralization' &&
    !!darpin &&
    proteinDraft.id === 'PRT-R001' &&
    proteinDraft.basisId === 'PRT-003' &&
    proteinDraft.family === 'human' &&
    proteinDraft.sequence?.accession === 'P58546' &&
    proteinDraft.sequence.sequence.length === 118 &&
    proteinDraft.annotations.some((annotation) => annotation.type === 'Repeat') &&
    PROTEINS.every(
      (protein) =>
        protein.example.reviewed &&
        protein.example.origin === 'uniprot' &&
        protein.example.sequence.length === protein.example.length &&
        protein.example.features.every(
          (feature) => feature.start >= 1 && feature.end <= protein.example.length && feature.end >= feature.start,
        ),
    ) &&
    newProteinDraft([proteinDraft]).id === 'PRT-R002' &&
    proteinSearchText('Affibodies').includes(proteinSearchText('Affibody')),
);

const insulin =
  'MALWMRLLPLLALLALWGPDPAAAFVNQHLCGSHLVEALYLVCGERGFFYTPKTRREAEDLQVGQVELGGGPGAGSLQPLALEGSLQKRGIVEQCCTSICSLYQLENYCN';
const insulinEntry = {
  entryType: 'UniProtKB reviewed (Swiss-Prot)',
  primaryAccession: 'P01308',
  uniProtkbId: 'INS_HUMAN',
  organism: { scientificName: 'Homo sapiens' },
  proteinDescription: { recommendedName: { fullName: { value: 'Insulin' } } },
  genes: [{ geneName: { value: 'INS' } }],
  comments: [{ commentType: 'FUNCTION', texts: [{ value: 'Insulin decreases blood glucose concentration.' }] }],
  sequence: { value: insulin, length: 110 },
};
const parsedInsulin = parseUniProtSearch({
  results: [insulinEntry, { entryType: 'UniProtKB unreviewed (TrEMBL)', primaryAccession: 'Q6YK33', sequence: { value: 'MMM', length: 3 } }],
});
const insulinHit = uniProtHits(parsedInsulin)[0];
const stored = applyProteinHit(newProteinDraft([]), insulinHit);
const byName = searchInternalProteins('name', 'DARPin', []);
const bySequence = searchInternalProteins('sequence', insulin.slice(0, 20), [stored]);
check(
  'a new protein can be found internally by name or sequence, and a UniProt entry brings its accession and sequence',
  crc64(insulin) === 'C2C3B23B85E520E5' &&
    aminoAcidSequence(`>sp|P01308\n${insulin}`) === insulin &&
    aminoAcidSequence('DARPins') === null &&
    parsedInsulin.length === 2 &&
    parsedInsulin[0].accession === 'P01308' &&
    uniProtEntryUrl('P01308') === 'https://www.uniprot.org/uniprotkb/P01308' &&
    uniProtEntryUrl(' p01848 ') === 'https://www.uniprot.org/uniprotkb/P01848' &&
    uniProtEntryUrl('PRT-001') === null &&
    pubMedUrl('32291281') === 'https://pubmed.ncbi.nlm.nih.gov/32291281/' &&
    pubMedUrl(' PMID:7763247 ') === null &&
    pubMedUrl('abc') === null &&
    linkedFunctionText(
      'Controls glucose (PubMed:32291281). Also PMID:7763247 in adipose tissue.',
    ).some(
      (part) =>
        part.text === 'PubMed:32291281' && part.href === 'https://pubmed.ncbi.nlm.nih.gov/32291281/',
    ) &&
    linkedFunctionText('Controls glucose (PubMed:32291281). Also PMID:7763247 in adipose tissue.').some(
      (part) => part.text === 'PMID:7763247' && part.href === 'https://pubmed.ncbi.nlm.nih.gov/7763247/',
    ) &&
    linkedFunctionText('No citations here.').length === 1 &&
    linkedFunctionText('No citations here.')[0].href === null &&
    reactomeEntryUrl('R-HSA-198175') === 'https://reactome.org/content/detail/R-HSA-198175' &&
    reactomeEntryUrl('P01848') === null &&
    readReactomeAccession(
      {
        results: [
          {
            entries: [
              {
                stId: 'R-HSA-141723',
                name: 'INS(25-54)',
                exactType: 'ReferenceGeneProduct',
                referenceIdentifier: 'UniProt:P01308',
              },
              {
                stId: 'R-HSA-264893',
                name: 'INS(25-110)',
                exactType: 'ReferenceGeneProduct',
                referenceIdentifier: '<span>UniProt:P01308</span>',
              },
              {
                stId: 'R-HSA-200917',
                name: 'FYN',
                exactType: 'ReferenceGeneProduct',
                referenceIdentifier: 'UniProt:P06241',
              },
            ],
          },
        ],
      },
      'P01308',
      'INS',
    )?.id === 'R-HSA-264893' &&
    readReactomeAccession(
      {
        results: [
          {
            entries: [
              {
                stId: 'R-HSA-200917',
                name: 'FYN',
                exactType: 'ReferenceGeneProduct',
                referenceIdentifier: 'UniProt:P06241',
              },
              {
                stId: 'R-HSA-391821',
                name: 'p-Y420-FYN',
                exactType: 'ReferenceGeneProduct',
                referenceIdentifier: 'UniProt:P06241',
              },
            ],
          },
        ],
      },
      'P06241',
      'FYN',
    )?.id === 'R-HSA-200917' &&
    readReactomeAccession({ results: [] }, 'P58546', 'MTPN') === null &&
    proteinById('PRT-001')?.example.reactome?.id === 'R-HSA-198175' &&
    proteinById('PRT-003')?.example.reactome == null &&
    ensemblGeneUrl('ENSG00000010810.19') === 'https://www.ensembl.org/id/ENSG00000010810' &&
    openTargetsUrl('ENSG00000010810') === 'https://platform.opentargets.org/target/ENSG00000010810' &&
    ttdUrl('T17980') === 'https://ttd.idrblab.cn/data/target/details/T17980' &&
    pdbUrl('1ao7') === 'https://www.rcsb.org/structure/1AO7' &&
    pdbUrl('TRAC') === null &&
    databaseIdsFromUniProt({
      uniProtKBCrossReferences: [
        { database: 'OpenTargets', id: 'ENSG00000010810' },
        {
          database: 'Ensembl',
          id: 'ENST00000229471.8',
          properties: [{ key: 'GeneId', value: 'ENSG00000010810.19' }],
        },
        { database: 'PDB', id: '1aot' },
        { database: 'PDB', id: '1A0N' },
      ],
    }).ensembl === 'ENSG00000010810' &&
    databaseIdsFromUniProt({
      uniProtKBCrossReferences: [{ database: 'PDB', id: '1aot' }],
    }).pdb.join(',') === '1AOT' &&
    readTtdAccession(
      {
        results: [
          { target_id: 'T12499', gene_name: 'LCK' },
          { target_id: 'T17980', gene_name: 'FYN' },
        ],
      },
      'FYN',
    ) === 'T17980' &&
    readTtdAccession({ results: [{ target_id: 'T46360', gene_name: 'SIGMAR1' }] }, 'TRAC') === null &&
    proteinById('PRT-010')?.example.ensembl === 'ENSG00000010810' &&
    proteinById('PRT-010')?.example.openTargets === 'ENSG00000010810' &&
    proteinById('PRT-010')?.example.ttd === 'T17980' &&
    proteinById('PRT-001')?.example.ttd == null &&
    proteinById('PRT-001')?.example.pdb?.includes('1AO7') === true &&
    proteinById('PRT-008')?.example.ensembl == null &&
    proteinById('PRT-008')?.example.ttd === 'T37048' &&
    parsedInsulin[0].entryName === 'INS_HUMAN' &&
    parsedInsulin[0].gene === 'INS' &&
    parsedInsulin[0].organism === 'Homo sapiens' &&
    parsedInsulin[0].reviewed === true &&
    parsedInsulin[0].functionText.includes('blood glucose') &&
    parsedInsulin[0].sequence === insulin &&
    parsedInsulin[1].reviewed === false &&
    insulinHit.origin === 'uniprot' &&
    stored.name === 'Insulin' &&
    stored.sequence?.accession === 'P01308' &&
    stored.sequence.sequence === insulin &&
    byName.some((hit) => hit.basisId === 'PRT-003' && hit.sequence?.accession === 'P58546') &&
    searchInternalProteins('sequence', 'VSDVPRDLEVVAATPT', []).some((hit) => hit.basisId === 'PRT-005') &&
    bySequence.length === 1 &&
    bySequence[0].sequence?.accession === 'P01308' &&
    searchInternalProteins('sequence', insulin.slice(0, 20), []).length === 0,
);

const brought = applyProteinHit(newProteinDraft([]), insulinHit);
const shortened = editAminoAcids(brought, `${insulin.slice(0, 20)}123`);
const translations = characterizedTranslations(brought.id, insulin);
const preferredStrings = translations[0]?.registrations ?? [];
const panelPair = cloningPanel([
  { ...brought, onPanel: true, role: 'stoichiometry', parts: 1 },
  { ...brought, id: 'PRT-R002', onPanel: true, role: 'antigen', parts: 1 },
]);
check(
  'a brought-in protein can be inspected, reverse translated, edited, and placed on a cloning panel',
  brought.annotations.length === 1 &&
    brought.annotations[0].type === 'Chain' &&
    brought.annotations[0].end === 110 &&
    brought.role === null &&
    brought.parts === 1 &&
    brought.onPanel === false &&
    shortened.sequence?.sequence === insulin.slice(0, 20) &&
    shortened.annotations[0].end === 20 &&
    translations.length === 3 &&
    translations[0].preferred === true &&
    translations[0].name === 'CHO high-frequency' &&
    preferredStrings.length >= 1 &&
    preferredStrings.every((registration) => translateDna(registration.dna) === insulin) &&
    preferredStrings[0].dna.startsWith('ATG') &&
    panelPair.members.length === 2 &&
    panelPair.ratio === '1:1',
);

const featured = parseUniProtSearch({
  results: [
    {
      ...insulinEntry,
      features: [
        { type: 'Signal', location: { start: { value: 1 }, end: { value: 24 } }, description: '' },
        { type: 'Peptide', location: { start: { value: 25 }, end: { value: 54 } }, description: 'Insulin B chain' },
        { type: 'Disulfide bond', location: { start: { value: 31 }, end: { value: 96 } }, description: '' },
      ],
    },
  ],
})[0];
const annotated = annotationsFromSequence(featured);
const lanes = annotationLanes(annotated);
const hidden = annotationLanes(annotated.map((item, index) => (index === 1 ? { ...item, visible: false } : item)));
const rows = sequenceRows(110, 40);
const cut = editAminoAcids(
  applyProteinHit(newProteinDraft([]), { ...insulinHit, sequence: featured }),
  insulin.slice(0, 20),
);
check(
  'every brought-in annotation can be drawn, hidden, or wrapped onto its own rows',
  featured.features.length === 3 &&
    featured.features[0].name === 'Signal' &&
    featured.features[1].name === 'Insulin B chain' &&
    annotated.length === 4 &&
    annotated[0].type === 'Chain' &&
    annotated.every((item) => item.visible) &&
    lanes.length === 4 &&
    new Set(lanes.map((item) => item.lane)).size >= 2 &&
    hidden.length === 3 &&
    rows.length === 3 &&
    rows[0].start === 1 &&
    rows[0].end === 40 &&
    rows[2].start === 81 &&
    rows[2].end === 110 &&
    cut.sequence?.features.every((feature) => feature.start <= 20) === true &&
    cut.annotations.every((annotation) => annotation.end <= 20) &&
    annotationSpan(1, 24, 110).left === 0 &&
    annotationSpan(1, 24, 110).width === 24 / 110 &&
    annotationSpan(90, 110, 110).width === 21 / 110,
);

const variantRecord = parseUniProtSearch({
  results: [
    {
      ...insulinEntry,
      features: [
        {
          type: 'Natural variant',
          description: 'in MODY10',
          alternativeSequence: { originalSequence: 'R', alternativeSequences: ['C'] },
          location: { start: { value: 6 }, end: { value: 6 } },
        },
        {
          type: 'Binding site',
          description: '',
          ligand: { name: 'ATP' },
          location: { position: { value: 12 } },
        },
      ],
    },
  ],
})[0];
check(
  'a variant keeps its substitution and a site keeps its position',
  variantRecord.features[0].name === 'R→C' &&
    variantRecord.features[0].note === 'in MODY10' &&
    variantRecord.features[0].start === 6 &&
    variantRecord.features[1].name === 'ATP' &&
    variantRecord.features[1].start === 12 &&
    variantRecord.features[1].end === 12,
);

const typeSample = [
  { id: 'chain', type: 'Chain', name: 'Insulin', start: 1, end: 110, note: '', visible: true },
  { id: 'h1', type: 'Helix', name: 'Helix', start: 10, end: 12, note: '', visible: true },
  { id: 'h2', type: 'Helix', name: 'Helix', start: 40, end: 44, note: '', visible: true },
  { id: 'v', type: 'Natural variant', name: 'R→C', start: 6, end: 6, note: '', visible: false },
];
const hiddenHelix = setAnnotationTypeShown([], 'Helix', false);
check(
  'an annotation type can be hidden without removing it, and the next instance wraps',
  annotationTypeCounts(typeSample)
    .map((item) => `${item.type}:${item.count}`)
    .join(',') === 'Chain:1,Helix:2,Natural variant:1' &&
    visibleAnnotations(typeSample, hiddenHelix)
      .map((item) => item.id)
      .join(',') === 'chain' &&
    setAnnotationTypeShown(hiddenHelix, 'Helix', true).join(',') === '' &&
    nextAnnotationStart(typeSample, 'Helix', 40, 1) === 10 &&
    nextAnnotationStart(typeSample, 'Helix', 10, -1) === 40 &&
    nextAnnotationStart(typeSample, 'Natural variant', 1, 1) === null,
);

const fizFeatures = parseUniProtSearch({
  results: [
    {
      ...insulinEntry,
      primaryAccession: 'Q9WTJ4',
      sequence: { value: `${'M'.repeat(500)}`, length: 500 },
      features: [
        { type: 'Compositional bias', description: 'Pro residues', location: { start: { value: 9 }, end: { value: 19 } } },
        { type: 'Sequence conflict', description: 'in Ref. 2', alternativeSequence: { originalSequence: 'G', alternativeSequences: ['D'] }, location: { start: { value: '404' }, end: { value: '404' } } },
        { type: 'Modified residue', description: 'N-acetylmethionine', location: { start: { value: 1 }, end: { value: 1 } } },
        { type: 'Region', description: 'Disordered', location: { start: { value: 1 }, end: { value: 24 } } },
        { type: 'Zinc finger', description: 'C2H2-type 1', location: { start: { value: 51 }, end: { value: 29 } } },
      ],
    },
  ],
})[0];
const fizAnnotations = annotationsFromSequence(fizFeatures);
const hiddenBias = setAnnotationTypeShown([], 'Compositional bias', false);
check(
  'Q9WTJ4 feature codes stay on the sequence and can be hidden by type',
  ['COMPBIAS', 'CONFLICT', 'MOD_RES', 'REGION', 'ZN_FING'].every((code) =>
    fizAnnotations.some((annotation) => annotationTypeLabel(annotation.type).startsWith(code)),
  ) &&
    fizAnnotations.find((annotation) => annotation.type === 'Sequence conflict')?.name === 'G→D' &&
    fizAnnotations.find((annotation) => annotation.type === 'Zinc finger')?.start === 29 &&
    visibleAnnotations(fizAnnotations, hiddenBias).every((annotation) => annotation.type !== 'Compositional bias') &&
    fizAnnotations.some((annotation) => annotation.type === 'Compositional bias') &&
    annotationColor('Chain') === '#00FF00' &&
    annotationColor('Domain') === '#FF6464' &&
    annotationColor('Helix') === '#FF46FF' &&
    annotationColor('Signal') === '#FF73FF' &&
    annotationColor('CDS') === '#FFFF00' &&
    annotationColor('Zinc finger') === '#2E96FF' &&
    annotationColor('Compositional bias') === '#FFFFB9' &&
    annotationColor('Sequence conflict') === '#FF6400' &&
    annotationInk('#00FF00') === '#000000' &&
    annotationInk('#FF6400') === '#FFFFFF',
);

const panelSequence = {
  origin: 'uniprot' as const,
  accession: 'P01308',
  entryName: 'INS_HUMAN',
  proteinName: 'Insulin',
  gene: 'INS',
  organism: 'Homo sapiens',
  reviewed: true,
  length: 20,
  sequence: insulin.slice(0, 20),
  functionText: 'Lowers glucose.',
  features: [],
};
const panelAlpha = {
  ...newProteinDraft([]),
  name: 'Insulin',
  sequence: panelSequence,
  onPanel: true,
  role: 'antigen' as const,
  parts: 1,
  annotations: [
    ...annotationsFromSequence(panelSequence),
    { id: 'ann-1', type: 'Domain', name: 'Hidden domain', start: 1, end: 5, note: '', visible: false },
  ],
};
const panelBeta = { ...panelAlpha, id: 'PRT-R002', name: 'Partner', role: 'scaffold' as const, parts: 2 };
const togetherJobs = proteinGaalJobs([panelAlpha, panelBeta], 'together');
const separateJobs = proteinGaalJobs([panelAlpha, panelBeta], 'separate');
const gaalCsv = proteinGaalCsv([panelAlpha, panelBeta], 'together');
const proteinRecipe = proteinRecipeLines({
  generatedOn: '2026-11-01',
  schemeNote: 'Parts are the share of each protein in one transfection mix.',
  ratio: '1:2',
  members: [{ id: 'PRT-R001', name: 'Insulin', accession: 'P01308', role: 'Antigen', parts: 1, translation: 'CHO high-frequency' }],
  expressionLines: ['Mammalian'],
});
check(
  'a protein panel emits one GaaL job per scheme, with no invented backbone, and a recipe for the same panel',
  togetherJobs.length === 1 &&
    togetherJobs[0].library === 'GaaL' &&
    togetherJobs[0].job === 'golden_gate_assembly' &&
    togetherJobs[0].backbone === '' &&
    togetherJobs[0].inserts.length === 2 &&
    togetherJobs[0].inserts[0].part.startsWith('ATG') &&
    togetherJobs[0].annotate.includes('Insulin') &&
    !togetherJobs[0].annotate.includes('Hidden domain') &&
    separateJobs.length === 2 &&
    separateJobs.every((job) => job.backbone === '' && job.inserts.length === 1) &&
    gaalCsv.includes('PRT-R001') &&
    gaalCsv.includes('PRT-R002') &&
    proteinRecipe[0] === 'Protein Recipe Report' &&
    proteinRecipe.some((line) => line.includes('No destination backbone is registered')) &&
    proteinRecipe.some((line) => line.includes('Mammalian')),
);

const chosenScreens = toggleScreen(toggleScreen([], 'lacz', true), 'colony-pcr', true);
check(
  'construct screens keep color, fluorescence, and DNA methods, and drop an unknown id',
  screenById('lacz')?.group === 'color' &&
    screenById('lacz')?.selects === false &&
    screenById('gfp-fusion')?.group === 'fluorescence' &&
    screenById('bla')?.selects === true &&
    screenById('colony-pcr')?.selects === false &&
    keptScreens(['lacz', 'nope', 'bla']).join(',') === 'lacz,bla' &&
    chosenScreens.join(',') === 'lacz,colony-pcr' &&
    screenSummary(chosenScreens).includes('Blue/white') &&
    screenSummary(chosenScreens).includes('Colony PCR'),
);

const claimRequest = { id: 'REQ-005', name: 'IgG mAb', panelId: 'PN-005', drafts: [{ id: 'a' }, { id: 'b' }] };
const when = new Date('2026-12-08T15:00:00Z');
const proteinClaim = registrationWorkRequest({
  id: 'EXP-001',
  inserts: ['TCR design', 'DARPin design'],
  vectorIds: ['PRT-R001', 'PRT-R002'],
});
let proteinWork = pickUp([], proteinClaim, 'c-olsen', when);
check(
  'a protein expression registration picks up like a registered panel',
  proteinWork.length === 1 &&
    proteinWork[0].requestId === 'EXP-001' &&
    proteinWork[0].panelId === 'EXP-001' &&
    proteinWork[0].name === 'TCR design + DARPin design' &&
    proteinWork[0].wells === 2 &&
    proteinWork[0].assigneeId === 'c-olsen',
);
const catalogProteinClaim = proteinWorkRequest({ id: 'PRT-001', name: 'TCR' });
let catalogProteinWork = pickUp([], catalogProteinClaim, 'c-olsen', when);
check(
  'a registered catalog protein picks up like a registered panel',
  catalogProteinWork.length === 1 &&
    catalogProteinWork[0].requestId === 'PRT-001' &&
    catalogProteinWork[0].panelId === 'PRT-001' &&
    catalogProteinWork[0].name === 'TCR' &&
    catalogProteinWork[0].wells === 1 &&
    catalogProteinWork[0].assigneeId === 'c-olsen',
);
catalogProteinWork = pauseWork(catalogProteinWork, 'PRT-001', 'c-olsen', when);
catalogProteinWork = pickUp(catalogProteinWork, catalogProteinClaim, 'a-chen', when);
check(
  'paused catalog protein work can be picked up by someone else',
  catalogProteinWork[0].status === 'assigned' && catalogProteinWork[0].assigneeId === 'a-chen',
);
let claimed = pickUp([], claimRequest, 'c-olsen', when);
check(
  'picking up a panel assigns it to the person working now',
  claimed.length === 1 &&
    claimed[0].status === 'assigned' &&
    claimed[0].assigneeId === 'c-olsen' &&
    claimed[0].wells === 2 &&
    claimed[0].stageId === 1 &&
    claimed[0].panelId === 'PN-005',
);
claimed = pickUp(claimed, claimRequest, 'a-chen', when);
check('work already assigned stays with the person who picked it up', claimed[0].assigneeId === 'c-olsen');
claimed = pauseWork(claimed, 'REQ-005', 'a-chen', when);
check('someone else cannot pause that work', claimed[0].status === 'assigned');
claimed = pauseWork(claimed, 'REQ-005', 'c-olsen', when);
check('the assignee can pause the panel', claimed[0].status === 'paused');
claimed = pickUp(claimed, claimRequest, 'a-chen', when);
claimed = setWorkStage(claimed, 'REQ-005', 'a-chen', 11, when);
check(
  'paused work can be picked up and moved to a later stage',
  claimed[0].status === 'assigned' && claimed[0].assigneeId === 'a-chen' && claimed[0].stageId === 11,
);
const openLots = lotsFromWork(claimed);
check(
  'the process matrix counts molecules from picked-up panels',
  openLots[0].operator === 'A. Chen' && openLots[0].n === 2 && openLots[0].stageId === 11 && remainingTargets(openLots) === 2,
);
claimed = completeWork(claimed, 'REQ-005', 'm-patel', when);
check('only the assignee can mark the work done', claimed[0].status === 'assigned');
claimed = completeWork(claimed, 'REQ-005', 'a-chen', when);
const storedLots = lotsFromWork(claimed);
check(
  'completed work leaves the remaining count and sits in storage',
  claimed[0].status === 'done' && claimed[0].stageId === 15 && storedLots[0].stageId === 15 && remainingTargets(storedLots) === 0,
);
check('harvest and purify is still the process bottleneck', bottleneck(STAGES).stage.id === 13);

const croNames = CRO_VENDORS.map((vendor) => vendor.name);
check(
  'the CRO list names each manufacturer that can receive material',
  croNames.join('|') ===
    [
      'Twist',
      'GenScript',
      'Azenta/GENEWIZ',
      'Thermo GeneArt',
      'Sino Biological',
      'ACROBiosystems',
      'evitria',
      'Biointron',
      'WuXi Biologics PS',
      'Abzena',
      'Curia',
      'Lonza',
      'Samsung Biologics',
      'AGC',
      'Fujifilm Diosynth',
    ].join('|'),
);
const heavy = seed.chains.find((chain) => chain.fam === 'Heavy');
const light = seed.chains.find((chain) => chain.fam === 'Light');
const sent = openSpec(
  [],
  'genscript',
  antibodyBasis({
    panelId: 'PN-005',
    format: seed.formats.find((format) => format.id === 'F-001'),
    chains: [heavy, light].filter((chain): chain is NonNullable<typeof chain> => Boolean(chain)),
    vectorId: 'pDM-HC-IgG1-WT',
    hostName: 'Mammalian',
    hostScale: 'Transient, milligram',
  }),
);
const reopened = openSpec(sent.specs, 'genscript', {
  constructId: 'PN-005',
  chains: [],
  format: '',
  isotype: '',
  fcMutations: '',
  tag: '',
  tagPosition: '',
  signalPeptide: '',
  vectorId: '',
  host: '',
  scale: '',
});
const withAcceptance = {
  ...sent.spec,
  analytics: sent.spec.analytics.map((item) =>
    item.id === 'sds-page' ? { ...item, requested: true, acceptance: 'Single band at the expected mass' } : item,
  ),
};
const returned = applyCoa(withAcceptance, {
  orderId: 'GS-4401',
  results: [{ analyticId: 'sds-page', result: 'Pass, single band' }],
});
check(
  'an outbound spec keeps both ids, and a parsed CoA writes the result without dropping the acceptance criterion',
  sent.spec.constructId === 'PN-005' &&
    sent.spec.orderId === '' &&
    sent.spec.vectorSource === 'onboarded' &&
    sent.spec.chains.some((chain) => chain.role === 'HC') &&
    sent.spec.chains.some((chain) => chain.role === 'LC') &&
    chainRole('VHH') === 'single chain' &&
    reopened.specs.length === 1 &&
    returned.orderId === 'GS-4401' &&
    returned.analytics.find((item) => item.id === 'sds-page')?.acceptance === 'Single band at the expected mass' &&
    returned.analytics.find((item) => item.id === 'sds-page')?.result === 'Pass, single band' &&
    returned.analytics.find((item) => item.id === 'a280')?.result === '',
);

console.log('\nAll selection checks passed.');
