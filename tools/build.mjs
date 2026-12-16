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
const SITE_HEAD = ['<meta property="og:type" content="website">', '<meta property="og:site_name" content="홀덤 한 판">', '<meta property="og:title" content="홀덤 한 판">',
  '<meta property="og:description" content="게임 머니로만 치는 6인 텍사스 홀덤. 결제나 현금 환전은 없어요.">', '<meta property="og:url" content="' + SITE + '/">',
  '<meta property="og:image" content="' + SITE + '/og.png">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
  '<meta name="twitter:card" content="summary_large_image">', '<link rel="apple-touch-icon" href="/icon-180.png">', '<link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png">'].join('\n');
function page(js, config, head, title) {
  const hints = config && config.url ? '<link rel="preconnect" href="' + attr(new URL(config.url).origin) + '" crossorigin>' : '';
  return html.replace('<!--HINTS-->', () => hints).replace('<!--SITEHEAD-->', () => head || '').replace('<title>홀덤 한 판</title>', () => '<title>' + (title || '홀덤 한 판') + '</title>')
    .replace('/*CONFIG*/null', () => JSON.stringify(config).replace(/</g, '\\u003c')).replace('/*BUNDLE*/', () => js);
}
for (const d of ['dist/demo', 'dist/site', 'dist/site/practice', 'dist/function']) mkdirSync(root + d, { recursive: true });
writeFileSync(root + 'dist/demo/index.html', page(await bundle('src/client/main-demo.js', false), null));
writeFileSync(root + 'dist/site/index.html', page(await bundle('src/client/main-site.js', true), cfg, SITE_HEAD));
writeFileSync(root + 'dist/site/practice/index.html', page(await bundle('src/client/main-practice.js', true), null, '<link rel="apple-touch-icon" href="/icon-180.png"><script>window.__ASSET="../assets/"</script>', '홀덤 한 판 · 연습'));
// 지운 그림이 남지 않게 먼저 비우고 복사한다
if (existsSync(ASSETS)) for (const d of ['dist/site/assets/sets', 'dist/demo/assets/sets']) { rmSync(root + d, { recursive: true, force: true }); cpSync(ASSETS, root + d, { recursive: true }); }
for (const f of ['og.png', 'icon-180.png', 'icon-512.png']) copyFileSync(root + 'src/client/assets/' + f, root + 'dist/site/' + f);
const fn = await build({ entryPoints: [root + 'supabase/functions/holdem/index.ts'], bundle: true, format: 'esm', target: 'es2022', write: false, external: ['npm:*', 'jsr:*'], charset: 'utf8', legalComments: 'none' });
writeFileSync(root + 'dist/function/index.ts', '// tools/build.mjs 가 만든 파일. 고칠 때는 supabase/functions/holdem/index.ts 와 src/core 를 고친 뒤 다시 빌드한다.\n' + fn.outputFiles[0].text);
for (const f of ['dist/demo/index.html', 'dist/site/index.html', 'dist/site/practice/index.html', 'dist/function/index.ts']) console.log(f, (readFileSync(root + f).length / 1024).toFixed(0) + ' KB');
