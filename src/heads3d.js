// 顔の土台(輪郭、髪、耳、角など)。盤面の座標にそのまま置く。
import * as THREE from '../vendor/three.min.js';
import { FACE } from './config.js';
import { blob, tube } from './parts3d.js';

const FACE_HEIGHT = 24;
const material = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 中央はほぼ平らで、縁だけ丸く落ちる楕円のふくらみ。 */
function dome({ x, y, rx, ry, h }, mat) {
  const rings = 28;
  const segments = 72;
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= rings; i++) {
    const r = Math.sin((i / rings) * (Math.PI / 2)); // 縁ほど細かく分割
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r;
      positions.push(u * rx, h * Math.sqrt(Math.max(0, 1 - r ** 4)), v * ry);
      uvs.push((u + 1) / 2, (1 - v) / 2);
      if (i < rings && j < segments) {
        const p = i * (segments + 1) + j;
        const q = p + segments + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, 0.4, y);
  return mesh;
}

// ---- 顔の絵。座標は幅210×高さ270で、正しい位置は 目(60,115)(150,115) 鼻(105,160) 口(105,215) ----

function blush(g, points, radius, rgb, alpha) {
  for (const [x, y] of points) {
    const c = g.createRadialGradient(x, y, 0, x, y, radius);
    c.addColorStop(0, `rgba(${rgb},${alpha})`);
    c.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = c;
    g.fillRect(0, 0, 210, 270);
  }
}

function lines(g, color, width, curves) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  for (const [x0, y0, cx, cy, x1, y1] of curves) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }
}

const both = (curves) => curves.flatMap((c) => [c, c.map((v, i) => (i % 2 ? v : 210 - v))]);

const PAINT = {
  okame(g) {
    blush(g, [[38, 176], [172, 176]], 30, '240,120,110', 0.6);
    g.fillStyle = '#1c1614'; // 真ん中で分けた髪
    for (const side of [-1, 1]) {
      const x = (v) => 105 + side * v;
      g.beginPath();
      g.moveTo(x(-1), 0);
      g.lineTo(x(-1), 14);
      g.bezierCurveTo(x(40), 22, x(88), 60, x(97), 150);
      g.lineTo(x(110), 150);
      g.lineTo(x(110), 0);
      g.fill();
    }
  },
  dad(g) {
    blush(g, [[105, 226]], 62, '70,85,95', 0.5); // ひげそり跡
    blush(g, [[36, 165], [174, 165]], 26, '215,95,70', 0.4);
    blush(g, [[78, 30]], 30, '255,255,255', 0.95); // 頭のテカリ
    lines(g, 'rgba(140,80,50,.55)', 2, [[62, 48, 105, 40, 148, 48], [56, 58, 105, 50, 154, 58]]);
    lines(g, 'rgba(140,80,50,.5)', 2, both([[72, 168, 52, 188, 58, 212], [20, 118, 28, 121, 34, 118]]));
  },
  oni(g) {
    blush(g, [[60, 112], [150, 112]], 40, '90,0,0', 0.5);
    lines(g, 'rgba(80,0,0,.7)', 3, [[94, 60, 101, 72, 98, 90], [116, 60, 109, 72, 112, 90]]);
    lines(g, 'rgba(80,0,0,.55)', 3, both([[74, 162, 44, 178, 50, 214], [24, 150, 38, 158, 42, 172]]));
    lines(g, 'rgba(80,0,0,.55)', 3, [[84, 246, 105, 254, 126, 246]]);
  },
  aunt(g) {
    blush(g, [[36, 168], [174, 168]], 34, '255,20,120', 0.85);
    // ひび割れたおしろい
    lines(g, 'rgba(150,95,85,.6)', 1.3, both([
      [14, 124, 24, 126, 32, 122], [16, 132, 26, 132, 33, 128], [66, 186, 54, 202, 60, 222], [80, 42, 92, 46, 90, 56], [92, 46, 99, 44, 104, 48],
    ]));
    lines(g, 'rgba(150,95,85,.6)', 1.3, [[132, 244, 140, 240, 146, 246], [139, 242, 141, 236, 147, 233]]);
    g.fillStyle = '#3a1a14'; // ほくろ
    g.beginPath();
    g.arc(150, 200, 3.6, 0, Math.PI * 2);
    g.fill();
  },
};

const SKIN = { okame: '#fff3e2', dad: '#eeb58b', oni: '#d92d22', aunt: '#fbe6e0' };

/** 楕円の縁に沿ってこぶを並べる。角度は真上が0°、時計回り。 */
function curls(mat, { x, y, rx, ry }, from, to, count, size, height) {
  return Array.from({ length: count }, (_, i) => {
    const a = ((from + ((to - from) * i) / (count - 1)) * Math.PI) / 180;
    const s = size * (i % 2 ? 0.86 : 1);
    return blob(mat, x + Math.sin(a) * rx, height * 0.5, y - Math.cos(a) * ry, s, height * 0.75, s);
  });
}

