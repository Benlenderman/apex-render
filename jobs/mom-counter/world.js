// Mom counter: POV at the kitchen table, five beats, whip pan between them. Pure function of t.
import { THREE, S, W, LEAD, IDS, g, sm, clamp, renderer, scene, camera, bloom, box, run } from "./kit.js";
for (const o of [...scene.children]) if (o !== camera) scene.remove(o);
scene.fog = null; scene.background = new THREE.Color(0xe9d8bd);
bloom.strength = 0.06;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
const bx = (w, h, d, x, y, z, mat, p = scene) => { const m = box(w, h, d, x, y, z, mat, false); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
const sph = (r) => new THREE.SphereGeometry(r, 40, 28), cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 40);
const canvasTex = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xfff4e2, 0x9a7a5c, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b8, 2.6); sun.position.set(1.6, 3.2, 3); sun.target.position.set(0, 1.1, 0); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2, bottom: -2, near: 0.5, far: 9 });
const rim = new THREE.PointLight(0xffffff, 3, 5); rim.position.set(0.9, 2.1, -0.8); scene.add(rim);

// ---------- kitchen ----------
const cab = M(0x7f9c8c, 0.6), top = M(0xf1e6d2, 0.4), wood = M(0xa8703f, 0.55), knob = M(0xd9b36a, 0.3, { metalness: 0.7 }), white = M(0xf6f2ea, 0.4);
const wallTex = canvasTex(512, 512, (x) => { x.fillStyle = "#f0dcb9"; x.fillRect(0, 0, 512, 512); x.fillStyle = "#e6cda2"; for (let i = 0; i < 8; i += 2) x.fillRect(i * 64, 0, 64, 512); });
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(3, 1);
const wall = M(0xffffff, 0.95, { map: wallTex });
bx(6, 3.4, 0.1, 0, 1.7, -1.55, wall); bx(0.1, 3.4, 6, -2.6, 1.7, 1, wall); bx(0.1, 3.4, 6, 2.6, 1.7, 1, wall);
bx(6, 0.1, 7, 0, -0.05, 1, M(0xb98a5d)); bx(6, 0.1, 7, 0, 3.2, 1, M(0xf7efe0));
bx(5.2, 0.9, 0.55, 0, 0.45, -1.25, cab); bx(5.2, 0.05, 0.6, 0, 0.93, -1.24, top);
for (let i = -3; i <= 3; i++) { bx(0.6, 0.7, 0.02, i * 0.68, 0.46, -0.965, M(0x8dab9a, 0.6)); add(scene, sph(0.02), knob, i * 0.68 + 0.22, 0.72, -0.94); }
for (const x of [-1.75, -1.05, 1.75]) { bx(0.66, 0.85, 0.35, x, 2.15, -1.33, cab); bx(0.56, 0.73, 0.02, x, 2.15, -1.145, M(0x8dab9a, 0.6)); add(scene, sph(0.02), knob, x + 0.2, 1.85, -1.12); }
// window behind her, right
const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.1), new THREE.MeshBasicMaterial({ toneMapped: false })); sky.position.set(0.62, 1.95, -1.49); scene.add(sky);
for (const [w, h, x, y] of [[1.27, 0.07, 0.62, 2.52], [1.27, 0.09, 0.62, 1.38], [0.07, 1.2, 0.02, 1.95], [0.07, 1.2, 1.22, 1.95], [0.035, 1.1, 0.62, 1.95], [1.15, 0.035, 0.62, 1.98]]) bx(w, h, 0.08, x, y, -1.46, white);
for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(scene, cyl(0.045, 0.055, 1.2), M(0xd9694f, 0.9), 0.62 + s * (0.63 - i * 0.065), 1.95, -1.39);
// counter things
add(scene, cyl(0.1, 0.085, 0.2), M(0xc9573f, 0.4), -0.75, 1.06, -1.2); for (let i = 0; i < 4; i++) { const u = add(scene, cyl(0.012, 0.012, 0.3), wood, -0.8 + i * 0.035, 1.24, -1.2); u.rotation.z = 0.25 - i * 0.16; }
add(scene, cyl(0.09, 0.07, 0.15), M(0xb5653a), 0.95, 1.04, -1.25); for (let i = 0; i < 7; i++) { const l = add(scene, sph(0.07), M(0x4f8a4a), 0.95 + Math.sin(i * 2.4) * 0.08, 1.2 + (i % 3) * 0.05, -1.25 + Math.cos(i * 2.4) * 0.06); l.scale.set(0.5, 1.2, 0.5); }
// side walls for the whip: fridge left, shelves right
bx(0.75, 1.95, 0.8, -2.1, 0.98, 0.5, M(0xdfe6e6, 0.35)); bx(0.02, 0.5, 0.04, -1.7, 1.35, 0.25, knob); bx(0.005, 0.2, 0.16, -1.72, 1.5, 0.6, M(0xf2c84b)); bx(0.005, 0.16, 0.2, -1.72, 1.25, 0.72, M(0xd9694f));
for (const y of [1.2, 1.6, 2]) { bx(0.3, 0.04, 1.6, 2.4, y, 0.8, wood); for (let i = 0; i < 6; i++) add(scene, cyl(0.06, 0.06, 0.18), M([0xd9694f, 0x7f9c8c, 0xf2c84b, 0xf6f2ea][(i + y * 5 | 0) % 4], 0.5), 2.38, y + 0.11, 0.2 + i * 0.24); }

