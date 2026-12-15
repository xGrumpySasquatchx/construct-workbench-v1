import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export type PanelSize = 'folded' | 'normal' | 'expanded';

type SizeSetter = (size: PanelSize | ((current: PanelSize) => PanelSize)) => void;

type GroupMember = {
  size: PanelSize;
  setSize: SizeSetter;
};

type SideDockGroupApi = {
  register: (id: string, member: GroupMember) => () => void;
  expand: (id: string) => void;
  contract: (id: string) => void;
};

const SideDockGroupContext = createContext<SideDockGroupApi | null>(null);

/** Coordinates Expand so one right panel fills the column (siblings fold), matching Process Matrix. */
export function SideDockGroup({ children }: { children: ReactNode }) {
  const membersRef = useRef(new Map<string, GroupMember>());
  const autoFoldedRef = useRef(new Set<string>());
  const expandedIdRef = useRef<string | null>(null);

  const foldSiblings = useCallback((id: string) => {
    // Keep previously auto-folded siblings across Expand takeover so Contract
    // can restore every panel that Expand folded (not only the last owner).
    const next = new Set<string>();
    for (const [otherId, other] of membersRef.current) {
      if (otherId === id) continue;
      if (other.size !== 'folded' || autoFoldedRef.current.has(otherId)) {
        next.add(otherId);
        if (other.size !== 'folded') {
          membersRef.current.set(otherId, { ...other, size: 'folded' });
          other.setSize('folded');
        }
      }
    }
    autoFoldedRef.current = next;
  }, []);

  const register = useCallback((id: string, member: GroupMember) => {
    membersRef.current.set(id, member);

    // Persist can restore more than one panel as expanded; keep a single owner.
    if (member.size === 'expanded') {
      if (expandedIdRef.current && expandedIdRef.current !== id) {
        member.setSize('normal');
      } else if (expandedIdRef.current !== id) {
        expandedIdRef.current = id;
        foldSiblings(id);
      }
    }

    return () => {
      // Keep autoFoldedRef / expandedId across size-driven re-registration so Contract
      // can restore siblings. Stale ids no-op when members are missing.
      membersRef.current.delete(id);
    };
  }, [foldSiblings]);

  const expand = useCallback((id: string) => {
    const member = membersRef.current.get(id);
    if (!member) return;
    if (member.size === 'expanded') return;

    // Match Process Matrix: folded → normal when nothing else is expanded.
    // If another panel already owns the column, one Expand takes over.
    if (member.size === 'folded' && !expandedIdRef.current) {
      membersRef.current.set(id, { ...member, size: 'normal' });
      member.setSize('normal');
      return;
    }

    foldSiblings(id);
    expandedIdRef.current = id;
    membersRef.current.set(id, { ...member, size: 'expanded' });
    member.setSize('expanded');
  }, [foldSiblings]);

  const contract = useCallback((id: string) => {
    const member = membersRef.current.get(id);
    if (!member) return;
    if (member.size === 'expanded') {
      membersRef.current.set(id, { ...member, size: 'normal' });
      member.setSize('normal');
      for (const otherId of autoFoldedRef.current) {
        const other = membersRef.current.get(otherId);
        if (!other) continue;
        membersRef.current.set(otherId, { ...other, size: 'normal' });
        other.setSize('normal');
      }
      autoFoldedRef.current.clear();
      expandedIdRef.current = null;
      return;
    }
    if (member.size === 'normal') {
      membersRef.current.set(id, { ...member, size: 'folded' });
      member.setSize('folded');
    }
  }, []);

  return (
    <SideDockGroupContext.Provider value={{ register, expand, contract }}>
      <div className="side-dock-group">{children}</div>
    </SideDockGroupContext.Provider>
  );
}

