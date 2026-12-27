import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useParams } from 'react-router';
import * as api from '@/lib/api';
import { useGo } from '@/lib/nav';
import { photoSrc, recipes, useStore, type RecipeList } from '@/lib/stores';
import { flushAll } from '@/lib/save';
import { usePhone, usePortrait } from '@/lib/viewport';
import { useScrollIndicator } from '@/lib/scroll';
import { usePotMove } from '@/lib/shelfMove';
import type { Recipe, RecipeStatus } from '@/lib/types';
import { Popover } from '@/components/SettingsMenu';
import { Camera, Close, More, OpenLink, Plate, Plus, Star } from '@/components/Icons';
import { PhotoPicker, UNSPLASH_REF } from './PhotoPicker';

const STATUS: { id: RecipeStatus; label: string }[] = [
  { id: 'try', label: 'To try' },
  { id: 'tried', label: 'Tried' },
  { id: 'perfect', label: 'Perfected' },
];
const TABS: { id: 'all' | RecipeStatus; label: string }[] = [{ id: 'all', label: 'All' }, ...STATUS];
const statusLabel = (s: RecipeStatus) => STATUS.find((x) => x.id === s)?.label ?? 'To try';
const nameOf = (r: Recipe) => r.name.trim() || 'Untitled recipe';

/** Grow a one-row textarea to fit its text. */
function fit(t: HTMLTextAreaElement | null) {
  if (!t) return;
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 'px';
}

/** A pasted or typed line without the bullet or number it came with ("- 2 eggs", "1. Boil the water"). */
const clean = (s: string) => s.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim();

