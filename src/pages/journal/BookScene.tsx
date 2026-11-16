import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CoverFace } from '@/components/Covers';
import { reducedMotion } from '@/lib/assets';
import { flipTransform, MOVE_EASE } from '@/lib/viewport';

/** Where the open page sits on screen. */
export interface BookGeom {
  gx: number;
  gy: number;
  pw: number;
  ph: number;
  upright: boolean;
}

const BOARD = 10; // the cover boards show this far beyond the page on every side
const MOVE_MS = 450; // shelf to desk
const MOVE_EASE_BACK = 'cubic-bezier(.8,0,.8,.2)'; // MOVE_EASE played backwards: (a,b,c,d) becomes (1−c,1−d,1−a,1−b)

/** Where the book's parts are in a frame of the opening (angles are each hinge's rotateY). */
interface Pose {
  slide: number; // 0 closed on the desk's centre, 1 at its open place (sideways only)
  cover: number;
  leaves: [number, number, number];
  strapOff: boolean;
  strapOp: number;
  ribbonY: number;
  ribbonAway: boolean;
  landed: number; // how many sheets (cover first) have landed on the left stack
  fade: boolean;
}
const CLOSED: Pose = { slide: 0, cover: 0, leaves: [0, 0, 0], strapOff: false, strapOp: 1, ribbonY: 0, ribbonAway: false, landed: 0, fade: false };
const OPEN: Pose = { slide: 1, cover: -180, leaves: [-180, -180, -180], strapOff: true, strapOp: 0, ribbonY: -6, ribbonAway: true, landed: 4, fade: false };

/**
 * The closed journal, its opening and its closing (SPEC 5.6, 5.7). The book is the
 * same size closed, opening and open: its boards are the open page's boards, so
 * nothing grows or shrinks. Sideways it is half the page wide plus its outer board,
 * centred, and slides right as it opens until its spine is the page's centre line,
 * so its two open halves are the one full page; upright it is the page plus its
 * boards and the cover swings away off the left edge.
 *
 * The paper inside is the journal's own: the page block is the day that opens (its
 * right half sideways), and the three leaves that riffle over are the days before
 * it, so the book opens onto the real page and closes from it. `page(i)` draws page
 * i of the journal as it stands.
 *
 * Opened from the Library it comes onto the desk and opens straight away; while it
 * opens or closes, a tap anywhere skips to the end.
 */
