import test from 'node:test';
import assert from 'node:assert/strict';
import { AIM, FIELD, PARTS, PHYSICS, SPIN } from '../src/config.js';
import { aimAt, createShot, powerAt, stepShot } from '../src/physics.js';
import { gradeFor, scorePart, tiltDegrees, totalScore } from '../src/score.js';

function run(angle, power, onStep = () => {}, rotation = 0) {
  const shot = createShot(angle, power, rotation);
  let steps = 0;
  while (!shot.stopped) {
    stepShot(shot);
    onStep(shot);
    assert.ok(++steps < 600, '5秒以内に止まる');
  }
  return shot;
}

test('針は±35°、パワーは0〜1の範囲で動く', () => {
  for (let t = -5; t < 5; t += 0.01) {
    assert.ok(Math.abs(aimAt(t)) <= AIM.maxAngle);
    assert.ok(powerAt(t) >= 0 && powerAt(t) <= 1);
  }
  assert.equal(powerAt(0), 0);
  assert.ok(Math.abs(powerAt(0.65) - 1) < 1e-9);
});

test('まっすぐ撃つと飛距離はパワーに比例する', () => {
  const shot = run(0, 0.5);
  assert.ok(Math.abs(shot.x - 150) < 1e-9);
  assert.ok(Math.abs(shot.y - (570 - 400)) < 5);
});

test('壁に当たらなければ、くるくる回って発射時の傾きで止まる', () => {
  for (const power of [0, 0.3, 0.7]) {
    for (const tilt of [0, 1, 4]) {
      const shot = run(0.01, power, () => {}, tilt);
      assert.equal(shot.bounces, 0);
      assert.ok(shot.rotation - tilt > 2 * Math.PI * (SPIN.flightTurns - 0.01));
      assert.ok(tiltDegrees(shot.rotation - tilt) < 1);
    }
  }
});

test('どの向きとパワーでも盤面の外に出ない', () => {
  const r = PHYSICS.radius;
  let bounced = 0;
  for (let a = -35; a <= 35; a += 1) {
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
  const edge = PARTS.map((p) => scorePart(p, { x: p.x + 3.99, y: p.y, rotation: (4.99 * Math.PI) / 180 }));
  assert.equal(totalScore(edge), 100);
});

test('100以上離れると0点', () => {
  assert.equal(totalScore(PARTS.map((p) => scorePart(p, { x: p.x, y: p.y + 100, rotation: 0 }))), 0);
});

test('傾きだけがずれると、減点は最大15%', () => {
  const p = PARTS[4];
  assert.ok(Math.abs(scorePart(p, { ...p, rotation: Math.PI }) - 17) < 1e-9);
  assert.ok(Math.abs(tiltDegrees(-1.5 * Math.PI) - 90) < 1e-9);
  assert.ok(tiltDegrees(2 * Math.PI) < 1e-9);
});

test('達成できる発射が全パーツにある', () => {
  for (const part of PARTS) {
    let best = 0;
    for (let a = -35; a <= 35; a += 0.5)
      for (let p = 0; p <= 1; p += 0.01)
        best = Math.max(best, scorePart(part, run((a * Math.PI) / 180, p)) / part.weight);
    assert.ok(best > 0.97, `${part.label}: ${best}`);
  }
});

test('評価の境界', () => {
  assert.equal(gradeFor(100), '神業!完全再現');
  assert.equal(gradeFor(99), '福笑い名人');
  assert.equal(gradeFor(0), '顔、どこ行った?');
});
