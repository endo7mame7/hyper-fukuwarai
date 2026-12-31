// 効果音はすべてその場で合成する。
let ctx = null;
let muted = false;

export const setMuted = (value) => { muted = value; };

/** iOSではタップ中に呼ばないと音が出ない。 */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {
    ctx = null; // 音なしで続ける
  }
}

function tone(from, to, duration, { type = 'sine', volume = 0.2, delay = 0 } = {}) {
  if (!ctx || muted || ctx.state !== 'running') return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration);
}

export const sound = {
  fire: (power) => tone(180 + power * 160, 60, 0.25, { type: 'triangle', volume: 0.35 }),
  bounce: () => tone(720, 420, 0.09, { type: 'square', volume: 0.07 }),
  land: () => tone(240, 110, 0.12, { volume: 0.35 }),
  nice: () => [660, 880].forEach((f, i) => tone(f, f, 0.18, { delay: i * 0.08, volume: 0.15 })),
  result: () =>
    [392, 440, 523, 587, 784].forEach((f, i) =>
      tone(f, f, 0.35, { type: 'triangle', delay: i * 0.11, volume: 0.18 })),
};
