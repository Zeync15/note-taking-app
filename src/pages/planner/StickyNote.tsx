import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { planner, useStore } from '@/lib/stores';
import { HZ } from '@/lib/assets';
import type { Horizon, NoteItem } from '@/lib/types';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Dots, Plus } from '@/components/Icons';
import type { Period } from './periods';

/** Phone layout: the head gets ‹ › and a title that opens the jump sheet; a missing handler disables its button. */
export interface PhoneNav {
  onJump?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onNow?: () => void;
}

interface Props {
  h: Horizon;
  p: Period;
  isNow: boolean;
  under?: boolean;
  picker?: ReactNode; // the ▾ picker beside the title
  focusTitle?: boolean;
  phone?: PhoneNav;
}

/** Item text wraps, so each textarea grows to fit its lines. */
function fitText(t: HTMLTextAreaElement) {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 'px';
}

/** One sticky note: title, progress, a Keep-style checklist and its completed section. */
export const StickyNote = forwardRef<HTMLElement, Props>(function StickyNote({ h, p, isNow, under, picker, focusTitle, phone }, ref) {
  useStore(planner);
  const H = HZ[h];
  const n = planner.note(h, p.key);
  const items = planner.itemsOf(n?.id);
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const expanded = n?.completed_expanded ?? true;
  const bodyRef = useRef<HTMLDivElement>(null);
  const focusId = useRef<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  // ─── title ───
  const shownTitle = p.topic ? p.topic.title : n?.title || p.title;
  const [title, setTitle] = useState(shownTitle);
  useEffect(() => setTitle(shownTitle), [shownTitle]);
  const sub = p.topic ? p.sub : n?.title && h !== 'year' ? `${p.title}, ${p.sub}` : p.sub;
  const commitTitle = () => {
    const v = title.trim();
    if (p.topic) planner.renameTopic(p.topic.id, v);
    else {
      const next = v && v !== p.title ? v : null;
      if (next !== (n?.title ?? null)) planner.setTitle(h, p.key, next);
      setTitle(next ?? p.title);
    }
  };
  useEffect(() => {
    if (focusTitle && titleRef.current) {
      titleRef.current.focus();
      titleRef.current.select();
    }
  }, [focusTitle]);

  // ─── item heights follow their text and the note's width ───
  useLayoutEffect(() => {
    bodyRef.current?.querySelectorAll<HTMLTextAreaElement>('.text').forEach(fitText);
  });
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const ro = new ResizeObserver(() => body.querySelectorAll<HTMLTextAreaElement>('.text').forEach(fitText));
    ro.observe(body);
    return () => ro.disconnect();
  }, []);

  // ─── focus after creating or deleting an item ───
  useLayoutEffect(() => {
    const id = focusId.current;
    if (!id) return;
    focusId.current = null;
    const t = bodyRef.current?.querySelector<HTMLTextAreaElement>(`[data-id="${id}"] .text`);
    if (t) {
      t.focus();
      const len = t.value.length;
      try {
        t.setSelectionRange(len, len);
      } catch {
        /* not all inputs support selection */
      }
    }
  });

  // "+ List item" adds a real, empty row and puts the caret in it straight away
  // (inside the tap, so iPad Safari raises the keyboard).
  const addRow = () => {
    let id = '';
    flushSync(() => (id = planner.addItem(h, p.key, '').id));
    bodyRef.current?.querySelector<HTMLTextAreaElement>(`[data-id="${id}"] .text`)?.focus();
  };
  const filled = items.filter((i) => i.text.trim());
  const progress = filled.length ? `${filled.filter((i) => i.done).length} of ${filled.length} done` : '';

  // Phone: the add box pinned to the foot of the note; it keeps focus so several items go in in a row.
  const [draft, setDraft] = useState('');
  const revealId = useRef<string | null>(null);
  const addDraft = () => {
    const text = draft.trim();
    if (!text) return;
    revealId.current = planner.addItem(h, p.key, text).id;
    setDraft('');
  };
  useLayoutEffect(() => {
    const id = revealId.current;
    if (!id) return;
    revealId.current = null;
    bodyRef.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  });

  // ─── drag to reorder open items ───
  const [drag, setDrag] = useState<{ id: string; order: string[]; dy: number } | null>(null);
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const openOrder = drag ? drag.order.map((id) => open.find((i) => i.id === id)!).filter(Boolean) : open;

  function startDrag(ev: RPointerEvent, item: NoteItem) {
    ev.preventDefault();
    ev.stopPropagation();
    const li = rowRefs.current.get(item.id)!;
    const pid = ev.pointerId;
    try {
      li.setPointerCapture(pid);
    } catch {
      /* best effort */
    }
    let startY = ev.clientY;
    let order = open.map((i) => i.id);
    setDrag({ id: item.id, order, dy: 0 });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      const dy = e.clientY - startY;
      const idx = order.indexOf(item.id);
      const prev = rowRefs.current.get(order[idx - 1]);
      const next = rowRefs.current.get(order[idx + 1]);
      if (prev && dy < -prev.offsetHeight / 2) {
        order = [...order];
        [order[idx - 1], order[idx]] = [order[idx], order[idx - 1]];
        startY -= prev.offsetHeight;
      } else if (next && dy > next.offsetHeight / 2) {
        order = [...order];
        [order[idx + 1], order[idx]] = [order[idx], order[idx + 1]];
        startY += next.offsetHeight;
      }
      setDrag({ id: item.id, order, dy: e.clientY - startY });
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      li.removeEventListener('pointermove', move);
      li.removeEventListener('pointerup', up);
      li.removeEventListener('pointercancel', up);
      setDrag(null);
      const idx = order.indexOf(item.id);
      if (order.join() !== open.map((i) => i.id).join()) {
        const byId = (id?: string) => open.find((i) => i.id === id);
        planner.moveItem(item.id, byId(order[idx - 1]), byId(order[idx + 1]));
      }
    };
    li.addEventListener('pointermove', move);
    li.addEventListener('pointerup', up);
    li.addEventListener('pointercancel', up);
  }

  function row(item: NoteItem, isDone: boolean) {
    const dragging = drag?.id === item.id;
    return (
      <li
        key={item.id}
        ref={(el) => void (el ? rowRefs.current.set(item.id, el) : rowRefs.current.delete(item.id))}
        className={'item' + (dragging ? ' dragging' : '')}
        data-id={item.id}
        style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}
      >
        {!isDone && (
          <span className="handle" aria-hidden="true" onPointerDown={(e) => startDrag(e, item)}>
            <Dots />
          </span>
        )}
        <button type="button" className="chk" aria-label={(isDone ? 'Mark not done: ' : 'Mark done: ') + item.text} onClick={() => planner.toggleDone(item.id)}>
          <span className="box">{isDone && <Check size={13} strokeWidth={3.6} />}</span>
        </button>
        <textarea
          className="text"
          rows={1}
          value={item.text}
          aria-label="List item"
          enterKeyHint="next"
          onChange={(e) => planner.updateItem(item.id, { text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              focusId.current = planner.addItem(h, p.key, '', item).id;
            } else if (e.key === 'Backspace' && item.text === '') {
              e.preventDefault();
              const list = isDone ? done : open;
              const i = list.indexOf(item);
              planner.deleteItem(item.id);
              if (i > 0) focusId.current = list[i - 1].id;
            }
          }}
          onBlur={() => {
            // An item left empty is removed (after any Enter/Backspace handling).
            setTimeout(() => {
              const it = planner.itemsOf(item.note_id).find((x) => x.id === item.id);
              if (it && !it.text.trim() && document.activeElement?.closest('[data-id]')?.getAttribute('data-id') !== item.id) planner.deleteItem(item.id);
            }, 0);
          }}
        />
        <button type="button" className="del" aria-label={'Delete: ' + item.text} onClick={() => planner.deleteItem(item.id)}>
          ×
        </button>
      </li>
    );
  }

  return (
    <section ref={ref} className={'sticky' + (under ? ' under' : ' current')} style={{ background: H.note, '--ink': H.ink } as CSSProperties} aria-label={shownTitle}>
      <div className="strip" style={{ background: H.strip }} />
      {phone && (
        <div className="phone-head">
          <div className="title-row">
            <button type="button" className="title-btn" aria-label={`Choose ${h === 'long' ? 'goal' : h}: ${shownTitle}`} disabled={!phone.onJump} onClick={phone.onJump}>
              <span>{shownTitle}</span>
              <ChevronDown size={18} />
            </button>
            <button type="button" className="icon-btn" aria-label={`Previous ${h === 'long' ? 'goal' : h}`} disabled={!phone.onPrev} onClick={phone.onPrev}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" className="icon-btn" aria-label={`Next ${h === 'long' ? 'goal' : h}`} disabled={!phone.onNext} onClick={phone.onNext}>
              <ChevronRight size={22} />
            </button>
          </div>
          <div className="sub-row">
            <span className="sticky-sub">{sub}</span>
            {H.now &&
              (isNow ? (
                <span className="tag">{H.now}</span>
              ) : (
                <button type="button" className="go-now" onClick={phone.onNow}>
                  {H.now}
                </button>
              ))}
            <span className="progress">{progress}</span>
          </div>
        </div>
      )}
      <div className="sticky-body" ref={bodyRef}>
        {!phone && (
          <div className="sticky-head">
            <div className="sticky-titles">
              <div className="title-row">
                <input
                  ref={titleRef}
                  className="sticky-title"
                  aria-label="Note title"
                  enterKeyHint="done"
                  value={title}
                  size={Math.max(3, title.length)}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={commitTitle}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
                {picker}
                {isNow && H.now && <span className="tag">{H.now}</span>}
              </div>
              <span className="sticky-sub">{sub}</span>
            </div>
            <span className="progress">{progress}</span>
          </div>
        )}
        <ul className="items open">{openOrder.map((it) => row(it, false))}</ul>
        {!phone && (
          <button type="button" className="add-row" tabIndex={under ? -1 : undefined} onClick={addRow}>
            <Plus size={18} />
            <span>List item</span>
          </button>
        )}
        {phone && items.length === 0 && <p className="note-empty">Nothing on this note yet. Type below to add the first item.</p>}
        {done.length > 0 && (
          <>
            <div className="sep" />
            <button className="done-toggle" type="button" aria-expanded={expanded} onClick={() => planner.setExpanded(h, p.key, !expanded)}>
              <ChevronDown size={16} />
              <span>{done.length} completed</span>
            </button>
            {expanded && <ul className="items done-list">{done.map((it) => row(it, true))}</ul>}
          </>
        )}
      </div>
      {phone && (
        <div className="add-box">
          <input
            aria-label="Add an item"
            value={draft}
            placeholder={`Add to ${isNow && H.now ? H.now.toLowerCase() : p.title}`}
            enterKeyHint="done"
            autoComplete="off"
            tabIndex={under ? -1 : undefined}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addDraft();
              }
            }}
          />
          {/* pointerdown keeps the field focused, so the keyboard stays up between items */}
          <button type="button" className="add-btn" aria-label="Add item" tabIndex={under ? -1 : undefined} onPointerDown={(e) => e.preventDefault()} onClick={addDraft}>
            <Plus size={22} />
          </button>
        </div>
      )}
    </section>
  );
});
