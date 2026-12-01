/* APEX - "The front does the work". 27.8 s, 9:16 (1080x1920) at 30 fps, Dark Bench, ribbon captions, ElevenLabs voice.
   Built from apex-abs: the same bike (abs.js), plus weight.js (tyre load patches, load arrows, the weight dot).

   Scale ladder and storyboard (word times from audio/vo.words.json, the same numbers as the caption plan)
   | time        | rung  | camera                          | trigger and what happens                                                  | sound            |
   | 0.0-2.15    | WHOLE | front quarter push              | squeeze 0.35-0.75, fork dips, bike slows; FRONT BRAKE 0.24                | swoosh, press    |
   | 2.15-4.2    | MACRO | hand on the lever               | fingers lift off the lever and tremble on "fear" 3.28                      | swoosh           |
   | 4.2-6.55    | WHOLE | side                            | brake 4.56, nose dips; weight dot slides forward 5.2-5.84, WEIGHT          | press, ping      |
   | 6.55-10.82  | MACRO | front tyre on the road          | arrow presses 7.84, patch grows; FRONT TYRE 6.8; stamp GRIP 10.08          | press, ping      |
   | 10.82-16.36 | WHOLE | side                            | rear goes light 11.68; rear locks 13.2 + skid, stamp LOCK; front works harder, stamp STOP 15.24; REAR TYRE 11.04 | slide, pings |
   | 16.36-18.38 | MACRO | hand on the lever               | slow squeeze 16.4 (SQUEEZE), release, grab 17.6 snaps, line goes red (GRAB) | press, latch     |
   | 18.38-22.45 | WHOLE | car park, rises overhead        | gentle squeeze, weight arrives 19.08, firmer squeeze, stops ~21; bay lines on "park" 21.6 | press  |
   | 22.45-25.0  | MACRO | rear tyre                       | rear locks 23.52 and skids; REAR TYRE                                     | slide, ping      |
   | 25.0-27.8   | WHOLE | front end, onto the bubble      | bubble "APEX" rises, lines pin, hard end                                  | bubble, chime    |
   No CUTAWAY rung (nothing here needs opening). Loads are drawn, never numbered: plates say "loads illustrative". */
import * as THREE from "three";
import { TTFLoader } from "three/addons/loaders/TTFLoader.js";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { vec, clamp01, mix, span, ease, shots, aimCamera, makeRenderer, roomLight, postChain, stampWord, showStamp,
  speechBubble, projectBox, pin, matte, makeCallout, placeCallout, toScreen } from "./stage.js";
import { LOOKS } from "./palettes.js";
import { buildAbs, buildRoad, ABS, CAL, ROAD_Y } from "./abs.js";
import { buildWeight, setLoad, REAR_X } from "./weight.js";

const LOOK = { ...LOOKS.darkBench };
const root = document.getElementById("reel");
for (const [k, v] of Object.entries({ cap: LOOK.caption, capDim: LOOK.captionDim, capShadow: LOOK.captionShadow, accent: LOOK.accent, keyBox: LOOK.keyBox, label: LOOK.label, plate: LOOK.plate })) root.style.setProperty("--" + k, v);
document.body.style.background = root.style.background = "#" + LOOK.sky.toString(16).padStart(6, "0");
const W = +root.dataset.w, H = +root.dataset.h, FPS = +root.dataset.fps || 30, DUR = +root.dataset.seconds;
const SAMPLES = +(new URLSearchParams(location.search).get("samples") || 8);
const SHUTTER = 0.5 / FPS;

