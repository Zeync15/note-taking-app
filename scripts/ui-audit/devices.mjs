// The screen sizes every screen is captured at, in CSS points. The first three
// are the owner's own devices as they are actually held; the desktop window is
// an extra. The phone size counts as a phone to usePhone() in
// src/lib/viewport.ts (width up to 600, or height up to 500).
//
// iPhone 17: 2622 × 1206 pixels at 3x. iPad (A16) and iPad Air 11-inch:
// 2360 × 1640 pixels at 2x. An iPad Pro 11-inch (M4 or later) would be 834 × 1210.
export const DEVICES = [
  { id: 'phone-portrait', name: 'iPhone 17 upright', width: 402, height: 874, touch: true, dpr: 3 },
  { id: 'ipad-portrait', name: 'iPad 11 upright', width: 820, height: 1180, touch: true, dpr: 2 },
  { id: 'ipad-landscape', name: 'iPad 11 sideways', width: 1180, height: 820, touch: true, dpr: 2 },
  { id: 'desktop', name: 'Desktop', width: 1440, height: 900, touch: false, dpr: 1 },
];

// Sizes the audit used to capture and no longer does. They are kept by name so
// that findings and pictures recorded at them still read correctly.
export const RETIRED = [
  {
    id: 'phone-landscape',
    name: 'iPhone 17 sideways',
    width: 874,
    height: 402,
    dpr: 3,
    retired: 'Dropped on 15 November 2026: a phone held sideways is not a layout this app is meant for.',
  },
];
