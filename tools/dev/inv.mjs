// 한글이 든 문자열 리터럴·템플릿 조각을 파일별로 센다 (주석 제외)
import { tokenizer } from 'acorn';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const files = [...readdirSync('src/client').filter((f) => f.endsWith('.js')).map((f) => 'src/client/' + f), ...readdirSync('src/client/kits').map((f) => 'src/client/kits/' + f), ...readdirSync('src/core').map((f) => 'src/core/' + f)];
const HAN = /[가-힣]/;
const all = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  let n = 0, chars = 0;
  try {
    for (const tok of tokenizer(src, { ecmaVersion: 2022, sourceType: 'module', locations: true })) {
      const isStr = tok.type.label === 'string', isTpl = tok.type.label === 'template';
      if ((isStr || isTpl) && HAN.test(tok.value)) { n++; chars += tok.value.length; all.push({ f, line: tok.loc.start.line, v: tok.value }); }
    }
  } catch (e) { console.log('ERR', f, e.message); }
  if (n) console.log(f.padEnd(34), String(n).padStart(4), 'strings', String(chars).padStart(6), 'chars');
}
console.log('total', all.length, all.reduce((a, x) => a + x.v.length, 0));
writeFileSync('/tmp/lt/inv.json', JSON.stringify(all));