/** times (picture time; cue-sheet.json uses the same numbers) */
const PLAN = JSON.parse(document.getElementById("caption-plan").textContent);
const CUTS = PLAN.cuts, [C1, C2, C3, C4, C5, C6, C7, C8] = CUTS;
const shotAt = (t) => { let i = 0; while (i < CUTS.length && t >= CUTS[i]) i++; return i; };
const RUNG = ["whole", "macro", "whole", "macro", "whole", "macro", "whole", "macro", "whole"];
const rungAt = (t) => RUNG[shotAt(t)];
const T = { fear: 3.28, brake3: 4.56, weight: 5.2, forward: 5.84, pressed: 7.84, grip: 10.08, light: 11.68, lock: 13.2, unlock: 14.44, stop: 15.24,
  squeeze: 16.4, grab: 17.6, arrive: 19.08, firm: 19.44, stopped: 21.0, park: 21.6, lock8: 23.52, unlock8: 24.6, bubble: 25.0, bubbleLand: 25.5, pinFrom: 25.55 };

/** the lever: 0 open, 1 squeezed */
function squeezeAt(t) {
  const s = shotAt(t), e = ease.inout;
  if (s === 0) return e(span(t, 0.35, 0.75));
  if (s === 2) return e(span(t, T.brake3, T.brake3 + 0.35));
  if (s === 3 || s === 4 || s === 8) return 1;
  if (s === 5) return t < T.grab ? e(span(t, T.squeeze, 17.15)) * (1 - e(span(t, 17.25, 17.45))) : ease.snap(span(t, T.grab, T.grab + 0.08));
  if (s === 6) return 0.35 * e(span(t, 18.5, 18.9)) + 0.65 * e(span(t, T.firm, 20.0));
  return 0;
}
/* road speed in wheel radians per second, and the rear wheel's own (zero while locked) */
function roadW(t) {
  const s = shotAt(t), e = ease.inout;
  if (s === 0) return mix(6, 3.8, e(span(t, 0.75, C1)));
  if (s === 2) return mix(5, 3, e(span(t, T.brake3, C3)));
  if (s === 4) return mix(mix(5, 3.2, e(span(t, 11.04, T.stop))), 1.2, e(span(t, T.stop, C5)));
  if (s === 6) return mix(4, 0, e(span(t, 18.6, T.stopped)));
  if (s === 1 || s === 5) return 1.5;
  return s === 3 ? 2 : 1.6;
}
const rearLockAt = (t) => ease.inout(span(t, T.lock - 0.15, T.lock)) * (1 - ease.inout(span(t, T.unlock, T.unlock + 0.25)))
  + ease.inout(span(t, T.lock8 - 0.15, T.lock8)) * (1 - ease.inout(span(t, T.unlock8, T.unlock8 + 0.25)));
const STEP = 1 / 240, N = Math.ceil((DUR + 1) / STEP) + 2, ANG = new Float64Array(N), RANG = new Float64Array(N), DIST = new Float64Array(N);
for (let i = 1; i < N; i++) { const tm = (i - 0.5) * STEP, w = roadW(tm); ANG[i] = ANG[i - 1] + w * STEP; RANG[i] = RANG[i - 1] + w * (1 - rearLockAt(tm)) * STEP; DIST[i] = DIST[i - 1] + w * ABS.R * STEP; }
const look = (tab, t) => { const x = clamp01(t / ((N - 1) * STEP)) * (N - 1), i = Math.min(N - 2, Math.floor(x)); return mix(tab[i], tab[i + 1], x - i); };
const distAt = (t) => look(DIST, t);
/* nose dive in degrees */
function dipAt(t) {
  const s = shotAt(t), e = ease.inout;
  if (s === 0) return 1.6 * e(span(t, 0.6, 1.2));
  if (s === 2) return 1.8 * e(span(t, T.brake3 + 0.05, 5.4));
  if (s === 4) return 1.8 + 1.0 * e(span(t, T.stop - 0.2, T.stop + 0.4));
  if (s === 6) return (0.6 * e(span(t, 18.5, 19.0)) + 1.4 * e(span(t, T.firm, 20.1))) * (1 - e(span(t, T.stopped, T.stopped + 0.6)));
  return s === 8 ? 0.8 : 0;
}
/* front share of the load, 0.5 = even, 1 = all on the front; lit = how visible the load drawing is */
function loadAt(t) {
  const s = shotAt(t), e = ease.inout;
  if (s === 2) return { f: 0.5 + 0.42 * e(span(t, T.weight, T.forward)), lit: e(span(t, 4.7, 5.1)) };
  if (s === 3) return { f: 0.5 + 0.5 * e(span(t, T.pressed, T.pressed + 0.6)), lit: e(span(t, C3 + 0.2, C3 + 0.6)) };
  if (s === 4) return { f: 0.5 + 0.38 * e(span(t, 11.04, 12.3)) + 0.1 * e(span(t, T.stop - 0.2, T.stop + 0.4)), lit: 1 };
  if (s === 6) return { f: 0.5 + 0.08 * e(span(t, 18.5, 18.9)) + 0.38 * e(span(t, T.arrive, T.firm + 0.3)), lit: e(span(t, 18.5, 18.9)) * (1 - e(span(t, T.park - 0.3, T.park))) };
  if (s === 7) return { f: 0.9, lit: e(span(t, C7 + 0.1, C7 + 0.5)) };
  return { f: 0.5, lit: 0 };
}

