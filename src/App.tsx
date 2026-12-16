import { useEffect, useMemo, useState } from 'react';
import inventoryJson from './data/inventory.json';
import mutationsJson from './data/mutations.json';
import panelsJson from './data/panels.json';
import seedJson from './data/seed.json';
import vregionsJson from './data/vregions.json';
import { BuildPanel } from './components/BuildPanel';
import { ChainRatios } from './components/ChainRatios';
import { ConstructCombinations } from './components/ConstructCombinations';
import { ConstructCount } from './components/ConstructCount';
import { ConstructLibrary } from './components/ConstructLibrary';
import { ConstructScreens } from './components/ConstructScreens';
import { ExpressionBench, ExpressionRail } from './components/ExpressionBench';
import { FacetRail, type FacetDef } from './components/FacetRail';
import { InventoryCell } from './components/InventoryCell';
import { LevelTabs, ProteinTabs } from './components/LevelTabs';
import { RowTable, type Col, type Row } from './components/RowTable';
import { FoldBtn, ResizeGrip, useSidePanels } from './components/SidePanels';
import { ProcessDock } from './components/ProcessDock';
import { PanelPick, RequestBench, RequestRail } from './components/RequestBench';
import { KindSwitch } from './components/ProductKind';
import { ProteinStage } from './components/ProteinStage';
import { RightColumn } from './components/RightColumn';
import { antibodyBasis } from './model/outbound';
import { antibodyQc } from './model/qc';
import { cloningPanel, newProteinDraft, proteinById, proteinRegister } from './model/proteins';
import {
  completeWork,
  pauseWork,
  pickUp,
  proteinWorkRequest,
  registrationWorkRequest,
  setWorkStage,
} from './model/work';
import { screenSummary, toggleScreen } from './model/screens';
import { PreferredSequences } from './components/PreferredSequences';
import { VariableRegions } from './components/VariableRegions';
import { VLibraryRail } from './components/VLibraryRail';
import {
  combinationText,
  groupConstructs,
  planCombinations,
  ungroupConstructs,
} from './model/combinations';
import { downloadPdf, textPdf } from './model/pdf';
import { recipeLines, type RecipePanel } from './model/recipe';
import { chooseConstruct } from './model/constructs';
import { EMPTY_DESIGN, matchFormat } from './model/design';
import {
  CODON_METHODS,
  TARGET_CLASSES,
  codonTableName,
  hostById,
  planFullyRegistered,
  planReady,
  scenarioById,
  scenarioLabel,
  registerExpression,
  withHost,
} from './model/expression';
import { constructSchemes, constructsProduced, polypeptides } from './model/inference';
import { showDesignSteps } from './model/levels';
import { chainRegions } from './model/sequences';
import { stockStatus } from './model/inventory';
import {
  archetypeIdsOf,
  assembleBook,
  chainByArchetype,
  formatIdsOf,
  newRequest,
  panelById,
  panelConstructIds,
  panelMutationIds,
  registerRequest,
} from './model/luma';
import { rowHasFacet } from './model/facets';
import {
  addToLibrary,
  applyClones,
  applyPanels,
  assignedInserts,
  clonesOf,
  fillAssignFromCatalog,
  insertsByVector,
  mergeStandaloneBuilds,
  parseLibrary,
  variantList,
} from './model/library';
import { applyMutations } from './model/mutations';
import { planChainRatios, ratioSummary } from './model/ratio';
import { emptySel, facetsActive, matchingIds, resolve } from './model/selection';
import { buildSlots } from './model/slots';
import type {
  Chain,
  DraftMolecule,
  Grain,
  InventoryBook,
  Mark,
  Mutation,
  PadDesign,
  Seed,
  Sel,
  Vector,
  VPanel,
  VRegion,
} from './model/types';
import { loadState, saveState } from './state/persist';

const seed = seedJson as unknown as Seed;
const inventory = inventoryJson as InventoryBook;
const mutations = mutationsJson as Mutation[];
const catalog = vregionsJson as VRegion[];
const panelBook = panelsJson as VPanel[];

const FMT_FACETS: FacetDef[] = [
  { k: 'cls', h: 'Modality' },
  { k: 'spec', h: 'Specificity' },
  { k: 'kih', h: 'Knob-in-hole' },
  { k: 'chg', h: 'Fc charge variant' },
  { k: 'mutreq', h: 'Mutation required' },
  { k: 'fc', h: 'Fc present' },
  { k: 'conj', h: 'Carries a payload' },
  { k: 'plasmids', h: 'Plasmids to co-transfect' },
];
const CHN_FACETS: FacetDef[] = [
  { k: 'fam', h: 'Chain family' },
  { k: 'fvmode', h: 'Fv contribution' },
  { k: 'crossover', h: 'Crossover' },
  { k: 'stock', h: 'Inventory' },
];
const MUT_FACETS: FacetDef[] = [
  { k: 'cls', h: 'Purpose' },
  { k: 'domain', h: 'Chain / domain' },
  { k: 'numbering', h: 'Numbering', split: true },
  { k: 'prota', h: 'Protein A' },
];
const CON_FACETS: FacetDef[] = [
  { k: 'fam', h: 'Chain family' },
  { k: 'cat', h: 'Engineering' },
  { k: 'iso', h: 'Isotype or class' },
  { k: 'prota', h: 'Protein A capture' },
  { k: 'sel', h: 'Selection marker' },
  { k: 'needsInsert', h: 'Takes an insert' },
  { k: 'stock', h: 'Inventory' },
];

