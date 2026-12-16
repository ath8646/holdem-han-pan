// 소리는 전부 Web Audio 로 그 자리에서 만든다(파일 없음). 진동은 되는 기기에서만.
let ctx = null, master = null, noise = null, limit = null, loud = null, verb = null, verbIn = null, crush = null;
// 지금 만드는 소리를 보낼 곳(기본 master)과 울림(리버브)으로 보낼 양. via() 안에서만 바뀐다.
let out = null, wet = 0;
let lastChip = 0, voices = 0;
export const Snd = { on: true, haptic: true };

// 소리 길 (리미터 · 울림 · 거칠게 누르기 · 잡음) 을 소리판 c 위에 만든다
function graph(c) {
  ctx = c;
  // 끝에 리미터를 둬서 총소리처럼 큰 소리를 크게 내도 찢어지지 않게 한다
  limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -3; limit.knee.value = 2; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.12;
  limit.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.55; master.connect(limit);
  loud = ctx.createGain(); loud.gain.value = 1.35; loud.connect(limit); // 총소리 전용: master 보다 훨씬 크게
  // 울림: 넓은 방처럼 퍼지는 꼬리 (두 귀가 조금씩 다른 잡음이 줄어드는 소리)
  const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t / 0.55) * (t < 0.012 ? t / 0.012 : 1) * (1 + (i % 1907 < 40 && t < 0.2 ? 2 : 0)); }
  }
  verb = ctx.createConvolver(); verb.buffer = ir;
  verbIn = ctx.createGain(); verbIn.gain.value = 1;
  const vg = ctx.createGain(); vg.gain.value = 0.6;
  verbIn.connect(verb); verb.connect(vg); vg.connect(limit);
  // 소리를 거칠게 눌러 주는 곡선 (총소리의 '쾅')
  crush = ctx.createWaveShaper();
  const cv = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; cv[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
  crush.curve = cv; crush.connect(loud);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// 첫 터치(클릭) 안에서 불러야 소리가 열린다
Snd.unlock = () => {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      graph(new AC());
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
  o.connect(g); link(g); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(t, f0, f1, q, peak, dur, attack, kind) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  f.type = kind || 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, peak, dur, attack);
  s.connect(f); f.connect(g); link(g);
  s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
}
// 만든 소리를 지금 보낼 곳으로 (울림으로도 조금)
function link(g) {
  g.connect(out || master);
  if (wet > 0 && verbIn) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(verbIn); }
}
// fn 안에서 만드는 소리는 dest 로 가고, 울림으로 r 만큼 보낸다
function via(dest, r, fn) { const po = out, pw = wet; out = dest; wet = r; try { fn(); } finally { out = po; wet = pw; } }