/** shots: nine rungs, eight hard cuts */
function push(t0, t1, a, b, n = 6) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = ease.inout(i / n), lerp = (u, v) => u.map((x, j) => mix(x, v[j], k));
    return { t: mix(t0, t1, i / n), pos: lerp(a.pos, b.pos), aim: lerp(a.aim, b.aim), roll: 0, fov: mix(a.fov, b.fov, k) };
  });
}
const BUB = { x: 6, y: 64, z: 24 };
const LEVER_AIM = [-12, 95, 30];
const SIDE_AIM = [-72, 40, 0];
const SH = shots([
  { from: 0, to: C1, knots: push(0, C1, { pos: [235, 88, 300], aim: [-66, 48, 0], fov: 36 }, { pos: [125, 52, 195], aim: [-22, 28, 0], fov: 36 }) },
  { from: C1, to: C2, knots: push(C1, C2, { pos: [32, 115, 96], aim: LEVER_AIM, fov: 36 }, { pos: [24, 111, 86], aim: LEVER_AIM, fov: 36 }, 4) },
  { from: C2, to: C3, knots: push(C2, C3, { pos: [-75, 80, 730], aim: SIDE_AIM, fov: 36 }, { pos: [-75, 74, 670], aim: SIDE_AIM, fov: 36 }, 4) },
  { from: C3, to: C4, knots: push(C3, C4, { pos: [62, -12, 100], aim: [0, -23, 8], fov: 36 }, { pos: [50, -14, 88], aim: [0, -24, 8], fov: 36 }, 4) },
  { from: C4, to: C5, knots: push(C4, C5, { pos: [-80, 86, 770], aim: SIDE_AIM, fov: 36 }, { pos: [-74, 76, 690], aim: SIDE_AIM, fov: 36 }, 4) },
  { from: C5, to: C6, knots: push(C5, C6, { pos: [28, 113, 90], aim: LEVER_AIM, fov: 36 }, { pos: [22, 110, 80], aim: LEVER_AIM, fov: 36 }, 4) },
  { from: C6, to: C7, knots: [
    ...push(C6, T.stopped, { pos: [230, 100, 380], aim: [-60, 40, 0], fov: 36 }, { pos: [190, 110, 330], aim: [-62, 36, 0], fov: 36 }, 4),
    ...push(T.stopped + 0.2, C7, { pos: [185, 130, 325], aim: [-62, 34, 0], fov: 36 }, { pos: [60, 560, 320], aim: [-70, -30, 0], fov: 36 }, 4)] },
  { from: C7, to: C8, knots: push(C7, C8, { pos: [-95, 8, 100], aim: [-148, -26, 6], fov: 36 }, { pos: [-102, 4, 90], aim: [-148, -26, 6], fov: 36 }, 4) },
  { from: C8, to: DUR + 1, knots: [
    { t: C8, pos: [80, 70, 200], aim: [-6, 40, 0], roll: 0, fov: 38 },
    { t: T.bubbleLand + 0.1, pos: [64, 72, 186], aim: [BUB.x, BUB.y, BUB.z], roll: 0, fov: 38 },
    { t: DUR + 1, pos: [60, 72, 180], aim: [BUB.x, BUB.y, BUB.z], roll: 0, fov: 38 }] },
]);
const focusAt = (t) => (rungAt(t) === "macro" ? [0.0001, 0.0018] : [0.0002, 0.0025]);
const shutterAt = (t) => (rungAt(t) === "macro" || t > T.bubble ? 0.5 : 1);

