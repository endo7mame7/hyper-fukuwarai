// 盤面(平面)上の動き。角度は画面で見て時計回りが正。描画には依存しない。
import { ASSIST, FIELD, LAUNCHER, PHYSICS, POWER, SPIN, SWIPE } from './config.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** スワイプの速さをパワー(0〜1)に直す。平方根にして、速さのばらつきをやわらげる。 */
export function powerFromSpeed(speed) {
  const min = Math.sqrt(SWIPE.minSpeed);
  return clamp((Math.sqrt(speed) - min) / (Math.sqrt(SWIPE.maxSpeed) - min), 0, 1);
}

/**
 * 指の軌跡 [{ x, y, t }](t は秒)から、離す直前の動きを求める。
 * 止まっていた、または動きが小さすぎるときは null。
 */
export function readSwipe(samples, releasedAt) {
  const last = samples.at(-1);
  if (!last || releasedAt - last.t > SWIPE.hold) return null;
  // 通知が少ない端末では範囲内が1点だけになるので、その1つ前から測る
  const start = samples.findIndex((s) => s.t >= last.t - SWIPE.window);
  const first = samples[Math.max(0, Math.min(start, samples.length - 2))];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const travel = Math.hypot(dx, dy);
  if (travel < SWIPE.minTravel) return null;
  return { dx, dy, speed: travel / Math.max(last.t - first.t, 0.008) };
}

/** 壁を使わずに、正しい位置でちょうど止まる向きとパワー。 */
export function idealShot(part) {
  const dx = part.x - LAUNCHER.x;
  const dy = LAUNCHER.y - part.y;
  const distance = Math.hypot(dx, dy) + PHYSICS.stopSpeed / PHYSICS.damping;
  return { angle: Math.atan2(dx, dy), power: (distance - POWER.minDistance) / POWER.range };
}

/** 正しい向きとパワーに近い発射を、少しだけ引き寄せる。 */
export function assistShot(part, angle, power) {
  const ideal = idealShot(part);
  const da = angle - ideal.angle;
  const dp = power - ideal.power;
  const off = Math.max(Math.abs(da) / ASSIST.angle, (Math.abs(dp) * POWER.range) / ASSIST.distance);
  const keep = 1 - ASSIST.strength * Math.max(0, 1 - off);
  return { angle: ideal.angle + da * keep, power: ideal.power + dp * keep };
}

/** 発射する。飛行中に回り、壁に当たらなければまっすぐに戻って止まる。 */
export function createShot(angle, power) {
  const speed = (POWER.minDistance + POWER.range * power) * PHYSICS.damping;
  // 止まるまでにちょうど整数回まわる速さ。右へ撃つと時計回り
  const turn = (2 * Math.PI * SPIN.flightTurns * PHYSICS.damping) / (1 - PHYSICS.stopSpeed / speed);
  return {
    x: LAUNCHER.x,
    y: LAUNCHER.y,
    vx: speed * Math.sin(angle),
    vy: -speed * Math.cos(angle),
    rotation: 0,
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
