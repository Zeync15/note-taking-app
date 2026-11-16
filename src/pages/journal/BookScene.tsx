import { useEffect, useRef, useState, type CSSProperties } from 'react';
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
 * The closed journal, its opening and its closing (SPEC 5.6, 5.7), as drawn on the
 * canvas (16 November 2026). The book is the same size closed, opening and open:
 * its boards are the open page's boards, so nothing grows or shrinks. Sideways it is
 * half the page wide, centred, and slides right as it opens until its spine is the
 * page's centre line, so its two open halves are the one full page; upright it is
 * the page's width and the cover swings away off the left edge.
 *
 * Closed, it waits for a tap on the cover or the ribbon's tail; while it opens or
 * closes, a tap anywhere skips to the end.
 */
export function BookScene({
  geom,
  start,
  shelf,
  onUnder,
  onOpened,
  onClosed,
}: {
  geom: BookGeom;
  start: 'closed' | 'open';
  shelf?: DOMRect; // where the cover sat in the Library
  onUnder: () => void; // the open page can show under the book now
  onOpened: () => void;
  onClosed: () => void;
}) {
  const { gx, gy, pw, ph, upright } = geom;
  const bcw = upright ? pw : pw / 2; // the cover; its left edge is the spine
  const bch = ph + 2 * BOARD;
  const closedLeft = upright ? gx : gx + (pw - bcw) / 2;
  const openLeft = upright ? gx : gx + pw / 2;
  const pgW = bcw - BOARD;
  const persp = 8 * bcw; // grows with the book, so a turning sheet looks the same at every size
  const hinge = (deg: number) => `perspective(${persp}px) rotateY(${deg}deg)`;

  const [pose, setPose] = useState<Pose>(start === 'open' ? OPEN : CLOSED);
  const poseRef = useRef(pose);
  const [busy, setBusy] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finish = useRef<(() => void) | null>(null);
  const cb = useRef({ onUnder, onOpened, onClosed });
  cb.current = { onUnder, onOpened, onClosed };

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
    if (!scene || !book || !shelf || reducedMotion()) return;
    const r = book.getBoundingClientRect();
    scene.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
    scene.animate([{ transform: flipTransform(shelf, r) }, { transform: 'none' }], { duration: MOVE_MS, easing: MOVE_EASE });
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
    // strap off, ribbon tug, cover and three leaves, ribbon put aside, then the open page
    later(20, () => set({ strapOff: true, strapOp: 0 }));
    later(330, () => set({ ribbonY: -16 }));
    later(520, () => set({ ribbonY: -6 }));
    later(600, () => set({ slide: 1, cover: -180 }));
    [690, 760, 820].forEach((ms, i) =>
      later(ms, () => {
        const lv = [...poseRef.current.leaves] as Pose['leaves'];
        lv[i] = -180;
        set({ leaves: lv });
      }),
    );
    // once past upright, each sheet lands on top of the ones before it
    [930, 1020, 1090, 1150].forEach((ms, i) => later(ms, () => set({ landed: i + 1 })));
    later(1900, () => set({ ribbonAway: true }));
    later(2260, () => cb.current.onUnder());
    later(2290, () => set({ fade: true }));
    later(2560, done);
  }

  function close() {
    setBusy(true);
    const done = () => {
      clear();
      finish.current = null;
      // the closed book fades where it lies, and the Library follows
      const ms = reducedMotion() ? 0 : 200;
      const fade = sceneRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease', fill: 'forwards' });
      // a page in the background never finishes its animations, so a timer backs the fade up
      const timer = new Promise((r) => setTimeout(r, ms + 50));
      void Promise.race([fade?.finished ?? Promise.resolve(), timer]).then(
        () => cb.current.onClosed(),
        () => cb.current.onClosed(),
      );
    };
    finish.current = () => {
      set(CLOSED);
      done();
    };
    if (reducedMotion()) {
      later(200, done);
      return;
    }
    // the opening in reverse, at the same size: the ribbon swings back, the leaves and then the cover fall back over,
    // the book slides back to the centre, and the strap goes back on
    later(80, () => set({ ribbonAway: false, ribbonY: -6 }));
    [
      [2, 600],
      [1, 660],
      [0, 720],
    ].forEach(([i, ms]) =>
      later(ms, () => {
        const lv = [...poseRef.current.leaves] as Pose['leaves'];
        lv[i] = 0;
        set({ leaves: lv });
      }),
    );
    later(780, () => set({ cover: 0 }));
    [1025, 1085, 1145, 1205].forEach((ms, k) => later(ms, () => set({ landed: 3 - k })));
    later(640, () => set({ slide: 0 }));
    later(1750, () => set({ strapOff: false, strapOp: 1, ribbonY: 0 }));
    later(2250, done);
  }

  useEffect(() => {
    if (start === 'open') {
      // start fully open, with no transition, then play the closing once that has been drawn
      later(30, close);
    } else growFromShelf();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a sheet past upright lands on the left stack, above the ones that landed before it (cover first)
  const sheetZ = (i: number) => (i < pose.landed ? 3 + i : 20 - i);
  const shut = pose.cover === 0;
  const still: CSSProperties = start === 'open' && !busy ? { transition: 'none' } : {};

  return (
    <div ref={sceneRef} className="scene" aria-label="Closed journal" onClick={() => finish.current?.()}>
      <div
        ref={bookRef}
        className="bk"
        style={{ left: closedLeft, top: gy - BOARD, width: bcw, height: bch, transform: `translateX(${(openLeft - closedLeft) * pose.slide}px)`, opacity: pose.fade ? 0 : 1, ...still }}
      >
        {/* the back board under the page block */}
        <div className="bk-block" style={{ borderRadius: shut ? 14 : '4px 14px 14px 4px' }} />
        {/* the page block, 10 inside the boards at the top, bottom and opening edge */}
        <div className="bk-pages" style={{ top: BOARD, width: pgW, height: ph }} />
        {/* the ribbon lies along the marked page by the spine; closed, only its tail shows below the cover */}
        <div
          className="bk-ribbon"
          style={{
            height: bch + 6,
            transform: pose.ribbonAway ? `translate(${pgW * 0.35}px, ${-ph * 0.12}px) rotate(-24deg)` : `translateY(${pose.ribbonY}px)`,
            opacity: pose.ribbonAway ? 0 : 1,
            ...still,
          }}
        />
        {/* three blank leaves riffle over after the cover */}
        {pose.leaves.map((deg, i) => (
          <div key={i} className="bk-leaf" style={{ top: BOARD, width: pgW - 2, height: ph - 2, transform: hinge(deg), zIndex: sheetZ(i + 1), ...still }} />
        ))}
        {/* the cover, hinged at the spine: its face, and the plain inside of the cover on its back */}
        <div className={'bk-cover' + (pose.cover < -90 ? ' turned' : '')} style={{ transform: hinge(pose.cover), zIndex: sheetZ(0), ...still }}>
          <div className="bk-face">
            <span className="cover">
              <CoverFace />
            </span>
          </div>
          <div className="bk-face bk-inside" />
        </div>
        {/* the elastic strap near the opening edge; it slides off past the right edge */}
        <div
          className="bk-strap"
          style={{ left: bcw * 0.857, width: bcw * 0.043, transform: pose.strapOff ? `translateX(${pgW * 0.22}px) rotate(7deg)` : 'none', opacity: pose.strapOp, ...still }}
        />
        {/* closed: tap the cover, or the ribbon's tail (a 44 × 64 target of its own), to open */}
        {start === 'closed' && !busy && (
          <>
            <button type="button" className="bk-open" aria-label="Open the journal" onClick={(e) => (e.stopPropagation(), open())} />
            <button type="button" className="bk-ribbon-btn" aria-label="Pull the ribbon to open" style={{ top: bch - 54 }} onClick={(e) => (e.stopPropagation(), open())} />
          </>
        )}
      </div>
    </div>
  );
}