/** renderer, scene, light - darkBench is sized for a pen; this subject is a bike in centimetres */
const canvas = document.getElementById("gl");
const renderer = makeRenderer(canvas, W, H, LOOK);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, W / H, 0.05, 3000);
const lights = roomLight(scene, renderer, LOOK);
lights.key.position.setLength(400);
Object.assign(lights.key.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, near: 10, far: 1200 });
lights.key.shadow.camera.updateProjectionMatrix();
lights.back.position.set(-80, 120, -280);
scene.fog.near = 500; scene.fog.far = 2200;
const post = postChain(renderer, scene, camera, W, H, LOOK);
let P, RD, WT, stamps = [], bubble, warm, font;
const svg = document.getElementById("callouts");
const callouts = [];

async function buildAll() {
  font = new FontLoader().parse(new TTFLoader().parse(await (await fetch("fonts/Anton-Regular.ttf")).arrayBuffer()));
  await Promise.all(["600 40px Manrope", "40px VT323", "bold 40px 'IBM Plex Mono'"].map((f) => document.fonts.load(f)));
  P = buildAbs(scene, LOOK);
  RD = buildRoad(scene);
  WT = buildWeight(scene, LOOK);
  P.lever.children.forEach((c) => (c.userData.base = c.position.clone()));
  warm = new THREE.SpotLight(LOOK.glow, 3, 0, 0.55, 0.7, 0); warm.position.set(-30, 70, 110); warm.target.position.set(-6, 20, 6); scene.add(warm, warm.target);
  const face = matte(LOOK.stampFace, 0.5, { emissive: LOOK.stampFace, emissiveIntensity: 0.15 }), side = matte(LOOK.stampSide, 0.6);
  for (const d of STAMPS) {
    const s = stampWord(font, d.word, { size: d.size, depth: d.size * 0.3, face, side });
    s.position.set(...d.pos); s.visible = false; scene.add(s); stamps.push(s);
  }
  bubble = speechBubble(font, "APEX", LOOK, { w: 30, h: 20, depth: 3 });
  bubble.visible = false; scene.add(bubble);
  for (const c of CALLOUTS) callouts.push(makeCallout(svg, c.name, LOOK));
  renderer.compile(scene, camera);
  window.__built = true;
}
/* stamps: word, first letter's time, when it leaves, where (world cm), size */
const STAMPS = [
  { word: "GRIP", at: T.grip, gone: 10.6, pos: [14, -19, 30], size: 4 },
  { word: "LOCK", at: T.lock, gone: 14.3, pos: [-140, 20, 30], size: 16 },
  { word: "STOP", at: T.stop, gone: 16.1, pos: [-25, 80, 30], size: 15 },
  { word: "SQUEEZE", at: T.squeeze, gone: 17.3, pos: [-8, 104, 34], size: 2.4 },
  { word: "GRAB", at: T.grab, gone: 18.25, pos: [-8, 104, 34], size: 3 },
];
/* callouts: label, shot index, grow time, leave time, anchor (a function: the dot moves) */
const CALLOUTS = [
  { name: "FRONT BRAKE", shot: 0, at: 0.24, leave: 1.85, anchor: () => vec(CAL.x, CAL.y, 7), off: [-120, 200] },
  { name: "WEIGHT", shot: 2, at: T.weight, leave: 6.2, anchor: () => WT.dot.position.clone(), off: [60, 200] },
  { name: "FRONT TYRE", shot: 3, at: 6.8, leave: 9.6, anchor: () => vec(0, ROAD_Y + 2, 6), off: [-160, 330] },
  { name: "REAR TYRE", shot: 4, at: 11.04, leave: 12.9, anchor: () => vec(REAR_X, ROAD_Y + 4, 6), off: [80, 260] },
  { name: "REAR TYRE", shot: 7, at: C7 + 0.15, leave: 24.6, anchor: () => vec(REAR_X, ROAD_Y + 2, 6), off: [-60, 330] },
];
const COM = { back: [-78, 46], fwd: [-48, 42] };
window.__marks = [...CUTS.map((t) => ({ t, label: "cut" })), { t: 0.35, label: "squeeze" }, { t: T.weight, label: "weight" }, { t: T.pressed, label: "pressed" }, { t: T.lock, label: "lock" }, { t: T.stop, label: "stop" }, { t: T.grab, label: "grab" }, { t: T.park, label: "park" }, { t: T.lock8, label: "rear lock" }, { t: T.bubble, label: "ask" }];
buildAll().catch((e) => { window.__fault = String(e && e.stack || e); console.error(e); });

