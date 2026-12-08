import { useEffect, useState, type ReactNode } from 'react';
import {
  ANALYTICS,
  CHAIN_ROLES,
  COA_FORMATS,
  CRO_VENDORS,
  PURIFICATION_ROUTES,
  SEQUENCE_KINDS,
  SHIP_TEMPERATURES,
  VECTOR_SOURCES,
  openSpec,
  replaceSpec,
  vendorName,
  type AnalyticRequest,
  type ChainRole,
  type OutboundBasis,
  type OutboundChain,
  type OutboundSpec,
  type PurificationRoute,
  type SequenceKind,
  type VectorSource,
} from '../model/outbound';

export function VendorHandoff({
  specs,
  basis,
  onChange,
}: {
  specs: OutboundSpec[];
  basis: OutboundBasis;
  onChange: (specs: OutboundSpec[]) => void;
}) {
  const [vendorId, setVendorId] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const spec = specs.find((item) => item.id === openId);

  useEffect(() => {
    if (!vendorId) return;
    const opened = openSpec(specs, vendorId, basis);
    setOpenId(opened.spec.id);
    if (opened.specs !== specs) onChange(opened.specs);
    // Re-open when the panel changes. Editing the spec itself must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorId, basis.constructId]);

  const choose = (next: string) => {
    setVendorId(next);
    if (!next) setOpenId(null);
  };

  const edit = (next: OutboundSpec) => onChange(replaceSpec(specs, next));

  return (
    <footer className="cro-foot">
      <label className="cro-field">
        Send to a CRO
        <select aria-label="CRO vendor" value={vendorId} onChange={(event) => choose(event.target.value)}>
          <option value="">Choose a vendor</option>
          {CRO_VENDORS.map((vendor) => (
            <option key={vendor.id} value={vendor.id}>
              {vendor.name}
            </option>
          ))}
        </select>
      </label>
      {spec ? <OutboundForm spec={spec} vendor={vendorName(spec.vendorId)} onChange={edit} /> : null}
    </footer>
  );
}

function OutboundForm({
  spec,
  vendor,
  onChange,
}: {
  spec: OutboundSpec;
  vendor: string;
  onChange: (spec: OutboundSpec) => void;
}) {
  const patch = (partial: Partial<OutboundSpec>) => onChange({ ...spec, ...partial });
  const setChain = (index: number, partial: Partial<OutboundChain>) =>
    patch({ chains: spec.chains.map((chain, i) => (i === index ? { ...chain, ...partial } : chain)) });

  return (
    <div className="cro-spec">
      <p className="cro-note">
        Outbound specification for {vendor}. The internal id and their order id stay together on this construct.
      </p>
      <h3>Identity</h3>
      <div className="cro-row">
        <Field label="Internal ID">
          <input
            aria-label="Internal construct ID"
            value={spec.constructId}
            onChange={(event) => patch({ constructId: event.target.value })}
          />
        </Field>
        <Field label="Vendor order ID">
          <input
            aria-label="Vendor order ID"
            value={spec.orderId}
            placeholder="Returned with the order"
            onChange={(event) => patch({ orderId: event.target.value })}
          />
        </Field>
      </div>

      <h3>Chains</h3>
      {spec.chains.map((chain, index) => (
        <div className="cro-chain" key={`${spec.id}-${index}`}>
          <div className="cro-row">
            <Field label="Role">
              <select
                aria-label={`Chain ${index + 1} role`}
                value={chain.role}
                onChange={(event) => setChain(index, { role: event.target.value as ChainRole })}
              >
                {CHAIN_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Sequence kind">
              <select
                aria-label={`Chain ${index + 1} sequence kind`}
                value={chain.kind}
                onChange={(event) => setChain(index, { kind: event.target.value as SequenceKind })}
              >
                {SEQUENCE_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Sequence">
            <textarea
              aria-label={`Chain ${index + 1} sequence`}
              rows={2}
              value={chain.sequence}
              onChange={(event) => setChain(index, { sequence: event.target.value })}
            />
          </Field>
          <Field label="Pairing or stoichiometry">
            <input
              aria-label={`Chain ${index + 1} pairing`}
              value={chain.pairing}
              onChange={(event) => setChain(index, { pairing: event.target.value })}
            />
          </Field>
        </div>
      ))}
      <button
        className="btn sm"
        type="button"
        onClick={() =>
          patch({ chains: [...spec.chains, { role: 'LC', kind: 'amino acid', sequence: '', pairing: '' }] })
        }
      >
        Add chain
      </button>

      <h3>Format</h3>
      <Field label="Format">
        <input aria-label="Format" value={spec.format} onChange={(event) => patch({ format: event.target.value })} />
      </Field>
      <Field label="Isotype">
        <input aria-label="Isotype" value={spec.isotype} onChange={(event) => patch({ isotype: event.target.value })} />
      </Field>
      <Field label="Fc mutations">
        <input
          aria-label="Fc mutations"
          value={spec.fcMutations}
          onChange={(event) => patch({ fcMutations: event.target.value })}
        />
      </Field>
      <div className="cro-row">
        <Field label="Tag">
          <input aria-label="Tag" value={spec.tag} onChange={(event) => patch({ tag: event.target.value })} />
        </Field>
        <Field label="Tag position">
          <input
            aria-label="Tag position"
            value={spec.tagPosition}
            onChange={(event) => patch({ tagPosition: event.target.value })}
          />
        </Field>
      </div>
      <Field label="Signal peptide">
        <input
          aria-label="Signal peptide"
          value={spec.signalPeptide}
          onChange={(event) => patch({ signalPeptide: event.target.value })}
        />
      </Field>

      <h3>Vector</h3>
      <Field label="Source">
        <select
          aria-label="Vector source"
          value={spec.vectorSource}
          onChange={(event) => patch({ vectorSource: event.target.value as VectorSource | '' })}
        >
          <option value="">Choose</option>
          {VECTOR_SOURCES.map((source) => (
            <option key={source} value={source}>
              {source === 'vendor catalog' ? 'Their catalog' : 'Yours, onboarded'}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Vector ID">
        <input aria-label="Vector ID" value={spec.vectorId} onChange={(event) => patch({ vectorId: event.target.value })} />
      </Field>

      <h3>Expression</h3>
      <div className="cro-row">
        <Field label="Host">
          <input aria-label="Host" value={spec.host} onChange={(event) => patch({ host: event.target.value })} />
        </Field>
        <Field label="Scale">
          <input aria-label="Scale" value={spec.scale} onChange={(event) => patch({ scale: event.target.value })} />
        </Field>
      </div>
      <Field label="Expected yield">
        <input
          aria-label="Expected yield"
          value={spec.expectedYield}
          placeholder="Set by host and scale"
          onChange={(event) => patch({ expectedYield: event.target.value })}
        />
      </Field>
      <p className="cro-note">Host and scale drive the expected yield.</p>

      <h3>Purification</h3>
      <div className="cro-checks">
        {PURIFICATION_ROUTES.map((route) => (
          <label className="cro-check" key={route}>
            <input
              type="checkbox"
              checked={spec.purification.includes(route)}
              onChange={(event) => patch({ purification: toggleRoute(spec.purification, route, event.target.checked) })}
            />
            {route}
          </label>
        ))}
      </div>
      <Field label="Final buffer">
        <input aria-label="Final buffer" value={spec.buffer} onChange={(event) => patch({ buffer: event.target.value })} />
      </Field>
      <div className="cro-row">
        <Field label="Concentration target">
          <input
            aria-label="Concentration target"
            value={spec.concentration}
            onChange={(event) => patch({ concentration: event.target.value })}
          />
        </Field>
        <Field label="Endotoxin spec">
          <input
            aria-label="Endotoxin spec"
            value={spec.endotoxin}
            onChange={(event) => patch({ endotoxin: event.target.value })}
          />
        </Field>
      </div>

      <h3>Analytics and acceptance</h3>
      <p className="cro-note">
        Request the assay and write the acceptance criterion here. Expression and purification read that criterion and
        write the parsed CoA result back onto the same analytic, so the certificate stays on the construct.
      </p>
      {spec.analytics.map((item) => (
        <AnalyticRow
          key={item.id}
          item={item}
          onChange={(next) =>
            patch({ analytics: spec.analytics.map((row) => (row.id === item.id ? next : row)) })
          }
        />
      ))}

      <h3>Shipping and the certificate</h3>
      <Field label="Ship to">
        <input aria-label="Ship to" value={spec.shipTo} onChange={(event) => patch({ shipTo: event.target.value })} />
      </Field>
      <div className="cro-row">
        <Field label="Temperature">
          <select
            aria-label="Ship temperature"
            value={spec.temperature}
            onChange={(event) => patch({ temperature: event.target.value })}
          >
            <option value="">Choose</option>
            {SHIP_TEMPERATURES.map((temperature) => (
              <option key={temperature} value={temperature}>
                {temperature}
              </option>
            ))}
          </select>
        </Field>
        <Field label="CoA format">
          <select aria-label="CoA format" value={spec.coaFormat} onChange={(event) => patch({ coaFormat: event.target.value })}>
            <option value="">Choose</option>
            {COA_FORMATS.map((format) => (
              <option key={format} value={format}>
                {format}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  );
}

function AnalyticRow({ item, onChange }: { item: AnalyticRequest; onChange: (item: AnalyticRequest) => void }) {
  const name = ANALYTICS.find((assay) => assay.id === item.id)?.name ?? item.id;
  return (
    <div className="cro-analytic">
      <label className="cro-check">
        <input type="checkbox" checked={item.requested} onChange={(event) => onChange({ ...item, requested: event.target.checked })} />
        {name}
      </label>
      {item.requested ? (
        <>
          <Field label="Acceptance criterion">
            <input
              aria-label={`${name} acceptance criterion`}
              value={item.acceptance}
              onChange={(event) => onChange({ ...item, acceptance: event.target.value })}
            />
          </Field>
          <Field label="CoA result">
            <input
              aria-label={`${name} CoA result`}
              value={item.result}
              placeholder="Written back when the certificate is parsed"
              onChange={(event) => onChange({ ...item, result: event.target.value })}
            />
          </Field>
        </>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="cro-field">
      {label}
      {children}
    </label>
  );
}

function toggleRoute(routes: PurificationRoute[], route: PurificationRoute, on: boolean): PurificationRoute[] {
  return on ? [...routes, route] : routes.filter((item) => item !== route);
}
