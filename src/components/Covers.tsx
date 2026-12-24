import { useMemo, type CSSProperties } from 'react';
import { SIGNATURE, TODO_PHOTO } from '@/lib/assets';

/** ~150 light blue and gold flecks from a fixed seed, so they never move. */
function useSpeckles() {
  return useMemo(() => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    return Array.from({ length: 150 }, () => {
      const gold = rnd() < 0.42;
      const big = rnd() < 0.18;
      const w = (big ? 2.6 : 1.4) + rnd() * 1.4;
      const style: CSSProperties = {
        left: 4 + rnd() * 94 + '%',
        top: 1 + rnd() * 97.5 + '%',
        width: w + 'px',
        height: w * (0.6 + rnd() * 0.6) + 'px',
        borderRadius: rnd() < 0.5 ? '1px' : '50%',
        transform: `rotate(${Math.round(rnd() * 180)}deg)`,
        background: gold ? '#C9A85A' : '#8FD3E8',
        opacity: +(0.65 + rnd() * 0.35).toFixed(2),
      };
      return style;
    });
  }, []);
}

/** The navy journal cover face: spine, speckles and the yellow signature. */
export function CoverFace() {
  const specks = useSpeckles();
  return (
    <>
      <span className="spine" />
      {specks.map((s, i) => (
        <span key={i} className="speck" style={s} />
      ))}
      <span className="logo">
        <img alt="Ze Yen" src={SIGNATURE} draggable={false} />
      </span>
    </>
  );
}

/** Closed journal as it sits in the Library. */
export function LibraryJournal() {
  return (
    <span className="holder">
      <span className="lib-ribbon" />
      <span className="lib-cover-shadow" />
      <span className="cover">
        <CoverFace />
      </span>
      <span className="strap" style={{ left: '85.7%' }} />
    </span>
  );
}

/** Overview: a round pie of ten equal slices in ten colours (clockwise from the top), cream lines between. */
const PIE = ['#E8453C', '#F58A1F', '#FFC914', '#8DC63F', '#1FAE5B', '#14B8B0', '#2F86E8', '#5A4FE0', '#A846DB', '#EE4592'];
const PIE_PATHS = (() => {
  const pt = (k: number) => {
    const a = ((-90 + 36 * k) * Math.PI) / 180;
    return `${(100 + 98 * Math.cos(a)).toFixed(2)} ${(100 + 98 * Math.sin(a)).toFixed(2)}`;
  };
  return PIE.map((_, k) => `M100 100 L${pt(k)} A98 98 0 0 1 ${pt(k + 1)} Z`);
})();

/** Long term goals: a dotted trail winding up a snow-capped peak to a red flag, at golden hour, edge to edge. */
export function LibraryGoals() {
  return (
    <span className="holder">
      <span className="lib-cover-shadow" />
      <span className="goals-cover">
        <svg viewBox="0 0 110 146.67" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle cx="84" cy="80" r="21" fill="#F4A64A" />
          <path d="M0 147V96L60 40L110 98V147Z" fill="#8A6F69" />
          <path d="M60 40L48 54L56 51L60 56L65 50L72 54Z" fill="#FBF1E4" />
          <path d="M0 147V108L34 96L52 108L74 92L110 112V147Z" fill="#8C8E4F" />
          <path d="M0 147V126L40 118L66 130L92 120L110 128V147Z" fill="#5F6B38" />
          <path d="M36 140C70 132 30 118 64 108S40 90 62 80S52 62 60 52" fill="none" stroke="#F3DDB2" strokeWidth="2.4" strokeDasharray="3 4" strokeLinecap="round" />
          <line x1="60" y1="40" x2="60" y2="22" stroke="#3B2E22" strokeWidth="1.6" />
          <path d="M60 22L72 26L60 30Z" fill="#C8392F" />
        </svg>
      </span>
    </span>
  );
}

