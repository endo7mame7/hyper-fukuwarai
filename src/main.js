import { FACES, LOAD_TIME, MOODS, PARTS, PHYSICS, SWIPE } from './config.js';
import { assistShot, createShot, idealShot, powerFromSpeed, readSwipe, stepShot } from './physics.js';
import { gradeFor, scorePart, totalScore } from './score.js';
import { setMuted, sound, unlockAudio } from './audio.js';
import { createView } from './render.js';

const $ = (id) => document.getElementById(id);
const app = $('app');

const store = {
  get(key) {
    try { return localStorage.getItem(`hyper-fukuwarai.${key}`); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(`hyper-fukuwarai.${key}`, value); } catch { /* 保存なしで続ける */ }
  },
};

// phase: title → load → aim → fly →(6回)→ reveal → result
export const game = {
  phase: 'title', timer: 0, queue: [], part: null, shot: null, placed: [], score: 0,
};
let face = FACES.find((f) => f.id === store.get('face')) ?? FACES[0];
let mood = MOODS[0];
let best = 0; // 選んでいる顔のベストスコア
let muted = store.get('muted') === '1';
let view;
let swipe = null; // 追跡中の指 { id, samples }

function setPhase(phase) {
  game.phase = phase;
  game.timer = 0;
  app.dataset.phase = phase;
}

function layout(snap) {
  const width = app.clientWidth;
  const height = app.clientHeight;
  view.resize(width, height);
  const inApp = (el) => {
    const a = app.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return { top: b.top - a.top, bottom: b.bottom - a.top };
  };
  const top = inApp($('hud')).bottom;
  const panel = { title: $('title'), result: $('result') }[game.phase];
  const bottom = inApp(panel ?? $('hint')).top - 8;
  view.frame(panel ? 'face' : 'play', { left: 8, top, width: width - 16, height: Math.max(80, bottom - top) }, snap);
}

function showBest() {
  $('best').textContent = `ベスト ${best}点`;
}

const themeName = () => (mood.id === 'normal' ? face.name : `${face.name}の${mood.name}`);

/** タイトルの見本を、今の顔と表情で並べ直す。 */
function showSample() {
  view.setFace(face.id, mood.id);
  for (const p of PARTS) view.placePart(p.id, p.x, p.y);
  $('mood-name').textContent = mood.name;
}

/** 顔を選ぶ。step だけ前後に送る。 */
function chooseFace(step) {
  face = FACES[(FACES.indexOf(face) + step + FACES.length) % FACES.length];
  store.set('face', face.id);
  best = Number(store.get(`best.${face.id}`)) || 0;
  showBest();
  $('face-name').textContent = face.name;
  mood = MOODS[0];
  game.timer = 0;
  showSample();
}

