/**
 * Motion presets: every animation picks from these, so the app moves one way.
 * Animate only where motion explains something (see CLAUDE.md); MotionProvider respects reduced motion.
 */

/** Cubic-bezier curves. out: arrives fast and settles (most things). in: speeds up as it leaves. */
export const ease = {
  out: [0.16, 1, 0.3, 1],
  in: [0.55, 0, 1, 0.45],
} as const;

/** Seconds. fast: messages under a field. base: fades. medium: text lines. slow: scale and draw-ins. sway: a tag swinging on its peg. */
export const duration = {
  fast: 0.18,
  base: 0.25,
  medium: 0.35,
  slow: 0.5,
  sway: 1.5,
} as const;

/** Springs. */
export const spring = {
  /** Panels and menus opening: quick, no bounce. */
  snap: { type: "spring", stiffness: 520, damping: 36 },
  /** An indicator sliding between options (the selected segment, the login/sign-up switch). */
  slide: { type: "spring", stiffness: 420, damping: 34 },
  /** Content arriving on the page: a soft settle. */
  settle: { type: "spring", stiffness: 260, damping: 24 },
  /** A stamp landing: one clear bounce. */
  pop: { type: "spring", stiffness: 420, damping: 14 },
  /** A hanging tag turning back to face you: overshoots a touch, like card on a string. */
  swing: { type: "spring", stiffness: 160, damping: 15, mass: 0.9 },
} as const;
