// 01 dog-xylitol: gum and some peanut butters hide xylitol; blood sugar crash + liver; check labels, dog treats, call the vet.
import { THREE, S, g, sm, scene, bloom, glow, box, tube, patch, label, VIOLET, ORANGE, RED, GREEN, WHITE, shoot, run } from "./kit.js";
import { title, endCard, cap, overlays, END, makePerson, pose, ARM, tag, makeDog, faceTex, tick, cross, bone } from "./extra.js";

const T = (id) => S[id][0];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- props ----------
function gumPack(w = 0.7, h = 0.42, d = 0.14, sub = true) {
  const p = box(w, h, d, 0, 0, 0, new THREE.MeshStandardMaterial({ color: 0x3d8fd6, emissive: 0x123a66, roughness: 0.4 }));
  const f = faceTex([["SUGAR-FREE", 92, 170], ["GUM", 150, 300], ...(sub ? [["WITH XYLITOL", 52, 430, "#c0101e"]] : [])], w * 0.92, h * 0.86, { bg: "#e6edf5", k: 0.8 });
  f.position.z = d / 2 + 0.003; p.add(f); scene.add(p); return p;
}
function jar(r = 0.3, h = 0.5, lines = [["PEANUT", 110, 150], ["BUTTER", 110, 280]], bg = "#efe3c8") {
  const j = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), new THREE.MeshStandardMaterial({ color: 0x9a6230, emissive: 0x3a1e08, roughness: 0.35 }));
  body.position.y = h / 2; j.add(body);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, h * 0.16, 32), glow(VIOLET, 1.2)); lid.position.y = h + h * 0.08; j.add(lid);
  const f = faceTex(lines, r * 1.7, h * 0.62, { bg, k: 0.8 }); f.position.set(0, h * 0.48, r + 0.004); j.add(f);
  scene.add(j); return j;
}
function frameRect(w, h, hex, k = 2.2) { // outline box for highlights, faces +z
  const G = new THREE.Group(), m = glow(hex, k), r = 0.035;
  G.add(tube([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], r, m), tube([-w / 2, h / 2, 0], [w / 2, h / 2, 0], r, m), tube([-w / 2, -h / 2, 0], [-w / 2, h / 2, 0], r, m), tube([w / 2, -h / 2, 0], [w / 2, h / 2, 0], r, m));
  scene.add(G); return G;
}
const counter = (x, z, w = 3.2) => { const c = box(w, 0.9, 1.2, x, 0.45, z, new THREE.MeshStandardMaterial({ color: 0x2a2470, emissive: 0x141040, roughness: 0.6 })); scene.add(c); return c; };

// ---------- s1: owner holds gum, dog sits and begs (x = 0) ----------
const owner = makePerson();
const gum = box(0.07, 0.03, 0.28, 0, -0.74, -0.06, glow(0xffc6dc, 1.1), false); owner.armR.add(gum);
const dog1 = makeDog();
const no1 = cross(RED, 0.55);
const tNever = g("s1", "never"), tShare = g("s1", "share");

// ---------- s2: counter with gum pack + jar, XYLITOL tags (x = 8) ----------
counter(8, -0.6);
const pack2 = gumPack(); pack2.position.set(7.3, 1.12, -0.5); pack2.rotation.y = 0.15;
const jar2 = jar(); jar2.position.set(8.7, 0.9, -0.5);
const tX1 = tag("XYLITOL", RED), tX2 = tag("XYLITOL", RED);
const tSugar = g("s2", "sugar"), tPeanut = g("s2", "peanut"), tHide = g("s2", "hide"), tXyl2 = g("s2", "xylitol");
const beams2 = [1, 2].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(RED).multiplyScalar(2), toneMapped: false, transparent: true })); scene.add(m); return m; });

