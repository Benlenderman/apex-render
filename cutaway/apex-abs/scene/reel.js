/* APEX - "How ABS works". 34.0 s, 9:16 (1080x1920) at 30 fps, Dark Bench, ribbon captions, ElevenLabs voice.

   Scale ladder and storyboard (word times from audio/vo.words.json, the same numbers as the caption plan)
   | time        | rung    | camera                                   | trigger and what happens                                              | sound                    |
   | 0.0-2.6     | WHOLE   | front quarter, push in on the front end  | the rider squeezes the lever at 1.4 s, the fork dips ("brake hard")    | road bed, squeeze, swoosh |
   | 2.6 CUT     |         |                                          |                                                                        | swoosh                   |
   | 2.6-9.2     | MACRO   | the tone ring under the sensor           | the ring turns, the sensor tip flashes per tooth, dots run to the computer; RING 3.36, SENSOR 5.40, COMPUTER 7.52 | ticks, pings |
   | 9.2 CUT     |         |                                          |                                                                        | swoosh                   |
   | 9.2-17.1    | CUTAWAY | caliper, valve and computer, cut open    | the wheel slows toward a lock (11.28); the valve opens at 12.32, the line and pads dim, the wheel spins up; pressure back at 16.08; VALVE 12.32, PRESSURE 13.04 | valve click, hiss, press |
   | 17.1 CUT    |         |                                          |                                                                        | swoosh                   |
   | 17.1-24.91  | WHOLE   | wide, then push onto the lever and hand  | release/reapply 3 times a second: the lever kicks, the line flickers  | pulse buzz               |
   | 24.91 CUT   |         |                                          |                                                                        | swoosh                   |
   | 24.91-31.0  | MACRO   | the tyre on the road                     | rolling: stamp GRIP 25.76; the wheel locks at 26.64 and slides, skid mark, stamp SLIDE 27.32; rolls again 28.16 | stamp pings, skid |
   | 31.0 CUT    |         |                                          |                                                                        | swoosh                   |
   | 31.0-34.0   | WHOLE   | the front end, onto the bubble           | the bubble "APEX" rises from the wheel; its lines pin; hard end       | bubble, chime            |
   Plates: MACRO "Magnified illustration · slowed down" · CUTAWAY "Cutaway illustration · layout simplified" · WHOLE "Bike and rider simplified".
   Set-up and pay-off: the squeeze at 1.4 s is the pressure the cutaway shows; the lever pulse at 20.66 is the valve we saw open. */
import * as THREE from "three";
import { TTFLoader } from "three/addons/loaders/TTFLoader.js";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { vec, clamp01, mix, span, ease, shots, aimCamera, makeRenderer, roomLight, postChain, stampWord, showStamp,
  speechBubble, projectBox, pin, matte, makeCallout, placeCallout, toScreen } from "./stage.js";
import { LOOKS } from "./palettes.js";
import { buildAbs, buildRoad, ABS, CAL, VALVE, ECU } from "./abs.js";

const LOOK = { ...LOOKS.darkBench };
const root = document.getElementById("reel");
for (const [k, v] of Object.entries({ cap: LOOK.caption, capDim: LOOK.captionDim, capShadow: LOOK.captionShadow, accent: LOOK.accent, keyBox: LOOK.keyBox, label: LOOK.label, plate: LOOK.plate })) root.style.setProperty("--" + k, v);
document.body.style.background = root.style.background = "#" + LOOK.sky.toString(16).padStart(6, "0");
const W = +root.dataset.w, H = +root.dataset.h, FPS = +root.dataset.fps || 30, DUR = +root.dataset.seconds;
const SAMPLES = +(new URLSearchParams(location.search).get("samples") || 8);
const SHUTTER = 0.5 / FPS;

