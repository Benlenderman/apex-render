/* abs.js - the subject: the front end of a generic motorcycle with ABS, built so the brake and the valve can be cut open.
   Units are centimetres. The bike faces +x, the front axle is at the origin, the camera side (the bike's right) is +z,
   the road is at y = ROAD_Y. The cutaway removes everything of the caliper and valve housings at z > 6.3; the parts inside
   (pads, pistons, plunger, fluid) are never clipped. No brand, no logo: a plain sport-bike shape.
   Parts: tyre, rim, disc and tone ring (spin with the wheel) · wheel-speed sensor · ABS computer (a small screen) ·
   valve block (plunger + fluid) · caliper (pads, pistons) · brake lines · fork · chassis (pitches for the nose dive) ·
   rider, hand and lever. */
import * as THREE from "three";
import { box, matte, gloss, canvasTexture, noise } from "./stage.js";

export const ABS = { tyreR: 26, tube: 4.5, R: 30.5, teeth: 40, ringR: 10.8, caliperA: (150 * Math.PI) / 180, caliperR: 13.6 };
export const ROAD_Y = -ABS.R;
export const CAL = { x: ABS.caliperR * Math.cos(ABS.caliperA), y: ABS.caliperR * Math.sin(ABS.caliperA), z: 6 };
export const VALVE = { x: -12, y: 38, z: 6 };
export const ECU = { x: 0, y: 22.5, z: 8 };
export const PIVOT = { x: -15, y: 96, z: 22 };
const REAR_X = -140;

const cyl = (r0, r1, len, mat, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, seg), mat);
/* a capsule between two points */
function limb(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len), 6, 16), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  m.castShadow = true; return m;
}
const tube = (pts, r, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 64, r, 10), mat);