function showTitle(snap) {
  setPhase('title');
  $('left').textContent = '';
  chooseFace(0);
  layout(snap);
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startGame() {
  unlockAudio();
  // 前回と違う表情にする
  const others = MOODS.filter((m) => m !== mood);
  mood = others[Math.floor(Math.random() * others.length)];
  view.setFace(face.id, mood.id);
  game.queue = shuffle(PARTS);
  game.placed = [];
  game.queue.forEach((p, i) => view.stackAt(p.id, i, true));
  loadNext();
  layout(false);
}

function loadNext() {
  game.part = game.queue.shift();
  view.loadPart(game.part.id);
  game.queue.forEach((p, i) => view.stackAt(p.id, i, false));
  view.setGuide(game.part);
  $('left').textContent = `お題: ${mood.name}\n${game.part.label}  のこり${game.queue.length + 1}発`;
  view.setControls(0, 0);
  view.setPowerMark(idealShot(game.part).power);
  setPhase('load');
}

function announce(text, tone) {
  const call = $('call');
  call.textContent = text;
  call.className = '';
  void call.offsetWidth; // アニメーションを最初から
  call.className = `show ${tone}`;
}

function toSample(e) {
  const scale = 360 / app.clientWidth;
  return { x: e.clientX * scale, y: e.clientY * scale, t: e.timeStamp / 1000 };
}

function startSwipe(e) {
  if (swipe || e.button !== 0 || !['load', 'aim'].includes(game.phase) || e.target.closest('button')) return;
  swipe = { id: e.pointerId, samples: [toSample(e)] };
  app.setPointerCapture?.(e.pointerId);
}

function moveSwipe(e) {
  if (e.pointerId !== swipe?.id) return;
  // 画面更新の間にまとめられた途中の動きも使う
  const steps = e.getCoalescedEvents?.() ?? [];
  swipe.samples.push(...(steps.length ? steps : [e]).map(toSample));
  if (game.phase !== 'aim') return;
  // なぞっている間、矢印とゲージを指に合わせる
  const move = readSwipe(swipe.samples, e.timeStamp / 1000);
  const angle = move && view.aimAngle(move.dx, move.dy);
  if (move && Math.abs(angle) <= SWIPE.maxAngle) view.setControls(angle, powerFromSpeed(move.speed));
}

function endSwipe(e) {
  if (e.pointerId !== swipe?.id) return;
  const { samples } = swipe;
  swipe = null;
  if (game.phase !== 'aim' || turned()) return;
  // 速いスワイプでは途中の通知がないことがあるので、離した位置も使う
  const end = toSample(e);
  const last = samples.at(-1);
  if (end.x !== last.x || end.y !== last.y) samples.push(end);
  const move = readSwipe(samples, end.t);
  const angle = move && view.aimAngle(move.dx, move.dy);
  if (!move || move.speed < SWIPE.minSpeed || Math.abs(angle) > SWIPE.maxAngle) {
    view.setControls(0, 0);
    announce('上へシュッと!', 'hint');
    return;
  }
  fire(angle, powerFromSpeed(move.speed));
}

function fire(angle, power) {
  view.setControls(angle, power);
  const shot = assistShot(game.part, angle, power);
  game.shot = createShot(shot.angle, shot.power);
  game.accumulator = 0;
  sound.fire(power);
  setPhase('fly');
}

function land() {
  const { part, shot } = game;
  const points = scorePart(part, shot);
  game.placed.push({ id: part.id, label: part.label, weight: part.weight, x: shot.x, y: shot.y, rotation: shot.rotation, points });
  const rate = points / part.weight;
  const [text, tone] =
    rate > 0.95 ? ['ピタリ!', 'great'] : rate > 0.7 ? ['いいね!', 'good'] : rate > 0.3 ? ['おしい', 'ok'] : ['あちゃ〜', 'bad'];
  announce(text, tone);
  sound.land();
  if (rate > 0.7) sound.nice();
  navigator.vibrate?.(20);
  setPhase(game.queue.length ? 'next' : 'reveal');
}

function showResult() {
  game.score = totalScore(game.placed.map((p) => p.points));
  const isBest = game.score > best;
  if (isBest) {
    best = game.score;
    store.set(`best.${face.id}`, String(best));
    showBest();
  }
  view.setGuide(null);
  $('grade').textContent = gradeFor(game.score);
  $('new-best').hidden = !isBest;
  $('detail').replaceChildren(...PARTS.map((part) => {
    const { points } = game.placed.find((p) => p.id === part.id);
    const item = document.createElement('li');
    const value = document.createElement('b');
    value.textContent = (Math.floor(points * 10 + 1e-9) / 10).toFixed(1);
    item.append(part.label, value, ` / ${part.weight}`);
    return item;
  }));
  $('score').textContent = '0';
  $('left').textContent = '';
  setPhase('result');
  layout(false);
  sound.result();
}

function tick(dt) {
  game.timer += dt;
  if (game.phase === 'title' && game.timer > 2) {
    game.timer = 0;
    mood = MOODS[(MOODS.indexOf(mood) + 1) % MOODS.length];
    showSample();
  } else if (game.phase === 'load' && game.timer >= LOAD_TIME) {
    setPhase('aim');
  } else if (game.phase === 'fly') {
    game.accumulator += dt;
    while (game.accumulator >= PHYSICS.step && !game.shot.stopped) {
      game.accumulator -= PHYSICS.step;
      const wall = stepShot(game.shot);
      if (wall) {
        view.flash(wall);
        sound.bounce();
      }
    }
    view.flyPart(game.part.id, game.shot, game.placed);
    if (game.shot.stopped) land();
  } else if (game.phase === 'next' && game.timer > 0.35) {
    loadNext();
  } else if (game.phase === 'reveal' && game.timer > 0.9) {
    showResult();
  } else if (game.phase === 'result') {
    const t = Math.min(1, game.timer / 1.3);
    $('score').textContent = String(Math.round(game.score * (1 - (1 - t) ** 3)));
  }
}

async function share() {
  const text = `ハイパー福笑い「${themeName()}」で${game.score}点!「${gradeFor(game.score)}」`;
  const blob = await view.snapshot(`${game.score}点`, `${gradeFor(game.score)} | ハイパー福笑い・${themeName()}`);
  if (!blob) return;
  const file = new File([blob], 'hyper-fukuwarai.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, url: location.href });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

const landscape = window.matchMedia('(orientation: landscape) and (pointer: coarse) and (max-height: 500px)');
const turned = () => landscape.matches;

function showMute() {
  setMuted(muted);
  $('mute').textContent = muted ? '🔇' : '🔊';
  $('mute').setAttribute('aria-pressed', String(muted));
}

function bind() {
  $('start').addEventListener('click', startGame);
  $('again').addEventListener('click', startGame);
  $('change').addEventListener('click', () => showTitle(false));
  $('prev').addEventListener('click', () => chooseFace(-1));
  $('next').addEventListener('click', () => chooseFace(1));
  $('share').addEventListener('click', share);
  $('mute').addEventListener('click', () => {
    muted = !muted;
    store.set('muted', muted ? '1' : '0');
    unlockAudio();
    showMute();
  });
  app.addEventListener('pointerdown', startSwipe);
  app.addEventListener('pointermove', moveSwipe);
  app.addEventListener('pointerup', endSwipe);
  app.addEventListener('pointercancel', (e) => { if (e.pointerId === swipe?.id) swipe = null; });
  // 着信などで音が止まったあとの復帰用
  app.addEventListener('pointerup', unlockAudio);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  new ResizeObserver(() => layout(true)).observe(app);
}

function start() {
  try {
    view = createView($('stage'));
  } catch (error) {
    console.error(error);
    $('unsupported').hidden = false;
    return;
  }
  showMute();
  bind();
  showTitle(true);
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    // 画面を離れていた時間は進めない
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (turned()) return;
    tick(dt);
    view.update(dt);
  };
  requestAnimationFrame(loop);
}

start();