/** The website a reference opens, or null for plain words. Only ever http or https; one typed without it gets https. */
function address(s: string): string | null {
  const t = s.trim();
  if (/^https?:\/\/\S+$/i.test(t)) return t;
  return /^(?:[\w-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/i.test(t) ? 'https://' + t : null;
}

/**
 * Recipes: a fifth notebook, in place of the owner's Notion Recipe Book (design canvas, proposal 7, 24 December 2026).
 * The list is a gallery of cards (photo, name, status) under the tabs All, To try, Tried and Perfected; a card opens
 * its recipe. Under the tabs, a line of the cuisines in use narrows them further. Every size shows the list or one
 * recipe, never both. No back button and no system back (the app never stacks screens): the X on the list closes to the Library, the X on a recipe goes back to the list.
 */
export default function Recipes() {
  useStore(recipes);
  const navigate = useGo();
  const { id } = useParams();
  const portrait = usePortrait();
  const phone = usePhone();
  const size = phone ? '' : portrait ? ' tall' : ' wide';
  const all = recipes.all;
  // A recipe just made is shown at once, ahead of the address catching up (see addRecipe).
  const [made, setMade] = useState<string | null>(null);
  const selected = recipes.get(made ?? id);
  const [tab, setTab] = useState<'all' | RecipeStatus>('all');
  const [cuisine, setCuisine] = useState('');
  const [draft, setDraft] = useState('');
  const cardsRef = useScrollIndicator<HTMLDivElement>('desk');
  // where the list was scrolled to, so the X on a recipe comes back to the same cards
  const listTop = useRef(0);
  // Opened from the Library, the pot flies to the middle, its lid comes off and this screen comes out of it; the X plays it backwards.
  const screenRef = useRef<HTMLDivElement>(null);
  const cover = usePotMove(screenRef, !!(useLocation().state as { animate?: boolean } | null)?.animate);
  const leave = () => cover.close((moved) => navigate('/', moved ? undefined : { back: 'recipes' }));

  useEffect(() => () => flushAll(), []);

  useEffect(() => {
    if (made && id === made) setMade(null);
  }, [made, id]);

  // a recipe that is no longer there (deleted on the other device): back to the list
  const missing = !!id && !made && !selected;
  useEffect(() => {
    if (missing) navigate('/recipes');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  useLayoutEffect(() => {
    if (!selected && cardsRef.current) cardsRef.current.scrollTop = listTop.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!selected]);

  const open = (r: Recipe) => {
    listTop.current = cardsRef.current?.scrollTop ?? 0;
    navigate('/recipes/' + r.id);
  };

  // A new recipe: its page opens with the cursor on the first ingredient. The page is drawn (flushSync) and the
  // cursor placed inside this same key press or tap, or the iPhone would put the keyboard away; a move to another
  // address only lands a moment later, so the address follows.
  const addRecipe = () => {
    const t = draft.trim();
    if (!t) return;
    listTop.current = 0;
    const r = recipes.add(t);
    flushSync(() => {
      setDraft('');
      setTab('all');
      setCuisine('');
      setMade(r.id);
    });
    screenRef.current?.querySelector<HTMLTextAreaElement>('[data-add="ingredients"]')?.focus();
    navigate('/recipes/' + r.id);
  };

  const inUse = recipes.cuisines();
  // a cuisine no recipe has any more is no longer a filter
  const only = inUse.includes(cuisine) ? cuisine : '';
  const shown = all.filter((r) => (tab === 'all' || r.status === tab) && (!only || r.cuisine.trim() === only));

  return (
    <>
      {cover.layer}
      <div ref={screenRef} className={'app recipes' + size + (cover.moving ? ' moving-screen' : '')}>
        <h1 className="sr-only">Recipes</h1>
        {selected ? (
          <RecipePage
            key={selected.id}
            r={selected}
            onClose={() => {
              setMade(null);
              navigate('/recipes');
            }}
          />
        ) : (
          <section className="rc-list" aria-label="Your recipes">
            <div className="rc-top">
              <div className="rc-tabs" role="group" aria-label="Which recipes to show">
                {TABS.map((t) => (
                  <button key={t.id} type="button" className="rc-tab" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
                    {t.label}
                  </button>
                ))}
              </div>
              <button className="icon-btn" type="button" aria-label="Close recipes" onClick={leave}>
                <Close size={22} strokeWidth={2.2} />
              </button>
            </div>
            {inUse.length > 0 && (
              <SlideLine className="rc-filter" label="Which cuisine to show">
                {['', ...inUse].map((c) => (
                  <button key={c} type="button" aria-pressed={only === c} onClick={() => setCuisine(c)}>
                    <span>{c || 'Any cuisine'}</span>
                  </button>
                ))}
              </SlideLine>
            )}
            <div className="rc-cards" ref={cardsRef}>
              {shown.map((r) => (
                <button key={r.id} type="button" className="rc-card" aria-label={nameOf(r) + ', ' + statusLabel(r.status)} onClick={() => open(r)}>
                  <Photo r={r} size="card" className="rc-cover" />
                  <span className="rc-card-body">
                    <span className="rc-name">{nameOf(r)}</span>
                    <span className={'rc-pill st-' + r.status}>
                      <i />
                      {statusLabel(r.status)}
                    </span>
                  </span>
                </button>
              ))}
              {!shown.length && <p className="rc-none">{all.length ? 'Nothing here yet.' : 'No recipes yet. Type a name below to start your first.'}</p>}
            </div>
            <div className="goal-new">
              <label className="sr-only" htmlFor="recipe-new">
                New recipe
              </label>
              <input id="recipe-new" type="text" value={draft} placeholder="New recipe" enterKeyHint="done" autoComplete="off" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                  // the cursor moves to the recipe's first line inside this press: without this, the Return would be typed there
                  e.preventDefault();
                  addRecipe();
                }}
              />
              <button type="button" className="goal-new-btn" aria-label="Add recipe" onClick={addRecipe}>
                <Plus strokeWidth={2.4} />
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

/**
 * A recipe's photo, straight from Unsplash at the size it is shown, over a plain tinted block with a plate on it.
 * With no photo, or while it can't be loaded (offline, and never seen on this device), the block is what shows.
 */
function Photo({ r, size, className }: { r: Recipe; size: 'card' | 'page'; className: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = r.photo ? photoSrc(r.photo, size) : null;
  return (
    <span className={className} aria-hidden="true">
      <Plate size={size === 'card' ? 44 : 56} />
      {src && failed !== src && <img alt="" src={src} crossOrigin="anonymous" draggable={false} style={{ background: r.photo?.color }} onError={() => setFailed(src)} />}
    </span>
  );
}

/** One recipe: its photo, name and four details, then Ingredients, Instructions, Reference and Tweak next time. Saves as you type. */
function RecipePage({ r, onClose }: { r: Recipe; onClose: () => void }) {
  const set = (patch: Partial<Recipe>) => recipes.update(r.id, patch);
  const bodyRef = useScrollIndicator<HTMLDivElement>('desk');
  const [picking, setPicking] = useState(false);
  const canPick = api.hasPhotoSearch;

  // leaving the recipe drops any line left empty
  useEffect(() => () => recipes.tidy(r.id), [r.id]);

  // every line is as tall as its words: again when the window changes width, and once the fonts are in
  useEffect(() => {
    const refit = () => bodyRef.current?.querySelectorAll('textarea').forEach(fit);
    window.addEventListener('resize', refit);
    void document.fonts?.ready.then(refit);
    return () => window.removeEventListener('resize', refit);
  }, [bodyRef]);

  return (
    <section className="rc-page" aria-label={nameOf(r)}>
      <div className="rc-page-top">
        <Popover trigger={<More />} label="Recipe options">
          {(close) => (
            <div className="menu">
              {canPick && (
                <button
                  className="menu-item"
                  type="button"
                  onClick={() => {
                    close();
                    setPicking(true);
                  }}
                >
                  {r.photo ? 'Change photo' : 'Add a photo'}
                </button>
              )}
              {r.photo && (
                <button
                  className="menu-item"
                  type="button"
                  onClick={() => {
                    close();
                    set({ photo: null });
                  }}
                >
                  Remove photo
                </button>
              )}
              <button
                className="menu-item danger"
                type="button"
                onClick={() => {
                  close();
                  recipes.remove(r.id);
                  onClose();
                }}
              >
                Delete recipe
              </button>
            </div>
          )}
        </Popover>
        <button
          className="icon-btn"
          type="button"
          aria-label="Back to your recipes"
          onClick={() => {
            // a line typed but not yet entered is kept: iOS leaves the cursor in it when a button is tapped
            (document.activeElement as HTMLElement | null)?.blur();
            onClose();
          }}
        >
          <Close size={22} strokeWidth={2.2} />
        </button>
      </div>

      <div className="rc-scroll" ref={bodyRef}>
        <div className="rc-cols">
          {/* the photo, the name and the four details */}
          <div className="rc-a">
            {r.photo && (
              <div className="rc-photo">
                <Photo r={r} size="page" className="rc-photo-img" />
                {/* a photo from Unsplash carries its credit (Unsplash's rule), kept small: the photographer and Unsplash, both links */}
                <span className="rc-credit">
                  <a href={r.photo.by_url + UNSPLASH_REF} target="_blank" rel="noreferrer" aria-label={'Photo by ' + r.photo.by}>
                    {r.photo.by}
                  </a>
                  {' · '}
                  <a href={'https://unsplash.com/' + UNSPLASH_REF} target="_blank" rel="noreferrer" aria-label="on Unsplash">
                    Unsplash
                  </a>
                </span>
              </div>
            )}
            <div className="rc-head">
              <label className="sr-only" htmlFor="recipe-title">
                Recipe name
              </label>
              <input id="recipe-title" className="rc-title" type="text" value={r.name} placeholder="Recipe name" autoComplete="off" onChange={(e) => set({ name: e.target.value })} />
              {!r.photo && canPick && (
                <button type="button" className="rc-add-photo" onClick={() => setPicking(true)}>
                  <Camera size={20} />
                  Add a photo
                </button>
              )}

              <div className="rc-prop">
                <span className="rc-label">Status</span>
                <div className="rc-seg" role="group" aria-label="Status">
                  {STATUS.map((s) => (
                    <button key={s.id} type="button" className={'st-' + s.id} aria-pressed={r.status === s.id} onClick={() => set({ status: s.id })}>
                      {/* the word twice: as shown, and unseen in bold, so the button is the same width chosen or not */}
                      <span>
                        <b>{s.label}</b>
                        <b aria-hidden="true">{s.label}</b>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="rc-prop">
                <span className="rc-label">Rating</span>
                {/* tap a star to set the rating; tap the same star again to clear it */}
                <div className="rc-stars" role="group" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" className={r.rating >= n ? 'on' : undefined} aria-label={n + (n === 1 ? ' star' : ' stars')} aria-pressed={r.rating === n} onClick={() => set({ rating: r.rating === n ? 0 : n })}>
                      <Star size={24} on={r.rating >= n} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="rc-prop">
                <label className="rc-label" htmlFor="recipe-portion">
                  Portion
                </label>
                <input id="recipe-portion" className="rc-input" type="text" value={r.portion} placeholder="How much it makes" autoComplete="off" onChange={(e) => set({ portion: e.target.value })} />
              </div>
              <div className="rc-prop">
                <label className="rc-label" htmlFor="recipe-cuisine">
                  Cuisine
                </label>
                <input id="recipe-cuisine" className="rc-input" type="text" value={r.cuisine} placeholder="Type, or tap one below" autoComplete="off" autoCapitalize="off" onChange={(e) => set({ cuisine: e.target.value })} />
              </div>
              <Cuisines r={r} onPick={(cuisine) => set({ cuisine })} />
            </div>
          </div>

          <div className="rc-b">
            <h2 className="rc-h">Ingredients</h2>
            <Lines r={r} list="ingredients" one="Ingredient" add="Add an ingredient" />
          </div>

          <div className="rc-c">
            <div>
              <h2 className="rc-h">Instructions</h2>
              <Lines r={r} list="steps" one="Step" add="Add a step" numbered />
            </div>
            <div>
              <h2 className="rc-h">Reference</h2>
              <References r={r} />
            </div>
            <div>
              <h2 className="rc-h">Tweak next time</h2>
              <Lines r={r} list="tweaks" one="Note" add="Add a note for next time" />
            </div>
          </div>
        </div>
      </div>
      {picking && <PhotoPicker recipe={r} onClose={() => setPicking(false)} />}
    </section>
  );
}

/**
 * A line of pills that slides sideways, however many there are. A finger slides it by itself; a mouse drags it, and
 * a drag is not a tap on what it ended over. It starts with the chosen pill in view.
 */
function SlideLine({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const slid = useRef(false);

  useLayoutEffect(() => {
    const on = ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on && ref.current) ref.current.scrollLeft = on.offsetLeft + on.offsetWidth - ref.current.offsetLeft - ref.current.clientWidth + 44;
  }, []);

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    slid.current = false;
    if (e.pointerType === 'mouse') drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft };
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !e.buttons) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4) slid.current = true;
    e.currentTarget.scrollLeft = d.left - dx;
  };
  const up = () => {
    drag.current = null;
  };

  return (
    <div
      ref={ref}
      className={'rc-slide ios-scroll ' + className}
      role="group"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={up}
      onClickCapture={(e) => {
        if (slid.current) e.stopPropagation();
        slid.current = false;
      }}
    >
      {children}
    </div>
  );
}

/**
 * The cuisines already used, to tap instead of typing, the most used first. Typing in Cuisine narrows the line to the
 * ones that match. It shows while Cuisine is empty or half typed, and goes once the cuisine is one of them.
 */
function Cuisines({ r, onPick }: { r: Recipe; onPick: (c: string) => void }) {
  const typed = r.cuisine.trim().toLowerCase();
  const used = recipes.cuisines(r.id);
  if (used.some((c) => c.toLowerCase() === typed)) return null;
  const match = used.filter((c) => c.toLowerCase().includes(typed));
  if (!match.length) return null;

  return (
    <SlideLine className="rc-cuisines" label="Cuisines you have used">
      {match.map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)}>
          <span>{c}</span>
        </button>
      ))}
    </SlideLine>
  );
}

/**
 * Where a recipe came from. A website becomes a link that opens in a new tab; anything else (a cookbook's page) stays
 * plain words. An empty line always waits at the end, as in the other lists. An entry is not edited in place, since a
 * tap opens it: its X takes it off.
 */
function References({ r }: { r: Recipe }) {
  const [draft, setDraft] = useState('');
  const push = (lines: string[]) => {
    const ok = lines.map(clean).filter(Boolean);
    setDraft('');
    if (ok.length) recipes.update(r.id, { refs: [...r.refs, ...ok] });
  };
  return (
    <ul className="rc-lines">
      {r.refs.map((text, i) => {
        const href = address(text);
        const label = href ? text.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '') : text;
        return (
          <li key={i} className="rc-line">
            <span className="rc-mark" aria-hidden="true">
              <i />
            </span>
            {href ? (
              <a className="rc-ref" href={href} target="_blank" rel="noreferrer">
                <span>{label}</span>
                <OpenLink size={16} />
              </a>
            ) : (
              <span className="rc-ref">{label}</span>
            )}
            <button type="button" className="rc-ref-x" aria-label={'Remove ' + label} onClick={() => recipes.update(r.id, { refs: r.refs.filter((_, k) => k !== i) })}>
              <Close size={16} strokeWidth={2.2} />
            </button>
          </li>
        );
      })}
      <li className="rc-line add">
        <span className="rc-mark" aria-hidden="true">
          <i />
        </span>
        <textarea
          rows={1}
          data-add="refs"
          value={draft}
          placeholder="Add a link"
          aria-label="Add a link"
          enterKeyHint="enter"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          ref={fit}
          onChange={(e) => (fit(e.target), setDraft(e.target.value.replace(/\n/g, ' ')))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            push([draft]);
          }}
          onBlur={() => push([draft])}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (!/\n/.test(text)) return;
            e.preventDefault();
            push((draft + text).split(/\r?\n/));
          }}
        />
      </li>
    </ul>
  );
}

