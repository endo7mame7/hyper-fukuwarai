// 3D表示。盤面の座標 (x, y) を、3D空間の (x, 高さ, y) として扱う。
import * as THREE from '../vendor/three.min.js';
import { FACE, FIELD, LANE_WIDTH, LAUNCHER, PARTS } from './config.js';
import { buildPart, partOutline } from './parts3d.js';

const LANE_X = FIELD.width + 8 + (LANE_WIDTH - 8) / 2;
const GAUGE = { top: 440, bottom: 620 };
const STACK = { bottom: 385, gap: 58, scale: 0.72 };
const PART_THICKNESS = 9;

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 顔のふくらみ。中央はほぼ平らで、縁だけ丸く落ちる。 */
function faceHeight(x, y) {
  const r2 = ((x - FACE.x) / FACE.rx) ** 2 + ((y - FACE.y) / FACE.ry) ** 2;
  return r2 >= 1 ? 0 : 24 * Math.sqrt(1 - r2 * r2);
}

/** パーツの下にある面の高さ。縁でめり込まないよう周囲も調べる。 */
function groundHeight(x, y) {
  let h = 0;
  for (const dx of [-20, 0, 20]) for (const dy of [-10, 0, 10]) h = Math.max(h, faceHeight(x + dx, y + dy));
  return h;
}

