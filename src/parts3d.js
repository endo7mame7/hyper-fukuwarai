// 顔のパーツの立体。ローカル座標は x=右、y=手前(高さ)、z=画面の下。
// 左右のあるパーツは左側(x- が顔の外側)の形で定義し、右側は反転して作る。
import * as THREE from '../vendor/three.min.js';

const material = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
const BLACK = material(0x1c1614, 0.35);
const WHITE = material(0xfffdf6, 0.35);
const RED = material(0xd3222a, 0.3);
const DARK_RED = material(0x7c0f18, 0.5);
const SKIN = material(0xf3c9a5, 0.55);
const SHADE = material(0xb87a5c, 0.7);
const DAD_SKIN = material(0xe0a077, 0.5);
const DAD_LID = material(0xd9a47c, 0.6);
const DAD_LIP = material(0xb8695a, 0.5);
const GRAY = material(0x3b3634, 0.8);
const ONI_SKIN = material(0xb3201b, 0.5);
const ONI_EYE = material(0xffd23e, 0.35);
const ONI_MOUTH = material(0x3a0808, 0.6);
const POWDER = material(0xf7d3c8, 0.6);
const SHADOW = material(0x7a4fc4, 0.35);
const AUNT_BROW = material(0x6b3a2a, 0.5);
const PINK = material(0xe8127a, 0.15);
const DARK_PINK = material(0x8a0a48, 0.4);

/** [x, y] から始まる輪郭。4つ組は2次曲線、6つ組は3次曲線、2つ組は直線。yは上向き。 */
function shape([start, ...rest]) {
  const s = new THREE.Shape();
  s.moveTo(...start);
  for (const c of rest) {
    if (c.length === 2) s.lineTo(...c);
    else if (c.length === 4) s.quadraticCurveTo(...c);
    else s.bezierCurveTo(...c);
  }
  return new THREE.Shape(s.getPoints(16));
}
const mirror = (s) => new THREE.Shape(s.getPoints().map((p) => new THREE.Vector2(-p.x, p.y)));

function slab(outline, mat, depth, y = 0, bevel = 2) {
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.y = y + bevel;
  return mesh;
}

export function blob(mat, x, y, z, rx, ry, rz) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

/** 3点 [x, 高さ, z] を通る曲線の管。 */
export function tube(mat, a, b, c, radius) {
  const curve = new THREE.QuadraticBezierCurve3(...[a, b, c].map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 8), mat);
}

function cone(mat, x, y, z, radius, length) {
  const geometry = new THREE.ConeGeometry(radius, length, 12).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  return mesh;
}

// build(flip, side): flip は輪郭の左右反転、side は左が1・右が-1
const okame = {
  brow: {
    outline: shape([[-23, -6], [-6, 13, 20, 5], [26, 0, 20, -5], [-2, 2, -23, -6]]),
    build: (o) => [slab(o, BLACK, 3)],
  },
  eye: {
    outline: shape([[-26, -3], [-6, 21, 25, 0], [0, -17, -26, -3]]),
    build: (o, flip) => [
      slab(o, WHITE, 2),
      slab(flip(shape([[-30, -2], [-6, 27, 27, 0], [-4, 17, -30, -2]])), BLACK, 5, 0, 1),
      blob(BLACK, 0, 6, 0, 7.5, 4, 7.5),
      blob(WHITE, 2.5, 9.4, -2.5, 2, 1, 2),
    ],
  },
  nose: {
    outline: shape([[0, 17], [9, 15, 8, 2, 17, -4], [20, -14, 8, -14, 0, -14], [-8, -14, -20, -14, -17, -4], [-8, 2, -9, 15, 0, 17]]),
    build: (o) => [
      slab(o, SKIN, 3, 0, 3),
      blob(SKIN, 0, 8, 5, 10, 9, 9),
      blob(SHADE, -7, 6.5, 12, 3.2, 3, 2.6),
      blob(SHADE, 7, 6.5, 12, 3.2, 3, 2.6),
    ],
  },
  mouth: {
    outline: shape([[-26, 5], [-13, 7, -6, 11], [0, 7, 6, 11], [13, 7, 26, 5], [12, -14, 0, -14], [-12, -14, -26, 5]]),
    build: (o) => [slab(o, RED, 4), tube(DARK_RED, [-23, 7.5, -4], [0, 9, 5], [23, 7.5, -4], 1.3)],
  },
};

