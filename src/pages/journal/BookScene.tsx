import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CoverFace } from '@/components/Covers';
import { reducedMotion } from '@/lib/assets';
import { MOVE_EASE } from '@/lib/viewport';

export interface BookGeom {
  gx: number; // left of the spread (or single page) on screen
  gy: number;
  pw: number; // one page
  ph: number;
  landscape: boolean;
}

const FLAT = 'perspective(2400px) rotateY(0deg)';
const FLIPPED = 'perspective(2400px) rotateY(-180deg)';
const OPEN_STARTS = [600, 690, 760, 820, 880];
const CLOSE_STARTS = [600, 660, 720, 780, 860];
const BOARD = 10; // the cover overhangs the page block by this much
const MOVE_MS = 450; // shelf to desk

/**
 * The closed journal and its opening and closing sequences (SPEC 5.6, 5.7),
 * ported from the prototype. Each turning sheet has its own perspective
 * transform and z-index; a shared preserve-3d scene z-fights in Safari.
 */
export function BookScene({
  geom,
  start,
  autoPlay,
  shelf,
  leftPage,
  rightPage,
  onOpened,
  onClosed,
}: {
  geom: BookGeom;
  start: 'closed' | 'open';
  autoPlay: boolean;
  shelf?: DOMRect; // where the cover sat in the Library
  leftPage: ReactNode;
  rightPage: ReactNode;
  onOpened: () => void;
  onClosed: () => void;
}) {
  const { pw, ph, landscape } = geom;
  const x0 = landscape ? pw : 0; // where the closed book sits inside the group
  const cw = pw + BOARD; // cover board
  const sceneRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const flipRefs = useRef<(HTMLDivElement | null)[]>([]); // cover, 3 leaves, marked page
  const coverRef = useRef<HTMLButtonElement>(null);
  const strapRef = useRef<HTMLDivElement>(null);
  const ribbonRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const ribbonBtnRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const running = useRef(false);
  const skipTo = useRef<(() => void) | null>(null);
  const cb = useRef({ onOpened, onClosed });
  cb.current = { onOpened, onClosed };

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const strapOff = `translateX(${pw * 0.22}px) rotate(7deg)`;
  const ribbonAway = `translate(${pw * 0.35}px, ${-ph * 0.12}px) rotate(-24deg)`;

  /** Grow the whole scene from the shelf spot onto the desk, keyed on the closed cover. */
  function growFromShelf(): Promise<void> {
    const scene = sceneRef.current;
    const cover = coverRef.current;
    if (!scene || !cover || !shelf || reducedMotion()) return Promise.resolve();
    const r = cover.getBoundingClientRect();
    scene.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
    // The book fills the screen, so sideways it is wider than the 3 : 4 shelf cover: grow each axis on its own.
    const dx = shelf.left + shelf.width / 2 - (r.left + r.width / 2);
    const dy = shelf.top + shelf.height / 2 - (r.top + r.height / 2);
    const from = `translate(${dx}px, ${dy}px) scale(${shelf.width / r.width}, ${shelf.height / r.height})`;
    const anim = scene.animate([{ transform: from }, { transform: 'none' }], { duration: MOVE_MS, easing: MOVE_EASE });
    return anim.finished.then(
      () => undefined,
      () => undefined,
    );
  }

  function open() {
    if (running.current) return;
    running.current = true;
    const flippers = flipRefs.current.filter(Boolean) as HTMLDivElement[];
    const strap = strapRef.current!;
    const ribbon = ribbonRef.current!;
    const group = groupRef.current!;
    const finish = () => {
      clear();
      running.current = false;
      skipTo.current = null;
      cb.current.onOpened();
    };
    skipTo.current = finish;
    if (hintRef.current) hintRef.current.style.opacity = '0';
    if (ribbonBtnRef.current) ribbonBtnRef.current.style.display = 'none';
    // 1. slip the elastic strap off the edge
    later(0, () => {
      strap.style.transform = strapOff;
      strap.style.opacity = '0';
    });
    // 2. tug the ribbon
    later(330, () => (ribbon.style.transform = 'translateY(-16px)'));
    later(520, () => (ribbon.style.transform = 'translateY(-6px)'));
    // 3. the book splits open at the ribbon: cover, three leaves, then the marked page
    later(600, () => {
      group.classList.remove('shut');
      if (landscape) group.style.transform = 'translateX(0)';
    });
    flippers.forEach((el, i) => {
      later(OPEN_STARTS[i], () => (el.style.transform = FLIPPED));
      // once past upright, each sheet lands on top of the ones before it
      later(OPEN_STARTS[i] + 330, () => (el.style.zIndex = String(2 + i)));
    });
    later(1560, () => !landscape && flippers.forEach((el) => (el.style.opacity = '0')));
    // 4. the ribbon is whisked off the spine and put aside
    later(1900, () => {
      ribbon.style.transition = 'transform .22s cubic-bezier(.4,0,.6,1), opacity .18s ease .04s';
      ribbon.style.transform = ribbonAway;
      ribbon.style.opacity = '0';
    });
    later(2150, finish);
  }

  function close() {
    if (running.current) return;
    running.current = true;
    const flippers = flipRefs.current.filter(Boolean) as HTMLDivElement[];
    const strap = strapRef.current!;
    const ribbon = ribbonRef.current!;
    const group = groupRef.current!;
    // The closed book stays its size and fades out where it lies; the Library fades in.
    const finish = () => {
      clear();
      skipTo.current = null;
      const fade = sceneRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reducedMotion() ? 0 : 200, easing: 'ease', fill: 'forwards' });
      void (fade?.finished ?? Promise.resolve()).then(
        () => {
          running.current = false;
          cb.current.onClosed();
        },
        () => undefined,
      );
    };
    skipTo.current = finish;
    // 1. lay the ribbon back along the spine
    later(80, () => {
      ribbon.style.transition = 'transform .22s cubic-bezier(.3,0,.3,1), opacity .12s';
      ribbon.style.transform = 'none';
      ribbon.style.opacity = '1';
    });
    // 2. the sheets fall back over it: marked page first, cover last
    const order = flippers.slice().reverse();
    later(640, () => landscape && (group.style.transform = `translateX(${-pw / 2}px)`));
    order.forEach((el, i) => {
      if (!landscape) el.style.opacity = '1';
      later(CLOSE_STARTS[i], () => (el.style.transform = FLAT));
      later(CLOSE_STARTS[i] + 400, () => (el.style.zIndex = String(16 + i)));
    });
    // 3. the strap goes back on; once the cover has landed (~1710 ms), only it shows again
    later(2000, () => group.classList.add('shut'));
    later(1750, () => {
      strap.style.transition = 'transform .4s cubic-bezier(.2,.7,.3,1), opacity .25s';
      strap.style.transform = 'none';
      strap.style.opacity = '1';
    });
    later(2250, finish);
  }

  // Start state. For 'open', place everything at the end of the opening sequence
  // with transitions off, then turn them back on and play the closing sequence.
  useEffect(() => {
    if (start === 'open') {
      const els = [groupRef.current, strapRef.current, ribbonRef.current, ...flipRefs.current] as HTMLElement[];
      void groupRef.current?.offsetWidth;
      els.forEach((el) => el && (el.style.transition = ''));
      close();
    } else if (autoPlay) {
      // Grow from the shelf onto the desk, then open straight away.
      if (shelf && !reducedMotion()) void growFromShelf().then(() => later(60, open));
      else later(250, open);
    }
    return () => {
      clear();
      running.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isOpen = start === 'open';
  const noTransition: CSSProperties = isOpen ? { transition: 'none' } : {};
  const sheet: CSSProperties = { left: x0, width: pw, height: ph };
  const board: CSSProperties = { left: x0, top: -BOARD, width: cw, height: ph + 2 * BOARD };
  const flipperStyle = (i: number, box: CSSProperties = sheet): CSSProperties =>
    isOpen ? { ...box, ...noTransition, transform: FLIPPED, zIndex: 2 + i } : { ...box, transform: FLAT, zIndex: 20 - i };

  return (
    <div ref={sceneRef} className="scene" aria-label="Closed journal" onClick={() => running.current && skipTo.current?.()}>
      <div
        ref={groupRef}
        className={'group' + (isOpen ? '' : ' shut')}
        style={{ left: geom.gx, top: geom.gy, width: landscape ? 2 * pw : pw, height: ph, transform: landscape && !isOpen ? `translateX(${-pw / 2}px)` : 'none', ...noTransition }}
      >
        {/* the back board under the page block */}
        <div className="block" style={{ ...board, zIndex: 0 }} />
        <div className="scene-page" style={{ ...sheet, zIndex: 1 }}>
          {rightPage}
        </div>
        {/* The marked page lands last; its back is the left page of today's spread. */}
        <div ref={(el) => void (flipRefs.current[4] = el)} className="hinge paper" style={flipperStyle(4)}>
          <div className="face" />
          <div className="face back">{leftPage}</div>
        </div>
        {[2, 1, 0].map((n) => (
          <div key={n} ref={(el) => void (flipRefs.current[1 + n] = el)} className="leaf" style={{ ...flipperStyle(1 + n), width: pw - 2, height: ph - 2 }} />
        ))}
        <div ref={(el) => void (flipRefs.current[0] = el)} className="hinge board" style={flipperStyle(0, board)}>
          <div className="face front">
            <button
              ref={coverRef}
              type="button"
              className="cover"
              aria-label="Open the journal"
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
            >
              <CoverFace />
            </button>
          </div>
          <div className="face back inside" />
        </div>
        {/* As wide as on a 3 : 4 cover of this height, so the wide sideways cover keeps a slim strap. */}
        <div
          ref={strapRef}
          className="strap"
          style={{ left: x0 + cw * 0.857, width: Math.min(cw, ph * 0.75) * 0.043, top: -BOARD - 3, bottom: -BOARD - 3, zIndex: 30, ...(isOpen ? { transform: strapOff, opacity: 0, transition: 'none' } : {}) }}
        />
        {/* The ribbon lies on top of the pages along the spine, never in a gap between them. */}
        <div
          ref={ribbonRef}
          className="ribbon"
          style={{ left: x0 - 4, top: -6, height: ph + 56, transformOrigin: 'top center', zIndex: 15, ...(isOpen ? { transform: ribbonAway, opacity: 0, transition: 'none' } : {}) }}
        />
        {!isOpen && (
          <>
            <button
              ref={ribbonBtnRef}
              className="ribbon-btn"
              type="button"
              aria-label="Pull the ribbon to open"
              style={{ left: x0 - 22, top: ph + BOARD - 2, zIndex: 30 }}
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
            />
            {!autoPlay && (
              <div ref={hintRef} className="open-hint" style={{ top: ph + BOARD + 54, left: x0 + pw / 2 }}>
                Tap to open
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
