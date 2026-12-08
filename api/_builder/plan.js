// Project Builder — the planner. Pure logic, no I/O, no network: give it an idea and it returns a
// plan object. Keeping it pure means it can be tested and trusted on its own, and a model outage
// cannot leave a half-written project behind.
//
// What a plan is:
//   {
//     title, kind, stack: {frontend, backend, data, runtime}, steps: [{id, title, files, doneWhen}],
//     risks: [..], openQuestions: [..], estimate: {files, minutes}
//   }
// The planner never claims a step is done. Execution marks steps done, one at a time, with a real
// result behind it.

const has = (t, words) => words.some(w => t.includes(w));

// Which shape of project the idea is. This decides the stack, and the stack is deliberately small:
// every extra piece is something that can break on a free runtime.
export function classify(idea) {
  const t = String(idea || '').toLowerCase();
  if (has(t, ['متجر', 'shop', 'store', 'ecommerce', 'cart', 'سلة'])) return 'storefront';
  if (has(t, ['لوحة تحكم', 'dashboard', 'admin', 'تقارير', 'report', 'charts'])) return 'dashboard';
  if (has(t, ['بوت', 'bot', 'chatbot', 'شات', 'مساعد'])) return 'assistant';
  if (has(t, ['لعبة', 'game', 'quiz', 'اختبار'])) return 'game';
  if (has(t, ['مدونة', 'blog', 'مقالات', 'موقع تعريفي', 'landing', 'صفحة هبوط'])) return 'content';
  if (has(t, ['أداة', 'tool', 'حاسبة', 'calculator', 'converter', 'مولد'])) return 'tool';
  return 'webapp';
}

const STACKS = {
  webapp:     { frontend: 'html+css+js', backend: 'node-http', data: 'sqlite-wasm', runtime: 'node22' },
  storefront: { frontend: 'html+css+js', backend: 'node-http', data: 'sqlite-wasm', runtime: 'node22' },
  dashboard:  { frontend: 'html+css+js', backend: 'node-http', data: 'sqlite-wasm', runtime: 'node22' },
  assistant:  { frontend: 'html+css+js', backend: 'node-http', data: 'json-file',   runtime: 'node22' },
  game:       { frontend: 'html+css+js', backend: 'none',      data: 'none',        runtime: 'node22' },
  content:    { frontend: 'html+css+js', backend: 'none',      data: 'none',        runtime: 'node22' },
  tool:       { frontend: 'html+css+js', backend: 'none',      data: 'none',        runtime: 'node22' },
};

// The steps are the same shape for every kind on purpose: the executor only knows how to do these,
// so a plan can never ask for a step the engine cannot actually carry out.
function baseSteps(kind) {
  const s = [
    { id: 'scaffold', title: 'هيكل المشروع وملف التشغيل', files: ['package.json', 'index.html'], days: 1, doneWhen: 'npm start يفتح صفحة' },
    { id: 'ui', title: 'الواجهة الأساسية', files: ['index.html', 'style.css', 'app.js'], days: 1, doneWhen: 'الصفحة بتعرض المحتوى على الموبايل' },
    { id: 'logic', title: 'منطق الاستخدام الأساسي', files: ['app.js'], days: 2, doneWhen: 'الوظيفة الأساسية بتشتغل من غير أخطاء في الكونسول' },
  ];
  if (kind === 'storefront') s.push({ id: 'cart', title: 'السلة وإتمام الطلب', files: ['cart.js'], days: 2, doneWhen: 'إضافة منتج للسلة وحساب الإجمالي' });
  if (kind === 'dashboard') s.push({ id: 'charts', title: 'الرسوم والتقارير', files: ['charts.js'], days: 2, doneWhen: 'رسم بياني حقيقي من البيانات' });
  if (kind === 'assistant') s.push({ id: 'chat', title: 'المحادثة والذاكرة', files: ['chat.js'], days: 2, doneWhen: 'رسالة بترجع رد ويتخزن في التاريخ' });
  if (kind === 'game') s.push({ id: 'play', title: 'اللعب والنقاط', files: ['game.js'], days: 2, doneWhen: 'جولة كاملة بتخلص بنتيجة' });
  s.push({ id: 'test', title: 'اختبار تلقائي', files: ['test.mjs'], days: 1, doneWhen: 'npm test بيعدي' });
  s.push({ id: 'readme', title: 'شرح التشغيل', files: ['README.md'], days: 1, doneWhen: 'خطوات التشغيل مكتوبة وبتشتغل زي ما هي مكتوبة' });
  return s;
}