export function buildAbs(scene, LOOK) {
  const R = {};
  const add = (m, parent = scene) => { parent.add(m); m.castShadow = m.receiveShadow = true; return m; };
  R.cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 6.3);         // keeps z < 6.3; R.cutOn(false) closes the housings
  const clipped = [];
  const shell = (c, extra = {}) => { const m = matte(c, 0.45, { metalness: 0.6, side: THREE.DoubleSide, clippingPlanes: [R.cutPlane], ...extra }); clipped.push(m); return m; };
  R.cutOn = (on) => { for (const m of clipped) m.clippingPlanes = on ? [R.cutPlane] : []; };

  const rubber = matte(0x18181a, 0.88), alloy = matte(0x9ea3ad, 0.32, { metalness: 0.85 }), dark = matte(0x22252c, 0.6, { metalness: 0.3 });
  const steel = matte(0xc4c8d0, 0.22, { metalness: 0.95 }), body = gloss(0x2c313c, 0.35), black = matte(0x101114, 0.7);
  const signal = (k = 0.1) => matte(LOOK.signal, 0.35, { metalness: 0.5, emissive: LOOK.signal, emissiveIntensity: k });

  /* the front wheel: everything in it turns with rotation.z = -angle */
  R.wheel = new THREE.Group(); scene.add(R.wheel);
  add(new THREE.Mesh(new THREE.TorusGeometry(ABS.tyreR, ABS.tube, 28, 120), rubber), R.wheel);
  const tread = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.7, 6.2), rubber, 72);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; Q.setFromAxisAngle(Z, a - Math.PI / 2); M.compose(new THREE.Vector3(Math.cos(a) * 30.2, Math.sin(a) * 30.2, 0), Q, S); tread.setMatrixAt(i, M); }
  tread.castShadow = true; R.wheel.add(tread);
  add(new THREE.Mesh(new THREE.TorusGeometry(22, 1.3, 16, 96), alloy), R.wheel);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, s = add(new THREE.Mesh(box(18, 2.2, 1.6, 0.5), alloy), R.wheel);
    s.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 0); s.rotation.z = a;
  }
  const hub = add(cyl(4, 4, 9, alloy), R.wheel); hub.rotation.x = Math.PI / 2;
  /* the disc: an annulus with drilled holes */
  const ds = new THREE.Shape(); ds.absarc(0, 0, 16, 0, Math.PI * 2);
  const hole = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); ds.holes.push(h); };
  hole(0, 0, 6); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; hole(Math.cos(a) * (i % 2 ? 12.4 : 13.8), Math.sin(a) * (i % 2 ? 12.4 : 13.8), 0.45); }
  const disc = add(new THREE.Mesh(new THREE.ExtrudeGeometry(ds, { depth: 0.5, bevelEnabled: false, curveSegments: 48 }), steel), R.wheel); disc.position.z = 5.75;
  /* the tone ring: a toothed ring in the signal colour, so the eye follows it */
  const rs = new THREE.Shape(); rs.absarc(0, 0, 10.2, 0, Math.PI * 2); const rh = new THREE.Path(); rh.absarc(0, 0, 8.6, 0, Math.PI * 2, true); rs.holes.push(rh);
  const ringMat = signal(0.12);
  const ring = add(new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 0.5, bevelEnabled: false, curveSegments: 64 }), ringMat), R.wheel); ring.position.z = 6.7;
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 1.1, 0.5), ringMat, ABS.teeth);
  for (let i = 0; i < ABS.teeth; i++) { const a = (i / ABS.teeth) * Math.PI * 2; Q.setFromAxisAngle(Z, a - Math.PI / 2); M.compose(new THREE.Vector3(Math.cos(a) * 10.7, Math.sin(a) * 10.7, 6.95), Q, S); teeth.setMatrixAt(i, M); }
  teeth.castShadow = true; R.wheel.add(teeth);

  /* fixed to the fork: axle, sensor, computer, valve, caliper */
  const axle = add(cyl(1.2, 1.2, 26, steel), scene); axle.rotation.x = Math.PI / 2;
  R.sensorTip = matte(0x30333a, 0.4, { emissive: LOOK.glow, emissiveIntensity: 0 });
  const sensor = new THREE.Group(); sensor.position.set(0, 12.15, 7.0); scene.add(sensor);
  add(cyl(0.7, 0.7, 0.5, R.sensorTip), sensor).position.y = 0.25;
  add(cyl(0.9, 0.9, 3.2, dark), sensor).position.y = 2.1;
  add(new THREE.Mesh(box(2.6, 0.8, 2.2, 0.2), dark), sensor).position.y = 3.6;
  R.sensorTop = new THREE.Vector3(0, 16.2, 7.0);
  /* the computer: a small box with a screen that draws the wheel speed */
  R.screen = canvasTexture(256, 160, (g, w, h) => { g.fillStyle = "#06080c"; g.fillRect(0, 0, w, h); });
  const ecu = new THREE.Group(); ecu.position.set(ECU.x, ECU.y, ECU.z); scene.add(ecu);
  add(new THREE.Mesh(box(6.4, 4.0, 1.8, 0.35), dark), ecu);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.1), new THREE.MeshBasicMaterial({ map: R.screen, toneMapped: false }));
  scr.position.z = 0.92; ecu.add(scr);
  /* the valve block: housing clipped, the plunger and the fluid inside are not */
  const valve = new THREE.Group(); valve.position.set(VALVE.x, VALVE.y, VALVE.z); scene.add(valve);
  add(new THREE.Mesh(box(7, 8, 5, 0.6), shell(0x5b616d)), valve);
  R.plunger = add(cyl(1.15, 1.15, 3.6, steel), valve);
  R.fluid = matte(LOOK.signal, 0.3, { emissive: LOOK.signal, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 });
  R.chamber = add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), R.fluid), valve); R.chamber.position.y = -1.9;
  add(cyl(0.45, 0.45, 8.4, R.fluid), valve).position.set(0, 0, -0.4);
  /* the caliper: a housing around the disc's edge, tangent to it; two pads and two pistons squeeze the disc */
  const cal = new THREE.Group(); cal.position.set(CAL.x, CAL.y, CAL.z); cal.rotation.z = ABS.caliperA - Math.PI / 2; scene.add(cal);
  add(new THREE.Mesh(box(8, 4.4, 5.6, 0.8), shell(0xb8402f, { metalness: 0.3, roughness: 0.5 })), cal);
  R.pads = [-1, 1].map((s) => {
    const p = new THREE.Group(); cal.add(p);
    add(new THREE.Mesh(box(6.2, 3.4, 0.7, 0.2), matte(0x3b3530, 0.9)), p).position.z = s * 0.35;
    add(new THREE.Mesh(box(6.4, 3.6, 0.25, 0.08), steel), p).position.z = s * 0.82;
    const pist = add(cyl(1.3, 1.3, 1.2, R.fluid), p); pist.rotation.x = Math.PI / 2; pist.position.z = s * 1.55;
    p.userData.s = s; return p;
  });

  /* brake lines: lever -> valve (the rider's squeeze) and valve -> caliper (what the brake gets) */
  R.lineUp = matte(0x2a2c31, 0.5, { emissive: LOOK.signal, emissiveIntensity: 0 });
  R.lineDown = matte(0x2a2c31, 0.5, { emissive: LOOK.signal, emissiveIntensity: 0 });
  add(tube([[VALVE.x, VALVE.y - 4, VALVE.z], [VALVE.x - 1, 26, 9.5], [-14.5, 12, 9.5], [CAL.x - 0.6, CAL.y + 1.6, CAL.z + 2.6]], 0.45, R.lineDown));
  /* signal wires: sensor -> computer -> valve, with dots that run as teeth pass */
  const wireMat = matte(0x1d1f24, 0.6);
  R.wireA = new THREE.CatmullRomCurve3([R.sensorTop, new THREE.Vector3(1.6, 18.5, 7.6), new THREE.Vector3(1.4, ECU.y - 2, 7.8)]);
  R.wireB = new THREE.CatmullRomCurve3([new THREE.Vector3(-3.2, ECU.y + 0.6, 8), new THREE.Vector3(-6.5, 30, 8.4), new THREE.Vector3(VALVE.x + 3.5, VALVE.y - 1, 7.4)]);
  for (const c of [R.wireA, R.wireB]) add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.28, 8), wireMat));
  const dotMat = new THREE.MeshBasicMaterial({ color: LOOK.glow, toneMapped: false });
  R.dots = Array.from({ length: 6 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), dotMat); scene.add(d); return d; });
  R.cmd = Array.from({ length: 3 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), dotMat); scene.add(d); return d; });

  /* fork lowers (fixed) */
  const fork = (z) => { const g = new THREE.Group(); scene.add(g); add(cyl(2.6, 2.6, 34, alloy), g).position.y = 17; g.position.set(0, 0, z); g.rotation.z = 0.22; return g; };
  fork(-11); R.forkNear = fork(11);
  const fender = add(new THREE.Mesh(new THREE.TorusGeometry(33, 1.2, 8, 60, Math.PI * 0.55), black)); fender.rotation.z = Math.PI * 0.18; fender.scale.z = 9;

  /* the chassis: pivots about the rear axle, so the front dips under braking */
  R.chassis = new THREE.Group(); R.chassis.position.x = REAR_X; scene.add(R.chassis);
  const C = new THREE.Group(); C.position.x = -REAR_X; R.chassis.add(C);
  for (const z of [-11, 11]) { const s = add(cyl(2.1, 2.1, 52, steel), C); s.position.set(-11.5, 52, z); s.rotation.z = 0.22; if (z > 0) R.forkNearUp = s; }
  add(new THREE.Mesh(box(10, 4, 30, 1), alloy), C).position.set(-19, 82, 0);
  add(new THREE.Mesh(box(10, 4, 30, 1), alloy), C).position.set(-21.5, 92, 0);
  const bar = add(cyl(1.1, 1.1, 70, steel), C); bar.rotation.x = Math.PI / 2; bar.position.set(-18, 95, 0);
  for (const z of [-30, 30]) { const g = add(cyl(1.7, 1.7, 11, black), C); g.rotation.x = Math.PI / 2; g.position.set(-18, 95, z); }
  add(new THREE.Mesh(box(4, 3, 4, 0.6), dark), C).position.set(-16, 96, 20.5);
  add(tube([[-15, 95, 20], [-8, 88, 18], [-6, 70, 14], [-10, 50, 9], [VALVE.x, VALVE.y + 4, VALVE.z]], 0.45, R.lineUp), C);
  const lamp = add(new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16), body), C); lamp.position.set(-6, 76, 0); lamp.scale.set(1, 0.8, 1.2);
  const tank = add(new THREE.Mesh(box(50, 20, 34, 8), body), C); tank.position.set(-58, 68, 0); tank.rotation.z = -0.12;
  add(new THREE.Mesh(box(44, 7, 26, 3), black), C).position.set(-104, 64, 0);
  add(new THREE.Mesh(box(46, 36, 28, 5), dark), C).position.set(-72, 28, 0);
  add(new THREE.Mesh(box(80, 8, 8, 2), alloy), C).position.set(-50, 50, 0);
  const swing = add(new THREE.Mesh(box(62, 6, 4, 1.5), alloy), C); swing.position.set(-112, 9, 12); swing.rotation.z = 0.2;
  add(new THREE.Mesh(box(26, 7, 14, 3), black), C).position.set(-128, 52, 0);
  R.rear = new THREE.Group(); R.chassis.add(R.rear);
  add(new THREE.Mesh(new THREE.TorusGeometry(ABS.tyreR, 5.5, 24, 96), rubber), R.rear);
  add(new THREE.Mesh(new THREE.TorusGeometry(22, 1.3, 12, 80), alloy), R.rear);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, s = add(new THREE.Mesh(box(18, 2.2, 1.6, 0.5), alloy), R.rear); s.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 0); s.rotation.z = a; }

  /* the rider: simplified, leaning on the bar; the torso pitches forward a little more under braking */
  const suit = matte(0x1e2230, 0.75), skin = matte(0x2a2e3a, 0.6);
  R.rider = new THREE.Group(); R.rider.position.set(-100, 70, 0); C.add(R.rider);
  R.rider.add(limb([0, 0, 0], [40, 42, 0], 13, suit));
  const helmet = add(new THREE.Mesh(new THREE.SphereGeometry(13, 32, 20), gloss(0x262a33, 0.2)), R.rider); helmet.position.set(52, 58, 0);
  for (const z of [-17, 17]) { R.rider.add(limb([36, 38, z], [62, 18, z * 1.35], 4.6, suit)); R.rider.add(limb([62, 18, z * 1.35], [82, 26, z * 1.65], 4.0, suit)); R.rider.add(limb([10, -6, z * 0.8], [52, -36, z * 1.1], 7, suit)); }
  /* the right hand on the grip, its fingers on the lever (they move with it) */
  const glove = matte(0x2b2f3b, 0.7);
  add(new THREE.Mesh(new THREE.SphereGeometry(3.3, 20, 14), glove), C).position.set(-20.5, 97, 31);
  R.lever = new THREE.Group(); R.lever.position.set(PIVOT.x, PIVOT.y, PIVOT.z); C.add(R.lever);
  add(new THREE.Mesh(box(1.2, 1.6, 15, 0.5), alloy), R.lever).position.set(0.6, 0, 7.5);
  for (let i = 0; i < 4; i++) { const z = 3.5 + i * 2.6; R.lever.add(limb([-3.5, 1.6, z], [1.8, 0.8, z], 1.05, glove)); }
  R.leverTip = new THREE.Vector3(0.6, 0, 14);
  R.screenPx = { w: 256, h: 160 };
  return R;
}

