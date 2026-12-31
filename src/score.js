import { GRADES, SCORE } from './config.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** 傾き(ラジアン)を、見本からのずれ 0〜180° に直す。 */
export function tiltDegrees(rotation) {
  const deg = Math.abs((rotation * 180) / Math.PI) % 360;
  return deg > 180 ? 360 - deg : deg;
}

export function scorePart(part, placed) {
  const distance = Math.hypot(placed.x - part.x, placed.y - part.y);
  const position =
    clamp01(1 - (distance - SCORE.perfectDistance) / (SCORE.zeroDistance - SCORE.perfectDistance)) **
    SCORE.exponent;
  const tilt = clamp01(
    1 - (tiltDegrees(placed.rotation) - SCORE.perfectAngle) / (SCORE.zeroAngle - SCORE.perfectAngle),
  );
  return part.weight * position * (1 - SCORE.angleShare + SCORE.angleShare * tilt);
}

export const totalScore = (points) => Math.floor(points.reduce((a, b) => a + b, 0) + 1e-9);

export const gradeFor = (score) => GRADES.find(([min]) => score >= min)[1];
