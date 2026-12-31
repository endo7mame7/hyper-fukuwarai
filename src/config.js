// ゲームの調整値。docs/SPEC.md の4〜6章に対応する。
export const FIELD = { width: 300, height: 640 };
export const LANE_WIDTH = 60;
export const FACE = { x: 150, y: 210, rx: 105, ry: 135 };
// guide は点線の色。肌の色に埋もれないように選ぶ
export const FACES = [
  { id: 'okame', name: 'おかめさん', guide: 'rgb(190,30,30)' },
  { id: 'dad', name: 'ハゲのお父さん', guide: 'rgb(150,20,20)' },
  { id: 'oni', name: '怖い赤鬼', guide: 'rgb(255,240,190)' },
  { id: 'aunt', name: '厚化粧叔母さん', guide: 'rgb(110,30,140)' },
];
// 表情。プレイごとに1つ選ばれ、6つのパーツがその形になる
export const MOODS = [
  { id: 'normal', name: 'ふつう' },
  { id: 'smile', name: '笑顔' },
  { id: 'troubled', name: '困り顔' },
  { id: 'angry', name: '怒り顔' },
  { id: 'cry', name: '泣き顔' },
];
export const LAUNCHER = { x: 150, y: 570 };

export const AIM = { maxAngle: (35 * Math.PI) / 180, period: 1.7 };
export const POWER = { period: 1.3, minDistance: 150, range: 500 };

// 発射台の上でパーツが1回転する秒数と、飛行中に回る回数
export const SPIN = { period: 2.4, flightTurns: 2 };

export const PHYSICS = {
  step: 1 / 120,
  damping: 2.2,
  stopSpeed: 8,
  restitution: 0.8,
  radius: 16,
  spin: 0.004, // 壁に沿う速さ → 回転の速さ
};

export const PARTS = [
  { id: 'browL', label: '左眉', x: 105, y: 150, weight: 10 },
  { id: 'browR', label: '右眉', x: 195, y: 150, weight: 10 },
  { id: 'eyeL', label: '左目', x: 105, y: 190, weight: 20 },
  { id: 'eyeR', label: '右目', x: 195, y: 190, weight: 20 },
  { id: 'nose', label: '鼻', x: 150, y: 235, weight: 20 },
  { id: 'mouth', label: '口', x: 150, y: 290, weight: 20 },
];

export const SCORE = {
  perfectDistance: 4,
  zeroDistance: 100,
  exponent: 1.5,
  perfectAngle: 5,
  zeroAngle: 90,
  angleShare: 0.15,
};

export const GRADES = [
  [100, '神業!完全再現'],
  [80, '福笑い名人'],
  [60, 'なかなかの美形'],
  [40, '味のある顔'],
  [20, '前衛芸術'],
  [0, '顔、どこ行った?'],
];

export const LOAD_TIME = 0.35;