/* the road: asphalt grain and a lane line, or (park) the bay lines of an empty car park; the texture offset is the distance travelled */
function asphalt(park) {
  return canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = "#3a3b3f"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const x = noise(i) * w, y = noise(i + 0.5) * h, v = 40 + noise(i + 0.25) * 60; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(x, y, 1 + noise(i + 0.75) * 3, 1 + noise(i + 0.35) * 3); }
    g.fillStyle = "#cfcfc6";
    if (park) { g.fillRect(w * 0.02, h * 0.12, w * 0.025, h * 0.76); g.fillRect(w * 0.02, h * 0.12, w * 0.96, h * 0.02); }
    else g.fillRect(0, h * 0.06, w * 0.55, h * 0.018);
  });
}
export function buildRoad(scene) {
  const tile = 240;
  const [tex, park] = [false, true].map((k) => { const t = asphalt(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4000 / tile, 1200 / tile); return t; });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(4000, 1200), matte(0xffffff, 0.92, { map: tex }));
  road.rotation.x = -Math.PI / 2; road.position.y = ROAD_Y; road.receiveShadow = true; scene.add(road);
  const skid = new THREE.Mesh(new THREE.PlaneGeometry(1, 5.5), new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true, opacity: 0.8, depthWrite: false }));
  skid.rotation.x = -Math.PI / 2; skid.position.y = ROAD_Y + 0.05; skid.visible = false; scene.add(skid);
  return { road, tex, park, tile, skid };
}