// ---------- table ----------
const TY = 0.95;
const cloth = canvasTex(512, 512, (x) => { x.fillStyle = "#f7f1e6"; x.fillRect(0, 0, 512, 512); x.fillStyle = "rgba(93,134,160,.42)"; for (let i = 0; i < 8; i += 2) { x.fillRect(i * 64, 0, 64, 512); x.fillRect(0, i * 64, 512, 64); } });
cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(3, 2);
bx(2.6, 0.05, 1.5, 0, TY - 0.025, 1.02, M(0xffffff, 0.9, { map: cloth }));
const onTable = (f) => { const G = new THREE.Group(); G.position.y = TY; scene.add(G); f(G); return G; };
const plate = onTable((G) => { add(G, new THREE.LatheGeometry([[0, 0.006], [0.1, 0.006], [0.165, 0.026], [0.168, 0.02], [0.1, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 64), M(0xfdfbf6, 0.25, { side: THREE.DoubleSide })); const r = add(G, new THREE.TorusGeometry(0.15, 0.003, 8, 64), M(0x5d86a0, 0.4), 0, 0.022, 0); r.rotation.x = Math.PI / 2; });
const cake = (() => { // rounded pancake: golden top, pale side
  const prof = [[0, 0.024], [0.105, 0.024], [0.118, 0.019], [0.122, 0.012], [0.118, 0.004], [0.105, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b));
  return (p, y, i) => { const G = new THREE.Group(); G.position.set(Math.sin(i * 2.1) * 0.008, y, Math.cos(i * 1.7) * 0.008); p.add(G); add(G, new THREE.LatheGeometry(prof, 48), M(0xe9b868, 0.8)); add(G, cyl(0.102, 0.104, 0.004), M(0xb8702d, 0.7), 0, 0.0235, 0); return G; };
})();
const stack = new THREE.Group(); plate.add(stack); for (let i = 0; i < 6; i++) cake(stack, 0.016 + i * 0.025, i);
bx(0.045, 0.018, 0.045, 0.01, 0.181, 0.01, M(0xffe48a, 0.35), stack).rotation.y = 0.5;
for (let i = 0; i < 7; i++) { const a = i * 0.9 - 2.6, L = 0.035 + (i % 3) * 0.028, d = add(stack, new THREE.CapsuleGeometry(0.013, L, 6, 14), M(0x8a3d10, 0.15), Math.sin(a) * 0.119, 0.158 - L / 2, Math.cos(a) * 0.119); d.rotation.y = a; d.scale.z = 0.55; }
const syrup = add(stack, cyl(0.112, 0.12, 0.009), M(0x8a3d10, 0.12), 0, 0.1685, 0);
const single = new THREE.Group(); plate.add(single); cake(single, 0.016, 0);
const paper = canvasTex(512, 660, (x) => { x.fillStyle = "#fffdf8"; x.fillRect(0, 0, 512, 660); x.fillStyle = "#222"; x.font = "900 76px Inter, Arial"; x.textAlign = "center"; x.fillText("RESUME", 256, 100); x.fillStyle = "#333"; x.fillRect(50, 130, 412, 5); x.fillStyle = "#a9a9a9"; for (let i = 0; i < 13; i++) x.fillRect(50, 170 + i * 35, i % 4 === 3 ? 230 : 412, 12); });
const resumes = onTable((G) => { for (let i = 0; i < 40; i++) { const p = bx(0.25, 0.0038, 0.322, Math.sin(i * 5.1) * 0.005, 0.002 + i * 0.0041, Math.cos(i * 3.7) * 0.005, M(i % 2 ? 0xf7f3ea : 0xddd6c8, 0.95), G); p.rotation.y = Math.sin(i * 7.3) * 0.045; } const t = add(G, new THREE.PlaneGeometry(0.25, 0.322), M(0xffffff, 0.95, { map: paper }), 0, 0.1665, 0); t.rotation.x = -Math.PI / 2; });
const leds = [];
const router = onTable((G) => { bx(0.3, 0.045, 0.17, 0, 0.026, 0, M(0x24262b, 0.45), G); for (const s of [-1, 1]) { const a = add(G, cyl(0.008, 0.011, 0.24), M(0x24262b, 0.5), s * 0.12, 0.16, -0.07); a.rotation.z = -s * 0.14; } for (let i = 0; i < 5; i++) { const m = new THREE.MeshBasicMaterial({ color: 0x35f07a, toneMapped: false }); leds.push(m); const l = new THREE.Mesh(sph(0.0075), m); l.position.set(-0.08 + i * 0.04, 0.03, 0.087); G.add(l); } });
const plunger = onTable((G) => { add(G, new THREE.LatheGeometry(new THREE.SplineCurve([[0.1, 0], [0.098, 0.03], [0.075, 0.075], [0.03, 0.1], [0, 0.104]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(28), 64), M(0xc0392b, 0.45, { side: THREE.DoubleSide })); add(G, cyl(0.013, 0.013, 0.2), wood, 0, 0.19, 0); add(G, sph(0.018), wood, 0, 0.29, 0); });

// ---------- mom ----------
const skin = M(0xe8ab85, 0.65), skinD = M(0xd98f6b, 0.7), hairM = M(0x5b3825, 0.75), shirt = M(0xd9694f, 0.85), apronM = M(0xf4ead6, 0.9), dark = M(0x2b1a14, 0.6);
const mom = new THREE.Group(); scene.add(mom);
const body = new THREE.Group(); body.position.y = 0.85; mom.add(body);
const P = [[0, 0], [0.235, 0], [0.222, 0.15], [0.212, 0.3], [0.205, 0.42], [0.17, 0.5], [0.1, 0.555], [0.05, 0.575], [0, 0.58]];
const lathe = (k, a, b, ph, pl) => new THREE.LatheGeometry(P.filter(([, y]) => y >= a && y <= b).map(([x, y]) => new THREE.Vector2(x + k, y)), 48, ph, pl);
add(body, lathe(0, 0, 1, 0, Math.PI * 2), shirt).scale.z = 0.72;
const ap = add(body, lathe(0.009, 0.1, 0.42, -0.72, 1.44), apronM); ap.scale.z = 0.74; ap.material.side = THREE.DoubleSide;
for (const s of [-1, 1]) { const st = add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.135, 0.4, 0.125), V(s * 0.125, 0.49, 0.115), V(s * 0.09, 0.562, 0.04), V(s * 0.06, 0.585, -0.03)]), 20, 0.012, 8), apronM); }
bx(0.15, 0.1, 0.012, 0, 0.2, 0.172, M(0xe3d3b4, 0.9), body);
add(body, cyl(0.062, 0.075, 0.16), skin, 0, 0.6, 0);
const head = new THREE.Group(); mom.add(head);
const R = 0.185, RX = R * 0.94, RY = R * 1.1, RZ = R * 0.95;
const fz = (x, y) => RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2 - (y / RY) ** 2));
add(head, sph(1), skin).scale.set(RX, RY, RZ);
const hb = add(head, sph(1), hairM, 0, 0.045, -0.045); hb.scale.set(0.198, 0.2, 0.18);
for (const s of [-1, 1]) {
  const a = add(head, sph(1), hairM, s * 0.1, 0.14, 0.072); a.scale.set(0.115, 0.06, 0.085); a.rotation.z = -s * 0.5; // parted fringe
  const b = add(head, sph(1), hairM, s * 0.163, -0.01, -0.02); b.scale.set(0.05, 0.15, 0.09);
  add(head, sph(0.033), skin, s * 0.178, -0.025, 0.035).scale.x = 0.55; add(head, sph(0.012), knob, s * 0.185, -0.066, 0.045);
}
add(head, sph(0.085), hairM, 0, 0.24, -0.07); const tie = add(head, new THREE.TorusGeometry(0.052, 0.014, 10, 32), M(0xf2c84b), 0, 0.185, -0.06); tie.rotation.x = 1.3;
const eyes = [-1, 1].map((s) => {
  const E = new THREE.Group(); E.position.set(s * 0.066, 0.018, fz(0.066, 0.018) - 0.018); head.add(E);
  add(E, sph(0.036), M(0xffffff, 0.25)).castShadow = false;
  const I = new THREE.Group(); E.add(I); add(I, sph(0.0185), M(0x5a3a1e, 0.3), 0, 0, 0.0235).scale.z = 0.8; add(I, sph(0.0105), M(0x0c0806, 0.15), 0, 0, 0.0315).scale.z = 0.7;
  const c = new THREE.Mesh(sph(0.0042), new THREE.MeshBasicMaterial({ color: 0xffffff })); c.position.set(0.006, 0.007, 0.0362); I.add(c);
  const half = new THREE.SphereGeometry(0.0432, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const lid = add(E, half, skinD), low = add(E, half, skinD); lid.castShadow = low.castShadow = false; lid.material.side = THREE.DoubleSide;
  const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0432, 0.0028, 8, 40, Math.PI), dark); lash.rotation.x = Math.PI / 2; lid.add(lash);
  const brow = add(head, new THREE.CapsuleGeometry(0.0085, 0.05, 6, 14), hairM); brow.castShadow = false;
  const gl = add(head, new THREE.TorusGeometry(0.05, 0.0038, 10, 48), M(0x7a2f2a, 0.3), s * 0.066, 0.008, fz(0.066, 0.01) + 0.026); gl.rotation.y = s * 0.2;
  const arm = add(head, cyl(0.003, 0.003, 0.15), gl.material, s * 0.148, 0.012, 0.1); arm.rotation.set(Math.PI / 2, 0, s * 0.42);
  return { s, I, lid, low, brow };
});
const br = add(head, new THREE.TorusGeometry(0.018, 0.0036, 8, 20, Math.PI), M(0x7a2f2a, 0.3), 0, 0.006, RZ + 0.028);
add(head, sph(0.026), skinD, 0, -0.03, RZ + 0.004).scale.set(0.95, 0.85, 1);
for (const s of [-1, 1]) { const c = add(head, sph(0.034), M(0xe58f74, 0.8), s * 0.103, -0.052, fz(0.103, -0.052) - 0.029); c.castShadow = false; }
// mouth: strips on the face surface, rebuilt per frame
const N = 28;
const strip = (mat, off) => { const geo = new THREE.BufferGeometry(), p = new Float32Array((N + 1) * 6), n = new Float32Array((N + 1) * 6), ix = []; for (let i = 0; i <= N; i++) { n[i * 6 + 2] = n[i * 6 + 5] = 1; if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } geo.setAttribute("position", new THREE.BufferAttribute(p, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(n, 3)); geo.setIndex(ix); const m = new THREE.Mesh(geo, mat); m.material.side = THREE.DoubleSide; m.frustumCulled = false; head.add(m); return (w, up, lo) => { for (let i = 0; i <= N; i++) { const q = (i / N) * 2 - 1, x = q * w; [up(q), lo(q)].forEach((y, j) => { const yy = MY + y; p.set([x, yy, fz(x, yy) + off], (i * 2 + j) * 3); }); } geo.attributes.position.needsUpdate = true; }; };
const MY = -0.1;
const mIn = strip(new THREE.MeshBasicMaterial({ color: 0x4a1512 }), 0.004), mTeeth = strip(new THREE.MeshBasicMaterial({ color: 0xf5efe6 }), 0.0055), mUp = strip(M(0xc2544a, 0.5), 0.0075), mLo = strip(M(0xc2544a, 0.5), 0.0075);
function mouth(open, smile, w) {
  const arc = (q) => smile * 0.022 * (q * q - 0.4), b = (q) => Math.sqrt(Math.max(0, 1 - q * q)), o = open * 0.042;
  const U = (q) => arc(q) + o * 0.35 * b(q), L = (q) => arc(q) - o * 0.75 * b(q) - 0.001;
  mIn(w, U, L); mTeeth(w * 0.82, (q) => U(q * 0.82), (q) => Math.max(L(q * 0.82), U(q * 0.82) - Math.min(0.012, o * 0.5) * b(q)));
  mUp(w * 1.04, (q) => U(q) + 0.0085 * b(q) * (1 - 0.25 * Math.exp(-q * q * 30)), U); mLo(w * 1.04, L, (q) => L(q) - 0.0105 * b(q));
}
// arms: cylinder segments between joints
const seg = (r1, r2, mat) => { const m = add(mom, cyl(r2, r1, 1), mat); return (a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); }; };
const arms = [-1, 1].map((s) => {
  const H = new THREE.Group(); mom.add(H); // fingers +y, palm +z
  add(H, sph(0.036), skin, 0, 0.034, 0).scale.set(0.95, 1.1, 0.5);
  const fs = []; for (let i = 0; i < 4; i++) { const f = add(H, new THREE.CapsuleGeometry(0.0092, 0.042 - Math.abs(i - 1.4) * 0.006, 6, 12), skin, (i - 1.5) * 0.019, 0.093 - Math.abs(i - 1.4) * 0.005, 0.004); f.rotation.z = -(i - 1.5) * 0.08; f.rotation.x = 0.12; f.userData.y = f.position.y; fs.push(f); }
  const th = add(H, new THREE.CapsuleGeometry(0.0105, 0.032, 6, 12), skin, -s * 0.04, 0.045, 0.01); th.rotation.z = s * 0.65;
  return { s, H, fs, sh: add(mom, sph(0.068), shirt), el: add(mom, sph(0.05), shirt), up: seg(0.066, 0.05, shirt), fo: seg(0.05, 0.042, shirt), wr: seg(0.029, 0.026, skin), cuff: add(mom, sph(0.043), shirt), jt: add(mom, sph(0.03), skin), pl: seg(0.029, 0.03, skin) };
});
function arm(A, S0, hand, rot, pole) { // two-bone IK
  const L1 = 0.27, L2 = 0.27, d0 = hand.clone().sub(S0), d = Math.min(d0.length(), L1 + L2 - 0.002), dir = d0.normalize(), h = S0.clone().addScaledVector(dir, d);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), k = Math.sqrt(Math.max(0, L1 * L1 - a * a)), pv = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const E = S0.clone().addScaledVector(dir, a).addScaledVector(pv, k), c = E.clone().lerp(h, 0.72);
  A.sh.position.copy(S0); A.el.position.copy(E); A.cuff.position.copy(c); A.up(S0, E); A.fo(E, c); A.wr(c, h); A.H.position.copy(h); A.H.rotation.set(...rot); A.jt.position.copy(h); A.pl(h, V(0, 0.03, 0).applyEuler(A.H.rotation).add(h)); // rounded wrist that runs into the palm
}
const spatula = new THREE.Group(); arms[1].H.add(spatula);
{ const h = add(spatula, cyl(0.009, 0.009, 0.2), wood, 0, 0.05, 0.026); h.rotation.z = Math.PI / 2; bx(0.1, 0.075, 0.005, -0.15, 0.05, 0.026, M(0x3a3d42, 0.4), spatula); }

