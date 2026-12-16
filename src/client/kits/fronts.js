// 카드 앞면 (2026-12-16 친구 의견: "뒷면만 화려하다, 앞면도 개성 있게").
// 세트마다 칠한 바탕(sets/<세트>/face.webp, tools/art/fronts.py) 위에 숫자·무늬를 세트 색으로 얹는다.
// 숫자(왼쪽 위)와 큰 무늬(오른쪽 아래) 자리는 바탕을 차분하게 두어 잘 읽히게 하고, 그림은 오른쪽 위 · 왼쪽 아래 · 테두리에 둔다.
// 값이 비쌀수록 더 공들이고, 비싼 세트는 앞면에도 움직이는 장식이 있다 (transform · opacity 만 움직인다).
// 다른 묶음(kits/*.js, shop-look.js, league-look.js)이 넣어 둔 예전 앞면 장식은 여기서 바꿔 끼운다 — kits/index.js 에서 가장 나중에 불러온다.
import { ART } from '../decks.js';
import { kitCss } from './kit.js';
import { lgSvg as svg, lgEmb as emb, lgFrame as frame, lgAt4 as at4, lgDia as dia, lgStar4 as star4, lgBrackets as brackets, lgTw as tw } from '../league-look.js';
import { CROWN_G } from '../decks.js';

