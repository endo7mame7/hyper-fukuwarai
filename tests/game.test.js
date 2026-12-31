import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, PARTS, PHYSICS, SPIN, SWIPE } from '../src/config.js';
import { assistShot, createShot, idealShot, powerFromSpeed, readSwipe, stepShot } from '../src/physics.js';
import { gradeFor, scorePart, tiltDegrees, totalScore } from '../src/score.js';

function run(angle, power, onStep = () => {}) {
  const shot = createShot(angle, power);
  let steps = 0;
  while (!shot.stopped) {
    stepShot(shot);
    onStep(shot);
    assert.ok(++steps < 600, '5秒以内に止まる');
  }
  return shot;
}

test('スワイプが速いほどパワーが上がり、0〜1に収まる', () => {
  assert.equal(powerFromSpeed(0), 0);
  assert.equal(powerFromSpeed(SWIPE.minSpeed), 0);
  assert.equal(powerFromSpeed(99999), 1);
  for (let v = 300; v < SWIPE.maxSpeed; v += 100) assert.ok(powerFromSpeed(v) > powerFromSpeed(v - 100));
});

test('スワイプは離す直前の動きで測る', () => {
  // ゆっくり0.5秒なぞってから、右上へ速く払う
  const samples = Array.from({ length: 30 }, (_, i) => ({ x: 0, y: 600 - i, t: i / 60 }));
  const from = samples.at(-1);
  for (let i = 1; i <= 7; i++) samples.push({ x: i * 10, y: from.y - i * 20, t: from.t + i / 60 });
  const move = readSwipe(samples, samples.at(-1).t);
  assert.ok(Math.abs(move.speed - Math.hypot(10, 20) * 60) < 1);
  assert.ok(Math.abs(move.dx / -move.dy - 0.5) < 1e-9);
  const sparse = readSwipe([{ x: 0, y: 600, t: 0 }, { x: 0, y: 456, t: 0.12 }], 0.12);
  assert.ok(Math.abs(sparse.speed - 1200) < 1, '通知が2回しかなくても測れる');
  assert.equal(readSwipe(samples, samples.at(-1).t + 0.2), null, '止まってから離したら撃たない');
  assert.equal(readSwipe(samples.slice(0, 1), 0), null, 'タップでは撃たない');
});

test('目印どおりのパワーで正しい向きに撃つと、どのパーツも満点', () => {
  for (const part of PARTS) {
    const { angle, power } = idealShot(part);
    assert.ok(power > 0 && power < 1);
    assert.equal(scorePart(part, run(angle, power)), part.weight);
  }
});

test('補正は近い発射だけに効き、行き過ぎない', () => {
  const part = PARTS[2];
  const { angle, power } = idealShot(part);
  const near = assistShot(part, angle + 0.05, power + 0.03);
  assert.ok(near.angle > angle && near.angle < angle + 0.05);
  assert.ok(near.power > power && near.power < power + 0.03);
  const far = assistShot(part, angle + 0.5, power);
  assert.ok(Math.abs(far.angle - angle - 0.5) < 1e-9);
});

test('まっすぐ撃つと飛距離はパワーに比例する', () => {
  const shot = run(0, 0.5);
  assert.ok(Math.abs(shot.x - 150) < 1e-9);
  assert.ok(Math.abs(shot.y - (570 - 400)) < 5);
});

test('壁に当たらなければ、くるくる回ってまっすぐに止まる', () => {
  for (const power of [0, 0.3, 0.7]) {
    const shot = run(0.01, power);
    assert.equal(shot.bounces, 0);
    assert.ok(shot.rotation > 2 * Math.PI * (SPIN.flightTurns - 0.01));
    assert.ok(tiltDegrees(shot.rotation) < 1);
  }
});

test('どの向きとパワーでも盤面の外に出ない', () => {
  const r = PHYSICS.radius;
  let bounced = 0;
  for (let a = -75; a <= 75; a += 2) {
    for (let p = 0; p <= 1; p += 0.05) {
      const end = run((a * Math.PI) / 180, p, (s) => {
        assert.ok(s.x >= r && s.x <= FIELD.width - r && s.y >= r && s.y <= FIELD.height - r);
      });
      if (end.bounces) bounced++;
    }
  }
  assert.ok(bounced > 0);
});

test('左右対称に撃つと、左右対称に止まり逆向きに回る', () => {
  const a = run(0.5, 0.8);
  const b = run(-0.5, 0.8);
  assert.ok(a.bounces > 0 && a.rotation !== 0);
  assert.ok(Math.abs(a.x + b.x - 300) < 1e-6);
  assert.ok(Math.abs(a.rotation + b.rotation) < 1e-9);
});

test('見本どおりなら100点、許容範囲の端でも100点', () => {
  assert.equal(totalScore(PARTS.map((p) => scorePart(p, { ...p, rotation: 0 }))), 100);
  const edge = PARTS.map((p) => scorePart(p, { x: p.x + 7.99, y: p.y, rotation: (7.99 * Math.PI) / 180 }));
  assert.equal(totalScore(edge), 100);
});

test('120以上離れると0点', () => {
  assert.equal(totalScore(PARTS.map((p) => scorePart(p, { x: p.x, y: p.y + 120, rotation: 0 }))), 0);
});

test('傾きだけがずれると、減点は最大15%', () => {
  const p = PARTS[4];
  assert.ok(Math.abs(scorePart(p, { ...p, rotation: Math.PI }) - 17) < 1e-9);
  assert.ok(Math.abs(tiltDegrees(-1.5 * Math.PI) - 90) < 1e-9);
  assert.ok(tiltDegrees(2 * Math.PI) < 1e-9);
});

test('評価の境界', () => {
  assert.equal(gradeFor(100), '神業!完全再現');
  assert.equal(gradeFor(99), '福笑い名人');
  assert.equal(gradeFor(0), '顔、どこ行った?');
});