/** place(t): the whole scene for one time */
function place(t) {
  const s = shotAt(t), rung = RUNG[s], sq = squeezeAt(t), D = distAt(t), dip = dipAt(t) * (Math.PI / 180);
  P.cutOn(false);
  P.forkNear.visible = P.forkNearUp.visible = rung === "whole";
  P.dots.forEach((d) => (d.visible = false)); P.cmd.forEach((d) => (d.visible = false));
  P.wheel.rotation.z = -look(ANG, t);
  P.rear.rotation.z = -look(RANG, t);
  P.chassis.rotation.z = -dip; P.rider.rotation.z = -dip * 1.5;
  P.lever.rotation.y = mix(0.3, 0.06, sq);
  /* the fingers: lift off and tremble on "fear" */
  const lift = s === 1 ? ease.inout(span(t, 2.75, 3.2)) : 0, shake = lift * 0.22 * Math.sin(t * 47) * ease.inout(span(t, T.fear - 0.1, T.fear + 0.2));
  P.lever.children.forEach((c, i) => { if (i && c.userData.base) { c.position.copy(c.userData.base); c.position.x += 2.6 * lift + shake * (1 + 0.3 * i); c.position.y += 1.2 * lift; } });
  const grabbed = s === 5 && t >= T.grab;
  P.lineUp.emissive.setHex(grabbed ? 0xff3b2f : LOOK.signal);
  P.lineUp.emissiveIntensity = (grabbed ? 2.2 : 1.4) * sq; P.lineDown.emissiveIntensity = 1.6 * sq;
  P.fluid.emissiveIntensity = 0.3 + 1.2 * sq;
  for (const pad of P.pads) pad.position.z = pad.userData.s * (0.25 + (1 - sq) * 0.6);
  /* the road: the car park in shot 7 */
  RD.road.material.map = s === 6 ? RD.park : RD.tex;
  RD.tex.offset.x = RD.park.offset.x = D / RD.tile;
  const lockFrom = s === 4 ? T.lock : s === 7 ? T.lock8 : null, lockTo = s === 4 ? T.unlock : T.unlock8;
  RD.skid.visible = lockFrom !== null && t >= lockFrom;
  if (RD.skid.visible) { const x0 = distAt(lockFrom) - D, x1 = distAt(Math.min(t, lockTo)) - D; RD.skid.scale.x = Math.max(0.01, x1 - x0); RD.skid.position.x = REAR_X + (x0 + x1) / 2; }
  /* the loads: front and rear patches and arrows, and the weight dot (macro arrows are shorter) */
  const L = loadAt(t), len = rung === "macro" ? 30 : 60;
  setLoad(WT.front, L.f, L.lit, len); setLoad(WT.rear, 1 - L.f, L.lit, len);
  for (const w of [WT.front, WT.rear]) w.arrow.scale.setScalar(rung === "macro" ? 0.4 : 1);
  const dotOn = (s === 2 || s === 4 || s === 6) ? L.lit : 0;
  WT.dot.material.opacity = dotOn; WT.dot.visible = dotOn > 0.01;
  const k = clamp01((L.f - 0.5) / 0.42);
  WT.dot.position.set(mix(COM.back[0], COM.fwd[0], k), mix(COM.back[1], COM.fwd[1], k), 0);
  warm.intensity = rung === "whole" ? 1.5 : 3;
  const onRear = s === 7; warm.position.set(onRear ? -170 : -30, 70, 110); warm.target.position.set(onRear ? -140 : -6, onRear ? -20 : 20, 6);
  stamps.forEach((st, i) => {
    const d = STAMPS[i];
    showStamp(st, t, d.at, 0.05, 0.26);
    const out = 1 - ease.inout(span(t, d.gone, d.gone + 0.25));
    if (t >= d.gone) { st.children.forEach((c) => c.scale.multiplyScalar(Math.max(1e-3, out))); st.visible = out > 0.002; }
  });
  const bk = span(t, T.bubble, T.bubbleLand);
  bubble.visible = t >= T.bubble;
  if (bubble.visible) {
    const rise = ease.snap(bk);
    bubble.position.set(mix(0, BUB.x, rise), mix(0, BUB.y, rise) + 0.25 * Math.sin((t - T.bubbleLand) * 2.0), mix(14, BUB.z, rise));
    bubble.scale.setScalar(Math.max(1e-3, 0.12 + 0.88 * rise));
  }
  const dist = aimCamera(camera, SH.at(t));
  stamps.forEach((st) => st.quaternion.copy(camera.quaternion));
  if (bubble.visible) { bubble.quaternion.copy(camera.quaternion); bubble.rotateY(mix(-0.6, 0.0, ease.snap(bk))); }
  const [ap, mb] = focusAt(t);
  return [dist, ap, mb];
}

