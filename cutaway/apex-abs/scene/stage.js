/* stage.js - the Cutaway toolkit. Nothing in here knows which film it is in.
   Contents: math and eases · monotone splines · the camera path · the opening burst · falls and seats ·
   soft shadows · the build states (wire / clay / real) with a travelling edge · stamps (3D words on objects) ·
   the mirror screen (a screen that shows the room it stands in) · the speech bubble · the post chain
   (motion blur, focus, bloom, grade) · pinning HTML to 3D.
   One law for everything: place(t) is a pure function of t. No frame remembers the last one. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { TexturePass } from "three/addons/postprocessing/TexturePass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";

/** math */
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const RAD = Math.PI / 180;
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a, b, k) => a + (b - a) * k;
export const span = (t, a, b) => clamp01((t - a) / (b - a));           // 0..1 while t crosses [a, b]
export const noise = (n) => { const s = Math.sin(n * 91.73 + 13.37) * 28421.631; return s - Math.floor(s); };  // repeatable, never Math.random
export const ease = {
  out5: (x) => 1 - (1 - x) ** 5,                                        // objects arriving
  out7: (x) => 1 - (1 - x) ** 7,                                        // camera: most of the move early, long settle
  inout: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  sine: (x) => 0.5 - 0.5 * Math.cos(Math.PI * x),                       // light and colour changes
  snap: (x) => { const k = 1.55; return 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2; },   // lands with a small overshoot
  soft: (x) => x * x * (3 - 2 * x),
};
export const popIn = (t, at, dur = 0.3) => (t < at ? 0 : Math.max(1e-4, ease.snap(span(t, at, at + dur))));
export const kick = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));         // a short gaussian bump

/** word cues: with a voice, a beat starts on the word that names it. wordClock(words) takes the take's word file
   ([{ word, start, end }], from voice_eleven.py or wordtimes.py) and returns cue(word, after = 0): the start of the first
   spoken `word` at or after `after` seconds, matched without case or punctuation. A word that is not in the take throws,
   so a script edit that drops a cue word fails at build time instead of drifting silently.
     const cue = wordClock(await (await fetch("audio/vo.words.json")).json());
     T.press = [cue("click"), cue("push", 5), cue("again")]; */
export function wordClock(words) {
  const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}']+/gu, "");
  const list = words.map((w) => ({ key: norm(w.word), start: +w.start, end: +w.end }));
  return (word, after = 0) => {
    const key = norm(word), hit = list.find((w) => w.key === key && w.start >= after - 1e-6);
    if (!hit) throw new Error(`cue("${word}"${after ? ", " + after : ""}): not spoken in the take`);
    return hit.start;
  };
}

/** monotone spline (no overshoot between knots); used for every camera channel and for retiming */
export function monotone(xs, ys) {
  const n = xs.length;
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  if (n === 1) return () => ys[0];
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
    const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]), w2 = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1]);
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);                     // harmonic-mean tangents (Fritsch-Butland)
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], s = (x - xs[i]) / h;
    const h00 = (1 + 2 * s) * (1 - s) ** 2, h10 = s * (1 - s) ** 2, h01 = s * s * (3 - 2 * s), h11 = s * s * (s - 1);
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1];
  };
}

/** camera path: knots { t, pos: [x,y,z], aim: [x,y,z], roll: deg, fov } */
export function cameraPath(knots) {
  const ts = knots.map((k) => k.t);
  const ch = (f) => monotone(ts, knots.map(f));
  const C = [ch((k) => k.pos[0]), ch((k) => k.pos[1]), ch((k) => k.pos[2]), ch((k) => k.aim[0]), ch((k) => k.aim[1]), ch((k) => k.aim[2]), ch((k) => k.roll || 0), ch((k) => k.fov)];
  return (t) => ({ pos: vec(C[0](t), C[1](t), C[2](t)), aim: vec(C[3](t), C[4](t), C[5](t)), roll: C[6](t), fov: C[7](t) });
}
/* shots: a list of rungs, each with its own knots; a hard cut between them. at(t) picks the rung's camera; cuts lists the cut times.
   The shutter never crosses a cut: clamp(t, ts) keeps an exposure time on the same side of every cut as the frame itself. */