/**
 * One of a recipe's lists. Every line is its own field, and an empty line always waits at the end: type, Return, type,
 * Return. Return inside a line starts a new one under it (the words after the cursor go with it); Backspace on an
 * empty line removes it. A pasted list becomes one line per row, its bullets and numbers dropped. Steps number themselves.
 */
function Lines({ r, list, one, add, numbered }: { r: Recipe; list: RecipeList; one: string; add: string; numbered?: boolean }) {
  const rows = r[list];
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLUListElement & HTMLOListElement>(null);
  const setRows = (next: string[]) => recipes.update(r.id, { [list]: next });

  /** Puts the cursor in line `i` (null: the empty line at the end), at its end or at `at`. */
  const focusRow = (i: number | null, at?: number) => {
    const el = listRef.current?.querySelector<HTMLTextAreaElement>(i === null ? '[data-add]' : `[data-row="${i}"]`);
    if (!el) return;
    el.focus();
    const n = at ?? el.value.length;
    el.setSelectionRange(n, n);
  };

  // The new line is drawn before the key press ends (flushSync), so the cursor can move to it in the same press.
  const rowKey = (e: KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    if (e.nativeEvent.isComposing) return;
    const t = e.currentTarget;
    if (e.key === 'Enter') {
      e.preventDefault();
      const before = rows[i].slice(0, t.selectionStart);
      const after = rows[i].slice(t.selectionEnd);
      if (!after && i === rows.length - 1) return focusRow(null);
      flushSync(() => setRows([...rows.slice(0, i), before, after, ...rows.slice(i + 1)]));
      focusRow(i + 1, 0);
    } else if (e.key === 'Backspace' && rows[i] === '') {
      e.preventDefault();
      flushSync(() => setRows(rows.filter((_, k) => k !== i)));
      focusRow(i > 0 ? i - 1 : rows.length > 1 ? 0 : null);
    }
  };

  const rowPaste = (e: ClipboardEvent<HTMLTextAreaElement>, i: number) => {
    const text = e.clipboardData.getData('text');
    if (!/\n/.test(text)) return;
    e.preventDefault();
    const t = e.currentTarget;
    const lines = text.split(/\r?\n/).map(clean).filter(Boolean);
    if (!lines.length) return;
    const first = rows[i].slice(0, t.selectionStart) + lines[0];
    const rest = lines.slice(1);
    const tail = rows[i].slice(t.selectionEnd);
    if (rest.length) rest[rest.length - 1] += tail;
    setRows([...rows.slice(0, i), rest.length ? first : first + tail, ...rest, ...rows.slice(i + 1)]);
  };

  const push = (lines: string[]) => {
    const ok = lines.map(clean).filter(Boolean);
    setDraft('');
    if (ok.length) setRows([...rows, ...ok]);
  };

  const List = numbered ? 'ol' : 'ul';
  return (
    <List className="rc-lines" ref={listRef}>
      {rows.map((text, i) => (
        <li key={i} className="rc-line">
          <span className={'rc-mark' + (numbered ? ' num' : '')} aria-hidden="true">
            {numbered ? i + 1 + '.' : <i />}
          </span>
          <textarea rows={1} data-row={i} value={text} aria-label={one + ' ' + (i + 1)} ref={fit} onChange={(e) => (fit(e.target), setRows(rows.map((x, k) => (k === i ? e.target.value.replace(/\n/g, ' ') : x))))} onKeyDown={(e) => rowKey(e, i)} onPaste={(e) => rowPaste(e, i)} />
        </li>
      ))}
      <li className="rc-line add">
        <span className={'rc-mark' + (numbered ? ' num' : '')} aria-hidden="true">
          {numbered ? rows.length + 1 + '.' : <i />}
        </span>
        <textarea
          rows={1}
          data-add={list}
          value={draft}
          placeholder={add}
          aria-label={add}
          enterKeyHint="enter"
          ref={fit}
          onChange={(e) => (fit(e.target), setDraft(e.target.value.replace(/\n/g, ' ')))}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              push([draft]);
            } else if (e.key === 'Backspace' && draft === '' && rows.length) {
              e.preventDefault();
              focusRow(rows.length - 1);
            }
          }}
          onBlur={() => push([draft])}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (!/\n/.test(text)) return;
            e.preventDefault();
            push((draft + text).split(/\r?\n/));
          }}
        />
      </li>
    </List>
  );
}
