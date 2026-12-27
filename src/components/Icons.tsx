import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 22, children, ...rest }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      {children}
    </svg>
  );
}

export const ChevronLeft = (p: P) => <Svg {...p}><path d="m15 5-7 7 7 7" /></Svg>;
export const ChevronRight = (p: P) => <Svg {...p}><path d="m9 5 7 7-7 7" /></Svg>;
export const ChevronDown = (p: P) => <Svg strokeWidth={2.2} {...p}><path d="m6 9 6 6 6-6" /></Svg>;
export const Check = (p: P) => <Svg strokeWidth={2.4} {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>;
export const Plus = (p: P) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const Close = (p: P) => <Svg {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const More = (p: P) => (
  <Svg {...p} fill="currentColor" stroke="none">
    <circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" />
  </Svg>
);
export const BarChart = (p: P) => <Svg {...p}><path d="M5 20V11M12 20V5M19 20v-6" /></Svg>;
export const Calendar = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />
  </Svg>
);
export const Pen = (p: P) => <Svg {...p}><path d="M4 20l1.2-4.6L16.5 4.1a2 2 0 0 1 2.9 0l.5.5a2 2 0 0 1 0 2.9L8.6 18.8 4 20z" /><path d="M14.5 6l3.5 3.5" /></Svg>;
export const Highlighter = (p: P) => <Svg {...p}><path d="M9 15l-3 3v2h5l2-2" /><path d="M9 15l7.5-11.2a1.8 1.8 0 0 1 2.6-.4l1.5 1.1a1.8 1.8 0 0 1 .3 2.6L13 15.5z" /><path d="M9 15l4 .5" /></Svg>;
export const Eraser = (p: P) => <Svg {...p}><path d="M8.5 20H20" /><path d="M5.2 15.8l9.9-9.9a2 2 0 0 1 2.8 0l2 2a2 2 0 0 1 0 2.8L12 18.6a2 2 0 0 1-1.4.6H8.4a2 2 0 0 1-1.4-.6l-1.8-1.8a2 2 0 0 1 0-1z" /><path d="M9.5 11.5l5 5" /></Svg>;
export const Lasso = (p: P) => <Svg {...p} strokeDasharray="3 3"><ellipse cx="12" cy="10" rx="8" ry="6" /><path d="M8 15.5c-1 2 0 4.5 2.5 4.5" strokeDasharray="none" /></Svg>;
export const Undo = (p: P) => <Svg {...p}><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Svg>;
export const Redo = (p: P) => <Svg {...p}><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></Svg>;
/** A path between two points: "show as steps". */
export const Route = (p: P) => <Svg {...p}><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16" /></Svg>;
/** A ticked list: "show as a checklist". */
export const ListCheck = (p: P) => <Svg {...p}><path d="m4 7 2 2 3-3M4 16l2 2 3-3M13 8h7M13 17h7" /></Svg>;
export const Trash = (p: P) => <Svg {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></Svg>;

export const Camera = (p: P) => <Svg {...p}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.6-2.2h4.8L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="13" r="3.4" /></Svg>;
export const OpenLink = (p: P) => <Svg strokeWidth={2.2} {...p}><path d="M8 16 17 7M9.5 7H17v7.5" /></Svg>;
export const Search = (p: P) => <Svg strokeWidth={2.2} {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></Svg>;
export const Star = ({ on, ...p }: P & { on?: boolean }) => <Svg strokeWidth={1.8} fill={on ? 'currentColor' : 'none'} {...p}><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1-4.5-4.3 6.1-.8z" /></Svg>;
/** A plate between a fork and a knife: a recipe with no photo. */
export const Plate = ({ size = 44, ...p }: P) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <circle cx="24" cy="25" r="11" /><circle cx="24" cy="25" r="5.5" /><path d="M6 12v8a3 3 0 0 0 6 0v-8M9 12v26" /><path d="M41 38V12c-3.2 2.6-4.4 8-3.6 14H41" />
  </svg>
);

export const Dots = ({ fill = '#9A927F' }: { fill?: string }) => (
  <svg aria-hidden="true" width="14" height="18" viewBox="0 0 14 18" fill={fill}>
    <circle cx="4" cy="4" r="1.6" /><circle cx="10" cy="4" r="1.6" /><circle cx="4" cy="9" r="1.6" />
    <circle cx="10" cy="9" r="1.6" /><circle cx="4" cy="14" r="1.6" /><circle cx="10" cy="14" r="1.6" />
  </svg>
);