/** times (picture time; cue-sheet.json uses the same numbers) */
const PLAN = JSON.parse(document.getElementById("caption-plan").textContent);
const [C1, C2, C3, C4, C5] = PLAN.cuts;
const T = {
  squeeze: 1.3, squeezed: 1.68,
  callouts: [3.36, 5.4, 7.52, 12.32, 13.04], leave: [8.85, 8.85, 8.85, 16.75, 16.75],
  nearLock: 11.28, release: 12.32, back: 16.08,
  pulseFrom: 17.6, pulseTo: 24.5, pulseHz: 3,
  grip: 25.76, lock: 26.64, slide: 27.32, unlock: 27.9, rolls: 28.16,
  stampGone: [26.9, 28.95],
  bubble: 31.0, bubbleLand: 31.5, pinFrom: 31.55,
};
const rungAt = (t) => (t < C1 ? "whole" : t < C2 ? "macro" : t < C3 ? "cutaway" : t < C4 ? "whole" : t < C5 ? "macro" : "whole");

/** the brake: squeeze (the rider's hand), pulse (release/reapply), p (pressure at the caliper) */
const squeezeAt = (t) => ease.inout(span(t, T.squeeze, T.squeezed));
function pulseAt(t) {
  if (t < T.pulseFrom || t > T.pulseTo) return 0;
  const env = span(t, T.pulseFrom, T.pulseFrom + 0.25) * (1 - span(t, T.pulseTo - 0.3, T.pulseTo));
  return env * (0.5 - 0.5 * Math.cos(2 * Math.PI * T.pulseHz * (t - T.pulseFrom)));
}
function pressureAt(t) {
  if (t < C1) return ease.inout(span(t, 1.45, 1.85));
  if (t >= C2 && t < C3) return 1 - 0.85 * ease.inout(span(t, T.release, T.release + 0.3)) + 0.85 * ease.inout(span(t, T.back, T.back + 0.4));
  if (t >= C3 && t < C4) return 1 - 0.75 * pulseAt(t);
  return 1;
}
/* speeds in wheel radians per second: the road's (how fast the bike goes) and the wheel's own (less when it slips) */
function roadW(t) {
  if (t < C1) return mix(6, 3.8, ease.inout(span(t, 1.68, C1)));
  if (t < C2) return 1.5;
  if (t < C3) return 3;
  if (t < C4) return 4.5 * (1 - 0.06 * pulseAt(t));
  if (t < C5) return 2;
  return 1.6;
}
const lockAt = (t) => ease.inout(span(t, T.lock - 0.18, T.lock)) * (1 - ease.inout(span(t, T.unlock, T.rolls)));
function wheelW(t) {
  if (t >= C2 && t < C3) return mix(mix(3, 0.3, ease.inout(span(t, 9.5, T.nearLock))), 3, ease.inout(span(t, T.release, 15.0)));
  if (t >= C3 && t < C4) return roadW(t) * (1 - 0.18 * pulseAt(t));
  if (t >= C4 && t < C5) return roadW(t) * (1 - lockAt(t));
  return roadW(t);
}
/* the angle and the distance, integrated once into tables (a pure function of t: nothing carries over between frames) */
const STEP = 1 / 240, N = Math.ceil((DUR + 1) / STEP) + 2, ANG = new Float64Array(N), DIST = new Float64Array(N);
for (let i = 1; i < N; i++) { const tm = (i - 0.5) * STEP; ANG[i] = ANG[i - 1] + wheelW(tm) * STEP; DIST[i] = DIST[i - 1] + roadW(tm) * ABS.R * STEP; }
const look = (tab, t) => { const x = clamp01(t / ((N - 1) * STEP)) * (N - 1), i = Math.min(N - 2, Math.floor(x)); return mix(tab[i], tab[i + 1], x - i); };
const angleAt = (t) => look(ANG, t), distAt = (t) => look(DIST, t);
/* the nose dive, in radians, only where the whole bike is seen */
function dipAt(t) {
  const d = Math.PI / 180;
  if (t < C1) return 1.6 * d * ease.inout(span(t, 1.6, 2.2));
  if (t >= C3 && t < C4) return (1.5 - 0.6 * pulseAt(t)) * d;
  if (t >= C5) return 0.8 * d;
  return 0;
}

