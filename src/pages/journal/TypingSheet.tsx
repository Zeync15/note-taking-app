import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { journal, useStore } from '@/lib/stores';
import { bandDate, parseYmd } from '@/lib/dates';
import type { Stroke } from '@/lib/types';
import { INK_BOX } from './ink';
import { InkSnapshot } from './InkCanvas';

/** Ruled lines per unit of ink y: y counts half the page width × INK_BOX, a line is 80 / 1060 of the page width. */
const LINES_PER_Y = (INK_BOX * 1060) / 160;

/**
 * The ruled line a day's typed words start on: the first, or one line clear under the lowest Pencil ink
 * (a little of a stroke dipping under its rule, as descenders do, still counts as that line).
 */
export function typedStartLine(strokes: Stroke[]) {
  let lowest = -1;
  for (const s of strokes) for (const p of s.points) lowest = Math.max(lowest, p[1]);
  return lowest < 0 ? 0 : Math.max(0, Math.ceil(lowest * LINES_PER_Y - 0.35)) + 1;
}

export interface TypingHandle {
  /** Bring up the keyboard on a day, with the caret where `at` was tapped on the page (or at the end). */
  open(day: string, at?: { x: number; y: number; area: HTMLElement }): void;
}

const COMMIT_MS = 400; // typing reaches the store (and from there the debounced save) this long after the last key

/**
 * Typing on the iPhone (decided 8 December 2026; canvas proposal 5). A tap on the paper brings up the keyboard and
 * this sheet: the same page, at the same place, its band one row (the date and Done) and its paper ending 16 above the
 * keyboard, so the line being typed never hides. It lies over the book rather than resizing it (page-flip would
 * rebuild the book and drop the keyboard), and it stays mounted, hidden, so a tap can focus its text box at once,
 * as iOS needs for the keyboard to come up. Done, or anything that takes the focus away, puts the keyboard away.
 */
export function TypingSheet({
  ref,
  today,
  pageRect,
  onClose,
}: {
  ref: Ref<TypingHandle>;
  today: string;
  pageRect: () => DOMRect | null;
  onClose: (day: string, scrollTop: number) => void;
}) {
  useStore(journal);
  const [day, setDay] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ day, text });
  latest.current = { day, text };

  // where the page sits: the book's own page as it was when the tap opened the sheet (the book never moves for the
  // keyboard), cut off 16 above the keyboard, at the foot of the visible part of the screen
  const pageAt = useRef<DOMRect | null>(null);
  const place = () => {
    const r = pageAt.current;
    if (!r) return;
    const vv = window.visualViewport;
    const vh = vv ? vv.height : window.innerHeight;
    const off = vv ? vv.offsetTop : 0;
    setBox({ left: r.left, top: off + r.top, width: r.width, height: Math.max(120, Math.min(r.height, vh - r.top - 16)) });
  };

  useEffect(() => {
    if (!day) return;
    const vv = window.visualViewport;
    place();
    vv?.addEventListener('resize', place);
    vv?.addEventListener('scroll', place);
    window.addEventListener('resize', place);
    return () => {
      vv?.removeEventListener('resize', place);
      vv?.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  // typing reaches the store shortly after each pause (every key would redraw every page of the book)
  useEffect(() => {
    if (!day) return;
    const t = setTimeout(() => journal.setText(day, text), COMMIT_MS);
    return () => clearTimeout(t);
  }, [day, text]);
  // and at once when the journal goes
  useEffect(() => () => {
    const { day: d, text: t } = latest.current;
    if (d) journal.setText(d, t);
  }, []);

  // the text box grows with its words and fills the paper at least, so the page scrolls rather than the box,
  // and a tap anywhere on the paper lands in it
  const fit = () => {
    const ta = taRef.current;
    const sc = scrollRef.current;
    if (!ta || !sc) return;
    ta.style.height = 'auto';
    ta.style.height = Math.max(ta.scrollHeight, sc.clientHeight) + 'px';
  };
  useLayoutEffect(fit, [text, day, box?.width, box?.height]);

  useImperativeHandle(ref, () => ({
    open(d, at) {
      if (latest.current.day) return;
      const e = journal.get(d);
      let offset = e.text.length;
      let y = 0;
      if (at) {
        // the caret goes where the finger landed on the typed words; below them, at the end
        const typed = at.area.querySelector<HTMLElement>('.typed');
        if (typed) {
          const top = typed.getBoundingClientRect().top;
          y = at.y - top;
          // for this one look the words lie on top of the ink layer and take the hit
          typed.style.pointerEvents = 'auto';
          typed.style.zIndex = '5';
          const range = document.caretRangeFromPoint?.(at.x, at.y);
          typed.style.pointerEvents = '';
          typed.style.zIndex = '';
          const node = typed.firstChild;
          if (range && node && node.nodeType === Node.TEXT_NODE && range.startContainer === node) offset = range.startOffset;
        }
      }
      const r = pageRect();
      pageAt.current = r;
      flushSync(() => {
        setDay(d);
        setText(e.text);
        if (r) setBox({ left: r.left, top: r.top, width: r.width, height: r.height });
      });
      const ta = taRef.current!;
      const sc = scrollRef.current!;
      fit();
      // keep the tapped line near the top, so it is still in view once the keyboard is up
      sc.scrollTop = Math.max(0, y - 2 * (parseFloat(getComputedStyle(ta).lineHeight) || 28));
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(offset, offset);
    },
  }));

  const close = () => {
    const d = latest.current.day;
    if (!d) return;
    journal.setText(d, latest.current.text);
    onClose(d, scrollRef.current?.scrollTop ?? 0);
    flushSync(() => setDay(null));
    taRef.current?.blur();
  };

  const e = day ? journal.get(day) : null;
  const d = day ? parseYmd(day) : null;
  const start = e ? typedStartLine(e.strokes) : 0;
  const inkH = e && e.strokes.length && box ? Math.ceil(Math.max(...e.strokes.flatMap((s) => s.points.map((p) => p[1]))) * (box.width / 2) * INK_BOX) + 40 : 0;

  return (
    <div className={'typing-sheet' + (day ? ' open' : '')} aria-hidden={!day}>
      <div className="ts-page" style={box ?? { left: 16, top: 78, width: 0, height: 0 }}>
        <div className="ts-band">
          <div className="band-date">
            <span className="date">{d ? bandDate(d) : ''}</span>
            {day === today && <span className="tag">Today</span>}
          </div>
          <button type="button" className="ts-done" tabIndex={day ? 0 : -1} onPointerDown={(ev) => ev.preventDefault()} onClick={close}>
            Done
          </button>
        </div>
        <div ref={scrollRef} className={'ts-writing paper-' + journal.settings.paper_style}>
          <div className="ts-content">
            {inkH > 0 && day && (
              <div className="ts-ink" style={{ height: inkH }} aria-hidden="true">
                <InkSnapshot day={day} sy={0} />
              </div>
            )}
            <textarea
              ref={taRef}
              className="typed"
              style={{ '--start': start } as CSSProperties}
              aria-label={d ? `${bandDate(d)}, journal` : 'Journal'}
              tabIndex={day ? 0 : -1}
              value={text}
              spellCheck
              onChange={(ev) => setText(ev.target.value)}
              onBlur={close}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
