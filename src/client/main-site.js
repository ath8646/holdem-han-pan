// 실제 서비스용 시작점: window.HOLDEM 에 Supabase 주소와 공개 키가 있으면 온라인, 없으면 혼자 하는 연습.
import { start } from './app.js';
import './kits/index.js';
import { createLocal } from './net-local.js';
import { createOnline } from './net-online.js';

const cfg = window.HOLDEM;
start((opt) => (cfg && cfg.url && cfg.key ? createOnline(cfg, opt) : createLocal(opt)));