// 戻り値の bumps は、パーツを上に載せるための高さ(楕円のふくらみ)
const EXTRAS = {
  okame() {
    const hair = { x: FACE.x, y: FACE.y - 12, rx: FACE.rx + 13, ry: FACE.ry + 6, h: 17 };
    return { meshes: [dome(hair, material(0x1c1614, 0.5))], bumps: [hair] };
  },
  dad() {
    const skin = material(SKIN.dad);
    const shade = material(0xc98560);
    const hair = material(0x3b3634, 0.9);
    const meshes = [-1, 1].flatMap((s) => [
      // 横にだけ残った髪と耳
      blob(hair, FACE.x + s * 101, 9, 172, 11, 11, 22),
      blob(hair, FACE.x + s * 106, 8, 196, 9, 9, 16),
      blob(skin, FACE.x + s * 111, 9, 222, 14, 10, 23),
      blob(shade, FACE.x + s * 114, 15, 222, 7, 5, 14),
    ]);
    // 頭のてっぺんに残った数本
    for (const [x, bend] of [[-10, -34], [0, -8], [9, 26]]) {
      meshes.push(tube(hair, [FACE.x + x, 16, 84], [FACE.x + x + bend * 0.2, 34, 58], [FACE.x + x + bend, 26, 52], 1.5));
    }
    return { meshes, bumps: [-1, 1].map((s) => ({ x: FACE.x + s * 108, y: 205, rx: 18, ry: 50, h: 20 })) };
  },
  oni() {
    const hair = material(0x17110f, 0.8);
    const horn = material(0xf4d58a, 0.4);
    const stripe = material(0x8a6420, 0.6);
    const ring = { x: FACE.x, y: FACE.y + 2, rx: FACE.rx - 1, ry: FACE.ry - 6 };
    const meshes = [
      ...curls(hair, ring, -82, 82, 15, 19, 26),
      ...curls(hair, { ...ring, rx: ring.rx - 14, ry: ring.ry - 14 }, -34, 34, 6, 15, 36),
    ];
    for (const s of [-1, 1]) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(15, 66, 24), horn);
      group.add(body);
      for (const [y, r] of [[-16, 11.6], [-3, 8.6], [10, 5.8]]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(r, 1.3, 8, 24).rotateX(Math.PI / 2), stripe);
        band.position.y = y;
        group.add(band);
      }
      group.position.set(FACE.x + s * 60, 27, 66);
      group.rotation.set(-Math.PI / 2 + 0.35, 0, -s * 0.38, 'YXZ');
      meshes.push(group);
    }
    return {
      meshes,
      bumps: [
        { x: FACE.x, y: 120, rx: 112, ry: 72, h: 28 },
        ...[-1, 1].map((s) => ({ x: FACE.x + s * 66, y: 60, rx: 22, ry: 40, h: 40 })),
      ],
    };
  },
  aunt() {
    const hair = material(0x7b4a8c, 0.65); // 紫に染めたパーマ
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0b83c, roughness: 0.25, metalness: 0.3 });
    const back = { x: FACE.x, y: FACE.y - 22, rx: FACE.rx + 14, ry: FACE.ry + 4, h: 16 };
    const meshes = [
      dome(back, hair),
      ...curls(hair, { ...back, rx: back.rx - 3, ry: back.ry - 2 }, -128, 128, 23, 20, 22),
      ...curls(hair, { ...back, rx: back.rx - 22, ry: back.ry - 24 }, -62, 62, 11, 18, 36),
      blob(gold, FACE.x - 106, 14, 268, 9, 9, 9),
      blob(gold, FACE.x + 106, 14, 268, 9, 9, 9),
    ];
    return { meshes, bumps: [{ ...back, rx: back.rx + 16, ry: back.ry + 16, h: 24 }, { x: FACE.x, y: 86, rx: 96, ry: 40, h: 32 }] };
  },
};

export function buildHead(faceId) {
  const dimensions = { ...FACE, h: FACE_HEIGHT };
  const texture = canvasTexture(630, 810, (g, w, h) => {
    g.scale(w / 210, h / 270);
    g.fillStyle = SKIN[faceId];
    g.fillRect(0, 0, 210, 270);
    PAINT[faceId](g);
  });
  const { meshes, bumps } = EXTRAS[faceId]();
  const group = new THREE.Group();
  group.add(dome(dimensions, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 })), ...meshes);
  group.traverse((o) => { o.castShadow = o.receiveShadow = o.isMesh === true; });
  return { group, bumps: [dimensions, ...bumps] };
}
