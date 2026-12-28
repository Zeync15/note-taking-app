import type { PageFlip } from 'page-flip/dist/js/page-flip.module.js';

/*
 * page-flip's turn, as the journal turns its pages (and the overview, one page at a time upright), shared by both.
 */

export type Point = { x: number; y: number };
export interface FlipController {
  calc: { getPosition(): Point; getCorner(): 'top' | 'bottom'; getDirection(): 0 | 1; calc(p: Point): boolean } | null; // 0 forward, 1 back
  render: { finishAnimation(): void; convertToBook(p: Point): Point; getRect(): { left: number; height: number; pageWidth: number } };
  bottomPage: unknown;
  getBoundsRect(): { height: number; pageWidth: number };
  getDirectionByPoint(p: Point): 0 | 1;
  checkDirection(direction: 0 | 1): boolean;
  start(globalPos: Point): boolean;
  fold(globalPos: Point): void;
  setState(state: 'flipping'): void;
  animateFlippingTo(start: Point, dest: Point, isTurned: boolean, needReset?: boolean): void;
  stopMove(): void;
  flipPrev(corner: 'top' | 'bottom'): void;
}

/**
 * Going back is the next-day curl, mirrored (17 November 2026): it starts as a fold at the page's bottom-left corner,
 * follows the finger to the right and opens onto the day before, exactly as going forward starts at the bottom-right
 * corner and opens onto the next day. page-flip's own backward turn instead slides a flat sheet in from the left.
 *
 * While a backward turn runs, the book is flipped left to right (the `mirror` class; each page's contents are flipped
 * back in index.css, so nothing reads backwards), finger positions are mirrored to match, and page-flip plays its
 * ordinary forward curl with the day before as the page underneath. When it lands, the day before becomes the page;
 * let go before the middle and it springs back onto the day you were on. Either way the mirror comes off once the
 * book is still.
 */
export function mirrorTurnBack(pf: PageFlip, book: HTMLElement) {
  const flip = (pf as unknown as { flipController: FlipController }).flipController;
  const app = pf as unknown as { turnToNextPage(): void };
  let target: number | null = null; // the day before, while a backward turn runs
  // positions are measured from the book’s own left edge, not the screen’s
  const mirror = (p: Point): Point => ({ x: book.getBoundingClientRect().width - p.x, y: p.y });
  const enter = (cur: number) => {
    target = cur - 1;
    book.classList.add('mirror');
    // a finished turn lands on the day before, not the next day
    app.turnToNextPage = () => pf.turnToPage(cur - 1);
  };
  const leave = () => {
    if (target === null) return;
    target = null;
    book.classList.remove('mirror');
    delete (app as Partial<typeof app>).turnToNextPage;
  };
  pf.on('changeState', (e) => {
    if (e.data === 'read') leave();
  });

  // page-flip's forward start, with the day before as the page underneath (and allowed on the last day)
  const start = flip.start.bind(flip);
  const check = flip.checkDirection.bind(flip);
  flip.checkDirection = (direction) => (target !== null ? true : check(direction));
  flip.start = (globalPos) => {
    const ok = start(globalPos);
    if (ok && target !== null) flip.bottomPage = pf.getPage(target);
    return ok;
  };

  // a drag: a backward one becomes a mirrored forward one, its corner on the finger
  const fold = flip.fold.bind(flip);
  flip.fold = (globalPos) => {
    if (target === null && !flip.calc && flip.getDirectionByPoint(flip.render.convertToBook(globalPos)) === 1) {
      const cur = pf.getCurrentPageIndex();
      if (cur < 1) return;
      enter(cur);
    }
    fold(target !== null ? mirror(globalPos) : globalPos);
  };

  // a quick swipe back, or a turn back in code (flip(page) going back): the forward turn, mirrored
  flip.flipPrev = (corner) => {
    if (flip.calc) flip.render.finishAnimation();
    const cur = pf.getCurrentPageIndex();
    if (cur < 1) return;
    enter(cur);
    const rect = flip.render.getRect();
    // where page-flip's own flipNext starts: the right-hand corner (the left one, once mirrored)
    if (!flip.start({ x: rect.left + rect.pageWidth * 2 - 10, y: corner === 'top' ? 1 : rect.height - 2 }) || !flip.calc) return leave();
    flip.setState('flipping');
    const lift = rect.height / 10;
    const bottom = flip.calc.getCorner() === 'bottom';
    const begun = { x: rect.pageWidth - lift, y: bottom ? rect.height - lift : lift };
    flip.calc.calc(begun);
    flip.animateFlippingTo(begun, { x: -rect.pageWidth, y: bottom ? rect.height : 0 }, true);
  };
}

/**
 * Every page is soft paper, so every turn is the same curl. page-flip pairs pages into two-page spreads even when it
 * shows one page, and makes a last page with no partner a hard back cover, which swings stiffly instead of curling.
 */
export function everyPageSoft(pf: PageFlip) {
  for (let i = 0; i < pf.getPageCount(); i++) (pf.getPage(i) as { setDensity(d: 'soft' | 'hard'): void }).setDensity('soft');
}

/**
 * With one page showing, page-flip draws the curled-up part of a turning page with a copy of that whole page, so its
 * band (date, moods, buttons) showed under the curl like another page. A sheet's back is plain paper: the copy is
 * marked as the back, and index.css draws it as paper only, in both directions (going back is the same curl, mirrored).
 */
export function plainBackOfTurningPage(pf: PageFlip) {
  type CopyMaker = { newTemporaryCopy(): { getElement(): HTMLElement }; plainBack?: true };
  const proto = Object.getPrototypeOf(pf.getPage(0)) as CopyMaker;
  if (proto.plainBack) return; // shared by every book; wrap it once
  const copy = proto.newTemporaryCopy;
  proto.newTemporaryCopy = function (this: CopyMaker) {
    const page = copy.call(this);
    // a hard page turns itself rather than a copy: only a copy is ever marked, never the page
    if ((page as unknown) !== this) page.getElement().classList.add('page-back');
    return page;
  };
  proto.plainBack = true;
}

/**
 * page-flip finishes a dragged turn only once the finger crosses the spine. With
 * one page showing, the spine is the page's left edge, so a slow forward drag
 * nearly always sprang back and any backward drag turned; finish the turn once
 * the finger passes the middle of the page, either way.
 */
export function finishPastMiddle(pf: PageFlip) {
  const flip = (pf as unknown as { flipController: FlipController }).flipController;
  const stopMove = flip.stopMove.bind(flip);
  flip.stopMove = () => {
    if (pf.getOrientation() !== 'portrait' || !flip.calc) return stopMove();
    // x is measured from the spine: forward it is how far right of the spine the
    // finger is, backward it is mirrored (negative on the visible page).
    const pos = flip.calc.getPosition();
    const rect = flip.getBoundsRect();
    const y = flip.calc.getCorner() === 'bottom' ? rect.height : 0;
    const half = rect.pageWidth / 2;
    const turned = flip.calc.getDirection() === 0 ? pos.x <= half : pos.x <= -half;
    if (turned) flip.animateFlippingTo(pos, { x: -rect.pageWidth, y }, true);
    else flip.animateFlippingTo(pos, { x: rect.pageWidth, y }, false);
  };
}

