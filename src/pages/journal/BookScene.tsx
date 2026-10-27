import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CoverFace } from '@/components/Covers';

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

/**
 * The closed journal and its opening and closing sequences (SPEC 5.6, 5.7),
 * ported from the prototype. Each turning sheet has its own perspective
 * transform and z-index; a shared preserve-3d scene z-fights in Safari.
 */
export function BookScene({
  geom,
  start,
  autoPlay,
  leftPage,
  rightPage,
  onOpened,
  onClosed,
}: {
  geom: BookGeom;
  start: 'closed' | 'open';
  autoPlay: boolean;
  leftPage: ReactNode;
  rightPage: ReactNode;
  onOpened: () => void;
  onClosed: () => void;
}) {
  const { pw, ph, landscape } = geom;
  const x0 = landscape ? pw : 0; // where the closed book sits inside the group
  const groupRef = useRef<HTMLDivElement>(null);
  const flipRefs = useRef<(HTMLDivElement | null)[]>([]); // cover, 3 leaves, marked page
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
    later(600, () => landscape && (group.style.transform = 'translateX(0)'));
    flippers.forEach((el, i) => {
      later(OPEN_STARTS[i], () => (el.style.transform = FLIPPED));
      // once past upright, each sheet lands on top of the ones before it
      later(OPEN_STARTS[i] + 330, () => (el.style.zIndex = String(2 + i)));
    });
    later(1560, () => !landscape && flippers.forEach((el) => (el.style.opacity = '0')));
    // 4. the ribbon is lifted out of the gutter and put aside
    later(1900, () => {
      ribbon.style.transition = 'transform .45s cubic-bezier(.4,0,.6,1), opacity .35s ease .1s';
      ribbon.style.transform = ribbonAway;
      ribbon.style.opacity = '0';
    });
    later(2380, finish);
  }

  function close() {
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
      cb.current.onClosed();
    };
    skipTo.current = finish;
    // 1. lay the ribbon back along today's page
    later(80, () => {
      ribbon.style.transition = 'transform .45s cubic-bezier(.3,0,.3,1), opacity .2s';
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
    // 3. the strap goes back on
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
      later(250, open);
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
  const flipperStyle = (i: number): CSSProperties =>
    isOpen ? { ...sheet, ...noTransition, transform: FLIPPED, zIndex: 2 + i } : { ...sheet, transform: FLAT, zIndex: 20 - i };

  return (
    <div className="scene" aria-label="Closed journal" onClick={() => running.current && skipTo.current?.()}>
      <div
        ref={groupRef}
        className="group"
        style={{ left: geom.gx, top: geom.gy, width: landscape ? 2 * pw : pw, height: ph, transform: landscape && !isOpen ? `translateX(${-pw / 2}px)` : 'none', ...noTransition }}
      >
        <div className="block" style={{ ...sheet, zIndex: 0 }} />
        <div className="sheet" style={{ ...sheet, zIndex: 1 }}>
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
        <div ref={(el) => void (flipRefs.current[0] = el)} className="hinge" style={flipperStyle(0)}>
          <div className="face front">
            <button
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
        <div ref={strapRef} className="strap" style={{ left: x0 + pw * 0.857, width: pw * 0.043, zIndex: 30, ...(isOpen ? { transform: strapOff, opacity: 0, transition: 'none' } : {}) }} />
        <div
          ref={ribbonRef}
          className="ribbon"
          style={{ left: x0 + 4, top: -6, height: ph + 56, transformOrigin: 'top center', zIndex: 2, ...(isOpen ? { transform: ribbonAway, opacity: 0, transition: 'none' } : {}) }}
        />
        {!isOpen && (
          <>
            <button
              ref={ribbonBtnRef}
              className="ribbon-btn"
              type="button"
              aria-label="Pull the ribbon to open"
              style={{ left: x0 + 4 - 18, top: ph - 2, zIndex: 30 }}
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
            />
            <div ref={hintRef} className="open-hint" style={{ top: ph + 66, left: x0 + pw / 2 }}>
              Tap to open
            </div>
          </>
        )}
      </div>
    </div>
  );
}