// ---------- s3: dog + blood sugar graph + liver (x = 16) ----------
const dog3 = makeDog(); dog3.fur.transparent = true; // set once: toggling transparent needs a shader recompile
const liver = new THREE.Group();
for (const [x, y, z, s] of [[0, 0, 0, 1], [0.05, -0.02, 0.1, 0.75]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), glow(0xd0303a, 2.0)); m.scale.set(1.1 * s, 0.6 * s, 1.4 * s); m.position.set(x, y, z); liver.add(m); }
liver.position.set(0, -0.02, -0.5); dog3.body.add(liver);
const tLiver = tag("LIVER", RED);
// graph: axes + a line that holds level then crashes
const GX = 14.8, GW = 2.4, GY = 1.3, GH = 0.8, GZ = -0.6;
const axes = [tube([GX, GY, GZ], [GX + GW, GY, GZ], 0.04, glow(VIOLET, 1.6)), tube([GX, GY, GZ], [GX, GY + GH + 0.1, GZ], 0.04, glow(VIOLET, 1.6))]; scene.add(...axes);
const panel = new THREE.Mesh(new THREE.PlaneGeometry(GW + 0.4, GH + 0.5), new THREE.MeshBasicMaterial({ color: 0x120e34 })); panel.position.set(GX + GW / 2, GY + GH / 2 + 0.05, GZ - 0.02); scene.add(panel);
const tBS = tag("BLOOD SUGAR", WHITE, 1.0);
const NP = 40, curve = (k) => { const u = k / (NP - 1); return [GX + 0.08 + u * (GW - 0.16), GY + 0.15 + GH * 0.65 * (1 - sm(0.45, 0.85, u)) + 0.03 * Math.sin(u * 30) * (1 - sm(0.4, 0.5, u))]; };
const segs = Array.from({ length: NP - 1 }, (_, k) => { const [x0, y0] = curve(k), [x1, y1] = curve(k + 1); const m = tube([x0, y0, GZ + 0.02], [x1, y1, GZ + 0.02], 0.055, glow(RED, 2.4)); scene.add(m); return m; });
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 12), glow(RED, 2.4)); arrow.rotation.z = Math.PI; scene.add(arrow);
const tIn3 = T("s3"), tCrash = g("s3", "crash"), tLiverW = g("s3", "liver");

// ---------- s4: two labels and a magnifier (x = 24) ----------
const lab1 = faceTex([["INGREDIENTS", 64, 70, "#1a1430"], ["GUM BASE, SORBITOL,", 50, 170, "#3a3450", 700], ["XYLITOL,", 74, 270, "#3a3450"], ["MINT, COLOR", 50, 370, "#3a3450", 700]], 1.5, 1.5, { bg: "#e6edf5", k: 0.8 });
lab1.position.set(23.1, 1.4, 0); scene.add(lab1);
const lab2 = faceTex([["INGREDIENTS", 64, 70, "#1a1430"], ["PEANUTS, SALT,", 50, 170, "#3a3450", 700], ["BIRCH SUGAR,", 70, 270, "#3a3450"], ["PALM OIL", 50, 370, "#3a3450", 700]], 1.5, 1.5, { bg: "#efe3c8", k: 0.8 });
lab2.position.set(24.9, 1.4, 0); scene.add(lab2);
const hi1 = frameRect(0.78, 0.26, RED), hi2 = frameRect(1.24, 0.26, RED);
hi1.position.set(23.1, 1.4 + 0.75 - 270 / 512 * 1.5, 0.03); hi2.position.set(24.9, 1.4 + 0.75 - 270 / 512 * 1.5, 0.03);
const mag = new THREE.Group();
{ const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 40), glow(GREEN, 1.2)); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.29, 40), new THREE.MeshBasicMaterial({ color: 0x88ffbb, transparent: true, opacity: 0.12, toneMapped: false })); mag.add(ring, lens, tube([0.21, -0.21, 0], [0.5, -0.5, 0], 0.07, glow(GREEN, 1.0))); }
scene.add(mag);
const tBirchTag = tag("BIRCH SUGAR", VIOLET, 1.8), tick4 = tick(GREEN, 0.55);
const tCheck = g("s4", "check"), tLabel4 = g("s4", "label"), tX4 = g("s4", "xylitol"), tBirch = g("s4", "birch");

