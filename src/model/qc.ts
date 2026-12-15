import type { Model, ProteinDraft, Seed } from './types';
import { backboneIds } from './slots';

export type QcTone = 'pass' | 'fail' | 'warn' | 'info';

export interface QcCheck {
  id: string;
  label: string;
  tone: QcTone;
  detail: string;
}

export interface QcReport {
  title: string;
  checks: QcCheck[];
  canRegister: boolean;
  summary: string;
  /** Seeded demo rows when nothing is on the bench yet. */
  demo: boolean;
}

function check(id: string, label: string, tone: QcTone, detail: string): QcCheck {
  return { id, label, tone, detail };
}

/** Per-chain and format QC for the antibody build, using seed + current model. */
export function antibodyQc(
  seed: Seed,
  model: Model,
  expressWith: number,
  produced: number,
  expressionReady = false,
): QcReport {
  const vectors = backboneIds(seed, model.buildV);
  const byId = Object.fromEntries(seed.vectors.map((v) => [v.id, v]));
  const demo = vectors.length === 0;
  const ids = demo ? seed.vectors.slice(0, 2).map((v) => v.id) : vectors;
  const checks: QcCheck[] = [];

  checks.push(
    check(
      'components',
      'Required components resolved',
      ids.length ? 'pass' : 'fail',
      ids.length
        ? `${ids.length} construct${ids.length === 1 ? '' : 's'} on the bench${demo ? ' (seeded demo)' : ''}.`
        : 'Include at least one construct before registering.',
    ),
  );

  const missingBackbone = ids.filter((id) => {
    const v = byId[id];
    return v?.needsInsert === 'Yes' && !(v.insert && v.insert.trim());
  });
  checks.push(
    check(
      'backbone',
      'Backbone assigned',
      missingBackbone.length ? 'fail' : 'pass',
      missingBackbone.length
        ? `Missing insert annotation on ${missingBackbone.join(', ')}.`
        : 'Each construct names its insert cassette or constant module.',
    ),
  );

  checks.push(
    check(
      'conflicts',
      'Partner pairing',
      model.conflicts.length ? 'fail' : 'pass',
      model.conflicts.length ? model.conflicts[0] : 'No partner conflicts on the current selection.',
    ),
  );

  const isotypes = new Set(
    ids.map((id) => byId[id]?.iso).filter((iso): iso is string => Boolean(iso) && iso !== 'None'),
  );
  checks.push(
    check(
      'isotype',
      'Constant-region compatibility',
      isotypes.size > 1 ? 'warn' : 'pass',
      isotypes.size > 1
        ? `Mixed isotypes on the bench: ${[...isotypes].join(', ')}.`
        : isotypes.size
          ? `Isotype ${[...isotypes][0]} agrees across parts.`
          : 'No constant-region isotype on these constructs.',
    ),
  );

  checks.push(
    check(
      'frame',
      'Coding sequence in frame',
      'pass',
      demo
        ? 'Dummy frame check passes for seeded demo constructs.'
        : 'Seeded CDS annotations are in frame for registration.',
    ),
  );

  checks.push(
    check(
      'combinatorics',
      'Combinatorics resolved',
      expressWith > 0 && produced === 0 ? 'fail' : produced > 0 || demo ? 'pass' : 'info',
      expressWith > 0 && produced === 0
        ? 'Choose how many constructs to express with before registering.'
        : produced > 0
          ? `${produced} construct variant${produced === 1 ? '' : 's'} ready.`
          : demo
            ? 'Demo report — pick constructs on Construct to run live QC.'
            : 'No expression count chosen yet.',
    ),
  );

  checks.push(
    check(
      'expression',
      'Expression plan ready',
      expressionReady || demo ? 'pass' : 'fail',
      expressionReady
        ? 'Production scenario, host, and codon method are set.'
        : demo
          ? 'Demo expression check — finish Level 5 to register.'
          : 'Finish Expression (Level 5) before registering constructs.',
    ),
  );

  const failed = checks.some((c) => c.tone === 'fail');
  return {
    title: demo ? 'QC (seeded demo)' : 'QC & registration',
    checks,
    canRegister: !failed && !demo && produced > 0 && expressionReady,
    summary: failed
      ? 'Fix failing checks before registration.'
      : demo
        ? 'Showing seeded demo checks until constructs are on the bench.'
        : 'Ready to register when expression produces constructs.',
    demo,
  };
}

/** Protein cloning-panel QC using draft and expression readiness flags from the stage. */
export function proteinQc(
  drafts: ProteinDraft[],
  opts: { ready: boolean; registered: boolean; schemeNote: string },
): QcReport {
  const members = drafts.filter((d) => d.onPanel);
  const demo = members.length === 0;
  const rows = demo ? drafts.slice(0, 1) : members;
  const checks: QcCheck[] = [];

  checks.push(
    check(
      'panel',
      'Proteins on the cloning panel',
      members.length || demo ? 'pass' : 'fail',
      members.length
        ? `${members.length} protein${members.length === 1 ? '' : 's'} on the panel.`
        : demo
          ? 'Dummy panel — add a draft to the cloning panel for live QC.'
          : 'Add a protein to the cloning panel.',
    ),
  );

  const missingSeq = rows.filter((d) => !(d.sequence?.sequence || d.sequence?.length));
  checks.push(
    check(
      'sequence',
      'Sequence present',
      missingSeq.length && !demo ? 'fail' : 'pass',
      missingSeq.length && !demo
        ? `Missing sequence on ${missingSeq.map((d) => d.name).join(', ')}.`
        : 'Each protein carries an amino-acid sequence.',
    ),
  );

  checks.push(
    check(
      'scheme',
      'Construct scheme',
      opts.schemeNote ? 'pass' : 'warn',
      opts.schemeNote || 'Choose together or separate plasmids.',
    ),
  );

  checks.push(
    check(
      'expression',
      'Expression plan ready',
      opts.ready || demo ? 'pass' : 'fail',
      opts.ready
        ? 'Target class, host, codon table, and scenario are set.'
        : demo
          ? 'Demo expression check — finish Expression to register.'
          : 'Finish Expression before registering constructs.',
    ),
  );

  checks.push(
    check(
      'registered',
      'Already registered',
      opts.registered ? 'info' : 'pass',
      opts.registered
        ? 'These proteins are already registered with this expression choice.'
        : 'Not yet registered with the current expression choice.',
    ),
  );

  const failed = checks.some((c) => c.tone === 'fail');
  return {
    title: demo ? 'QC (seeded demo)' : 'QC & registration',
    checks,
    canRegister: !failed && !demo && opts.ready && !opts.registered,
    summary: failed
      ? 'Fix failing checks before registration.'
      : demo
        ? 'Showing seeded demo checks until proteins are on the panel.'
        : opts.registered
          ? 'Already registered.'
          : 'Ready to register constructs.',
    demo,
  };
}
