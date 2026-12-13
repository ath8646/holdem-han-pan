// 배포용 한 줄짜리 함수 파일을 만든다. 큰따옴표와 역슬래시를 없애서(작은따옴표로 통일) 도구로 그대로 올리기 쉽게 한다.
import { build } from 'esbuild';
import { parse } from 'acorn';
import { writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const r = await build({ entryPoints: [root + 'supabase/functions/holdem/index.ts'], bundle: true, format: 'esm', target: 'es2022', write: false, external: ['npm:*', 'jsr:*'], charset: 'utf8', legalComments: 'none', minify: true });
let code = r.outputFiles[0].text.trim();
const edits = [];
(function walk(n) {
  if (!n || typeof n.type !== 'string') return;
  if (n.type === 'Literal' && typeof n.value === 'string' && code[n.start] === '"' && !/['\\\n]/.test(n.value)) edits.push([n.start, n.end, "'" + n.value + "'"]);
  for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') walk(v); }
})(parse(code, { ecmaVersion: 'latest', sourceType: 'module' }));
edits.sort((a, b) => b[0] - a[0]);
for (const [s, e, t] of edits) code = code.slice(0, s) + t + code.slice(e);
parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
writeFileSync(root + 'dist/function/index.js', code);
console.log('chars', code.length, 'dq', (code.match(/"/g) || []).length, 'backslash', (code.match(/\\/g) || []).length, 'newline', (code.match(/\n/g) || []).length);
