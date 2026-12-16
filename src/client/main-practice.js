// 사이트 안의 「가입 없이 한 판 해 보기」 (/practice/): 브론즈 리그에 바로 앉아 한 판을 하고, 판이 끝나면 로그인(가입) 화면으로 간다.
// 칩·기록은 남기지 않는다 (2026-12-16 사용자: "브론즈 리그에서 한 판 해 보고 끝나면 로그인 화면이 뜨게").
import { start } from './app.js';
import './kits/index.js';
import { createLocal } from './net-local.js';

start((opt) => createLocal({ ...opt, trial: true }), { practice: true, trial: true });