export function plan(idea, opts = {}) {
  const text = String(idea || '').trim();
  if (!text) return { ok: false, error: 'اكتب فكرة المشروع الأول' };
  const kind = classify(text);
  const steps = baseSteps(kind);
  const firstLine = (opts.name || text).split(/[\n.!؟]/)[0].trim();
  // Cutting at exactly 60 characters split words in half in the project list. Cut on a space and
  // mark the cut with an ellipsis so a shortened name still reads as a name.
  const title = (firstLine.length > 80 ? firstLine.slice(0, 80).replace(/\s+\S*$/, '') + '…' : firstLine) || 'مشروع جديد';
  return {
    ok: true,
    title,
    kind,
    idea: text.slice(0, 2000),
    stack: STACKS[kind],
    steps: steps.map((s, i) => ({ ...s, order: i + 1 })),
    risks: kind === 'storefront' ? ['الدفع الحقيقي محتاج مزود مدفوع، فهيتعمل كتجربة بدون دفع'] : [],
    openQuestions: text.length < 25 ? ['إيه أهم حاجة في المشروع من وجهة نظرك؟'] : [],
    estimate: { files: steps.reduce((n, s) => n + s.files.length, 0), minutes: 3 + steps.length },
    // الجدول الزمني: أيام لكل خطوة + الإجمالي. تقدير من حجم الخطوة، مش وعد بموعد.
    timeline: {
      totalDays: steps.reduce((n, s) => n + (Number(s.days) || 1), 0),
      steps: steps.map((s, i) => ({ order: i + 1, title: s.title, days: Number(s.days) || 1 })),
      note: 'ده تقدير بالأيام لخطوات الخطة نفسها، مش موعد تسليم.',
    },
    // What this plan deliberately does NOT promise: it is a plan, not a build.
    honest: 'الخطة دي مقترح تنفيذ، مش دليل إن حاجة اشتغلت. كل خطوة بتتحسب منفذة لما يبقى ليها نتيجة فعلية.',
  };
}

// Per-user daily ceiling on real builds. One person must not burn the shared monthly allowance.
export function canBuildToday(usedToday, limit = 40) {
  const n = Number(usedToday) || 0;
  const cap = Number(limit) || 40;
  return { allowed: n < cap, used: n, left: Math.max(0, cap - n), cap };
}

// أسئلة توضيح قبل البناء: سؤالين أو تلاتة قصيرة على قد الفكرة، وإجاباتها بتتضاف للفكرة قبل
// ما الخطة تتولد. قواعد ثابتة مش موديل: أسرع، ومش بتفشل، وبتدّي نفس النتيجة كل مرة.
export function clarify(idea) {
  const text = String(idea || '').trim();
  if (!text) return { ok: false, error: 'اكتب فكرة المشروع الأول' };
  const kind = classify(text);
  const t = text.toLowerCase();
  const FOCUS = {
    storefront: ['عرض المنتجات', 'السلة وإتمام الطلب', 'إدارة الطلبات'],
    dashboard: ['الأرقام والتقارير', 'الرسوم البيانية', 'التصدير'],
    assistant: ['الرد على الأسئلة', 'حفظ المحادثات', 'الإجابة من ملفات'],
    game: ['اللعب والنقاط', 'المستويات', 'لوحة النتائج'],
    content: ['عرض المحتوى', 'البحث في المقالات', 'التواصل'],
    tool: ['الحساب نفسه', 'حفظ النتائج', 'التصدير'],
    webapp: ['الوظيفة الأساسية', 'الحساب والدخول', 'لوحة الإدارة'],
  };
  const questions = [
    { id: 'who', q: 'مين اللي هيستخدم المشروع؟', options: ['أنا لوحدي', 'فريق صغير', 'زوار عاديين'] },
    { id: 'focus', q: 'إيه أهم حاجة فيه؟', options: (FOCUS[kind] || FOCUS.webapp).slice() },
  ];
  const needsAuth = has(t, ['مستخدم', 'مستخدمين', 'زوار', 'فريق', 'حساب', 'login', 'تسجيل', 'admin', 'إدارة']);
  if (needsAuth) questions.push({ id: 'auth', q: 'محتاج تسجيل دخول؟', options: ['أيوه', 'لأ', 'مش متأكد'] });
  else questions.push({ id: 'lang', q: 'الواجهة بأي لغة؟', options: ['عربي', 'إنجليزي', 'الاتنين'] });
  return {
    ok: true,
    kind,
    questions,
    note: 'الإجابات بتتضاف لفكرة المشروع قبل ما الخطة تتولد، عشان الخطوات تطلع على مقاس استخدامك.',
  };
}