export function shots(list) {
  const paths = list.map((s) => ({ from: s.from, to: s.to, path: cameraPath(s.knots) }));
  const cuts = paths.slice(1).map((s) => s.from);
  return {
    cuts,
    at: (t) => { const s = paths.find((p) => t < p.to) || paths[paths.length - 1]; return s.path(t); },
    clamp: (t, ts) => { for (const c of cuts) { if (t >= c && ts < c) return c; if (t < c && ts >= c) return c - 1e-4; } return ts; },   /* exposures stay on their side of every cut */
  };
}
/* the opening burst: the first move leaves at ~3x speed and arrives at the clock's own speed (w'(0) = 1 + a, w'(1) = 1, monotone for a <= 2.2) */
export const burst = (t, until, a = 2) => { if (t >= until) return t; const x = t / until; return until * (x + (a / Math.PI) * Math.sin(Math.PI * x) * (1 - x)); };
export function aimCamera(camera, s) {
  camera.position.copy(s.pos);
  const dir = s.aim.clone().sub(s.pos).normalize();
  const down = clamp01(-dir.y) ** 3;                                     // looking down: tilt the up vector toward -Z
  camera.up.copy(vec(0, 1, 0).lerp(vec(0, 0, -1), down).normalize());
  camera.lookAt(s.aim);
  camera.rotateZ(s.roll * RAD);
  const dist = s.pos.distanceTo(s.aim);
  camera.near = Math.min(0.5, Math.max(0.015, dist * 0.02));
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  return dist;                                                            // focus distance for the bokeh
}

/** a drop that lands like a real object. bounceTrack() works the whole drop out once - the fall, each contact, each hop,
   the settle - as a list of phases; at(t) only looks the phase up. The contacts depend on the fall time and the restitution,
   never on the height, so a drop can start higher (above the frame) without moving one sound cue. */
const TRACKS = new Map();
export function bounceTrack(land, height, fallTime, rest = 0.42, squash = 0.14) {
  const key = [land, height, fallTime, rest, squash].join("|");
  if (TRACKS.has(key)) return TRACKS.get(key);
  const g = (2 * height) / fallTime ** 2, vMax = g * fallTime;
  const phases = [{ kind: "fall", from: land - fallTime, to: land }];
  let at = land, v = vMax;
  while (true) {                                                    /* contact, then a hop, until the hop is too small to see */
    const press = 0.028 + 0.06 * (v / vMax);                        /* a faster hit stays on the ground a little longer */
    phases.push({ kind: "press", from: at, to: at + press, v });
    at += press; v *= rest;
    if (v < 0.07 * vMax || phases.length > 14) break;
    const air = (2 * v) / g;
    phases.push({ kind: "hop", from: at, to: at + air, v });
    at += air;
  }
  phases.push({ kind: "settle", from: at, to: Infinity, v: v / rest });
  const contacts = phases.filter((p) => p.kind === "press").map((p) => +p.from.toFixed(3));
  const pose = (t) => {
    if (t <= land - fallTime) return { y: height, sq: 0 };
    const p = phases.find((q) => t < q.to);
    const u = t - p.from, k = (p.v || vMax) / vMax;
    switch (p.kind) {
      case "fall": return { y: height - 0.5 * g * u * u, sq: -0.05 * (g * u) / vMax };               /* stretched by speed */
      case "press": return { y: 0, sq: squash * k * Math.sin((Math.PI * u) / (p.to - p.from)) };    /* squashed on contact */
      case "hop": return { y: p.v * u - 0.5 * g * u * u, sq: -0.05 * Math.abs(p.v - g * u) / vMax };
      default: return { y: 0, sq: -squash * 0.4 * k * Math.exp(-u * 12) * Math.sin(u * 44) };       /* a last wobble */
    }
  };
  const track = { pose, contacts, phases };
  TRACKS.set(key, track);
  return track;
}
export const fall = (t, land, height, fallTime, rest, squash) => bounceTrack(land, height, fallTime, rest, squash).pose(t);
export const fallContacts = (land, height, fallTime, rest) => bounceTrack(land, height, fallTime, rest).contacts;
/* an insert: a medium slides into a slot - fast approach, a seat with a tiny push-back (the machine takes it) */
export function slideIn(t, start, dur, from, to) {
  const k = span(t, start, start + dur);
  const e = k < 0.82 ? ease.out5(k / 0.82) * 1.012 : 1.012 - 0.012 * ease.sine((k - 0.82) / 0.18);
  return from.clone().lerp(to, e);
}

