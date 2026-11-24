import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useLocation, useParams } from 'react-router';
import { useGo } from '@/lib/nav';
import { planner, useStore } from '@/lib/stores';
import { flushAll } from '@/lib/save';
import { usePhone, usePortrait } from '@/lib/viewport';
import { useScrollIndicator } from '@/lib/scroll';
import { useCoverMove } from '@/lib/shelfMove';
import type { GoalTopic, NoteItem } from '@/lib/types';
import { Popover } from '@/components/SettingsMenu';
import { Check, ChevronDown, Close, Dots, More, Plus, Route } from '@/components/Icons';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const goalKey = (g: GoalTopic) => 'l-' + g.id;
const titleOf = (g: GoalTopic) => g.title.trim() || 'Untitled goal';

/** "3 of 7 steps done", "4 to do · 12 done", "No items yet". */
function progress(g: GoalTopic, items: NoteItem[]) {
  const n = items.length;
  const d = items.filter((i) => i.done).length;
  if (!n) return 'No items yet';
  if (g.kind === 'steps') return d === n ? (n === 1 ? 'Reached · its step is done' : `Reached · all ${n} steps done`) : `${d} of ${n} step${n === 1 ? '' : 's'} done`;
  return d === n ? (n === 1 ? 'Done' : `All ${n} done`) : `${n - d} to do · ${d} done`;
}

const reached = (items: NoteItem[]) => items.length > 0 && items.every((i) => i.done);

