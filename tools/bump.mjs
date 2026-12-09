// إصدار واحد: يكتب رقم البناء في build.json وmeta، ويوحّد كل ?v= في index.html على نفس الرقم.
// السبب: التوكنات كانت مكتوبة بالإيد (app.js?v=20261209v24) وعمرها ما اتغيرت مع البناء،
// فأي ملف متغير كان ممكن يتقرا من الكاش. التشغيل: node tools/bump.mjs 20261209v50
import { readFileSync, writeFileSync } from 'node:fs';

const build = process.argv[2];
if (!/^\d{8}v\d+$/.test(String(build || ''))) {
  console.error('usage: node tools/bump.mjs YYYYMMDDvNN');
  process.exit(1);
}

const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
writeFileSync('public/build.json', JSON.stringify({ build, at }) + '\n');

let html = readFileSync('public/index.html', 'utf8');
html = html.replace(/content="\d{8}v\d+"/g, `content="${build}"`);
html = html.replace(/(\?v=)[0-9A-Za-z]+/g, `$1${build}`);
writeFileSync('public/index.html', html);


// كاش الـservice worker بيتسمى برقم البناء، والنسخة القديمة بتتمسح في activate (public/sw.js).
// من غير كده الكاش كان بيجمع نسخة editor.js لكل بناء ويقدر يقدم نسخة قديمة تحت تاج جديد.
let sw = readFileSync('public/sw.js', 'utf8');
sw = sw.replace(/const CACHE = '[^']*';/, `const CACHE = 'mansati-${build}';`);
writeFileSync('public/sw.js', sw);
const cacheName = (sw.match(/const CACHE = '[^']*';/) || [''])[0];
console.log('cache', cacheName);

const tokens = [...new Set((html.match(/\?v=[0-9A-Za-z]+/g) || []))];
console.log('build', build);
console.log('tokens', tokens.join(' '));
