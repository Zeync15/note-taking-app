import { useEffect, useState } from 'react';

/** Upright (portrait) or sideways, from the available size rather than the device; updates live on rotation. */
export function usePortrait() {
  const [portrait, setPortrait] = useState(() => window.innerWidth < window.innerHeight);
  useEffect(() => {
    const update = () => setPortrait(window.innerWidth < window.innerHeight);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return portrait;
}

/** Library rects of the notebook a screen was opened from, for the shared-element move. */
export const shelfRects: { journal?: DOMRect; pad?: DOMRect } = {};

/** Transform that draws an element whose box is `to` in the box `from` (origin at the centre of `to`). */
export function flipTransform(from: DOMRect, to: DOMRect) {
  const s = from.width / to.width;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${s})`;
}

export const MOVE_EASE = 'cubic-bezier(.2,.8,.2,1)';
