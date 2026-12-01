/* pen.js - the template's subject: a click pen, built so it can be cut open. Units are centimetres; the pen lies along +x
   with its tip at +x and its button at -x, on a bench at y = -0.5 (the barrel's radius). The cutaway removes the half of the
   shell nearer the camera (z > 0) with a clipping plane; the mechanism inside is never clipped.
   Parts, in the order a real one has them: button (plunger) · cam with six slanted teeth · barrel teeth ring · spring · refill · tip.
   Every part is a plain known kind of thing. No brand, no logo. */
import * as THREE from "three";
import { box, matte, gloss, canvasTexture, shadowMap, softShadow, helixSpring } from "./stage.js";

export const PEN = { r: 0.5, len: 12.0, x0: -6.0, x1: 6.0, cone: 1.3, tipLen: 0.55, plungerR: 0.3, plungerOut: 1.1, camR: 0.36, camLen: 1.0, springLen: 2.6, refillR: 0.14, travel: 0.8 };
export const BENCH_Y = -PEN.r;

export function buildPen(scene, LOOK) {
  const R = {};
  const add = (m) => { scene.add(m); return m; };
  R.cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);          // keeps z < 0; set R.cutOn(false) for the whole pen
  const shellMat = (c, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide, clippingPlanes: [R.cutPlane], ...extra });
  const shellClipped = [];

  /* the shell: barrel, grip ring, cone, tip collar - all clipped by the cut plane */
  const barrel = add(new THREE.Mesh(new THREE.CylinderGeometry(PEN.r, PEN.r, PEN.len, 64, 1, true), shellMat(0x1b1c22)));
  barrel.rotation.z = Math.PI / 2; barrel.castShadow = barrel.receiveShadow = true; shellClipped.push(barrel.material);
  const backCap = add(new THREE.Mesh(new THREE.RingGeometry(PEN.plungerR + 0.04, PEN.r, 48), shellMat(0x1b1c22)));
  backCap.rotation.y = -Math.PI / 2; backCap.position.x = PEN.x0; shellClipped.push(backCap.material);
  const grip = add(new THREE.Mesh(new THREE.CylinderGeometry(PEN.r + 0.04, PEN.r + 0.04, 2.6, 64, 1, true), shellMat(0x26272e, { roughness: 0.7, clearcoat: 0 })));
  grip.rotation.z = Math.PI / 2; grip.position.x = PEN.x1 - 1.6; shellClipped.push(grip.material);
  const cone = add(new THREE.Mesh(new THREE.CylinderGeometry(PEN.refillR + 0.1, PEN.r, PEN.cone, 64, 1, true), shellMat(0x9a9aa4, { metalness: 0.85, roughness: 0.3, clearcoat: 0 })));
  cone.rotation.z = -Math.PI / 2; cone.position.x = PEN.x1 + PEN.cone / 2; shellClipped.push(cone.material);
  const clip = add(new THREE.Mesh(box(3.2, 0.12, 0.34, 0.05), matte(0x9a9aa4, 0.3, { metalness: 0.85 })));
  clip.position.set(PEN.x0 + 1.9, PEN.r + 0.1, 0); clip.castShadow = true; clip.userData.whole = true;   // the pocket clip, only in the whole view

  /* the mechanism: never clipped */
  const metal = matte(0xc9c9d2, 0.28, { metalness: 0.9 }), brass = matte(LOOK.signal, 0.35, { metalness: 0.7, emissive: LOOK.signal, emissiveIntensity: 0.08 });
  R.plunger = new THREE.Group(); add(R.plunger);
  const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(PEN.plungerR, PEN.plungerR, PEN.plungerOut + 1.0, 40), matte(0x2b2c33, 0.5));
  plungerRod.rotation.z = Math.PI / 2; plungerRod.position.x = PEN.x0 - PEN.plungerOut / 2 + 0.5; plungerRod.castShadow = true; R.plunger.add(plungerRod);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(PEN.plungerR + 0.02, PEN.plungerR, 0.5, 40), gloss(0x33343c, 0.3));
  button.rotation.z = Math.PI / 2; button.position.x = PEN.x0 - PEN.plungerOut - 0.25; button.castShadow = true; R.plunger.add(button);
  /* the plunger's own teeth: a ring of six wedges on its inner end, pushing the cam */
  const wedge = (r0, r1, len, ang, mat) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, 0.22); s.lineTo(0, 0.42); s.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }), mat); return m; };
  R.plungerTeeth = new THREE.Group(); R.plungerTeeth.position.x = PEN.x0 + 0.5; R.plunger.add(R.plungerTeeth);
  for (let i = 0; i < 6; i++) { const w = wedge(0, 0, 0.5, 0, metal); const a = i * Math.PI / 3; w.position.set(0, Math.cos(a) * PEN.camR * 0.72, Math.sin(a) * PEN.camR * 0.72); w.rotation.x = a + Math.PI / 2; w.rotation.y = 0; R.plungerTeeth.add(w); }

  R.cam = new THREE.Group(); R.cam.position.x = PEN.x0 + 1.0; add(R.cam);             // the cam sits right behind the plunger
  const camBody = new THREE.Mesh(new THREE.CylinderGeometry(PEN.camR, PEN.camR, PEN.camLen, 48), brass);
  camBody.rotation.z = Math.PI / 2; camBody.castShadow = true; R.cam.add(camBody);
  R.camTeeth = new THREE.Group(); R.camTeeth.position.x = -PEN.camLen / 2; R.cam.add(R.camTeeth);
  for (let i = 0; i < 6; i++) { const w = wedge(0, 0, 0.5, 0, brass); const a = i * Math.PI / 3 + Math.PI / 6; w.position.set(-0.5, Math.cos(a) * PEN.camR * 0.72, Math.sin(a) * PEN.camR * 0.72); w.rotation.x = a - Math.PI / 2; R.camTeeth.add(w); }
  /* the barrel's fixed teeth: a ring with six notches, part of the shell but not clipped (the cutaway must show it) */
  R.ring = new THREE.Group(); R.ring.position.x = PEN.x0 + 1.75; add(R.ring);
  const ringBody = new THREE.Mesh(new THREE.CylinderGeometry(PEN.r - 0.02, PEN.r - 0.02, 0.5, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x2d2e36, roughness: 0.6, side: THREE.DoubleSide, clippingPlanes: [R.cutPlane] }));
  ringBody.rotation.z = Math.PI / 2; R.ring.add(ringBody); shellClipped.push(ringBody.material);
  for (let i = 0; i < 6; i++) { const n = new THREE.Mesh(box(0.5, 0.14, 0.12, 0.02), metal); const a = i * Math.PI / 3; n.position.set(0, Math.cos(a) * (PEN.r - 0.12), Math.sin(a) * (PEN.r - 0.12)); n.rotation.x = a; R.ring.add(n); }

  R.spring = helixSpring(PEN.r - 0.17, PEN.springLen, 9, 0.045, metal); R.spring.position.x = PEN.x0 + 2.1; add(R.spring);
  R.springX0 = PEN.x0 + 2.1;

  R.refill = new THREE.Group(); add(R.refill);
  /* the tube runs from just behind the cam to inside the cone - it must never reach past the cone's mouth, or it pokes out of the tip */
  const tubeStart = PEN.x0 + 1.2, tubeEnd = PEN.x1 + 0.6, tubeLen = tubeEnd - tubeStart;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(PEN.refillR, PEN.refillR, tubeLen, 32), new THREE.MeshPhysicalMaterial({ color: 0xd7cfa8, roughness: 0.3, transmission: 0.25, thickness: 0.2 }));
  tube.rotation.z = Math.PI / 2; tube.position.x = (tubeStart + tubeEnd) / 2; tube.castShadow = true; R.refill.add(tube);
  const tipBase = PEN.x1 + PEN.cone - 0.25;                                     /* where the brass writing cone starts */
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, tipBase - tubeEnd, 16), matte(0xb9b9c2, 0.3, { metalness: 0.8 }));
  neck.rotation.z = Math.PI / 2; neck.position.x = (tubeEnd + tipBase) / 2; R.refill.add(neck);
  const ink = new THREE.Mesh(new THREE.CylinderGeometry(PEN.refillR * 0.6, PEN.refillR * 0.6, PEN.len * 0.55, 20), matte(0x16213a, 0.4));
  ink.rotation.z = Math.PI / 2; ink.position.x = tubeStart + PEN.len * 0.3 + 0.2; R.refill.add(ink);
  const tipCone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, PEN.refillR, PEN.tipLen, 32), matte(0xd2b36a, 0.25, { metalness: 0.9 }));
  tipCone.rotation.z = -Math.PI / 2; tipCone.position.x = PEN.x1 + PEN.cone + PEN.tipLen / 2 - 0.25; tipCone.castShadow = true; R.refill.add(tipCone);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), metal); ball.position.x = PEN.x1 + PEN.cone + PEN.tipLen - 0.25; R.refill.add(ball);
  R.tipX = () => PEN.x1 + PEN.cone + PEN.tipLen - 0.25 + R.refill.position.x;

  /* the finger: two capsules and a nail; pressing from -x toward the button */
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xe2b193, roughness: 0.62, sheen: 0.6, sheenColor: 0xffd9c4, sheenRoughness: 0.6 });
  R.finger = new THREE.Group(); add(R.finger);
  const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 1.6, 8, 24), skin); tip.rotation.z = Math.PI / 2; tip.position.x = -1.2; tip.castShadow = true; R.finger.add(tip);
  const mid = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 2.0, 8, 24), skin); mid.rotation.z = Math.PI / 2 - 0.25; mid.position.set(-3.6, 0.5, 0); mid.castShadow = true; R.finger.add(mid);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xf2cbbf, roughness: 0.2, clearcoat: 1 }));
  nail.scale.set(1.1, 0.35, 0.8); nail.position.set(-0.95, 0.5, 0); nail.rotation.z = 0.15; R.finger.add(nail);
  R.fingerRest = new THREE.Vector3(PEN.x0 - PEN.plungerOut - 0.5 - 0.65, 0.08, 0);     // where the fingertip touches the button

  /* the bench, a soft shadow under the pen, and the dust in the beam */
  const benchShadow = softShadow(shadowMap(true), PEN.len + 3.5, 2.4, 0.6); benchShadow.position.set(0.4, BENCH_Y + 0.003, 0); add(benchShadow);
  R.dust = (() => {
    const n = 260, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.sin(i * 12.9) * 0.5 + 0.5) * 30 - 15; pos[i * 3 + 1] = (Math.sin(i * 7.1) * 0.5 + 0.5) * 10 - 1; pos[i * 3 + 2] = (Math.sin(i * 3.3) * 0.5 + 0.5) * 20 - 12; seed[i] = i; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color(LOOK.glow) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float seed; uniform float uT; varying float vA; void main(){ vec3 p = position; p.y += sin(uT * 0.3 + seed) * 0.4; p.x += cos(uT * 0.21 + seed * 1.7) * 0.5; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 90.0 / -mv.z; vA = 0.5 + 0.5 * sin(uT * 0.9 + seed * 2.3); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uCol, (1.0 - d * 2.0) * 0.22 * vA); }" });
    const pts = new THREE.Points(g, m); pts.userData.noBuild = true; add(pts); return pts;
  })();
  R.cutOn = (on) => { for (const m of shellClipped) m.clippingPlanes = on ? [R.cutPlane] : []; };
  R.shellClipped = shellClipped;
  R.clipMesh = clip;
  return R;
}
