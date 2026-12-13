// 친구·선물·친구 방에 쓰는 값. 서버와 화면이 같은 값을 쓴다.
// 선물은 골드(게임 재화)만 오가고, 하루에 보낼 수 있는 양과 받을 수 있는 양이 정해져 있다.
// 리그가 올라가도 한도는 그대로다 (친구에게 골드를 몰아줘 리그를 건너뛰는 일을 막는다).
export const GIFT = { send: 20000, recv: 40000, keep: 8000, step: 1000, options: [2000, 5000, 10000, 20000] };
export const FRIEND_MAX = 50;

// 방 코드: 헷갈리는 글자(0·O·1·I)를 뺀 6자리
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (rng) => Array.from({ length: 6 }, () => ALPHA[Math.floor(rng() * ALPHA.length)]).join('');
export const normCode = (s) => { const c = String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c : ''; };

// 선물 한도는 한국 시간 자정에 새로 시작한다 (그날이 시작한 시각, ms)
export const dayStart = (now) => Math.floor((now + 9 * 3600000) / 86400000) * 86400000 - 9 * 3600000;