function started(g: GoalTopic) {
  if (!g.created_at) return '';
  const d = new Date(g.created_at);
  return ` · started ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** The trail: one stop per step, filled when done; the flag turns red when every step is done. */
function Trail({ items, big }: { items: NoteItem[]; big?: boolean }) {
  return (
    <span className={'trail' + (big ? ' big' : '')} aria-hidden="true">
      <span className="trail-line">
        {items.map((i) => (
          <span key={i.id} className={'stop' + (i.done ? ' done' : '')} />
        ))}
      </span>
      <svg className="flag" viewBox="0 0 18 20">
        <line x1="3" y1="2" x2="3" y2="19" stroke="#3B2E22" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M3 2L16 6.5L3 11Z" fill={reached(items) ? '#C8392F' : '#C9B394'} />
      </svg>
    </span>
  );
}

/** Grow a one-row textarea to fit its text. */
function fit(t: HTMLTextAreaElement | null) {
  if (!t) return;
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 'px';
}

/**
 * Long term goals: as many goals as you like, each a title and its items. A goal is a checklist
 * (order does not matter; done items fold under "N done") or a path of steps (in order, with the trail).
 * The iPhone and the iPad upright show the list or one goal; sideways (and a desktop window) shows both.
 * No back button and no system back (the app never stacks screens): the X on the list closes to the Library,
 * the X on a goal goes back to the list (sideways, where both show, it closes to the Library).
 */
export default function Goals() {
  useStore(planner);
  const navigate = useGo();
  const { id } = useParams();
  const portrait = usePortrait();
  const phone = usePhone();
  const both = !portrait && !phone;
  const goals = planner.topics;
  const selected = goals.find((g) => g.id === id) ?? (both ? goals[0] : undefined);
  const [draft, setDraft] = useState('');
  const cardsRef = useScrollIndicator<HTMLDivElement>('desk');
  // Opened from the Library, the cover grows and swings open onto this screen; the X plays it backwards.
  const screenRef = useRef<HTMLDivElement>(null);
  const cover = useCoverMove(screenRef, !!(useLocation().state as { animate?: boolean } | null)?.animate);
  const leave = () => cover.close((moved) => navigate('/', moved ? undefined : { back: 'goals' }));

  useEffect(() => () => flushAll(), []);

  // Every move replaces the screen (see useGo): the X, not the system back, leaves a goal or the notebook.
  const open = (g: GoalTopic) => navigate('/goals/' + g.id);

  const addGoal = () => {
    const t = draft.trim();
    if (!t) return;
    setDraft('');
    open(planner.addGoal(t));
  };

  return (
    <>
    {cover.layer}
    <div ref={screenRef} className={'app goals' + (both ? ' both' : '') + (portrait && !phone ? ' tall' : '') + (cover.moving ? ' moving-screen' : '')}>
      <h1 className="sr-only">Long term goals</h1>
      <main className="goals-main">
        {(both || !selected) && (
          <section className="goal-list" aria-label="Your goals">
            {/* The X closes the notebook. Sideways it sits on the goal beside the list instead, unless there is no goal yet. */}
            {(!both || !selected) && (
              <div className="goal-list-top">
                <button className="icon-btn" type="button" aria-label="Close long term goals" onClick={leave}>
                  <Close size={22} strokeWidth={2.2} />
                </button>
              </div>
            )}
            <div className="goal-cards" ref={cardsRef}>
              {goals.map((g) => {
                const items = planner.goalItems(g.id);
                const left = items.filter((i) => !i.done).map((i) => i.text.trim()).filter(Boolean);
                const sel = both && g.id === selected?.id;
                return (
                  <button key={g.id} type="button" className={'goal-card' + (sel ? ' sel' : '')} aria-current={sel ? 'true' : undefined} onClick={() => open(g)}>
                    <span className="gc-title">{titleOf(g)}</span>
                    <span className="gc-sub">{progress(g, items)}</span>
                    {g.kind === 'steps' ? (
                      <Trail items={items} />
                    ) : (
                      <span className="gc-preview">{left.join(' · ') || (items.length ? 'Everything is done' : 'Nothing added yet')}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="goal-new">
              <label className="sr-only" htmlFor="goal-new">
                New goal
              </label>
              <input id="goal-new" type="text" value={draft} placeholder="New goal" enterKeyHint="done" autoComplete="off" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addGoal()} />
              <button type="button" className="goal-new-btn" aria-label="Add goal" onClick={addGoal}>
                <Plus strokeWidth={2.4} />
              </button>
            </div>
          </section>
        )}
        {selected && (
          <GoalPage
            key={selected.id}
            g={selected}
            onDeleted={() => navigate('/goals')}
            onClose={() => (both ? leave() : navigate('/goals'))}
            closeLabel={both ? 'Close long term goals' : 'Back to your goals'}
          />
        )}
      </main>
    </div>
    </>
  );
}

/** One goal. Its X (after the ⋯) goes back to the list, or closes the notebook where the list shows beside it. */
function GoalPage({ g, onDeleted, onClose, closeLabel }: { g: GoalTopic; onDeleted: () => void; onClose: () => void; closeLabel: string }) {
  const key = goalKey(g);
  const items = planner.goalItems(g.id);
  const steps = g.kind === 'steps';
  const note = planner.note('long', key);
  const doneOpen = note?.completed_expanded ?? true;
  const [draft, setDraft] = useState('');
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const bodyRef = useScrollIndicator<HTMLDivElement>('paper');

  const open = items.filter((i) => !i.done);
  const ticked = (i: NoteItem) => (i.done_at ? Date.parse(i.done_at) : -Infinity);
  const done = items.filter((i) => i.done).sort((a, b) => ticked(a) - ticked(b) || a.sort - b.sort);
  const nextStep = steps ? open[0]?.id : undefined;

  // ─── drag to reorder: every step on a path, the open items on a checklist ───
  const movable = steps ? items : open;
  const [drag, setDrag] = useState<{ id: string; order: string[]; dy: number } | null>(null);
  const ordered = (list: NoteItem[]) => (drag ? drag.order.map((id) => list.find((i) => i.id === id)!).filter(Boolean) : list);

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
    let order = movable.map((i) => i.id);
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
      if (order.join() !== movable.map((i) => i.id).join()) {
        const byId = (id?: string) => movable.find((i) => i.id === id);
        planner.moveItem(item.id, byId(order[idx - 1]), byId(order[idx + 1]));
      }
    };
    li.addEventListener('pointermove', move);
    li.addEventListener('pointerup', up);
    li.addEventListener('pointercancel', up);
  }

  const row = (item: NoteItem, canMove: boolean) => {
    const dragging = drag?.id === item.id;
    return (
      <li
        key={item.id}
        ref={(el) => void (el ? rowRefs.current.set(item.id, el) : rowRefs.current.delete(item.id))}
        className={'gi' + (item.done ? ' done' : '') + (item.id === nextStep ? ' next' : '') + (dragging ? ' dragging' : '') + (canMove ? '' : ' unmoved')}
        style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}
      >
        {canMove && (
          <span className="handle" aria-hidden="true" onPointerDown={(e) => startDrag(e, item)}>
            <Dots fill="#A8977F" />
          </span>
        )}
        <button type="button" className="gi-chk" aria-label={(item.done ? 'Mark not done: ' : 'Mark done: ') + item.text} aria-pressed={item.done} onClick={() => planner.toggleGoalItem(item.id)}>
          <span className="circle">{item.done && <Check size={13} strokeWidth={3.4} />}</span>
        </button>
        <textarea className="gi-text" rows={1} value={item.text} aria-label={steps ? 'Step' : 'Item'} ref={fit} onChange={(e) => (fit(e.target), planner.updateItem(item.id, { text: e.target.value }))} />
        <button type="button" className="gi-del" aria-label={'Delete: ' + item.text} onClick={() => planner.deleteItem(item.id)}>
          ×
        </button>
      </li>
    );
  };

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    planner.addItem('long', key, t);
    setDraft('');
  };
  const addLabel = steps ? 'Add a step' : 'Add an item';

  return (
    <section className="goal-page" aria-label={titleOf(g)}>
      <div className="goal-band">
        <div className="goal-head">
          <label className="sr-only" htmlFor="goal-title">
            Goal
          </label>
          <input id="goal-title" className="goal-title" type="text" value={g.title} placeholder="Untitled goal" autoComplete="off" onChange={(e) => planner.renameGoal(g.id, e.target.value)} />
          <Popover trigger={<More />} label="Goal options">
            {(close) => (
              <div className="menu">
                <button
                  className="menu-item with-icon"
                  type="button"
                  onClick={() => {
                    planner.setGoalKind(g.id, steps ? 'list' : 'steps');
                    close();
                  }}
                >
                  <Route size={18} />
                  {steps ? 'Show as a checklist' : 'Show as steps'}
                </button>
                <button
                  className="menu-item indent danger"
                  type="button"
                  onClick={() => {
                    close();
                    planner.deleteGoal(g.id);
                    onDeleted();
                  }}
                >
                  Delete goal
                </button>
              </div>
            )}
          </Popover>
          <button className="icon-btn" type="button" aria-label={closeLabel} onClick={onClose}>
            <Close size={22} strokeWidth={2.2} />
          </button>
        </div>
        <span className="goal-sub">
          {progress(g, items)}
          {started(g)}
        </span>
        {steps && <Trail items={items} big />}
      </div>

      <div className="goal-body" ref={bodyRef}>
        {!items.length &&
          (steps ? (
            <p className="goal-empty">Break it into steps. What's the first one?</p>
          ) : (
            <div className="goal-empty">
              <p>What needs doing?</p>
              <button type="button" className="make-steps" onClick={() => planner.setGoalKind(g.id, 'steps')}>
                <Route size={18} />
                Make it a path of steps
              </button>
            </div>
          ))}
        {steps ? (
          <ol className="goal-items">{ordered(items).map((i) => row(i, true))}</ol>
        ) : (
          <>
            <ul className="goal-items">{ordered(open).map((i) => row(i, true))}</ul>
            {done.length > 0 && (
              <>
                <div className="goal-sep" />
                <button type="button" className="goal-done-toggle" aria-expanded={doneOpen} onClick={() => planner.setExpanded('long', key, !doneOpen)}>
                  <ChevronDown size={16} style={{ transform: doneOpen ? undefined : 'rotate(-90deg)' }} />
                  {done.length} done
                </button>
                {doneOpen && <ul className="goal-items">{done.map((i) => row(i, false))}</ul>}
              </>
            )}
          </>
        )}
      </div>

      <div className="goal-add">
        <label className="sr-only" htmlFor="goal-add">
          {addLabel}
        </label>
        <input id="goal-add" type="text" value={draft} placeholder={addLabel} enterKeyHint="done" autoComplete="off" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button type="button" className="goal-add-btn" aria-label={addLabel} onClick={add}>
          <Plus strokeWidth={2.4} />
        </button>
      </div>
    </section>
  );
}