export function BookScene({
  geom,
  start,
  index,
  page,
  shelf,
  onUnder,
  onLift,
  onOpened,
  onClosed,
}: {
  geom: BookGeom;
  start: 'closed' | 'open';
  index: number; // the page the book opens onto, or closes from
  page: (index: number) => ReactNode;
  shelf?: DOMRect; // where the cover sat in the Library: it grows from here and flies back here
  onUnder: () => void; // opening: the open page can show under the book now
  onLift: () => void; // closing: the first leaf lifts, so the open page underneath can go
  onOpened: () => void;
  onClosed: (flown: boolean) => void; // flown: it flew back to the shelf, so the Library shows at once
}) {
  const { gx, gy, pw, ph, upright } = geom;
  const pgW = upright ? pw : pw / 2; // the page block: the whole page upright, its right half sideways
  const bcw = upright ? pw + 2 * BOARD : pgW + BOARD; // the cover; its left edge is the spine
  const bch = ph + 2 * BOARD;
  const closedLeft = upright ? gx - BOARD : gx + pw / 2 - bcw / 2;
  const openLeft = upright ? gx - BOARD : gx + pw / 2;
  const inset = upright ? BOARD : 0; // the page block's left edge inside the book (sideways it starts at the spine)
  const persp = 8 * bcw; // grows with the book, so a turning sheet looks the same at every size
  const hinge = (deg: number) => `perspective(${persp}px) rotateY(${deg}deg)`;

  const [pose, setPose] = useState<Pose>(start === 'open' ? OPEN : CLOSED);
  const poseRef = useRef(pose);
  const [busy, setBusy] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finish = useRef<(() => void) | null>(null);
  const cb = useRef({ onUnder, onLift, onOpened, onClosed });
  cb.current = { onUnder, onLift, onOpened, onClosed };

  const set = (p: Partial<Pose>) => {
    poseRef.current = { ...poseRef.current, ...p };
    setPose(poseRef.current);
  };
  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  /** Grow from the shelf spot onto the desk, keyed on the closed cover. */
  function growFromShelf() {
    const scene = sceneRef.current;
    const book = bookRef.current;
    if (!scene || !book || !shelf || reducedMotion()) return null;
    const r = book.getBoundingClientRect();
    scene.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
    return scene.animate([{ transform: flipTransform(shelf, r) }, { transform: 'none' }], { duration: MOVE_MS, easing: MOVE_EASE });
  }

  function open() {
    if (finish.current) return;
    setBusy(true);
    const done = () => {
      clear();
      finish.current = null;
      cb.current.onUnder();
      cb.current.onOpened();
    };
    finish.current = done;
    if (reducedMotion()) {
      // a short fade straight to the open page
      later(20, () => cb.current.onUnder());
      later(60, () => set({ fade: true }));
      later(320, done);
      return;
    }
    // strap off, ribbon tug, cover and three leaves, then the open page. The ribbon fades as the cover lifts, so no
    // dark line ever lies across the pages.
    later(20, () => set({ strapOff: true, strapOp: 0 }));
    later(140, () => set({ ribbonY: -16 }));
    later(300, () => set({ ribbonY: -6 }));
    later(360, () => set({ slide: 1, cover: -180, ribbonAway: true }));
    [450, 520, 580].forEach((ms, i) =>
      later(ms, () => {
        const lv = [...poseRef.current.leaves] as Pose['leaves'];
        lv[i] = -180;
        set({ leaves: lv });
      }),
    );
    // as each sheet passes upright (0.27 s into its turn) it lands on top of the ones before it
    [630, 720, 790, 850].forEach((ms, i) => later(ms, () => set({ landed: i + 1 })));
    later(1800, () => cb.current.onUnder());
    later(1830, () => set({ fade: true }));
    later(2100, done);
  }

  /**
   * The closing is the opening played backwards (SPEC 5.7): the opening's moves from the strap coming off (20 ms) to
   * the last leaf landing (1430 ms), mirrored in time about 1450 ms, each with its easing reversed (the `rev` class),
   * then the book flies back to its spot on the shelf. The opening's still tail (the book lying open, then fading to
   * the identical live page) has no move to reverse, so the closing starts straight away.
   */
  function close() {
    setBusy(true);
    const done = () => {
      clear();
      finish.current = null;
      cb.current.onLift();
      const scene = sceneRef.current;
      const book = bookRef.current;
      // a page in the background never finishes its animations, so a timer backs each one up
      const settle = (a: Animation | undefined, ms: number) =>
        Promise.race([a?.finished ?? Promise.resolve(), new Promise((r) => setTimeout(r, ms + 50))]).then(
          () => undefined,
          () => undefined,
        );
      if (scene && book && shelf && !reducedMotion()) {
        // the grow from the shelf, backwards: the closed book shrinks onto its shelf spot, then the Library shows
        const r = book.getBoundingClientRect();
        scene.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
        const fly = scene.animate([{ transform: 'none' }, { transform: flipTransform(shelf, r) }], {
          duration: MOVE_MS,
          delay: 60,
          easing: MOVE_EASE_BACK,
          fill: 'forwards',
        });
        void settle(fly, MOVE_MS + 60).then(() => cb.current.onClosed(true));
        return;
      }
      // opened without the Library's move (a link to a day, a reload): the closed book fades where it lies
      const ms = reducedMotion() ? 0 : 200;
      const fade = scene?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease', fill: 'forwards' });
      void settle(fade, ms).then(() => cb.current.onClosed(false));
    };
    finish.current = () => {
      set(CLOSED);
      done();
    };
    if (reducedMotion()) {
      later(200, done);
      return;
    }
    // the first leaf lifts at once, so the open page underneath can go
    later(20, () => cb.current.onLift());
    // the leaves fall back, the last to land first (opening 580, 520, 450 ms, each 850 ms long)
    [
      [2, 20],
      [1, 80],
      [0, 150],
    ].forEach(([i, ms]) =>
      later(ms, () => {
        const lv = [...poseRef.current.leaves] as Pose['leaves'];
        lv[i] = 0;
        set({ leaves: lv });
      }),
    );
    // the book slides back to the centre (opening 360 ms, 900 ms long) and the cover falls back (opening 360 ms, 850 ms)
    later(190, () => set({ slide: 0 }));
    later(240, () => set({ cover: 0 }));
    // with the easing reversed a sheet passes upright 0.58 s into its fall: it moves to the right stack then, on top of
    // the ones before it, so the cover never slides under the pages
    [600, 660, 730, 820].forEach((ms, k) => later(ms, () => set({ landed: 3 - k })));
    // the ribbon's tail shows again once the cover is down (opening fade 360 ms), with its tug backwards (140, 300 ms)
    later(890, () => set({ ribbonAway: false }));
    later(930, () => set({ ribbonY: -16 }));
    later(1090, () => set({ ribbonY: 0 }));
    // the strap slides back on (opening 20 ms, 380 ms long)
    later(1050, () => set({ strapOff: false, strapOp: 1 }));
    later(1450, done);
  }

  useEffect(() => {
    let grow: Animation | null = null;
    if (start === 'open') {
      // start fully open, with no transition, then play the closing once that has been drawn
      later(30, close);
    } else {
      // the book lands on the desk with the strap on, and opens straight away
      grow = growFromShelf();
      later(grow ? MOVE_MS + 60 : 120, open);
    }
    return () => {
      clear();
      grow?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a sheet past upright lands on the left stack, above the ones that landed before it (cover first)
  const sheetZ = (i: number) => (i < pose.landed ? 3 + i : 20 - i);
  const shut = pose.cover === 0;
  const still: CSSProperties = start === 'open' && !busy ? { transition: 'none' } : {};
  // Every hinge is in 3D from the first frame: switching from flat to 3D as the opening starts left Safari showing
  // the shut book until the end. The strap lives on the cover itself, so it can never drop behind it.
  const turn = hinge;

  /** Page i as it stands, cut to the part a sheet shows: its left or right half sideways, all of it upright. */
  const sheet = (i: number, half: 'left' | 'right' | 'all') => (
    <div className="bk-copy" style={{ width: pw, height: ph, left: half === 'right' ? -pw / 2 : 0 }} aria-hidden="true">
      {page(i)}
    </div>
  );
  // Leaf k (0 turns first, 2 last) is the k-th sheet before the open page: its front is the day three, two or one
  // before; sideways its back is the left half of the day after that, so the last leaf's back is the open page's left half.
  const leafFront = (k: number) => sheet(index - 3 + k, upright ? 'all' : 'right');
  const leafBack = (k: number) => (upright ? null : sheet(index - 2 + k, 'left'));

  return (
    <div ref={sceneRef} className="scene" aria-label={start === 'open' ? 'Closing the journal' : 'Opening the journal'} onClick={() => finish.current?.()}>
      <div
        ref={bookRef}
        className={'bk' + (start === 'open' ? ' rev' : '')}
        style={{ left: closedLeft, top: gy - BOARD, width: bcw, height: bch, transform: `translateX(${(openLeft - closedLeft) * pose.slide}px)`, opacity: pose.fade ? 0 : 1, ...still }}
      >
        {/* the back board under the page block */}
        <div className="bk-block" style={{ borderRadius: shut ? 14 : '4px 14px 14px 4px' }} />
        {/* the page block, 10 inside the boards at the top, bottom and opening edge: the open page */}
        <div className="bk-pages" style={{ top: BOARD, left: inset, width: pgW, height: ph }}>
          {sheet(index, upright ? 'all' : 'right')}
        </div>
        {/* the ribbon lies along the marked page by the spine; closed, only its tail shows below the cover */}
        <div
          className="bk-ribbon"
          style={{
            left: inset + 18,
            height: bch + 6,
            transform: `translateY(${pose.ribbonY}px)`,
            opacity: pose.ribbonAway ? 0 : 1,
            ...still,
          }}
        />
        {/* three leaves, the days before, riffle over after the cover */}
        {pose.leaves.map((deg, k) => (
          <div
            key={k}
            className={'bk-leaf' + (deg < -90 ? ' turned' : '')}
            style={{ top: BOARD, left: inset, width: pgW, height: ph, transform: turn(deg), zIndex: sheetZ(k + 1), ...still }}
          >
            <div className="bk-leaf-face">{leafFront(k)}</div>
            <div className="bk-leaf-face bk-leaf-back">{leafBack(k)}</div>
          </div>
        ))}
        {/* the cover, hinged at the spine: its face, and the plain inside of the cover on its back */}
        <div className={'bk-cover' + (pose.cover < -90 ? ' turned' : '')} style={{ transform: turn(pose.cover), zIndex: sheetZ(0), ...still }}>
          <div className="bk-face">
            <span className="cover">
              <CoverFace />
            </span>
          </div>
          <div className="bk-face bk-inside" />
          {/* the elastic strap near the opening edge, just in front of the cover's face; it slides off past the right edge */}
          <div
            className="bk-strap"
            style={{
              left: bcw * 0.857,
              width: bcw * 0.043,
              transform: pose.strapOff ? `translate3d(${pgW * 0.22}px, 0, 1px) rotate(7deg)` : 'translate3d(0, 0, 1px)',
              opacity: pose.strapOp,
              ...still,
            }}
          />
        </div>
      </div>
    </div>
  );
}