// ---------- beats ----------
head.traverse((o) => { o.castShadow = o.receiveShadow = false; });
const LOOK = { // shirt, sky, sun colour/power, hemi power
  s1: [0xd9694f, 0xbfe6ff, 0xffe2b8, 2.6, 1.6], s2: [0x4f7fa8, 0xcfe0e6, 0xfff0dc, 2.2, 1.5], s3: [0x8a5a94, 0xffc58a, 0xffc98f, 2.4, 1.35],
  s4: [0x4d7a5c, 0x16233f, 0xffd9a0, 1.7, 0.85], s5: [0xc99432, 0xe8eef2, 0xf2f2ff, 2.2, 1.45] };
const talk = (id, u) => { for (const w of W[id].words) if (u >= w.start && u <= w.end) { const q = (u - w.start) / Math.max(0.08, w.end - w.start), n = Math.max(1, Math.round((w.end - w.start) / 0.17)); return 0.25 + 0.75 * Math.abs(Math.sin(q * Math.PI * n)); } return 0; };
const flatHand = (s, y = 0) => [-Math.PI / 2 + 0.05, 0, s * y, "XYZ"];
function renderAt(t) {
  let id = IDS[0]; for (const k of IDS) if (t >= S[k][0]) id = k;
  const u = t - S[id][0] - LEAD, b = t - S[id][0], i = IDS.indexOf(id), end = S[id][1] - b, last = i === IDS.length - 1;
  const w = (word, n) => g(id, word, n) - S[id][0] - LEAD;
  const [sc, sk, lc, lp, hp] = LOOK[id];
  shirt.color.set(sc); sky.material.color.set(sk); sun.color.set(lc); sun.intensity = lp; hemi.intensity = hp; rim.intensity = id === "s4" ? 1 : 3;
  // defaults
  let lean = 0, nod = 0, turn = 0, tilt = 0, gx = 0, gy = 0, lidA = 0.42, brow = [0, 0], smile = 0.1, shrug = 0, w0 = 0.048;
  const breath = Math.sin(t * 2.1) * 0.004, hands = [];
  plate.visible = id !== "s4"; stack.visible = id === "s1"; single.visible = id === "s2"; resumes.visible = id === "s3"; router.visible = id === "s4"; plunger.visible = id === "s5"; spatula.visible = id === "s2";
  for (const f of arms[1].fs) { const c = id === "s2"; f.rotation.x = c ? 2 : 0.12; f.position.y = c ? 0.066 : f.userData.y; f.position.z = c ? 0.037 : 0.004; }
  plate.position.set(0, TY, 0.62);
  if (id === "s1") { // slides a full plate to you
    const k = sm(-0.3, 0.75, u); plate.position.z = 0.36 + 0.28 * k; lean = 0.2 * k; smile = 1; w0 = 0.056; tilt = 0.12 * sm(0.5, 0.95, u); lidA = 0.3; brow = [0.012, 0.16]; gy = -0.35 * (1 - sm(0.1, 0.4, u));
    for (const s of [-1, 1]) hands.push([V(s * 0.178, TY + 0.035, plate.position.z - 0.05), [-1.25, s * 0.5, s * 0.25]]);
  } else if (id === "s2") { // flips one lonely pancake on the plate, then looks away
    const k = sm(-0.35, 0.02, u), up = sm(0.1, 0.5, u), y = 0.16 * (1 - k * k); single.position.y = y; single.rotation.x = (1 - k) * 1.2; smile = 0.25; lidA = 0.5;
    const a = sm(w("just") - 0.12, w("just") + 0.12, u); turn = 0.38 * a; gx = 0.5 * a; gy = 0.25 * a; brow = [0.004 + 0.014 * a, 0.05]; nod = 0.05 * (1 - a); w0 = 0.044;
    hands.push([V(-0.3, TY + 0.02, 0.36), flatHand(-1, 0.2)], [V(0.3 + 0.04 * up, TY + 0.13 + 0.07 * up, 0.5 - 0.1 * up), [-0.5, 0.1, 0.5 - 0.3 * up]]);
  } else if (id === "s3") { // drops forty resumes next to the empty plate
    const T = w("printed") + 0.12, k = sm(-0.2, T, u), off = sm(T + 0.15, T + 0.55, u), z = 0.6, y = 0.24 * (1 - k * k), thud = Math.exp(-Math.max(0, u - T) * 16) * (u > T ? 1 : 0);
    plate.position.set(-0.23, TY + thud * 0.012, 0.68); resumes.position.set(0.15, TY + y, z); resumes.rotation.y = -0.12; lidA = 0.5; smile = -0.25; brow = [0.004, -0.05]; gy = -0.4 * (1 - sm(T, T + 0.3, u));
    const f = sm(w("forty") - 0.1, w("forty") + 0.08, u); nod = 0.07 * f * (1 - sm(w("times") + 0.2, w("times") + 0.5, u)); lean = 0.12; brow[0] += 0.016 * f; lidA -= 0.14 * f;
    for (const s of [-1, 1]) hands.push([V(0.15 + s * (0.15 + 0.06 * off), TY + y + 0.06 - 0.035 * off, z - 0.07 - 0.12 * off), off > 0.5 ? flatHand(s, 0.2) : [-1.3, s * 0.9, s * 0.2]]);
  } else if (id === "s4") { // leans in over the table
    const k = sm(-0.35, 0.35, u); lean = 0.1 + 0.3 * k; lidA = 0.52; smile = -0.7; brow = [-0.008, -0.3]; nod = 0.06; router.position.set(0, TY, 0.72); router.rotation.y = -0.1;
    const r = sm(w("this") - 0.08, w("this") + 0.1, u) * (1 - sm(w("wi") + 0.28, w("wi") + 0.5, u)); gy = -0.35 * r; nod += 0.1 * r; tilt = -0.05;
    leds.forEach((m, j) => m.color.setHex(Math.sin(t * (7 + j * 2.3) + j) > -0.2 ? 0x35f07a : 0x0c3a1e));
    for (const s of [-1, 1]) hands.push([V(s * 0.33, TY + 0.02, 0.42), flatHand(s, 0.25)]);
  } else { // shrug
    const T = w("plumber"), k = sm(T - 0.25, T + 0.08, u) * (1 - 0.25 * sm(T + 1.0, T + 1.5, u)); shrug = 0.045 * k; tilt = 0.14 * k; smile = -0.35; w0 = 0.05; lidA = 0.5 - 0.1 * k; brow = [0.004 + 0.02 * k, 0.1 * k]; turn = -0.12 * (1 - k);
    plate.position.set(0, TY, 0.64); plunger.position.set(0, TY + 0.01, 0.64); gx = -0.25 * (1 - k);
    for (const s of [-1, 1]) hands.push([V(s * (0.2 + 0.1 * k), 1.02 + 0.2 * k, 0.28 + 0.04 * k), [-1.0 + 0.1 * k, s * 0.3, -s * (0.3 + 0.75 * k)]]);
  }
  // mom
  const rot = new THREE.Matrix4().makeRotationX(lean), piv = V(0, 0.85, 0), J = (x, y, z) => V(x, y - 0.85, z).applyMatrix4(rot).add(piv);
  body.rotation.x = lean; body.scale.y = 1 + breath;
  head.position.copy(J(0, 1.625 + breath, 0.03)); const op = talk(id, u);
  head.rotation.set(-lean * 0.15 + nod + op * 0.025, turn + Math.sin(t * 1.3) * 0.02, tilt + Math.sin(t * 1.7) * 0.012);
  arms.forEach((A, j) => arm(A, J(A.s * 0.187, 1.29 + shrug, 0), hands[j][0], hands[j][1].slice(0, 3), V(A.s * 0.9, -0.5, -0.35)));
  const bp = (t + 0.9) % 1.9, blink = Math.max(0, 1 - Math.abs(bp - 0.1) / 0.08);
  for (const e of eyes) {
    e.I.rotation.set(-gy * 0.6, gx * 0.6, 0); e.I.visible = blink < 0.6; e.lid.rotation.x = clamp(lidA - 0.75 + (2.37 - lidA) * blink, -1, 1.62); e.low.rotation.x = Math.PI + 0.35 - (id === "s4" ? 0.25 : 0);
    const y = 0.083 + brow[0] + op * 0.003; e.brow.position.set(e.s * 0.066, y, fz(0.066, y) + 0.004); e.brow.rotation.set(0, 0, Math.PI / 2 - e.s * (brow[1] + 0.06));
  }
  mouth(op, smile, w0 * (1 - 0.16 * op));
  // camera: handheld POV, slow push, whip between beats
  const out = last ? 0 : 1 - sm(0, 0.17, end), inn = i ? 1 - sm(0, 0.19, b) : 0, yaw = -1.25 * out * out + 1.25 * inn * inn;
  const px = Math.sin(t * 1.1) * 0.012, py = Math.sin(t * 1.6 + 1) * 0.008, z = 2.02 - 0.12 * sm(0, S[id][1], b);
  camera.fov = 50; camera.position.set(px, 1.5 + py, z);
  camera.lookAt(px + Math.sin(yaw) * 2, 1.41 + py * 0.5, z - Math.cos(yaw) * 2); camera.rotateZ(Math.sin(t * 0.9) * 0.006);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const bl = 34 * Math.max(out * (1 - out) * 4 * (out < 0.5 ? 1 : 0) + (out >= 0.5 ? 1 : 0), inn >= 0.5 ? 1 : inn * 2);
  document.getElementById("whipB").setAttribute("stdDeviation", `${bl.toFixed(1)} 0`);
  renderer.domElement.style.filter = bl > 0.5 ? "url(#whip)" : "none";
}
run("world", renderAt);