/**
 * Recipes: a tomato-red cooking pot standing on the shelf by itself, not a book (design canvas, Proposed changes, row
 * 10, 24 December 2026). A square, like the pad and the pie: a lid with a knob, a handle each side, three wisps of
 * steam in the journal's gold and a green sprig on its front. It is three layers of the same square, so the opening
 * can take the lid off and let the steam fade: the pot (with its mouth, hidden under the lid), the steam, the lid.
 */
export function LibraryRecipes() {
  return (
    <span className="holder">
      <span className="pot">
        <svg className="pot-body" viewBox="0 0 200 200" aria-hidden="true">
          <g transform="translate(0 8)">
            <rect x="8" y="108" width="34" height="16" rx="8" fill="#8E2E20" />
            <rect x="158" y="108" width="34" height="16" rx="8" fill="#8E2E20" />
            {/* the mouth, seen once the lid is off: the far rim and the dark inside */}
            <ellipse cx="100" cy="91" rx="72" ry="8" fill="#8E2E20" />
            <ellipse cx="100" cy="91" rx="66" ry="5.5" fill="#4A160F" />
            <path d="M32 96H168V146C168 164 154 176 136 176H64C46 176 32 164 32 146Z" fill="#B8402E" />
            <path d="M39 160C44 170 53 176 64 176H136C147 176 156 170 161 160Z" fill="rgba(0,0,0,0.16)" />
            <path d="M46 110V144C46 152 49 158 54 162" fill="none" stroke="#D2634E" strokeWidth="6" strokeLinecap="round" />
            <rect x="26" y="88" width="148" height="11" rx="5.5" fill="#8E2E20" />
            <g transform="translate(100 134) scale(1.6) translate(-59 -68.5)">
              <path d="M57 77c-10-2-13-10-11-17 8 1 13 8 11 17z" fill="#8FC456" />
              <path d="M58 77c0-9 6-15 14-14 0 8-6 14-14 14z" fill="#B9DD7A" />
            </g>
          </g>
        </svg>
        <svg className="pot-steam" viewBox="0 0 200 200" aria-hidden="true">
          <g transform="translate(0 8)" fill="none" stroke="#C9A85A" strokeWidth="5" strokeLinecap="round">
            <path d="M76 44c-7-6 7-11 0-17s7-11 0-17" />
            <path d="M100 44c-7-7 7-12 0-19s7-12 0-19" />
            <path d="M124 44c-7-6 7-11 0-17s7-11 0-17" />
          </g>
        </svg>
        <svg className="pot-lid" viewBox="0 0 200 200" aria-hidden="true">
          <g transform="translate(0 8)">
            <rect x="88" y="52" width="24" height="14" rx="6" fill="#8E2E20" />
            <path d="M30 92C30 72 60 62 100 62S170 72 170 92Z" fill="#C9503C" />
            <path d="M54 80C62 73 76 69 92 68" fill="none" stroke="#E07B66" strokeWidth="4" strokeLinecap="round" />
            <rect x="26" y="88" width="148" height="6" rx="3" fill="#8E2E20" />
          </g>
        </svg>
      </span>
    </span>
  );
}

export function LibraryPie() {
  return (
    <span className="holder">
      <span className="pie">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <g stroke="#F7F3EA" strokeWidth="1.5" strokeLinejoin="round">
            {PIE_PATHS.map((d, k) => (
              <path key={k} d={d} fill={PIE[k]} />
            ))}
          </g>
        </svg>
      </span>
    </span>
  );
}

/** The Weekly To Do sticky-note pad with the signpost photo on top. */
export function LibraryPad() {
  return (
    <span className="holder">
      <span className="note-pad">
        <span className="pn l1" />
        <span className="pn l2" />
        <span className="pn l3" />
        <span className="pn l4" />
        <span className="pn-curl" />
        <span className="pn top">
          <img alt="" src={TODO_PHOTO} draggable={false} />
        </span>
      </span>
    </span>
  );
}
