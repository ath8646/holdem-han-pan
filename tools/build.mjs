// 한 번에 네 가지를 만든다:
//   dist/demo/index.html           서버 없이 도는 미리보기 (한 파일)
//   dist/site/index.html           Supabase 에 붙는 실제 서비스용 (한 파일, config.json 의 주소·공개 키가 들어간다) + 링크 미리보기 그림·아이콘
//   dist/site/practice/index.html  사이트의 「가입 없이 해 보기」 (연습 모드, 설정에 가입하러 가는 줄이 있다)
//   dist/function/index.ts         Edge Function 배포용 (src/core 를 합친 한 파일)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync, statSync, cpSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const html = readFileSync(root + 'src/client/index.html', 'utf8');
const cfg = existsSync(root + 'config.json') ? JSON.parse(readFileSync(root + 'config.json', 'utf8')) : null;

// 세트 그림 파일 (src/client/assets/sets/…): 내용이 바뀔 때만 새로 받도록 파일마다 짧은 해시를 붙인다 (fx.js 의 assetUrl)
const ASSETS = root + 'src/client/assets/sets';
const ASSETV = {};
(function walk(d, rel) {
  if (!existsSync(d)) return;
  for (const f of readdirSync(d)) {
    const p = d + '/' + f, r = rel + f;
    if (statSync(p).isDirectory()) walk(p, r + '/');
    else ASSETV['sets/' + r] = createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 8);
  }
})(ASSETS, '');
async function bundle(entry, minify) {
  const r = await build({ entryPoints: [root + entry], bundle: true, format: 'iife', target: 'es2020', minify, write: false, legalComments: 'none', charset: 'utf8', define: { __ASSETV__: JSON.stringify(ASSETV) } });
  return r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
}
// 실제 서비스용 페이지는 Supabase 서버에 미리 연결해 둔다 (큰 스크립트를 읽는 동안 연결이 끝나 있게)
const attr = (s) => String(s).replace(/[&"<>]/g, (c) => '&#' + c.charCodeAt(0) + ';');
// 사이트 주소: 링크 미리보기(카카오톡 등)는 그림 주소를 전체 주소로 받는다
const SITE = 'https://holdem-han-pan.vercel.app';
// 언어: 마크업의 글자는 src/client/lang/*.js 에서 가져와 언어별로 구워 넣는다 (data-i18n · data-i18n-<속성>).
// 한국어 페이지는 / · /practice/, 영어 페이지는 /en/ · /en/practice/ (공유 미리보기와 탭 제목이 그 언어로 나온다).
// 어느 페이지든 고른 언어가 다르면 스크립트가 화면을 보이기 전에 바꿔 입힌다 (i18n.js initLang).
const LANGS = { ko: (await import(root + 'src/client/lang/ko.js')).default, en: (await import(root + 'src/client/lang/en.js')).default };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => '&#' + c.charCodeAt(0) + ';');
function text(lang, key) {
  const v = LANGS[lang][key];
  if (typeof v !== 'string') throw new Error('언어 파일(' + lang + ')에 마크업용 글자가 없어요: ' + key);
  return v;
}
function bake(src, lang) {
  return src
    .replace(/(<[a-zA-Z][^<>]*?\sdata-i18n="([^"]+)"[^<>]*>)(<\/)/g, (m, open, key, close) => open + esc(text(lang, key)) + close)
    .replace(/\sdata-i18n-(placeholder|aria-label|title|alt)="([^"]+)"/g, (m, a, key) => m + ' ' + a + '="' + attr(text(lang, key)) + '"');
}
for (const lang of Object.keys(LANGS)) for (const k of Object.keys(LANGS.ko)) if (!(k in LANGS[lang])) throw new Error(lang + ' 언어 파일에 없는 열쇠: ' + k);
const siteHead = (lang) => ['<meta property="og:type" content="website">', '<meta property="og:site_name" content="' + attr(text(lang, 'meta.title')) + '">', '<meta property="og:title" content="' + attr(text(lang, 'meta.title')) + '">',
  '<meta property="og:description" content="' + attr(text(lang, 'meta.og_desc')) + '">', '<meta property="og:url" content="' + SITE + (lang === 'ko' ? '/' : '/' + lang + '/') + '">',
  '<meta property="og:locale" content="' + (lang === 'ko' ? 'ko_KR' : 'en_US') + '">',
  '<meta property="og:image" content="' + SITE + (lang === 'ko' ? '/og.png' : '/og-' + lang + '.png') + '">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
  '<meta name="twitter:card" content="summary_large_image">', '<link rel="alternate" hreflang="ko" href="' + SITE + '/">', '<link rel="alternate" hreflang="en" href="' + SITE + '/en/">', '<link rel="alternate" hreflang="x-default" href="' + SITE + '/">',
  '<link rel="apple-touch-icon" href="/icon-180.png">', '<link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png">', '<script>window.__ASSET="/assets/"</script>'].join('\n');
