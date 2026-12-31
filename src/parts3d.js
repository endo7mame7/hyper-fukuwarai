// 顔のパーツの立体。ローカル座標は x=右、y=手前(高さ)、z=画面の下。
import * as THREE from '../vendor/three.min.js';

const material = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
const BLACK = material(0x1c1614, 0.35);
const WHITE = material(0xfffdf6, 0.35);
const RED = material(0xd3222a, 0.3);
const DARK_RED = material(0x7c0f18, 0.5);
const SKIN = material(0xf3c9a5, 0.55);
const SHADE = material(0xb87a5c, 0.7);

const shape = (draw) => {
  const s = new THREE.Shape();
  draw(s);
  return new THREE.Shape(s.getPoints(16));
};
const mirror = (s) => new THREE.Shape(s.getPoints().map((p) => new THREE.Vector2(-p.x, p.y)));

const OUTLINES = {
  brow: shape((s) => {
    s.moveTo(-23, -6);
    s.quadraticCurveTo(-6, 13, 20, 5);
    s.quadraticCurveTo(26, 0, 20, -5);
    s.quadraticCurveTo(-2, 2, -23, -6);
  }),
  eye: shape((s) => {
    s.moveTo(-26, -3);
    s.quadraticCurveTo(-6, 21, 25, 0);
    s.quadraticCurveTo(0, -17, -26, -3);
  }),
  lid: shape((s) => {
    s.moveTo(-30, -2);
    s.quadraticCurveTo(-6, 27, 27, 0);
    s.quadraticCurveTo(-4, 17, -30, -2);
  }),
  nose: shape((s) => {
    s.moveTo(0, 17);
    s.bezierCurveTo(9, 15, 8, 2, 17, -4);
    s.bezierCurveTo(20, -14, 8, -14, 0, -14);
    s.bezierCurveTo(-8, -14, -20, -14, -17, -4);
    s.bezierCurveTo(-8, 2, -9, 15, 0, 17);
  }),
  mouth: shape((s) => {
    s.moveTo(-26, 5);
    s.quadraticCurveTo(-13, 7, -6, 11);
    s.quadraticCurveTo(0, 7, 6, 11);
    s.quadraticCurveTo(13, 7, 26, 5);
    s.quadraticCurveTo(12, -14, 0, -14);
    s.quadraticCurveTo(-12, -14, -26, 5);
  }),
};

function slab(outline, mat, depth, y = 0, bevel = 2) {
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.y = y + bevel;
  return mesh;
}

function blob(mat, x, y, z, rx, ry, rz) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

const builders = {
  brow: (flip) => [slab(flip(OUTLINES.brow), BLACK, 3)],
  eye: (flip) => [
    slab(flip(OUTLINES.eye), WHITE, 2),
    slab(flip(OUTLINES.lid), BLACK, 5, 0, 1),
    blob(BLACK, 0, 6, 0, 7.5, 4, 7.5),
    blob(WHITE, 2.5, 9.4, -2.5, 2, 1, 2),
  ],
  nose: () => [
    slab(OUTLINES.nose, SKIN, 3, 0, 3),
    blob(SKIN, 0, 8, 5, 10, 9, 9),
    blob(SHADE, -7, 6.5, 12, 3.2, 3, 2.6),
    blob(SHADE, 7, 6.5, 12, 3.2, 3, 2.6),
  ],
  mouth: () => {
    const line = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-23, 7.5, -4), new THREE.Vector3(0, 9, 5), new THREE.Vector3(23, 7.5, -4));
    return [
      slab(OUTLINES.mouth, RED, 4),
      new THREE.Mesh(new THREE.TubeGeometry(line, 24, 1.3, 8), DARK_RED),
    ];
  },
};

const split = (id) => {
  const kind = id.replace(/[LR]$/, '');
  return [kind, id.endsWith('R') ? mirror : (s) => s];
};

export function buildPart(id) {
  const [kind, flip] = split(id);
  const group = new THREE.Group();
  group.add(...builders[kind](flip));
  group.traverse((o) => { o.castShadow = o.receiveShadow = o.isMesh === true; });
  return group;
}

/** 点線ガイド用の輪郭。yは上向き。 */
export function partOutline(id) {
  const [kind, flip] = split(id);
  return flip(OUTLINES[kind]).getPoints();
}