const dad = {
  // 太くて下がった眉
  brow: {
    outline: shape([[-28, -9], [-24, 6, -4, 10], [14, 12, 23, 6], [25, -3, 18, -4], [-6, -3, -28, -9]]),
    build: (o, flip, side) => [
      slab(o, GRAY, 4),
      ...[-18, -8, 2, 12].map((x, i) => blob(GRAY, side * x, 7, -1 - i * 0.8, 6, 4, 4.5)),
    ],
  },
  // 眠そうな目と、目の下のたるみ
  eye: {
    outline: shape([[-23, -3], [-10, 14, 4, 11], [18, 9, 22, -1], [2, -15, -23, -3]]),
    build: (o, flip, side) => [
      slab(o, WHITE, 2),
      blob(BLACK, side * 2, 6, 2, 6, 4, 6),
      blob(WHITE, side * 2 + 2, 9.3, 0.5, 1.6, 1, 1.6),
      slab(flip(shape([[-26, -2], [-11, 18, 4, 14], [20, 12, 24, 0], [0, 3, -26, -2]])), DAD_LID, 5),
      tube(SHADE, [-17, 1.5, 13], [0, 2.5, 21], [17, 1.5, 11], 1.4),
    ],
  },
  // だんご鼻
  nose: {
    outline: shape([[0, 18], [8, 16, 8, 6, 12, 4], [25, 2, 25, -14, 12, -13], [4, -18, -4, -18, -12, -13], [-25, -14, -25, 2, -12, 4], [-8, 6, -8, 16, 0, 18]]),
    build: (o) => [
      slab(o, DAD_SKIN, 2, 0, 2.5),
      blob(DAD_SKIN, 0, 9, 4, 13, 11, 12),
      blob(DAD_SKIN, -13, 6, 6, 8, 7, 7.5),
      blob(DAD_SKIN, 13, 6, 6, 8, 7, 7.5),
      blob(SHADE, -8, 7, 13.5, 3.2, 2.5, 2.4),
      blob(SHADE, 8, 7, 13.5, 3.2, 2.5, 2.4),
    ],
  },
  // 口ひげつき
  mouth: {
    outline: shape([[0, 13], [16, 17, 33, -1], [18, 0, 17, -4], [10, -15, 0, -15], [-10, -15, -17, -4], [-18, 0, -33, -1], [-16, 17, 0, 13]]),
    build: () => [
      slab(shape([[-17, -3], [0, 0, 17, -3], [10, -15, 0, -15], [-10, -15, -17, -3]]), DAD_LIP, 3),
      tube(DARK_RED, [-15, 7, 5], [0, 8, 8], [15, 7, 5], 1.2),
      slab(shape([[0, 13], [16, 17, 33, -1], [16, -1, 0, 1], [-16, -1, -33, -1], [-16, 17, 0, 13]]), GRAY, 6),
    ],
  },
};