/** soft shadows: an alpha map whose density falls off with the distance from a disc or a rounded slab, computed pixel by
   pixel (a signed distance and a smooth falloff) - the same shape at every size, no canvas blur filter involved */
export function shadowMap(rect = false, size = 192) {
  const img = new ImageData(size, size), half = size / 2, inner = size * (rect ? 0.3 : 0.27), soft = size * 0.17, corner = size * 0.11;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = Math.abs(x + 0.5 - half), py = Math.abs(y + 0.5 - half);
    let dist;                                                          /* signed distance to the shape's edge, in pixels */
    if (rect) { const qx = px - (inner - corner), qy = py - (inner - corner); dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - corner; }
    else dist = Math.hypot(px, py) - inner;
    const k = 1 - Math.min(1, Math.max(0, (dist + soft * 0.35) / soft));
    img.data[(y * size + x) * 4 + 3] = Math.round(255 * k * k * (3 - 2 * k));
  }
  const c = document.createElement("canvas"); c.width = c.height = size; c.getContext("2d").putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; return tex;
}
/* a horizontal plane that carries the map in black; its strength is kept so setShadow can scale it with the lift */
export function softShadow(tex, w, d, opacity = 0.5) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity });
  mat.alphaMap = tex;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
  Object.assign(plane.userData, { op: opacity }); plane.renderOrder = 1;
  return plane;
}
/* a shadow under something `lift` units above its floor: wider and fainter the higher it is */
export function setShadow(sh, x, z, lift = 0, floorY = 0) {
  const contact = Math.exp(-Math.max(0, lift) * 0.5);
  sh.position.set(x, floorY + 0.003, z);
  sh.scale.set(1 + lift * 0.1, 1, 1 + lift * 0.1);
  sh.material.opacity = sh.userData.op * contact;
  return contact;
}