// 리그 세트 · 왕관: 결 있는 바탕(face.webp) 위에 테와, 뒷면 가운데 메달을 닮은 큰 메달 + 리그 문양을 오른쪽 위에 얹는다
const MED = (fill, ring, w) => '<circle cx="74" cy="28" r="15.5" fill="' + fill + '" stroke="' + ring + '" stroke-width="' + w + '"/>';
const LEAGUE = {
  lg_bronze: svg(frame(4.5, '#B8722F', 1.4, 7.5, 0.75) + frame(6.8, '#C8813F', 0.5, 6, 0.5) + MED('#C27A3A', '#5E3416', 1.4) + emb(0, 74, 28, 0.42, '#FFEBD4', 5)),
  lg_silver: svg(frame(4.5, '#9AA3AD', 1.4, 8) + frame(7, '#DDE2E8', 0.8, 6) + '<g fill="#6C7682">' + at4(10, (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="1.3"/>') + '</g>' + MED('#F3F5F8', '#6C7682', 1.6) + emb(1, 74, 28, 0.42, '#3E4A57', 4.6)),
  lg_gold: svg(frame(4.5, 'url(#gGold)', 1.8, 8) + frame(7.2, '#E0B640', 0.6, 6, 0.6) + '<g fill="#E0B640">' + at4(10, (x, y) => dia(x, y, 2)) + '</g>' + MED('#8E1F30', 'url(#gGold)', 1.8) + emb(2, 74, 28, 0.44, 'url(#gGold)', 4.8)),
  lg_platinum: svg(frame(4.5, '#2B4A9B', 1.4, 8, 0.8) + frame(7, '#C5CDD8', 0.8, 6) + '<g fill="#2B4A9B">' + at4(10, (x, y) => star4(x, y, 2.4)) + '</g>' + '<circle cx="74" cy="28" r="18" stroke="#8A96A8" stroke-width=".6"/>' + MED('#2B4A9B', '#FFFFFF', 1.6) + emb(3, 74, 28, 0.42, '#EEF2F7', 4.6)) + tw(4),
  lg_diamond: svg(frame(4, 'url(#gPrism)', 2, 8.5) + frame(7, '#FFFFFF', 0.6, 6, 0.8) + '<path d="M74 11l15 8.5v17L74 45l-15-8.5v-17z" fill="#5A3FB0" stroke="#fff" stroke-width="1.6"/>' + emb(4, 74, 28, 0.4, '#FFFFFF', 4.6)) + tw(4),
  lg_master: svg(frame(4.5, 'url(#gGold)', 2, 8) + frame(8, '#D4AF37', 0.7, 6, 0.45) + brackets(11, 6, '#D4AF37', 1.1) + '<circle cx="74" cy="28" r="18.5" stroke="#D4AF37" stroke-opacity=".7" stroke-dasharray="1 2.6"/>' + MED('#0E0E10', 'url(#gGold)', 1.8) + emb(5, 74, 28, 0.42, 'url(#gGold)', 4.6)) + tw(4),
  lg_grandmaster: svg(frame(4.5, 'url(#gRose)', 2, 8) + frame(7.5, '#F6D3C8', 0.6, 6, 0.6) + MED('#2A0812', 'url(#gRose)', 2) + emb(6, 74, 28.5, 0.44, 'url(#gRose)', 4.4)) + '<i class="em e1"></i>',
  crown: svg(frame(4.5, 'url(#gGold)', 2, 8) + frame(7.5, '#E8B93A', 0.6, 6, 0.55) + '<g fill="#F5C542">' + at4(10, (x, y) => dia(x, y, 2.2)) + '</g>'
    + '<circle cx="74" cy="28" r="17" fill="#3A1A5E" stroke="url(#gGold)" stroke-width="2"/><g transform="translate(74 30) scale(.5) translate(-50 -62)">' + CROWN_G + '</g>'
    + '<g fill="#FFF6D8">' + star4(60, 14, 2.2) + star4(90, 44, 1.8) + '</g>') + '<i class="tw t4"></i>',
};

// ink: 숫자·검은 무늬 색, red: 빨간 무늬 색, bg: 그림이 오기 전 바탕색, glow: 어두운 바탕에서 글자 둘레 빛, lift: 밝은 바탕에서 글자 아래 밝은 선
// html: 앞면에 얹는 움직이는 장식, css: 그 장식의 모양 (u = 그림 주소)
const F = {
  crane: { ink: '#2B2622', red: '#C8372D', bg: '#F8F1E1', lift: 'rgba(255,255,255,.55)' },
  frost: { ink: '#12355B', red: '#D3264F', bg: '#EAF6FC', lift: 'rgba(255,255,255,.8)' },
  cherry: { ink: '#3A1F1B', red: '#D0142C', bg: '#FFF8F0', lift: 'rgba(255,255,255,.7)' },
  firefly: {
    ink: '#A8FFE6', red: '#FF8FB0', bg: '#07161A', glow: 'rgba(90,255,200,.55)', rglow: 'rgba(255,120,170,.5)',
    html: '<i class="fz f1"></i><i class="fz f2"></i><i class="fz f3"></i>',
    css: () => '.card.dk-firefly .fz{width:10px;height:10px;margin:-5px;border-radius:50%;background:radial-gradient(circle,#F6FFD6 0 16%,rgba(190,255,140,.8) 30%,rgba(90,255,180,0) 70%);animation:fzBlink 3.4s ease-in-out infinite}'
      + '.card.dk-firefly .fz.f1{left:70px;top:30px}.card.dk-firefly .fz.f2{left:88px;top:58px;animation-delay:-1.2s;animation-duration:2.9s}.card.dk-firefly .fz.f3{left:22px;top:112px;animation-delay:-2.3s;animation-duration:3.8s}'
      + '@keyframes fzBlink{0%,100%{opacity:.1;transform:translate(0,0) scale(.6)}45%{opacity:1;transform:translate(2px,-4px) scale(1)}70%{opacity:.5}}',
  },
  bolt: {
    ink: '#F4F6FF', red: '#FF6A4A', bg: '#121A33', glow: 'rgba(140,170,255,.5)', rglow: 'rgba(255,110,60,.5)',
    html: '<i class="fz bfl"></i>',
    // 구름 속 번개가 몇 초마다 번쩍인다
    css: (u) => '.card.dk-bolt .fz.bfl{inset:0;background:url("' + u('sets/bolt/fflash.webp') + '") 0 0/100% 100% no-repeat;opacity:0;animation:fzFlash 6.5s linear infinite}'
      + '@keyframes fzFlash{0%,84%{opacity:0}85%{opacity:1}87%{opacity:.15}89%{opacity:.85}93%,100%{opacity:0}}',
  },
  gear: {
    ink: '#2A1C10', red: '#9B2A1A', bg: '#F1E4C7', lift: 'rgba(255,240,210,.6)',
    html: '<i class="fz gcg"></i>',
    // 놋쇠 판 위에서 톱니가 천천히 돈다
    css: (u) => '.card.dk-gear .fz.gcg{left:60.5px;top:13px;width:29px;height:29px;background:url("' + u('sets/gear/cog_c.webp') + '") 0 0/100% 100% no-repeat;filter:drop-shadow(0 1.5px 1px rgba(0,0,0,.55));animation:fzTurn 30s linear infinite}'
      + '@keyframes fzTurn{to{transform:rotate(360deg)}}',
  },
  engrave: {
    ink: '#141414', red: '#A8102A', bg: '#FBF8EF', lift: 'rgba(255,255,255,.6)',
    html: '<i class="fz esh"></i>',
    css: () => '.card.dk-engrave .fz.esh{inset:-20% -60%;background:linear-gradient(115deg,transparent 44%,rgba(255,255,255,.55) 50%,transparent 56%);transform:translateX(-60%);animation:fzSheen 9s ease-in-out infinite}',
  },
  najeon: {
    ink: '#F4F0FF', red: '#F2553F', bg: '#0B090E', glow: 'rgba(200,230,255,.4)', rglow: 'rgba(255,110,90,.45)',
    html: '<i class="fz nsh"><b></b></i>',
    // 자개 조각 위로만 무지갯빛이 흐른다 (fmask.webp = 자개 자리)
    css: (u) => '.card.dk-najeon .fz.nsh{inset:0;overflow:hidden;-webkit-mask:url("' + u('sets/najeon/fmask.webp') + '") 0 0/100% 100%;mask:url("' + u('sets/najeon/fmask.webp') + '") 0 0/100% 100%}'
      + '.card.dk-najeon .fz.nsh b{position:absolute;inset:-10% -80%;background:linear-gradient(110deg,transparent 38%,rgba(255,200,236,.9) 44%,rgba(190,240,255,1) 50%,rgba(255,246,200,.9) 56%,transparent 62%);transform:translateX(-55%);animation:fzSheen 5s ease-in-out infinite}',
  },
  opera: {
    ink: '#2A0C14', red: '#B3122E', bg: '#FBF3E4', lift: 'rgba(255,236,190,.7)',
    html: '<i class="fz osp"></i>',
    // 휘장에서 내려오는 조명이 은은하게 밝아졌다 줄어든다
    css: (u) => '.card.dk-opera .fz.osp{inset:0;background:url("' + u('sets/opera/fspot.webp') + '") 0 0/100% 100% no-repeat;animation:fzGlow 4.2s ease-in-out infinite}'
      + '@keyframes fzGlow{0%,100%{opacity:.35}50%{opacity:1}}',
  },
  skull: {
    ink: '#2B1748', red: '#D61A73', bg: '#F7F4FF', lift: 'rgba(255,255,255,.75)',
    html: '<i class="fz ksh"></i>',
    // 무지갯빛이 비스듬히 지나간다 (수정에 빛이 갈라지듯)
    css: () => '.card.dk-skull .fz.ksh{inset:-20% -70%;background:linear-gradient(115deg,transparent 38%,rgba(255,120,200,.35) 43%,rgba(255,240,140,.35) 47%,rgba(120,255,200,.35) 51%,rgba(120,180,255,.4) 55%,rgba(190,140,255,.35) 59%,transparent 64%);transform:translateX(-60%);animation:fzSheen 6s ease-in-out infinite}',
  },
  hole: {
    ink: '#F2EEFF', red: '#FF4FA0', bg: '#06040D', glow: 'rgba(170,130,255,.55)', rglow: 'rgba(255,80,170,.55)',
    html: '<i class="fz hdk"></i><i class="fz hlz"></i>',
    // 강착 원반이 돌고, 그 위 빛 고리(사건의 지평선)가 숨 쉬듯 빛난다
    css: (u) => '.card.dk-hole .fz.hdk{left:52px;top:8px;width:42px;height:42px;background:url("' + u('sets/hole/disk.webp') + '") 0 0/100% 100% no-repeat;filter:brightness(1.45) saturate(1.3) drop-shadow(0 0 3px rgba(190,120,255,.7));animation:fzTurn 7s linear infinite}'
      + '.card.dk-hole .fz.hlz{left:61px;top:17px;width:24px;height:24px;background:url("' + u('sets/hole/lens.webp') + '") 0 0/100% 100% no-repeat;animation:fzLens 3.2s ease-in-out infinite}'
      + '@keyframes fzLens{0%,100%{transform:scale(.96);opacity:.85}50%{transform:scale(1.04);opacity:1}}',
  },
  phoenix: {
    ink: '#2A0E05', red: '#E2321A', bg: 'transparent', lift: 'rgba(255,236,200,.6)', // 탄 가장자리 바깥은 비어 있어(투명) 테이블이 비친다
    html: '<i class="fz pem"></i><i class="fz psp p1"></i><i class="fz psp p2"></i><i class="fz psp p3"></i>',
    // 울퉁불퉁하게 탄 테와 불길이 숨 쉬듯 빛나고, 왼쪽 아래에서 불씨가 피어오른다.
    // 2026-12-16 사용자: "종이에서 테두리 검은색 부분은 없애고 종이 울퉁불퉁한 건 유지" → 탄 테 바깥의 검은 자리를 비웠다. 네모 테두리 선 · 빛은 탄 종이 모양과 어긋나 뺐다 (빛은 그림의 불씨 테가 낸다)
    css: (u) => '.card.dk-phoenix .cf.cf.front{box-shadow:none}'
      + '.card.dk-phoenix .fz.pem{inset:0;background:url("' + u('sets/phoenix/fember.webp') + '") 0 0/100% 100% no-repeat;mix-blend-mode:screen;animation:fzGlow 2.6s ease-in-out infinite}'
      + '.card.dk-phoenix .fz.psp{left:14px;top:128px;width:3px;height:3px;border-radius:50%;background:#FFE7A0;box-shadow:0 0 4px 1px rgba(255,140,40,.9);opacity:0;animation:fzSpark 2.8s ease-out infinite}'
      + '.card.dk-phoenix .fz.p2{left:22px;animation-delay:-.9s;animation-duration:3.3s}.card.dk-phoenix .fz.p3{left:8px;top:120px;animation-delay:-1.9s;animation-duration:2.5s}'
      + '@keyframes fzSpark{0%{opacity:0;transform:translate(0,0) scale(1)}15%{opacity:1}100%{opacity:0;transform:translate(9px,-46px) scale(.4)}}',
  },
  gun: {
    ink: '#1B1E22', red: '#B22A1A', bg: '#CDD1D6', lift: 'rgba(255,255,255,.55)',
    html: '<i class="fz gst"></i>',
    // 강철판 위로 빛이 한 번씩 번뜩인다
    css: () => '.card.dk-gun .fz.gst{inset:-20% -70%;background:linear-gradient(110deg,transparent 44%,rgba(255,255,255,.75) 49%,rgba(255,255,255,.95) 50%,rgba(255,255,255,.75) 51%,transparent 56%);transform:translateX(-60%);animation:fzSheen 5.5s cubic-bezier(.6,0,.4,1) infinite}',
  },
  lg_challenger: {
    ink: '#F4F8FF', red: '#FF6FB5', bg: '#070B24', glow: 'rgba(124,242,255,.5)', rglow: 'rgba(255,111,181,.5)',
    html: '<i class="fz cgl"></i><i class="fz ctw t1"></i><i class="fz ctw t2"></i><i class="fz ctw t3"></i>',
    // 은하가 돌고 별이 반짝인다
    css: (u) => '.card.dk-lg_challenger .fz.cgl{left:54px;top:10px;width:38px;height:38px;background:url("' + u('sets/lg_challenger/galaxy.webp') + '") 0 0/100% 100% no-repeat;animation:fzTurn 24s linear infinite reverse}'
      + '.card.dk-lg_challenger .fz.ctw{width:7px;height:7px;margin:-3.5px;background:#fff;clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:fzTw 2.4s ease-in-out infinite}'
      + '.card.dk-lg_challenger .fz.t1{left:56px;top:56px}.card.dk-lg_challenger .fz.t2{left:30px;top:98px;animation-delay:-.8s}.card.dk-lg_challenger .fz.t3{left:90px;top:68px;animation-delay:-1.6s;width:5px;height:5px}'
      + '@keyframes fzTw{0%,100%{opacity:.15;transform:scale(.5) rotate(0)}50%{opacity:1;transform:scale(1) rotate(45deg)}}',
  },
  lg_bronze: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.6)', html: LEAGUE.lg_bronze },
  lg_silver: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.7)', html: LEAGUE.lg_silver },
  lg_gold: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.6)', html: LEAGUE.lg_gold },
  lg_platinum: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.7)', html: LEAGUE.lg_platinum },
  lg_diamond: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.7)', html: LEAGUE.lg_diamond },
  lg_master: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.6)', html: LEAGUE.lg_master },
  lg_grandmaster: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.6)', html: LEAGUE.lg_grandmaster },
  crown: { bg: 'var(--cf)', lift: 'rgba(255,255,255,.6)', html: LEAGUE.crown },
  moon: {
    ink: '#1A2238', red: '#B0263F', bg: '#F4F3F7', lift: 'rgba(255,255,255,.85)',
    html: '<i class="fz mmi"></i><i class="fz msh"></i><i class="fz msp"><b></b></i>',
    // 아래쪽 안개가 천천히 흐르고, 진주빛이 비스듬히 훑고 지나간다
    css: (u) => '.card.dk-moon .fz.mmi{left:0;bottom:0;width:200%;height:46px;background:url("' + u('sets/moon/mist.webp') + '") 0 100%/50% 100% repeat-x;opacity:.55;animation:fzMist 16s linear infinite}'
      + '.card.dk-moon .fz.msh{inset:-20% -60%;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.55) 47%,rgba(220,236,255,.7) 50%,rgba(255,226,246,.5) 53%,transparent 60%);transform:translateX(-60%);animation:fzSheen 7s ease-in-out infinite}'
      + '.card.dk-moon .fz.msp{left:73px;top:29.5px;width:0;height:0;animation:fzOrbit 9s linear infinite}'
      + '.card.dk-moon .fz.msp b{position:absolute;left:-4px;top:-26px;width:8px;height:16px;background:url("' + u('sets/moon/spirit.webp') + '") 0 0/100% 100% no-repeat;transform:rotate(90deg);opacity:.9}'
      + '@keyframes fzOrbit{to{transform:rotate(360deg)}}'
      + '@keyframes fzMist{to{transform:translateX(-50%)}}'
      + '@keyframes fzSheen{0%,55%{transform:translateX(-60%)}85%,100%{transform:translateX(60%)}}',
  },
};

