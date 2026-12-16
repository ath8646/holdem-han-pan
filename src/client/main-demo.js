// 미리보기(데모)용 시작점: 서버 없이 이 브라우저 안에서만 돈다.
import { start } from './app.js';
import './kits/index.js';
import { createLocal } from './net-local.js';

start((opt) => createLocal(opt));