/** the studio: renderer, environment and the three lights every look sets (fill, key with shadows, back) */
export function makeRenderer(canvas, W, H, look) {
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, antialias: false, powerPreference: "high-performance" });
  Object.assign(renderer, { toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: look.exposure, localClippingEnabled: true });
  Object.assign(renderer.shadowMap, { enabled: true, type: THREE.PCFSoftShadowMap });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);                                       /* the canvas keeps its CSS size; the buffer is W x H */
  return renderer;
}
const LIGHT_TABLE = [   /* name, how to build it from the look, where it stands */
  ["fill", (L) => new THREE.HemisphereLight(...L.hemi), null],
  ["key", (L) => new THREE.DirectionalLight(...L.key), (L) => new THREE.Vector3(...L.keyFrom).setLength(12)],
  ["back", (L) => new THREE.DirectionalLight(...L.back), () => new THREE.Vector3(-2, 3, -7)],
];
export function roomLight(scene, renderer, look) {
  const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  Object.assign(scene, { environment: env, environmentIntensity: look.env, background: new THREE.Color(look.sky) });
  scene.fog = new THREE.Fog(look.sky, ...look.fog);                    /* fog in the sky's own colour: no band where they meet */
  const rig = { env };
  for (const [name, make, where] of LIGHT_TABLE) {
    const light = (rig[name] = make(look));
    if (where) light.position.copy(where(look));
    scene.add(light);
    if (light.target) scene.add(light.target);
  }
  const sh = rig.key.shadow;                                           /* only the key casts: one clean shadow direction */
  rig.key.castShadow = true;
  sh.mapSize.setScalar(4096);
  Object.assign(sh, { bias: -0.0003, normalBias: 0.025, radius: 3 });
  Object.assign(sh.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  return rig;
}

/** build states: every standard material in the scene learns three states - wire (lines on dark), clay (grey, no maps)
   and real - blended by a travelling edge along world X. edge = x position of the front, width = its softness.
   state 0 = real, 1 = clay, 2 = wire. The edge travels toward +x: everything at x < edge (passed) shows `after`, the rest `before`.
   set(2, 0, edge) with edge running from left of the subject to right of it = the subject is built from wire into real. */
export function buildStates(scene, look, { wireScale = 4 } = {}) {
  const U = { uBefore: { value: 0 }, uAfter: { value: 0 }, uEdge: { value: -99 }, uWidth: { value: 0.6 }, uWireScale: { value: wireScale }, uWire: { value: new THREE.Color(look.wire) }, uClay: { value: new THREE.Color(look.clay) }, uT: { value: 0 } };
  scene.traverse((o) => {
    if (!o.isMesh || !o.material || o.userData.noBuild) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) || m.userData.buildPatched) continue;
      m.userData.buildPatched = true;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSetPos;")
          .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSetPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
          varying vec3 vSetPos; uniform float uBefore, uAfter, uEdge, uWidth, uT, uWireScale; uniform vec3 uWire, uClay;
          float wireLines(vec3 p){ vec3 g = abs(fract(p * uWireScale - 0.5) - 0.5) / fwidth(p * uWireScale); float l = min(min(g.x, g.y), g.z); return 1.0 - clamp(l - 0.6, 0.0, 1.0); }`)
          .replace("#include <dithering_fragment>", `#include <dithering_fragment>
          float side = 1.0 - smoothstep(uEdge - uWidth, uEdge + uWidth, vSetPos.x);   /* 1 where the edge (moving toward +x) has passed */
          float st = mix(uBefore, uAfter, side);                        /* 0 real, 1 clay, 2 wire, fractional in between */
          float clayK = clamp(st, 0.0, 1.0) * (1.0 - clamp(st - 1.0, 0.0, 1.0));
          float wireK = clamp(st - 1.0, 0.0, 1.0);
          vec3 lum = vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)));
          vec3 clay = mix(uClay * 0.55, uClay, lum.r * 1.6);
          vec3 wire = uWire * (0.05 + 0.95 * wireLines(vSetPos)) + lum * 0.08;
          gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, clay, clayK), wire, wireK);`);
      };
      m.needsUpdate = true;
    }
  });
  return { set: (before, after, edge, width = 0.6) => { U.uBefore.value = before; U.uAfter.value = after; U.uEdge.value = edge; U.uWidth.value = width; }, U };
}

/** stamps: a 3D word that sits on the object it names */
export function stampWord(font, text, { size = 0.26, depth = 0.09, face, side }) {
  const g = new THREE.Group(); let x = 0;
  for (const ch of text) {
    if (!ch.trim()) { x += size * 0.32; continue; }                      // a space has no geometry (its box would be NaN): just advance
    const geo = new TextGeometry(ch, { font, size, depth, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 3 });
    geo.computeBoundingBox();
    const w = geo.boundingBox.max.x - geo.boundingBox.min.x;
    const m = new THREE.Mesh(geo, [face, side]); m.position.x = x; m.castShadow = true; m.userData.stampLetter = true;
    g.add(m); x += w + size * 0.08;
  }
  g.userData.width = x; g.children.forEach((c) => { c.position.x -= x / 2; });
  return g;
}
/* place the stamp over its host and pop the letters in one by one; stamp.userData.at = first letter's time */
export function showStamp(stamp, t, at, step = 0.05, dur = 0.28) {
  let any = false;
  stamp.children.forEach((c, i) => { const k = popIn(t, at + i * step, dur); c.scale.setScalar(k); c.visible = t >= at + i * step; any = any || c.visible; });
  stamp.visible = any;
}

/** a canvas-backed screen with a CRT finish */
export function screenTexture(w, h) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.minFilter = THREE.LinearFilter;
  return { canvas: c, g: c.getContext("2d"), tex };
}
export function crtMaterial(map, look) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uOn: { value: 1 }, uTint: { value: new THREE.Color(look.screenTint) }, uCurve: { value: 0.06 }, uMask: { value: 0.35 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform float uOn, uCurve, uMask; uniform vec3 uTint; varying vec2 vUv;
      void main(){
        vec2 c = vUv - 0.5; vec2 uv = vUv + c * dot(c, c) * uCurve;                       /* the bulge of a tube */
        if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        vec3 col = texture2D(map, uv).rgb * uTint;
        float line = 0.5 + 0.5 * sin(uv.y * 1080.0 * 3.14159);                             /* scan lines */
        col *= 1.0 - uMask * 0.5 * line;
        float vig = 1.0 - 0.45 * dot(c * 1.8, c * 1.8);
        gl_FragColor = vec4(col * vig * uOn + vec3(0.012, 0.014, 0.012) * (1.0 - uOn), 1.0);
      }`,
  });
}
/* a mirror screen: the room drawn into a texture from a second camera, so a screen can show the room it stands in.
   Call .capture() once per sub-frame BEFORE the main render; the screen material reads .texture. */