const oni = {
  // つり上がった炎のような眉
  brow: {
    outline: shape([[-28, 14], [-20, 10, -17, 5], [-20, 16, -13, 17], [-10, 8, -4, 4], [-4, 10, 1, 11], [8, 0, 25, -9], [22, -15, 14, -14], [-20, -8, -28, 14]]),
    build: (o) => [slab(o, BLACK, 6)],
  },
  eye: {
    outline: shape([[-28, 10], [0, 13, 25, -7], [4, -19, -14, -9], [-24, -4, -28, 10]]),
    build: (o, flip, side) => [
      slab(o, ONI_EYE, 2),
      slab(flip(shape([[-32, 14], [2, 18, 28, -9], [0, 9, -32, 14]])), BLACK, 7, 0, 1),
      blob(BLACK, side * 1, 6, 2.5, 4.5, 3.5, 4.5),
      blob(RED, side * 1, 8.6, 2.5, 2, 1.4, 2),
    ],
  },
  nose: {
    outline: shape([[0, 14], [10, 12, 12, 2, 22, -2], [28, -14, 14, -15, 0, -13], [-14, -15, -28, -14, -22, -2], [-12, 2, -10, 12, 0, 14]]),
    build: (o) => [
      slab(o, ONI_SKIN, 4, 0, 3),
      blob(ONI_SKIN, 0, 10, 2, 11, 9, 10),
      blob(ONI_SKIN, -14, 8, 6, 10, 7, 8),
      blob(ONI_SKIN, 14, 8, 6, 10, 7, 8),
      blob(ONI_MOUTH, -12, 10, 11.5, 5, 4, 3.6),
      blob(ONI_MOUTH, 12, 10, 11.5, 5, 4, 3.6),
    ],
  },
  // 牙をむいた口
  mouth: {
    outline: shape([[-36, 9], [0, 17, 36, 9], [32, -17, 0, -17], [-32, -17, -36, 9]]),
    build: (o) => [
      slab(o, ONI_SKIN, 4),
      slab(shape([[-30, 6], [0, 12, 30, 6], [26, -12, 0, -12], [-26, -12, -30, 6]]), ONI_MOUTH, 5.5, 0, 1.5),
      ...[-15, -5, 5, 15].map((x) => blob(WHITE, x, 8, -5.5 + Math.abs(x) * 0.06, 4.6, 3, 3.6)),
      ...[-10, 0, 10].map((x) => blob(WHITE, x, 8, 7.5 - Math.abs(x) * 0.1, 4.4, 3, 2.8)),
      cone(WHITE, -23, 10, -3, 5, 26),
      cone(WHITE, 23, 10, -3, 5, 26),
    ],
  },
};

const aunt = {
  // 細く描いた、高いアーチの眉
  brow: {
    outline: shape([[-26, -9], [-14, 13, 2, 10], [18, 7, 24, -6], [14, 2, 1, 5], [-12, 7, -26, -9]]),
    build: (o) => [slab(o, AUNT_BROW, 2, 0, 1)],
  },
  // 濃いアイシャドウと長いまつ毛
  eye: {
    outline: shape([[-29, 3], [-20, 22, 0, 21], [22, 19, 27, -1], [4, -17, -23, -5], [-29, 3]]),
    build: (o, flip, side) => [
      slab(flip(shape([[-27, 2], [-19, 20, 0, 19], [21, 17, 25, -1], [0, 4, -27, 2]])), SHADOW, 2),
      slab(flip(shape([[-23, -3], [-4, 15, 23, -1], [2, -16, -23, -3]])), WHITE, 3),
      slab(flip(shape([[-28, 1], [-4, 20, 26, -1], [-2, 12, -28, 1]])), BLACK, 6, 0, 1),
      blob(BLACK, 0, 7, 1, 7, 4, 7),
      blob(WHITE, 2.5, 10.4, -1.5, 2, 1, 2),
      ...[[-24, -1, -33, -8], [-18, -6, -25, -16], [-10, -9, -14, -20], [0, -10, 0, -21], [10, -8, 14, -18]].map(
        ([x0, z0, x1, z1]) => tube(BLACK, [side * x0, 8, z0], [side * (x0 + x1) / 2, 11, z0], [side * x1, 11, z1], 1.2)),
      ...[-13, -4, 5].map((x) => tube(BLACK, [side * x, 6, 7], [side * x, 7, 10], [side * (x - 3), 6, 14], 0.8)),
    ],
  },
  nose: {
    outline: shape([[0, 18], [6, 15, 5, 0, 13, -5], [16, -13, 6, -13, 0, -14], [-6, -13, -16, -13, -13, -5], [-5, 0, -6, 15, 0, 18]]),
    build: (o) => [
      slab(o, POWDER, 4, 0, 3),
      blob(POWDER, 0, 9, 5, 8, 9, 9),
      blob(SHADE, -5.5, 7, 12, 2.6, 2.6, 2),
      blob(SHADE, 5.5, 7, 12, 2.6, 2.6, 2),
    ],
  },
  // 塗りすぎた口紅
  mouth: {
    outline: shape([[-31, 2], [-18, 15, -8, 16], [0, 9, 8, 16], [18, 15, 31, 2], [16, -19, 0, -19], [-16, -19, -31, 2]]),
    build: (o) => [
      slab(o, PINK, 3),
      blob(PINK, -10, 6, -6, 13, 6, 6),
      blob(PINK, 10, 6, -6, 13, 6, 6),
      blob(PINK, 0, 6, 8, 18, 7, 8),
      tube(DARK_PINK, [-27, 7.5, -1], [0, 14, 3], [27, 7.5, -1], 1.5),
      blob(WHITE, 7, 12.4, 7, 5, 0.8, 1.6),
    ],
  },
};

