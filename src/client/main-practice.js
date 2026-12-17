// 사이트 안의 「가입 없이 한 판 해 보기」 (/practice/): 브론즈 리그에 바로 앉아 한 판을 하고, 판이 끝나면 로그인(가입) 화면으로 간다.
// 칩·기록은 남기지 않는다 (2026-12-16 사용자: "브론즈 리그에서 한 판 해 보고 끝나면 로그인 화면이 뜨게").
import { start } from './app.js';
import './kits/index.js';
import { createLocal } from './net-local.js';

// 이미 로그인한 사람이 여기에 오면(가입한 뒤 뒤로가기 등) 연습 테이블을 다시 열지 않고 홈으로 보낸다 (2026-12-17 사용자: 뒤로가기를 누르면 게임 중으로 돌아가던 문제)
const signedIn = () => { try { const s = JSON.parse(localStorage.getItem('holdem-auth') || 'null'); return !!(s && s.refresh_token && s.user && s.user.id); } catch (e) { return false; } };
if (signedIn()) location.replace(new URL('../', location.href).href);
else start((opt) => createLocal({ ...opt, trial: true }), { practice: true, trial: true });