function copyDocumentStyles(source: Document, target: Document) {
  const theme = source.documentElement.getAttribute('data-theme');
  if (theme) target.documentElement.setAttribute('data-theme', theme);
  else target.documentElement.removeAttribute('data-theme');

  const seen = new Set<string>();
  for (const node of source.head.querySelectorAll('link[rel="stylesheet"], style')) {
    const clone = node.cloneNode(true) as HTMLElement;
    const key =
      clone.tagName === 'LINK'
        ? `link:${(clone as HTMLLinkElement).href}`
        : `style:${clone.textContent?.slice(0, 120) ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    target.head.appendChild(clone);
  }

  for (const sheet of Array.from(source.styleSheets)) {
    const href = sheet.href;
    if (href) {
      if (seen.has(`link:${href}`)) continue;
      const link = target.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      target.head.appendChild(link);
      seen.add(`link:${href}`);
      continue;
    }
    try {
      const css = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      if (!css) continue;
      const key = `style:${css.slice(0, 120)}`;
      if (seen.has(key)) continue;
      const style = target.createElement('style');
      style.textContent = css;
      target.head.appendChild(style);
      seen.add(key);
    } catch {
      /* cross-origin sheet without a usable href */
    }
  }
}

function loadSize(key: string, fallback: PanelSize = 'normal'): PanelSize {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'folded' || raw === 'normal' || raw === 'expanded') return raw;
  } catch {
    /* private mode */
  }
  return fallback;
}

export function useDockablePanel(opts: {
  id: string;
  title: string;
  storageKey: string;
  popoutName: string;
  width?: number;
  height?: number;
}) {
  const group = useContext(SideDockGroupContext);
  const [size, setSize] = useState<PanelSize>(() => loadSize(opts.storageKey));
  const [popped, setPopped] = useState(false);
  const [popMount, setPopMount] = useState<HTMLElement | null>(null);
  const popWindowRef = useRef<Window | null>(null);

  const open = size !== 'folded';
  const expanded = size === 'expanded';

  useEffect(() => {
    try {
      localStorage.setItem(opts.storageKey, size);
    } catch {
      /* private mode or quota */
    }
  }, [opts.storageKey, size]);

  useEffect(() => {
    if (!group) return;
    return group.register(opts.id, { size, setSize });
  }, [group, opts.id, size]);

  useEffect(() => {
    return () => {
      const win = popWindowRef.current;
      if (win && !win.closed) win.close();
      popWindowRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!popped) return;
    const id = window.setInterval(() => {
      const win = popWindowRef.current;
      if (!win || win.closed) {
        popWindowRef.current = null;
        setPopMount(null);
        setPopped(false);
      }
    }, 400);
    return () => window.clearInterval(id);
  }, [popped]);

  const expand = useCallback(() => {
    if (group) {
      group.expand(opts.id);
      return;
    }
    setSize((current) => (current === 'folded' ? 'normal' : 'expanded'));
  }, [group, opts.id]);

  const contract = useCallback(() => {
    if (group) {
      group.contract(opts.id);
      return;
    }
    setSize((current) => (current === 'expanded' ? 'normal' : 'folded'));
  }, [group, opts.id]);

  const dockBack = useCallback(() => {
    const win = popWindowRef.current;
    popWindowRef.current = null;
    setPopMount(null);
    setPopped(false);
    if (win && !win.closed) win.close();
  }, []);

  const popOut = useCallback(() => {
    const existing = popWindowRef.current;
    if (existing && !existing.closed) {
      existing.focus();
      return;
    }

    const win = window.open(
      '',
      opts.popoutName,
      `popup=yes,width=${opts.width ?? 960},height=${opts.height ?? 720},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`,
    );
    if (!win) return;

    win.document.open();
    win.document.write('<!doctype html><html><head><meta charset="UTF-8" /></head><body></body></html>');
    win.document.close();
    win.document.title = opts.title;
    copyDocumentStyles(document, win.document);
    win.document.body.style.margin = '0';
    win.document.body.style.background = 'var(--paper)';
    win.document.body.style.color = 'var(--ink)';
    win.document.body.style.overflow = 'hidden';
    win.document.body.style.height = '100%';
    win.document.documentElement.style.height = '100%';

    const mount = win.document.createElement('div');
    mount.id = `${opts.popoutName}-root`;
    mount.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;padding:8px;box-sizing:border-box;';
    win.document.body.appendChild(mount);

    popWindowRef.current = win;
    setPopMount(mount);
    setPopped(true);
    setSize((current) => (current === 'folded' ? 'normal' : current));
    win.focus();
  }, [opts.height, opts.popoutName, opts.title, opts.width]);

  return {
    id: opts.id,
    size,
    open,
    expanded,
    popped,
    popMount,
    expand,
    contract,
    popOut,
    dockBack,
    focusPop: () => popWindowRef.current?.focus(),
    setSize,
  };
}

export function DockableShell({
  title,
  ariaLabel,
  chrome,
  children,
  meta,
  className = '',
}: {
  title: string;
  ariaLabel?: string;
  chrome: ReturnType<typeof useDockablePanel>;
  children: ReactNode;
  meta?: ReactNode;
  className?: string;
}) {
  const { open, expanded, popped, popMount, expand, contract, popOut, dockBack, focusPop, setSize } = chrome;

  const panel = (
    <aside
      className={`panel basket side-dock${open || popped ? '' : ' is-collapsed'}${expanded && !popped ? ' is-expanded' : ''}${popped ? ' is-popped' : ''} ${className}`.trim()}
      aria-label={ariaLabel ?? title}
      aria-expanded={open || popped}
      data-side-dock={chrome.id}
    >
      <div
        className="panel-h"
        onClick={!open && !popped ? () => setSize('normal') : undefined}
        title={!open && !popped ? `Expand ${title}` : undefined}
      >
        <h2>{title}</h2>
        <div className="panel-h-act">
          {meta}
          {popped ? (
            <button className="btn sm" type="button" onClick={dockBack} title="Return this panel to the main window">
              Pop in
            </button>
          ) : (
            <>
              <button className="btn sm" type="button" onClick={popOut} title={`Open ${title} in its own window`}>
                Pop out
              </button>
              <button
                className="btn sm"
                type="button"
                disabled={expanded}
                onClick={(event) => {
                  event.stopPropagation();
                  expand();
                }}
                title={
                  chrome.size === 'folded'
                    ? `Expand ${title} to its normal size`
                    : `Expand ${title} to use most of the right column`
                }
              >
                Expand
              </button>
              <button
                className="btn sm"
                type="button"
                disabled={chrome.size === 'folded'}
                onClick={(event) => {
                  event.stopPropagation();
                  contract();
                }}
                title={
                  expanded ? `Contract ${title} to its normal size` : `Contract ${title} to the header`
                }
              >
                Contract
              </button>
            </>
          )}
        </div>
      </div>
      {open || popped ? <div className="side-dock-body">{children}</div> : null}
    </aside>
  );

  if (popped && popMount) {
    return (
      <>
        <aside className="panel basket side-dock is-away" aria-label={`${title} (popped out)`} data-side-dock={chrome.id}>
          <div className="panel-h">
            <h2>{title}</h2>
            <div className="panel-h-act">
              <span className="sm">Open in another window</span>
              <button className="btn sm" type="button" onClick={focusPop}>
                Focus
              </button>
              <button className="btn sm" type="button" onClick={dockBack}>
                Pop in
              </button>
            </div>
          </div>
        </aside>
        {createPortal(panel, popMount)}
      </>
    );
  }

  return panel;
}