/** one frame */
const lbl = { above: document.getElementById("ask-above"), below: document.getElementById("ask-below"), plate: document.getElementById("plate"), title: document.getElementById("title") };
const PLATE = ["Bike and rider simplified", "Hand simplified", "Bike simplified · loads illustrative", "Magnified illustration · loads illustrative",
  "Bike simplified · loads illustrative", "Hand simplified", "Bike simplified · loads illustrative", "Magnified illustration", "Bike and rider simplified"];
window.__draw = async (t) => {
  post.draw(t, { samples: SAMPLES, shutter: SHUTTER, open: shutterAt(t), fps: FPS, expose: (ts) => place(SH.clamp(t, Math.max(0, ts))) });
  place(t);
  lbl.plate.textContent = PLATE[shotAt(t)];
  lbl.title.style.visibility = t < T.bubble ? "visible" : "hidden";
  callouts.forEach((c, i) => {
    const d = CALLOUTS[i];
    const grow = ease.out5(span(t, d.at, d.at + 0.25)), leave = ease.inout(span(t, d.leave, d.leave + 0.3));
    const sc = toScreen(d.anchor(), camera, W, H);
    const edge = sc.behind ? 0 : clamp01((Math.min(sc.x, W - sc.x, sc.y - 60, H - 60 - sc.y) - 140) / 60);
    const alpha = shotAt(t) === d.shot ? grow * (1 - leave) * edge : 0;
    const dx = Math.max(130 - sc.x, Math.min(W - 130 - sc.x, d.off[0]));
    placeCallout(c, sc.x, sc.y, dx, d.off[1], grow, alpha);
  });
  if (t >= T.pinFrom) {
    const b = projectBox([bubble.userData.slab], camera, W, H), k = b.w / 520;
    pin(lbl.above, b.cx - 170 * k, b.top - 84 * k, k); pin(lbl.below, b.cx - 170 * k, b.bottom + 12 * k, k);
    lbl.above.dataset.on = lbl.below.dataset.on = "1";
  } else lbl.above.dataset.on = lbl.below.dataset.on = "0";
};