// معمارية المشروع: وصف حقيقي للي موجود في المشروع دلوقتي — الطبقات بملفاتها، والقرارات وأسبابها.
// مش وعد بمعمارية مثالية، ومش بيقول إن حاجة اشتغلت.
export function architecture(idea, files) {
  const kind = classify(idea);
  const stack = STACKS[kind];
  // ملفات .builder/ دفتر حسابات النظام، مش جزء من معمارية المشروع اللي بيشوفها المستخدم.
  const paths = (files || []).map(f => String((f && f.path) || f)).filter(p => p && !p.startsWith('.builder/'));
  const layers = [
    { name: 'الواجهة', files: paths.filter(p => /\.(html|css)$/.test(p)), why: 'الصفحة والستايل: اللي المستخدم بيشوفه' },
    { name: 'المنطق', files: paths.filter(p => /\.js$/.test(p)), why: 'كود التشغيل' },
    { name: 'البيانات', files: paths.filter(p => /\.(json|db|sqlite|csv)$/.test(p)), why: 'اللي بيتخزن بين الجلسات' },
    { name: 'التشغيل والتوثيق', files: paths.filter(p => /^(package\.json|README\.md)$/.test(p) || /^test\./.test(p)), why: 'أوامر التشغيل والاختبار' },
  ].filter(l => l.files.length);
  const decisions = [
    { topic: 'الواجهة', choice: stack.frontend, why: 'ملفات ثابتة بتشتغل على أي استضافة مجانية' },
    { topic: 'الخلفية', choice: stack.backend, why: stack.backend === 'none' ? 'المشروع مش محتاج سيرفر' : 'سيرفر صغير من غير قاعدة بيانات خارجية' },
    { topic: 'البيانات', choice: stack.data, why: 'تخزين محلي بسيط بدل خدمة مدفوعة' },
  ];
  const missing = ['الواجهة', 'المنطق'].filter(function (name) {
    const l = layers.find(x => x.name === name);
    return !l || !l.files.length;
  });
  return {
    ok: true,
    kind,
    stack,
    layers,
    decisions,
    gaps: paths.length ? missing.map(n => 'مفيش ملفات لطبقة «' + n + '» بعد') : ['المشروع لسه من غير ملفات: المعمارية دي مقترح لحد ما الملفات تتولد'],
    honest: 'المعمارية دي وصف للي موجود فعلاً في المشروع، مش خطة للي ناقص ومش دليل إن حاجة اشتغلت.',
  };
}

