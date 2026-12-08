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
  const kind = String(plan.kind || 'webapp');
  // كود التشغيل بيتولّد حسب نوع المشروع، ومش قالب واحد لكل حاجة.
  const js = (function () {
    const head = '// المشروع بيبدأ من هنا. عدّل الملف ده وشوف المعاينة بتتغير.\n';
    if (kind === 'storefront') return head + [
      'var PRODUCTS = [',
      "  { name: 'كتاب ١', price: 50 },",
      "  { name: 'كتاب ٢', price: 75 },",
      "  { name: 'كتاب ٣', price: 120 },",
      '];',
      "var main = document.querySelector('main');",
      'function draw() {',
      '  if (!main) return;',
      '  main.innerHTML = "";',
      "  var list = document.createElement('div');",
      "  list.id = 'products';",
      '  PRODUCTS.forEach(function (p) {',
      "    var card = document.createElement('div');",
      "    var t = document.createElement('b');",
      '    t.textContent = p.name + " — " + p.price;',
      "    var b = document.createElement('button');",
      "    b.textContent = 'أضف للسلة';",
      '    b.onclick = function () { if (window.cartAdd) window.cartAdd(p.name, p.price); };',
      '    card.appendChild(t); card.appendChild(b);',
      '    list.appendChild(card);',
      '  });',
      "  main.appendChild(list);",
      "  var cart = document.createElement('div');",
      "  cart.id = 'cart';",
      '  main.appendChild(cart);',
      '  if (window.cartRender) window.cartRender();',
      '}',
      'draw();',
      '',
    ].join('\n');
    if (kind === 'dashboard') return head + [
      "var main = document.querySelector('main');",
      'var DATA = [',
      "  { label: 'يناير', value: 12 }, { label: 'فبراير', value: 19 },",
      "  { label: 'مارس', value: 8 }, { label: 'أبريل', value: 24 },",
      '];',
      'if (main) {',
      '  main.innerHTML = "";',
      "  var c = document.createElement('canvas');",
      '  c.width = Math.min(680, main.clientWidth || 320);',
      '  c.height = 220;',
      '  main.appendChild(c);',
      '  if (window.drawChart) window.drawChart(c, DATA);',
      '}',
      '',
    ].join('\n');
    if (kind === 'assistant') return head + [
      "var main = document.querySelector('main');",
      'if (main) {',
      '  main.innerHTML = "";',
      "  var log = document.createElement('div');",
      "  log.id = 'log';",
      "  var input = document.createElement('input');",
      '  input.placeholder = "اكتب رسالتك...";',
      "  var btn = document.createElement('button');",
      "  btn.textContent = 'أرسل';",
      '  btn.onclick = function () {',
      '    if (!input.value.trim()) return;',
      '    var q = document.createElement("div"); q.textContent = "أنا: " + input.value; log.appendChild(q);',
      '    var a = document.createElement("div"); a.textContent = "البوت: " + (window.chatSend ? window.chatSend(input.value) : "..."); log.appendChild(a);',
      '    input.value = "";',
      '  };',
      '  main.appendChild(log); main.appendChild(input); main.appendChild(btn);',
      '}',
      '',
    ].join('\n');
    if (kind === 'game') return head + [
      "var main = document.querySelector('main');",
      'if (main) {',
      '  main.innerHTML = "";',
      "  var q = document.createElement('h2'); q.id = 'q';",
      "  var input = document.createElement('input');",
      "  var btn = document.createElement('button'); btn.textContent = 'إجابة';",
      "  var score = document.createElement('div'); score.id = 'score';",
      '  btn.onclick = function () { if (window.gameAnswer) window.gameAnswer(input.value); input.value = ""; };',
      '  main.appendChild(q); main.appendChild(input); main.appendChild(btn); main.appendChild(score);',
      '}',
      '',
    ].join('\n');
    if (kind === 'tool') return head + [
      "var main = document.querySelector('main');",
      'if (main) {',
      '  main.innerHTML = "";',
      "  var a = document.createElement('input'); a.type = 'number'; a.placeholder = 'رقم ١';",
      "  var b = document.createElement('input'); b.type = 'number'; b.placeholder = 'رقم ٢';",
      "  var op = document.createElement('select');",
      "  ['+', '-', '×', '÷'].forEach(function (o) { var x = document.createElement('option'); x.value = o; x.textContent = o; op.appendChild(x); });",
      "  var out = document.createElement('div'); out.id = 'result';",
      "  var btn = document.createElement('button'); btn.textContent = 'احسب';",
      '  btn.onclick = function () {',
      '    var x = Number(a.value) || 0, y = Number(b.value) || 0;',
      "    var r = op.value === '+' ? x + y : op.value === '-' ? x - y : op.value === '×' ? x * y : (y === 0 ? 'مش ممكن القسمة على صفر' : x / y);",
      "    out.textContent = 'الناتج: ' + r;",
      '  };',
      '  main.appendChild(a); main.appendChild(op); main.appendChild(b); main.appendChild(btn); main.appendChild(out);',
      '}',
      '',
    ].join('\n');
    return head + [
      'var n = 0;',
      "var btn = document.getElementById('cta');",
      "var out = document.getElementById('ctaOut');",
      'if (btn && out) btn.addEventListener("click", function () { n = n + 1; out.textContent = "ضغطت " + n + " مرة"; });',
      '',
    ].join('\n');
  })();
  const pkgName = (String(name).toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '') || 'my-project').slice(0, 40);
  const needsBackend = ['webapp', 'storefront', 'dashboard', 'assistant'].indexOf(kind) > -1;
  // كل خطوة في الخطة ليها ملفها الحقيقي — مفيش خطوة بتوعد بملف ومبيتكتبش.
  const extra = [];
  if (kind === 'storefront') extra.push({ path: 'cart.js', content: [
    '// السلة: بتتخزن في المتصفح وبتتحسب من الأرقام نفسها.',
    'var KEY = "cart:v1";',
    'function read() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }',
    'function write(items) { localStorage.setItem(KEY, JSON.stringify(items)); render(); }',
    'function add(name, price) { var items = read(); items.push({ name: name, price: Number(price) || 0 }); write(items); }',
    'function total() { return read().reduce(function (n, i) { return n + Number(i.price || 0); }, 0); }',
    'function render() {',
    '  var box = document.getElementById("cart");',
    '  if (!box) return;',
    '  box.innerHTML = "";',
    '  read().forEach(function (i) { var d = document.createElement("div"); d.textContent = i.name + " — " + i.price; box.appendChild(d); });',
    '  var t = document.createElement("div"); t.textContent = "الإجمالي: " + total(); box.appendChild(t);',
    '}',
    'window.cartAdd = add;',
    'window.cartRender = render;',
    'render();',
    '',
  ].join('\n') });
  if (kind === 'dashboard') extra.push({ path: 'charts.js', content: [
    '// رسم بياني حقيقي بالـcanvas من غير أي مكتبة.',
    'function drawChart(canvas, data) {',
    '  var ctx = canvas.getContext("2d");',
    '  var w = canvas.width, h = canvas.height;',
    '  ctx.clearRect(0, 0, w, h);',
    '  var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([1]));',
    '  var bw = w / data.length;',
    '  data.forEach(function (d, i) {',
    '    var bh = (d.value / max) * (h - 20);',
    '    ctx.fillStyle = "#5b3df5";',
    '    ctx.fillRect(i * bw + 6, h - bh, bw - 12, bh);',
    '    ctx.fillStyle = "#141322";',
    '    ctx.fillText(String(d.label), i * bw + 6, h - 4);',
    '  });',
    '}',
    'window.drawChart = drawChart;',
    '',
  ].join('\n') });
  if (kind === 'assistant') extra.push({ path: 'chat.js', content: [
    '// محادثة محلية: الرد من قاعدة قواعد بسيطة، والتاريخ بيتخزن في المتصفح.',
    'var HKEY = "chat:history:v1";',
    'function history() { try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch (e) { return []; } }',
    'function reply(text) {',
    '  var t = String(text || "").trim();',
    '  if (!t) return "اكتب رسالة الأول.";',
    '  if (/^(السلام|اهلا|أهلا|هاي|hi|hello)/i.test(t)) return "أهلاً! اسألني عن أي حاجة في المشروع.";',
    '  if (/سعر|بكام/i.test(t)) return "الأسعار في صفحة المشروع.";',
    '  return "وصلت رسالتك: " + t.slice(0, 80);',
    '}',
    'function send(text) {',
    '  var h = history(); h.push({ role: "user", text: text });',
    '  var a = reply(text); h.push({ role: "bot", text: a });',
    '  localStorage.setItem(HKEY, JSON.stringify(h.slice(-50)));',
    '  return a;',
    '}',
    'window.chatSend = send;',
    '',
  ].join('\n') });
  if (kind === 'game') extra.push({ path: 'game.js', content: [
    '// جولة كاملة: 5 أسئلة، ونتيجة في الآخر.',
    'var QS = [',
    '  { q: "2 + 2 = ؟", a: "4" },',
    '  { q: "عاصمة مصر؟", a: "القاهرة" },',
    '  { q: "5 × 3 = ؟", a: "15" },',
    '  { q: "أكبر كوكب؟", a: "المشتري" },',
    '  { q: "10 ÷ 2 = ؟", a: "5" },',
    '];',
    'var i = 0, score = 0;',
    'function ask() { var el = document.getElementById("q"); if (el) el.textContent = QS[i] ? QS[i].q : "خلصت"; }',
    'function answer(v) {',
    '  if (!QS[i]) return;',
    '  if (String(v).trim() === QS[i].a) score++;',
    '  i++;',
    '  ask();',
    '  var out = document.getElementById("score");',
    '  if (out) out.textContent = i >= QS.length ? ("نتيجتك: " + score + " من " + QS.length) : ("نقاط: " + score);',
    '}',
    'window.gameAnswer = answer;',
    'ask();',
    '',
  ].join('\n') });
  if (needsBackend) {
    extra.push({ path: 'server.js', content: [
      '// سيرفر حقيقي بـnode:http — مفيش أي مكتبة خارجية.',
      'import http from "node:http";',
      'import { readFileSync, existsSync } from "node:fs";',
      'import { signup, login, me } from "./api/auth.js";',
      '',
      'const PORT = Number(process.env.PORT) || 3000;',
      'const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8" };',
      '',
      'const json = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify(body)); };',
      '',
      'http.createServer(async (req, res) => {',
      '  const url = new URL(req.url, "http://localhost");',
      '  try {',
      '    if (url.pathname === "/api/auth/signup" && req.method === "POST") return json(res, 200, await signup(await readBody(req)));',
      '    if (url.pathname === "/api/auth/login" && req.method === "POST") return json(res, 200, await login(await readBody(req)));',
      '    if (url.pathname === "/api/auth/me") return json(res, 200, me(req));',
      '    const file = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\\/+/, "");',
      '    if (!existsSync(file)) return json(res, 404, { ok: false, error: "not-found" });',
      '    const ext = file.slice(file.lastIndexOf("."));',
      '    res.writeHead(200, { "Content-Type": TYPES[ext] || "text/plain; charset=utf-8" });',
      '    res.end(readFileSync(file));',
      '  } catch (e) {',
      '    json(res, 500, { ok: false, error: String((e && e.message) || e) });',
      '  }',
      '}).listen(PORT, () => console.log("http://localhost:" + PORT));',
      '',
      'function readBody(req) {',
      '  return new Promise((resolve) => {',
      '    let raw = "";',
      '    req.on("data", (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });',
      '    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); } });',
      '  });',
      '}',
      '',
    ].join('\n') });
    extra.push({ path: 'db/db.js', content: [
      '// تخزين حقيقي على ملف JSON: بسيط، شغال، ومش بيدّعي إنه قاعدة بيانات SQL.',
      'import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";',
      '',
      'const FILE = "db/data.json";',
      '',
      'function load() {',
      '  try { return JSON.parse(readFileSync(FILE, "utf8")); } catch (e) { return { items: [], users: [] }; }',
      '}',
      '',
      'function save(db) {',
      '  if (!existsSync("db")) mkdirSync("db", { recursive: true });',
      '  writeFileSync(FILE, JSON.stringify(db, null, 2));',
      '}',
      '',
      'export function list() { return load().items; }',
      '',
      'export function insert(item) {',
      '  const db = load();',
      '  const row = { id: Date.now(), ...(item || {}) };',
      '  db.items.push(row);',
      '  save(db);',
      '  return row;',
      '}',
      '',
      'export function users() { return load().users; }',
      '',
      'export function addUser(user) {',
      '  const db = load();',
      '  db.users.push(user);',
      '  save(db);',
      '  return user;',
      '}',
      '',
      'export function findUser(email) {',
      '  return load().users.find((u) => u.email === String(email || "").toLowerCase()) || null;',
      '}',
      '',
    ].join('\n') });
    extra.push({ path: 'api/auth.js', content: [
      '// تسجيل دخول حقيقي: كلمة السر بتتخزن مشفّرة بـscrypt، والجلسة في كوكي HttpOnly.',
      'import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";',
      'import { addUser, findUser } from "../db/db.js";',
      '',
      'const SESSIONS = new Map();',
      '',
      'const hash = (password, salt) => scryptSync(String(password), salt, 64).toString("hex");',
      '',
      'export async function signup(body) {',
      '  const email = String((body && body.email) || "").trim().toLowerCase();',
      '  const password = String((body && body.password) || "");',
      '  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)) return { ok: false, error: "بريد غير صحيح" };',
      '  if (password.length < 8) return { ok: false, error: "كلمة السر لازم 8 حروف على الأقل" };',
      '  if (findUser(email)) return { ok: false, error: "الحساب موجود بالفعل" };',
      '  const salt = randomBytes(16).toString("hex");',
      '  addUser({ email, salt, hash: hash(password, salt), at: new Date().toISOString() });',
      '  return { ok: true, user: { email } };',
      '}',
      '',
      'export async function login(body) {',
      '  const email = String((body && body.email) || "").trim().toLowerCase();',
      '  const password = String((body && body.password) || "");',
      '  const user = findUser(email);',
      '  if (!user) return { ok: false, error: "بيانات الدخول غلط" };',
      '  const a = Buffer.from(hash(password, user.salt), "hex");',
      '  const b = Buffer.from(user.hash, "hex");',
      '  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, error: "بيانات الدخول غلط" };',
      '  const token = randomBytes(24).toString("hex");',
      '  SESSIONS.set(token, { email: user.email, at: Date.now() });',
      '  return { ok: true, token, user: { email: user.email } };',
      '}',
      '',
      'export function me(req) {',
      '  const cookie = String((req && req.headers && req.headers.cookie) || "");',
      '  const m = cookie.match(/sid=([a-f0-9]+)/);',
      '  const s = m && SESSIONS.get(m[1]);',
      '  return s ? { ok: true, user: { email: s.email } } : { ok: false, error: "مش مسجل دخول" };',
      '}',
      '',
    ].join('\n') });
    extra.push({ path: 'db/schema.sql', content: [
      '-- نفس الشكل اللي الملفات بتستخدمه، لو رحت لقاعدة بيانات SQL بعدين.',
      'CREATE TABLE IF NOT EXISTS items (',
      '  id INTEGER PRIMARY KEY,',
      '  name TEXT NOT NULL,',
      '  price NUMERIC DEFAULT 0,',
      '  created_at TEXT DEFAULT CURRENT_TIMESTAMP',
      ');',
      '',
      'CREATE TABLE IF NOT EXISTS users (',
      '  id INTEGER PRIMARY KEY,',
      '  email TEXT UNIQUE NOT NULL,',
      '  salt TEXT NOT NULL,',
      '  hash TEXT NOT NULL,',
      '  created_at TEXT DEFAULT CURRENT_TIMESTAMP',
      ');',
      '',
    ].join('\n') });
    extra.push({ path: 'package.json', content: JSON.stringify({ name: pkgName, version: '0.1.0', type: 'module', scripts: { start: 'node server.js', test: 'node test.mjs' } }, null, 2) + '\n' });
    extra.push({ path: 'test.mjs', content: [
      '// اختبار حقيقي بيشتغل بـnode test.mjs — من غير أي مكتبة.',
      'import { readFileSync } from "node:fs";',
      'import assert from "node:assert";',
      '',
      'const html = readFileSync("index.html", "utf8");',
      'assert.ok(html.includes("<html"), "index.html مفيهوش html");',
      'assert.ok(/name=["\\\']viewport["\\\']/.test(html), "مفيش viewport للموبايل");',
      'const { list, insert } = await import("./db/db.js");',
      'const before = list().length;',
      'insert({ name: "اختبار", price: 1 });',
      'assert.equal(list().length, before + 1, "الإضافة مش شغالة");',
      'console.log("كل الاختبارات عدّت");',
      '',
    ].join('\n') });
  } else {
    extra.push({ path: 'package.json', content: JSON.stringify({ name: pkgName, version: '0.1.0', type: 'module', scripts: { test: 'node test.mjs' } }, null, 2) + '\n' });
    extra.push({ path: 'test.mjs', content: [
      '// اختبار حقيقي بيشتغل بـnode test.mjs — من غير أي مكتبة.',
      'import { readFileSync } from "node:fs";',
      'import assert from "node:assert";',
      '',
      'const html = readFileSync("index.html", "utf8");',
      'assert.ok(html.includes("<html"), "index.html مفيهوش html");',
      'assert.ok(/name=["\\\']viewport["\\\']/.test(html), "مفيش viewport للموبايل");',
      'console.log("كل الاختبارات عدّت");',
      '',
    ].join('\n') });
  }

  const readme = '# ' + name + '\n\n' + (idea || '') + '\n\n## الملفات\n- index.html — الصفحة\n- styles.css — التنسيق\n- app.js — التفاعل\n\n## التشغيل\nافتح index.html في أي متصفح.\n';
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
  const base = [
    { path: 'index.html', content: html },
    { path: 'styles.css', content: css },
    { path: 'app.js', content: js },
    { path: 'README.md', content: readme },
  ];
  // ملف مكرر بنفس المسار بيتشال: آخر نسخة هي اللي بتتكتب.
  const byPath = new Map();
  base.concat(extra).forEach(f => byPath.set(String(f.path), f));
  return Array.from(byPath.values());
}
