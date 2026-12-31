// 3D表示。盤面の座標 (x, y) を、3D空間の (x, 高さ, y) として扱う。
import * as THREE from '../vendor/three.min.js';
import { FACE, FACES, FIELD, LANE_WIDTH, LAUNCHER, PARTS } from './config.js';
import { buildHead, canvasTexture } from './heads3d.js';
import { buildPart, partOutlines } from './parts3d.js';

const LANE_X = FIELD.width + 8 + (LANE_WIDTH - 8) / 2;
const GAUGE = { top: 440, bottom: 620 };
const STACK = { bottom: 385, gap: 58, scale: 0.72 };
const PART_THICKNESS = 9;
const GUIDE_SIZE = 90;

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

  // 顔。土台とパーツの組を、選ばれたときに作る
  const heads = new Map();
  const sets = new Map();
  let face = null;

  function setFace(id, mood) {
    if (face) face.group.visible = face.head.group.visible = false;
    if (!heads.has(id)) {
      heads.set(id, buildHead(id));
      scene.add(heads.get(id).group);
    }
    const head = heads.get(id);
    const key = `${id}/${mood}`;
    if (!sets.has(key)) {
      const group = new THREE.Group();
      const pieces = new Map(PARTS.map((part) => {
        const object = buildPart(id, mood, part.id);
        group.add(object);
        return [part.id, { object, target: new THREE.Vector3(), scale: 1 }];
      }));
      scene.add(group);
      sets.set(key, { id, mood, head, group, pieces, bumps: head.bumps, guide: FACES.find((f) => f.id === id).guide });
    }
    face = sets.get(key);
    face.group.visible = head.group.visible = true;
  }

  /** パーツの下にある面の高さ。縁でめり込まないよう周囲も調べる。 */
  function groundHeight(x, y) {
    let height = 0;
    for (const dx of [-20, 0, 20]) {
      for (const dy of [-10, 0, 10]) {
        for (const b of face.bumps) {
          const r2 = ((x + dx - b.x) / b.rx) ** 2 + ((y + dy - b.y) / b.ry) ** 2;
          if (r2 < 1) height = Math.max(height, b.h * Math.sqrt(1 - r2 * r2));
        }
      }
    }
    return height;
  }

  // 正しい位置の点線
  const guideCanvas = document.createElement('canvas');
  guideCanvas.width = guideCanvas.height = 320;
  const guideTexture = new THREE.CanvasTexture(guideCanvas);
  guideTexture.colorSpace = THREE.SRGBColorSpace;
  const guide = new THREE.Mesh(
    new THREE.PlaneGeometry(GUIDE_SIZE, GUIDE_SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: guideTexture, transparent: true, depthWrite: false }));
  guide.visible = false;
  scene.add(guide);

  function setGuide(part) {
    guide.visible = Boolean(part);
    if (!part) return;
    const g = guideCanvas.getContext('2d');
    const s = 320 / GUIDE_SIZE;
    g.clearRect(0, 0, 320, 320);
    g.strokeStyle = face.guide;
    g.lineWidth = 8;
    g.setLineDash([14, 9]);
    for (const outline of partOutlines(face.id, face.mood, part.id)) {
      g.beginPath();
      for (const [x, y] of outline) g.lineTo(160 + x * s, 160 - y * s);
      g.closePath();
      g.stroke();
    }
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

  // 今のパーツにちょうどいいパワーの目印
  const powerMark = new THREE.Mesh(
    new THREE.ConeGeometry(8, 14, 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).scale(1, 0.4, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  scene.add(powerMark);
  const setPowerMark = (power) => powerMark.position.set(LANE_X - 15, 16, GAUGE.bottom - gaugeLength * power);
  setPowerMark(0.5);

  function setControls(aim, power) {
    arrow.rotation.y = -aim;
    const length = Math.max(1, gaugeLength * power);
    gauge.scale.z = length;
    gauge.position.set(LANE_X, 7, GAUGE.bottom - length / 2);
    gaugeMaterial.color.setHSL(0.33 * (1 - power), 0.9, 0.5);
  }
  setControls(0, 0);

  // パーツ
  function moveTo(id, x, height, y, scale, snap) {
    const piece = face.pieces.get(id);
    piece.target.set(x, height, y);
    piece.scale = scale;
    if (snap) {
      piece.object.position.copy(piece.target);
      piece.object.scale.setScalar(scale);
    }
  }

  const stackAt = (id, index, snap) => {
    face.pieces.get(id).object.rotation.y = 0;
    moveTo(id, LANE_X, 2, STACK.bottom - index * STACK.gap, STACK.scale, snap);
  };
  const loadPart = (id) => moveTo(id, LAUNCHER.x, 11, LAUNCHER.y, 1, false);

  function flyPart(id, shot, placedBefore) {
    const { object } = face.pieces.get(id);
    object.position.x = shot.x;
    object.position.z = shot.y;
    object.rotation.y = -shot.rotation;
    let height = groundHeight(shot.x, shot.y);
    if (shot.stopped) {
      const under = placedBefore.filter((p) => Math.abs(p.x - shot.x) < 46 && Math.abs(p.y - shot.y) < 26);
      height = Math.max(height, ...under.map((p) => face.pieces.get(p.id).target.y + PART_THICKNESS));
    } else {
      // 飛行中は、置いてあるパーツより上を通す
      height += PART_THICKNESS + Math.min(26, Math.hypot(shot.vx, shot.vy) * 0.05);
    }
    moveTo(id, shot.x, height, shot.y, 1, false);
  }

  function placePart(id, x, y) {
    face.pieces.get(id).object.rotation.y = 0;
    moveTo(id, x, groundHeight(x, y), y, 1, true);
    face.pieces.get(id).object.scale.setScalar(0.6); // ぽんと出す
  }

  const flash = (wall) => { walls[wall].material.emissiveIntensity = 0.9; };

  // カメラ。指定した範囲が画面内の矩形(px)に収まる位置を求める
  const view = { width: 1, height: 1 };
  const boxCorners = (x0, x1, y0, y1, h) =>
    [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [0, h].map((z) => new THREE.Vector3(x, z, y))));
  const SHOTS = {
    play: { pitch: 64, corners: boxCorners(-10, outer + 10, -10, H + 10, 22) },
    face: { pitch: 76, corners: boxCorners(16, 284, 32, 354, 30) },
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

  /** 画面上のスワイプの向きを、発射台から見て同じ向きに見える盤面上の角度に直す。 */
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function aimAngle(dx, dy) {
    const p = new THREE.Vector3(LAUNCHER.x, 0, LAUNCHER.y).project(camera);
    const reach = (view.height * 0.1) / Math.hypot(dx, dy);
    const point = new THREE.Vector2(
      p.x + (dx * reach * 2) / view.width, p.y - (dy * reach * 2) / view.height);
    ray.setFromCamera(point, camera);
    const hit = ray.ray.intersectPlane(ground, new THREE.Vector3());
    return hit ? Math.atan2(hit.x - LAUNCHER.x, LAUNCHER.y - hit.z) : Math.PI;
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
    for (const { object, target, scale } of face.pieces.values()) {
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

  return { setFace, resize, frame, update, setControls, setGuide, stackAt, loadPart, aimAngle, setPowerMark, flyPart, placePart, flash, snapshot };
}