function dome(rx, ry, heightAt, material) {
  const rings = 28;
  const segments = 72;
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= rings; i++) {
    const r = Math.sin((i / rings) * (Math.PI / 2)); // 縁ほど細かく分割
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      positions.push(x * rx, heightAt(r), z * ry);
      uvs.push((x + 1) / 2, (1 - z) / 2);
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
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function paintFace(g, w, h) {
  const s = w / (FACE.rx * 2);
  g.fillStyle = '#fff3e2';
  g.fillRect(0, 0, w, h);
  for (const x of [38, 172]) {
    const blush = g.createRadialGradient(x * s, 176 * s, 0, x * s, 176 * s, 30 * s);
    blush.addColorStop(0, 'rgba(240,120,110,.6)');
    blush.addColorStop(1, 'rgba(240,120,110,0)');
    g.fillStyle = blush;
    g.fillRect(0, 0, w, h);
  }
  // 真ん中で分けた髪
  g.fillStyle = '#1c1614';
  for (const side of [-1, 1]) {
    const x = (v) => (105 + side * v) * s;
    g.beginPath();
    g.moveTo(x(-1), 0);
    g.lineTo(x(-1), 14 * s);
    g.bezierCurveTo(x(40), 22 * s, x(88), 60 * s, x(97), 150 * s);
    g.lineTo(x(110), 150 * s);
    g.lineTo(x(110), 0);
    g.fill();
  }
}

function paintFloor(g, w, h) {
  g.fillStyle = '#1f4a6b';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.09)';
  g.lineWidth = 2;
  const r = w / 10;
  for (let row = Math.ceil(h / (r / 2)) + 1; row >= 0; row--) {
    for (let col = -1; col <= 6; col++) {
      const cx = col * r * 2 + (row % 2 ? r : 0);
      const cy = h - row * (r / 2) + r;
      g.fillStyle = '#1f4a6b';
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      for (const k of [0.95, 0.65, 0.35]) {
        g.beginPath();
        g.arc(cx, cy, r * k, Math.PI, Math.PI * 2);
        g.stroke();
      }
    }
  }
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 50, 6000);

  scene.add(new THREE.HemisphereLight(0xfff8ec, 0x8a7a70, 2.0));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-60, 520, 120);
  sun.target.position.set(180, 0, 320);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 1.5;
  Object.assign(sun.shadow.camera, { left: -380, right: 380, top: 420, bottom: -420, near: 50, far: 1200 });
  scene.add(sun, sun.target);

  const box = (x0, x1, y0, y1, height, mat, base = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, height, y1 - y0), mat);
    mesh.position.set((x0 + x1) / 2, base + height / 2, (y0 + y1) / 2);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  // 盤面と壁
  const wood = new THREE.MeshStandardMaterial({ color: 0x5b2f22, roughness: 0.7 });
  const lacquer = () => new THREE.MeshStandardMaterial({
    color: 0xc8322b, roughness: 0.35, emissive: 0xffb050, emissiveIntensity: 0 });
  const W = FIELD.width;
  const H = FIELD.height;
  const outer = W + LANE_WIDTH;
  box(-10, outer + 10, -10, H + 10, 14, wood, -14);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: canvasTexture(600, 1280, paintFloor), roughness: 0.9 }));
  floor.position.set(W / 2, 0.2, H / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  const walls = {
    left: box(-10, 0, -10, H + 10, 22, lacquer()),
    right: box(W, W + 8, 0, H, 22, lacquer()),
    top: box(0, outer, -10, 0, 22, lacquer()),
    bottom: box(0, outer, H, H + 10, 14, lacquer()),
  };
  box(outer, outer + 10, -10, H + 10, 22, lacquer());

  // 顔。後ろに髪を1枚重ねる
  const pillow = (height) => (r) => height * Math.sqrt(Math.max(0, 1 - r ** 4));
  const hair = dome(FACE.rx + 13, FACE.ry + 6, pillow(17), new THREE.MeshStandardMaterial({ color: 0x1c1614, roughness: 0.5 }));
  hair.position.set(FACE.x, 0.3, FACE.y - 12);
  const face = dome(FACE.rx, FACE.ry, pillow(24), new THREE.MeshStandardMaterial({
    map: canvasTexture(630, 810, paintFace), roughness: 0.6 }));
  face.position.set(FACE.x, 0.4, FACE.y);
  scene.add(hair, face);

  // 正しい位置の点線
  const guideCanvas = document.createElement('canvas');
  guideCanvas.width = guideCanvas.height = 256;
  const guideTexture = new THREE.CanvasTexture(guideCanvas);
  guideTexture.colorSpace = THREE.SRGBColorSpace;
  const guide = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 72).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: guideTexture, transparent: true, depthWrite: false }));
  guide.visible = false;
  scene.add(guide);

  function setGuide(part) {
    guide.visible = Boolean(part);
    if (!part) return;
    const g = guideCanvas.getContext('2d');
    const s = 256 / 72;
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgb(190,30,30)';
    g.lineWidth = 8;
    g.setLineDash([14, 9]);
    g.beginPath();
    for (const p of partOutline(part.id)) g.lineTo(128 + p.x * s, 128 - p.y * s);
    g.closePath();
    g.stroke();
    guideTexture.needsUpdate = true;
    guide.position.set(part.x, groundHeight(part.x, part.y) + 1.2, part.y);
  }

  // 発射台
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0b83c, roughness: 0.35, metalness: 0.2 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(32, 37, 9, 40), wood);
  base.position.set(LAUNCHER.x, 4.5, LAUNCHER.y);
  const arrow = new THREE.Group();
  arrow.position.set(LAUNCHER.x, 10, LAUNCHER.y);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 52), gold);
  shaft.position.z = -56;
  const head = new THREE.Mesh(new THREE.ConeGeometry(15, 28, 4).rotateY(Math.PI / 4).scale(1, 1, 0.3).rotateX(-Math.PI / 2), gold);
  head.position.z = -95;
  arrow.add(shaft, head);
  scene.add(base, arrow);
  for (const m of [base, shaft, head]) m.castShadow = m.receiveShadow = true;

  // パワーゲージ
  const gaugeLength = GAUGE.bottom - GAUGE.top;
  box(LANE_X - 14, LANE_X + 14, GAUGE.top - 5, GAUGE.bottom + 5, 5, new THREE.MeshStandardMaterial({ color: 0x20110d }));
  const gaugeMaterial = new THREE.MeshBasicMaterial();
  const gauge = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 1), gaugeMaterial);
  scene.add(gauge);
  const mark = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 1; i < 4; i++) {
    const y = GAUGE.bottom - (gaugeLength * i) / 4;
    const tick = box(LANE_X - 14, LANE_X + 14, y - 0.8, y + 0.8, 1, mark, 13);
    tick.castShadow = false;
  }

  function setControls(aim, power) {
    arrow.rotation.y = -aim;
    const length = Math.max(1, gaugeLength * power);
    gauge.scale.z = length;
    gauge.position.set(LANE_X, 7, GAUGE.bottom - length / 2);
    gaugeMaterial.color.setHSL(0.33 * (1 - power), 0.9, 0.5);
  }
  setControls(0, 0);

  // パーツ
  const pieces = new Map(PARTS.map((part) => {
    const object = buildPart(part.id);
    scene.add(object);
    return [part.id, { object, target: new THREE.Vector3(), scale: 1 }];
  }));

  function moveTo(id, x, height, y, scale, snap) {
    const piece = pieces.get(id);
    piece.target.set(x, height, y);
    piece.scale = scale;
    if (snap) {
      piece.object.position.copy(piece.target);
      piece.object.scale.setScalar(scale);
    }
  }

  const stackAt = (id, index, snap) => {
    pieces.get(id).object.rotation.y = 0;
    moveTo(id, LANE_X, 2, STACK.bottom - index * STACK.gap, STACK.scale, snap);
  };
  const loadPart = (id) => moveTo(id, LAUNCHER.x, 11, LAUNCHER.y, 1, false);

  function flyPart(id, shot, placedBefore) {
    const { object } = pieces.get(id);
    object.position.x = shot.x;
    object.position.z = shot.y;
    object.rotation.y = -shot.rotation;
    let height = groundHeight(shot.x, shot.y);
    if (shot.stopped) {
      const under = placedBefore.filter((p) => Math.abs(p.x - shot.x) < 46 && Math.abs(p.y - shot.y) < 26);
      height = Math.max(height, ...under.map((p) => pieces.get(p.id).target.y + PART_THICKNESS));
    } else {
      // 飛行中は、置いてあるパーツより上を通す
      height += PART_THICKNESS + Math.min(26, Math.hypot(shot.vx, shot.vy) * 0.05);
    }
    moveTo(id, shot.x, height, shot.y, 1, false);
  }

  function placePart(id, x, y) {
    pieces.get(id).object.rotation.y = 0;
    moveTo(id, x, groundHeight(x, y), y, 1, true);
  }

  const flash = (wall) => { walls[wall].material.emissiveIntensity = 0.9; };

  // カメラ。指定した範囲が画面内の矩形(px)に収まる位置を求める
  const view = { width: 1, height: 1 };
  const boxCorners = (x0, x1, y0, y1, h) =>
    [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [0, h].map((z) => new THREE.Vector3(x, z, y))));
  const SHOTS = {
    play: { pitch: 64, corners: boxCorners(-10, outer + 10, -10, H + 10, 22) },
    face: { pitch: 76, corners: boxCorners(20, 280, 50, 356, 30) },
  };
  const wanted = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
  const current = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
  const pivot = new THREE.Vector3(FACE.x, 0, FACE.y);
  const up = new THREE.Vector3(0, 1, 0);
  let mode = 'face';
  let rect = null;

  function solveCamera() {
    if (!rect) return;
    const { pitch, corners } = SHOTS[mode];
    // 縦長の画面では、より真上から見て盤面を大きく見せる
    const steep = mode === 'play' && rect.height / rect.width > 1.6 ? 12 : 0;
    const p = THREE.MathUtils.degToRad(pitch + steep);
    const direction = new THREE.Vector3(0, Math.sin(p), Math.cos(p));
    const target = new THREE.Vector3(150, 0, 300);
    const v = new THREE.Vector3();
    let distance = 1200;
    for (let i = 0; i < 40; i++) {
      camera.position.copy(target).addScaledVector(direction, distance);
      camera.up.copy(up);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const c of corners) {
        v.copy(c).project(camera);
        const px = ((v.x + 1) / 2) * view.width;
        const py = ((1 - v.y) / 2) * view.height;
        l = Math.min(l, px); r = Math.max(r, px);
        t = Math.min(t, py); b = Math.max(b, py);
      }
      const unit = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / view.height;
      const ex = (l + r) / 2 - (rect.left + rect.width / 2);
      const ey = (t + b) / 2 - (rect.top + rect.height / 2);
      target.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 0), ex * unit);
      target.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 1), -ey * unit);
      distance *= Math.max((r - l) / rect.width, (b - t) / rect.height);
    }
    wanted.position.copy(camera.position);
    wanted.quaternion.copy(camera.quaternion);
  }

  let maxRatio = 2;
  function resize(width, height) {
    view.width = width;
    view.height = height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function frame(nextMode, nextRect, snap) {
    mode = nextMode;
    rect = nextRect;
    solveCamera();
    if (snap) {
      current.position.copy(wanted.position);
      current.quaternion.copy(wanted.quaternion);
    }
  }

  // 重い端末では解像度を下げる
  let slowTime = 0;
  function watchSpeed(dt) {
    slowTime = dt > 1 / 40 ? slowTime + dt : Math.max(0, slowTime - dt);
    if (slowTime > 1.5 && maxRatio > 1) {
      maxRatio = 1;
      slowTime = 0;
      resize(view.width, view.height);
    }
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0;
  const turn = new THREE.Quaternion();

  function update(dt) {
    time += dt;
    watchSpeed(dt);
    const k = 1 - Math.exp(-14 * dt);
    for (const { object, target, scale } of pieces.values()) {
      object.position.lerp(target, k);
      object.scale.setScalar(THREE.MathUtils.lerp(object.scale.x, scale, k));
    }
    for (const wall of Object.values(walls)) wall.material.emissiveIntensity *= Math.exp(-7 * dt);
    guide.material.opacity = 0.75 + 0.25 * Math.sin(time * 5);

    const c = 1 - Math.exp(-4.5 * dt);
    current.position.lerp(wanted.position, c);
    current.quaternion.slerp(wanted.quaternion, c);
    camera.position.copy(current.position);
    camera.quaternion.copy(current.quaternion);
    if (mode === 'face' && !reduceMotion.matches) {
      // 立体感が伝わるよう、顔のまわりをゆっくり揺らす
      turn.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.2 * Math.sin(time * 0.9));
      camera.position.sub(pivot).applyQuaternion(turn).add(pivot);
      camera.quaternion.premultiply(turn);
    }
    renderer.render(scene, camera);
  }

  /** 結果画面の顔を正方形に切り出し、点数を添えた画像を作る。 */
  function snapshot(title, subtitle) {
    camera.position.copy(wanted.position);
    camera.quaternion.copy(wanted.quaternion);
    renderer.render(scene, camera);
    const out = document.createElement('canvas');
    out.width = 1080;
    out.height = 1280;
    const g = out.getContext('2d');
    g.fillStyle = '#f7ead2';
    g.fillRect(0, 0, 1080, 1280);
    const ratio = canvas.width / view.width;
    const size = Math.min(view.width, rect.height * 1.06);
    const left = Math.max(0, rect.left + rect.width / 2 - size / 2);
    const top = Math.max(0, rect.top + rect.height / 2 - size / 2);
    g.drawImage(canvas, left * ratio, top * ratio, size * ratio, size * ratio, 0, 0, 1080, 1080);
    g.fillStyle = '#f7ead2';
    g.fillRect(0, 1060, 1080, 220);
    g.textAlign = 'center';
    g.fillStyle = '#c8322b';
    g.font = 'bold 96px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
    g.fillText(title, 540, 1160);
    g.fillStyle = '#3a2a24';
    g.font = 'bold 44px "Hiragino Sans","Noto Sans JP",sans-serif';
    g.fillText(subtitle, 540, 1235);
    return new Promise((resolve) => out.toBlob(resolve, 'image/png'));
  }

  return { resize, frame, update, setControls, setGuide, stackAt, loadPart, flyPart, placePart, flash, snapshot };
}