const STYLES = { okame, dad, oni, aunt };

// ---- 表情 ----
// 眉と目は、ふつうの形をゆがめて作る(左側の形で考え、x+ が顔の内側)。
// slope: 内側を上げる量、arch: 中央を持ち上げる量、lift: 全体の上下

const BROW_SLOPE = { okame: 0.15, dad: 0.25, oni: -0.5, aunt: 0.05 };
const EYE_SLOPE = { okame: 0.05, dad: 0.05, oni: -0.32, aunt: 0 };
const BROW_WARP = {
  smile: { slope: 0.05, arch: 6, lift: 2 },
  troubled: { slope: 0.55, arch: 0, lift: 0 },
  angry: { slope: -0.55, arch: 0, lift: -3 },
  cry: { slope: 0.65, arch: -4, lift: 0 },
};
const EYE_WARP = {
  troubled: { slope: 0.32, scaleY: 0.85 },
  angry: { slope: -0.42, scaleY: 0.85 },
};

function warpFor(kind, faceId, mood) {
  if (kind === 'nose') return { scaleX: { smile: 1.1, angry: 1.18 }[mood] ?? 1 };
  const [table, base] = kind === 'brow' ? [BROW_WARP, BROW_SLOPE] : [EYE_WARP, EYE_SLOPE];
  const warp = table[mood];
  return warp && { ...warp, slope: warp.slope - base[faceId] };
}

function warpPoint(x, up, side, { slope = 0, arch = 0, lift = 0, scaleX = 1, scaleY = 1 }) {
  const inward = x * side;
  return [x * scaleX, up * scaleY + slope * inward + arch * (1 - (inward / 27) ** 2) + lift];
}

function warpMesh(mesh, side, warp) {
  mesh.updateMatrix();
  mesh.geometry.applyMatrix4(mesh.matrix);
  mesh.position.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, up] = warpPoint(p.getX(i), -p.getZ(i), side, warp);
    p.setX(i, x);
    p.setZ(i, -up);
  }
}

const TEAR = material(0x58b6f2, 0.15);
const MOUTH_HOLE = material(0x4a0d12, 0.7);
const TONGUE = material(0xe8606a, 0.5);
const LIDS = { okame: material(0xf4d9bf, 0.6), dad: DAD_LID, oni: ONI_SKIN, aunt: SHADOW };

const LID_SHAPE = [[-26, -2], [-14, 15, 0, 15], [14, 15, 26, -2], [14, -13, 0, -13], [-14, -13, -26, -2]];
const TEAR_SHAPE = [[-7, -8], [7, -8], [6, -20, 9, -30], [8, -39, 0, -39], [-8, -39, -9, -30], [-6, -20, -7, -8]];

