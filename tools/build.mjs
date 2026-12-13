// 한 번에 세 가지를 만든다:
//   dist/demo/index.html   서버 없이 도는 미리보기 (한 파일)
//   dist/site/index.html   Supabase 에 붙는 실제 서비스용 (한 파일, config.json 의 주소·공개 키가 들어간다)
//   dist/function/index.ts Edge Function 배포용 (src/core 를 합친 한 파일)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const html = readFileSync(root + 'src/client/index.html', 'utf8');
const cfg = existsSync(root + 'config.json') ? JSON.parse(readFileSync(root + 'config.json', 'utf8')) : null;

async function bundle(entry, minify) {
  const r = await build({ entryPoints: [root + entry], bundle: true, format: 'iife', target: 'es2020', minify, write: false, legalComments: 'none', charset: 'utf8' });
  return r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
}
// 실제 서비스용 페이지는 Supabase 서버에 미리 연결해 둔다 (큰 스크립트를 읽는 동안 연결이 끝나 있게)
const attr = (s) => String(s).replace(/[&"<>]/g, (c) => '&#' + c.charCodeAt(0) + ';');
function page(js, config) {
  const hints = config && config.url ? '<link rel="preconnect" href="' + attr(new URL(config.url).origin) + '" crossorigin>' : '';
  return html.replace('<!--HINTS-->', () => hints).replace('/*CONFIG*/null', () => JSON.stringify(config).replace(/</g, '\\u003c')).replace('/*BUNDLE*/', () => js);
}
for (const d of ['dist/demo', 'dist/site', 'dist/function']) mkdirSync(root + d, { recursive: true });
writeFileSync(root + 'dist/demo/index.html', page(await bundle('src/client/main-demo.js', false), null));
writeFileSync(root + 'dist/site/index.html', page(await bundle('src/client/main-site.js', true), cfg));
const fn = await build({ entryPoints: [root + 'supabase/functions/holdem/index.ts'], bundle: true, format: 'esm', target: 'es2022', write: false, external: ['npm:*', 'jsr:*'], charset: 'utf8', legalComments: 'none' });
writeFileSync(root + 'dist/function/index.ts', '// tools/build.mjs 가 만든 파일. 고칠 때는 supabase/functions/holdem/index.ts 와 src/core 를 고친 뒤 다시 빌드한다.\n' + fn.outputFiles[0].text);
for (const f of ['dist/demo/index.html', 'dist/site/index.html', 'dist/function/index.ts']) console.log(f, (readFileSync(root + f).length / 1024).toFixed(0) + ' KB');