for (const [id, f] of Object.entries(F)) {
  if (!ART[id]) continue;
  ART[id].front = f.html || '';
}

kitCss('fronts', (u) => {
  let css = '.card .fz{position:absolute;pointer-events:none;will-change:transform,opacity}'
    // 블랙홀 · 리볼버는 카드가 실제로 뚫려 있지만(뒷면), 앞면은 숫자·무늬가 잘 보이게 막는다. 구멍 그림은 앞면 오른쪽 위에 있다.
    + '.card.dk-hole .cf.front,.card.dk-gun .cf.front{-webkit-mask:none!important;mask:none!important}';
  for (const [id, f] of Object.entries(F)) {
    const d = '.card.dk-' + id;
    css += d + ' .cf.front{background:url("' + u('sets/' + id + '/face.webp') + '") 0 0/100% 100% no-repeat,' + f.bg + (f.ink ? ';--ci:' + f.ink + ';--cr:' + f.red : '') + '}';
    if (f.glow) {
      css += d + ' .front .rk{text-shadow:0 0 6px ' + f.glow + ',0 0 1px ' + f.glow + '}' + d + ' .front svg{filter:drop-shadow(0 0 3px ' + f.glow + ')}';
      if (f.rglow) css += d + '.red .front .rk{text-shadow:0 0 6px ' + f.rglow + ',0 0 1px ' + f.rglow + '}' + d + '.red .front svg{filter:drop-shadow(0 0 3px ' + f.rglow + ')}';
    } else if (f.lift) css += d + ' .front .rk{text-shadow:0 1px 0 ' + f.lift + '}';
    if (f.css) css += f.css(u);
  }
  return css;
});