// 글꼴 (2026-12-17 사용자: 글자는 Wanted Sans, 칩·팟·골드 숫자는 Barlow Semi Condensed).
//  사이트: 화면 문구의 글자만 추린 파일(Hanpan UI, 98KB)을 먼저 받아 첫 화면부터 그 글꼴로 그린다. 거기 없는 글자(닉네임)는 CDN 의 나눠 받는 Wanted Sans 가 채운다.
//  미리보기(한 파일): 추린 파일을 둘 곳이 없어 CDN 것만 쓴다.
const NUM_RANGE = 'U+30-39,U+2B,U+2C,U+2E,U+2F,U+3A,U+BD,U+2212';
const WS_CDN = 'https://cdn.jsdelivr.net/npm/wanted-sans@1.0.3/fonts/webfonts/variable/split/WantedSansVariable.css';
const BSC_CDN = 'https://cdn.jsdelivr.net/npm/@fontsource/barlow-semi-condensed@5.3.1/files/barlow-semi-condensed-latin-';
const numFace = (url, w) => '@font-face{font-family:"Hanpan Num";src:url(' + url + ') format("woff2");font-weight:' + w + ';font-display:block;unicode-range:' + NUM_RANGE + ';size-adjust:112%}';
const FONTS_SITE = ['<link rel="preload" href="/fonts/ws-ui.woff2" as="font" type="font/woff2" crossorigin>', '<link rel="preload" href="/fonts/bsc-num-600.woff2" as="font" type="font/woff2" crossorigin>',
  '<style>@font-face{font-family:"Hanpan UI";src:url(/fonts/ws-ui.woff2) format("woff2");font-weight:400 1000;font-display:block}' + numFace('/fonts/bsc-num-500.woff2', '100 500') + numFace('/fonts/bsc-num-600.woff2', '600 1000') + '</style>',
  '<link rel="stylesheet" href="' + WS_CDN + '" media="print" onload="this.media=\'all\'">'].join('\n');
const FONTS_DEMO = '<link rel="stylesheet" href="' + WS_CDN + '">\n<style>' + numFace(BSC_CDN + '500-normal.woff2', '100 500') + numFace(BSC_CDN + '600-normal.woff2', '600 1000') + '</style>';
const PRACTICE_HEAD = '<link rel="apple-touch-icon" href="/icon-180.png"><script>window.__ASSET="/assets/"</script>';
// o: { config, head, lang, title(언어 파일의 열쇠) }
function page(js, o = {}) {
  const lang = o.lang || 'ko', config = o.config || null, title = o.title || 'meta.title';
  const hints = config && config.url ? '<link rel="preconnect" href="' + attr(new URL(config.url).origin) + '" crossorigin>' : '';
  return bake(html, lang).replace('<html lang="<!--LANG-->">', () => '<html lang="' + lang + '"' + (title === 'meta.title' ? '' : ' data-title="' + title + '"') + '>')
    .replace('<!--TITLE-->', () => esc(text(lang, title))).replace('<!--DESC-->', () => attr(text(lang, 'meta.desc'))).replace('<!--SEARCH-->', () => attr(text(lang, 'meta.search')))
    .replace('<!--HINTS-->', () => hints).replace('<!--FONTS-->', () => (o.head ? FONTS_SITE : FONTS_DEMO)).replace('<!--SITEHEAD-->', () => o.head || '')
    .replace('/*CONFIG*/null', () => JSON.stringify(config).replace(/</g, '\\u003c')).replace('/*BUNDLE*/', () => js);
}
for (const d of ['dist/demo', 'dist/site', 'dist/site/practice', 'dist/site/en', 'dist/site/en/practice', 'dist/function']) mkdirSync(root + d, { recursive: true });
writeFileSync(root + 'dist/demo/index.html', page(await bundle('src/client/main-demo.js', false)));
const siteJs = await bundle('src/client/main-site.js', true), practiceJs = await bundle('src/client/main-practice.js', true);
for (const lang of Object.keys(LANGS)) {
  const dir = root + 'dist/site/' + (lang === 'ko' ? '' : lang + '/');
  writeFileSync(dir + 'index.html', page(siteJs, { config: cfg, head: siteHead(lang), lang }));
  writeFileSync(dir + 'practice/index.html', page(practiceJs, { head: PRACTICE_HEAD, lang, title: 'meta.title_practice' }));
}
mkdirSync(root + 'dist/site/fonts', { recursive: true });
for (const f of readdirSync(root + 'src/client/assets/fonts')) copyFileSync(root + 'src/client/assets/fonts/' + f, root + 'dist/site/fonts/' + f);
// 지운 그림이 남지 않게 먼저 비우고 복사한다
if (existsSync(ASSETS)) for (const d of ['dist/site/assets/sets', 'dist/demo/assets/sets']) { rmSync(root + d, { recursive: true, force: true }); cpSync(ASSETS, root + d, { recursive: true }); }
for (const f of ['og.png', 'og-en.png', 'icon-180.png', 'icon-512.png']) if (existsSync(root + 'src/client/assets/' + f)) copyFileSync(root + 'src/client/assets/' + f, root + 'dist/site/' + f);
const fn = await build({ entryPoints: [root + 'supabase/functions/holdem/index.ts'], bundle: true, format: 'esm', target: 'es2022', write: false, external: ['npm:*', 'jsr:*'], charset: 'utf8', legalComments: 'none' });
writeFileSync(root + 'dist/function/index.ts', '// tools/build.mjs 가 만든 파일. 고칠 때는 supabase/functions/holdem/index.ts 와 src/core 를 고친 뒤 다시 빌드한다.\n' + fn.outputFiles[0].text);
for (const f of ['dist/demo/index.html', 'dist/site/index.html', 'dist/site/en/index.html', 'dist/site/practice/index.html', 'dist/function/index.ts']) console.log(f, (readFileSync(root + f).length / 1024).toFixed(0) + ' KB');
