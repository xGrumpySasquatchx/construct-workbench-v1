import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export type PanelSize = 'folded' | 'normal';

type SizeSetter = (size: PanelSize | ((current: PanelSize) => PanelSize)) => void;

type GroupMember = {
  size: PanelSize;
  setSize: SizeSetter;
};

type SideDockGroupApi = {
  register: (id: string, member: GroupMember) => () => void;
  flexFor: (id: string) => number;
  startEdgeResize: (id: string, edge: 'top' | 'bottom', event: ReactPointerEvent<HTMLButtonElement>) => void;
  resetFlex: (id?: string) => void;
};

const SideDockGroupContext = createContext<SideDockGroupApi | null>(null);

const FLEX_KEY = 'construct-workbench-v1-side-dock-flex';
const DEFAULT_FLEX = 1;
const MIN_FLEX = 0.28;

function loadFlexMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(FLEX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const next: Record<string, number> = {};
    for (const [id, value] of Object.entries(parsed)) {
      const n = Number(value);
      if (Number.isFinite(n) && n >= MIN_FLEX) next[id] = n;
    }
    return next;
  } catch {
    return {};
  }
}

function openSibling(
  el: HTMLElement,
  direction: 'previousElementSibling' | 'nextElementSibling',
): HTMLElement | null {
  let node: Element | null = el[direction];
  while (node) {
    if (
      node instanceof HTMLElement &&
      node.classList.contains('side-dock') &&
      !node.classList.contains('is-collapsed') &&
      !node.classList.contains('is-away')
    ) {
      return node;
    }
    node = node[direction];
  }
  return null;
}

/** Shares flex weights across right-stack panels and owns edge drag-resize. */
export function SideDockGroup({ children }: { children: ReactNode }) {
  const membersRef = useRef(new Map<string, GroupMember>());
  const [flexMap, setFlexMap] = useState<Record<string, number>>(loadFlexMap);

  useEffect(() => {
    try {
      localStorage.setItem(FLEX_KEY, JSON.stringify(flexMap));
    } catch {
      /* private mode or quota */
    }
  }, [flexMap]);

  const register = useCallback((id: string, member: GroupMember) => {
    membersRef.current.set(id, member);
    return () => {
      membersRef.current.delete(id);
    };
  }, []);

  const flexFor = useCallback(
    (id: string) => {
      const value = flexMap[id];
      return Number.isFinite(value) && (value as number) >= MIN_FLEX ? (value as number) : DEFAULT_FLEX;
    },
    [flexMap],
  );

  const resetFlex = useCallback((id?: string) => {
    setFlexMap((prev) => {
      if (!id) return {};
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const startEdgeResize = useCallback(
    (_id: string, edge: 'top' | 'bottom', event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();

      const panel = event.currentTarget.closest('.side-dock');
      if (!(panel instanceof HTMLElement)) return;

      const neighbor =
        edge === 'bottom'
          ? openSibling(panel, 'nextElementSibling')
          : openSibling(panel, 'previousElementSibling');
      if (!neighbor) return;

      const neighborId = neighbor.getAttribute('data-side-dock');
      if (!neighborId) return;

      const upper = edge === 'bottom' ? panel : neighbor;
      const lower = edge === 'bottom' ? neighbor : panel;
      const upperId = upper.getAttribute('data-side-dock');
      const lowerId = lower.getAttribute('data-side-dock');
      if (!upperId || !lowerId) return;

      const startY = event.clientY;
      const startUpper = flexFor(upperId);
      const startLower = flexFor(lowerId);
      const pair = startUpper + startLower;
      const upperH = upper.getBoundingClientRect().height;
      const lowerH = lower.getBoundingClientRect().height;
      const pairPx = Math.max(1, upperH + lowerH);
      const minPx = 72;

      const prevCursor = document.body.style.cursor;
      const prevSelect = document.body.style.userSelect;
      document.body.style.cursor = 'row-resize';
      document.body.style.userSelect = 'none';

      const move = (ev: PointerEvent) => {
        const dy = ev.clientY - startY;
        const nextUpperPx = Math.min(pairPx - minPx, Math.max(minPx, upperH + dy));
        const nextLowerPx = pairPx - nextUpperPx;
        const nextUpper = Math.max(MIN_FLEX, (nextUpperPx / pairPx) * pair);
        const nextLower = Math.max(MIN_FLEX, (nextLowerPx / pairPx) * pair);
        const scale = pair / (nextUpper + nextLower);
        setFlexMap((prev) => ({
          ...prev,
          [upperId]: nextUpper * scale,
          [lowerId]: nextLower * scale,
        }));
      };

      const up = () => {
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevSelect;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    [flexFor],
  );

  return (
    <SideDockGroupContext.Provider value={{ register, flexFor, startEdgeResize, resetFlex }}>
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
    if (raw === 'folded') return 'folded';
    if (raw === 'normal' || raw === 'expanded') return 'normal';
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
  const flex = group && open && !popped ? group.flexFor(opts.id) : DEFAULT_FLEX;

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
    flex,
    popped,
    popMount,
    popOut,
    dockBack,
    focusPop: () => popWindowRef.current?.focus(),
    setSize,
    startEdgeResize: group?.startEdgeResize,
    resetFlex: group?.resetFlex,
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
  const { open, flex, popped, popMount, popOut, dockBack, focusPop, setSize, startEdgeResize, resetFlex } =
    chrome;

  const panel = (
    <aside
      className={`panel basket side-dock${open || popped ? '' : ' is-collapsed'}${popped ? ' is-popped' : ''} ${className}`.trim()}
      aria-label={ariaLabel ?? title}
      aria-expanded={open || popped}
      data-side-dock={chrome.id}
      style={!popped && open ? { flexGrow: flex, flexShrink: 1, flexBasis: 0 } : undefined}
    >
      {open && !popped && startEdgeResize ? (
        <>
          <button
            type="button"
            className="side-dock-edge side-dock-edge-top"
            aria-label={`Resize ${title} from the top edge`}
            title="Drag to resize. Double-click to reset."
            onPointerDown={(event) => startEdgeResize(chrome.id, 'top', event)}
            onDoubleClick={() => resetFlex?.()}
          />
          <button
            type="button"
            className="side-dock-edge side-dock-edge-bottom"
            aria-label={`Resize ${title} from the bottom edge`}
            title="Drag to resize. Double-click to reset."
            onPointerDown={(event) => startEdgeResize(chrome.id, 'bottom', event)}
            onDoubleClick={() => resetFlex?.()}
          />
        </>
      ) : null}
      <div
        className="panel-h"
        onClick={!open && !popped ? () => setSize('normal') : undefined}
        title={!open && !popped ? `Open ${title}` : undefined}
      >
        <h2>{title}</h2>
        <div className="panel-h-act">
          {meta}
          {popped ? (
            <button className="btn sm" type="button" onClick={dockBack} title="Return this panel to the main window">
              Pop in
            </button>
          ) : (
            <button className="btn sm" type="button" onClick={popOut} title={`Open ${title} in its own window`}>
              Pop out
            </button>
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