// ---------- s5: dog gets a treat bone, plain peanut butter with a tick (x = 32) ----------
const dog5 = makeDog();
const bone5 = bone(GREEN, 1.6);
const jar5 = jar(0.3, 0.5, [["PLAIN", 96, 120], ["PEANUT BUTTER", 62, 230], ["NO XYLITOL", 66, 350, "#0b7a3a"]], "#efe3c8");
const tick5 = tick(GREEN, 0.7);
const glow5 = patch(2.2, 1.6, GREEN, 0.7); glow5.position.set(32, 0.03, 0);
const tTreats = g("s5", "treats"), tPlain = g("s5", "plain"), tNo5 = g("s5", "no");

// ---------- s6: dog with an open gum pack, then a phone calls the vet (x = 40) ----------
const dog6 = makeDog();
const pack6 = gumPack(0.5, 0.3, 0.1, false); pack6.position.set(40.3, 0.06, -0.35); pack6.rotation.set(-Math.PI / 2, 0, 0.5);
const bits = Array.from({ length: 5 }, (_, i) => { const b = box(0.06, 0.02, 0.2, 40.0 + 0.12 * i, 0.02, -0.1 + ((i * 0.37) % 0.3), glow(0xffc6dc, 1.0), false); b.rotation.y = i; scene.add(b); return b; });
const warn6 = patch(1.6, 1.2, RED, 0.9); warn6.position.set(40.2, 0.03, -0.2);
const phone = box(0.62, 1.2, 0.07, 0, 0, 0, new THREE.MeshStandardMaterial({ color: 0x1a1640, emissive: 0x0c0a24, roughness: 0.3 }));
const scrA = faceTex([["CALLING", 60, 150, "#7dffb0"], ["YOUR VET", 84, 260, "#ffffff"], ["●  ●  ●", 50, 390, "#7dffb0"]], 0.54, 1.08, { bg: "#0c2a1c", cw: 512, ch: 1024, k: 0.9 });
const scrB = faceTex([["CALLING", 60, 150, "#7dffb0"], ["PET POISON", 70, 260, "#ffffff"], ["LINE", 84, 360, "#ffffff"], ["●  ●  ●", 50, 470, "#7dffb0"]], 0.54, 1.08, { bg: "#0c2a1c", cw: 512, ch: 1024, k: 0.9 });
// canvases are 512x1024 but faceTex lays text by y in that space: redraw is fine
for (const s of [scrA, scrB]) { s.position.z = 0.04; phone.add(s); }
scene.add(phone);
const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(GREEN).multiplyScalar(2), toneMapped: false, transparent: true })); scene.add(r); return r; });
const tAte = g("s6", "ate"), tCall = g("s6", "call"), tPet = g("s6", "pet");

// ---------- captions ----------
title("NEVER SHARE YOUR GUM");
cap("s2", "sugar", ["SUGAR-FREE", "GUM"], RED, { until: ["s2", "peanut"] });
cap("s2", "peanut", ["SOME", "PEANUT BUTTERS"], RED, { until: ["s2", "xylitol"] });
cap("s2", "xylitol", ["XYLITOL"], RED, { boom: 0.5 });
cap("s3", "xylitol", ["XYLITOL", "IN A DOG"], RED, { until: ["s3", "crash"] });
cap("s3", "crash", ["BLOOD SUGAR", "CRASHES"], RED, { until: ["s3", "liver"] });
cap("s3", "liver", ["LIVER DAMAGE"], RED);
cap("s4", "check", ["CHECK EVERY", "LABEL"], GREEN, { until: ["s4", "birch"] });
cap("s4", "birch", ["BIRCH SUGAR", "= XYLITOL"], ORANGE);
cap("s5", "treats", ["TREATS MADE", "FOR DOGS"], GREEN, { until: ["s5", "plain"] });
cap("s5", "plain", ["PLAIN PEANUT BUTTER", "NO XYLITOL"], GREEN);
cap("s6", "ate", ["ATE SOME?"], RED, { until: ["s6", "call"] });
cap("s6", "call", ["CALL YOUR VET"], GREEN, { until: ["s6", "pet"] });
cap("s6", "pet", ["OR A PET", "POISON LINE"], GREEN);
endCard(["READ THE LABEL", "NO XYLITOL, EVER."]);