/** shots: six rungs, five hard cuts; a push from rest eases in and out */
function push(t0, t1, a, b, n = 6) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = ease.inout(i / n), lerp = (u, v) => u.map((x, j) => mix(x, v[j], k));
    return { t: mix(t0, t1, i / n), pos: lerp(a.pos, b.pos), aim: lerp(a.aim, b.aim), roll: 0, fov: mix(a.fov, b.fov, k) };
  });
}
const BUB = { x: 6, y: 64, z: 24 };
const LEVER_AIM = [-12, 95, 30];
const SH = shots([
  { from: 0, to: C1, knots: push(0, C1, { pos: [235, 88, 300], aim: [-66, 48, 0], fov: 36 }, { pos: [125, 52, 195], aim: [-22, 28, 0], fov: 36 }) },
  { from: C1, to: C2, knots: push(C1, C2, { pos: [7, 21, 47], aim: [0.5, 16.5, 7], fov: 36 }, { pos: [-3, 20, 44], aim: [-0.5, 16.8, 7], fov: 36 }, 4) },
  { from: C2, to: C3, knots: push(C2, C3, { pos: [16, 36, 74], aim: [-6, 22, 6], fov: 36 }, { pos: [6, 33, 68], aim: [-7, 22, 6], fov: 36 }, 4) },
  { from: C3, to: C4, knots: [
    ...push(C3, 20.3, { pos: [210, 115, 340], aim: [-60, 58, 0], fov: 36 }, { pos: [34, 116, 98], aim: LEVER_AIM, fov: 36 }),
    { t: C4, pos: [28, 113, 92], aim: LEVER_AIM, roll: 0, fov: 36 }] },
  { from: C4, to: C5, knots: push(C4, C5, { pos: [42, -21, 62], aim: [2, -27, 0], fov: 36 }, { pos: [33, -22, 56], aim: [1, -27.5, 0], fov: 36 }, 4) },
  { from: C5, to: DUR + 1, knots: [
    { t: C5, pos: [80, 70, 200], aim: [-6, 40, 0], roll: 0, fov: 38 },
    { t: T.bubbleLand + 0.1, pos: [64, 72, 186], aim: [BUB.x, BUB.y, BUB.z], roll: 0, fov: 38 },
    { t: DUR + 1, pos: [60, 72, 180], aim: [BUB.x, BUB.y, BUB.z], roll: 0, fov: 38 }] },
]);
const FOCUS = [[0, 0.0003, 0.003], [C1, 0.00008, 0.0015], [C2, 0.00012, 0.002], [C3, 0.0003, 0.003], [20.3, 0.00012, 0.002], [C4, 0.0001, 0.0018], [C5, 0.00015, 0.002], [DUR, 0.00012, 0.002]];
function focusAt(t) { let i = 0; while (i < FOCUS.length - 2 && t > FOCUS[i + 1][0]) i++; const a = FOCUS[i], b = FOCUS[i + 1], k = ease.inout(span(t, a[0], b[0])); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; }
const shutterAt = (t) => ((t > 3.2 && t < C2) || (t > 12.1 && t < C3) || (t > 25.5 && t < 29) || t > T.bubble ? 0.5 : 1);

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
let P, RD, stamps = [], bubble, warm, font;
const svg = document.getElementById("callouts");
const callouts = [];

async function buildAll() {
  font = new FontLoader().parse(new TTFLoader().parse(await (await fetch("fonts/Anton-Regular.ttf")).arrayBuffer()));
  await Promise.all(["600 40px Manrope", "40px VT323", "bold 40px 'IBM Plex Mono'"].map((f) => document.fonts.load(f)));
  P = buildAbs(scene, LOOK);
  RD = buildRoad(scene);
  /* a warm light on the mechanism, from the camera side, no falloff (the scene is in centimetres) */
  warm = new THREE.SpotLight(LOOK.glow, 3, 0, 0.55, 0.7, 0); warm.position.set(-30, 70, 110); warm.target.position.set(-6, 20, 6); scene.add(warm, warm.target);
  const face = matte(LOOK.stampFace, 0.5, { emissive: LOOK.stampFace, emissiveIntensity: 0.15 }), side = matte(LOOK.stampSide, 0.6);
  for (const [i, word] of ["GRIP", "SLIDE"].entries()) {
    const s = stampWord(font, word, { size: 3, depth: 0.9, face, side });
    s.position.set(19, -25.5, 26); s.rotation.y = 0.6;
    s.visible = false; scene.add(s); stamps[i] = s;
  }
  bubble = speechBubble(font, "APEX", LOOK, { w: 30, h: 20, depth: 3 });
  bubble.visible = false; scene.add(bubble);
  for (const name of ["RING", "SENSOR", "COMPUTER", "VALVE", "PRESSURE"]) callouts.push(makeCallout(svg, name, LOOK));
  renderer.compile(scene, camera);
  window.__built = true;
}
window.__marks = [...PLAN.cuts.map((t) => ({ t, label: "cut" })), { t: T.squeeze, label: "brake" }, { t: T.release, label: "valve" }, { t: T.pulseFrom, label: "pulse" }, { t: T.lock, label: "lock" }, { t: T.bubble, label: "ask" }];
buildAll().catch((e) => { window.__fault = String(e && e.stack || e); console.error(e); });

