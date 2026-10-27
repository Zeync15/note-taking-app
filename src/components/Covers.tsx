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
          <span className="pn-strip" />
        </span>
      </span>
    </span>
  );
}
