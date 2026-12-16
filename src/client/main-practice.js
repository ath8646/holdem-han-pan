// 사이트 안의 「가입 없이 해 보기」: 연습 모드와 같지만, 설정에 가입하러 가는 줄이 있다 (/practice/).
import { start } from './app.js';
import './kits/index.js';
import { createLocal } from './net-local.js';

start((opt) => createLocal(opt), { practice: true });
