import { useEffect, useRef, type RefObject } from 'react';

/**
 * An iOS-style scroll indicator for one scroll box, in place of the browser's scrollbar (hidden by
 * `.ios-scroll`): a 3 px rounded bar 3 px in from the box's right edge, as long as the visible share
 * of the content (at least 36 px), shown while scrolling and fading out 0.9 s after.
 *
 * `tone` is 'paper' (a dark bar, on the paper and the notes) or 'desk' (follows the light or dark
 * chrome). The bar is drawn in the box's positioned parent, so it never scrolls with the content.
 * Pass a ref the component already has, or use the one returned.
 */
export function useScrollIndicator<T extends HTMLElement>(tone: 'paper' | 'desk' = 'paper', given?: RefObject<T | null>) {
  const own = useRef<T>(null);
  const ref = given ?? own;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.add('ios-scroll');
    const bar = document.createElement('div');
    bar.className = 'scroll-ind ' + tone;
    bar.setAttribute('aria-hidden', 'true');
    // a second, sideways bar along the bottom edge, for a box that also scrolls sideways (the zoomed journal page)
    const hbar = document.createElement('div');
    hbar.className = 'scroll-ind h ' + tone;
    hbar.setAttribute('aria-hidden', 'true');
    let fade = 0;
    const place = () => {
      const max = el.scrollHeight - el.clientHeight;
      const hmax = el.scrollWidth - el.clientWidth;
      if (max <= 0 && hmax <= 0) return;
      const host = (el.offsetParent as HTMLElement | null) ?? document.body;
      const er = el.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      const x0 = er.left - hr.left - host.clientLeft + host.scrollLeft + el.clientLeft;
      const y0 = er.top - hr.top - host.clientTop + host.scrollTop + el.clientTop;
      if (max > 0) {
        if (bar.parentElement !== host) host.appendChild(bar);
        const track = el.clientHeight - 6;
        const h = Math.max(36, (track * el.clientHeight) / el.scrollHeight);
        bar.style.top = y0 + 3 + (el.scrollTop / max) * (track - h) + 'px';
        bar.style.left = x0 + el.clientWidth - 6 + 'px';
        bar.style.height = h + 'px';
        bar.classList.add('show');
      }
      if (hmax > 0) {
        if (hbar.parentElement !== host) host.appendChild(hbar);
        const track = el.clientWidth - 6;
        const w = Math.max(36, (track * el.clientWidth) / el.scrollWidth);
        hbar.style.left = x0 + 3 + (el.scrollLeft / hmax) * (track - w) + 'px';
        hbar.style.top = y0 + el.clientHeight - 6 + 'px';
        hbar.style.width = w + 'px';
        hbar.classList.add('show');
      } else hbar.remove();
      window.clearTimeout(fade);
      fade = window.setTimeout(() => {
        bar.classList.remove('show');
        hbar.classList.remove('show');
      }, 900);
    };
    el.addEventListener('scroll', place, { passive: true });
    return () => {
      el.removeEventListener('scroll', place);
      window.clearTimeout(fade);
      bar.remove();
      hbar.remove();
    };
  }, [ref, tone]);
  return own;
}