// مصمم الواجهات: بيحوّل اختيار ستايل + لون أساسي لملفات تصميم حقيقية في المشروع
// (design/tokens.json و design/ui.css و design/ui.html). مفيش صور ولا مزود خارجي، ومفيش أي دفع.
export function designKit(style, accent) {
  const STYLES = {
    modern:  { name: 'حديث',    bg: '#0f1117', panel: '#171a23', text: '#eef1f7', muted: '#9aa3b2', radius: 16, font: 'system-ui, "Segoe UI", Tahoma, sans-serif', space: 4 },
    minimal: { name: 'بسيط',    bg: '#ffffff', panel: '#f6f7f9', text: '#111318', muted: '#5c6470', radius: 10, font: 'system-ui, sans-serif', space: 4 },
    classic: { name: 'كلاسيكي', bg: '#fbf8f2', panel: '#f1ece1', text: '#221f1a', muted: '#6b6459', radius: 6,  font: 'Georgia, "Times New Roman", serif', space: 4 },
    bold:    { name: 'جرافيك',  bg: '#12100f', panel: '#1e1a18', text: '#fff8f2', muted: '#b6a99f', radius: 22, font: '"Segoe UI", system-ui, sans-serif', space: 6 },
  };
  const key = String(style || 'modern');
  const st = STYLES[key] || STYLES.modern;
  const ac = /^#[0-9a-f]{6}$/i.test(String(accent || '')) ? String(accent) : '#7c5cff';
  const tokens = {
    style: STYLES[key] ? key : 'modern',
    name: st.name,
    color: { bg: st.bg, panel: st.panel, text: st.text, muted: st.muted, accent: ac },
    radius: st.radius,
    space: st.space,
    font: st.font,
  };
  const css = [
    ':root{',
    '  --bg:' + st.bg + ';--panel:' + st.panel + ';--text:' + st.text + ';--muted:' + st.muted + ';',
    '  --accent:' + ac + ';--radius:' + st.radius + 'px;--space:' + st.space + 'px;',
    '}',
    '*{box-sizing:border-box}',
    'body{margin:0;background:var(--bg);color:var(--text);font-family:' + st.font + ';line-height:1.6}',
    '.btn{background:var(--accent);color:#fff;border:0;border-radius:var(--radius);padding:calc(var(--space)*3) calc(var(--space)*5);font:inherit;cursor:pointer}',
    '.card{background:var(--panel);border-radius:var(--radius);padding:calc(var(--space)*5)}',
    '.input{width:100%;background:var(--panel);color:var(--text);border:1px solid var(--muted);border-radius:var(--radius);padding:calc(var(--space)*3);font:inherit}',
    '.badge{display:inline-block;background:var(--accent);color:#fff;border-radius:999px;padding:2px 10px;font-size:12px}',
    '.muted{color:var(--muted)}',
    '',
  ].join('\n');
  const html = [
    '<!doctype html>',
    '<html lang="ar" dir="rtl">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>تصميم الواجهة</title><link rel="stylesheet" href="ui.css"></head>',
    '<body style="padding:24px">',
    '<h1>تصميم ' + st.name + '</h1>',
    '<p class="muted">الصفحة دي بتعرض مكوّنات التصميم اللي اتولدت لمشروعك.</p>',
    '<div class="card"><span class="badge">شارة</span><h2>كارت</h2><p class="muted">نص توضيحي جوه الكارت.</p>',
    '<p><input class="input" placeholder="حقل إدخال"></p>',
    '<button class="btn">زر أساسي</button></div>',
    '</body></html>',
    '',
  ].join('\n');
  return {
    ok: true,
    tokens,
    components: ['زر', 'كارت', 'حقل إدخال', 'شارة'],
    files: [
      { path: 'design/tokens.json', content: JSON.stringify(tokens, null, 2) },
      { path: 'design/ui.css', content: css },
      { path: 'design/ui.html', content: html },
    ],
    honest: 'الملفات دي بتتكتب جوه المشروع زي أي ملف تاني، وتقدر تفتحها وتعدّلها من المحرر.',
  };
}

