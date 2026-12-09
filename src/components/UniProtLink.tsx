import { reactomeEntryUrl, uniProtEntryUrl } from '../model/proteins';
import type { ReactomeAccession } from '../model/types';

/** The accession opens its UniProt entry when the text is an accession. */
export function UniProtLink({ accession }: { accession: string }) {
  const id = accession.trim();
  const href = uniProtEntryUrl(id);
  if (!href) return id ? <>{id}</> : null;
  return (
    <a className="uniprot-link" href={href} target="_blank" rel="noreferrer">
      {id}
    </a>
  );
}

/** The Reactome id opens that entry when it is a stable id such as R-HSA-198175. */
export function ReactomeLink({ id }: { id: string }) {
  const stable = id.trim();
  const href = reactomeEntryUrl(stable);
  if (!href) return stable ? <>{stable}</> : null;
  return (
    <a className="uniprot-link" href={href} target="_blank" rel="noreferrer">
      {stable.toUpperCase()}
    </a>
  );
}

/** UniProt and, when Reactome has a reference entity, that accession too. */
export function AccessionLinks({
  accession,
  reactome,
}: {
  accession: string;
  reactome?: ReactomeAccession | null;
}) {
  const uniProt = uniProtEntryUrl(accession);
  const reactomeId = reactome && reactomeEntryUrl(reactome.id) ? reactome : null;
  if (!uniProt && !reactomeId) return null;
  return (
    <span className="accession-links">
      {uniProt ? (
        <span>
          <span className="accession-label">UniProt</span> <UniProtLink accession={accession} />
        </span>
      ) : null}
      {reactomeId ? (
        <span>
          <span className="accession-label">Reactome</span> <ReactomeLink id={reactomeId.id} />
        </span>
      ) : null}
    </span>
  );
}

/** Split a joined detail line so each UniProt accession can be its own link. */
export function linkedDetail(detail: string) {
  return detail.split(' · ').map((part, index) => ({
    key: `${index}:${part}`,
    text: part,
    href: uniProtEntryUrl(part),
  }));
}
