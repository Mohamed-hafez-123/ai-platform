// نسخة البناء على Vercel: رقم البناء بيتولد أوتوماتيك من الـcommit، فمفيش نشر بياخد نفس رقم
// النشر اللي قبله. ده شرط الكاش الطويل للملفات المربوطة بـ?v= (vercel.json بيدّيها سنة immutable)،
// ولو الرقم مااتغيرش مع نشر جديد، المستخدم بيفضل يشوف نسخة قديمة للأبد.
// بيتشغّل كـbuildCommand على Vercel، وبيعدّل ملفات public/ قبل ما تتنشر.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const sha = String(process.env.VERCEL_GIT_COMMIT_SHA || '').trim();
const build = sha ? sha.slice(0, 12) : 'v' + Date.now();
const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

if (!existsSync('public/index.html')) { console.log('no public/index.html — nothing to version'); process.exit(0); }
writeFileSync('public/build.json', JSON.stringify({ build, at }) + '\n');

let html = readFileSync('public/index.html', 'utf8');
html = html.replace(/content="(\d{8}v\d+|[0-9a-f]{7,40})"/g, `content="${build}"`);
html = html.replace(/(\?v=)[0-9A-Za-z]+/g, `$1${build}`);
writeFileSync('public/index.html', html);

if (existsSync('public/sw.js')) {
  let sw = readFileSync('public/sw.js', 'utf8');
  sw = sw.replace(/const CACHE = '[^']*';/, `const CACHE = 'mansati-${build}';`);
  writeFileSync('public/sw.js', sw);
}
console.log('vercel build id', build);