/** the computer's screen: the wheel speed over the last 2.5 s, red while the wheel is about to lock */
function drawScreen(t) {
  const g = P.screen.image.getContext("2d"), { w, h } = P.screenPx;
  const slip = wheelW(t) / Math.max(0.01, roadW(t)) < 0.5;
  g.fillStyle = "#06080c"; g.fillRect(0, 0, w, h);
  g.font = "26px VT323"; g.fillStyle = slip ? "#ff5a3c" : "#f0b34a"; g.fillText(slip ? "WHEEL SPEED  LOCKING" : "WHEEL SPEED", 14, 30);
  g.strokeStyle = "rgba(240,179,74,0.18)"; g.lineWidth = 1; for (let y = 50; y < h; y += 26) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
  g.strokeStyle = slip ? "#ff5a3c" : "#ffc96a"; g.lineWidth = 4; g.beginPath();
  for (let i = 0; i <= 60; i++) { const ts = Math.max(0, t - 2.5 + (i / 60) * 2.5), v = wheelW(ts) / 6.5, x = 12 + (i / 60) * (w - 24), y = h - 14 - v * (h - 64); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  P.screen.needsUpdate = true;
}

/** place(t): the whole scene for one time */
function place(t) {
  const rung = rungAt(t), p = pressureAt(t), sq = squeezeAt(t), pul = pulseAt(t), ang = angleAt(t), D = distAt(t);
  P.cutOn(rung === "cutaway");
  P.forkNear.visible = P.forkNearUp.visible = rung === "whole";
  P.wheel.rotation.z = -ang;
  P.rear.rotation.z = -D / ABS.R;
  P.chassis.rotation.z = -dipAt(t); P.rider.rotation.z = -dipAt(t) * 1.5;
  P.lever.rotation.y = mix(0.3, 0.06, sq) + 0.1 * pul;
  P.lineUp.emissiveIntensity = 1.4 * sq; P.lineDown.emissiveIntensity = 1.6 * p * sq;
  P.fluid.emissiveIntensity = 0.3 + 1.2 * p * sq;
  P.chamber.scale.setScalar(0.35 + 0.65 * p);
  P.plunger.position.y = mix(-0.2, 1.8, 1 - p);
  const gap = (1 - p * sq) * 0.6;
  for (const pad of P.pads) pad.position.z = pad.userData.s * (0.25 + gap);
  /* the sensor tip flashes as a tooth passes under it; dots run up the wire, one step per tooth */
  P.sensorTip.emissiveIntensity = 2.4 * (0.5 + 0.5 * Math.cos(ABS.teeth * (Math.PI / 2 + ang))) ** 10;
  const teeth = (ang * ABS.teeth) / (2 * Math.PI);
  P.dots.forEach((d, i) => { const u = (((teeth / 6 + i / 6) % 1) + 1) % 1; d.position.copy(P.wireA.getPointAt(u)); d.visible = rung !== "whole"; });
  const cmdOn = (t > T.release - 0.15 && t < T.back + 0.4) || pul > 0.05;
  P.cmd.forEach((d, i) => { const u = (t * 1.6 + i / 3) % 1; d.position.copy(P.wireB.getPointAt(u)); d.visible = cmdOn && rung !== "whole"; });
  /* the road moves under the bike; the skid mark is laid while the wheel is locked */
  RD.tex.offset.x = D / RD.tile;
  RD.skid.visible = rung === "macro" && t >= T.lock && t < C5;
  if (RD.skid.visible) { const x0 = distAt(T.lock) - D, x1 = distAt(Math.min(t, T.unlock)) - D; RD.skid.scale.x = Math.max(0.01, x1 - x0); RD.skid.position.x = (x0 + x1) / 2; }
  warm.intensity = rung === "whole" ? 1.5 : 3;
  stamps.forEach((s, i) => {
    const at = i ? T.slide : T.grip, gone = T.stampGone[i];
    showStamp(s, t, at, 0.05, 0.26);
    const out = 1 - ease.inout(span(t, gone, gone + 0.3));
    if (t >= gone) { s.children.forEach((c) => c.scale.multiplyScalar(Math.max(1e-3, out))); s.visible = out > 0.002; }
  });
  const bk = span(t, T.bubble, T.bubbleLand);
  bubble.visible = t >= T.bubble;
  if (bubble.visible) {
    const rise = ease.snap(bk);
    bubble.position.set(mix(0, BUB.x, rise), mix(0, BUB.y, rise) + 0.25 * Math.sin((t - T.bubbleLand) * 2.0), mix(14, BUB.z, rise));
    bubble.scale.setScalar(Math.max(1e-3, 0.12 + 0.88 * rise));
  }
  const dist = aimCamera(camera, SH.at(t));
  if (bubble.visible) { bubble.quaternion.copy(camera.quaternion); bubble.rotateY(mix(-0.6, 0.0, ease.snap(bk))); }
  const [ap, mb] = focusAt(t);
  return [dist, ap, mb];
}

/** one frame */
const lbl = { above: document.getElementById("ask-above"), below: document.getElementById("ask-below"), plate: document.getElementById("plate") };
const PLATE = { macro: "Magnified illustration · slowed down", cutaway: "Cutaway illustration · layout simplified", whole: "Bike and rider simplified" };
const CALLOUT_RUNG = ["macro", "macro", "macro", "cutaway", "cutaway"];
window.__draw = async (t) => {
  drawScreen(t);
  /* frame 0's shutter opens before t=0, where no shot exists */
  post.draw(t, { samples: SAMPLES, shutter: SHUTTER, open: shutterAt(t), fps: FPS, expose: (ts) => place(SH.clamp(t, Math.max(0, ts))) });
  place(t);
  lbl.plate.textContent = PLATE[rungAt(t)];
  const anchors = [vec(4.2, 9.9, 7.3), vec(0.9, 14.2, 7.9), vec(2.4, ECU.y + 1.2, ECU.z + 0.9), vec(VALVE.x, VALVE.y + P.plunger.position.y, 6.3), vec(CAL.x, CAL.y, 7.2)];
  const offs = [[90, -170], [-150, 120], [120, 150], [-60, 170], [150, -150]];
  callouts.forEach((c, i) => {
    const grow = ease.out5(span(t, T.callouts[i], T.callouts[i] + 0.25)), leave = ease.inout(span(t, T.leave[i] + (i % 3) * 0.05, T.leave[i] + 0.3 + (i % 3) * 0.05));
    const sc = toScreen(anchors[i], camera, W, H);
    const edge = sc.behind ? 0 : clamp01((Math.min(sc.x, W - sc.x, sc.y - 60, H - 60 - sc.y) - 140) / 60);
    const alpha = rungAt(t) === CALLOUT_RUNG[i] ? grow * (1 - leave) * edge : 0;
    const dx = Math.max(130 - sc.x, Math.min(W - 130 - sc.x, offs[i][0]));
    placeCallout(c, sc.x, sc.y, dx, offs[i][1], grow, alpha);
  });
  if (t >= T.pinFrom) {
    const b = projectBox([bubble.userData.slab], camera, W, H), k = b.w / 520;
    pin(lbl.above, b.cx - 170 * k, b.top - 84 * k, k); pin(lbl.below, b.cx - 170 * k, b.bottom + 12 * k, k);
    lbl.above.dataset.on = lbl.below.dataset.on = "1";
  } else lbl.above.dataset.on = lbl.below.dataset.on = "0";
};