/** 笑って細めた目(∩)と、ぎゅっと閉じて涙を流す目(∪)。 */
function closedEye(faceId, mood) {
  const smile = mood === 'smile';
  const lid = shape(LID_SHAPE);
  const outlines = smile ? [lid] : [lid, shape(TEAR_SHAPE)];
  const line = smile ? [[-23, 5], [0, -19], [23, 5]] : [[-23, -6], [0, 13], [23, -6]];
  const build = (_, flip, side) => {
    const meshes = [
      slab(lid, LIDS[faceId], 2),
      tube(BLACK, ...line.map(([x, z], i) => [x, i === 1 ? 8 : 6, z]), 2.8),
    ];
    if (!smile) {
      meshes.push(slab(shape(TEAR_SHAPE), TEAR, 2, 1), blob(TEAR, 0, 5, 31, 8, 5, 7), blob(WHITE, -3, 9.4, 29, 1.6, 1, 2.6));
    }
    if (faceId === 'aunt') {
      const root = smile ? -5 : 2;
      for (const [x, dx] of [[-19, -8], [-10, -5], [0, -1], [10, 4]]) {
        const z = root + Math.abs(x) * (smile ? 0.35 : -0.3);
        const tip = smile ? -13 : 11;
        meshes.push(tube(BLACK, [side * x, 7, z], [side * (x + dx / 2), 10, z + tip / 2], [side * (x + dx), 9, z + tip], 1.2));
      }
      // マスカラが流れる
      if (!smile) for (const x of [-4, 4]) meshes.push(tube(BLACK, [x, 7, 8], [x * 1.8, 10, 20], [x, 9, 33], 1));
    }
    return meshes;
  };
  return { outlines, build };
}

const MOUTHS = {
  smile: {
    lip: [[-28, 9], [0, 3, 28, 9], [24, -19, 0, -19], [-24, -19, -28, 9]],
    hole: [[-23, 5], [0, 0, 23, 5], [18, -15, 0, -15], [-18, -15, -23, 5]],
    teeth: [[-20, 3], [0, -1, 20, 3], [16, -5, 0, -6], [-16, -5, -20, 3]],
    tongue: [0, 10, 9],
  },
  troubled: {
    lip: [[-26, -3], [-24, 9, -12, 5], [0, 0, 10, 7], [25, 10, 26, 0], [21, -10, 9, -4], [0, -11, -12, -7], [-22, -10, -26, -3]],
    wave: [[-21, 0], [-10, 2], [0, 4], [11, -2], [21, -1]],
  },
  angry: {
    lip: [[-28, -12], [-24, 13, 0, 13], [24, 13, 28, -12], [0, -5, -28, -12]],
    hole: [[-22, -7], [-18, 9, 0, 9], [18, 9, 22, -7], [0, -1, -22, -7]],
    teeth: [[-18, -4], [-14, 7, 0, 7], [14, 7, 18, -4], [0, 0, -18, -4]],
    clench: true,
  },
  cry: {
    lip: [[-26, -14], [-26, 16, 0, 15], [26, 16, 26, -14], [12, -9, 0, -10], [-12, -9, -26, -14]],
    hole: [[-20, -9], [-19, 11, 0, 10], [19, 11, 20, -9], [10, -5, 0, -5], [-10, -5, -20, -9]],
    tongue: [0, 1, 10],
  },
};
// 顔ごとの口の大きさと色
const MOUTH_STYLE = {
  okame: { lip: RED, sx: 1, sy: 1, dy: 0 },
  dad: { lip: DAD_LIP, sx: 0.85, sy: 0.85, dy: -8 },
  oni: { lip: ONI_SKIN, sx: 1.25, sy: 1.15, dy: 0 },
  aunt: { lip: PINK, sx: 1.15, sy: 1.15, dy: 0 },
};
const MUSTACHE = [[0, 15], [16, 19, 33, 1], [16, 1, 0, 3], [-16, 1, -33, 1], [-16, 19, 0, 15]];

