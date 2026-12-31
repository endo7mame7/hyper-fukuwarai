// 盤面(平面)上の動き。角度は画面で見て時計回りが正。描画には依存しない。
import { AIM, FIELD, LAUNCHER, PHYSICS, POWER, SPIN } from './config.js';

export const aimAt = (t) => AIM.maxAngle * Math.sin((2 * Math.PI * t) / AIM.period);

export function powerAt(t) {
  const phase = (((t / POWER.period) % 1) + 1) % 1;
  return phase < 0.5 ? phase * 2 : 2 - phase * 2;
}

export const tiltAt = (t) => (2 * Math.PI * t) / SPIN.period;

/** 発射する。壁に当たらなければ、発射時の傾き rotation のまま止まる。 */
export function createShot(angle, power, rotation = 0) {
  const speed = (POWER.minDistance + POWER.range * power) * PHYSICS.damping;
  // 止まるまでにちょうど整数回まわる速さ。右へ撃つと時計回り
  const turn = (2 * Math.PI * SPIN.flightTurns * PHYSICS.damping) / (1 - PHYSICS.stopSpeed / speed);
  return {
    x: LAUNCHER.x,
    y: LAUNCHER.y,
    vx: speed * Math.sin(angle),
    vy: -speed * Math.cos(angle),
    rotation,
    spin: angle < 0 ? -turn : turn,
    bounces: 0,
    stopped: false,
  };
}

/** 固定刻み1回分だけ進める。壁に当たったら壁の名前、なければ null を返す。 */
export function stepShot(s) {
  if (s.stopped) return null;
  const { step, damping, stopSpeed, restitution: e, radius: r, spin } = PHYSICS;
  const decay = Math.exp(-damping * step);
  const travel = (1 - decay) / damping;
  s.x += s.vx * travel;
  s.y += s.vy * travel;
  s.rotation += s.spin * travel;
  s.vx *= decay;
  s.vy *= decay;
  s.spin *= decay;

  let wall = null;
  const right = FIELD.width - r;
  const bottom = FIELD.height - r;
  if (s.x < r) {
    s.x = r + (r - s.x) * e;
    s.vx *= -e;
    s.spin -= s.vy * spin;
    wall = 'left';
  } else if (s.x > right) {
    s.x = right - (s.x - right) * e;
    s.vx *= -e;
    s.spin += s.vy * spin;
    wall = 'right';
  }
  if (s.y < r) {
    s.y = r + (r - s.y) * e;
    s.vy *= -e;
    s.spin += s.vx * spin;
    wall = 'top';
  } else if (s.y > bottom) {
    s.y = bottom - (s.y - bottom) * e;
    s.vy *= -e;
    s.spin -= s.vx * spin;
    wall = 'bottom';
  }
  if (wall) s.bounces++;
  if (Math.hypot(s.vx, s.vy) <= stopSpeed) s.stopped = true;
  return wall;
}