const CHN_COLS: Col[] = [
  {
    h: 'ID',
    cls: 'idc',
    cell: (r) => (
      <>
        <span className="mono">{String(r.luma || r.id)}</span>
        {r.luma ? <span className="sm">{String(r.id)}</span> : null}
      </>
    ),
    sort: (r) => String(r.luma || r.id),
  },
  {
    h: 'Chain',
    cell: (r) => (
      <>
        <span className="nm">{String(r.name)}</span>
        <span className="sm">{String(r.note)}</span>
      </>
    ),
    sort: (r) => String(r.name),
  },
  {
    h: 'Fv contribution',
    cell: (r) => (
      <>
        {String(r.fvmode)}
        <span className="sm">{String(r.slots)}</span>
      </>
    ),
    sort: (r) => String(r.fvmode),
  },
  { h: 'Pairs with', cell: (r) => String(r.partner), sort: (r) => String(r.partner) },
  {
    h: 'Crossover',
    cell: (r) =>
      r.crossover === 'None' ? (
        <span className="pill">None</span>
      ) : (
        <span className="pill on">{String(r.crossover)}</span>
      ),
    sort: (r) => String(r.crossover),
  },
  {
    h: 'Vectors',
    cell: (r) => <span className="mono">{(r.vectors as string[]).length}</span>,
    sort: (r) => (r.vectors as string[]).length,
  },
  {
    h: 'Inventory',
    cell: (r) => (
      <InventoryCell
        record={r.constructId ? inventory.constructs[String(r.constructId)] : undefined}
        note={r.constructNote ? String(r.constructNote) : undefined}
      />
    ),
    sort: (r) => String(r.constructNote ?? r.stock ?? ''),
  },
];
const MUT_COLS: Col[] = [
  { h: 'Set', cls: 'idc', cell: (r) => String(r.name), sort: (r) => String(r.name) },
  {
    h: 'Purpose',
    cell: (r) => (
      <>
        <span className="nm">{String(r.purpose)}</span>
        <span className="sm">{String(r.domain)}</span>
      </>
    ),
    sort: (r) => String(r.purpose),
  },
  {
    h: 'Positions',
    cell: (r) => (
      <>
        {String(r.positions)}
        <span className="sm">{String(r.numbering)}</span>
      </>
    ),
    sort: (r) => String(r.positions),
  },
  { h: 'Partner', cell: (r) => String(r.partner), sort: (r) => String(r.partner) },
  {
    h: 'Carried by',
    cell: (r) => (
      <>
        <span className="mono" style={{ fontSize: 12 }}>
          {String(r.carried)}
        </span>
        <span className="sm">{String(r.assay)}</span>
      </>
    ),
    sort: (r) => String(r.carried),
  },
  {
    h: 'Notes',
    cell: (r) => <span className="sm" style={{ marginTop: 0 }}>{String(r.notes)}</span>,
    sort: (r) => String(r.notes),
  },
];
const CON_COLS: Col[] = [
  { h: 'Vector', cls: 'idc', cell: (r) => String(r.id), sort: (r) => String(r.id) },
  {
    h: 'Combination',
    cell: (r) => (r.combo ? <span className="nm">{String(r.combo)}</span> : <span className="sm">—</span>),
    sort: (r) => String(r.combo ?? ''),
  },
  {
    h: 'You supply',
    cell: (r) => (
      <>
        <span className="nm">{String(r.insert)}</span>
        <span className="sm">{String(r.module)}</span>
      </>
    ),
    sort: (r) => String(r.insert),
  },
  {
    h: 'Chain ratio',
    cell: (r) =>
      r.chainRatio ? <span className="nm">{String(r.chainRatio)}</span> : <span className="sm">—</span>,
    sort: (r) => String(r.chainRatio ?? ''),
  },
  {
    h: 'Variable regions',
    cell: (r) => {
      const names = String(r.vnames ?? '')
        .split(' · ')
        .map((n) => n.trim())
        .filter(Boolean);
      return names.length ? (
        <div className="vhit-dom" style={{ marginTop: 0 }}>
          {names.map((n) => (
            <span className="pill on" key={n}>
              {n}
            </span>
          ))}
        </div>
      ) : (
        <span className="sm" style={{ marginTop: 0 }}>
          None assigned
        </span>
      );
    },
    sort: (r) => String(r.vnames ?? ''),
  },
  {
    h: 'Engineering in the vector',
    cell: (r) => (
      <>
        {String(r.eng)}
        <span className="sm">{String(r.note)}</span>
      </>
    ),
    sort: (r) => String(r.eng),
  },
  {
    h: 'Category',
    cell: (r) =>
      r.cat === 'None' ? <span className="pill">None</span> : <span className="pill on">{String(r.cat)}</span>,
    sort: (r) => String(r.cat),
  },
  { h: 'Marker', cell: (r) => String(r.sel), sort: (r) => String(r.sel) },
  { h: 'Protein A', cell: (r) => String(r.prota), sort: (r) => String(r.prota) },
  {
    h: 'Inventory',
    cell: (r) => (
      <InventoryCell
        record={inventory.constructs[String(r.id)]}
        note={r.reuseNote ? String(r.reuseNote) : undefined}
      />
    ),
    sort: (r) => String(r.reuseNote ?? r.stock ?? ''),
  },
];

function cloneSel(sel: Sel): Sel {
  return {
    fmt: { ...sel.fmt },
    chn: { ...sel.chn },
    con: { ...sel.con },
    mut: { ...sel.mut },
  };
}

function withStock<T extends { id: string }>(rows: T[], book: InventoryBook['chains']): Row[] {
  return rows.map((r) => ({ ...r, stock: stockStatus(book[r.id]) })) as unknown as Row[];
}

function cycleTheme() {
  const cur = document.documentElement.getAttribute('data-theme');
  document.documentElement.setAttribute(
    'data-theme',
    cur === 'dark'
      ? 'light'
      : cur === 'light'
        ? 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches
          ? 'light'
          : 'dark',
  );
}

function pruneFacetSel(facetSel: Record<string, Set<string>>, rows: Row[]): Record<string, Set<string>> {
  const next: Record<string, Set<string>> = {};
  for (const [k, set] of Object.entries(facetSel)) {
    if (!set?.size) continue;
    const keep = new Set([...set].filter((v) => rows.some((r) => rowHasFacet(r, k, new Set([v])))));
    if (keep.size) next[k] = keep;
  }
  return next;
}

