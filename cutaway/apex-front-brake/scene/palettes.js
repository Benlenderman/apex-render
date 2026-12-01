/* The four Cutaway looks as numbers. inspiration/palettes.md says what each is for and what goes wrong in it.
   The template reads sky, fog, light, finish and the caption colours from here; the subject's own materials are built in
   pen.js and take only `signal`, `glow` and the build colours from the look.
   Swap in reel.js: `const LOOK = { ...LOOKS.blueHour }` - and measure every value you trim. */

export const LOOKS = {
  /* a black bench: the subject floats in near-dark, one warm glow for what matters, thin white labels. The template's look. */
  darkBench: {
    name: "Dark Bench",
    sky: 0x07070a, fog: [18, 70],
    bench: 0x0b0b0e, benchWeave: 0.4,
    signal: 0xf0b34a,            /* the warm glow: the moving part, the stamp, the bubble */
    glow: 0xffc96a,
    bubbleInk: 0x2a1c0a, bubbleInkSide: 0x1a1106,
    wire: 0xf0b34a, clay: 0x8a8a90,
    exposure: 1.0, env: 0.35,
    hemi: [0x4a5068, 0x0a0a0c, 0.5],
    key: [0xdfe6ff, 1.4], keyFrom: [-0.5, 0.8, 0.6],
    back: [0x6f7fb8, 0.6],
    bloom: [0.42, 0.55, 1.05], grain: 0.045, vignette: 0.42, fringe: 0.005,
    gradeTint: 0x4a5a90, gradeK: 0.45,
    caption: "#ffffff", captionDim: "rgba(255,255,255,0.42)", captionShadow: "0 2px 14px rgba(0,0,0,0.55)", accent: "#f0b34a", keyBox: "#3b6cff",
    label: "#ffffff", plate: "rgba(255,255,255,0.62)",
    stampFace: 0xf0b34a, stampSide: 0xb07a22,
  },
  /* a room after sunset: cool sky, one warm practical. For subjects that live in a room (a lamp, a deck, a kettle). */
  blueHour: {
    name: "Blue Hour",
    sky: 0x1a2436, fog: [12, 60],
    bench: 0x2a2f3a, benchWeave: 0.3,
    signal: 0xffb347, glow: 0xffc07a,
    bubbleInk: 0x2a1c0a, bubbleInkSide: 0x1a1106,
    wire: 0x4fe38a, clay: 0x8d8f93,
    exposure: 1.0, env: 0.22,
    hemi: [0x8aa0c8, 0x1a1410, 0.55],
    key: [0x9fb6e0, 1.1], keyFrom: [-0.6, 0.7, 0.5],
    back: [0xffc07a, 0.5],
    bloom: [0.3, 0.5, 1.08], grain: 0.045, vignette: 0.38, fringe: 0.005,
    gradeTint: 0x6f86b8, gradeK: 0.55,
    caption: "#f3f0ea", captionDim: "rgba(243,240,234,0.42)", captionShadow: "0 2px 14px rgba(0,0,0,0.6)", accent: "#ffb347", keyBox: "#ffb347",
    label: "#f3f0ea", plate: "rgba(243,240,234,0.6)",
    stampFace: 0xffb347, stampSide: 0xb87a24,
  },
  /* late afternoon through slats: amber, long shadows, dust in the beam. For warm, nostalgic subjects. */
  lateSun: {
    name: "Late Sun",
    sky: 0xf0b36a, fog: [14, 64],
    bench: 0x6b4a2e, benchWeave: 0.2,
    signal: 0x3fc76a, glow: 0x7fe8a0,
    bubbleInk: 0xf6e7c9, bubbleInkSide: 0xc9b68f,
    wire: 0x3fc76a, clay: 0x9a9388,
    exposure: 0.9, env: 0.3,
    hemi: [0xffe3b8, 0x3a2410, 0.6],
    key: [0xffc98a, 2.4], keyFrom: [-0.75, 0.45, 0.4],
    back: [0xffd9a8, 0.25],
    bloom: [0.28, 0.5, 1.12], grain: 0.04, vignette: 0.42, fringe: 0.006,
    gradeTint: 0xd98a3a, gradeK: 0.5,
    caption: "#ffffff", captionDim: "rgba(255,255,255,0.45)", captionShadow: "0 2px 14px rgba(0,0,0,0.6)", accent: "#5be08a", keyBox: "#5be08a",
    label: "#ffffff", plate: "rgba(255,255,255,0.65)",
    stampFace: 0x3fc76a, stampSide: 0x1f7f41,
  },
  /* paper: a bright cream sheet, ink-dark subject, one red accent - the blueprint cousin of Dark Bench, measured so it never glares */
  paper: {
    name: "Paper",
    sky: 0xefe9dc, fog: [20, 90],
    bench: 0xe6dfd0, benchWeave: 0.15,
    signal: 0xe0442c, glow: 0xff7a5c,
    bubbleInk: 0xfff4ee, bubbleInkSide: 0xe0c9c0,
    wire: 0x2c5cff, clay: 0xb5b0a6,
    exposure: 0.8, env: 0.4,
    hemi: [0xffffff, 0xa8a094, 0.85],
    key: [0xffffff, 1.3], keyFrom: [-0.3, 0.9, 0.35],
    back: [0xffffff, 0.15],
    bloom: [0.15, 0.5, 1.1], grain: 0.03, vignette: 0.18, fringe: 0.003,
    gradeTint: 0x9aa4b0, gradeK: 0.2,
    caption: "#17191c", captionDim: "rgba(23,25,28,0.4)", captionShadow: "none", accent: "#e0442c", keyBox: "#e0442c",
    label: "#17191c", plate: "rgba(23,25,28,0.55)",
    stampFace: 0xe0442c, stampSide: 0x9c2e1c,
  },
};