// مكوّنات تفاعلية: بيكتب ملفات حقيقية في المشروع — مودال، تبويبات، أكورديون، ورسالة قصيرة —
// بكود JavaScript عادي من غير أي مكتبة، وصفحة تجربة تشوفها بعينك.
export function componentsKit() {
  const js = [
    '// مكوّنات تفاعلية بسيطة: مفيش مكتبات، كلها DOM عادي.',
    'export function modal(opts) {',
    '  const o = opts || {};',
    '  const wrap = document.createElement("div");',
    '  wrap.className = "ic-modal";',
    '  wrap.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:50";',
    '  wrap.innerHTML = \'<div class="card" style="max-width:420px;width:100%"><h3></h3><p class="muted"></p>\' +',
    '    \'<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-x>تم</button></div></div>\';',
    '  wrap.querySelector("h3").textContent = o.title || "تنبيه";',
    '  wrap.querySelector("p").textContent = o.text || "";',
    '  const close = () => wrap.remove();',
    '  wrap.querySelector("[data-x]").onclick = close;',
    '  wrap.onclick = (e) => { if (e.target === wrap) close(); };',
    '  document.body.appendChild(wrap);',
    '  return { close };',
    '}',
    '',
    'export function tabs(root) {',
    '  const btns = [...root.querySelectorAll("[data-tab]")];',
    '  const panes = [...root.querySelectorAll("[data-pane]")];',
    '  const show = (id) => {',
    '    btns.forEach(b => b.classList.toggle("on", b.dataset.tab === id));',
    '    panes.forEach(p => { p.hidden = p.dataset.pane !== id; });',
    '  };',
    '  btns.forEach(b => { b.onclick = () => show(b.dataset.tab); });',
    '  if (btns[0]) show(btns[0].dataset.tab);',
    '}',
    '',
    'export function accordion(root) {',
    '  [...root.querySelectorAll("[data-acc]")].forEach(h => {',
    '    h.onclick = () => { const b = h.nextElementSibling; if (b) b.hidden = !b.hidden; };',
    '  });',
    '}',
    '',
    'export function toast(text, ms) {',
    '  const t = document.createElement("div");',
    '  t.className = "badge";',
    '  t.style.cssText = "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:60";',
    '  t.textContent = text || "تم";',
    '  document.body.appendChild(t);',
    '  setTimeout(() => t.remove(), ms || 2000);',
    '}',
    '',
  ].join('\n');
  const html = [
    '<!doctype html>',
    '<html lang="ar" dir="rtl">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>مكوّنات تفاعلية</title>',
    '<link rel="stylesheet" href="../design/ui.css">',
    '<style>.on{outline:2px solid var(--accent)}[data-acc]{cursor:pointer;font-weight:600;margin-top:8px}</style>',
    '</head>',
    '<body style="padding:24px">',
    '<h1>مكوّنات تفاعلية</h1>',
    '<div class="card" id="tabs">',
    '  <div style="display:flex;gap:8px"><button class="btn" data-tab="a">تبويب أول</button><button class="btn" data-tab="b">تبويب تاني</button></div>',
    '  <div data-pane="a"><p>محتوى التبويب الأول.</p></div>',
    '  <div data-pane="b" hidden><p>محتوى التبويب التاني.</p></div>',
    '</div>',
    '<div class="card" id="acc">',
    '  <div data-acc>سؤال أول</div><div hidden><p class="muted">الإجابة الأولى.</p></div>',
    '  <div data-acc>سؤال تاني</div><div hidden><p class="muted">الإجابة التانية.</p></div>',
    '</div>',
    '<p><button class="btn" id="m">افتح مودال</button> <button class="btn" id="t">رسالة قصيرة</button></p>',
    '<script type="module">',
    '  import { modal, tabs, accordion, toast } from "./ui.js";',
    '  tabs(document.getElementById("tabs"));',
    '  accordion(document.getElementById("acc"));',
    '  document.getElementById("m").onclick = () => modal({ title: "مودال", text: "ده مودال حقيقي من المكوّنات." });',
    '  document.getElementById("t").onclick = () => toast("اتعملت العملية");',
    '</script>',
    '</body></html>',
    '',
  ].join('\n');
  return {
    ok: true,
    components: ['مودال', 'تبويبات', 'أكورديون', 'رسالة قصيرة'],
    files: [
      { path: 'components/ui.js', content: js },
      { path: 'components/demo.html', content: html },
    ],
    honest: 'الكود ده ملفات حقيقية في مشروعك: افتح components/demo.html أو ui.js من المحرر وعدّله زي ما تحب.',
  };
}

