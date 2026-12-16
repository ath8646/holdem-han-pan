// 홀덤 배우기 (튜토리얼): 미리 정해 둔 카드로 연습 한 판을 따라 하며 규칙을 배운다.
// 2026-12-16 사용자: "처음 가입했을 때 홀덤 규칙 자세하게 알려 주는 튜토리얼" → "연습 한 판 따라 하기", "끝까지 하면 자수정 20",
// "가입한 사람만", "튜토리얼은 스킵할 수도 있게, 스킵하면 보상 없음".
// 서버 없이 이 기기 안의 room/engine 으로 판을 굴린다(연습 칩이라 골드는 그대로). 이벤트를 테이블에 그대로 흘려 진짜 판과 똑같이 보이고,
// 안내 말풍선(#tut)이 한 단계씩 설명하며, 눌러야 할 곳에 고리(#tutRing)를 두른다. 내 차례에는 눌러야 할 버튼만 남긴다(#table[data-tut]).
import * as R from '../core/room.js';

// 카드 번호: (숫자 - 2) × 4 + 무늬 (0 ♠ · 1 ♥ · 2 ♦ · 3 ♣)
const c = (rank, suit) => ((rank - 2) << 2) | suit;
// 딜러는 나(0번). 카드는 딜러 다음(1 → 2 → 4 → 0) 차례로 한 장씩 두 바퀴, 그다음 한 장 버리고 플랍 셋 · 한 장 버리고 턴 · 한 장 버리고 리버.
// 나 A♥ K♥ · 모닥불(1번, 작은 블라인드) K♠ 10♦ · 고양이발(2번, 큰 블라인드) 8♣ 8♦ · river9(4번) 7♠ 2♦
// 바닥 Q♥ 9♥ 4♠ / J♣ / 3♥ → 턴에서 모닥불이 스트레이트(K-Q-J-10-9), 리버에서 내가 하트 플러시로 이긴다.
const DEAL = [c(13, 0), c(8, 3), c(7, 0), c(14, 1), c(10, 2), c(8, 2), c(2, 2), c(13, 1),
  c(2, 3), c(12, 1), c(9, 1), c(4, 0), c(5, 2), c(11, 3), c(6, 3), c(3, 1)];
const DECK = (() => { const used = new Set(DEAL), rest = []; for (let i = 0; i < 52; i++) if (!used.has(i)) rest.push(i); return rest.concat(DEAL.slice().reverse()); })(); // 뒤에서부터 꺼낸다
const BOTS = [[1, '모닥불', 'bear', 1], [2, '고양이발', 'cat', 3], [4, 'river9', 'dog', 0]]; // [자리, 이름, 캐릭터, 성향]
const STACK = 1000;
const TOTAL = 15;
// 단계마다의 안내 (B = 자리별 이름). 15 는 보상을 받았을 때와 아닐 때 둘
const SAY = (B, got) => [
  '홀덤은 내 카드 2장과 가운데 카드 5장을 합쳐 가장 좋은 5장을 만든 사람이 가운데 칩(팟)을 가져가는 게임이에요. 연습 칩으로 한 판 같이 해 봐요.',
  'D는 이번 판의 딜러예요. 딜러 다음 두 사람이 먼저 칩을 내요(블라인드). ' + B[1] + ' 님이 작은 블라인드 10, ' + B[2] + ' 님이 큰 블라인드 20을 냈어요.',
  '모두 카드 2장을 받았어요. 내 카드는 나만 봐요. 내 패는 A♥ K♥, 아주 좋은 시작이에요.',
  '차례가 오면 넷 중 하나를 골라요.\n폴드: 포기 · 체크: 그냥 넘기기\n콜: 앞사람만큼 내기 · 레이즈: 더 걸기\n방금 ' + B[4] + ' 님은 폴드했어요.',
  '내 차례예요. 큰 블라인드만큼 내고 따라가 볼게요. 아래 [콜\u00a020]을 눌러요.',
  '바닥에 카드 3장이 깔렸어요(플랍). 바닥 카드는 모두 함께 써요. 내 하트 2장 + 바닥 하트 2장, 한 장만 더 오면 하트 5장 플러시예요.',
  '아무도 걸지 않아 낼 칩이 없어요. [체크]를 눌러 그냥 넘겨요.',
  '네 번째 카드, 턴이에요. 아직 하트는 4장이에요.',
  B[1] + ' 님이 40을 걸고, ' + B[2] + ' 님은 폴드했어요. 따라가려면 콜, 그만두려면 폴드예요. 하트를 기다리며 [콜\u00a040]을 눌러요.',
  '마지막 카드, 리버예요. 하트가 나와 하트 5장, 플러시가 완성됐어요! 내 카드 위에 지금 내 족보가 보여요.',
  '이번엔 내가 걸어 볼게요. 아래 칩이나 [½\u00a0팟]을 눌러 칩을 올린 다음, 가운데 [베팅]을 눌러요.',
  '패를 펼쳐 비교해요(쇼다운). ' + B[1] + ' 님은 K·Q·J·10·9 스트레이트, 나는 플러시! 족보에서 플러시가 더 높아서 내가 팟을 가져왔어요.',
  '족보는 이 버튼으로 언제든 봐요. 높은 순서:\n로열 플러시 › 스트레이트 플러시 › 포카드 › 풀하우스 › 플러시 › 스트레이트 › 트리플 › 투페어 › 원페어 › 하이카드',
  '칩을 모두 거는 건 올인이에요. 모자라도 건 만큼은 이길 수 있어요(나머지는 사이드 팟). 패가 같으면 팟을 나눠요. 내 차례 시간이 지나면 체크나 폴드가 돼요.',
  (got ? '다 배웠어요! 자수정 ' + got + '개를 받았어요. ' : '다 배웠어요! ') + '이제 홈의 게임 시작으로 진짜 테이블에 앉아 봐요.',
];
const NUDGE = { call: '이번엔 가운데 [콜] 버튼을 눌러 따라가 볼게요.', check: '이번엔 가운데 [체크]를 눌러 그냥 넘겨 볼게요.', raise: '칩을 먼저 올려야 걸 수 있어요. 아래 칩이나 [½\u00a0팟]을 누른 다음 가운데 버튼을 눌러요.' };

