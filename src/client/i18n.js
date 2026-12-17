// 언어. 화면에 보이는 글자는 lang/ko.js · lang/en.js 에만 둔다.
// 여기서는 고르고(tr) · 바꾸고(setLang) · 마크업에 입힌다(applyStatic: data-i18n 이 붙은 요소).
// 서버는 언어를 모른다: 오류는 코드로, 족보 이름은 한국어 이름으로 오므로 여기서 바꿔 읽는다.
import ko from './lang/ko.js';
import en from './lang/en.js';

const LANGS = { ko, en };
const KEY = 'holdem:lang';
export const LANG_LIST = [['ko', '한국어'], ['en', 'English']]; // 제 언어로 적은 이름

// 고른 언어 → 주소(/en/) → 브라우저 언어. 한국어도 영어도 아닌 브라우저는 영어로.
function pick() {
  if (typeof document === 'undefined') return 'ko'; // 시험(Node): 브라우저가 아니면 한국어로 고정한다
  try { const v = localStorage.getItem(KEY); if (LANGS[v]) return v; } catch (e) { /* 저장소가 막힌 곳 */ }
  if (typeof location !== 'undefined' && /^\/en(\/|$)/.test(location.pathname)) return 'en';
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const list = nav ? (nav.languages && nav.languages.length ? nav.languages : [nav.language || '']) : [];
  for (const l of list) { const b = String(l).slice(0, 2).toLowerCase(); if (LANGS[b]) return b; }
  return list.length && list[0] ? 'en' : 'ko';
}
let cur = pick();
export const lang = () => cur;

// tr('열쇠', { 값 }): 글자면 {이름} 자리를 채우고, 함수면 값을 넘겨 부른다 (조사·복수형·어순은 언어 파일이 정한다)
export function tr(key, p) {
  let v = LANGS[cur][key];
  if (v === undefined) v = ko[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(p === undefined ? {} : p);
  return p ? v.replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : p[k])) : v;
}
export const has = (key) => LANGS[cur][key] !== undefined || ko[key] !== undefined;

// 이름: 리그 · 캐릭터 · 세트 (코드에는 번호·아이디만 있다)
export const lgName = (i) => tr('league.' + (i || 0));
export const skinName = (id) => tr('skin.' + id);
export const deckName = (id) => tr('deck.' + id);
export const deckDesc = (id) => tr('deck.' + id + '.desc');
export const gearName = (id) => tr('gear.' + id);
// 연습 모드에서 이름을 정하지 않았을 때의 내 이름 (「나」· You): 어느 언어로 저장됐든 알아본다
export const isMeDefault = (name) => Object.values(LANGS).some((L) => L['me.default'] === name);
// 족보: 서버와 엔진은 한국어 이름을 준다 (기록에도 그렇게 남아 있다). 그 이름으로 번호를 찾아 지금 언어로 읽는다.
const HANDS = {};
for (let i = 0; i < 10; i++) HANDS[ko['hand.' + i]] = 'hand.' + i;
export const handKey = (name) => HANDS[name] || '';
export const handKo = (cat) => ko['hand.' + cat]; // 서버가 쓰는 이름 그대로 (연습 모드의 예시 기록)
export const handT = (name) => (HANDS[name] ? tr(HANDS[name]) : name || '');
// 팟 이름: 하나면 「팟」, 둘이면 메인 · 사이드, 더 많으면 사이드에 번호
export const potName = (i, n) => (n <= 1 ? tr('pot.pot') : i === 0 ? tr('pot.main') : n === 2 ? tr('pot.side') : tr('pot.side_n', { n: i }));
export const potTag = (i, n) => (n <= 1 ? '' : i === 0 ? tr('pot.tag_main') : n === 2 ? tr('pot.tag_side') : tr('pot.tag_side_n', { n: i }));
// 숫자: 큰 수 줄여 쓰기(12.5만 · 125K), 칩 위의 짧은 값(1천 · 1K), 날짜
export const big = (n) => LANGS[cur]['num.big'](n);
export const chipShort = (v) => LANGS[cur]['num.chip'](v);
export const dateShort = (ms) => LANGS[cur]['date.short'](ms);

// 마크업에 글자 입히기: data-i18n="열쇠" 는 글자, data-i18n-<속성>="열쇠" 는 그 속성
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
export function applyStatic(root) {
  const r = root || document;
  for (const el of r.querySelectorAll('[data-i18n]')) { const s = tr(el.dataset.i18n); if (el.textContent !== s) el.textContent = s; }
  for (const a of ATTRS) for (const el of r.querySelectorAll('[data-i18n-' + a + ']')) el.setAttribute(a, tr(el.getAttribute('data-i18n-' + a)));
}
// 문서 머리: html lang · 탭 제목 · 설명
function head() {
  const d = document.documentElement;
  d.lang = cur;
  document.title = tr(d.dataset.title || 'meta.title');
  const m = document.querySelector('meta[name="description"]'); if (m) m.content = tr('meta.desc');
}
const subs = [];
export const onLang = (fn) => { subs.push(fn); };
export function setLang(l) {
  if (!LANGS[l] || l === cur) return;
  cur = l;
  try { localStorage.setItem(KEY, l); } catch (e) { /* 이번 방문 동안만 바뀐다 */ }
  head(); applyStatic();
  for (const f of subs) f(l);
}
// 시작할 때 한 번: 구워 둔 언어와 다르면 화면을 보이기 전에 바꿔 입힌다
export function initLang() {
  if (typeof document === 'undefined') return;
  if (document.documentElement.lang !== cur) { head(); applyStatic(); }
}
