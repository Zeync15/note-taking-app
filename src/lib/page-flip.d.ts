// page-flip 2.0.7 ships no type declarations; this covers the parts the app uses.
declare module 'page-flip/dist/js/page-flip.module.js' {
  export interface PageRect {
    left: number;
    top: number;
    width: number;
    height: number;
    pageWidth: number;
  }

  export interface FlipSetting {
    width: number;
    height: number;
    size?: 'fixed' | 'stretch';
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    startPage?: number;
    showCover?: boolean;
    usePortrait?: boolean;
    mobileScrollSupport?: boolean;
    autoSize?: boolean;
    drawShadow?: boolean;
    maxShadowOpacity?: number;
    flippingTime?: number;
    disableFlipByClick?: boolean;
    swipeDistance?: number;
    clickEventForward?: boolean;
    useMouseEvents?: boolean;
    showPageCorners?: boolean;
  }

  export interface WidgetEvent<T = unknown> {
    data: T;
    object: PageFlip;
  }

  export class PageFlip {
    constructor(el: HTMLElement, setting: FlipSetting);
    loadFromHTML(items: HTMLElement[]): void;
    destroy(): void;
    update(): void;
    turnToPage(page: number): void;
    flip(page: number): void;
    flipNext(): void;
    flipPrev(): void;
    getCurrentPageIndex(): number;
    getPageCount(): number;
    getPage(pageIndex: number): unknown;
    getOrientation(): 'portrait' | 'landscape';
    getBoundsRect(): PageRect;
    getSettings(): FlipSetting;
    getState(): 'user_fold' | 'fold_corner' | 'flipping' | 'read';
    getRender(): object;
    on(event: 'flip', cb: (e: WidgetEvent<number>) => void): PageFlip;
    on(event: 'changeOrientation', cb: (e: WidgetEvent<'portrait' | 'landscape'>) => void): PageFlip;
    on(event: 'changeState', cb: (e: WidgetEvent<string>) => void): PageFlip;
    on(event: 'init' | 'update', cb: (e: WidgetEvent<{ page: number; mode: string }>) => void): PageFlip;
  }
}