// مراجعة التصميم: بتحسب تباين الألوان الحقيقي (WCAG) وتقول إيه اللي مش مقروء، وبتصلّح اللون
// الأساسي لما يبقى مش مقروء مع الأبيض. الحساب مش رأي: نفس الأرقام اللي أي فاحص تباين بيطلعها.
const lum = (hex) => {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const v = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const contrast = (a, b) => {
  const la = lum(a), lb = lum(b);
  if (la === null || lb === null) return null;
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};
const darken = (hex, step) => {
  const h = String(hex).replace('#', '');
  const parts = [0, 2, 4].map(i => Math.max(0, Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - step))));
  return '#' + parts.map(v => v.toString(16).padStart(2, '0')).join('');
};
export function designReview(tokens) {
  const c = (tokens && tokens.color) || {};
  if (!c.bg || !c.text) return { ok: false, error: 'مفيش تصميم في المشروع لسه: اضغط «ولّد التصميم» الأول' };
  const checks = [
    { name: 'النص على الخلفية', ratio: contrast(c.text, c.bg), min: 4.5 },
    { name: 'النص الخافت على الخلفية', ratio: contrast(c.muted, c.bg), min: 3 },
    { name: 'الأبيض على اللون الأساسي', ratio: contrast('#ffffff', c.accent), min: 4.5 },
  ];
  const issues = checks.filter(k => k.ratio !== null && k.ratio < k.min)
    .map(k => k.name + ': التباين ' + k.ratio + ' والمطلوب ' + k.min + ':1');
  let accent = c.accent;
  let changed = false;
  if (checks[2].ratio !== null && checks[2].ratio < 4.5) {
    for (let i = 1; i <= 95; i++) {
      const trial = darken(c.accent, i / 100);
      const r = contrast('#ffffff', trial);
      if (r !== null && r >= 4.5) { accent = trial; changed = true; break; }
    }
  }
  return {
    ok: true,
    checks,
    issues,
    fixed: changed ? { style: (tokens && tokens.style) || 'modern', accent, from: c.accent, ratioAfter: contrast('#ffffff', accent) } : null,
    honest: 'التباين محسوب بالأرقام على ألوان التصميم المحفوظة في المشروع، مش تقدير.',
  };
}