/* ───────── 악기: 총소리 · 유리 · 불 · 목소리 · 우주 (세트들이 Snd.skin 으로 쓴다) ───────── */
const NYQ = () => ctx.sampleRate * 0.45;
// 진짜 총소리 한 발: 아주 짧은 파열 + 거칠게 눌린 '쾅' + 가슴을 치는 '둥' + 넓게 퍼지는 꼬리 + 멀리서 돌아오는 메아리 둘.
// v: 세기(1 이 보통), p: 높낮이(작을수록 큰 총), far: 메아리 세기
function bang(t, v, p, far) {
  v = v ?? 1; p = p ?? 1; far = far ?? 1;
  via(loud, 0, () => {
    hiss(t, 2400 * p, 0, 0.5, 0.95 * v, 0.007, 0.0002, 'highpass'); // 파열 '탁'
    hiss(t, 9500 * p, 650, 0.45, 0.85 * v, 0.13, 0.0004, 'lowpass'); // 폭발 몸통
    hiss(t + 0.004, 3200 * p, 900, 0.9, 0.3 * v, 0.05, 0.0006); //    금속성 울림
  });
  via(crush, 0, () => { tone(t, 165 * p, 42, 1 * v, 0.18); tone(t, 82 * p, 36, 0.75 * v, 0.26, 'triangle'); }); // '쾅' '둥'
  via(master, 0.6, () => hiss(t + 0.012, 1500 * p, 160, 0.5, 0.26 * v, 1.1, 0.012, 'lowpass')); // 꼬리
  if (far > 0) via(master, 0.4, () => {
    hiss(t + 0.14, 2000 * p, 420, 0.5, 0.15 * v * far, 0.1, 0.002, 'lowpass'); tone(t + 0.14, 92 * p, 44, 0.16 * v * far, 0.13);
    hiss(t + 0.31, 1300 * p, 300, 0.5, 0.07 * v * far, 0.14, 0.004, 'lowpass');
  });
}
// 총을 쏜 뒤 화약 연기가 '쉬' 하고 빠지는 소리
function puff(t, v, dur) { via(master, 0.2, () => hiss(t, 900, 2200, 0.5, 0.035 * (v ?? 1), dur || 0.6, 0.15)); }
// 유리 조각 하나: 높이가 어긋난 맑은 울림 세 겹 + 부딪히는 딸깍
function ping(t, f, a, dur) {
  for (const [m, k] of [[1, 1], [2.32, 0.42], [4.25, 0.2]]) if (f * m < NYQ()) tone(t, f * m, f * m * 0.996, a * k, dur / Math.sqrt(m));
  hiss(t, Math.min(NYQ(), f * 1.5), 0, 2.5, a * 0.7, 0.004, 0.0003);
}
// 유리가 깨지는 소리: '쨍' 하는 파열 뒤 파편 n 개가 차르르 떨어지고 몇 개는 다시 튄다. spread: 파편이 떨어지는 시간(초)
function shatter(t, n, v, spread) {
  v = v ?? 1; spread = spread ?? 0.9;
  via(master, 0.3, () => {
    hiss(t, 4500, 0, 0.7, 0.55 * v, 0.035, 0.0004, 'highpass');
    hiss(t, 2600, 1100, 1.4, 0.24 * v, 0.09, 0.0008);
    tone(t, 150, 70, 0.14 * v, 0.1);
    for (let i = 0; i < n; i++) {
      const early = i < n * 0.45, d = early ? Math.random() * 0.12 : 0.06 + Math.pow(Math.random(), 1.7) * spread;
      const f = 1800 + Math.random() * 6400, a = (0.045 + Math.random() * 0.06) * v * (1 - (d / (spread + 0.15)) * 0.65), dur = Math.min(0.32, 0.05 + Math.random() * 0.12 * (3600 / f));
      ping(t + d, f, a, dur);
      if (Math.random() < 0.32) ping(t + d + 0.05 + Math.random() * 0.12, f * (0.97 + Math.random() * 0.06), a * 0.38, dur * 0.7);
    }
  });
}
// 크리스털을 살짝 두드린 맑은 울림 (높이 f)
function chime(t, f, v, dur) { via(master, 0.5, () => { for (const [m, k] of [[1, 1], [2.76, 0.3], [5.4, 0.12]]) if (f * m < NYQ()) tone(t, f * m, f * m, 0.05 * (v ?? 1) * k, (dur || 1.2) / Math.sqrt(m)); }); }
// 불이 확 붙는 소리 (낮게 시작해 활짝 열리며 커진다)
function ignite(t, v, dur) { v = v ?? 1; dur = dur ?? 0.5; via(master, 0.25, () => { hiss(t, 170, 2600, 0.7, 0.24 * v, dur, dur * 0.3, 'lowpass'); tone(t, 55, 96, 0.13 * v, dur); crackle(t + 0.04, Math.round(5 + dur * 8), dur, v); }); }
// 계속 타오르는 불길 (dur 초)
function roar(t, v, dur) { v = v ?? 1; via(master, 0.2, () => { hiss(t, 260, 520, 0.6, 0.13 * v, dur, Math.min(0.25, dur * 0.3), 'lowpass'); hiss(t, 1100, 800, 0.5, 0.045 * v, dur, 0.15); crackle(t, Math.round(dur * 16), dur, v * 0.8); }); }
// 휙 지나가는 바람 (up: 점점 높아진다)
function whoosh(t, v, dur, up) { via(master, 0.15, () => hiss(t, up ? 380 : 2800, up ? 2800 : 380, 0.8, 0.13 * (v ?? 1), dur || 0.35, (dur || 0.35) * 0.45)); }
// 사람 목소리 같은 '우—'·'아—': 조금씩 어긋난 톱니파 셋이 목소리 울림(포먼트) 셋을 지난다. f: 음 높이
function voice(t, f, dur, v, vowel) {
  const F = vowel === 'a' ? [[730, 1, 9], [1090, 0.5, 11], [2440, 0.22, 14]] : [[330, 1, 7], [880, 0.32, 10], [2250, 0.1, 13]];
  const g = ctx.createGain(), a = 0.1 * (v ?? 1);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + dur * 0.35); g.gain.setValueAtTime(a, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  via(master, 0.85, () => link(g));
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg);
  for (const c of [-7, 0, 6]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * Math.pow(2, c / 1200); lg.connect(o.frequency);
    for (const [ff, k, q] of F) { const bp = ctx.createBiquadFilter(), kg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; kg.gain.value = k / 3; o.connect(bp); bp.connect(kg); kg.connect(g); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  lfo.start(t); lfo.stop(t + dur + 0.05);
}
// 반짝이며 길게 퍼지는 우주 소리 (fs: 높이들)
function shimmer(t, fs, dur, v) { via(master, 0.8, () => fs.forEach((f, i) => { tone(t + i * 0.03, f, f, 0.03 * (v ?? 1), dur); tone(t + i * 0.03, f * 1.004, f * 1.004, 0.014 * (v ?? 1), dur * 0.9); })); }
// 낮게 깔리는 우르릉 (폭발·블랙홀)
function rumble(t, v, dur) { via(master, 0.3, () => { tone(t, 48, 32, 0.2 * (v ?? 1), dur); hiss(t, 220, 90, 0.7, 0.12 * (v ?? 1), dur, dur * 0.2, 'lowpass'); }); }
// 세트가 쓰는 악기 묶음 (모두 시각 t 를 받는다)
const INS = { tone: (...a) => tone(...a), hiss: (...a) => hiss(...a), bang, puff, ping, shatter, chime, ignite, roar, whoosh, voice, shimmer, rumble, crackle: (...a) => crackle(...a), brass: (...a) => brass(...a), shot: (...a) => shot(...a), thud: (...a) => thud(...a), click: (...a) => click(...a), cock: (...a) => cock(...a), spinAt: (...a) => spinAt(...a), casing: (...a) => casing(...a), wet: (r, fn) => via(master, r, fn) };
// 시험용(미리보기 영상): 난 소리를 OfflineAudioContext 에 다시 그릴 때는 '지금'이 tbase 이고, 소리판이 멈춰 있어도 그린다
let tbase = null, offline = false;
const ready = () => Snd.on && ctx && (offline || ctx.state === 'running');
const T = (d) => (tbase ?? ctx.currentTime) + (d || 0);

// 세라믹 칩이 부딪히는 소리: 짧은 고음 두 겹 + 바람 소리 한 점 + 낮은 몸통
Snd.chip = (vel, pitch, delay) => {
  if (!ready()) return;
  const n = performance.now();
  if (!offline && n - lastChip < 9 && !delay) return; // 한꺼번에 떨어질 때 뭉개지지 않게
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
// 세트가 자기 소리를 등록한다: recipes = { deal, land, flip, bet, check, allin, fold, win: (t, I) => … } (I: 악기)
Snd.skin = (id, recipes) => { SKIN[id] = Object.fromEntries(Object.entries(recipes).map(([k, f]) => [k, (t) => f(t, INS)])); };
// 효과가 시간에 맞춰 소리를 낸다: Snd.at(ms 뒤, (t, I) => …)
Snd.at = (ms, fn) => { if (ready()) fn(T(Math.max(0, ms) / 1000), INS); };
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
// 무승부: 이길 때처럼 올라가지 않고 같은 높이 두 번 (팟을 나눠 가진다)
Snd.tie = () => { if (!ready()) return; const t = T(); [659, 659].forEach((f, i) => { tone(t + i * 0.12, f, f, 0.05, 0.22); tone(t + i * 0.12, f * 2, f * 2, 0.014, 0.16, 'triangle'); }); };
Snd.allin = () => { if (!ready()) return; const t = T(); tone(t, 82, 55, 0.26, 0.36); hiss(t, 900, 1500, 0.6, 0.06, 0.3, 0.04); };
Snd.tap = () => { if (ready()) tone(T(), 1250, 1100, 0.03, 0.02); };
Snd.nope = () => { if (ready()) tone(T(), 190, 150, 0.09, 0.1, 'triangle'); };
Snd.bloom = () => { if (!ready()) return; hiss(T(), 500, 2200, 0.5, 0.05, 0.4, 0.12); };
// 판에서 칩을 따 자수정을 받았을 때: 이길 때 소리보다 작고 높은 두 음 (반짝)
Snd.gem = () => { if (!ready()) return; const t = T(); tone(t, 1568, 1568, 0.028, 0.2); tone(t + 0.07, 2093, 2093, 0.026, 0.32); tone(t + 0.07, 4186, 4186, 0.006, 0.18, 'triangle'); };

// 시험용: log = [{ t: 초, f: 소리 함수, a: 인자 }] 를 sec 초 길이의 소리로 그린다 (미리보기 영상에 붙인다)
Snd.render = async (sec, log) => {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const keep = { ctx, master, noise, limit, loud, verb, verbIn, crush }, on = Snd.on;
  graph(new OAC(2, Math.ceil(sec * 44100), 44100));
  const oc = ctx;
  offline = true; Snd.on = true;
  try { for (const e of log) { tbase = Math.max(0, e.t); try { e.f(...e.a); } catch (x) { /* 하나가 틀려도 나머지는 그린다 */ } } } finally { tbase = null; offline = false; Snd.on = on; }
  ({ ctx, master, noise, limit, loud, verb, verbIn, crush } = keep);
  return oc.startRendering();
};

Snd.buzz = (pattern) => { if (!Snd.haptic) return; try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* 막힌 곳에서는 조용히 넘어간다 */ } };
