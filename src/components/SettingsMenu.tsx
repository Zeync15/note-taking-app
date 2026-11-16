import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as api from '@/lib/api';
import { journal, useStore } from '@/lib/stores';
import { flushAll } from '@/lib/save';
import type { PaperStyle } from '@/lib/types';
import { More } from './Icons';

const PAPERS: { value: PaperStyle; label: string }[] = [
  { value: 'lined', label: 'Lined' },
  { value: 'grid', label: 'Grid' },
  { value: 'dotted', label: 'Dotted' },
  { value: 'blank', label: 'Blank' },
];

/**
 * A popover anchored to a trigger; closes on outside tap or Escape. It renders
 * into <body> so rotated notes and scrolling tab columns cannot clip it.
 */
export function Popover({ trigger, label, children, align = 'right' }: { trigger: ReactNode; label: string; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const open = !!pos;
  const close = () => setPos(null);

  const toggle = () => {
    if (open) return close();
    const r = btnRef.current!.getBoundingClientRect();
    const top = Math.min(r.bottom + 6, window.innerHeight - 120);
    setPos(align === 'right' ? { top, right: Math.max(8, window.innerWidth - r.right) } : { top, left: Math.max(8, r.left) });
  };

  // Right-aligned to its button, a wide popover (the 308 calendar on a phone) can run past the left
  // edge; once it has a width, pin it 8 from the left instead.
  useLayoutEffect(() => {
    if (!pos || pos.left !== undefined || !popRef.current) return;
    if (popRef.current.getBoundingClientRect().left < 8) setPos({ top: pos.top, left: 8 });
  }, [pos]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button ref={btnRef} className="icon-btn" type="button" aria-label={label} aria-expanded={open} onClick={toggle}>
        {trigger}
      </button>
      {pos &&
        createPortal(
          <div ref={popRef} className="popover" role="dialog" aria-label={label} style={pos}>
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}

async function downloadExport() {
  flushAll();
  const data = await api.exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `notebook-export-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** The ⋯ menu: paper style, export, sign out. */
export function SettingsMenu({ paper = false }: { paper?: boolean }) {
  useStore(journal);
  return (
    <Popover trigger={<More />} label="Settings">
      {(close) => (
        <div className="menu">
          {paper && (
            <>
              <div className="menu-label">Paper</div>
              <div className="seg" role="radiogroup" aria-label="Paper style">
                {PAPERS.map((p) => (
                  <button key={p.value} type="button" role="radio" aria-checked={journal.settings.paper_style === p.value} onClick={() => journal.setPaperStyle(p.value)}>
                    <span className={'paper-swatch ' + p.value} />
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="menu-sep" />
            </>
          )}
          <button className="menu-item" type="button" onClick={() => void downloadExport().then(close)}>
            Export all data (JSON)
          </button>
          {!api.isLocalMode && (
            <button className="menu-item" type="button" onClick={() => { flushAll(); void api.signOut(); }}>
              Sign out
            </button>
          )}
          {api.isLocalMode && <p className="menu-note">Local mode: data is kept in this browser only.</p>}
        </div>
      )}
    </Popover>
  );
}