const $ = (s) => document.querySelector(s);
class Quit extends Error {}

// io: { TB, T, A, me, mode(이름), guide(), finish() → { got, gems }, timed(on) }
export function createTutor(io) {
  let dead = false, pendNext = null, pendAct = null, ringEl = null, timer = 0, onAlt = null;
  let room = null;
  const quitters = new Set();
  const live = (p) => new Promise((res, rej) => {
    const q = () => rej(new Quit());
    quitters.add(q);
    Promise.resolve(p).then((v) => { quitters.delete(q); if (dead) rej(new Quit()); else res(v); }, (e) => { quitters.delete(q); rej(e); });
  });

  // ───── 말풍선 · 고리 ─────
  function place() {
    const r = $('#tutRing');
    const t = $('#table').getBoundingClientRect(), b = ringEl && ringEl.isConnected ? ringEl.getBoundingClientRect() : null;
    const off = !b || !b.width || !b.height || ringEl.closest('.off') || getComputedStyle(ringEl).visibility === 'hidden';
    if (off) { r.hidden = true; return; }
    const pad = 6;
    r.style.left = (b.left - t.left - pad) + 'px'; r.style.top = (b.top - t.top - pad) + 'px';
    r.style.width = (b.width + pad * 2) + 'px'; r.style.height = (b.height + pad * 2) + 'px';
    r.hidden = false;
  }
  // text: 안내 · o.next: 다음으로 넘어가는 버튼 글자(없으면 버튼 없이 바로 돌아온다) · o.alt: [글자, 누르면 할 일] · o.ring: 고리를 두를 곳
  function coach(no, text, o = {}) {
    if (dead) throw new Quit();
    $('#tut').hidden = false;
    $('#tutText').textContent = text;
    $('#tutNo').textContent = no ? no + ' / ' + TOTAL : '';
    const next = $('#tutNext'), alt = $('#tutAlt');
    next.hidden = !o.next; next.textContent = o.next || '';
    alt.hidden = !o.alt; alt.textContent = o.alt ? o.alt[0] : ''; onAlt = o.alt ? o.alt[1] : null;
    ringEl = typeof o.ring === 'string' ? $(o.ring) : o.ring || null;
    const box = $('#tut');
    place();
    if (box.animate && !io.A.reduced) box.animate([{ transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.23,1,.32,1)' });
    if (!o.next) return Promise.resolve();
    return live(new Promise((res) => { pendNext = res; }));
  }
  // 말풍선이 앉아 있는 사람(위쪽 자리 캐릭터)을 가리지 않게, 윗줄 문장 자리(#say)를 늘려 테이블을 그만큼 아래에 앉힌다.
  // 테이블은 게임이 쓰는 가장 작은 크기(K_MIN)까지만 줄인다. 그래도 모자란 짧은 화면에서는 말풍선을 촘촘하게(.tight) 바꾸고,
  // 그래도 모자라면 들어가는 만큼만 내린다. 빈 가운데 윗자리 쪽은 말풍선이 조금 덮어도 괜찮다.
  let texts = [];
  const K_MIN = 0.62;
  function cardH() {
    const box = $('#tut'), p = $('#tutText'), was = [box.hidden, p.textContent];
    box.hidden = false; box.style.visibility = 'hidden';
    let h = 0;
    for (const t of texts) { p.textContent = t; h = Math.max(h, box.getBoundingClientRect().height); }
    p.textContent = was[1]; box.hidden = was[0]; box.style.visibility = '';
    return h;
  }
  const rect = (e) => e.getBoundingClientRect();
  function topAv() {
    let y = Infinity;
    for (const a of document.querySelectorAll('#table .seat:not(.empty):not(.me) .av')) { const b = rect(a); if (b.height) y = Math.min(y, b.top); }
    return y;
  }
  function fits() {
    const me = $('#table .seat.me .av'), st = rect($('#stage'));
    return io.T.k >= K_MIN - 1e-3 && (!me || rect(me).bottom <= st.bottom + 2);
  }
  function reserve() {
    if (dead) return;
    const box = $('#tut'), say = $('#say');
    const at = (x) => { say.style.minHeight = x ? x + 'px' : ''; io.TB.layout(); };
    at(0);
    const base = say.offsetHeight, top = rect($('#table')).top + parseFloat(getComputedStyle(box).top);
    let best = base;
    for (const tight of [false, true]) {
      box.classList.toggle('tight', tight);
      const bottom = top + cardH() + 6;
      const ok = (x) => { at(x); return bottom <= topAv(); };
      // 말풍선 아래 끝이 캐릭터 위에 오는 가장 작은 높이
      let lo = base, hi = base + 360;
      if (!ok(hi)) lo = hi;
      while (hi - lo > 2) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m; }
      at(hi);
      if (fits()) { best = hi; break; }
      // 테이블이 너무 작아지면 들어가는 만큼만
      let a = base, z = hi;
      while (z - a > 2) { const m = (a + z) >> 1; at(m); if (fits()) a = m; else z = m; }
      best = a;
    }
    at(best);
  }
  // 누른 뒤에는 다음 안내가 뜰 때까지 버튼을 감춘다 (두 번 눌러 안내를 건너뛰지 않게)
  const next = () => { if (pendNext) { const f = pendNext; pendNext = null; $('#tutNext').hidden = true; $('#tutAlt').hidden = true; f(); } };
  const alt = () => { if (onAlt) onAlt(); };

  // ───── 판 굴리기 ─────
  // 판에서 칩을 따 받는 자수정('gem' 줄)은 연습 판이라 보내지 않는다 (보상은 끝까지 했을 때의 자수정 20 하나)
  const play = async (ev) => { if (ev && ev.length) io.TB.push(R.mask(ev, 0, 'me').filter((e) => e.t !== 'gem')); await live(io.TB.idle()); };
  // 이벤트를 흘리되, 끝에 내 차례(turn)가 있으면 떼어 둔다 (안내를 먼저 보여 주고 나서 내민다)
  async function flow(ev) {
    const last = ev && ev[ev.length - 1];
    const mine = last && last.t === 'turn' && last.seat === 0 ? last : null;
    await play(mine ? ev.slice(0, -1) : ev);
    return mine;
  }
  const bot = (seat, a, think) => flow(R.action(room, seat, a, { think }));
  // 내 차례: 안내를 보여 주고 버튼을 내민다. 정해 둔 수가 아니면 되돌리고 다시 (버튼을 줄여 둬서 거의 없다)
  async function mine(turn, want, mode, no, text, ring, nudge) {
    for (let say = text; ;) {
      io.mode(mode);
      await coach(no, say, { ring });
      const a = await live(new Promise((res) => { pendAct = res; io.TB.push([{ ...turn, ms: 0 }]); }));
      io.mode('');
      if (a && (a.type === want || (want === 'raise' && a.type === 'raise'))) return flow(R.action(room, 0, a));
      io.T.echo = false;
      io.TB.push([{ t: 'sync', view: R.view(room, 0) }]);
      await live(io.TB.idle());
      say = nudge;
    }
  }

  async function script() {
    const me = io.me, B = Object.fromEntries(BOTS.map(([s, n]) => [s, n]));
    const say = SAY(B, 0);
    texts = [...say, SAY(B, 99)[14], ...Object.values(NUDGE)];
    room = R.createRoom('tut', { league: 0 });
    R.join(room, { uid: 'me', name: me.name, skin: me.skin, set: me.deck, stack: STACK, at: 0 });
    for (const [seat, name, skin, style] of BOTS) R.addBot(room, name, style, STACK, skin, 'classic', seat, Math.random);
    room.button = 4; // 다음 판의 딜러는 나(0번)
    room.handNo = 0;
    io.TB.push([{ t: 'sync', view: R.view(room, 0) }]);
    await live(io.TB.idle());
    reserve();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserve); // 글꼴이 늦게 들어오면 줄 수가 바뀐다

    await coach(1, say[0], { next: '다음' });

    const ev = R.begin(room, Math.random, DECK);
    const d = ev.findIndex((e) => e.t === 'deal');
    await play(ev.slice(0, d)); // 새 판 · 블라인드
    await coach(2, say[1], { next: '다음', ring: '.dbtn' });
    await play(ev.slice(d, -1)); // 카드 나누기
    let turn = ev[ev.length - 1];
    await coach(3, say[2], { next: '다음', ring: '.r-cards' });

    // 프리플랍: river9 접기 → 나 콜 → 모닥불 콜 → 고양이발 체크
    await play([turn]);
    turn = await bot(4, { type: 'fold' }, 1300);
    await coach(4, say[3], { next: '다음' });
    turn = await mine(turn, 'call', 'call', 5, say[4], '#aMain', NUDGE.call);
    turn = turn || await bot(1, { type: 'call' }, 1100);
    turn = turn || await bot(2, { type: 'check' }, 900);

    // 플랍
    await coach(6, say[5], { next: '다음', ring: '#slots' });
    turn = turn || await bot(1, { type: 'check' }, 900);
    turn = turn || await bot(2, { type: 'check' }, 900);
    turn = await mine(turn, 'check', 'check', 7, say[6], '#aMain', NUDGE.check);

    // 턴
    await coach(8, say[7], { next: '다음', ring: '#slots' });
    turn = turn || await bot(1, { type: 'raise', to: 40 }, 1700);
    turn = turn || await bot(2, { type: 'fold' }, 1200);
    turn = await mine(turn, 'call', 'call', 9, say[8], '#aMain', NUDGE.call);

    // 리버
    await coach(10, say[9], { next: '다음', ring: '#slots' });
    turn = turn || await bot(1, { type: 'check' }, 1100);
    turn = await mine(turn, 'raise', 'bet', 11, say[10], '#presets', NUDGE.raise);
    if (turn) throw new Error('tutorial: unexpected turn');
    const last = R.action(room, 1, { type: 'call' }, { think: 1500 }); // 쇼다운 · 팟 나누기 · 판 끝
    const e = last.findIndex((x) => x.t === 'end');
    await play(last.slice(0, e)); // 펼친 패와 팟을 보여 주는 동안 판 끝(테이블 치우기)은 미룬다
    await live(io.A.wait(400));

    await coach(12, say[11], { next: '다음' });
    await coach(13, say[12], { next: '다음', ring: '#btnGuide', alt: ['족보 보기', io.guide] });
    await play(last.slice(e)); // 이제 테이블을 치운다
    await coach(14, say[13], { next: '다음' });
    let got = 0;
    try { got = (await live(io.finish())).got || 0; } catch (e) { if (e instanceof Quit) throw e; }
    await coach(15, SAY(B, got)[14], { next: '끝내기' });
    return 'done';
  }

  return {
    async run() {
      $('#tutNext').onclick = next; $('#tutAlt').onclick = alt;
      io.T.send = (a) => { if (pendAct) { const f = pendAct; pendAct = null; f(a); } };
      timer = setInterval(place, 250);
      window.addEventListener('resize', place); window.addEventListener('resize', reserve);
      try { return await script(); } catch (e) { if (e instanceof Quit) return 'quit'; throw e; } finally { this.close(); }
    },
    // 그만하기 (홈으로): 기다리던 것을 모두 풀어 준다
    quit() {
      if (dead) return;
      dead = true;
      for (const q of [...quitters]) q();
      quitters.clear();
      if (pendAct) { const f = pendAct; pendAct = null; f(null); }
      if (pendNext) { const f = pendNext; pendNext = null; f(); }
    },
    close() {
      clearInterval(timer); window.removeEventListener('resize', place); window.removeEventListener('resize', reserve);
      $('#tut').hidden = true; $('#tutRing').hidden = true;
      $('#say').style.minHeight = ''; $('#tut').classList.remove('tight');
      io.mode('');
      io.TB.layout();
    },
  };
}