// ---------- shots (absolute keys) ----------
const sh = (at, to, A, B) => ({ at, K: [[0, A], [to - at, B]] });
const SH = [
  sh(0, T("s2"), [3.0, 1.35, 2.6, 0.2, 0.95, 0.3, 50], [2.6, 1.3, 2.3, 0.2, 0.95, 0.3, 48]),
  sh(T("s2"), tPeanut - 0.1, [7.2, 1.5, 2.2, 7.3, 1.2, -0.5, 46], [7.3, 1.45, 1.9, 7.3, 1.2, -0.5, 46]),
  sh(tPeanut - 0.1, T("s3"), [8.6, 1.5, 2.0, 8.6, 1.15, -0.5, 50], [8.0, 1.6, 4.3, 8.0, 1.25, -0.5, 52]),
  sh(T("s3"), tLiverW - 0.15, [16.0, 1.4, 5.2, 16.0, 1.15, -0.2, 50], [16.0, 1.35, 4.8, 16.0, 1.15, -0.2, 50]),
  sh(tLiverW - 0.15, T("s4"), [16.6, 1.1, 2.6, 16.0, 0.6, 0, 48], [16.5, 1.05, 2.3, 16.0, 0.6, 0, 46]),
  { at: T("s4"), K: [[0, [23.1, 1.8, 3.9, 23.1, 1.7, 0, 50]], [tBirch - 0.5 - T("s4"), [23.15, 1.8, 3.8, 23.15, 1.7, 0, 50]], [tBirch - 0.05 - T("s4"), [24.9, 1.8, 3.8, 24.9, 1.7, 0, 50]], [T("s5") - T("s4"), [24.95, 1.8, 3.7, 24.95, 1.7, 0, 50]]] },
  sh(T("s5"), tPlain - 0.1, [32.6, 1.0, 2.6, 32.0, 0.7, 0, 48], [32.5, 0.95, 2.3, 32.0, 0.7, 0, 48]),
  sh(tPlain - 0.1, T("s6"), [32.2, 1.25, 3.2, 32.3, 0.85, 0, 48], [32.2, 1.2, 2.9, 32.3, 0.85, 0, 48]),
  sh(T("s6"), tCall - 0.1, [40.9, 1.3, 2.2, 40.1, 0.4, -0.2, 48], [40.8, 1.2, 2.0, 40.1, 0.4, -0.2, 48]),
  sh(tCall - 0.1, T("s7"), [40.3, 1.3, 3.9, 40.3, 0.95, 0, 50], [40.3, 1.25, 3.6, 40.3, 0.95, 0, 50]),
  sh(T("s7"), END("s8"), [24.0, 1.2, 6.8, 24.0, 1.0, 0, 50], [24.0, 1.2, 6.4, 24.0, 1.0, 0, 50]),
];

