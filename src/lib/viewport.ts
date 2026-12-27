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

const PHONE_MQ = '(max-width: 600px), (max-height: 500px)';

/** A phone-sized screen right now (see usePhone), for sizing done outside React state. */
export const isPhone = () => window.matchMedia(PHONE_MQ).matches;

/** A phone-sized screen either way up (no iPad matches): the To Do switches to its phone layout, and the journal drops its Pencil tools. */
export function usePhone() {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE_MQ).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_MQ);
    const update = () => setPhone(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return phone;
}

/**
 * A desktop window: sideways and wider than the iPad (1180). There the shelf and every notebook stay in the middle, at
 * most 1160 wide (design canvas, "Desktop: one max width"). The media query in index.css is the same one.
 */
export const isDesktop = () => window.matchMedia('(orientation: landscape) and (min-width: 1181px)').matches;

/** Library rects of the notebook a screen was opened from, for the shared-element move. */
export const shelfRects: { journal?: DOMRect; pad?: DOMRect; overview?: DOMRect; goals?: DOMRect; recipes?: DOMRect } = {};

/** Transform that draws an element whose box is `to` in the box `from` (origin at the centre of `to`). */
export function flipTransform(from: DOMRect, to: DOMRect) {
  const s = from.width / to.width;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${s})`;
}

export const MOVE_EASE = 'cubic-bezier(.2,.8,.2,1)';
