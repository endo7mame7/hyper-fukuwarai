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

export const POWER = { minDistance: 150, range: 500 };

// スワイプ。速さは、画面の幅を360としたときの 1秒あたりの移動量
export const SWIPE = {
  window: 0.1, // 指を離す直前の何秒間で測るか
  hold: 0.08, // 離す前にこれ以上止まっていたら撃たない
  minTravel: 12,
  minSpeed: 200, // パワー0%
  maxSpeed: 3600, // パワー100%
  maxAngle: (75 * Math.PI) / 180,
};

// ねらいの補正。正しい位置に近い発射ほど強く引き寄せる
export const ASSIST = { strength: 0.7, angle: (24 * Math.PI) / 180, distance: 200 };

export const SPIN = { flightTurns: 2 }; // 飛行中に回る回数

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
  perfectDistance: 8,
  zeroDistance: 120,
  exponent: 1.5,
  perfectAngle: 8,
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