function moodMouth(faceId, mood) {
  const { lip, sx, sy, dy } = MOUTH_STYLE[faceId];
  const m = MOUTHS[mood];
  const fit = (points) => shape(points.map((c) => c.map((v, i) => (i % 2 ? v * sy + dy : v * sx))));
  const outlines = [fit(m.lip)];
  if (faceId === 'dad') outlines.push(shape(MUSTACHE));
  const build = () => {
    const meshes = [slab(outlines[0], lip, 3, 0, faceId === 'aunt' ? 3.5 : 2)];
    const top = faceId === 'aunt' ? 10 : 7;
    if (m.hole) meshes.push(slab(fit(m.hole), MOUTH_HOLE, top - 1, 0, 0.8));
    if (m.teeth) meshes.push(slab(fit(m.teeth), WHITE, top, 0, 0.8));
    if (m.clench) {
      // 食いしばった歯のすき間
      for (const x of [-10, -5, 0, 5, 10]) {
        meshes.push(tube(MOUTH_HOLE, [x * sx, top + 1.6, -6 * sy - dy], [x * sx, top + 1.6, -3 * sy - dy], [x * sx, top + 1.6, 1 * sy - dy], 0.6));
      }
    }
    if (m.tongue) meshes.push(blob(TONGUE, 0, top - 1, m.tongue[1] * sy - dy, m.tongue[2] * sx, 3.4, 4 * sy));
    if (m.wave) {
      const curve = new THREE.CatmullRomCurve3(m.wave.map(([x, z]) => new THREE.Vector3(x * sx, top + 0.5, z * sy - dy)));
      meshes.push(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 1.5, 8), DARK_RED));
    }
    if (faceId === 'dad') meshes.push(slab(shape(MUSTACHE), GRAY, 6));
    if (faceId === 'oni') meshes.push(cone(WHITE, -23, 11, -3, 4.5, 24), cone(WHITE, 23, 11, -3, 4.5, 24));
    return meshes;
  };
  return { outlines, build };
}

/** 泣き顔の鼻: 赤くなって鼻水が出る。 */
function cryingNose(style) {
  return {
    outlines: [style.outline],
    build: (...args) => [
      ...style.build(...args),
      blob(RED, 0, 14, 4, 6, 5, 6),
      blob(TEAR, 6, 6, 19, 3.4, 4, 8),
    ],
  };
}

function resolve(faceId, mood, partId) {
  const kind = partId.replace(/[LR]$/, '');
  const right = partId.endsWith('R');
  const flip = right ? mirror : (s) => s;
  const side = right ? -1 : 1;
  const base = STYLES[faceId][kind];
  if (kind === 'mouth' && mood !== 'normal') return { ...moodMouth(faceId, mood), flip, side };
  if (kind === 'eye' && (mood === 'smile' || mood === 'cry')) return { ...closedEye(faceId, mood), flip, side };
  if (kind === 'nose' && mood === 'cry') return { ...cryingNose(base), flip, side };
  const warp = kind === 'mouth' ? undefined : warpFor(kind, faceId, mood);
  return { outlines: [flip(base.outline)], build: base.build, flip, side, warp };
}

export function buildPart(faceId, mood, partId) {
  const { outlines, build, flip, side, warp } = resolve(faceId, mood, partId);
  const group = new THREE.Group();
  group.add(...build(outlines[0], flip, side));
  for (const mesh of group.children) {
    if (warp) warpMesh(mesh, side, warp);
    mesh.castShadow = mesh.receiveShadow = true;
  }
  return group;
}

/** 点線ガイド用の輪郭。[x, y] の列を1本以上返す。yは上向き。 */
export function partOutlines(faceId, mood, partId) {
  const { outlines, side, warp } = resolve(faceId, mood, partId);
  return outlines.map((o) => o.getPoints().map((p) => (warp ? warpPoint(p.x, p.y, side, warp) : [p.x, p.y])));
}