// إصلاح الأخطاء تلقائيًا: بس الحاجات اللي ليها إصلاح واحد صحيح ومفيش فيها تخمين —
// viewport ناقص، dir/lang ناقص، وملف مربوط في HTML ومش موجود. أي حاجة تانية بتتساب وتتقال.
export function autofix(files) {
  const list = (files || []).map(f => ({ path: String(f.path || ''), content: String(f.content || '') }));
  const paths = new Set(list.map(f => f.path));
  const applied = [];
  const skipped = [];
  const add = [];
  const dirOf = (p) => (p.indexOf('/') > -1 ? p.slice(0, p.lastIndexOf('/') + 1) : '');
  // مسار مربوط في الصفحة بيتحسب من مكان الصفحة، و'..' بتتحل قبل ما نقرر إن الملف ناقص.
  const normPath = (p) => {
    const out = [];
    String(p).split('/').forEach(function (seg) {
      if (!seg || seg === '.') return;
      if (seg === '..') { out.pop(); return; }
      out.push(seg);
    });
    return out.join('/');
  };
  list.forEach(function (f) {
    if (!/\.html$/i.test(f.path)) return;
    let c = f.content;
    let changed = false;
    const head = c.indexOf('<head');
    if (head > -1 && c.indexOf('name="viewport"') < 0) {
      const close = c.indexOf('>', head);
      if (close > -1) {
        c = c.slice(0, close + 1) + '\n  <meta name="viewport" content="width=device-width, initial-scale=1">' + c.slice(close + 1);
        applied.push({ file: f.path, fix: 'اتضاف meta viewport' });
        changed = true;
      }
    }
    const htmlTag = c.match(/<html([^>]*)>/i);
    if (htmlTag && !/dir=/i.test(htmlTag[1])) {
      const attrs = htmlTag[1].trim();
      const langOk = /lang=/i.test(attrs);
      const next = '<html ' + attrs + (langOk ? '' : ' lang="ar"') + ' dir="rtl">';
      c = c.replace(htmlTag[0], next);
      applied.push({ file: f.path, fix: 'اتضاف dir="rtl"' + (langOk ? '' : ' و lang="ar"') });
      changed = true;
    }
    // ملفات مربوطة في الصفحة ومش موجودة في المشروع
    const links = [];
    const reLink = /<link[^>]+href="([^"]+\.css)"/gi;
    const reScript = /<script[^>]+src="([^"]+\.js)"/gi;
    let m;
    while ((m = reLink.exec(c)) !== null) links.push(m[1]);
    while ((m = reScript.exec(c)) !== null) links.push(m[1]);
    links.forEach(function (href) {
      if (/^(https?:)?\/\//.test(href) || href.startsWith('data:')) return;
      const target = normPath(href.startsWith('/') ? href.slice(1) : dirOf(f.path) + href);
      if (!target || target.startsWith('.builder/') || paths.has(target)) return;
      const isCss = /\.css$/i.test(target);
      add.push({
        path: target,
        content: isCss ? '/* ' + target + ': ملف فاضي اتعمل تلقائيًا لأن الصفحة بتستدعيه. */\n' : '// ' + target + ': ملف فاضي اتعمل تلقائيًا لأن الصفحة بتستدعيه.\n',
      });
      paths.add(target);
      applied.push({ file: target, fix: 'اتعمل ملف ناقص كانت الصفحة بتستدعيه' });
    });
    if (changed) f.content = c;
  });
  const changedFiles = list.filter(function (f) {
    const before = (files || []).find(x => String(x.path) === f.path);
    return before && String(before.content || '') !== f.content;
  });
  return {
    ok: true,
    applied,
    skipped,
    files: changedFiles.concat(add),
    honest: applied.length ? 'دي إصلاحات ليها حل واحد صحيح. أي خطأ تاني محتاج قرار منك، فمش بيتلمس.' : 'مفيش حاجة من اللي ليه إصلاح تلقائي في المشروع ده.',
  };
}

