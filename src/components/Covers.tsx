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

/** Recipes: a cookbook in tomato red, a plate with a sprig on it between a fork and a knife; a darker spine, like the journal's. */
export function LibraryRecipes() {
  return (
    <span className="holder">
      <span className="lib-cover-shadow" />
      <span className="recipes-cover">
        <svg viewBox="0 0 110 146.67" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect x="0" y="0" width="5" height="146.67" fill="rgba(0,0,0,0.2)" />
          <circle cx="57.5" cy="73" r="30" fill="#FBF1E4" />
          <circle cx="57.5" cy="73" r="21" fill="none" stroke="#E6D3B6" strokeWidth="1.6" />
          <path d="M57 77c-10-2-13-10-11-17 8 1 13 8 11 17z" fill="#5F6B38" />
          <path d="M58 77c0-9 6-15 14-14 0 8-6 14-14 14z" fill="#8C8E4F" />
          <path d="M15 46v10a4 4 0 0 0 8 0V46M19 46v54" fill="none" stroke="#FBF1E4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M98 100V46c-5 4-7 14-6 26h6" fill="#FBF1E4" stroke="#FBF1E4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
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
