// The automatic checks. collectCandidates runs inside the page (it is passed to
// page.evaluate, so it must not use anything from this file's scope) and returns
// candidates: things worth a look, not confirmed defects. Each one names the
// element in a way that stays the same between runs, so a candidate can be
// matched to a finding (or to a rejection) later.

export const CHECKS = {
  'page-scrolls-sideways': 'Scrolls sideways',
  'cut-off': 'Control cut off',
  'text-clipped': 'Text clipped',
  overlap: 'Controls overlap',
  'tap-target': 'Tap target under 44 px',
};

export function collectCandidates() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const TOL = 2;
  const INTERACTIVE = 'button, a[href], input, textarea, select, [role="button"], [role="tab"], [role="radio"], [role="checkbox"]';
  const TAPPABLE = 'button, a[href], [role="button"], [role="tab"], [role="radio"], [role="checkbox"], input[type="checkbox"], input[type="radio"]';
  const LAYER = '[role="dialog"], .sheet-wrap, .popover, .scene-wrap';
  const px = (n) => Math.round(n);

  const shown = (el) => {
    if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const disabled = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true';

  /** A name for the element that does not change between runs: label or class, plus up to two named ancestors. */
  const describe = (el) => {
    const part = (e) => {
      const tag = e.tagName.toLowerCase();
      const label = (e.getAttribute('aria-label') || '').split(':')[0].trim();
      if (label && !/\d/.test(label) && e.matches(INTERACTIVE)) return `${tag}[aria-label="${label}"]`;
      const cls = typeof e.className === 'string' ? e.className.trim().split(/\s+/)[0] : '';
      return cls ? `${tag}.${cls}` : tag;
    };
    const chain = [part(el)];
    for (let p = el.parentElement; p && p !== document.body && chain.length < 3; p = p.parentElement) {
      const s = part(p);
      if (s.includes('.') || s.includes('[')) chain.unshift(s);
    }
    return chain.join(' > ');
  };

  /** How much of the element is hidden by a clipping ancestor or the screen edge. Scrollable areas don't count. */
  const cut = (el) => {
    const r = el.getBoundingClientRect();
    // The part still showing, narrowed by each clipping ancestor in turn. What a
    // scroll area hides can be scrolled back, so only the part left after it is
    // tested against the boxes further out.
    let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    let by = null;
    let lostX = 0, lostY = 0; // hidden for good, not counting what scrolling brings back
    for (let p = el.parentElement; p; p = p.parentElement) {
      const cs = getComputedStyle(p);
      const clipX = cs.overflowX !== 'visible' || cs.clipPath !== 'none';
      const clipY = cs.overflowY !== 'visible' || cs.clipPath !== 'none';
      if (!clipX && !clipY) continue;
      const pr = p.getBoundingClientRect();
      const canScrollX = /auto|scroll/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1;
      const canScrollY = /auto|scroll/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1;
      if (clipX) {
        const over = Math.max(0, pr.left - x0) + Math.max(0, x1 - pr.right);
        if (over > TOL && !canScrollX) {
          lostX += over;
          by = by || p;
        }
        x0 = Math.max(x0, pr.left);
        x1 = Math.min(x1, pr.right);
      }
      if (clipY) {
        const over = Math.max(0, pr.top - y0) + Math.max(0, y1 - pr.bottom);
        if (over > TOL && !canScrollY) {
          lostY += over;
          by = by || p;
        }
        y0 = Math.max(y0, pr.top);
        y1 = Math.min(y1, pr.bottom);
      }
      if (x1 <= x0 || y1 <= y0) break; // scrolled fully out of an inner box
    }
    const visible = { x0: Math.max(x0, 0), y0: Math.max(y0, 0), x1: Math.min(x1, vw), y1: Math.min(y1, vh) };
    const root = document.documentElement;
    let screen = false;
    if (x1 > x0 && y1 > y0) {
      const overX = Math.max(0, -x0) + Math.max(0, x1 - vw);
      const overY = Math.max(0, -y0) + Math.max(0, y1 - vh);
      if (overX > TOL && root.scrollWidth <= vw + 1) (lostX += overX), (screen = true);
      if (overY > TOL && root.scrollHeight <= vh + 1) (lostY += overY), (screen = true);
    }
    const lost = Math.max(lostX, lostY);
    if (lost <= TOL) return { visible };
    const hidden = lostX >= r.width - 1 || lostY >= r.height - 1;
    const where = by && by !== document.body && by !== root ? describe(by) : 'the screen edge';
    return { visible, cut: true, hidden, lost: px(Math.min(lost, Math.max(r.width, r.height))), where };
  };

  const found = new Map();
  const add = (check, el, detail, r = el.getBoundingClientRect()) => {
    const element = el === document.documentElement ? 'page' : describe(el);
    const key = check + '|' + element;
    const rect = [px(r.left), px(r.top), px(r.width), px(r.height)];
    const hit = found.get(key);
    if (hit) {
      hit.count++;
      if (hit.rects.length < 12) hit.rects.push(rect);
    } else {
      found.set(key, { check, element, detail, count: 1, rects: [rect] });
    }
  };

  // 1. the page itself scrolls sideways
  const root = document.documentElement;
  if (root.scrollWidth > vw + 1) add('page-scrolls-sideways', root, `Content is ${root.scrollWidth}px wide on a ${vw}px screen.`, new DOMRect(0, 0, vw, vh));

  // ... or a part of it does: a menu or panel whose content is wider than itself. Nothing in this app
  // is meant to scroll sideways, and what sits past the edge is as good as cut off.
  for (const el of document.querySelectorAll('body *')) {
    if (el.scrollWidth <= el.clientWidth + 1 || !shown(el)) continue;
    if (!/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    add('page-scrolls-sideways', el, `Its content is ${el.scrollWidth}px wide in a ${el.clientWidth}px space.`);
  }

  const controls = [...document.querySelectorAll(INTERACTIVE)].filter(shown);
  const cutOf = new Map();

  // 2. controls cut off by the screen edge or by a clipping box
  for (const el of controls) {
    const c = cut(el);
    cutOf.set(el, c);
    if (!c.cut) continue;
    const r = el.getBoundingClientRect();
    add('cut-off', el, c.hidden ? `Fully hidden by ${c.where}.` : `${c.lost}px of ${px(r.width)}×${px(r.height)} hidden by ${c.where}.`);
  }

  // 3. text clipped inside its own box (an ellipsis is deliberate and is not reported, and neither is
  //    text hidden on purpose for screen readers: a 1 × 1 box, like the .sr-only screen titles)
  for (const el of document.querySelectorAll('body *')) {
    const field = el.matches('input:not([type="checkbox"]):not([type="radio"]), textarea');
    const hasText = field ? !!el.value : [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText || !shown(el)) continue;
    if (el.offsetWidth <= 1 && el.offsetHeight <= 1) continue;
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis') continue;
    const overX = el.scrollWidth - el.clientWidth;
    const overY = el.scrollHeight - el.clientHeight;
    if (overX > TOL && /hidden|clip/.test(cs.overflowX)) add('text-clipped', el, `Text is ${overX}px wider than its box.`);
    else if (overY > TOL && /hidden|clip/.test(cs.overflowY)) add('text-clipped', el, `Text is ${overY}px taller than its box.`);
  }

  // 4. controls sitting on top of each other (within the same layer; a menu over the page is fine)
  // Only the part of each control that is actually showing counts, so a list
  // scrolled underneath a footer is not an overlap.
  const layerOf = (el) => el.closest(LAYER) || document.body;
  const solid = controls
    .map((el) => ({ el, v: cutOf.get(el).visible }))
    .filter(({ v }) => v.x1 - v.x0 > 1 && v.y1 - v.y0 > 1 && (v.x1 - v.x0) * (v.y1 - v.y0) < vw * vh * 0.6);
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      const { el: a, v: ra } = solid[i];
      const { el: b, v: rb } = solid[j];
      if (a.contains(b) || b.contains(a) || layerOf(a) !== layerOf(b)) continue;
      const w = Math.min(ra.x1, rb.x1) - Math.max(ra.x0, rb.x0);
      const h = Math.min(ra.y1, rb.y1) - Math.max(ra.y0, rb.y0);
      if (w <= 4 || h <= 4) continue;
      if (w * h < 0.2 * Math.min((ra.x1 - ra.x0) * (ra.y1 - ra.y0), (rb.x1 - rb.x0) * (rb.y1 - rb.y0))) continue;
      const x = Math.min(ra.x0, rb.x0);
      const y = Math.min(ra.y0, rb.y0);
      add('overlap', a, `Overlaps ${describe(b)} by ${px(w)}×${px(h)}px.`, new DOMRect(x, y, Math.max(ra.x1, rb.x1) - x, Math.max(ra.y1, rb.y1) - y));
    }
  }

  // 5. tap targets under 44 by 44
  for (const el of controls) {
    if (!el.matches(TAPPABLE) || disabled(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) add('tap-target', el, `${px(r.width)}×${px(r.height)}px.`);
  }

  return [...found.values()];
}