// اختبار الأداء: قياسات حقيقية على ملفات المشروع — الحجم، وأكبر ملف، والصور اللي من غير alt،
// والملفات الخارجية اللي الصفحة بتستدعيها، والستايل المباشر. مفيش قياس شبكة هنا، وده مكتوب بصراحة.
export function perf(files) {
  const list = (files || []).map(f => ({ path: String(f.path || ''), content: String(f.content || '') }));
  if (!list.length) return { ok: false, error: 'مفيش ملفات في المشروع لسه' };
  const sizes = list.map(f => ({ path: f.path, bytes: Buffer.byteLength(f.content, 'utf8') }));
  const total = sizes.reduce((n, f) => n + f.bytes, 0);
  const biggest = sizes.slice().sort((a, b) => b.bytes - a.bytes)[0];
  const heavy = sizes.filter(f => f.bytes > 100 * 1024);
  let imgNoAlt = 0, external = 0, inlineStyles = 0;
  list.forEach(function (f) {
    if (!/\.html$/i.test(f.path)) return;
    const imgs = f.content.match(/<img\b[^>]*>/gi) || [];
    imgs.forEach(function (t) { if (!/\balt=/i.test(t)) imgNoAlt++; });
    external += (f.content.match(/(?:src|href)="https?:\/\//gi) || []).length;
    inlineStyles += (f.content.match(/\bstyle="/gi) || []).length;
  });
  const findings = [];
  let score = 100;
  if (total > 500 * 1024) { findings.push('حجم المشروع ' + Math.round(total / 1024) + ' كيلوبايت: كبير على أول تحميل'); score -= 20; }
  if (heavy.length) { findings.push(heavy.length + ' ملف أكبر من 100 كيلوبايت: ' + heavy.map(f => f.path).join(', ')); score -= 10 * Math.min(3, heavy.length); }
  if (imgNoAlt) { findings.push(imgNoAlt + ' صورة من غير alt: بتأثر على السرعة وإمكانية الوصول'); score -= Math.min(10, imgNoAlt * 2); }
  if (external > 6) { findings.push(external + ' ملف خارجي: كل واحد طلب شبكة زيادة'); score -= Math.min(15, (external - 6) * 3); }
  if (inlineStyles > 20) { findings.push(inlineStyles + ' ستايل مباشر: أصعب في الصيانة وبيبطّأ الرسم'); score -= 5; }
  if (!findings.length) findings.push('مفيش حاجة واضحة بتأثر على السرعة في الملفات دي');
  return {
    ok: true,
    score: Math.max(0, Math.min(100, score)),
    counts: { files: list.length, bytes: total, kb: Math.round(total / 1024), biggest: biggest, heavy: heavy.length, imgNoAlt: imgNoAlt, external: external, inlineStyles: inlineStyles },
    findings: findings,
    honest: 'القياسات دي من محتوى ملفات المشروع نفسه (حجم ووسوم)، مش سرعة تحميل مقاسة من الشبكة.',
  };
}

// اختبار الأمان: فحص حقيقي لملفات المشروع — أسرار مكتوبة في الكود، eval، innerHTML بمتغير،
// روابط http، وملفات .env متسابة. كل نتيجة بتقول الملف والسطر، ومفيش تخمين.
export function security(files) {
  const list = (files || []).map(f => ({ path: String(f.path || ''), content: String(f.content || '') }));
  if (!list.length) return { ok: false, error: 'مفيش ملفات في المشروع لسه' };
  const findings = [];
  const SECRETS = [
    { re: /sk-[A-Za-z0-9]{16,}/, what: 'مفتاح OpenAI' },
    { re: /AIza[0-9A-Za-z_\-]{20,}/, what: 'مفتاح Google' },
    { re: /gh[pousr]_[A-Za-z0-9]{20,}/, what: 'توكن GitHub' },
    { re: /AKIA[0-9A-Z]{12,}/, what: 'مفتاح AWS' },
    { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, what: 'مفتاح خاص' },
    { re: /(?:password|passwd|api[_-]?key|secret|token)\s*[:=]\s*['"][^'"]{6,}['"]/i, what: 'كلمة سر أو مفتاح مكتوب في الكود' },
  ];
  list.forEach(function (f) {
    const lines = f.content.split('\n');
    lines.forEach(function (line, i) {
      SECRETS.forEach(function (s) {
        if (s.re.test(line)) findings.push({ file: f.path, line: i + 1, level: 'خطر', what: s.what + ' مكتوب جوه الملف' });
      });
      if (/\beval\s*\(/.test(line)) findings.push({ file: f.path, line: i + 1, level: 'خطر', what: 'استخدام eval: بينفّذ أي كود يوصله' });
      if (/\.innerHTML\s*=\s*[^'"\s]/.test(line)) findings.push({ file: f.path, line: i + 1, level: 'تحذير', what: 'innerHTML بمتغير: احتمال حقن HTML' });
      if (/http:\/\//.test(line) && !/localhost|127\.0\.0\.1/.test(line)) findings.push({ file: f.path, line: i + 1, level: 'تحذير', what: 'رابط غير مشفّر http' });
      if (/\bon(?:click|load|error|mouseover)\s*=\s*"/i.test(line)) findings.push({ file: f.path, line: i + 1, level: 'تحذير', what: 'حدث مكتوب جوه الوسم (onclick=)' });
    });
    if (/^\.env/i.test(f.path) && /=\S/.test(f.content)) findings.push({ file: f.path, line: 1, level: 'خطر', what: 'ملف .env فيه قيم حقيقية جوه المشروع' });
  });
  const danger = findings.filter(f => f.level === 'خطر').length;
  const warn = findings.filter(f => f.level === 'تحذير').length;
  const score = Math.max(0, 100 - danger * 25 - warn * 5);
  return {
    ok: true,
    score: score,
    counts: { files: list.length, danger: danger, warn: warn },
    findings: findings.slice(0, 40),
    honest: 'ده فحص ثابت لملفات المشروع (أنماط معروفة)، مش اختبار اختراق ولا ضمان إن المشروع آمن.',
  };
}
