import { LOAD_TIME, PARTS, PHYSICS } from './config.js';
import { aimAt, createShot, powerAt, stepShot } from './physics.js';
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
  phase: 'title', clock: 0, timer: 0, aim: 0, power: 0,
  aimOffset: 0, powerOffset: 0, queue: [], part: null, shot: null, placed: [], score: 0,
};
let best = Number(store.get('best')) || 0;
let muted = store.get('muted') === '1';
let view;

function setPhase(phase) {
  game.phase = phase;
  game.timer = 0;
  app.dataset.phase = phase;
  $('fire').disabled = phase !== 'aim';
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
  const bottom = inApp(panel ?? $('fire')).top - 8;
  view.frame(panel ? 'face' : 'play', { left: 8, top, width: width - 16, height: Math.max(80, bottom - top) }, snap);
}

function showBest() {
  $('best').textContent = `ベスト ${best}点`;
}

function showTitle() {
  setPhase('title');
  for (const p of PARTS) view.placePart(p.id, p.x, p.y);
  layout(true);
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
  $('left').textContent = `${game.part.label}  のこり${game.queue.length + 1}発`;
  game.aimOffset = Math.random() * 100;
  game.powerOffset = Math.random() * 100;
  setPhase('load');
}

function fire() {
  if (game.phase !== 'aim' || turned()) return;
  // 最後に画面へ出した向きとパワーをそのまま使う
  game.shot = createShot(game.aim, game.power);
  game.accumulator = 0;
  sound.fire(game.power);
  setPhase('fly');
}

function land() {
  const { part, shot } = game;
  const points = scorePart(part, shot);
  game.placed.push({ id: part.id, label: part.label, weight: part.weight, x: shot.x, y: shot.y, rotation: shot.rotation, points });
  const rate = points / part.weight;
  const [text, tone] =
    rate > 0.95 ? ['ピタリ!', 'great'] : rate > 0.7 ? ['いいね!', 'good'] : rate > 0.3 ? ['おしい', 'ok'] : ['あちゃ〜', 'bad'];
  const call = $('call');
  call.textContent = text;
  call.className = '';
  void call.offsetWidth; // アニメーションを最初から
  call.className = `show ${tone}`;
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
    store.set('best', String(best));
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
  game.clock += dt;
  game.timer += dt;
  if (game.phase === 'load' || game.phase === 'aim') {
    game.aim = aimAt(game.clock + game.aimOffset);
    game.power = powerAt(game.clock + game.powerOffset);
    view.setControls(game.aim, game.power);
    if (game.phase === 'load' && game.timer >= LOAD_TIME) setPhase('aim');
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
  const text = `ハイパー福笑いで${game.score}点!「${gradeFor(game.score)}」`;
  const blob = await view.snapshot(`${game.score}点`, `${gradeFor(game.score)} | ハイパー福笑い`);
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
  $('share').addEventListener('click', share);
  $('mute').addEventListener('click', () => {
    muted = !muted;
    store.set('muted', muted ? '1' : '0');
    unlockAudio();
    showMute();
  });
  $('fire').addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    fire();
  });
  // 着信などで音が止まったあとの復帰用
  $('fire').addEventListener('pointerup', unlockAudio);
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || ['title', 'result'].includes(game.phase)) return;
    e.preventDefault();
    if (!e.repeat) fire();
  });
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
  showBest();
  showMute();
  bind();
  showTitle();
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