export function mirrorScreen(renderer, scene, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 2 });
  const cam = new THREE.PerspectiveCamera(32, w / h, 0.05, 200);
  const hide = [];
  return {
    cam, texture: rt.texture,
    capture(hidden = []) {
      hide.length = 0; for (const o of hidden) if (o.visible) { o.visible = false; hide.push(o); }
      const bg = scene.background; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); scene.background = bg;
      for (const o of hide) o.visible = true;
    },
  };
}

/** the speech bubble: a rounded slab with a tail, extruded, and a word on its face */
export function bubbleShape(w, h, r, tail = 0.22) {
  const s = new THREE.Shape();
  const x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w * 0.3, y0); s.lineTo(x0 + w * 0.22, y0 - tail); s.lineTo(x0 + w * 0.42, y0);   /* the tail, bottom-left */
  s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
export function speechBubble(font, word, look, { w = 1.5, h = 1.0, depth = 0.16 } = {}) {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(bubbleShape(w, h, 0.22), { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 16 }),
    new THREE.MeshStandardMaterial({ color: look.signal, roughness: 0.6, emissive: look.signal, emissiveIntensity: 0.03 }));   /* low, or the bloom fogs the keyword */
  slab.castShadow = true; g.add(slab);
  const face = new THREE.MeshStandardMaterial({ color: look.bubbleInk, roughness: 0.5 }), side = new THREE.MeshStandardMaterial({ color: look.bubbleInkSide, roughness: 0.6 });
  const txt = stampWord(font, word, { size: h * 0.46, depth: 0.07, face, side });
  txt.position.set(0, -h * 0.17, depth + 0.02); g.add(txt);
  g.userData.text = txt; g.userData.slab = slab; return g;
}

/** the lens: each frame is the running mean of N exposures spread evenly across an open shutter centred on t (motion blur),
   each exposure with its own focus (depth of field); then bloom and the grade.
   The mean is kept between two buffers: mean_k = mix(mean_(k-1), exposure_k, 1/k), so it never needs a sum that can overflow.
   expose(ts) returns [focus, aperture, maxblur] after placing the scene for the sub-frame time ts. */
