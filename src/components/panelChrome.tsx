import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export type PanelSize = 'folded' | 'normal' | 'expanded';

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
  title: string;
  storageKey: string;
  popoutName: string;
  width?: number;
  height?: number;
}) {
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
    setSize((current) => (current === 'folded' ? 'normal' : 'expanded'));
  }, []);

  const contract = useCallback(() => {
    setSize((current) => (current === 'expanded' ? 'normal' : 'folded'));
  }, []);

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
      style={
        {
          ...(expanded && !popped ? ({ '--side-dock-flex': '2.4' } as CSSProperties) : null),
        } as CSSProperties
      }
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
                    : `Expand ${title} to fill more of the window`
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
        <aside className="panel basket side-dock is-away" aria-label={`${title} (popped out)`}>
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