export default function App() {
  const sides = useSidePanels();
  const [state, setState] = useState(loadState);
  const [query, setQuery] = useState<Record<Grain, string>>({
    fmt: '',
    chn: '',
    var: '',
    mut: '',
    con: '',
    exp: '',
  });
  const [facetSel, setFacetSel] = useState<Record<Grain, Record<string, Set<string>>>>({
    fmt: {},
    chn: {},
    var: {},
    mut: {},
    con: {},
    exp: {},
  });
  const [pad, setPad] = useState<PadDesign>(EMPTY_DESIGN);
  const [panelQuery, setPanelQuery] = useState('');

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const key =
      state.kind === 'protein' ? (state.proteinStep === 'protein' ? 'fmt' : state.proteinStep) : state.grain;
    const hue = { fmt: '--fmt', chn: '--chn', var: '--vr', mut: '--mut', con: '--con', exp: '--exp' }[key];
    const bg = { fmt: '--fmt-bg', chn: '--chn-bg', var: '--vr-bg', mut: '--mut-bg', con: '--con-bg', exp: '--exp-bg' }[key];
    document.documentElement.style.setProperty('--grain', `var(${hue})`);
    document.documentElement.style.setProperty('--grain-bg', `var(${bg})`);
  }, [state.grain, state.kind, state.proteinStep]);

  const book = useMemo(
    () =>
      assembleBook(seed, inventory, mutations, panelBook, {
        requests: state.requests,
        panels: state.userPanels,
        molecules: state.userMolecules,
      }),
    [state.requests, state.userPanels, state.userMolecules],
  );
  const activePanel = panelById(book, state.activePanelId);
  const userDesigned = state.userPanels.some((panel) => panel.id === state.activePanelId);
  const panelFormats = formatIdsOf(book, state.activePanelId);
  const inferred = useMemo(() => {
    const ids = new Set<string>();
    const names: string[] = [];
    let shown: Chain[] = [];
    let perMolecule = 0;
    if (!activePanel) return { ids, names, perMolecule, chains: shown };
    const formatIds = [
      ...new Set(
        book.molecules
          .filter((molecule) => molecule.panelId === activePanel.id)
          .map((molecule) => molecule.formatId),
      ),
    ];
    for (const formatId of formatIds) {
      const format = seed.formats.find((item) => item.id === formatId);
      if (!format) continue;
      const mine = seed.chains.filter((chain) => format.chains.includes(chain.id));
      const chains = polypeptides(format, mine);
      if (chains.length >= perMolecule) {
        perMolecule = chains.length;
        shown = chains;
        names.splice(0, names.length, ...chains.map((chain) => chain.name));
      }
      chains.forEach((chain) => ids.add(chain.id));
    }
    return { ids, names, perMolecule, chains: shown };
  }, [activePanel, book.molecules]);
  const resolvedSel = useMemo(() => {
    if (!inferred.ids.size) return state.sel;
    const chn = { ...state.sel.chn };
    for (const id of inferred.ids) chn[id] = 'in';
    return { ...state.sel, chn };
  }, [state.sel, inferred.ids]);

  const fmtFocus = useMemo(() => {
    if (panelFormats) return panelFormats;
    if (!facetsActive(facetSel.fmt, query.fmt ?? '')) return undefined;
    return matchingIds(seed.formats, facetSel.fmt, query.fmt ?? '', (f) =>
      [f.id, f.name, f.target, f.mutset, f.notes, f.mispair, f.tier].join(' '),
    );
  }, [facetSel.fmt, query.fmt, panelFormats]);

  const panelChains = inferred.ids.size ? inferred.ids : archetypeIdsOf(book, state.activePanelId);
  const panelConstructs = useMemo(() => {
    const all = panelConstructIds(book, state.activePanelId);
    if (!all || !inferred.ids.size) return all;
    const allowed = new Set<string>();
    for (const id of inferred.ids) {
      seed.chains.find((chain) => chain.id === id)?.vectors.forEach((vectorId) => allowed.add(vectorId));
    }
    return new Set([...all].filter((id) => allowed.has(id)));
  }, [book, state.activePanelId, inferred.ids]);
  const panelMutations = panelMutationIds(book, state.activePanelId);
  const model = useMemo(() => {
    const next = applyMutations(
      resolve(seed, resolvedSel, fmtFocus != null ? { formats: fmtFocus } : undefined),
      seed,
      resolvedSel,
      mutations,
    );
    const keep = (set: Set<string>, allowed: Set<string> | undefined) => {
      if (!allowed) return;
      for (const id of [...set]) if (!allowed.has(id)) set.delete(id);
    };
    keep(next.reachC, panelChains);
    keep(next.buildC, panelChains);
    keep(next.claimC, panelChains);
    keep(next.reachV, panelConstructs);
    keep(next.buildV, panelConstructs);
    keep(next.claimV, panelConstructs);
    if (!userDesigned) {
      keep(next.reachM, panelMutations);
      keep(next.buildM, panelMutations);
      keep(next.claimM, panelMutations);
    }
    return next;
  }, [resolvedSel, fmtFocus, panelChains, panelConstructs, panelMutations, userDesigned]);
  const slots = useMemo(() => buildSlots(seed, model.buildV), [model.buildV]);
  const vByVec = useMemo(
    () => insertsByVector(slots, state.variants, state.assign),
    [slots, state.variants, state.assign],
  );
  const slotSig = [...model.buildV].sort().join(',');
  useEffect(() => {
    setState((s) => {
      const assign = fillAssignFromCatalog(catalog, s.variants, slots, s.assign);
      return assign === s.assign ? s : { ...s, assign };
    });
  }, [slotSig, slots]);

  const setMark = (grain: 'fmt' | 'chn' | 'con' | 'mut', id: string, v: Mark) => {
    setState((s) => {
      const next = cloneSel(s.sel);
      if (next[grain][id] === v) delete next[grain][id];
      else next[grain][id] = v;
      return { ...s, sel: next };
    });
  };

  const grain = state.grain;
  const isVar = grain === 'var';
  const isReq = grain === 'fmt';
  const isExp = grain === 'exp';
  const openRequest = book.requests.find((r) => r.id === state.activeRequestId) ?? null;
  const facets =
    grain === 'fmt' ? FMT_FACETS : grain === 'chn' ? CHN_FACETS : grain === 'mut' ? MUT_FACETS : CON_FACETS;
  const chainRows: Row[] = withStock(seed.chains as Chain[], inventory.chains).map((r) => {
    const link = chainByArchetype(book, r.id);
    const role = link?.role === 'reagent' ? 'Reagent' : 'Campaign';
    return {
      ...r,
      luma: link?.id ?? '',
      constructId: link?.constructId ?? '',
      constructNote: link
        ? `${link.constructId ?? 'No construct'} · ${role} · ${link.moleculeIds.length} molecules`
        : '',
    };
  });
  const ratioPlan = planChainRatios(
    seed,
    model.buildC,
    model.buildV,
    state.chainRatios,
    panelFormats,
  );
  const buildVectors = seed.vectors.map((vector) => vector.id).filter((id) => model.buildV.has(id));
  const combinations = planCombinations(buildVectors, state.constructGroups, ratioPlan.separate);
  const comboByVector: Record<string, string> = {};
  combinations.forEach((combo) => {
    combo.vectorIds.forEach((id) => {
      comboByVector[id] = combo.label;
    });
  });
  const ratioByVector: Record<string, string> = {};
  ratioPlan.rows.forEach((row) => {
    const bit = `${row.chainId} ${row.parts}`;
    row.vectors.forEach((id) => {
      ratioByVector[id] = ratioByVector[id] ? `${ratioByVector[id]} · ${bit}` : bit;
    });
  });
  const vectorRows: Row[] = withStock(seed.vectors as Vector[], inventory.constructs).map((r) => {
    const link = book.constructs.find((c) => c.id === r.id);
    const role = link?.role === 'reagent' ? 'Reagent' : 'Campaign';
    return {
      ...r,
      vnames: (vByVec[r.id] ?? []).join(' · '),
      reuseNote: link ? `${role} · ${link.moleculeIds.length} molecules · ${link.chainIds.length} chains` : '',
      chainRatio: ratioByVector[r.id] ?? '',
      combo: comboByVector[r.id] ?? '',
    };
  });
  const pendingPanel = !!activePanel && activePanel.moleculeIds.length === 0;
  const draftPanel =
    openRequest?.status === 'draft' && openRequest.panelId
      ? book.panels.find((panel) => panel.id === openRequest.panelId)
      : undefined;
  const onTheFly = showDesignSteps(
    grain,
    activePanel ? activePanel.moleculeIds.length : null,
    draftPanel ? draftPanel.moleculeIds.length : null,
    userDesigned,
  );
  const panelReady = !!activePanel && !pendingPanel && inferred.perMolecule > 0;
  const regionGroups = useMemo(() => {
    if (!activePanel) return [];
    const molecules = book.molecules.filter((molecule) => molecule.panelId === activePanel.id);
    return inferred.chains.map((chain) => ({ chain, regions: chainRegions(chain, molecules) }));
  }, [activePanel, book.molecules, inferred.chains]);
  useEffect(() => {
    if (!onTheFly && (state.grain === 'var' || state.grain === 'mut')) {
      setState((s) => (s.grain === 'var' || s.grain === 'mut' ? { ...s, grain: 'chn' } : s));
    }
  }, [onTheFly, state.grain]);
  const moleculeCount = activePanel
    ? book.molecules.filter((molecule) => molecule.panelId === activePanel.id).length
    : 0;
  const schemes = constructSchemes(inferred.perMolecule);
  const expressWith = schemes.some((scheme) => scheme.count === state.constructCount)
    ? (state.constructCount ?? 0)
    : 0;
  const expressScheme = schemes.find((scheme) => scheme.count === expressWith);
  const produced = expressScheme ? constructsProduced(inferred.chains, expressScheme, moleculeCount) : 0;
  const inferredMutations = panelMutations
    ? mutations.filter((mutation) => panelMutations.has(mutation.id)).length
    : 0;
  const waiting = (!activePanel || pendingPanel) && (grain === 'chn' || grain === 'mut' || grain === 'con');
  const rows: Row[] = waiting
    ? []
    : grain === 'chn'
      ? chainRows.filter((r) => !panelChains || panelChains.has(r.id))
      : grain === 'mut'
        ? (mutations as unknown as Row[]).filter(
            (r) => userDesigned || !panelMutations || panelMutations.has(r.id),
          )
        : vectorRows.filter(
            (r) => !panelConstructs || panelConstructs.has(r.id) || state.sel.con[r.id] === 'in',
          );
  const cols = grain === 'chn' ? CHN_COLS : grain === 'mut' ? MUT_COLS : CON_COLS;
  const title = !activePanel
    ? 'Select a panel'
    : grain === 'chn'
      ? `${activePanel.name} · ${activePanel.id}`
      : grain === 'mut'
        ? 'Mutation sets'
        : 'Constructs';
  const notice = pendingPanel
    ? `${openRequest ? `${openRequest.id} · ` : ''}${activePanel.id} is assigned. Add molecules on the Request tab. The molecule in each well fixes the chains and mutations.`
    : waiting
      ? 'Select a panel registered in Luma. The molecule in each well fixes the chains and mutations.'
      : undefined;
  const chainSentence = panelReady
    ? `${inferred.perMolecule} polypeptide${inferred.perMolecule === 1 ? '' : 's'} per molecule${
        moleculeCount > 1
          ? `. This panel's ${moleculeCount} molecules are ${moleculeCount * inferred.perMolecule} chain instances, each well with its own Fv`
          : ''
      }. ${inferred.names.join('; ')}.`
    : '';

  const openPanel = (id: string) => {
    const archetypes = archetypeIdsOf(book, id);
    const constructs = panelConstructIds(book, id);
    const muts = panelMutationIds(book, id);
    setState((s) => {
      const chn = { ...s.sel.chn };
      const con = { ...s.sel.con };
      const mut = { ...s.sel.mut };
      if (archetypes) for (const key of Object.keys(chn)) if (!archetypes.has(key)) delete chn[key];
      if (constructs) for (const key of Object.keys(con)) if (!constructs.has(key)) delete con[key];
      if (muts) for (const key of Object.keys(mut)) if (!muts.has(key)) delete mut[key];
      return { ...s, activePanelId: id, sel: { ...s.sel, fmt: {}, chn, con, mut } };
    });
  };
  const deleteDraft = (id: string) => {
    const target = state.requests.find((r) => r.id === id);
    if (!target || target.status !== 'draft') return;
    if (state.activeRequestId === id) setPad(EMPTY_DESIGN);
    setState((s) => ({
      ...s,
      requests: s.requests.filter((r) => r.id !== id || r.status !== 'draft'),
      userPanels: s.userPanels.filter((panel) => panel.id !== target.panelId || panel.moleculeIds.length > 0),
      activeRequestId: s.activeRequestId === id ? null : s.activeRequestId,
      activePanelId: s.activePanelId === target.panelId ? null : s.activePanelId,
    }));
  };
  const openRequestById = (id: string) => {
    const req = book.requests.find((r) => r.id === id);
    setPad(req?.drafts[0]?.design ?? EMPTY_DESIGN);
    setState((s) => ({
      ...s,
      kind: 'antibody',
      activeRequestId: id,
      activePanelId: req?.panelId ?? s.activePanelId,
    }));
    if (req?.panelId) openPanel(req.panelId);
  };
  const openWorkItem = (id: string) => {
    if (state.proteinExpressionRegistrations.some((record) => record.id === id)) {
      setState((current) => ({ ...current, kind: 'protein', proteinStep: 'exp' }));
      return;
    }
    if (state.expressionRegistrations.some((record) => record.id === id)) {
      setState((current) => ({ ...current, kind: 'antibody', grain: 'exp' }));
      return;
    }
    if (proteinById(id)) {
      setState((current) => ({
        ...current,
        kind: 'protein',
        proteinStep: 'protein',
        activeProteinId: id,
      }));
      return;
    }
    openRequestById(id);
  };
  const pickUpWork = (id: string) => {
    const request = book.requests.find((item) => item.id === id);
    if (request?.status === 'registered') {
      setState((current) => ({ ...current, work: pickUp(current.work, request, current.workerId) }));
      return;
    }
    const record =
      state.proteinExpressionRegistrations.find((item) => item.id === id) ??
      state.expressionRegistrations.find((item) => item.id === id);
    if (record) {
      setState((current) => ({
        ...current,
        work: pickUp(current.work, registrationWorkRequest(record), current.workerId),
      }));
      return;
    }
    const protein = proteinById(id);
    if (!protein) return;
    setState((current) => ({
      ...current,
      work: pickUp(current.work, proteinWorkRequest(protein), current.workerId),
    }));
  };
  const railRows =
    grain === 'fmt'
      ? rows
      : grain === 'chn'
        ? rows.filter((r) => model.reachC.has(r.id) || model.buildC.has(r.id))
        : grain === 'mut'
          ? rows
          : rows.filter((r) => model.reachV.has(r.id) || model.buildV.has(r.id));
  const text = (r: Row) =>
    grain === 'fmt'
      ? [r.id, r.name, r.target, r.mutset, r.notes, r.mispair, r.tier].join(' ')
      : grain === 'chn'
        ? [r.id, r.luma, r.name, r.note, r.module, r.partner, r.slots, r.constructNote].join(' ')
        : grain === 'mut'
          ? [r.id, r.name, r.purpose, r.positions, r.numbering, r.domain, r.carried, r.notes, r.partner].join(' ')
          : [r.id, r.role, r.insert, r.module, r.eng, r.note, r.sel, r.stock, r.vnames].join(' ');
  const liveFacets = grain === 'fmt' ? facetSel.fmt : pruneFacetSel(facetSel[grain] ?? {}, railRows);
  const expressionRows = slots.flatMap((slot) => {
    const named = assignedInserts([slot], state.variants, state.assign);
    if (named.length) {
      return named.map((item) => ({
        key: item.id,
        insert: item.label,
        label: item.note,
        domain: slot.t,
        vector: slot.vec,
      }));
    }
    return [
      {
        key: slot.key,
        insert: slot.label || slot.t,
        label: slot.note,
        domain: slot.t,
        vector: slot.vec,
      },
    ];
  });
  const expressionVectors = [...model.buildV].sort();
  const expressionRegistered = planFullyRegistered(
    state.expressionRegistrations,
    state.expression,
    expressionVectors,
  );
  const canRegister = planReady(state.expression) && expressionVectors.length > 0 && !expressionRegistered;
  const registerTitle = !planReady(state.expression)
    ? 'Choose a production scenario, an expression system, and a codon optimization method on Level 5.'
    : expressionVectors.length === 0
      ? 'Include a chain on Level 1 so its constructs can be registered.'
      : expressionRegistered
        ? 'These constructs are already registered with this expression choice.'
        : 'Register the current constructs with this expression system and codon method.';
  const expressionItems = [
    ...(state.expression.host
      ? [
          {
            id: 'plan',
            label: hostById(state.expression.host).name,
            note: [
              scenarioLabel(state.expression.modes),
              TARGET_CLASSES.find((target) => target.id === state.expression.targetClass)?.label ?? '',
              state.expression.codon
                ? (CODON_METHODS.find((method) => method.id === state.expression.codon)?.label ?? '')
                : 'Choose a codon method',
              state.expression.codonTable
                ? codonTableName(state.expression.host, state.expression.codonTable)
                : '',
            ]
              .filter(Boolean)
              .join(' · '),
          },
        ]
      : []),
    ...state.expressionRegistrations.map((record) => ({
      id: record.id,
      label: record.id,
      note: `${scenarioById(record.mode).name} · ${hostById(record.host).name} · ${
        CODON_METHODS.find((method) => method.id === record.codon)?.label ?? ''
      } · ${record.vectorIds.length} construct${record.vectorIds.length === 1 ? '' : 's'}`,
    })),
  ];
  const qcReport = antibodyQc(seed, model, expressWith, produced, planReady(state.expression));
  const onRegisterConstructs = () => {
    const inserts = expressionRows.map((row) => row.insert);
    setState((s) => {
      const records = registerExpression(
        s.expressionRegistrations,
        s.expression,
        expressionVectors,
        inserts,
      );
      if (!records.length) return s;
      return { ...s, expressionRegistrations: [...records, ...s.expressionRegistrations] };
    });
  };

  return (
    <>
      <header className="toolbar">
        <KindSwitch
          kind={state.kind}
          onChange={(kind) => setState((s) => ({ ...s, kind }))}
        />
        <div className="tool-brand" title="Design a molecule, register the panel, then build its chains.">
          Construct Workbench
        </div>
        {state.kind === 'antibody' ? (
        <>
        <LevelTabs
          grain={grain}
          model={model}
          seed={seed}
          builds={variantList(state.variants).length}
          requestCount={`${state.requests.filter((r) => r.status === 'draft').length} drafts · ${book.panels.length} panels`}
          expressionCount={
            state.expression.modes.length || state.expression.host
              ? [
                  state.expression.modes.length ? scenarioLabel(state.expression.modes) : null,
                  state.expression.host ? hostById(state.expression.host).name : null,
                  state.expressionRegistrations.length ? String(state.expressionRegistrations.length) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : 'choose'
          }
          chainCount={panelReady ? `${inferred.perMolecule} inferred` : undefined}
          mutationCount={panelReady && !userDesigned ? `${inferredMutations} inferred` : undefined}
          onTheFly={onTheFly}
          onGrain={(g) => setState((s) => ({ ...s, grain: g }))}
        />
        <input
          className={`tool-filter${isVar || isReq || isExp ? ' is-idle' : ''}`}
          type="search"
          placeholder="Filter documents"
          aria-label="Filter documents"
          aria-hidden={isVar || isReq || isExp}
          tabIndex={isVar || isReq || isExp ? -1 : 0}
          value={isVar || isReq || isExp ? '' : (query[grain] ?? '')}
          onChange={(e) => {
            if (isVar || isReq || isExp) return;
            setQuery((qs) => ({ ...qs, [grain]: e.target.value }));
          }}
        />
        <button
          className="btn sm"
          type="button"
          title="Hide Sources and the right panels so the document table fills the window."
          onClick={sides.expandView}
        >
          {sides.layout.leftOpen || sides.layout.rightOpen ? 'Expand View' : 'Restore View'}
        </button>
        </>
        ) : (
          <>
            <ProteinTabs
              step={state.proteinStep}
              proteinCount={`${state.proteinDrafts.length} draft${state.proteinDrafts.length === 1 ? '' : 's'}`}
              constructCount={
                cloningPanel(state.proteinDrafts).members.length
                  ? `${cloningPanel(state.proteinDrafts).members.length} · ${cloningPanel(state.proteinDrafts).ratio}`
                  : 'choose'
              }
                expressionCount={
                  state.proteinExpression.modes.length || state.proteinExpression.host
                    ? [
                        state.proteinExpression.modes.length
                          ? scenarioLabel(state.proteinExpression.modes)
                          : null,
                        state.proteinExpression.host ? hostById(state.proteinExpression.host).name : null,
                        state.proteinExpressionRegistrations.length
                          ? String(state.proteinExpressionRegistrations.length)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : 'choose'
                }
              onStep={(proteinStep) => setState((current) => ({ ...current, proteinStep }))}
            />
            <button
              className="btn sm"
              type="button"
              title="Hide the side panels so the document fills the window. Right panels are Viewer and QC & Registration."
              onClick={sides.expandView}
            >
              {sides.layout.leftOpen || sides.layout.rightOpen ? 'Expand View' : 'Restore View'}
            </button>
          </>
        )}
        <button className="btn sm" type="button" onClick={cycleTheme}>
          Theme
        </button>
      </header>
      {state.kind === 'protein' ? (
        <ProteinStage
          drafts={state.proteinDrafts}
          activeId={state.activeProteinId}
          step={state.proteinStep}
          expression={state.proteinExpression}
          scheme={state.proteinScheme}
          screens={state.proteinConstructScreens}
          registrations={state.proteinExpressionRegistrations}
          expandedLeft={sides.layout.leftOpen}
          expandedRight={sides.layout.rightOpen}
          wrapStyle={sides.wrapStyle}
          foldLeft={<FoldBtn side="left" open={sides.layout.leftOpen} onClick={() => sides.toggle('left')} />}
          gripLeft={
            <ResizeGrip
              side="left"
              onDrag={(event) => sides.startResize('left', event)}
              onReset={() => sides.resetWidth('left')}
            />
          }
          foldRight={<FoldBtn side="right" open={sides.layout.rightOpen} onClick={() => sides.toggle('right')} />}
          gripRight={
            <ResizeGrip
              side="right"
              onDrag={(event) => sides.startResize('right', event)}
              onReset={() => sides.resetWidth('right')}
            />
          }
          onFoldLeft={() => sides.toggle('left')}
          onFoldRight={() => sides.toggle('right')}
          onNew={(basisId) =>
            setState((current) => {
              const basis = basisId ? proteinById(basisId) : undefined;
              const draft = newProteinDraft(current.proteinDrafts, basis);
              return {
                ...current,
                proteinDrafts: [draft, ...current.proteinDrafts],
                activeProteinId: draft.id,
                proteinStep: 'protein',
              };
            })
          }
          onOpen={(id) => setState((current) => ({ ...current, activeProteinId: id, proteinStep: 'protein' }))}
          onDelete={(id) =>
            setState((current) => ({
              ...current,
              proteinDrafts: current.proteinDrafts.filter((draft) => draft.id !== id),
              activeProteinId: current.activeProteinId === id ? null : current.activeProteinId,
            }))
          }
          onChange={(draft) =>
            setState((current) => ({
              ...current,
              proteinDrafts: current.proteinDrafts.map((item) => (item.id === draft.id ? draft : item)),
            }))
          }
          onExpression={(plan) => setState((current) => ({ ...current, proteinExpression: plan }))}
          onScheme={(scheme) => setState((current) => ({ ...current, proteinScheme: scheme }))}
          onScreens={(id, on) =>
            setState((current) => ({
              ...current,
              proteinConstructScreens: toggleScreen(current.proteinConstructScreens, id, on),
            }))
          }
          onRegister={() =>
            setState((current) => {
              const records = proteinRegister(
                current.proteinExpressionRegistrations,
                current.proteinExpression,
                current.proteinDrafts,
              );
              if (!records.length) return current;
              return {
                ...current,
                proteinExpressionRegistrations: [...records, ...current.proteinExpressionRegistrations],
              };
            })
          }
          outboundSpecs={state.outboundSpecs}
          onOutbound={(outboundSpecs) => setState((current) => ({ ...current, outboundSpecs }))}
          workerId={state.workerId}
          work={state.work}
          onWorker={(workerId) => setState((current) => ({ ...current, workerId }))}
          onPickUp={pickUpWork}
          onPause={(id) => setState((current) => ({ ...current, work: pauseWork(current.work, id, current.workerId) }))}
          onDone={(id) => setState((current) => ({ ...current, work: completeWork(current.work, id, current.workerId) }))}
        />
      ) : (
      <>
      <div className="statusbar" role="status">
        {openRequest ? (
          <span className="mono">
            {openRequest.id}
            {openRequest.panelId ? ` · ${openRequest.panelId}` : ''}
          </span>
        ) : activePanel ? (
          <span className="mono">{activePanel.id}</span>
        ) : null}
        <span>
          {grain === 'fmt'
            ? `${book.panels.length} panels registered in Luma`
            : grain === 'chn'
              ? activePanel
                ? panelReady
                  ? `${activePanel.name}: ${inferred.perMolecule} chain${inferred.perMolecule === 1 ? '' : 's'} inferred from each well`
                  : 'Add molecules on the Request tab'
                : 'Select a registered panel'

              : grain === 'var'
                ? `${slots.length} slots, ${variantList(state.variants).length || 1} builds`
                : grain === 'mut'
                  ? panelReady
                    ? `${inferredMutations} mutation${inferredMutations === 1 ? '' : 's'} inferred from each well`
                    : activePanel
                      ? 'Add molecules on the Request tab'
                      : 'Select a registered panel'
                  : grain === 'exp'
                    ? [
                        scenarioLabel(state.expression.modes),
                        state.expression.host
                          ? hostById(state.expression.host).name
                          : 'choose an expression system',
                        state.expression.codon
                          ? CODON_METHODS.find((method) => method.id === state.expression.codon)?.label
                          : 'choose a codon method',
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : [
                        expressWith
                          ? `Express each molecule with ${expressWith} construct${expressWith === 1 ? '' : 's'}${
                              moleculeCount > 1 ? ` · ${produced} in this panel` : ''
                            }`
                          : 'Choose how many constructs to express with',
                        screenSummary(state.constructScreens),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
        </span>
        <span className="stat-grow" />
        <span>EU for Fc and CH1 · Kabat / IMGT for V domains · selections stay in this browser</span>
      </div>

      <div className="wrap" style={sides.wrapStyle}>
        {isVar ? (
          <VLibraryRail
            catalog={catalog}
            panels={panelBook}
            selected={state.panels}
            library={state.library}
            expanded={sides.layout.leftOpen}
            onFold={() => sides.toggle('left')}
            fold={<FoldBtn side="left" open={sides.layout.leftOpen} onClick={() => sides.toggle('left')} />}
            grip={
              <ResizeGrip
                side="left"
                onDrag={(e) => sides.startResize('left', e)}
                onReset={() => sides.resetWidth('left')}
              />
            }
            onLibrary={(library) => setState((s) => ({ ...s, library }))}
            onClones={(items, on) =>
              setState((s) => ({
                ...s,
                ...applyClones(items, slots, s.library, s.variants, s.assign, on),
              }))
            }
            onPanels={(ids) =>
              setState((s) => {
                const applied = applyPanels(catalog, panelBook, ids, slots);
                const panelNames = new Set(
                  ids.flatMap((id) => {
                    const p = panelBook.find((x) => x.id === id);
                    return p ? clonesOf(catalog, p.clones).flatMap((c) => c.items.map((v) => v.name)) : [];
                  }),
                );
                const extras = parseLibrary(s.library)
                  .filter((e) => !panelNames.has(e.name))
                  .map((e) => (e.t ? `${e.name}, ${e.t}` : e.name));
                const library = addToLibrary(applied.library, extras);
                return {
                  ...s,
                  panels: ids,
                  library,
                  variants: mergeStandaloneBuilds(applied.variants, s.variants, library),
                  assign: { ...s.assign, ...applied.assign },
                };
              })
            }
          />
        ) : isReq ? (
          <RequestRail
            requests={book.requests}
            activeId={state.activeRequestId}
            query={query.fmt}
            expanded={sides.layout.leftOpen}
            onFold={() => sides.toggle('left')}
            fold={<FoldBtn side="left" open={sides.layout.leftOpen} onClick={() => sides.toggle('left')} />}
            grip={
              <ResizeGrip
                side="left"
                onDrag={(e) => sides.startResize('left', e)}
                onReset={() => sides.resetWidth('left')}
              />
            }
            onQuery={(q) => setQuery((qs) => ({ ...qs, fmt: q }))}
            onNew={() => {
              const { request, panel } = newRequest(state.requests, book.panels);
              setPad(EMPTY_DESIGN);
              setState((s) => ({
                ...s,
                requests: [request, ...s.requests],
                userPanels: [panel, ...s.userPanels],
                activeRequestId: request.id,
                activePanelId: panel.id,
                sel: { ...s.sel, fmt: {}, chn: {}, con: {}, mut: {} },
              }));
            }}
            onOpen={openRequestById}
            onDeleteDraft={deleteDraft}
            workerId={state.workerId}
            work={state.work}
            onWorker={(workerId) => setState((current) => ({ ...current, workerId }))}
            onPickUp={pickUpWork}
            onPause={(id) => setState((current) => ({ ...current, work: pauseWork(current.work, id, current.workerId) }))}
            onDone={(id) => setState((current) => ({ ...current, work: completeWork(current.work, id, current.workerId) }))}
          />
        ) : isExp ? (
          <ExpressionRail
            plan={state.expression}
            expanded={sides.layout.leftOpen}
            onFold={() => sides.toggle('left')}
            fold={<FoldBtn side="left" open={sides.layout.leftOpen} onClick={() => sides.toggle('left')} />}
            grip={
              <ResizeGrip
                side="left"
                onDrag={(e) => sides.startResize('left', e)}
                onReset={() => sides.resetWidth('left')}
              />
            }
            onTarget={(targetClass) =>
              setState((s) => ({ ...s, expression: { ...s.expression, targetClass } }))
            }
            onHost={(host) => setState((s) => ({ ...s, expression: withHost(s.expression, host) }))}
            onModes={(modes) => setState((s) => ({ ...s, expression: { ...s.expression, modes } }))}
            registrations={state.expressionRegistrations}
            workerId={state.workerId}
            work={state.work}
            onWorker={(workerId) => setState((current) => ({ ...current, workerId }))}
            onPickUp={pickUpWork}
            onPause={(id) => setState((current) => ({ ...current, work: pauseWork(current.work, id, current.workerId) }))}
            onDone={(id) => setState((current) => ({ ...current, work: completeWork(current.work, id, current.workerId) }))}
          />
        ) : (
          <FacetRail
            title="Sources"
            facets={facets}
            rows={railRows}
            facetSel={liveFacets}
            lead={
              grain === 'chn' ? (
                <PanelPick
                  panels={book.panels}
                  activeId={state.activePanelId}
                  query={panelQuery}
                  onQuery={setPanelQuery}
                  onOpen={openPanel}
                />
              ) : grain === 'con' ? (
                <>
                  <ConstructLibrary
                    vectors={seed.vectors}
                    chains={seed.chains}
                    buildIds={model.buildV}
                    recommendedIds={model.claimV}
                    onPick={(id) =>
                      setState((s) => ({
                        ...s,
                        sel: { ...s.sel, con: chooseConstruct(s.sel.con, seed.chains, id, model.buildV) },
                      }))
                    }
                  />
                  <ConstructScreens
                    selected={state.constructScreens}
                    onToggle={(id, on) =>
                      setState((s) => ({ ...s, constructScreens: toggleScreen(s.constructScreens, id, on) }))
                    }
                  />
                </>
              ) : null
            }
            expanded={sides.layout.leftOpen}
            onFold={() => sides.toggle('left')}
            fold={<FoldBtn side="left" open={sides.layout.leftOpen} onClick={() => sides.toggle('left')} />}
            grip={
              <ResizeGrip
                side="left"
                onDrag={(e) => sides.startResize('left', e)}
                onReset={() => sides.resetWidth('left')}
              />
            }
            onToggle={(key, value, on) => {
              setFacetSel((fs) => {
                const cur = new Set(fs[grain][key] ?? []);
                if (on) cur.add(value);
                else cur.delete(value);
                return { ...fs, [grain]: { ...fs[grain], [key]: cur } };
              });
            }}
            onClear={() => {
              setFacetSel((fs) => ({ ...fs, [grain]: {} }));
            }}
          />
        )}

        {isReq ? (
          <RequestBench
            seed={seed}
            book={book}
            request={openRequest}
            design={pad}
            onDesign={setPad}
            onRename={(name) =>
              setState((s) => ({
                ...s,
                requests: s.requests.map((r) =>
                  r.id === s.activeRequestId && r.status === 'draft' ? { ...r, name } : r,
                ),
                userPanels: s.userPanels.map((panel) =>
                  panel.id === openRequest?.panelId && panel.moleculeIds.length === 0
                    ? { ...panel, name, project: name }
                    : panel,
                ),
              }))
            }
            onTarget={(index, value) =>
              setPad((d) => {
                const targets: [string, string] = [d.targets[0], d.targets[1]];
                targets[index] = value;
                return { ...d, targets };
              })
            }
            onAdd={() => {
              const format = matchFormat(seed, pad);
              if (!format || !openRequest || openRequest.status === 'registered') return;
              const draft: DraftMolecule = {
                id: `draft-${crypto.randomUUID()}`,
                name: format.name,
                design: pad,
                formatId: format.id,
              };
              setState((s) => ({
                ...s,
                requests: s.requests.map((r) =>
                  r.id === openRequest.id ? { ...r, drafts: [...r.drafts, draft] } : r,
                ),
              }));
            }}
            onRegister={(draftIds) => {
              if (!openRequest) return;
              const minted = registerRequest(book, openRequest, seed, draftIds);
              if (!minted) return;
              setState((s) => {
                const sameRequest = minted.request.id === openRequest.id;
                const requests = sameRequest
                  ? s.requests.map((r) =>
                      r.id === openRequest.id
                        ? minted.remaining.length
                          ? { ...r, panelId: minted.panel.id, status: 'draft' as const, drafts: minted.remaining }
                          : minted.request
                        : r,
                    )
                  : minted.remaining.length
                    ? [
                        minted.request,
                        ...s.requests.map((r) =>
                          r.id === openRequest.id
                            ? { ...r, status: 'draft' as const, panelId: null, drafts: minted.remaining }
                            : r,
                        ),
                      ]
                    : s.requests.map((r) => (r.id === openRequest.id ? minted.request : r));
                const userPanels = s.userPanels.some((panel) => panel.id === minted.panel.id)
                  ? s.userPanels.map((panel) => (panel.id === minted.panel.id ? minted.panel : panel))
                  : [...s.userPanels, minted.panel];
                return {
                  ...s,
                  requests,
                  userPanels,
                  userMolecules: [...s.userMolecules, ...minted.molecules],
                  activePanelId: minted.panel.id,
                  activeRequestId: sameRequest ? openRequest.id : minted.request.id,
                };
              });
            }}
            onOpenMolecule={(draft) => setPad(draft.design)}
            onDeleteDraft={deleteDraft}
          />
        ) : isExp ? (
          <ExpressionBench
            plan={state.expression}
            slots={expressionRows}
            registrations={state.expressionRegistrations}
            onTarget={(targetClass) =>
              setState((s) => ({ ...s, expression: { ...s.expression, targetClass } }))
            }
            onHost={(host) => setState((s) => ({ ...s, expression: withHost(s.expression, host) }))}
            onCodonTable={(codonTable) =>
              setState((s) => ({ ...s, expression: { ...s.expression, codonTable } }))
            }
            onCodon={(codon) => setState((s) => ({ ...s, expression: { ...s.expression, codon } }))}
            onModes={(modes) => setState((s) => ({ ...s, expression: { ...s.expression, modes } }))}
          />
        ) : isVar ? (
          <VariableRegions
            slots={slots}
            variants={state.variants}
            library={state.library}
            assign={state.assign}
            onVariants={(variants) => setState((s) => ({ ...s, variants }))}
            onAssign={(variant, key, value) =>
              setState((s) => {
                const row = { ...(s.assign[variant] ?? {}) };
                if (value.trim()) row[key] = value.trim();
                else delete row[key];
                return { ...s, assign: { ...s.assign, [variant]: row } };
              })
            }
          />
        ) : (
          <RowTable
            key={grain}
            grain={grain}
            title={title}
            rows={rows}
            cols={cols}
            model={model}
            marks={grain === 'mut' ? state.sel.mut : state.sel[grain]}
            query={query[grain] ?? ''}
            facetSel={liveFacets}
            hideOut={state.hideOut}
            text={text}
            notice={notice}
            inferred={panelReady && (grain === 'chn' || (grain === 'mut' && !userDesigned))}
            lead={
              grain === 'chn' && panelReady ? (
                <>
                  <section className="ratio-plan" aria-label="Inferred chains">
                    <h3>Inferred from each well</h3>
                    <p className="sm">{chainSentence}</p>
                  </section>
                  <PreferredSequences
                    groups={regionGroups}
                    picks={state.sequencePicks}
                    onPick={(regionId, translationId) =>
                      setState((s) => ({
                        ...s,
                        sequencePicks: { ...s.sequencePicks, [regionId]: translationId },
                      }))
                    }
                  />
                </>
              ) : grain === 'mut' && panelReady && !userDesigned ? (
                <section className="ratio-plan" aria-label="Inferred mutations">
                  <h3>Inferred from each well</h3>
                  <p className="sm">The molecule in each well fixes these mutations.</p>
                </section>
              ) : grain === 'con' ? (
                <>
                  {schemes.length ? (
                    <ConstructCount
                      schemes={schemes}
                      selected={expressWith}
                      chains={inferred.chains}
                      moleculeCount={moleculeCount}
                      onSelect={(count) => setState((s) => ({ ...s, constructCount: count }))}
                    />
                  ) : null}
                  <ConstructCombinations
                    combinations={combinations}
                    inserts={Object.fromEntries(seed.vectors.map((vector) => [vector.id, vector.insert]))}
                    separate={ratioPlan.separate}
                    customized={Object.keys(state.constructGroups).length > 0}
                    onGroup={(ids) =>
                      setState((s) => ({
                        ...s,
                        constructGroups: groupConstructs(s.constructGroups, buildVectors, ids, ratioPlan.separate),
                      }))
                    }
                    onUngroup={(ids) =>
                      setState((s) => ({
                        ...s,
                        constructGroups: ungroupConstructs(s.constructGroups, buildVectors, ids, ratioPlan.separate),
                      }))
                    }
                    onReset={() => setState((s) => ({ ...s, constructGroups: {} }))}
                  />
                  <ChainRatios
                    plan={ratioPlan}
                    split={combinations.length > 1}
                    onChange={(chainId, parts) =>
                      setState((s) => ({ ...s, chainRatios: { ...s.chainRatios, [chainId]: parts } }))
                    }
                    onReset={() =>
                      setState((s) => {
                        const chainRatios = { ...s.chainRatios };
                        ratioPlan.rows.forEach((row) => delete chainRatios[row.chainId]);
                        return { ...s, chainRatios };
                      })
                    }
                  />
                </>
              ) : undefined
            }
            onMark={(id, v) => setMark(grain, id, v)}
            onHideOut={() => setState((s) => ({ ...s, hideOut: !s.hideOut }))}
          />
        )}

        <RightColumn
          viewer={
            <BuildPanel
              seed={seed}
              model={model}
              sel={panelReady ? { ...state.sel, chn: {}, mut: {} } : state.sel}
              variants={state.variants}
              assign={state.assign}
              library={state.library}
              mutations={mutations}
              presets={state.presets}
              requestItems={
                openRequest?.status === 'draft' && openRequest.drafts.length
                  ? openRequest.drafts.map((draft) => ({
                      id: draft.id,
                      label: draft.name,
                      note: [draft.id.startsWith('MOL-') ? draft.id : '', draft.formatId ?? '']
                        .filter(Boolean)
                        .join(' · '),
                    }))
                  : activePanel && model.buildC.size
                    ? [{ id: activePanel.id, label: activePanel.name, note: activePanel.id }]
                    : []
              }
              expressionItems={expressionItems}
              canRegister={canRegister}
              registered={expressionRegistered}
              registerTitle={registerTitle}
              showRegister={grain === 'con' && expressWith > 0 && produced > 0}
              ratioText={ratioSummary(ratioPlan)}
              combinationText={combinationText(combinations)}
              ratioByVector={ratioByVector}
              comboByVector={comboByVector}
              onPublish={() => {
                const chapter = (panel: (typeof book.panels)[number]): RecipePanel => ({
                  id: panel.id,
                  name: panel.name,
                  requestId: panel.requestId,
                  project: panel.project,
                  molecules: book.molecules
                    .filter((molecule) => molecule.panelId === panel.id)
                    .map((molecule) => ({ id: molecule.id, name: molecule.name, formatId: molecule.formatId })),
                  chains: panel.chainIds.map((uid) => {
                    const archetype = uid.replace(/^LCH-/, '');
                    return { id: uid, name: seed.chains.find((chain) => chain.id === archetype)?.name ?? archetype };
                  }),
                });
                const extras = book.panels.filter((panel) => panel.id.startsWith('PN-R') && panel.id !== activePanel?.id);
                const panels = [...(activePanel ? [chapter(activePanel)] : []), ...extras.map(chapter)];
                const bytes = textPdf(
                  recipeLines({
                    generatedOn: new Date().toISOString().slice(0, 10),
                    activePanelId: activePanel?.id ?? null,
                    panels,
                    buildChains: seed.chains
                      .filter((chain) => model.buildC.has(chain.id))
                      .map((chain) => ({ id: chain.id, name: chain.name })),
                    regions: expressionRows.map((row) => ({
                      vector: row.vector,
                      domain: row.domain,
                      insert: row.insert,
                    })),
                    mutations: mutations
                      .filter((mutation) => model.buildM.has(mutation.id))
                      .map((mutation) => ({ id: mutation.id, name: mutation.name })),
                    combinations: combinations.map((combo) => ({
                      label: combo.label,
                      members: combo.vectorIds.join(' + '),
                    })),
                    ratioLines: ratioSummary(ratioPlan).split('\n').filter(Boolean),
                    expressionLines: [
                      state.expression.modes.length ? scenarioLabel(state.expression.modes) : '',
                      state.expression.host ? hostById(state.expression.host).name : '',
                      state.expression.codon
                        ? (CODON_METHODS.find((method) => method.id === state.expression.codon)?.label ?? '')
                        : '',
                      state.expression.host && state.expression.codonTable
                        ? codonTableName(state.expression.host, state.expression.codonTable)
                        : '',
                      ...state.expressionRegistrations.map(
                        (record) =>
                          `${record.id}  ${scenarioById(record.mode).name}  ${hostById(record.host).name}  ${record.registeredAt}`,
                      ),
                    ].filter(Boolean),
                  }),
                );
                const fileId = panels.length === 1 ? panels[0].id : 'panels';
                downloadPdf(`protein-recipe-${fileId}.pdf`, bytes);
              }}
              onRegister={onRegisterConstructs}
              onReset={() => setState((s) => ({ ...s, sel: emptySel() }))}
              onRuleOut={(id) => setMark('con', id, 'out')}
              onRestore={(g, id) =>
                setState((s) => {
                  if (g !== 'fmt' && g !== 'chn' && g !== 'con' && g !== 'mut') return s;
                  const next = cloneSel(s.sel);
                  delete next[g][id];
                  return { ...s, sel: next };
                })
              }
              onSavePreset={(name) =>
                setState((s) => ({
                  ...s,
                  presets: [...s.presets, { name, n: model.buildV.size, sel: cloneSel(s.sel) }],
                }))
              }
              onApplyPreset={(i) =>
                setState((s) => ({
                  ...s,
                  sel: cloneSel(s.presets[i]?.sel ?? emptySel()),
                }))
              }
              onDeletePreset={(i) =>
                setState((s) => ({ ...s, presets: s.presets.filter((_, j) => j !== i) }))
              }
              outboundSpecs={state.outboundSpecs}
              outboundBasis={antibodyBasis({
                panelId: activePanel?.id ?? '',
                format: seed.formats.find((format) => activePanel?.formatIds.includes(format.id)),
                chains: seed.chains.filter((chain) => model.buildC.has(chain.id)),
                vectorId: [...model.buildV][0] ?? '',
                hostName: state.expression.host ? hostById(state.expression.host).name : '',
                hostScale: state.expression.host ? hostById(state.expression.host).scale : '',
              })}
              onOutbound={(outboundSpecs) => setState((current) => ({ ...current, outboundSpecs }))}
            />
          }
          report={qcReport}
          showRegister={grain === 'con' && expressWith > 0 && produced > 0}
          registered={expressionRegistered}
          registerTitle={registerTitle}
          onRegister={onRegisterConstructs}
          columnOpen={sides.layout.rightOpen}
          onFoldColumn={() => sides.toggle('right')}
          fold={<FoldBtn side="right" open={sides.layout.rightOpen} onClick={() => sides.toggle('right')} />}
          grip={
            <ResizeGrip
              side="right"
              onDrag={(e) => sides.startResize('right', e)}
              onReset={() => sides.resetWidth('right')}
            />
          }
        />
      </div>
      </>
      )}
      <ProcessDock
        work={state.work}
        workerId={state.workerId}
        onOpen={openWorkItem}
        onPickUp={pickUpWork}
        onPause={(id) => setState((current) => ({ ...current, work: pauseWork(current.work, id, current.workerId) }))}
        onDone={(id) => setState((current) => ({ ...current, work: completeWork(current.work, id, current.workerId) }))}
        onStage={(id, stageId) =>
          setState((current) => ({ ...current, work: setWorkStage(current.work, id, current.workerId, stageId) }))
        }
      />
    </>
  );
}
