// 친구·선물·친구 방에 쓰는 값. 서버와 화면이 같은 값을 쓴다.
// 선물은 골드(게임 재화)만 오가고, 하루에 보낼 수 있는 양과 받을 수 있는 양이 정해져 있다.
// 리그가 올라가도 한도는 그대로다 (친구에게 골드를 몰아줘 리그를 건너뛰는 일을 막는다).
export const GIFT = { send: 2000, recv: 4000, keep: 500, step: 100, options: [200, 500, 1000, 2000] };
export const FRIEND_MAX = 50;

// 방 코드: 헷갈리는 글자(0·O·1·I)를 뺀 6자리
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (rng) => Array.from({ length: 6 }, () => ALPHA[Math.floor(rng() * ALPHA.length)]).join('');
export const normCode = (s) => { const c = String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c : ''; };

// 선물 한도는 한국 시간 자정에 새로 시작한다 (그날이 시작한 시각, ms)
export const dayStart = (now) => Math.floor((now + 9 * 3600000) / 86400000) * 86400000 - 9 * 3600000;

// 닉네임: 테이블·랭킹·친구 목록에 보이는 이름. 한글·영문·숫자 2~8자, 띄어쓰기와 기호는 안 된다.
// 아이디(로그인·친구 찾기에 쓰는 영문 소문자)와는 따로다. 다른 사람의 닉네임·아이디와 겹치면 안 된다(서버가 확인한다).
export const NICK_RE = /^[가-힣a-zA-Z0-9]{2,8}$/;
export const normNick = (s) => { const n = String(s == null ? '' : s).trim().normalize('NFC'); return NICK_RE.test(n) ? n : ''; };

// 비밀번호를 잊었을 때 쓰는 복구 코드: 방 코드와 같은 글자로 12자리 (4자리씩 끊어 보여 준다)
export const newRecovery = (rng) => Array.from({ length: 12 }, () => ALPHA[Math.floor(rng() * ALPHA.length)]).join('');
export const normRecovery = (s) => { const c = String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 12 && [...c].every((x) => ALPHA.includes(x)) ? c : ''; };
export const showRecovery = (c) => String(c).replace(/(.{4})(?=.)/g, '$1-');
