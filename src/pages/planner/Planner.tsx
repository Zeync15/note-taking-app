import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { planner, useStore } from '@/lib/stores';
import { flushAll } from '@/lib/save';
import { startOfToday } from '@/lib/dates';
import { HORIZONS, HZ, TODO_PHOTO, reducedMotion } from '@/lib/assets';
import { flipTransform, MOVE_EASE, shelfRects, usePhone } from '@/lib/viewport';
import type { Horizon } from '@/lib/types';
import { BackButton, SavedIndicator, TopBar } from '@/components/TopBar';
import { Popover } from '@/components/SettingsMenu';
import { ChevronDown } from '@/components/Icons';
import { StickyNote, type NoteNav } from './StickyNote';
import { PeriodSheet, Picker } from './Pickers';
import { period, type Period } from './periods';

const PEEL_MS = 480;

export default function Planner() {
  const navigate = useNavigate();
  const params = useParams();
  const h: Horizon = HORIZONS.includes(params.horizon as Horizon) ? (params.horizon as Horizon) : 'week';
  useStore(planner);
  const now = useMemo(startOfToday, []);
  const [offs, setOffs] = useState<Record<Horizon, number>>({ week: 0, month: 0, quarter: 0, year: 0, long: 0 });
  const off = offs[h];
  const setOff = (o: number) => setOffs((s) => ({ ...s, [h]: o }));
  const topics = planner.topics;
  const per = (o: number) => period(h, o, now, topics);
  const p = per(off) ?? per(0);
  const [underDir, setUnderDir] = useState(0);
  const [focusTitle, setFocusTitle] = useState<string | null>(null);
  const curRef = useRef<HTMLElement | null>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const peeling = useRef(false);
  const phone = usePhone();
  const [sheet, setSheet] = useState(false);

  const H = HZ[h];
  const under = underDir ? per(off + underDir) : null;

  // ─── shared-element move from the Library pad, and back ───
  const location = useLocation();
  const animateIn = !!(location.state as { animate?: boolean } | null)?.animate && !!shelfRects.pad && !reducedMotion();
  const [photo, setPhoto] = useState(animateIn); // the signpost top note, crossfading
  const [leaving, setLeaving] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);

  /**
   * Opening: the pad grows from its shelf spot with the signpost note on top,
   * then that cover note is peeled off (the same peel as turning to the next
   * period) to show this period's note underneath.
   */
  async function openPad() {
    const pad = padRef.current;
    const photo = photoRef.current;
    const shelf = shelfRects.pad;
    if (!pad || !photo || !shelf) return;
    const done = (a: Animation) => a.finished.then(() => undefined, () => undefined);
    peeling.current = true;
    // The pad is a rectangle but the shelf note is square: start from a centred
    // square of the pad drawn over the shelf note, then unclip it to the full
    // shape while it grows, so nothing is stretched and it never stays square.
    const r = pad.getBoundingClientRect();
    const a = shelf.width / shelf.height;
    const rw = Math.min(r.width, r.height * a);
    const rh = rw / a;
    const ix = (r.width - rw) / 2;
    const iy = (r.height - rh) / 2;
    const from = new DOMRect(r.left + ix, r.top + iy, rw, rh);
    const grow = done(pad.animate([{ transform: flipTransform(shelf, from) }, { transform: 'none' }], { duration: 450, easing: MOVE_EASE }));
    // Fully open before the peel starts, so the peeled note isn't clipped; -40px leaves room for the stack's edges.
    pad.animate([{ clipPath: `inset(${iy}px ${ix}px)` }, { clipPath: 'inset(-40px)' }], { duration: 220, easing: MOVE_EASE });
    // The peel starts while the pad is still settling, so the cover doesn't linger.
    photo.style.transformOrigin = 'top center';
    const peelOff = done(
      photo.animate(
        [
          { transform: 'rotate(-0.6deg)', opacity: 1, boxShadow: '0 12px 28px rgba(60,50,20,0.16)' },
          { transform: 'perspective(1400px) translate(-520px, -160px) rotateX(72deg) rotateZ(30deg)', opacity: 0, boxShadow: '0 60px 60px rgba(60,50,20,0.28)' },
        ],
        { duration: 300, delay: 220, easing: 'cubic-bezier(.45,0,.8,.3)', fill: 'both' },
      ),
    );
    await Promise.all([grow, peelOff]);
    peeling.current = false;
  }

  useLayoutEffect(() => {
    if (animateIn) void openPad().then(() => setPhoto(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Going back, the note keeps its size and the screen fades out; the Library fades in.
  const goBack = () => {
    flushAll();
    if (leaving) return;
    if (reducedMotion()) return navigate('/');
    setLeaving(true);
    setTimeout(() => navigate('/', { state: { back: 'pad' } }), 200);
  };

  /** Peel the top note off the pad: dir +1 = next period, -1 = previous. */
  function peel(dir: number) {
    if (peeling.current || !per(off + dir)) return;
    peeling.current = true;
    setUnderDir(dir);
    const reduce = reducedMotion();
    requestAnimationFrame(() => {
      const cur = curRef.current;
      if (!cur) return;
      const sign = dir > 0 ? -1 : 1;
      cur.style.transformOrigin = 'top center';
      cur.style.transition = reduce ? 'opacity .2s' : `transform ${PEEL_MS}ms cubic-bezier(.45,0,.8,.3), opacity ${PEEL_MS}ms ease-in, box-shadow ${PEEL_MS}ms`;
      if (!reduce) cur.style.transform = `perspective(1400px) translate(${sign * 520}px, -160px) rotateX(72deg) rotateZ(${-sign * 30}deg)`;
      cur.style.boxShadow = '0 60px 60px rgba(60,50,20,0.28)';
      cur.style.opacity = '0';
    });
    setTimeout(
      () => {
        setOff(off + dir);
        setUnderDir(0);
        peeling.current = false;
      },
      reduce ? 200 : PEEL_MS + 10,
    );
  }

  /** Jump straight to a period (tabs and pickers), without the peel. */
  const jump = (o: number) => {
    if (peeling.current || o === off) return;
    setOff(o);
  };

  // Finger (or mouse) drag peels the note; the Apple Pencil never does.
  function onPointerDown(e: RPointerEvent<HTMLDivElement>) {
    if (peeling.current || e.pointerType === 'pen' || e.button > 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, .handle, .popover')) return;
    if (e.pointerType === 'mouse' && target.closest('input, textarea')) return;
    const cur = curRef.current;
    const pad = padRef.current;
    if (!cur || !pad) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const pid = e.pointerId;
    const t0 = performance.now();
    let dx = 0;
    let active = false;
    let udir = 0;
    let hasUnder = false;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!active) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          active = true;
          try {
            pad.setPointerCapture(pid);
          } catch {
            /* best effort */
          }
          (document.activeElement as HTMLElement | null)?.blur?.();
        } else return;
      }
      ev.preventDefault();
      const dir = dx < 0 ? 1 : -1;
      if (dir !== udir) {
        udir = dir;
        hasUnder = !!per(off + dir);
        setUnderDir(hasUnder ? dir : 0);
      }
      const k = hasUnder ? 1 : 0.25;
      const pr = Math.min(1, Math.abs(dx) / 320) * k;
      cur.style.transition = 'none';
      cur.style.transformOrigin = 'top center';
      cur.style.transform = `perspective(1400px) translateX(${dx * 0.5 * k}px) translateY(${-pr * 30}px) rotateX(${pr * 40}deg) rotateZ(${(-dx / 320) * 12 * k}deg)`;
      cur.style.boxShadow = `0 ${12 + pr * 40}px ${28 + pr * 40}px rgba(60,50,20,${0.16 + pr * 0.12})`;
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      pad.removeEventListener('pointermove', move);
      pad.removeEventListener('pointerup', up);
      pad.removeEventListener('pointercancel', up);
      if (!active) return;
      const v = Math.abs(dx) / Math.max(1, performance.now() - t0);
      if (hasUnder && (Math.abs(dx) > 110 || v > 0.6)) {
        peel(udir);
      } else {
        cur.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1), box-shadow .3s';
        cur.style.transform = '';
        cur.style.boxShadow = '';
        setTimeout(() => !peeling.current && setUnderDir(0), 320);
      }
    };
    pad.addEventListener('pointermove', move);
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
  }

  const switchHorizon = (k: Horizon) => {
    if (peeling.current || k === h) return;
    setSheet(false);
    navigate('/todo/' + k, { replace: true });
  };

  // The note's own head carries ‹ › and the jump list, on the phone and the iPad alike.
  const nav: NoteNav = { onJump: () => setSheet(true), onPrev: per(off - 1) ? () => peel(-1) : undefined, onNext: per(off + 1) ? () => peel(1) : undefined };
  const wide = !phone;

  // iPad: every note gets its own ▾ popover, the one underneath too, so the arrow is already there when a peel
  // uncovers it. Long-term goals (and the phone) use the jump list instead.
  const pickerFor = (q: Period, o: number) =>
    h !== 'long' && wide ? (
      <Popover key={q.key} trigger={<ChevronDown size={18} />} label="Choose period" align="left">
        {(close) => (
          <Picker
            h={h}
            p={q}
            off={o}
            now={now}
            onPick={(o) => {
              jump(o);
              close();
            }}
          />
        )}
      </Popover>
    ) : undefined;

  // A new long-term goal opens with its title selected, ready to rename (the iPad's title is editable).
  const newGoal = () => {
    const t = planner.addTopic();
    setOff(planner.topics.length - 1);
    setFocusTitle(t.id);
    setSheet(false);
  };

  return (
    <div className={'app planner' + (phone ? ' phone' : ' wide') + (animateIn ? ' enter' : '') + (leaving ? ' leave' : '')}>
      <TopBar back={<BackButton label="Notebooks" onClick={goBack} />} title="To Do" actions={<SavedIndicator />} />
      <div className="plan-stage">
        <div className="pad-area">
          <div className="pad" ref={padRef} onPointerDown={onPointerDown}>
            <div className="decor a" style={{ background: H.decor[0] }} />
            <div className="decor b" style={{ background: H.decor[1] }} />
            {under && <StickyNote key={h + under.key} h={h} p={under} isNow={off + underDir === 0} under picker={pickerFor(under, off + underDir)} nav={nav} wide={wide} />}
            {p && (
              <StickyNote
                key={h + p.key}
                ref={curRef}
                h={h}
                p={p}
                isNow={off === 0}
                picker={pickerFor(p, off)}
                nav={nav}
                wide={wide}
                focusTitle={!!p.topic && focusTitle === p.topic.id}
              />
            )}
            {photo && (
              <div ref={photoRef} className="pad-photo">
                <img src={TODO_PHOTO} alt="" draggable={false} />
              </div>
            )}
          </div>
        </div>
      </div>
      <nav className="hz-bar" aria-label="Planning horizon" role="tablist">
        {HORIZONS.map((k) => (
          <button key={k} type="button" role="tab" className="hz-tab" aria-selected={k === h} onClick={() => switchHorizon(k)}>
            <span className="sw" style={{ background: HZ[k].note }} />
            {HZ[k].label}
          </button>
        ))}
      </nav>
      {sheet && p && (
        <PeriodSheet
          h={h}
          p={p}
          off={off}
          now={now}
          onPick={(o) => {
            jump(o);
            setSheet(false);
          }}
          onNew={wide && h === 'long' ? newGoal : undefined}
          onClose={() => setSheet(false)}
        />
      )}
    </div>
  );
}