run("w", (t) => {
  // s1: begging dog, gum in hand; at NEVER the gum gets a red cross and the hand pulls back
  const away = sm(tShare, tShare + 0.5, t);
  pose(owner, { x: 0, z: 1.05, h: 0, armR: 1.05 - 0.9 * away, armL: 0.1 });
  gum.material.color.set(t > tNever - 0.1 ? RED : 0xffc6dc).multiplyScalar(t > tNever - 0.1 ? 2.2 : 1.1);
  dog1.set({ x: 0, z: -0.35, h: Math.PI, sit: 1, look: 0.55 + 0.08 * Math.sin(t * 7), wag: t * 14, jaw: 0.4 + 0.3 * Math.sin(t * 9) ** 2, bob: 0.03 * Math.abs(Math.sin(t * 5)), vis: t < T("s2") });
  owner.g.visible = t < T("s2");
  { const a = sm(tNever - 0.1, tNever + 0.15, t) * (t < T("s2") ? 1 : 0); const hp = new THREE.Vector3(); gum.getWorldPosition(hp); no1.position.copy(hp).add(V3(0, 0.05, 0.12)); no1.quaternion.copy(owner.g.quaternion); no1.lookAt(3, 1.2, 1.4); no1.scale.setScalar(Math.max(0.001, a)); no1.visible = a > 0.01; }

  // s2: tags and beams on gum pack then jar
  const a1 = sm(tHide - 0.1, tHide + 0.2, t) * (t < T("s3") ? 1 : 0), a2 = sm(tXyl2 - 0.3, tXyl2, t) * (t < T("s3") ? 1 : 0);
  pack2.rotation.y = 0.15 + 0.25 * sm(tSugar, tSugar + 1.0, t); jar2.rotation.y = -0.4 + 0.4 * sm(tPeanut, tPeanut + 0.8, t);
  label(tX1, 7.3, 1.85 + 0.03 * Math.sin(t * 8), -0.4, 0.5, a1);
  label(tX2, 8.7, 1.85 + 0.03 * Math.sin(t * 8 + 1), -0.4, 0.5, a2);
  [[7.3, 1.35, a1], [8.7, 1.45, a2]].forEach(([x, y, a], i) => { const A = V3(x, y, -0.4), B = V3(x, 1.72, -0.4), m = beams2[i]; m.visible = a > 0.01; m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.set(0.03, B.y - A.y, 0.03); m.material.opacity = a; });

  // s3: dog weakens, graph crashes, liver glows through the fur
  const weak = sm(tCrash, tCrash + 1.2, t), see = sm(tLiverW - 0.15, tLiverW + 0.2, t);
  dog3.set({ x: 16, z: 0.15, h: -Math.PI / 2, walk: t < tCrash ? t * 6 : null, look: -0.45 * weak, bob: -0.12 * weak, wag: 0, vis: t >= T("s3") && t < T("s4") });
  dog3.tint(weak > 0 ? RED : null, (0.15 + 0.35 * weak) * (1 - 0.7 * see));
  dog3.g.position.x = 16 - 0.6 + 0.6 * sm(tIn3 - 0.2, tCrash, t);
  dog3.fur.opacity = 1 - 0.85 * see; dog3.fur.depthWrite = see < 0.5;
  liver.visible = see > 0.01; liver.scale.setScalar(0.8 + 0.25 * see + 0.08 * Math.sin(t * 12) * see);
  { const lp = new THREE.Vector3(); liver.getWorldPosition(lp); label(tLiver, lp.x, lp.y + 0.38, lp.z + 0.3, 0.32, see * (t < T("s4") ? 1 : 0)); }
  const fr = sm(tIn3 + 0.1, tCrash + 1.1, t), on3 = t >= T("s3") && t < T("s4");
  segs.forEach((m, k) => (m.visible = on3 && k / segs.length < fr));
  { const k = Math.max(0, Math.min(NP - 1, Math.floor(fr * (NP - 1)))), [x, y] = curve(k); arrow.position.set(x + 0.05, y - 0.08, GZ + 0.05); arrow.visible = on3 && fr > 0.55; }
  label(tBS, GX + GW / 2, GY + GH + 0.12, GZ + 0.03, 0.55, on3 ? sm(tIn3, tIn3 + 0.3, t) * (1 - see) : 0);
  panel.visible = on3 && see < 0.5; axes.forEach((m) => (m.visible = panel.visible)); segs.forEach((m) => (m.visible = m.visible && see < 0.5)); arrow.visible = arrow.visible && see < 0.5;

  // s4: magnifier sweeps label 1 to XYLITOL, then label 2 to BIRCH SUGAR
  const hY = hi1.position.y;
  const mx = 23.1 + 1.8 * sm(tBirch - 0.45, tBirch - 0.05, t) + 0.25 * Math.sin(t * 3) * (1 - sm(tX4 - 0.3, tX4, t)) * (1 - sm(tBirch - 0.45, tBirch, t)), my = hY + 0.5 * (1 - sm(tLabel4, tX4, t)) + 0.5 * (sm(tBirch - 0.45, tBirch - 0.25, t) - sm(tBirch - 0.25, tBirch - 0.05, t));
  mag.position.set(mx, my, 0.25); mag.visible = t >= T("s4") && t < T("s5");
  const h1 = sm(tX4 - 0.05, tX4 + 0.15, t), h2 = sm(tBirch, tBirch + 0.2, t);
  hi1.visible = h1 > 0.01; hi1.scale.setScalar(0.6 + 0.4 * h1); hi2.visible = h2 > 0.01; hi2.scale.setScalar(0.6 + 0.4 * h2);
  const on4 = t >= T("s4") && t < T("s5"), tk4 = sm(tBirch + 0.1, tBirch + 0.35, t);
  label(tBirchTag, 24.9, 0.5 + 0.03 * Math.sin(t * 6), 0.1, 0.55, on4 ? h2 : 0);
  tick4.position.set(25.45, 0.5, 0.15); tick4.scale.setScalar(Math.max(0.001, tk4)); tick4.visible = on4 && tk4 > 0.01;

  // s5: bone drops into the dog's mouth, jar slides in, tick pops
  const on5 = t >= T("s5") && t < T("s6") || t >= T("s7");
  const dropT = sm(tTreats - 0.2, tTreats + 0.4, t), bite = sm(tTreats + 0.3, tTreats + 0.5, t);
  dog5.set({ x: 31.6, z: 0, h: -Math.PI / 2 - 0.35, wag: t * 16, look: 0.15, jaw: (1 - bite) * sm(tTreats - 0.2, tTreats + 0.1, t) + 0.15, vis: on5 && t < T("s6") });
  { const mp = new THREE.Vector3(); dog5.jaw.getWorldPosition(mp); bone5.position.set(mp.x - 0.05, mp.y + 1.2 * (1 - dropT), mp.z); bone5.rotation.set(0, 1.2, 0.3 * (1 - dropT) + 6 * (1 - dropT)); bone5.visible = on5 && t < T("s6") && dropT > 0; }
  glow5.set(on5 && t < T("s6") ? 1 : 0);
  jar5.position.set(32.7 + 1.5 * (1 - sm(tPlain - 0.3, tPlain + 0.15, t)), 0, 0.1); jar5.visible = on5 && t < T("s6");
  const tk = sm(tNo5 - 0.1, tNo5 + 0.15, t); tick5.position.set(32.9, 0.95, 0.4); tick5.scale.setScalar(Math.max(0.001, tk)); tick5.visible = on5 && t < T("s6") && tk > 0.01;

  // s6: dog sniffs the chewed pack, then the phone rings in
  const on6 = t >= T("s6") && t < T("s7");
  dog6.set({ x: 39.6, z: -0.15, h: -Math.PI / 2 - 0.2, look: -0.5 + 0.15 * Math.sin(t * 10), jaw: 0.2 + 0.3 * Math.sin(t * 11) ** 2, wag: t * 6, vis: on6 });
  pack6.visible = on6; bits.forEach((b) => (b.visible = on6)); warn6.set(on6 ? sm(tAte - 0.1, tAte + 0.2, t) * (1 - sm(tCall, tCall + 0.3, t)) : 0);
  const pin = sm(tCall - 0.15, tCall + 0.25, t);
  phone.position.set(40.6, 0.95 + 1.5 * (1 - pin), 0.6); phone.scale.setScalar(0.75); phone.rotation.set(0, -0.2, 0.08 * Math.sin(t * 30) * pin); phone.visible = on6 && pin > 0.01;
  scrA.visible = t < tPet; scrB.visible = t >= tPet;
  rings.forEach((r, i) => { const k = ((t - tCall) * 0.9 + i / 3) % 1; r.position.copy(phone.position).add(V3(0, 0, -0.05)); r.rotation.copy(phone.rotation); r.scale.setScalar(0.9 + 0.9 * k); r.material.opacity = (1 - k) * pin; r.visible = on6 && pin > 0.01; });

  // s7: back on the two labels, both highlights, a green tick between them
  if (t >= T("s7")) { hi1.visible = hi2.visible = true; hi1.scale.setScalar(1); hi2.scale.setScalar(1); mag.visible = false; const k = sm(g("s7", "no") - 0.1, g("s7", "no") + 0.15, t); tick5.visible = k > 0.01; tick5.position.set(24, 0.25, 0.3); tick5.scale.setScalar(Math.max(0.001, 1.1 * k)); }

  const shot = shoot(SH, t);
  bloom.strength = 0.8 + 1.0 * shot.punch * shot.punch + overlays(t);
});