export function postChain(renderer, scene, camera, W, H, look) {
  const buf = (msaa = 0) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa, depthBuffer: msaa > 0 });
  const lens = new EffectComposer(renderer, buf(4)); lens.renderToScreen = false;
  lens.addPass(new RenderPass(scene, camera));
  const bokeh = new BokehPass(scene, camera, { focus: 4, aperture: 0.0001, maxblur: 0.002 }); lens.addPass(bokeh);
  const mean = [buf(), buf()];
  const blend = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { prev: { value: null }, next: { value: null }, k: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D prev, next; uniform float k; varying vec2 vUv;
      void main(){ vec3 n = texture2D(next, vUv).rgb; n = (any(isnan(n)) || any(lessThan(n, vec3(0.0)))) ? vec3(0.0) : n;  /* a bad sample never spreads */
        gl_FragColor = vec4(k >= 1.0 ? n : mix(texture2D(prev, vUv).rgb, n, k), 1.0); }`,
    depthTest: false, depthWrite: false }));
  const blendScene = new THREE.Scene(); blendScene.add(blend);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const finish = new EffectComposer(renderer, buf(4));
  const source = new TexturePass(null); finish.addPass(source);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), look.bloom[0], look.bloom[1], look.bloom[2]); finish.addPass(bloom);
  finish.addPass(new OutputPass());
  /* the grade, on display values: colour fringe and vignette grow with the distance from the centre measured on the frame's long
     side (so 9:16 and 16:9 get the same strength at their edges), a cool or warm tint that lives only in the shadows, and grain from
     an interleaved-gradient pattern that changes with every real frame. */
  const wide = (W / H).toFixed(6), longSide = (0.5 * Math.max(W / H, 1)).toFixed(6);
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, grain: { value: look.grain }, vig: { value: look.vignette }, fringe: { value: look.fringe },
      dusk: { value: 0 }, warm: { value: new THREE.Color(look.gradeTint) }, warmK: { value: look.gradeK } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform float seed, grain, vig, fringe, dusk, warmK; uniform vec3 warm; varying vec2 vUv;
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p + seed * 7.13, vec2(0.06711056, 0.00583715)))); }
      void main(){
        vec2 fromMid = vUv - 0.5;
        float rr = length(fromMid * vec2(${wide}, 1.0)) / ${longSide};          /* 0 at the centre, 1 at the middle of the long edge */
        vec2 shift = fromMid * fringe * rr * rr * 0.25;
        vec3 c;
        c.r = texture2D(tDiffuse, vUv + shift).r; c.g = texture2D(tDiffuse, vUv).g; c.b = texture2D(tDiffuse, vUv - shift).b;
        float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * warm, warmK * 0.6 * (1.0 - luma));
        c *= 1.0 - vig * smoothstep(0.2, 1.1, rr);
        c *= 1.0 - dusk * smoothstep(0.0, 0.9, rr);
        c += (ign(gl_FragCoord.xy) - 0.5) * grain * (1.2 - 0.6 * luma);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  finish.addPass(grade);
  /* one frame: `samples` exposures, evenly spaced (stratified) over `shutter * open` seconds centred on t */
  function draw(t, { samples = 8, shutter, open = 1, expose, fps }) {
    const n = Math.max(1, samples), width = shutter * open;
    let into = 0;
    for (let k = 1; k <= n; k++) {
      const ts = n === 1 ? t : t + width * ((k - 0.5) / n - 0.5);
      const [focus, aperture, maxblur] = expose(ts);
      Object.assign(bokeh.uniforms.focus, { value: focus }); bokeh.uniforms.aperture.value = aperture; bokeh.uniforms.maxblur.value = maxblur;
      lens.render();
      blend.material.uniforms.prev.value = mean[into].texture;
      blend.material.uniforms.next.value = lens.readBuffer.texture;
      blend.material.uniforms.k.value = 1 / k;                         /* the first exposure replaces, later ones average in */
      into = 1 - into;
      renderer.setRenderTarget(mean[into]); renderer.render(blendScene, flat);
    }
    renderer.setRenderTarget(null);
    source.map = mean[into].texture; source.uniforms.tDiffuse.value = mean[into].texture;
    grade.uniforms.seed.value = (Math.round(t * fps) % 101) * 0.41;      /* grain changes per real frame, not per exposure */
    finish.render();
  }
  return { draw, bloom, grade, bokeh };
}


/** pinning HTML to 3D: the screen rectangle covered by some meshes, from the eight corners of each mesh's own box, carried into the world */
const CORNER = new THREE.Vector3();
export function projectBox(meshes, camera, W, H) {
  const r = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;      /* corners in the mesh's own frame, so a tilted slab is not inflated */
    for (let i = 0; i < 8; i++) {
      CORNER.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(mesh.matrixWorld).project(camera);
      const sx = W * (CORNER.x + 1) / 2, sy = H * (1 - CORNER.y) / 2;
      r.left = Math.min(r.left, sx); r.right = Math.max(r.right, sx); r.top = Math.min(r.top, sy); r.bottom = Math.max(r.bottom, sy);
    }
  }
  return { ...r, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, w: r.right - r.left, h: r.bottom - r.top };
}
/* one sub-pixel transform; the rotate(0.02deg) keeps Chrome from snapping the baseline to whole pixels */
export const pin = (el, x, y, k = 1) => { el.style.transform = `translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0) rotate(0.02deg) scale(${k.toFixed(5)})`; };

/** callouts: a label with a leader line and a dot, drawn in an SVG overlay and pinned to a 3D point every frame */
export function makeCallout(svg, text, look) {
  const ns = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(ns, "g"); g.setAttribute("class", "callout"); g.style.opacity = "0";
  const line = document.createElementNS(ns, "line"); line.setAttribute("stroke", look.label); line.setAttribute("stroke-width", "2"); line.setAttribute("stroke-linecap", "round");
  const dot = document.createElementNS(ns, "circle"); dot.setAttribute("r", "5"); dot.setAttribute("fill", look.label);
  const ring = document.createElementNS(ns, "circle"); ring.setAttribute("r", "10"); ring.setAttribute("fill", "none"); ring.setAttribute("stroke", look.label); ring.setAttribute("stroke-width", "1.5"); ring.setAttribute("opacity", "0.55");
  const label = document.createElementNS(ns, "text"); label.textContent = text; label.setAttribute("fill", look.label); label.setAttribute("class", "callout-text"); label.setAttribute("text-anchor", "middle");
  g.append(line, ring, dot, label); svg.appendChild(g);
  return { g, line, dot, ring, label };
}
/* anchor = the part's point on screen; the label sits `up` px above and `dx` px aside; grow = 0..1 draws the line from the dot up */
export function placeCallout(c, ax, ay, dx, up, grow = 1, alpha = 1) {
  const lx = ax + dx, ly = ay - up * grow;
  c.line.setAttribute("x1", ax.toFixed(2)); c.line.setAttribute("y1", ay.toFixed(2)); c.line.setAttribute("x2", lx.toFixed(2)); c.line.setAttribute("y2", (ly + 16).toFixed(2));
  c.dot.setAttribute("cx", ax.toFixed(2)); c.dot.setAttribute("cy", ay.toFixed(2)); c.ring.setAttribute("cx", ax.toFixed(2)); c.ring.setAttribute("cy", ay.toFixed(2));
  c.label.setAttribute("x", lx.toFixed(2)); c.label.setAttribute("y", ly.toFixed(2)); c.label.style.opacity = grow > 0.9 ? String(alpha) : "0";
  c.g.style.opacity = String(alpha);
}
export function toScreen(p, camera, W, H) { const v = p.clone().project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H, behind: v.z > 1 }; }

/** a spring: a tube on a helix; compress by scaling the group along its axis */
export function helixSpring(radius, length, turns, wire, material, segs = 160) {
  const pts = [];
  for (let i = 0; i <= segs; i++) { const k = i / segs, a = k * turns * Math.PI * 2; pts.push(new THREE.Vector3(k * length, Math.cos(a) * radius, Math.sin(a) * radius)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, segs * 2, wire, 10, false), material); m.castShadow = true; return m;
}
/* the bench: a dark woven surface with a faint weave and a fog that eats the edges */
export function benchTexture(look) {
  const tex = canvasTexture(1024, 1024, (g, w, h) => {
    const base = "#" + look.bench.toString(16).padStart(6, "0"); g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.globalAlpha = look.benchWeave * 0.05;
    for (let y = 0; y < h; y += 4) { g.fillStyle = y % 8 ? "#000" : "#fff"; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 4) { g.fillStyle = x % 8 ? "#000" : "#fff"; g.fillRect(x, 0, 1, h); }
    g.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(40, 40); return tex;
}

/** montage worlds: a paper burst, a dot chart, a bar chart (subject.md § 10) */
export function paperBurst(color, rays = 7, radius = 40, inner = 0.12) {
  const s = new THREE.Shape();
  for (let i = 0; i < rays; i++) {
    const a0 = (i / rays) * Math.PI * 2, a1 = ((i + 0.5) / rays) * Math.PI * 2, a2 = ((i + 1) / rays) * Math.PI * 2;
    s.moveTo(Math.cos(a0) * radius * inner, Math.sin(a0) * radius * inner);
    s.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    s.lineTo(Math.cos(a2) * radius * inner, Math.sin(a2) * radius * inner);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }), matte(color, 0.9));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}
/* dots: [{ x, y }] in sheet units; each dot pops on its own time; returns { group, place(t) } */
export function dotChart(points, color, { r = 0.25, start = 0, step = 0.08 } = {}) {
  const group = new THREE.Group(), dots = points.map((p, i) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), matte(color, 0.5, { emissive: color, emissiveIntensity: 0.1 }));
    d.position.set(p.x, r, -p.y); d.castShadow = true; group.add(d); return d;
  });
  return { group, place: (t) => dots.forEach((d, i) => { const k = popIn(t, start + i * step, 0.3); d.scale.setScalar(k); d.visible = t >= start + i * step; }) };
}
/* bars: [{ v }] values 0..1 of the sheet's height; grow from the baseline; returns { group, place(t) } */
export function barChart(values, color, { w = 1.2, gap = 0.5, h = 6, start = 0, step = 0.08, grey } = {}) {
  const group = new THREE.Group(), bars = values.map((b, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, w * 0.6), matte(b.grey ? (grey || 0x8a8a8a) : color, 0.6));
    m.geometry.translate(0, 0.5, 0); m.position.x = i * (w + gap); m.castShadow = true; group.add(m); return m;
  });
  return { group, place: (t) => bars.forEach((m, i) => { const k = ease.out5(span(t, start + i * step, start + i * step + 0.5)); m.scale.y = Math.max(1e-3, values[i].v * h * k); m.visible = k > 0; }) };
}

/** small geometry helpers */
export const box = (w, h, d, r = 0.02, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, r);
export const matte = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const gloss = (color, roughness = 0.25, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.6, clearcoatRoughness: 0.15, ...extra });
export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.anisotropy = 8; return tex;
}
