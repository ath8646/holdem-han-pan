// 소리는 전부 Web Audio 로 그 자리에서 만든다(파일 없음). 진동은 되는 기기에서만.
let ctx = null, master = null, noise = null;
let lastChip = 0, voices = 0;
export const Snd = { on: true, haptic: true };

// 첫 터치(클릭) 안에서 불러야 소리가 열린다
Snd.unlock = () => {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
};

function env(g, t, peak, dur, attack) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + (attack || 0.002));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone(t, f0, f1, peak, dur, type) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, peak, dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(t, f0, f1, q, peak, dur, attack, kind) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  f.type = kind || 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, peak, dur, attack);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
}
const ready = () => Snd.on && ctx && ctx.state === 'running';
const T = (d) => ctx.currentTime + (d || 0);

// 세라믹 칩이 부딪히는 소리: 짧은 고음 두 겹 + 바람 소리 한 점 + 낮은 몸통
Snd.chip = (vel, pitch, delay) => {
  if (!ready()) return;
  const n = performance.now();
  if (n - lastChip < 9 && !delay) return; // 한꺼번에 떨어질 때 뭉개지지 않게
  if (!delay) lastChip = n;
  const v = vel ?? 0.8, p = (pitch || 1) * (0.93 + Math.random() * 0.14), t = T(delay);
  tone(t, 2650 * p, 2500 * p, 0.11 * v, 0.045);
  tone(t, 5050 * p, 4800 * p, 0.05 * v, 0.028);
  hiss(t, 4300, 0, 1.1, 0.16 * v, 0.02);
  tone(t, 330, 170, 0.07 * v, 0.04);
};
Snd.deal = (delay) => { if (ready()) hiss(T(delay), 1700, 5200, 0.8, 0.085, 0.085, 0.008); };
Snd.flip = (delay) => { if (!ready()) return; const t = T(delay); hiss(t, 2600, 0, 0.7, 0.11, 0.02, 0.001, 'highpass'); tone(t, 150, 90, 0.1, 0.055); };
// 카드 스킨(세트)마다 다른 소리 (나눠 줄 때 deal · 내려앉을 때 land · 뒤집을 때 flip · 올인 allin · 접을 때 fold · 팟을 가져갈 때 win).
// 없는 스킨이면 false 를 돌려주고 기본 소리를 쓴다.
const SKIN = {
  crane: { // 종이가 스치는 소리
    deal: (t) => hiss(t, 2400, 6200, 0.9, 0.07, 0.11, 0.01),
    land: (t) => hiss(t, 3200, 0, 1.4, 0.05, 0.03, 0.001),
    flip: (t) => { hiss(t, 3400, 0, 0.7, 0.1, 0.03, 0.001, 'highpass'); hiss(t + 0.04, 2200, 5000, 1, 0.04, 0.07, 0.01); },
    allin: (t) => { for (let i = 0; i < 7; i++) hiss(t + i * 0.045, 2000 + i * 300, 5600, 1, 0.06, 0.09, 0.005); },
    fold: (t) => { hiss(t, 3600, 0, 1.2, 0.07, 0.03, 0.001, 'highpass'); hiss(t + 0.07, 3000, 0, 1.2, 0.06, 0.03, 0.001, 'highpass'); hiss(t + 0.2, 1800, 5200, 0.9, 0.05, 0.16, 0.02); }, // 접는 소리, 날아오르는 소리
    win: (t) => { for (let i = 0; i < 6; i++) hiss(t + 0.22 + i * 0.05, 2400 + i * 260, 6000, 1, 0.05, 0.1, 0.005); tone(t + 0.5, 1568, 1568, 0.028, 0.4); tone(t + 0.58, 2093, 2093, 0.024, 0.5); },
  },
  frost: { // 얼음 위를 미끄러지고, 유리처럼 울린다
    deal: (t) => hiss(t, 5200, 2600, 1.2, 0.055, 0.2, 0.02),
    land: (t) => { tone(t, 2350, 2100, 0.055, 0.24); tone(t + 0.03, 3520, 3300, 0.028, 0.2); },
    flip: (t) => { tone(t, 2800, 2500, 0.05, 0.18); hiss(t, 6000, 0, 1.5, 0.04, 0.02, 0.001, 'highpass'); },
    allin: (t) => { [1760, 2349, 2794, 3520].forEach((f, i) => tone(t + i * 0.04, f, f * 0.96, 0.04, 0.6)); hiss(t, 7000, 2000, 1, 0.05, 0.5, 0.01, 'highpass'); },
    fold: (t) => { tone(t, 1200, 600, 0.04, 0.05, 'triangle'); t += 0.3; hiss(t, 7000, 0, 0.9, 0.09, 0.025, 0.001, 'highpass'); [3951, 3136, 4699, 3520].forEach((f, i) => tone(t + 0.02 + i * 0.035, f, f * 0.97, 0.022, 0.18)); }, // 얼었다가 깨진다
    win: (t) => { t += 0.24; [3520, 2794, 2349, 1760, 2349].forEach((f, i) => tone(t + i * 0.06, f, f * 0.995, 0.03, 0.55)); hiss(t, 8000, 3000, 1, 0.04, 0.6, 0.02, 'highpass'); },
  },
  firefly: { // 조용히 떠오르는 소리
    deal: (t) => hiss(t, 700, 1500, 0.5, 0.045, 0.26, 0.08),
    land: (t) => { tone(t, 660, 990, 0.04, 0.3); tone(t + 0.05, 1320, 1480, 0.018, 0.26); },
    flip: (t) => { tone(t, 520, 1040, 0.045, 0.22); hiss(t, 900, 1800, 0.5, 0.03, 0.18, 0.05); },
    allin: (t) => { [523, 784, 1047, 1568].forEach((f, i) => tone(t + i * 0.09, f, f * 1.01, 0.035, 0.7)); hiss(t, 600, 2400, 0.5, 0.04, 0.9, 0.2); },
    fold: (t) => { hiss(t, 500, 1600, 0.5, 0.05, 0.4, 0.08); tone(t + 0.06, 660, 990, 0.03, 0.35); tone(t + 0.16, 990, 1320, 0.02, 0.3); },
    win: (t) => { t += 0.3; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(t + i * 0.1, f, f * 1.01, 0.03, 0.8)); hiss(t, 700, 2600, 0.5, 0.035, 1.1, 0.25); },
  },
  bolt: { // 짧게 찢어지는 전기 소리
    deal: (t) => hiss(t, 6000, 1200, 0.5, 0.11, 0.06, 0.001, 'highpass'),
    land: (t) => { tone(t, 1800, 90, 0.15, 0.12, 'sawtooth'); hiss(t, 3000, 600, 0.4, 0.12, 0.1, 0.001); },
    flip: (t) => { tone(t, 2400, 200, 0.09, 0.07, 'square'); hiss(t, 5000, 0, 0.6, 0.09, 0.03, 0.001, 'highpass'); },
    allin: (t) => { hiss(t, 5000, 300, 0.4, 0.2, 0.12, 0.001); tone(t, 1400, 60, 0.18, 0.2, 'sawtooth'); hiss(t + 0.08, 220, 80, 0.7, 0.16, 0.9, 0.02, 'lowpass'); },
    fold: (t) => { tone(t, 2200, 120, 0.12, 0.09, 'sawtooth'); hiss(t, 5000, 800, 0.5, 0.1, 0.07, 0.001); hiss(t + 0.24, 3000, 0, 0.6, 0.06, 0.04, 0.001, 'highpass'); }, // 찌릿, 덱에 꽂힐 때 딱
    win: (t) => { t += 0.26; hiss(t, 6000, 400, 0.4, 0.22, 0.14, 0.001); tone(t, 1500, 60, 0.18, 0.22, 'sawtooth'); hiss(t + 0.06, 260, 60, 0.7, 0.2, 1.2, 0.03, 'lowpass'); hiss(t + 0.14, 4000, 0, 0.5, 0.08, 0.05, 0.001, 'highpass'); hiss(t + 0.26, 4000, 0, 0.5, 0.07, 0.05, 0.001, 'highpass'); }, // 천둥
  },
  gear: { // 딱딱 끊어지는 태엽 소리
    deal: (t) => { for (const d of [0, 0.062, 0.124]) tone(t + d, 1900, 1500, 0.045, 0.018, 'square'); },
    land: (t) => { tone(t, 210, 120, 0.2, 0.08); tone(t, 2600, 2200, 0.05, 0.03, 'square'); },
    flip: (t) => tone(t, 1700, 1300, 0.06, 0.02, 'square'),
    tick: (t) => { tone(t, 2300, 1800, 0.07, 0.025, 'square'); tone(t, 180, 110, 0.14, 0.06); },
    allin: (t) => { for (let i = 0; i < 6; i++) { tone(t + i * 0.08, 2300, 1800, 0.06, 0.025, 'square'); tone(t + i * 0.08, 200, 120, 0.1, 0.05); } tone(t + 0.5, 150, 80, 0.22, 0.2); },
    fold: (t) => { for (let i = 0; i < 4; i++) tone(t + 0.04 + i * 0.075, 2300, 1800, 0.06, 0.022, 'square'); tone(t + 0.36, 160, 90, 0.18, 0.1); }, // 똑딱똑딱 철컥
    win: (t) => { t += 0.18; for (let i = 0; i < 8; i++) { tone(t + i * 0.08, 2300, 1800, 0.05, 0.022, 'square'); tone(t + i * 0.08, 190, 120, 0.07, 0.04); } [1319, 1976].forEach((f, i) => tone(t + 0.62 + i * 0.05, f, f, 0.04, 0.7)); },
  },
  najeon: { // 맑은 종소리 세 음
    deal: (t) => hiss(t, 1800, 3600, 0.6, 0.045, 0.22, 0.05),
    land: (t) => [1568, 2093, 2637].forEach((f, i) => tone(t + i * 0.05, f, f, 0.032, 0.42)),
    flip: (t) => { tone(t, 1760, 1760, 0.04, 0.32); tone(t + 0.07, 2637, 2637, 0.03, 0.36); },
    allin: (t) => [1047, 1319, 1568, 2093, 2637].forEach((f, i) => { tone(t + i * 0.07, f, f, 0.035, 0.7); tone(t + i * 0.07, f * 2, f * 2, 0.01, 0.4, 'triangle'); }),
    fold: (t) => { hiss(t, 1600, 3600, 0.6, 0.03, 0.3, 0.05); tone(t + 0.3, 2093, 2093, 0.03, 0.45); tone(t + 0.39, 2637, 2637, 0.025, 0.5); },
    win: (t) => { t += 0.24; [1319, 1568, 2093, 2637, 3136].forEach((f, i) => { tone(t + i * 0.08, f, f, 0.032, 0.8); tone(t + i * 0.08, f * 2, f * 2, 0.008, 0.5, 'triangle'); }); },
  },
  hole: { // 낮게 울리며 빨려 드는 소리
    deal: (t) => { hiss(t, 400, 2600, 0.9, 0.075, 0.22, 0.03); tone(t, 110, 70, 0.07, 0.2); },
    land: (t) => { tone(t, 196, 98, 0.15, 0.3); tone(t, 1480, 740, 0.035, 0.24); },
    flip: (t) => { hiss(t, 800, 3200, 1, 0.075, 0.18, 0.02); tone(t + 0.02, 147, 294, 0.06, 0.2); },
    allin: (t) => { hiss(t, 3000, 300, 0.8, 0.09, 0.48, 0.05); tone(t, 220, 55, 0.14, 0.5); tone(t + 0.48, 60, 140, 0.22, 0.4); hiss(t + 0.48, 400, 3000, 0.7, 0.08, 0.35, 0.01); },
    fold: (t) => { hiss(t, 2600, 300, 0.8, 0.08, 0.4, 0.04); tone(t, 330, 70, 0.1, 0.42); tone(t + 0.42, 90, 160, 0.08, 0.12); }, // 빨려 든다
    win: (t) => { hiss(t, 3000, 300, 0.8, 0.09, 0.5, 0.05); tone(t, 220, 55, 0.14, 0.5); tone(t + 0.52, 55, 150, 0.24, 0.45); hiss(t + 0.52, 300, 3600, 0.7, 0.09, 0.4, 0.01); },
  },
  crown: { // 금빛 종소리와 나팔 (랭킹 1등 전용)
    deal: (t) => { hiss(t, 4000, 9000, 1.2, 0.035, 0.18, 0.02, 'highpass'); tone(t + 0.05, 2637, 2637, 0.018, 0.25); },
    land: (t) => { tone(t, 2093, 2093, 0.035, 0.3); tone(t + 0.03, 3136, 3136, 0.02, 0.3); hiss(t, 6000, 0, 1, 0.03, 0.02, 0.001, 'highpass'); },
    flip: (t) => [1568, 2349, 3136].forEach((f, i) => tone(t + i * 0.035, f, f, 0.03, 0.35)),
    allin: (t) => { for (let i = 0; i < 8; i++) tone(t + i * 0.03, 110, 80, 0.06, 0.05); [523, 659, 784, 1047].forEach((f) => brass(t + 0.26, f, 0.9, 0.8)); hiss(t + 0.26, 7000, 2000, 0.8, 0.05, 0.9, 0.005, 'highpass'); },
    fold: (t) => { [3136, 2637, 2093, 1568].forEach((f, i) => tone(t + i * 0.05, f, f * 0.98, 0.025, 0.25)); hiss(t, 5000, 2000, 1, 0.03, 0.3, 0.02, 'highpass'); },
    win: (t) => { // 빰·빰·빰·빠아암 → 화음 + 팀파니 + 심벌
      t += 0.18;
      [[0, 392, 0.12], [0.13, 392, 0.12], [0.26, 392, 0.12], [0.39, 523, 0.5]].forEach(([d, f, dur]) => brass(t + d, f, dur, 1));
      [523, 659, 784, 1047].forEach((f) => brass(t + 0.62, f, 0.95, 0.8));
      for (let i = 0; i < 6; i++) tone(t + 0.4 + i * 0.035, 98, 70, 0.08, 0.08);
      hiss(t + 0.62, 8000, 3000, 0.7, 0.06, 1.1, 0.005, 'highpass');
    },
  },
  // ───── 자수정 새 세트 ─────
  cherry: { // 통통 튀는 소리, 이기면 슬롯머신 잭팟
    deal: (t) => tone(t, 520, 820, 0.035, 0.09),
    land: (t) => { tone(t, 880, 1480, 0.05, 0.07); tone(t + 0.09, 1180, 1760, 0.03, 0.06); },
    flip: (t) => tone(t, 740, 1240, 0.04, 0.08),
    allin: (t) => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(t + i * 0.05, f, f * 1.5, 0.035, 0.08)); for (let i = 0; i < 6; i++) tone(t + 0.36 + i * 0.05, 1200 + i * 160, 1800 + i * 160, 0.03, 0.06); },
    fold: (t) => { tone(t, 380, 760, 0.04, 0.1); tone(t + 0.36, 1320, 1980, 0.035, 0.06); tone(t + 0.42, 1100, 1650, 0.03, 0.06); }, // 통 튀고, 톡톡
    win: (t) => { t += 0.2; for (let r = 0; r < 2; r++) [784, 988, 1175, 1568].forEach((f, i) => tone(t + r * 0.26 + i * 0.06, f, f, 0.03, 0.09, 'square')); [1047, 1319, 1568, 2093].forEach((f) => tone(t + 0.56, f, f, 0.026, 0.6)); for (let i = 0; i < 8; i++) tone(t + 0.6 + i * 0.05 + Math.random() * 0.02, 2200 + Math.random() * 1400, 2100, 0.022, 0.08); },
  },
  engrave: { // 종이에 판을 찍는 소리, 이기면 인장이 쿵
    deal: (t) => hiss(t, 900, 2600, 0.7, 0.06, 0.12, 0.02),
    land: (t) => { tone(t, 150, 95, 0.12, 0.09); hiss(t, 2400, 0, 1.2, 0.04, 0.025, 0.001); },
    flip: (t) => { hiss(t, 3200, 1400, 0.8, 0.07, 0.07, 0.004); tone(t + 0.03, 1760, 1760, 0.016, 0.25); },
    allin: (t) => { tone(t, 90, 55, 0.2, 0.3); hiss(t, 500, 0, 0.8, 0.12, 0.08, 0.001, 'lowpass'); [880, 1319, 1760].forEach((f, i) => tone(t + 0.2 + i * 0.07, f, f, 0.03, 0.6)); },
    fold: (t) => hiss(t, 2600, 900, 0.7, 0.06, 0.32, 0.02),
    win: (t) => { t += 0.2; [1319, 1760, 2093].forEach((f, i) => tone(t + i * 0.08, f, f, 0.026, 0.6)); t += 0.66; tone(t, 85, 50, 0.24, 0.32); hiss(t, 600, 0, 0.8, 0.14, 0.1, 0.001, 'lowpass'); hiss(t, 3000, 0, 1, 0.04, 0.03, 0.001); tone(t + 0.12, 1047, 1047, 0.03, 0.9); tone(t + 0.12, 1568, 1568, 0.02, 0.8); },
  },
  opera: { // 현이 스치고 팀파니가 울리고, 이기면 금관이 팡파르를 분다
    deal: (t) => { tone(t, 392, 440, 0.018, 0.2, 'triangle'); hiss(t, 900, 2000, 0.6, 0.03, 0.14, 0.03); },
    land: (t) => { tone(t, 98, 80, 0.12, 0.26); tone(t, 196, 194, 0.026, 0.32, 'triangle'); },
    flip: (t) => { tone(t, 784, 784, 0.03, 0.3, 'triangle'); tone(t + 0.05, 988, 988, 0.022, 0.32, 'triangle'); },
    allin: (t) => { for (let i = 0; i < 10; i++) tone(t + i * 0.035, 110, 82, 0.07, 0.06); [392, 523, 659, 784].forEach((f) => brass(t + 0.38, f, 0.8, 0.75)); hiss(t + 0.38, 7000, 2500, 0.8, 0.05, 0.8, 0.005, 'highpass'); },
    fold: (t) => [784, 659, 523].forEach((f, i) => tone(t + i * 0.07, f, f, 0.026, 0.3, 'triangle')),
    win: (t) => { t += 0.15; [[0, 392, 0.14], [0.16, 523, 0.14], [0.32, 659, 0.5]].forEach(([d, f, dur]) => brass(t + d, f, dur, 0.9)); [523, 659, 784, 1047].forEach((f) => brass(t + 0.52, f, 0.8, 0.7)); tone(t + 0.52, 98, 70, 0.14, 0.3); hiss(t + 0.52, 8000, 3000, 0.7, 0.05, 0.9, 0.005, 'highpass'); },
  },
  phoenix: { // 불길이 훅 일고 타닥타닥 튄다. 높은 소리 없이 낮고 굵게 (이기면 금관)
    deal: (t) => { hiss(t, 500, 2200, 0.9, 0.07, 0.2, 0.02); crackle(t + 0.05, 2, 0.12, 0.6); },
    land: (t) => { hiss(t, 900, 260, 0.7, 0.11, 0.26, 0.004, 'lowpass'); tone(t, 140, 90, 0.08, 0.2); crackle(t + 0.04, 3, 0.2, 0.7); },
    flip: (t) => { hiss(t, 260, 1500, 0.7, 0.16, 0.16, 0.004, 'lowpass'); tone(t, 120, 70, 0.12, 0.12); crackle(t + 0.03, 2, 0.1, 0.8); },
    allin: (t) => { hiss(t, 250, 1800, 0.6, 0.16, 0.7, 0.08, 'lowpass'); tone(t, 70, 98, 0.1, 0.7); crackle(t + 0.05, 8, 0.7, 1); [392, 494, 587, 784].forEach((f) => brass(t + 0.62, f, 0.5, 0.75)); },
    fold: (t) => { hiss(t, 1800, 500, 0.7, 0.09, 0.5, 0.03); tone(t, 220, 110, 0.04, 0.4); crackle(t + 0.03, 6, 0.45, 0.8); },
    win: (t) => {
      t += 0.12;
      hiss(t, 300, 2600, 0.6, 0.15, 0.5, 0.05, 'lowpass'); crackle(t, 10, 1, 1);
      hiss(t + 0.25, 200, 1200, 0.7, 0.14, 0.32, 0.01, 'lowpass'); tone(t + 0.25, 90, 55, 0.12, 0.3);
      brass(t + 0.35, 392, 0.12, 0.8); brass(t + 0.5, 523, 0.12, 0.8); [659, 784, 1047].forEach((f) => brass(t + 0.65, f, 0.7, 0.75));
      hiss(t + 0.65, 7000, 2500, 0.8, 0.05, 0.9, 0.005, 'highpass');
    },
  },
  gun: { // 리볼버: 찰칵 공이치기, 철컥 탄창, 탕 총소리, 팅 탄피 (sets.js 의 gun 효과와 같은 때)
    deal: (t) => { hiss(t, 1800, 3600, 0.8, 0.06, 0.07, 0.006); click(t + 0.05, 3400, 0.6); },
    land: (t) => { click(t, 2600, 0.9); tone(t, 180, 120, 0.06, 0.04); },
    flip: (t) => cock(t, 0.9),
    allin: (t) => { spinAt(t, [0.06, 0.13, 0.19, 0.24, 0.285, 0.325, 0.36], 1); cock(t + 0.42, 1); shot(t + 0.52, 1.1, 1); casing(t + 0.8, 0.9); },
    fold: (t) => { thud(t, 0.8); thud(t + 0.09, 0.6); },
    win: (t) => { [0.08, 0.23, 0.38].forEach((d, i) => shot(t + d, 1, 1 - i * 0.04)); casing(t + 0.55, 0.8); casing(t + 0.7, 0.55); spinAt(t + 0.72, [0.02, 0.06, 0.1, 0.14, 0.18, 0.22], 0.8); cock(t + 1, 0.8); },
  },
  skull: { // 낮게 깔린 울림 위로 수정이 울리고 부서진다
    deal: (t) => { hiss(t, 3000, 8000, 1, 0.05, 0.14, 0.01, 'highpass'); tone(t, 110, 98, 0.05, 0.2); },
    land: (t) => { tone(t, 2349, 2330, 0.04, 0.32); tone(t + 0.02, 3520, 3500, 0.02, 0.26); tone(t, 147, 120, 0.08, 0.22); },
    flip: (t) => { [1865, 2794].forEach((f, i) => tone(t + i * 0.035, f, f, 0.03, 0.3)); hiss(t, 7000, 0, 1, 0.04, 0.03, 0.001, 'highpass'); },
    allin: (t) => { [220, 262, 330].forEach((f) => tone(t, f, f, 0.05, 0.9, 'triangle')); [1760, 2093, 2637, 3520].forEach((f, i) => tone(t + 0.1 + i * 0.05, f, f, 0.026, 0.7)); t += 0.42; hiss(t, 7000, 0, 0.9, 0.12, 0.04, 0.001, 'highpass'); [4699, 3520, 5274, 3951].forEach((f, i) => tone(t + i * 0.03, f, f * 0.96, 0.024, 0.18)); },
    fold: (t) => { hiss(t + 0.16, 7000, 0, 0.9, 0.12, 0.04, 0.001, 'highpass'); [4699, 3520, 5274, 3951, 4186].forEach((f, i) => tone(t + 0.18 + i * 0.03, f, f * 0.96, 0.024, 0.16)); tone(t + 0.16, 120, 80, 0.07, 0.14); }, // 산산조각
    win: (t) => { t += 0.2; [220, 262, 330, 440].forEach((f) => tone(t, f, f, 0.04, 1.2, 'triangle')); [1319, 1568, 1976, 2637, 3136].forEach((f, i) => tone(t + 0.1 + i * 0.07, f, f, 0.026, 0.8)); t += 0.6; hiss(t, 7000, 0, 0.9, 0.14, 0.05, 0.001, 'highpass'); [5274, 3951, 4699, 3520, 4186, 3136].forEach((f, i) => tone(t + i * 0.035, f, f * 0.96, 0.024, 0.2)); },
  },
  // ───── 리그 세트: 리그가 높을수록 소리도 맑고 풍성해진다 ─────
  lg_bronze: { // 청동이 둔탁하게 울린다
    land: (t) => { tone(t, 620, 560, 0.05, 0.12, 'triangle'); hiss(t, 2600, 0, 1, 0.04, 0.02, 0.001); },
    win: (t) => { t += 0.2; tone(t, 523, 520, 0.05, 0.5, 'triangle'); tone(t + 0.12, 784, 780, 0.04, 0.6, 'triangle'); },
  },
  lg_silver: { // 은빛 종이 맑게 울린다
    land: (t) => { tone(t, 1760, 1740, 0.04, 0.22); tone(t + 0.02, 2637, 2620, 0.02, 0.18); },
    flip: (t) => { hiss(t, 5000, 0, 1, 0.05, 0.03, 0.001, 'highpass'); tone(t, 2093, 2090, 0.025, 0.18); },
    win: (t) => { t += 0.2; [1319, 1760, 2093].forEach((f, i) => tone(t + i * 0.08, f, f, 0.034, 0.6)); },
  },
  lg_gold: { // 금화가 짤랑인다
    deal: (t) => hiss(t, 2000, 5000, 0.9, 0.05, 0.12, 0.01),
    land: (t) => { tone(t, 2400, 2380, 0.04, 0.09); tone(t + 0.045, 3600, 3580, 0.028, 0.12); },
    flip: (t) => { tone(t, 1568, 1568, 0.03, 0.3); hiss(t, 6000, 3000, 1, 0.03, 0.2, 0.02, 'highpass'); },
    allin: (t) => { for (let i = 0; i < 9; i++) tone(t + i * 0.04 + Math.random() * 0.02, 2200 + Math.random() * 1600, 2100, 0.03, 0.08); [784, 1047, 1319].forEach((f) => tone(t + 0.36, f, f, 0.03, 0.7)); },
    fold: (t) => { tone(t + 0.3, 2600, 2580, 0.035, 0.1); tone(t + 0.36, 3400, 3380, 0.025, 0.12); },
    win: (t) => { t += 0.2; for (let i = 0; i < 12; i++) tone(t + i * 0.045 + Math.random() * 0.02, 2200 + Math.random() * 1800, 2100, 0.026, 0.09); [1047, 1319, 1568, 2093].forEach((f, i) => tone(t + 0.3 + i * 0.07, f, f, 0.03, 0.7)); },
  },
  lg_platinum: { // 높고 차가운 빛이 번뜩이는 소리
    deal: (t) => hiss(t, 4000, 8000, 1.1, 0.04, 0.1, 0.01, 'highpass'),
    land: (t) => { tone(t, 3136, 3120, 0.035, 0.16); tone(t + 0.03, 4186, 4170, 0.02, 0.14); },
    flip: (t) => { tone(t, 2637, 3951, 0.03, 0.14); hiss(t, 7000, 0, 1, 0.04, 0.03, 0.001, 'highpass'); },
    allin: (t) => { [1568, 2093, 2637, 3136, 4186].forEach((f, i) => tone(t + i * 0.05, f, f, 0.03, 0.5)); hiss(t, 8000, 3000, 1, 0.04, 0.5, 0.01, 'highpass'); },
    fold: (t) => { tone(t + 0.28, 4186, 3951, 0.03, 0.2); hiss(t + 0.28, 8000, 0, 1, 0.04, 0.03, 0.001, 'highpass'); },
    win: (t) => { t += 0.22; [2093, 2637, 3136, 4186, 3136, 4186].forEach((f, i) => tone(t + i * 0.07, f, f, 0.028, 0.5)); hiss(t, 9000, 4000, 1, 0.03, 0.7, 0.02, 'highpass'); },
  },
  lg_diamond: { // 유리 종 · 부서지는 보석
    deal: (t) => hiss(t, 5000, 9000, 1.2, 0.045, 0.14, 0.01, 'highpass'),
    land: (t) => { tone(t, 2637, 2620, 0.04, 0.4); tone(t + 0.025, 3951, 3930, 0.025, 0.36); tone(t + 0.05, 5274, 5250, 0.012, 0.3); },
    flip: (t) => { [2349, 3136, 3951].forEach((f, i) => tone(t + i * 0.03, f, f, 0.025, 0.3)); },
    allin: (t) => { [1319, 1760, 2349, 2637, 3520, 4699].forEach((f, i) => tone(t + i * 0.045, f, f * 0.998, 0.03, 0.8)); hiss(t, 9000, 3000, 1, 0.05, 0.7, 0.01, 'highpass'); },
    fold: (t) => { t += 0.2; hiss(t, 7000, 0, 0.9, 0.1, 0.03, 0.001, 'highpass'); [4699, 3520, 5274, 3951, 4186].forEach((f, i) => tone(t + 0.02 + i * 0.03, f, f * 0.97, 0.022, 0.16)); }, // 산산조각
    win: (t) => { t += 0.22; [2093, 2637, 3136, 3951, 4699, 5274].forEach((f, i) => { tone(t + i * 0.065, f, f, 0.028, 0.8); tone(t + i * 0.065, f * 1.5, f * 1.5, 0.008, 0.4); }); hiss(t, 9000, 4000, 1, 0.04, 0.9, 0.02, 'highpass'); },
  },
  lg_master: { // 낮은 종과 금관
    deal: (t) => { hiss(t, 1600, 4200, 0.8, 0.05, 0.16, 0.02); tone(t + 0.06, 1568, 1568, 0.014, 0.22); },
    land: (t) => { tone(t, 523, 520, 0.05, 0.5, 'triangle'); tone(t, 1047, 1045, 0.03, 0.45); tone(t + 0.03, 1568, 1565, 0.018, 0.4); },
    flip: (t) => { [784, 1175, 1568].forEach((f, i) => tone(t + i * 0.03, f, f, 0.03, 0.35)); },
    allin: (t) => { tone(t, 98, 60, 0.18, 0.4); [392, 523, 659, 784].forEach((f) => brass(t + 0.12, f, 0.8, 0.7)); hiss(t + 0.12, 6000, 2000, 0.8, 0.04, 0.8, 0.01, 'highpass'); },
    fold: (t) => { [1568, 1175, 784].forEach((f, i) => tone(t + 0.1 + i * 0.06, f, f, 0.03, 0.3)); },
    win: (t) => { t += 0.2; brass(t, 392, 0.18, 0.9); brass(t + 0.2, 523, 0.6, 0.9); [523, 659, 784, 1047].forEach((f) => brass(t + 0.42, f, 0.9, 0.7)); for (let i = 0; i < 4; i++) tone(t + 0.42 + i * 0.04, 110, 70, 0.07, 0.08); },
  },
  lg_grandmaster: { // 불씨가 탁탁 튀고, 따뜻한 종이 울린다
    deal: (t) => { hiss(t, 500, 2400, 0.7, 0.06, 0.2, 0.03); tone(t, 130, 90, 0.05, 0.18); },
    land: (t) => { tone(t, 659, 655, 0.045, 0.45, 'triangle'); tone(t + 0.02, 988, 985, 0.025, 0.4); for (let i = 0; i < 3; i++) hiss(t + 0.05 + i * 0.05 + Math.random() * 0.03, 3000 + Math.random() * 2000, 0, 2, 0.04, 0.012, 0.001); },
    flip: (t) => { hiss(t, 700, 2600, 0.7, 0.05, 0.16, 0.03); tone(t + 0.04, 880, 1320, 0.03, 0.2); },
    allin: (t) => { hiss(t, 300, 3000, 0.6, 0.1, 0.5, 0.15); tone(t, 110, 220, 0.1, 0.5); [440, 659, 880, 1319].forEach((f) => tone(t + 0.45, f, f, 0.032, 0.9, 'triangle')); for (let i = 0; i < 8; i++) hiss(t + 0.45 + Math.random() * 0.6, 3000 + Math.random() * 3000, 0, 2, 0.04, 0.012, 0.001); },
    fold: (t) => { for (let i = 0; i < 6; i++) hiss(t + i * 0.06 + Math.random() * 0.03, 2600 + Math.random() * 2600, 0, 2, 0.045, 0.012, 0.001); hiss(t, 800, 2400, 0.6, 0.04, 0.4, 0.05); }, // 타닥타닥
    win: (t) => { t += 0.2; hiss(t, 300, 3200, 0.6, 0.09, 0.6, 0.2); [440, 554, 659, 880, 1109, 1319].forEach((f, i) => tone(t + 0.2 + i * 0.07, f, f, 0.03, 0.9, 'triangle')); for (let i = 0; i < 10; i++) hiss(t + 0.3 + Math.random() * 0.9, 3000 + Math.random() * 3000, 0, 2, 0.04, 0.012, 0.001); },
  },
  lg_challenger: { // 우주처럼 넓게 퍼지는 소리와 유성
    deal: (t) => { hiss(t, 1200, 7000, 0.8, 0.06, 0.18, 0.02); tone(t + 0.04, 1760, 2637, 0.012, 0.2); },
    land: (t) => { [1047, 1568, 2093, 3136].forEach((f, i) => { tone(t + i * 0.02, f, f, 0.026, 0.55); tone(t + i * 0.02, f * 1.004, f * 1.004, 0.012, 0.55); }); },
    flip: (t) => { hiss(t, 2000, 9000, 1, 0.05, 0.15, 0.01, 'highpass'); [2093, 3136].forEach((f, i) => tone(t + i * 0.04, f, f, 0.025, 0.35)); },
    allin: (t) => { hiss(t, 300, 8000, 0.7, 0.1, 0.55, 0.3); tone(t, 65, 130, 0.12, 0.55); [523, 784, 1047, 1568, 2093].forEach((f) => { tone(t + 0.5, f, f, 0.026, 1.1); tone(t + 0.5, f * 1.005, f * 1.005, 0.01, 1.1); }); },
    fold: (t) => { hiss(t + 0.15, 8000, 800, 0.9, 0.08, 0.35, 0.01); tone(t + 0.15, 3136, 1047, 0.025, 0.35); }, // 유성이 지나간다
    win: (t) => { t += 0.2; hiss(t, 200, 9000, 0.6, 0.09, 0.7, 0.3); [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => { tone(t + 0.3 + i * 0.06, f, f, 0.026, 1); tone(t + 0.3 + i * 0.06, f * 1.005, f * 1.005, 0.01, 1); }); for (let i = 0; i < 3; i++) hiss(t + 0.5 + i * 0.25, 8000, 900, 0.9, 0.05, 0.3, 0.01); },
  },
};
// 나팔 비슷한 소리 (삼각파 + 톱니파 조금 + 한 옥타브 위)
// 총소리 한 발: 날카로운 '탁' + 몸통 '쾅' + 낮은 '둥' + 짧은 울림. v: 세기, p: 높낮이
function shot(t, v, p) {
  v = v || 1; p = p || 1;
  hiss(t, 2400 * p, 0, 0.6, 0.3 * v, 0.018, 0.0005, 'highpass');
  hiss(t, 1600 * p, 220, 0.6, 0.26 * v, 0.16, 0.001, 'lowpass');
  tone(t, 95 * p, 42, 0.28 * v, 0.16);
  hiss(t + 0.02, 700 * p, 160, 0.5, 0.07 * v, 0.5, 0.01, 'lowpass');
}
// 소음기를 단 듯 짧고 둔한 한 발
function thud(t, v) { hiss(t, 3000, 0, 0.6, 0.06 * v, 0.012, 0.0005, 'highpass'); hiss(t, 900, 200, 0.6, 0.2 * v, 0.1, 0.001, 'lowpass'); tone(t, 110, 50, 0.16 * v, 0.1); }
// 금속이 딸깍 (f: 높이)
function click(t, f, v) { hiss(t, f, 0, 4, 0.12 * (v || 1), 0.008, 0.0005); }
// 공이치기를 젖힌다 '철-컥'
function cock(t, v) { click(t, 2800, v); click(t + 0.07, 1900, v); tone(t + 0.07, 220, 160, 0.05 * (v || 1), 0.03); }
// 탄창이 times(초) 마다 한 칸씩 찰칵 돈다
function spinAt(t, times, v) { times.forEach((d) => click(t + d, 4200 + Math.random() * 700, 0.75 * (v || 1))); hiss(t, 1100, 1300, 0.8, 0.025 * (v || 1), times[times.length - 1] + 0.05, 0.02); }
// 탄피가 바닥에 떨어져 '팅 · 팅' 튄다 (높이가 변하지 않는 맑은 금속 소리)
function ting(t, v) { [3150, 4720, 6130].forEach((f, i) => tone(t, f, f, (0.03 - i * 0.008) * v, 0.12 + i * 0.02)); }
function casing(t, v) { v = v || 1; ting(t, v); ting(t + 0.09, v * 0.55); ting(t + 0.15, v * 0.3); }
// 불이 타닥타닥 튀는 소리: span 초 동안 n 번
function crackle(t, n, span, v) { for (let i = 0; i < n; i++) hiss(t + Math.random() * span, 2500 + Math.random() * 3500, 0, 1.5, (0.05 + Math.random() * 0.06) * (v || 1), 0.012 + Math.random() * 0.012, 0.001, 'highpass'); }
function brass(t, f, dur, v) { tone(t, f, f, 0.04 * v, dur, 'triangle'); tone(t, f, f, 0.014 * v, dur * 0.9, 'sawtooth'); tone(t, f * 2, f * 2, 0.008 * v, dur * 0.7, 'triangle'); }
Snd.card = (deck, what) => { const k = SKIN[deck]; if (!k || !k[what]) return false; if (ready()) k[what](T()); return true; };
Snd.riffle = () => {
  if (!ready()) return;
  const t0 = T();
  for (let i = 0; i < 18; i++) hiss(t0 + 0.3 * Math.pow(i / 18, 0.85), 2600 + Math.random() * 1400, 0, 2, 0.05, 0.012, 0.001);
  hiss(t0 + 0.31, 900, 2400, 0.7, 0.05, 0.16, 0.03);
};
Snd.knock = () => { if (!ready()) return; const t = T(); for (const d of [0, 0.12]) { tone(t + d, 170, 105, 0.22, 0.07); hiss(t + d, 380, 0, 0.8, 0.06, 0.03, 0.001, 'lowpass'); } };
Snd.slide = (dur) => { if (!ready()) return; hiss(T(), 1300, 1900, 0.6, 0.05, dur || 0.24, 0.03); };
Snd.fold = () => { if (ready()) hiss(T(), 1200, 2600, 0.7, 0.045, 0.12, 0.02); };
Snd.turn = () => { if (!ready()) return; const t = T(); tone(t, 587, 587, 0.05, 0.09); tone(t + 0.09, 784, 784, 0.055, 0.14); };
Snd.win = (big) => { if (!ready()) return; const t = T(); [523, 659, 784].concat(big ? [1047] : []).forEach((f, i) => { tone(t + i * 0.085, f, f, 0.06, 0.3); tone(t + i * 0.085, f * 2, f * 2, 0.018, 0.2, 'triangle'); }); };
Snd.allin = () => { if (!ready()) return; const t = T(); tone(t, 82, 55, 0.26, 0.36); hiss(t, 900, 1500, 0.6, 0.06, 0.3, 0.04); };
Snd.tap = () => { if (ready()) tone(T(), 1250, 1100, 0.03, 0.02); };
Snd.nope = () => { if (ready()) tone(T(), 190, 150, 0.09, 0.1, 'triangle'); };
Snd.bloom = () => { if (!ready()) return; hiss(T(), 500, 2200, 0.5, 0.05, 0.4, 0.12); };

Snd.buzz = (pattern) => { if (!Snd.haptic) return; try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* 막힌 곳에서는 조용히 넘어간다 */ } };
