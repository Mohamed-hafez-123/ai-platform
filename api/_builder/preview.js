// Live preview: turn a project's saved files into ONE self-contained document the app can render in
// a sandboxed iframe. No server, no build step, no external service: the files the user saved are
// the files that run, so what the preview shows is the real project and not a mock of it.
//
// Everything here is pure string work so it can be tested without a browser.

const TEXT_EXT = /\.(css|js|mjs|json|svg|txt|md|html?)$/i;
const MIME = { css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', html: 'text/html' };

// A reference inside a project is relative to the file that wrote it. './a.css' from
// 'pages/index.html' means 'pages/a.css', not 'a.css'.
export function normalizePath(ref, fromPath) {
  const clean = String(ref || '').split('?')[0].split('#')[0].replace(/^\/+/, '');
  if (!clean || /^[a-z]+:/i.test(clean)) return null; // absolute URL or data: — leave it alone
  const dir = String(fromPath || '').includes('/') ? String(fromPath).slice(0, String(fromPath).lastIndexOf('/') + 1) : '';
  const out = [];
  for (const part of (dir + clean).split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

const esc = (s) => String(s).replace(/<\/script/gi, '<\\/script');
const dataUrl = (path, content) => {
  const ext = (path.split('.').pop() || '').toLowerCase();
  const mime = MIME[ext] || 'text/plain';
  return 'data:' + mime + ';charset=utf-8;base64,' + Buffer.from(String(content), 'utf8').toString('base64');
};

// The preview reports the project's own runtime errors back to the app, so a broken project shows a
// real error instead of an empty white box.
const BRIDGE = '<script>(function(){function send(m){try{parent.postMessage({__bp:"error",message:String(m).slice(0,400)},"*")}catch(e){}}' +
  'window.addEventListener("error",function(e){send((e&&e.message)||"خطأ في التنفيذ")});' +
  'window.addEventListener("unhandledrejection",function(e){send("Promise: "+String((e&&e.reason&&e.reason.message)||(e&&e.reason)||""))});' +
  'try{parent.postMessage({__bp:"ready"},"*")}catch(e){}' +
  '})();</script>';

export function buildPreview(files, opts = {}) {
  const map = new Map();
  for (const f of files || []) {
    const p = String(f.path || '').replace(/^\.?\//, '');
    if (p) map.set(p, String(f.content ?? ''));
  }
  if (!map.size) return { ok: false, error: 'المشروع مفيش فيه ملفات لسه' };
  const htmlFiles = [...map.keys()].filter((k) => /\.html?$/i.test(k));
  const entry = (opts.entry && map.has(opts.entry) ? opts.entry : null)
    || (map.has('index.html') ? 'index.html' : htmlFiles[0]);
  if (!entry) return { ok: false, error: 'مفيش ملف HTML في المشروع يتعرض' };

  const warnings = [];
  let html = map.get(entry);
  const inlineOf = (ref, fromPath) => {
    const p = normalizePath(ref, fromPath);
    if (!p || !map.has(p)) { if (p) warnings.push('ملف مش موجود: ' + p); return null; }
    return map.get(p);
  };

  // <link rel="stylesheet" href="...">  ->  <style>…</style>
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
    const m = /href\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!m) return tag;
    const css = inlineOf(m[1], entry);
    return css === null ? tag : '<style>\n' + css + '\n</style>';
  });

  // <script src="..."></script>  ->  <script>…</script>
  html = html.replace(/<script\b([^>]*?)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a, ref, b) => {
    const js = inlineOf(ref, entry);
    if (js === null) return tag;
    const attrs = (a + b).replace(/\s*src\s*=\s*["'][^"']+["']/i, '').trim();
    if (/type\s*=\s*["']module/i.test(attrs) && /\bimport\b|\bexport\b/.test(js)) {
      warnings.push('الملف ' + ref + ' فيه import/export — المعاينة بتشغله كملف عادي، لو المشروع محتاج موديولات شغّله بالمعاينة الكاملة');
    }
    return '<script' + (attrs ? ' ' + attrs : '') + '>\n' + esc(js) + '\n</script>';
  });

  // src="app.js"-style refs that survived (images, media) and css url(...) -> data URLs when the file is text.
  html = html.replace(/(src|href)\s*=\s*["']([^"']+)["']/gi, (whole, attr, ref) => {
    if (/^([a-z]+:|\/\/|#)/i.test(ref)) return whole;
    const p = normalizePath(ref, entry);
    if (!p || !map.has(p)) return whole;
    if (!TEXT_EXT.test(p)) return whole;
    return attr + '="' + dataUrl(p, map.get(p)) + '"';
  });

  // Inject the error bridge as the first thing in <head> so it catches errors from the first script.
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head([^>]*)>/i, (m, attrs) => '<head' + attrs + '>' + BRIDGE);
  else html = BRIDGE + html;

  return { ok: true, entry, html, files: map.size, warnings: [...new Set(warnings)].slice(0, 8) };
}

// A real starter project built from the plan, written by code (no model call, no cost). It gives the
// preview something real to render the moment a project is created.
export function scaffold(project = {}, plan = {}) {
  const name = String(project.name || plan.title || 'مشروعي').slice(0, 80);
  const idea = String(project.idea || plan.idea || '').slice(0, 400);
  const steps = Array.isArray(plan.steps) ? plan.steps.slice(0, 12) : [];
  const stepItems = steps.map((s) => '      <li><b>' + String(s.title || '').replace(/[<>&]/g, '') + '</b><span>' + String(s.doneWhen || '').replace(/[<>&]/g, '') + '</span></li>').join('\n');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${name}</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="hero">
    <h1>${name}</h1>
    <p>${idea}</p>
    <button id="cta" type="button">اضغط هنا</button>
    <p id="ctaOut" class="out" aria-live="polite"></p>
  </header>
  <main>
    <h2>خطة التنفيذ</h2>
    <ol class="steps">
${stepItems || '      <li><b>الخطوة الأولى</b><span>تبدأ من هنا</span></li>'}
    </ol>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;
  const css = `:root{--ink:#141322;--mute:#5b5870;--accent:#5b3df5;--bg:#f7f6fc;--card:#ffffff}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:var(--bg);color:var(--ink);line-height:1.7}
.hero{padding:32px 20px;background:var(--card);border-bottom:1px solid rgba(20,12,60,.08)}
.hero h1{margin:0 0 8px;font-size:26px}
.hero p{margin:0 0 16px;color:var(--mute)}
button{background:var(--accent);color:#fff;border:0;border-radius:12px;padding:12px 20px;font-size:16px;cursor:pointer}
.out{margin-top:12px;font-weight:600;min-height:24px}
main{padding:24px 20px}
h2{font-size:20px;margin:0 0 12px}
.steps{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.steps li{background:var(--card);border:1px solid rgba(20,12,60,.08);border-radius:12px;padding:12px 14px;display:grid;gap:2px}
.steps span{color:var(--mute);font-size:14px}
@media (min-width:720px){main,.hero{max-width:720px;margin:0 auto}}
`;
  const js = `// المشروع بيبدأ من هنا. عدّل الملف ده وشوف المعاينة بتتغير.
var n = 0;
var btn = document.getElementById('cta');
var out = document.getElementById('ctaOut');
btn.addEventListener('click', function () {
  n = n + 1;
  out.textContent = 'ضغطت ' + n + ' مرة';
});
`;
  const readme = '# ' + name + '\n\n' + (idea || '') + '\n\n## الملفات\n- index.html — الصفحة\n- styles.css — التنسيق\n- app.js — التفاعل\n\n## التشغيل\nافتح index.html في أي متصفح.\n';
  // إعداد البيئة: قالب فاضي بالمفاتيح المطلوبة بس — مفيش أي قيمة حقيقية جواه.
  const envExample = [
    '# إعدادات ' + name + ' — انسخ الملف ده لـ .env واملا القيم.',
    '# مفيش أي مفتاح حقيقي في الملف ده ولا في الكود. .env نفسه مش بيتصدّر ولا بيتحفظ في المشروع.',
    'APP_NAME=' + name,
    'API_BASE=',
    'NODE_ENV=development',
    '# DATABASE_URL=',
    '',
  ].join('\n');
  // القراءة من window.__ENV__ (أو ملف .env على السيرفر) — عشان مفيش قيمة مكتوبة في الكود.
  const config = [
    '// إعدادات المشروع. القيم بتيجي من window.__ENV__ أو من البيئة — متكتبش مفتاح هنا أبدًا.',
    'window.APP_CONFIG = (function (env) {',
    '  env = env || {};',
    '  return {',
    "    appName: env.APP_NAME || " + JSON.stringify(name) + ',',
    "    apiBase: env.API_BASE || '',",
    "    isProd: env.NODE_ENV === 'production',",
    '  };',
    '})(window.__ENV__);',
    '',
  ].join('\n');
  // ملف نشر جاهز: Vercel بيفهمه من غير أي إعداد يدوي.
  const slug = (String(name).toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '') || 'my-project').slice(0, 40);
  const vercelJson = JSON.stringify({
    version: 2,
    name: slug,
    cleanUrls: true,
    trailingSlash: false,
    headers: [{
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }],
  }, null, 2) + '\n';
  // توثيق بيتولّد من الملفات نفسها اللي اتكتبت فوق، مش كلام مكتوب بإيد.
  const docs = [
    '# توثيق ' + name,
    '',
    (idea || 'مشروع من منصتي الذكية') ,
    '',
    '## الملفات',
    '| الملف | وظيفته |',
    '| --- | --- |',
    '| index.html | صفحة المشروع الأساسية |',
    '| styles.css | تنسيق الصفحة (متجاوب من 720px) |',
    '| app.js | تفاعل الصفحة |',
    '| config.js | الإعدادات المقروءة من البيئة |',
    '| .env.example | أسماء متغيرات البيئة المطلوبة (من غير قيم) |',
    '| vercel.json | إعداد النشر |',
    '',
    '## خطوات التشغيل',
    '1. افتح index.html في المتصفح — كفاية كده للتجربة.',
    '2. عشان تنشر: ارفع فولدر المشروع على Vercel أو أي هوست ستاتيك، ملف vercel.json جاهز.',
    '3. أي إعداد خاص: انسخ .env.example لـ .env واملا القيم، ومتحطش أي مفتاح في الكود.',
    '',
    '## خطوات المشروع',
    ...(steps.length ? steps.map((s, i) => (i + 1) + '. **' + String(s.title || '') + '** — ' + String(s.doneWhen || '')) : ['1. لسه مفيش خطوات محفوظة.']),
    '',
  ].join('\n');
  return [
    { path: 'index.html', content: html },
    { path: 'styles.css', content: css },
    { path: 'app.js', content: js },
    { path: 'config.js', content: config },
    { path: '.env.example', content: envExample },
    { path: 'vercel.json', content: vercelJson },
    { path: 'README.md', content: readme },
    { path: 'docs/README.md', content: docs },
  ];
}
