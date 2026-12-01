/* weight.js - what braking does to the two tyres, drawn over the bike from abs.js. Units are centimetres, the same frame.
   Parts: a glowing patch under each tyre and a down arrow pressing on it, both sized by that tyre's load (illustrative,
   no numbers) · the weight dot (bike and rider's mass) that slides forward under braking. All drawn on top (no depth test). */
import * as THREE from "three";
import { canvasTexture } from "./stage.js";
import { ROAD_Y } from "./abs.js";

export const REAR_X = -140;
const basic = (color, map = null, onTop = false) =>
  new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: 0, depthWrite: false, depthTest: !onTop, toneMapped: false });

/* a soft white ellipse, tinted by its material */
const patchTexture = () => canvasTexture(256, 256, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.72, "rgba(255,255,255,0.92)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}, false);

/* a down arrow in the camera's plane: tip at the group's origin, the shaft scales without stretching the head */
function downArrow(mat, w = 2.4) {
  const g = new THREE.Group(), head = w * 1.6;
  const hs = new THREE.Shape(); hs.moveTo(-w * 1.25, head); hs.lineTo(0, 0); hs.lineTo(w * 1.25, head); hs.closePath();
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(hs), mat));
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(w, 1).translate(0, 0.5, 0), mat); shaft.position.y = head; g.add(shaft);
  g.userData = { shaft, head }; g.renderOrder = 6;
  return g;
}

export function buildWeight(scene, LOOK) {
  const ptex = patchTexture();
  const side = (x) => {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(14, 7).rotateX(-Math.PI / 2), basic(LOOK.signal, ptex));
    patch.position.set(x, ROAD_Y + 0.1, 0); patch.renderOrder = 5; scene.add(patch);
    const arrow = downArrow(basic(LOOK.glow, null, true)); arrow.position.set(x, ROAD_Y + 1, 16); scene.add(arrow);
    return { patch, arrow };
  };
  const W = { front: side(0), rear: side(REAR_X) };
  W.dot = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 16), basic(LOOK.glow, null, true));
  W.dot.renderOrder = 7; scene.add(W.dot);
  return W;
}

/* load 0..1 (how much of the bike presses on this tyre), lit 0..1 (how visible), len (arrow length at full load) */
export function setLoad(s, load, lit, len = 60) {
  s.patch.scale.set(0.45 + 1.1 * load, 1, 0.7 + 0.5 * load);
  s.patch.material.opacity = 0.9 * lit;
  const L = 6 + len * load;
  s.arrow.userData.shaft.scale.y = Math.max(0.01, L - s.arrow.userData.head);
  s.arrow.children[0].material.opacity = lit;
  s.arrow.visible = lit > 0.01;
}
