const $ = s => document.querySelector(s);
// الهروب لازم يشمل الاقتباسين كمان: من غيرهم أي قيمة بتتحط جوه سمة (src/href/title) تقدر
// تقفل السمة وتضيف onerror=… — ده كان أصل ثغرة XSS مخزّنة في m.img (تقرير QA ١٨ ديسمبر).
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// روابط وصور مسموحة بس: http(s) للروابط، وdata:image مع أنواع الصور المعروفة للصور.
// أي حاجة تانية (javascript:, data:text/html, vbscript:) بترجع فاضية وبتتعرض كنص عادي.
const safeUrl = u => { const s = String(u == null ? '' : u).trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(s) || /^\/(?!\/)[^\s"'<>]*$/.test(s) ? s : ''; };
const safeImgSrc = u => {
  const s = String(u == null ? '' : u).trim();
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return s;
  return safeUrl(s);
};
window.safeUrl = safeUrl; window.safeImgSrc = safeImgSrc;
// نص الخطأ اللي جاي من السيرفر لازم يكون مفهوم للمستخدم. قبل كده كان بيظهر زي ما هو،
// فخطأ تقني زي {"error":"boom"} كان بيطلع في فقاعة الرد كلمة إنجليزي من غير أي معنى.
// أي نص مفيهوش حرف عربي بيتشال، وبنحط مكانه رسالة عربية واضحة.
const userFacing = s => { const t = String(s == null ? '' : s).trim(); return /[\u0600-\u06ff]/.test(t) ? t : ''; };
// نص الموديل بييجي ماركداون: العناوين والخط العريض والقوايم والكود بتتحول لعرض حقيقي،
// عشان المستخدم مايشوفش ### أو ** خام. المدخل بيمر على esc الأول فمفيش HTML من بره.
function mdLite(t) {
  let s = esc(t);
  s = s.replace(/```[a-zA-Z]*\n?([\s\S]*?)```/g, function (m, c) {
    return '\n<code style="display:block;background:rgba(139,92,246,.12);padding:8px;border-radius:8px;white-space:pre-wrap;direction:ltr;text-align:left;font-size:12px">' + c.replace(/\n$/, '') + '</code>\n';
  });
  s = s.replace(/`([^`\n]+)`/g, '<code style="background:rgba(139,92,246,.12);padding:1px 4px;border-radius:4px;font-size:12px">$1</code>');
  s = s.replace(/^[ \t]*#{1,6}[ \t]*(.+)$/gm, '<b style="display:block;font-size:13.5px;margin:7px 0 2px">$1</b>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/__([^_\n]+)__/g, '<b>$1</b>');
  s = s.replace(/^[ \t]*[*\u2022-][ \t]+/gm, '• ');
  s = s.replace(/^[ \t]*---+[ \t]*$/gm, '');
  return s;
}
// الاقتراحات بتترسم كنص عادي، فأي نجوم أو باكتيك كان بيظهر بالعلامات نفسها.
const mdPlain = s => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1')
  .replace(/(^|[\s(«"])\*([^*\n]+)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1').trim();
const SUGGEST = ['اشرحلي الذكاء الاصطناعي ببساطة', 'اكتب كود بايثون لحساب المتوسط', 'لخّص لي ملف PDF بعد ما أرفعه', 'ما هي عاصمة اليابان؟ (مع بحث)'];
// Stable per-device id: a guest's daily limit should follow the device, not a carrier IP that
// many people share (CGNAT). Sent as X-Device on every /api/ call.
const devId = (() => {
  try {
    let d = localStorage.devId;
    if (!d || d.length < 8) { d = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.devId = d; }
    return d;
  } catch { return ''; }
})();
window.deviceId = devId;
if (devId) {
  const realFetch = window.fetch.bind(window);
  window.fetch = function (u, o) {
    try {
      const url = typeof u === 'string' ? u : (u && u.url) || '';
      if (url.indexOf('/api/') >= 0) {
        const h = new Headers((o && o.headers) || undefined);
        if (!h.has('X-Device')) h.set('X-Device', devId);
        o = Object.assign({}, o, { headers: h });
      }
    } catch {}
    return realFetch(u, o);
  };
}

// A half-written or corrupted value here used to throw at parse time and kill the whole app
// (window.App never defined, chat dead). Read it defensively and keep the bad copy aside.
let chats = (() => {
  try { const v = JSON.parse(localStorage.chats || '[]'); return Array.isArray(v) ? v : []; }
  catch { try { localStorage.chats_bad = localStorage.chats; localStorage.removeItem('chats'); } catch {} return []; }
})();
// Old saved chats have no ids or times; give them both so ordering and reply binding work.
// (Inline ids here: uid() is declared further down and is not initialised yet at this point.)
chats.forEach(c => { (c.msgs || []).forEach((m, i) => {
  if (!m) return;
  if (!m.id) m.id = 'm-' + (c.at || 0) + '-' + i + '-' + Math.random().toString(36).slice(2, 7);
  if (!m.ts) m.ts = (c.at || Date.now()) + i;
}); });
// بحث المحادثات: الكلام مش كله في content — ردود الخطوات بتخزّن نصها في task.report و
// steps[].output والمصادر، فالبحث كان بيلاقي العناوين بس. الدالة دي بتجمع كل نص المحادثة،
// والتطبيع بيشيل التشكيل ويوحّد الألف والتاء المربوطة والياء عشان «جنيه» تلاقي «بالجنيه».
// رسايل الخطأ للمستخدم عربي مصري بس: المتصفح بيرمي «Failed to fetch» بالإنجليزي، ومحمد
// طلب مفيش كلام إنجليزي ولا مصطلحات في أي رسالة بيشوفها.
window.arErr = function (e, fallback) {
  const raw = String((e && e.message) || e || '').trim();
  if (/Failed to fetch|NetworkError|load failed|fetch failed|Network request failed|ERR_NETWORK|ERR_CONNECTION/i.test(raw)) {
    return 'النت مش واصلة للسيرفر — اتأكد من الاتصال وجرّب تاني.';
  }
  if (/abort|timeout|timed out|ETIMEDOUT/i.test(raw)) return 'السيرفر اتأخر في الرد — جرّب تاني.';
  if (/[\u0600-\u06ff]/.test(raw)) return raw;
  return fallback || 'حصلت مشكلة مؤقتة — جرّب تاني.';
};
window.arNorm = function (t) {
  return String(t == null ? '' : t)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .toLowerCase();
};
window.chatSearchText = function (c) {
  if (!c) return '';
  const parts = [String(c.title || '')];
  (c.msgs || []).forEach(function (m) {
    if (!m) return;
    if (m.content) parts.push(String(m.content));
    const tk = m.task;
    if (tk) {
      parts.push(String(tk.report || ''), String(tk.summary || ''), String(tk.goal || ''));
      (tk.steps || []).forEach(function (st) {
        if (!st) return;
        parts.push(String(st.title || ''), String(st.output || ''), String(st.error || ''));
      });
      (tk.sources || []).forEach(function (so) {
        parts.push(typeof so === 'string' ? so : String((so && (so.title || so.url)) || ''));
      });
    }
    if (m.doc && m.doc.text) parts.push(String(m.doc.text).slice(0, 4000));
  });
  return window.arNorm(parts.join(' \n '));
};
// البحث بيبدأ **مفتوح**، ولو المستخدم قفله بنحفظ اختياره عشان مايتفتحش غصب عنه ولا يفضل مقفول للأبد.
let cur = null, imageData = '', fileText = '', uploading = false, fileName = '', webOn = (function () { try { const v = localStorage.getItem('webOn'); return v === null ? true : v === '1'; } catch (e) { return true; } })(), imgOn = false, ttsOn = false, busy = false;
// Storage can fill up (generated images are data URLs). Dropping whole chats to fit threw away
// conversations; drop the images in older chats first and keep every chat's text.
// المرفق كان بيتبع المستخدم مش المحادثة: ترفع ملف في محادثة، تروح لمحادثة تانية، تلاقي نفس
// الملف لسه مربوط وتقدر تبعته للمحادثة الغلط. بقى المرفق محفوظ مع محادثته زي المسودة.
const saveAtt = () => { try { if (cur) cur.att = (fileText || imageData) ? { text: fileText, image: imageData, name: fileName } : null; } catch (e) {} };
const loadAtt = c => {
  try {
    const at = (c && c.att) || null;
    fileText = at ? (at.text || '') : '';
    imageData = at ? (at.image || '') : '';
    fileName = at ? (at.name || '') : '';
    paintAttChip();
  } catch (e) {}
};
function paintAttChip() {
  try {
    const c = $('#filechip'); if (!c) return;
    if (!fileText && !imageData) { c.hidden = true; c.innerHTML = ''; return; }
    const isImg = !!imageData && !fileText;
    c.hidden = false;
    c.innerHTML = `<i data-ic="${isImg ? 'image' : 'file'}"></i> ${esc(fileName || (isImg ? 'صورة' : 'ملف'))} <button type="button">✕</button>`;
    if (window.fillIcons) window.fillIcons(c);
    c.querySelector('button').onclick = () => { fileText = ''; imageData = ''; fileName = ''; if (cur) cur.att = null; c.hidden = true; const fi = $('#file'); if (fi) fi.value = ''; };
  } catch (e) {}
}
window.paintAttChip = paintAttChip;
window.loadAtt = loadAtt;   // عشان المحادثة اللي بتترجع بعد إعادة التحميل ترجّع مرفقها كمان
// في محادثة طويلة، لو طلعت تقرا فوق، الرجوع لآخر المحادثة كان محتاج سحب طويل. زرار صغير بيظهر
// بس لما تكون بعيد عن الآخر، وبيختفي أول ما توصل.
// الرد بينزل حتة حتة، وكل حتة كانت بتسحب الصفحة لآخر المحادثة: لو المستخدم طلع فوق يقرا حاجة وهو
// بيرد، أول حتة جديدة بترجّعه لتحت. بقى بينزل بس لو هو أصلاً عند الآخر (أو لسه باعت رسالة).
let forceBottom = true;
const atBottom = (sc, m) => !!sc && (sc.scrollHeight - sc.scrollTop - sc.clientHeight) < (m || 240);
const scrollDown = sc => { if (!sc) return; if (forceBottom || atBottom(sc)) sc.scrollTop = sc.scrollHeight; forceBottom = false; };
(function jumpToEnd() {
  const btn = $('#jumpEnd'), sc = $('#scroll');
  if (!btn || !sc) return;
  // الزرار ده بتاع المحادثة بس: كان بيفضل ظاهر فوق شاشات الأدوات والجداول وهو مش بتاعها
  // (لقطة محمد على تحليل البيانات في الديسكتوب). بقى بيختفي أول ما المحادثة تتخفي.
  // ملاحظة: المراقب تحت بيرصد تغييرات hidden، فلازم ما نكتبش نفس القيمة كل مرة
  // وإلا الحلقة تلف على نفسها وتعلّق الصفحة.
  let lastHide = null;
  // المحادثة نفسها مش بتتقفل لما شاشة تانية تفتح (بتفضل متخططة تحت)، فالمعيار هنا:
  // لو أي شاشة تانية ظاهرة يبقى الزرار مش بتاعها.
  const OTHER_VIEWS = '#toolScr:not([hidden]),#libScr:not([hidden]),#projScr:not([hidden]),#projDetScr:not([hidden]),#imgScr:not([hidden]),#pbScr:not([hidden]),#hubScr:not([hidden]),#allScr:not([hidden])';
  const upd = () => {
    try {
      const other = !!document.querySelector(OTHER_VIEWS);
      const hide = other || !(sc.scrollHeight - sc.scrollTop - sc.clientHeight > 220);
      if (hide !== lastHide) { lastHide = hide; btn.hidden = hide; }
    } catch (e) {}
  };
  sc.addEventListener('scroll', upd, { passive: true });
  window.addEventListener('resize', upd);
  // نزول فوري: السكرول الناعم بيتلغى أو بيتأجل في بعض المتصفحات، والزرار لازم يوصّل في نفس اللحظة.
  btn.onclick = () => { forceBottom = true; try { scrollDown(sc); } catch (e) {} setTimeout(upd, 120); };
  try { new MutationObserver(upd).observe(sc, { childList: true, subtree: true }); } catch (e) {}
  // تغيير الشاشة بيغيّر hidden على الأقسام، فبنعيد الحساب وقتها.
  try { new MutationObserver(upd).observe(document.body, { attributes: true, attributeFilter: ['hidden'], subtree: true }); } catch (e) {}
  window.__jumpEndUpd = upd;
  setTimeout(upd, 600);
})();
// مكتبة الصور المستقلة: بتعيش حتى لو المحادثة اللي فيها الصورة كانت مؤقتة أو اتمسحت.
window.__libAdd = function (src) {
  try {
    const v = String(src || '');
    if (!/^data:image\//.test(v)) return;
    let list = [];
    try { list = JSON.parse(localStorage.libImgs || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    if (list.indexOf(v) >= 0) return;
    list.push(v);
    const store = function () { try { localStorage.libImgs = JSON.stringify(list); return true; } catch (e) { return false; } };
    while (list.length > 12) list.shift();
    if (!store()) { list = list.slice(-4); store(); }
  } catch (e) {}
};
window.__libList = function () {
  try { const l = JSON.parse(localStorage.libImgs || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
};
window.__libDel = function (src) {
  try { const l = window.__libList().filter(function (x) { return x !== src; }); localStorage.libImgs = JSON.stringify(l); } catch (e) {}
};
const save = () => {
  // مساحة الجهاز محدودة. قبل كده لو محادثة واحدة كبيرة ماليات المساحة، الحفظ كان بيستسلم في صمت
  // وكل اللي بيكتبه بعد كده مبيتحفظش. دلوقتي بينزل بالمستوى لحد ما يلاقي مكان، وبيقول إنه قصّر.
  // رسالة مساعد فاضية كانت بتتحفظ لما الصفحة تتقفل والرد لسه بيتكتب، وبتطلع بعد كده فقاعة فاضية
  // في الشات كأن التطبيق بايظ (المقاس: 15 رسالة قبل reload و16 بعده). بتتشال من الحفظ بس.
  const dropEmpty = list => list.map(c => {
    const ms = c.msgs || [];
    const keep = ms.filter(m => m && !(m.role === 'assistant' && !String(m.content || '').trim() && !m.img && !m.att && !m.limit && !m.err));
    return keep.length === ms.length ? c : ({ ...c, msgs: keep });
  });
  const live = () => dropEmpty(chats.filter(c => !c.temp));
  const stripImgs = list => list.map((c, i) => i < 5 ? c : ({ ...c, msgs: (c.msgs || []).map(m => (m && m.img) ? { ...m, img: '' } : m) }));
  const lastMsgs = (list, k) => list.map(c => (c.msgs && c.msgs.length > k) ? { ...c, msgs: c.msgs.slice(-k) } : c);
  const tries = [
    () => live(),
    () => stripImgs(live()),
    () => stripImgs(live().slice(0, 150)),
    () => stripImgs(lastMsgs(live().slice(0, 40), 60)),
    () => stripImgs(lastMsgs(live().slice(0, 10), 25)),
    () => stripImgs(lastMsgs(live().slice(0, 3), 12)),
  ];
  let trimmed = false, wrote = false;
  for (let i = 0; i < tries.length && !wrote; i++) {
    try { localStorage.chats = JSON.stringify(tries[i]()); wrote = true; trimmed = i > 0; } catch (e) {}
  }
  if (!wrote) trimmed = false;
  // لو المساحة ضاقت، الحفظ بيشيل صور المحادثات القديمة (وساعات محادثات) عشان يلاقي مكان. ده كان
  // بيحصل في صمت: المستخدم بيفتح تاني ويلاقي حاجات ناقصة ومش عارف ليه. بنقولها مرة واحدة.
  if (!wrote && !window.__storeFailWarned) {
    window.__storeFailWarned = 1;
    try { toastLite('مقدرتش أحفظ المحادثة على الجهاز — المساحة مليانة. نزّل نسخة من محادثاتك من الإعدادات.'); } catch (e) {}
  } else if (trimmed && !window.__storeWarned) {
    window.__storeWarned = 1;
    try { toastLite('مساحة الجهاز ضاقت — الصور القديمة وبعض الرسائل الأقدم اتقصّت من الحفظ عشان آخر الكلام يفضل. نزّل نسخة من الإعدادات.'); } catch (e) {}
  }
  if (window.syncPush) window.syncPush();
};

// theme
const applyTheme = t => { document.documentElement.dataset.theme = t; localStorage.theme = t; $('#theme').textContent = 'الوضع: ' + (t === 'dark' ? 'داكن' : 'فاتح'); };
applyTheme(localStorage.theme || 'dark');
const flip = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
$('#theme').onclick = flip; $('#theme2').onclick = flip;

// sidebar (mobile)
const side = (open) => { $('#side').classList.toggle('open', open); $('#scrim').classList.toggle('show', open); };
// عرضها على window كمان: كل الشاشات اللي بتفتح من القايمة بتنادي side(false)، ولو مش على window مش بتقفل القايمة.
window.side = side;
$('#menu').onclick = () => side(true); $('#scrim').onclick = () => side(false);


// ---- math (KaTeX), loaded on demand: ~292 KB the app no longer pays for on every visit ----
const KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';
const KATEX_JS = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';
let katexState = 0; // 0 = not started, 1 = loading, 2 = ready, -1 = failed
function loadKatex(){
  if (katexState) return;
  katexState = 1;
  try {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = KATEX_CSS; c.crossOrigin = 'anonymous'; document.head.append(c);
    const s = document.createElement('script'); s.src = KATEX_JS; s.crossOrigin = 'anonymous'; s.defer = true;
    s.onload = () => { katexState = 2; try { window.__katexReady && window.__katexReady(); } catch (e) {} };
    s.onerror = () => { katexState = -1; };
    document.head.append(s);
  } catch (e) { katexState = -1; }
}
function katexOk(){ return !!(window.katex && window.katex.renderToString); }
function mathHtml(tex, display){
  let html = '';
  if (katexOk()) { try { html = window.katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: false, output: 'html', trust: false }); } catch (e) { html = ''; } }
  if (!html && !katexOk()) { loadKatex(); }
  if (!html) return `<span class="math-raw" dir="ltr">${esc((display ? '$$' : '$') + tex + (display ? '$$' : '$'))}</span>`;
  return `<span class="${display ? 'math-block' : 'math-inline'}" dir="ltr">${html}</span>`;
}
// Pull closed math segments out before escaping. An unclosed delimiter (streaming) stays plain text.
function extractMath(src, store){
  const keep = (tex, display) => { store.push({ tex, display }); return `\u0001${store.length - 1}\u0001`; };
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\\' && (src[i + 1] === '[' || src[i + 1] === '(')) {
      const close = src[i + 1] === '[' ? '\\]' : '\\)';
      const j = src.indexOf(close, i + 2);
      if (j > -1) { const t = src.slice(i + 2, j).trim(); if (t) { out += keep(t, src[i + 1] === '['); i = j + 2; continue; } }
    }
    if (c === '$' && src[i + 1] === '$') {
      const j = src.indexOf('$$', i + 2);
      if (j > -1) { const t = src.slice(i + 2, j).trim(); if (t) { out += keep(t, true); i = j + 2; continue; } }
    }
    if (c === '$' && src[i + 1] !== undefined && !/\s/.test(src[i + 1]) && src[i - 1] !== '\\') {
      let j = i + 1;
      while (j < n && src[j] !== '$' && src[j] !== '\n') j++;
      if (j < n && src[j] === '$') {
        const tex = src.slice(i + 1, j), next = src[j + 1] || '';
        if (tex && !/\s$/.test(tex) && !/^\d+([.,]\d+)?$/.test(tex) && /[\\^_{}=+\-<>]|[A-Za-z]/.test(tex) && !/[0-9]/.test(next)) {
          out += keep(tex.trim(), false); i = j + 1; continue;
        }
      }
    }
    out += c; i++;
  }
  return out;
}
// Re-render once KaTeX lands, but never while a reply is still streaming: render() rebuilds the
// transcript from saved messages, which would blank the bubble that is being written into.
window.__katexReady = () => { try { if ($('#send').classList.contains('stop')) return; render(); } catch (e) {} };

// markdown
// أرقام عربية-هندية في أي جملة عربية: اللوحة كانت بتخلط «3» اللاتيني مع «١٠» العربي في نفس السطر.
function arNum(n) { try { return Number(n || 0).toLocaleString('ar-EG'); } catch (e) { return String(n); } }
// الموديل بيعصى التعليمات وبيسيب اعتذار فوق ٦ لينكات. فالفقاعة نفسها بتتعرض من المصادر لو ده حصل.
const APOLOGY = /(عذرا|عذرًا|لا توجد لدي|لا أملك معلومات|لا أملك أي معلومات|لا يمكنني|لا أستطيع الوصول|مفيش معلومات|مش قادر|لا أستطيع تقديم)/;
function wantsSourcesAsk(t) {
  return /(مصادر|مصدر|مراجع|روابط|لينكات|لينك|منين جبت|من أين جبت|جبت منين|citation|sources?|links?)/i.test(String(t || ''));
}
function fixApology(text, sources) {
  const t = String(text == null ? '' : text);
  const list = (sources || []).slice(0, 6);
  if (!list.length || !APOLOGY.test(t)) return t;
  return 'دي أهم اللي وصلني دلوقتي:\n' + list.map((s, i) => (i + 1) + '. [' + String(s.title || 'مصدر').replace(/[\[\]]/g, '') + '](' + String(s.url || '') + ')').join('\n');
}
function md(src) {
  src = src == null ? '' : String(src);
  const blocks = [], maths = [];
  src = src.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => { blocks.push({ lang, code: code.replace(/\n$/, '') }); return `\u0000${blocks.length - 1}\u0000`; });
  src = extractMath(src, maths);
  let h = esc(src);
  h = h.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a target="_blank" rel="noopener" href="$2">$1</a>');
  // Bare URLs in a reply were plain text: the model cites links and the user could not tap them.
  // Only text outside an existing anchor is linkified, and code/math are already placeholders here.
  const linkify = str => str.split(/(<a [^>]*>[\s\S]*?<\/a>)/g).map((seg, i) => i % 2 ? seg : seg.replace(/(^|[\s(])(https?:\/\/[^\s<>"')\]]+)/g, (m, pre, url) => pre + `<a target="_blank" rel="noopener" href="${url}">${url}</a>`)).join('');
  h = linkify(h);
  // ** مفتوحة من غير قفلة (الموديل بيسيبها ساعات) كانت بتظهر خام في الرد.
  h = h.replace(/\*\*/g, '');
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const L = h.split('\n');
  const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  for (let li = 0; li < L.length; li++) {
    const line = L[li]; let m;
    if (/^\s*\|.*\|\s*$/.test(line) && li + 1 < L.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[li + 1])) {
      close(); const head = cells(line); let t = '<div class="tblwrap"><table><thead><tr>' + head.map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>'; li += 2;
      while (li < L.length && /^\s*\|.*\|\s*$/.test(L[li])) { t += '<tr>' + cells(L[li]).map(c => `<td>${c}</td>`).join('') + '</tr>'; li++; }
      li--; out.push(t + '</tbody></table></div>'); continue;
    }
    if ((m = line.match(/^&gt;\s?(.*)/))) { close(); out.push(`<blockquote>${m[1]}</blockquote>`); continue; }
    if ((m = line.match(/^\s*[-*] (.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${m[1]}</li>`); }
    else if ((m = line.match(/^\s*\d+[.)] (.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${m[1]}</li>`); }
    // عناوين ماركداون من غير مسافة بعد الـ# أو بأربع # كانت بتظهر خام في الرد، فبقت تتقرا عنوان.
    else if ((m = line.match(/^(#{1,6})\s*(.+)/))) { close(); const lv = Math.min(m[1].length, 6); out.push(`<h${lv}>${m[2]}</h${lv}>`); }
    else if (line.trim() === '') close();
    else { close(); out.push(`<p>${line}</p>`); }
  }
  close();
  return out.join('').replace(/\u0001(\d+)\u0001/g, (_, i) => mathHtml(maths[i].tex, maths[i].display)).replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const b = blocks[i]; return `</p><div class="codeblock"><div class="bar"><span>${esc(b.lang || 'code')}</span><span>${/^(js|javascript)$/i.test(b.lang) ? '<button class="run" type="button">▶ تشغيل</button> ' : ''}<button class="copy" type="button">نسخ</button></span></div><pre dir="ltr"<code>${hl(b.code, b.lang)}</code></pre>${/^(js|javascript)$/i.test(b.lang) ? '<div class="runout" hidden></div>' : ''}</div><p>`;
  }).replace(/<p><\/p>/g, '').replace(/<p>(<div class="codeblock">)/g, '$1').replace(/(<\/div>)<\/p>/g, '$1');
}

function newChat() {
  // «محادثة جديدة» من أي شاشة (كل المزايا/المكتبة/المشاريع) كانت مابتعملش حاجة ظاهرة لأن
  // الدالة بتغيّر الحالة من غير ما تنقل للمحادثة (تقرير QA الجولة ٢، R2-04).
  try { if (window.showView) window.showView('chat'); } catch (e) {}
  window.__picked = 1; forceBottom = true;
  // بحث قديم في الدُرج كان بيخلي المحادثة الجديدة مخفية ورا الفلتر.
  try { if (window.__drClearSearch) window.__drClearSearch(); } catch (e) {}
  // Reuse the empty chat if there is one, and drop the extra empty ones so the drawer does not grow
  // a new blank row on every reload.
  const firstEmpty = chats.findIndex(c => c && !(c.msgs || []).length);
  if (firstEmpty > -1) chats = chats.filter((c, k) => k === firstEmpty || !(c && !(c.msgs || []).length));
  const emp = chats.find(c => c && !(c.msgs && c.msgs.length)); if (emp) { try { const qb0 = $('#q'); if (cur && cur !== emp && qb0) cur.draft = qb0.value; } catch (e) {} try { if (cur && cur !== emp) saveAtt(); } catch (e) {} chats = [emp, ...chats.filter(c => c !== emp)]; cur = emp; try { const qb = $('#q'); if (qb) { qb.value = emp.draft || ''; autosize(); } } catch (e) {} try { localStorage.lastChat = String(emp.id); } catch (e) {} try { loadAtt(emp); } catch (e) {} save(); render(); side(false); const L0 = $('#list'); if (L0) L0.classList.remove('open'); return; } // مسودة المحادثة القديمة بتتحفظ عليها قبل ما نفتح جديدة، والمربع بيتفضّى — قبل كده كان
  // النص بيفضل في المربع وينسب للمحادثة الجديدة (تقرير QA الجولة ٢: تسرب مسودة بين المحادثات).
  try { const qb0 = $('#q'); if (cur && qb0) cur.draft = qb0.value; } catch (e) {}
  cur = { id: Date.now(), title: 'محادثة جديدة', msgs: [] }; chats.unshift(cur);
  try { const qb = $('#q'); if (qb) { qb.value = ''; autosize(); } } catch (e) {}
  try { if (cur) { cur.draft = ''; cur.att = null; } } catch (e) {}
  try { loadAtt(cur); } catch (e) {}
  save(); render(); side(false); const L = $('#list'); if (L) L.classList.remove('open'); }
function renderList() {
  const l = $('#list'); l.innerHTML = '';
  // القايمة كانت بترتيب الإنشاء: المحادثة اللي لسه بتتكلم فيها تفضل في نص القايمة. بقت بترتيب
  // آخر استخدام، زي الشاشة الرئيسية بالظبط.
  chats.filter(c => c.msgs && c.msgs.length).slice().sort((a, b) => chatAt(b) - chatAt(a)).forEach(c => {
    const d = document.createElement('div'); d.className = 'item' + (c === cur ? ' on' : '');
    const t0 = String(c.title || '').trim();
    const dflt = !t0 || /^محادثة( جديدة|\s*\d+)?$/.test(t0);
    const first = (c.msgs || []).find(m => m.role === 'user' && m.content);
    const label = (!dflt && t0) || (first && String(first.content).replace(/\s+/g, ' ').trim().slice(0, 40)) || t0 || 'محادثة جديدة';
    d.innerHTML = `<span class="it-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.9-.9L3 21l1.9-4.6A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4Z"/></svg></span><span class="t">${esc(label)}</span><span class="w">${esc(whenLabel(chatAt(c)))}</span><button class="del" title="حذف">🗑</button>`;
    // الفتح من القايمة كان بيعمل cur = c وبس: مسودة المحادثة الحالية كانت تفضل في خانة الكتابة
    // وتتبعت للمحادثة الجديدة، ونفس الحكاية للمرفق، وآخر محادثة مابيتحدّثش. بقى بيمر على openChat.
    d.onclick = () => { window.__picked = 1; try { openChat(c); } catch (e) { cur = c; save(); render(); } side(false); const L = $('#list'); if (L) L.classList.remove('open'); };
    // The delete button is invisible until hover, so on a phone it was an unmarked tap target that
    // removed a chat instantly with no way back. Ask first.
    d.querySelector('.del').onclick = e => {
      e.stopPropagation();
      if (!confirm('تحذف المحادثة «' + label.slice(0, 40) + '»؟ مش هينفع ترجعها.')) return;
      if (window.markChatDeleted) window.markChatDeleted(c.id);
      chats = chats.filter(x => x !== c); if (cur === c) cur = chats[0] || null; if (!cur) newChat(); else { save(); render(); }
    };
    l.append(d);
  });
}
// A blocked request is a state, not a chat turn: it gets its own card instead of leaving the
// user's message with no answer under it.
function bubbleHTML(m) {
  if (m.limit) return '<div class="limitcard"><b>⛔ ' + esc(m.title || 'خلص حدك النهاردة') + '</b><span>' + esc(m.content || '') + '</span></div>';
  if (m.task) { try { if (window.taskHTML) return window.taskHTML(m); } catch (e) {} return `<div class="md">${md(m.content)}</div>`; }
  if (m.img) {
    const src = safeImgSrc(m.img);
    if (!src) return '<div class="md">تعذر عرض الصورة.</div>';
    return `<img src="${esc(src)}" alt="صورة مولّدة" onerror="this.outerHTML='<div class=&quot;md&quot;>تعذر تحميل الصورة. جرب تولدها تاني.</div>'">`;
  }
  if (m.role === 'user') {
    // The photo the user attached was stored on the message but never drawn, so their bubble looked
    // text-only even though the upload worked and the model read it.
    let h = '';
    const a = m.att || m.doc;
    if (a && a.data && /^data:image\//.test(a.data)) h += `<img class="attimg" src="${a.data}" alt="${esc(a.name || 'صورة مرفقة')}">`;
    else if (a && a.name) h += `<div class="hint">📎 ${esc(a.name)}</div>`;
    return h + esc(m.content || '');
  }
  if (m.content == null && !m.img) return '<div class="md">تعذر عرض هذه الرسالة.</div>';
  let h = `<div class="md">${md(m.content)}</div>`;
  if (m.stopped) h += '<p class="hint">⏹ وقفت الرد قبل ما يخلص — دوس «حاول تاني» لو عايز الباقي.</p>';
  // عدد المصادر وعدد اللينكات من نفس القايمة، والترقيم هنا هو نفسه اللي في نص الرد: أي [n] في
  // الرد بيقابل اللينك رقم n. قبل كده كان في لوحة تانية بتترقّم لوحدها والرد مش مستشهد بيها،
  // فالمستخدم كان يشوف «[1]» و«[2]» في الرد من غير لينكات، أو عدد مش مطابق.
  if (m.sources?.length) {
    const links = m.sources.map((s, i) => ({ u: safeUrl(s && s.url), t: (s && s.title) || '' })).filter(x => x.u);
    if (links.length) h += `<p class="hint">المصادر (${links.length})</p><div class="sources">` + links.map((x, i) => `<a class="src" target="_blank" rel="noopener" href="${esc(x.u)}">[${i + 1}] ${esc(x.t)}</a>`).join('') + '</div>';
  }
  // محمد (١٨ ديسمبر): «المصادر مش لازم، بس أهم حاجة الكلام مفهوش هلوسة ولا إجابات غلط».
  // فسطر «مفيش مصادر موثوقة» تحت الرد اتشال خالص: الرد نفسه هو اللي بيتكلم. لو البحث رجع
  // مصادر حقيقية بتظهر تحته زي ما هي، ولو مرجعش مفيش سطر اعتذار يلفت النظر لإجابة صح.
  // No "I searched and found nothing" line: a normal answer is just an answer. Sources, when a
  // search really ran and found something, still show under the reply.
  return h;
}
// ---- home: last-conversation card + recent list, from the real stored chats ----
const whenLabel = ts => { try { const d = new Date(ts), n = new Date(); const same = d.toDateString() === n.toDateString(); const y = new Date(n.getTime() - 86400000); const isY = d.toDateString() === y.toDateString(); const t = d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); return same ? 'النهاردة ' + t : isY ? 'أمس ' + t : d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); } catch { return ''; } };
const chatAt = c => Number(c && (c.at || c.id)) || 0;
const oneLine = c => {
  const ms = (c && c.msgs) || [];
  const m = [...ms].reverse().find(x => x && x.content && x.role === 'assistant') || [...ms].reverse().find(x => x && x.content);
  if (!m) return '';
  const t = String(m.content).replace(/```[\s\S]*?```/g, ' كود ').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim();
  return t.length > 90 ? t.slice(0, 90) + '…' : t;
};
function openChat(c) {
  if (!c) return;
  try { if (window.showView) window.showView('chat'); } catch (e) {}
  // مسودة كل محادثة عندها: النص اللي كتبته في محادثة ماينفعش يروح لمحادثة تانية لو غيّرت قبل
  // ما تبعت، ومايضيعش لو رجعت.
  try { const qb0 = $('#q'); if (cur && cur !== c && qb0) cur.draft = qb0.value; } catch (e) {}
  try { if (cur && cur !== c) saveAtt(); } catch (e) {}
  window.__picked = 1; cur = c;
  try { loadAtt(c); } catch (e) {}
  try { const qb = $('#q'); if (qb) { qb.value = c.draft || ''; autosize(); } } catch (e) {}
  // حالة «بيولّد» بتاعة محادثة مش المفروض تظهر في محادثة تانية: زرار الإيقاف كان بيبان في
  // أي محادثة مفتوحة وقت البث (تقرير QA الجولة ٢). الزرار بقى بيتبع المحادثة اللي بترد بس.
  try { if (typeof setSendBtn === 'function') setSendBtn(!!busy && busyChat === c.id); } catch (e) {}
  try { localStorage.lastChat = String(c.id); } catch (e) {}
  forceBottom = true; save(); render();
  // جاي من نتيجة بحث: افتح المحادثة على الرسالة اللي فيها الكلمة، بدل ما تنزل لآخرها وتدوّر بنفسك.
  try { const nd = window.__findJump; window.__findJump = ''; if (nd) setTimeout(() => jumpToMatch(nd), 70); } catch (e) {}
}
function jumpToMatch(needle) {
  try {
    const nrm = window.arNorm || (x => String(x == null ? '' : x).toLowerCase());
    const n = nrm(needle); if (!n) return;
    const rows = Array.from(document.querySelectorAll('#msgs .row'));
    for (const r of rows) {
      let txt = '';
      try { txt = nrm(typeof rowText === 'function' ? rowText(r) : (r.textContent || '')); } catch (e) { txt = nrm(r.textContent || ''); }
      if (txt.indexOf(n) < 0) continue;
      try { r.scrollIntoView({ block: 'center' }); } catch (e) {}
      try {
        const old = r.style.cssText;
        r.style.transition = 'background .25s'; r.style.background = 'rgba(124,92,255,.18)'; r.style.borderRadius = '14px';
        setTimeout(() => { try { r.style.cssText = old; } catch (e) {} }, 2200);
      } catch (e) {}
      return;
    }
  } catch (e) {}
}
function renderHome() {
  const box = $('#homeLast'), rec = $('#homeRecent'), empty = $('#homeEmpty');
  if (!box || !rec) return;
  const list = (chats || []).filter(c => c && (c.msgs || []).length).sort((a, b) => chatAt(b) - chatAt(a));
  const has = list.length > 0;
  document.body.classList.toggle('has-chats', has);
  if (empty) empty.hidden = has;
  box.hidden = !has; rec.hidden = !has;
  if (!has) return;
  const last = list[0];
  $('#hlWhen').textContent = 'آخر محادثة · ' + whenLabel(chatAt(last));
  $('#hlTitle').textContent = last.title || 'محادثة';
  $('#hlSub').textContent = oneLine(last) || 'افتح المحادثة ونكمل من حيث وقفنا.';
  $('#hlGo').onclick = () => openChat(last);
  $('#hlNew').onclick = () => { try { if (window.showView) window.showView('chat'); } catch (e) {} newChat(); };
  const rest = list.slice(1, 5);
  rec.hidden = rest.length === 0;
  const box2 = $('#hrList'); if (!box2) return;
  box2.innerHTML = rest.map((c, i) => `<button class="hr-row" type="button" data-i="${i}"><span class="hr-ico" aria-hidden="true">💬</span><span class="hr-t">${esc(c.title || 'محادثة')}</span><span class="hr-w">${esc(whenLabel(chatAt(c)))}</span></button>`).join('');
  [...box2.querySelectorAll('.hr-row')].forEach(b => { b.onclick = () => openChat(rest[+b.dataset.i]); });
  const all = $('#hrAll'); if (all) all.onclick = () => { const m = $('#menu'); if (m) m.click(); };
}
function render() {
  if (cur) { try { localStorage.curId = String(cur.id); } catch {} }
  renderList();
  try { usageFromStore(); } catch {}
  try { usageFromAccount(); } catch {}
  const tEl = $('#title'); if (tEl) tEl.textContent = cur.title;
  $('#welcome').style.display = cur.msgs.length ? 'none' : '';
  try { renderHome(); } catch (e) { try { console.warn('home', e); } catch {} }
  document.body.classList.toggle('is-home', !cur.msgs.length);
  if (!cur.msgs.length) { var sc0 = document.getElementById('scroll'); if (sc0) sc0.scrollTop = 0; }
  const box = $('#msgs'); box.innerHTML = '';
  cur.msgs.forEach((m, mi) => {
    // A message with nothing to show (an empty placeholder left by a refused request) used to be
    // drawn as a grey empty bubble that looked like a broken reply.
    if (m && m.role === 'assistant' && !m.content && !m.img && !m.limit && !m.follow && !m.tasks && !m.mem && !m.pending && !m.task) return;
    const r = document.createElement('div'); r.className = 'row ' + m.role; r.dataset.i = mi; r.dataset.mid = mid(m);
    let inner;
    try { inner = `<div class="avatar">✦</div><div class="bubble">${bubbleHTML(m)}${m.role === 'assistant' && m.content && !m.limit ? '<div class="actions"><button type="button" class="cp">نسخ</button>' + (m.webOffer ? '<button type="button" class="webgo">🔎 دوّر في الويب</button>' : '') + ((m.failed || m.stopped) ? '<button type="button" class="rt">↻ حاول تاني</button>' : '') + '</div>' : ''}</div>`; }
    catch (e) { inner = '<div class="avatar">✦</div><div class="bubble"><div class="md">تعذر عرض هذه الرسالة.</div></div>'; try { console.warn('render msg', e); } catch {} }
    r.innerHTML = inner;
    try { r.querySelectorAll('.bubble img').forEach(im => { im.style.cursor = 'zoom-in'; im.onclick = ev => { ev.stopPropagation(); imgLight(im.src); }; }); } catch (e) {}
    const cp = r.querySelector('.cp'); if (cp) cp.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(m.content); } catch (e) { ok = false; } cp.textContent = ok ? 'تم' : 'تعذر النسخ'; setTimeout(() => cp.textContent = 'نسخ', 1400); };
    const wg = r.querySelector('.webgo'); if (wg) wg.onclick = () => {
      if (busy) return;
      const prev = [...(cur.msgs || [])].slice(0, mi).reverse().find(x => x && x.role === 'user' && x.content);
      if (!prev) return;
      try { window.__forceWeb = true; } catch (e) {}
      const qb = $('#q'); if (qb) { qb.value = prev.content; qb.dispatchEvent(new Event('input', { bubbles: true })); }
      send();
    };
    const rt = r.querySelector('.rt'); if (rt) rt.onclick = () => {
      if (busy) return;
      const lastUser = [...cur.msgs].reverse().find(x => x && x.role === 'user' && x.content);
      if (!lastUser) { render(); return; }
      cur.msgs = cur.msgs.filter(x => x !== m);
      const i = cur.msgs.lastIndexOf(lastUser); if (i >= 0) cur.msgs.splice(i, 1);
      // «حاول تاني» على صورة فاشلة: لو الرسالة كان معاها صورة (تعديل)، لازم الصورة دي ترجع
      // قبل الإرسال، وإلا المحاولة تبقى توليد جديد من الصفر بدل تعديل.
      try { if (lastUser.att && lastUser.att.data) { imageData = lastUser.att.data; fileName = lastUser.att.name || 'image.jpg'; } } catch (e) {}
      $('#q').value = lastUser.content; autosize(); save(); render();
      // Retry reuses the attachment that message already had: no re-picking the file.
      send(lastUser.att || lastUser.doc ? { att: lastUser.att, doc: lastUser.doc } : undefined);
    };
    box.append(r);
  });
  // «تم النسخ» كانت بتظهر حتى لما النسخ نفسه يفشل، فالمستخدم يلصق حاجة فاضية.
  box.querySelectorAll('.codeblock .copy').forEach(b => b.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(b.closest('.codeblock').querySelector('code').textContent); } catch (e) { ok = false; } b.textContent = ok ? 'تم النسخ' : 'تعذر النسخ'; setTimeout(() => b.textContent = 'نسخ', 1400); });
  if (busy && (busyChat == null || busyChat === cur.id) && cur.msgs[cur.msgs.length - 1]?.role !== 'assistant') { const r = document.createElement('div'); r.className = 'row assistant'; r.innerHTML = `<div class="avatar">✦</div><div class="bubble"><div class="typing"><i></i><i></i><i></i></div>${webOn ? '<p class="hint">🔎 بيدور على الإنترنت…</p>' : ''}</div>`; box.append(r); }
  scrollDown($('#scroll'));
  try { window.afterRender && window.afterRender(); } catch (e) {}
}
// The daily counter lives in the response headers. The image call used to throw them away, so the
// number under the composer only moved at the next text message and looked wrong in between.
const post = async (u, b, signal, ms) => {
  // طلب من غير سقف زمني كان بيسيب الشاشة مستنية للأبد لو الخادم ما ردّش (نفس عيب غطاء الأدوات).
  // كل نداء بقى ليه سقف (افتراضي 150 ثانية — فوق سقف الخادم 120)، وإيقاف المستخدم لسه بيسبق السقف.
  const own = new AbortController();
  const tm = setTimeout(() => { try { own.abort(); } catch (e) {} }, ms || 150000);
  if (signal) { if (signal.aborted) { try { own.abort(); } catch (e) {} } else { try { signal.addEventListener('abort', () => { try { own.abort(); } catch (e) {} }, { once: true }); } catch (e) {} } }
  let r;
  try {
    r = await fetch(window.apiUrl ? window.apiUrl(u) : u, { method: 'POST', signal: own.signal, headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) }, body: JSON.stringify(b) });
  } catch (e) {
    // الإيقاف من المستخدم يفضل AbortError زي ما هو؛ السقف الزمني بيوصل كـ AbortError برضه،
    // فبنفرّقهم بالوقت اللي فات.
    clearTimeout(tm);
    throw e;
  }
  clearTimeout(tm);
  const j = await r.json().catch(() => ({}));
  // A missing header is unknown, not zero: Number(null) is 0, which used to read as "no quota left".
  try { const hl = r.headers.get('X-Usage-Left'), hm = r.headers.get('X-Usage-Limit'); j.__left = hl == null ? NaN : Number(hl); j.__limit = hm == null ? NaN : Number(hm); } catch {}
  // Keep the status: a 413 from the platform has no JSON body, and "no text in the file" is the
  // wrong thing to tell someone whose upload was simply too large.
  j.__status = r.status;
  return j;
};

let abortCtl = null;
let sendAt = 0;
// المحادثة اللي مستنية رد دلوقتي: نقط الانتظار كانت بتظهر في أي محادثة تفتحها طول ما فيه رد شغال.
let busyChat = null;
// Every message and every attachment carries its own id, so a request can be bound to the exact
// message it answers and a late reply can never be painted over a newer one.
const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8));
const mid = m => (m && (m.id || (m.id = uid()))) || '';
// Messages stay in send order: time first, then id as the tie-breaker for same-millisecond sends.
const orderMsgs = list => list.slice().sort((a, b) => ((a.ts || 0) - (b.ts || 0)) || String(mid(a)).localeCompare(String(mid(b))));
let sendLock = false;
const SEND_PLANE = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M3.4 11.2 19.8 4.1c1-.4 1.9.5 1.5 1.5l-7.1 16.4c-.4 1-1.9 1-2.3 0l-2.3-5.6-5.6-2.3c-1-.4-1-1.9 0-2.3Z" fill="#fff"/></svg>';
const SEND_STOP = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" fill="#fff"/></svg>';
const setSendBtn = on => { const b = $('#send'); b.innerHTML = on ? SEND_STOP : SEND_PLANE; b.setAttribute('aria-label', on ? 'إيقاف' : 'إرسال'); b.classList.toggle('stop', on); };

// ---- usage note ---------------------------------------------------------------------
// The daily limit is not a chat message: it is a small line above the composer, fed by the real
// server counter (X-Usage-Left / X-Usage-Limit), and it only appears when it matters.
function usageNote(left, limit, blockedMsg) {
  try {
    let el = document.getElementById('usageNote');
    if (!el) {
      el = document.createElement('div'); el.id = 'usageNote'; el.className = 'usage-note'; el.hidden = true;
      const chip = document.getElementById('filechip');
      if (chip && chip.parentNode) chip.parentNode.insertBefore(el, chip.nextSibling);
      else { const f = document.getElementById('f'); if (f && f.parentNode) f.parentNode.insertBefore(el, f); }
    }
    if (blockedMsg) { el.hidden = false; el.classList.add('stop'); el.textContent = blockedMsg; return; }
    if (!Number.isFinite(left) || !Number.isFinite(limit) || limit <= 0) { el.hidden = true; return; }
    // حد الضيف صغير (25): التحذير لازم ييجي قبل الحيطة بـ5 رسائل مش 3 — محمد لو ضيف هيمسكه
    // الحد في نص مذاكرة. الحدود الكبيرة (500) تفضل 3 عشان ميبقاش تنبيه مزعج طول اليوم.
    if (left <= (limit <= 30 ? 5 : 3)) {
      el.hidden = false; el.classList.toggle('stop', left <= 0);
      const msg = left > 0 ? ('فاضل لك ' + arNum(left) + ' من ' + arNum(limit) + ' طلب النهاردة') : ('خلص حدك النهاردة (' + arNum(limit) + ' طلب). بيتجدد 2 صباحًا بتوقيت القاهرة.');
      // التنبيه كان نص لوحده: المستخدم بيعرف إن الحد قرّب يقفل ومفيش قدامه أي إجراء. بقى جنبه
      // زرار بيفتح شاشة الحساب الحقيقية (نفس مودال تسجيل الدخول) عشان يعمل حساب ويكمّل.
      if (el.dataset.msg !== msg || !el.querySelector('button')) {
        el.dataset.msg = msg;
        el.innerHTML = '';
        const tx = document.createElement('span'); tx.textContent = msg; el.appendChild(tx);
        const b = document.createElement('button');
        b.type = 'button'; b.id = 'usageSignup'; b.textContent = 'اعمل حساب مجاني';
        b.style.cssText = 'margin-inline-start:8px;background:var(--accent,#5F17F4);color:#fff;border:0;border-radius:999px;padding:4px 10px;font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap';
        b.onclick = function () { try { const m = document.getElementById('authModal'); if (m) m.hidden = false; } catch (e) {} };
        el.appendChild(b);
      }
    } else { el.hidden = true; if (el.dataset.msg) { el.dataset.msg = ''; el.innerHTML = ''; } }
  } catch {}
}
// When the daily counter is at zero the composer says so and the send button is disabled, instead
// of letting the visitor send a message that comes back refused.
function lockComposer(on, why) {
  try {
    const b = document.getElementById('send'), q = document.getElementById('q');
    if (b) { b.disabled = !!on; b.title = on ? (why || 'خلص الحد اليومي') : ''; b.classList.toggle('locked', !!on); }
    if (q) { q.readOnly = false; q.placeholder = on ? (why || 'خلص الحد اليومي') : (q.dataset.ph || q.placeholder); if (!on && !q.dataset.ph) q.dataset.ph = ''; }
    document.body.classList.toggle('limit-hit', !!on);
  } catch {}
}
// Paint whatever the last request recorded, so a visitor at zero sees the limit on first load.
function usageFromStore() {
  try {
    const u = JSON.parse(localStorage.usage || 'null');
    if (u && !(u.limit > 0)) { try { delete localStorage.usage; } catch {} return; }  // a stored 0/0 is a bad read, not a real limit
    if (u && Number.isFinite(u.left) && Number.isFinite(u.limit)) { usageNote(u.left, u.limit); lockComposer(u.left <= 0, u.left <= 0 ? 'خلص حدك النهاردة (' + u.limit + ' طلب). بيتجدد 2 صباحًا بتوقيت القاهرة.' : ''); }
  } catch {}
}
// The account's own number, from the per-user table (my_usage) through /api/usage: the line is right
// from the first load, before the first message of the day.
let usageAsked = 0;
async function usageFromAccount() {
  try {
    if (!window.authHdr) return;
    if (Date.now() - usageAsked < 60000) return;
    const h = await window.authHdr(); if (!h || !h.Authorization) return;
    usageAsked = Date.now();
    const r = await fetch(window.apiUrl ? window.apiUrl('/api/usage') : '/api/usage', { headers: h });
    const j = await r.json().catch(() => ({}));
    if (j && j.ok && j.signed && Number.isFinite(j.left) && Number.isFinite(j.limit) && j.limit > 0) window.__setUsage(j.left, j.limit);
  } catch {}
}
// One place that records the real server counter, so every request (text or image) paints it.
window.__setUsage = (left, limit) => {
  if (!Number.isFinite(left) || !Number.isFinite(limit) || limit <= 0) return;
  try { localStorage.usage = JSON.stringify({ left, limit, at: Date.now() }); } catch {}
  usageNote(left, limit);
  lockComposer(left <= 0, left <= 0 ? 'خلص حدك النهاردة (' + limit + ' طلب). بيتجدد 2 صباحًا بتوقيت القاهرة.' : '');
};

// What actually goes to /api/chat: the server only ever reads the last 20 messages,
// so sending the whole conversation was pure upload weight on long chats. Send the
// last 20 with a total character cap (newest message whole, older ones head+tail).
// The visible conversation itself is untouched.
function chatPayloadMessages(msgs) {
  const list = (msgs || []).filter(x => !x.img && x.content && !x.failed && !/^⏹ تم الإيقاف\.?$/.test(String(x.content).trim())).slice(-20);
  const caps = [8000, 4000, 3000, 2500, 2000, 1500, 1200, 1000];
  let remaining = 20000;
  const kept = new Array(list.length).fill(null);
  for (let rank = 0, i = list.length - 1; i >= 0; i--, rank++) {
    const alloc = Math.min(caps[rank] || 700, remaining);
    if (alloc < 250 && rank >= 3) break;
    if (alloc <= 0) break;
    let c = String(list[i].content);
    if (c.length > alloc) {
      const marker = '\n[…]\n';
      const room = Math.max(0, alloc - marker.length);
      const head = Math.ceil(room * 0.65);
      c = c.slice(0, head) + marker + c.slice(c.length - (room - head));
    }
    kept[i] = { role: list[i].role, content: c };
    remaining -= c.length;
  }
  return kept.filter(Boolean);
}

async function send(opts) {
  const noSearchOnce = !!window.__noSearchOnce; try { window.__noSearchOnce = false; } catch (e) {}
  let t = $('#q').value.trim();
  // An image or a document on its own is a valid message: "sometimes it doesn't send" was partly
  // the empty-text guard.
  if ((!t && !imageData && !fileText) || busy || sendLock) return;
  // الجهاز أوفلاين: بدل ما نستنى الطلب يفشل بعد ثواني، نقولها فورًا والنص بيفضل مكانه.
  if (navigator.onLine === false) { try { toastLite('مفيش نت — الرسالة ما اتبعتتش. النص لسه في خانة الكتابة.'); } catch (e) {} return; }
  // الملف لسه بيترفع: لو بعت دلوقتي، الرسالة بتروح من غير الملف وهو فاكر إنه معاها.
  if (uploading) { try { toastLite('الملف لسه بيترفع — استنى ثانية وأبعت.'); } catch (e) {} return; }
  if (!t) t = imageData ? 'إيه ده؟' : 'لخص الملف ده';
  sendLock = true; setTimeout(() => { sendLock = false; }, 400);   // a double tap sends once
  // The server keeps the first 8000 characters of a message; say so instead of cutting it silently.
  if (t.length > 8000) { t = t.slice(0, 8000); alert('الرسالة طويلة (أكثر من 8000 حرف)، فهبعت أول 8000 حرف. لو عندك نص أطول، ارفعه كملف من زر + وهقراه كله.'); }
  // The attachment belongs to THIS message from now on: it travels with the message, and the next
  // message never inherits it.
  const att = (opts && opts.att) || (imageData ? { id: uid(), name: fileName || 'image.jpg', data: imageData } : null);
  const doc = (opts && opts.doc) || (fileText ? { id: uid(), name: fileName || 'file', text: fileText } : null);
  // تعديل رسالة: السؤال والجواب الأصليان بيتشالوا هنا بس — لحظة الإرسال — مش عند الضغط على
  // «تعديل». كده «إلغاء التعديل» بيرجّع الأصل بالكامل، وإعادة تحميل الصفحة قبل الإرسال ما بتضيّعش حاجة.
  try {
    const pe = window.__pendingEdit;
    if (pe && pe.chatId === cur.id && Array.isArray(cur.msgs)) {
      const at = cur.msgs.findIndex(x => x && x.id === pe.id);
      if (at >= 0) {
        if (cur.msgs[at + 1] && cur.msgs[at + 1].role === 'assistant') cur.msgs.splice(at + 1, 1);
        cur.msgs.splice(at, 1);
      }
      window.__pendingEdit = null;
      if (window.__editChipHide) window.__editChipHide();
    }
  } catch (e) {}
  const userMsg = { id: uid(), role: 'user', content: t, ts: Date.now(), att: att || null, doc: doc || null, state: 'sending' };
  $('#q').value = ''; autosize(); try { if (cur) { cur.draft = ''; cur.att = null; } } catch (e) {}
  // 32 حرف كان بيقطع العنوان في نص الجملة، والبحث في العنوان كان بيضيع.
  // الرد بيلزم المحادثة اللي اتبعت فيها، مش المحادثة المفتوحة دلوقتي: لو غيّرت المحادثة وهو بيرد،
  // الرد القديم كان بيتقطع في نصه أو بيتحط في المحادثة التانية.
  const chatAtSend = cur;
  if (!chatAtSend.msgs.length) chatAtSend.title = t.slice(0, 80);
  chatAtSend.at = Date.now();
  chatAtSend.msgs.push(userMsg); busy = true; busyChat = chatAtSend.id; sendAt = Date.now(); setSendBtn(true); abortCtl = new AbortController();
  let lastChunk = 0, wd = 0, stalled = false;
  const reqId = uid(); chatAtSend.req = reqId;   // this conversation is now waiting on this request only
  forceBottom = true; render();
  // A photo the user attached plus a sentence that asks for a change is an EDIT, not a question
  // about the photo: it goes to the same endpoint with the picture, so the model changes the real
  // image instead of describing it. Everything else with a photo stays a normal chat analysis.
  const editImg = !!(imageData && editIntent(t));
  const useImg = !editImg && (imgOn || (!imageData && imgDetect(t)));
  try {
    if (!useImg && !editImg && !imageData && !(opts && opts.noTask) && window.taskDetect && window.taskDetect(t) && await window.taskStart(t)) { busy = false; abortCtl = null; setSendBtn(false); save(); render(); return; }
    if (useImg || editImg) {
      const body = { prompt: t };
      if (editImg) { try { body.image = await shrinkForEdit(imageData); } catch { body.image = imageData; } }
      // The stop button aborts abortCtl: pass its signal so the image request is really cancelled
      // (server sees the disconnect and cancels provider fetches), not just ignored on arrival.
      if (abortCtl.signal.aborted) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
      const r = await post('/api/image', body, abortCtl.signal);
      if (abortCtl.signal.aborted) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
      if (window.__setUsage) window.__setUsage(r.__left, r.__limit);
      let good = '';
      if (r.data) {
        good = await new Promise(ok => { const im = new Image(); im.onload = () => { const k = Math.min(1, 640 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.78)); }; im.onerror = () => ok(''); im.src = r.data; });
      }
      // Stopped while the picture was decoding: never paint it after the stop.
      if (abortCtl.signal.aborted) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
      for (const u of (good ? [] : (r.urls || (r.url ? [r.url] : [])))) {
        if (abortCtl.signal.aborted) break;
        good = await new Promise(ok => { const im = new Image(); const tm = setTimeout(() => { im.src = ''; ok(''); }, 45000); im.onload = () => { clearTimeout(tm); ok(u); }; im.onerror = () => { clearTimeout(tm); ok(''); }; im.src = u; });
        if (good) break;
      }
      chatAtSend.msgs.push(good ? { role: 'assistant', img: good } : { role: 'assistant', content: (userFacing(r.error) || 'تعذر توليد الصورة دلوقتي.') + ' الوصف لسه في خانة الكتابة — دوس إرسال تاني.', failed: true, imgFail: true });
      // الصورة المولّدة بتتحفظ في مكتبة مستقلة عن المحادثة: لو اتولدت في محادثة مؤقتة (مش
      // بتتحفظ) كانت بتختفي من «المكتبة» بعد التحديث (تقرير QA الجولة ٢، R2-01).
      try { if (good && window.__libAdd) window.__libAdd(good); } catch (e) {}
      // لما التوليد يفشل، الوصف كان بيضيع والمستخدم لازم يكتبه من أوله. بنرجّعه لخانة الكتابة
      // زي ما هو (والصورة الأصلية بتفضل موجودة لو كانت تعديل)، فالمحاولة التانية ضغطة واحدة.
      if (!good) { try { const qb = $('#q'); if (qb && !qb.value.trim()) { qb.value = t; autosize(); } } catch (e) {} }
      // An edit result becomes the picture the next instruction works on, so "وبعدين خليها ليل"
      // edits the picture you just got instead of starting again from the original.
      if (editImg && good) { imageData = good; fileName = 'نسخة معدّلة'; const c2 = $('#filechip'); if (c2) { c2.hidden = false; c2.innerHTML = 'نسخة معدّلة <button type="button">✕</button>'; c2.querySelector('button').onclick = () => { imageData = ''; c2.hidden = true; }; } }
      imgOn = false; if ($('#img')) $('#img').classList.remove('on'); // back to normal chat after one image
    } else {
      const m = { id: uid(), role: 'assistant', content: '', sources: [], wantsSources: (!!webOn || wantsSourcesAsk(userMsg.content)), ts: Date.now(), answers: userMsg.id, ...(noSearchOnce ? { webOffer: true } : {}) }; let started = false;
      // Only this message's own attachment is sent, and only once: an older image can never leak
      // into a newer question.
      // الشات لازم يبقى عارف مشاريع المستخدم: بنبعت ملخّص صغير (اسم + حالة) مع كل سؤال.
      let projBrief = [];
      try { if (window.projBrief) projBrief = await window.projBrief(); } catch (e) { projBrief = []; }
      const wantSearchNow = noSearchOnce ? false : (window.__forceWeb ? true : webOn);
      const res = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', { method: 'POST', signal: abortCtl.signal, headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) }, body: JSON.stringify({ messages: chatPayloadMessages(chatAtSend.msgs), useSearch: noSearchOnce ? false : (window.__forceWeb ? true : webOn), allSources: window.__forceWeb ? true : undefined, fileText: doc ? doc.text : '', image: att ? att.data : '', stream: true, memory: (memEnabled() && !(chatAtSend && chatAtSend.temp)) ? memGet() : [], projects: projBrief, ...(window.chatExtra ? window.chatExtra() : {}) }) });
      // Accepted: the message owns the image now, so the composer draft is cleared (and only if it
      // is still the same image the user picked).
      userMsg.state = 'sent';
      if (att) { if (imageData === att.data) { imageData = ''; fileName = ''; const fc = $('#filechip'); if (fc) fc.hidden = true; } }
      if (doc) { if (fileText === doc.text) { fileText = ''; const fc = $('#filechip'); if (fc) fc.hidden = true; } }
      // Real counter, straight from the server, on every reply.
      // Unknown stays unknown: if the server did not send the counters (fail-open), keep whatever we
      // had instead of turning a missing header into "limit reached".
      const hlH = res.headers.get('X-Usage-Left'), hmH = res.headers.get('X-Usage-Limit');
      const leftH = hlH == null ? NaN : Number(hlH), limH = hmH == null ? NaN : Number(hmH);
      if (Number.isFinite(leftH) && Number.isFinite(limH) && limH > 0) { try { localStorage.usage = JSON.stringify({ left: leftH, limit: limH, at: Date.now() }); } catch {} usageNote(leftH, limH); }
      if (res.status === 429) {
        // A blocked request is not an answer: keep it out of the conversation and say it once, quietly.
        const r = await res.json().catch(() => ({}));
        userMsg.state = 'failed';
        if (att) { imageData = att.data; fileName = att.name; }
        const why = userFacing(r.error || r.reply) || 'خلص حدك اليومي. جرب تاني بكرة.';
        usageNote(leftH, limH, why);
        lockComposer(true, why);
        // The refused message stays visible, but with a card under it that says why and what next.
        chatAtSend.msgs.splice(chatAtSend.msgs.indexOf(userMsg) + 1, 0, { id: uid(), role: 'assistant', limit: true, title: 'خلص الحد اليومي', content: why + ' مش هينفع أبعت رسالة تانية لحد ما الحد يتجدد.', ts: Date.now(), answers: userMsg.id });
        if (chatAtSend.req === reqId) chatAtSend.req = '';
        busy = false; busyChat = null; abortCtl = null; setSendBtn(false); save(); render();
        return;
      }
      if (/^application\/json/.test(res.headers.get('content-type') || '')) {
        const r = await res.json();
        const answered = () => chatAtSend.msgs.some(x => x && x.answers === userMsg.id);
        if (chatAtSend.req === reqId && !answered()) { const at = chatAtSend.msgs.indexOf(userMsg); chatAtSend.msgs.splice(at + 1, 0, { id: uid(), role: 'assistant', content: fixApology(r.reply || userFacing(r.error) || 'حصل خطأ، جرب تاني.', r.sources), sources: r.sources, checked: r.sourcesAll || [], ...(r.webOffer ? { webOffer: true } : {}), searched: !!webOn, wantsSources: (typeof r.wantsSources === 'boolean' ? (r.wantsSources || !!webOn) : (!!webOn || wantsSourcesAsk(userMsg.content))), ts: Date.now(), answers: userMsg.id }); }
      } else if (!res.body) {
        // خادم رجّع رد مش stream (بروكسي/صفحة خطأ): من غير الحاجز ده كان بيطلع TypeError
        // ويتقال «تعذر الاتصال» وهو متصل.
        if (!chatAtSend.msgs.some(x => x && x.answers === userMsg.id)) { const at = chatAtSend.msgs.indexOf(userMsg); if (at >= 0) chatAtSend.msgs.splice(at + 1, 0, { id: uid(), role: 'assistant', content: 'الخادم ردّ بشكل مش متوقع. جرّب تاني.', failed: true, ts: Date.now(), answers: userMsg.id }); userMsg.state = 'failed'; }
      } else {
        const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', err = '', sawEnd = false;
        // لو الـstream فتح وبعدها سكت (خادم واقف أو الشبكة اتجمّدت)، الرد كان بيفضل فاضي
        // وزر الإرسال عالق على «إيقاف» للأبد. حارس: 110 ثانية من غير أي بايت → إيقاف + رسالة.
        // 110 مش 45: سقف الخادم نفسه 100 ثانية للطلبات الطويلة، فالحارس لازم يكون بعده
        // عشان مايقطعش طلب سليم لسه شغال.
        lastChunk = Date.now();
        wd = setInterval(() => { if (Date.now() - lastChunk > 110000) { stalled = true; try { abortCtl && abortCtl.abort(); } catch (e) {} } }, 5000);
        // The reply keeps filling its own chat even while another chat is open; it only paints when
        // its own chat is the one on screen.
        const alive = () => chatAtSend.msgs.indexOf(userMsg) >= 0;
        // سقف ٨ ثواني: لو البحث عدّى ٨ ثواني من غير أول كلمة، بنبعت طلب تاني من غير بحث بالتوازي.
        // أول واحد يوصل بيكسب، والتاني بيتجاهل خالص — مفيش إلغاء ومفيش رسالة «الرد اتقطع».
        let superseded = false, capFired = false;
        const capT = wantSearchNow ? setTimeout(async () => {
          if (started || capFired) return;
          capFired = true;
          try {
            const r2 = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', {
              method: 'POST', headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) },
              body: JSON.stringify({ messages: chatPayloadMessages(chatAtSend.msgs), useSearch: false, stream: false, fileText: doc ? doc.text : '', image: att ? att.data : '', memory: (memEnabled() && !(chatAtSend && chatAtSend.temp)) ? memGet() : [], projects: projBrief })
            });
            const j2 = await r2.json().catch(() => ({}));
            if (!j2 || (!j2.reply && !j2.error)) return;
            // مابنستبدلش الطلب الأصلي غير لما الرد البديل يوصل فعلًا: لو الطلب التاني نفسه اتأخر،
            // الطلب الأصلي يفضل شغال بدل ما الشاشة تقف مستنية على الاتنين.
            superseded = true;
            m.content = j2.reply || 'مش عارف أجاوب على ده دلوقتي.';
            m.sources = j2.sources || [];
            m.webOffer = true;
            if (!started) { started = true; const at2 = chatAtSend.msgs.indexOf(userMsg); if (at2 >= 0) chatAtSend.msgs.splice(at2 + 1, 0, m); }
            try { render(); scrollDown($('#scroll')); } catch (e0) {}
          } catch (e0) {}
        }, 12000) : null;
        const showing = () => cur === chatAtSend && alive();
        const paint = () => {
          if (!alive()) return;
          if (!started) { started = true; const at = chatAtSend.msgs.indexOf(userMsg); chatAtSend.msgs.splice(at + 1, 0, m); }
          if (!showing()) return;
          const row = document.querySelector('#msgs .row[data-mid="' + m.id + '"]');
          const box2 = row && row.querySelector('.md');
          if (box2) box2.innerHTML = md(m.content); else render();
          scrollDown($('#scroll'));
        };
        while (true) {
          const { done, value } = await rd.read(); if (done) break; lastChunk = Date.now();
          buf += dec.decode(value, { stream: true }); let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue;
            let o; try { o = JSON.parse(line); } catch { continue; }
            if (superseded) {
              // الرد البديل ظهر قبل ما البحث يخلص: لو البحث رجّع مصادر بعدها، بنضيفها للرد الظاهر
              // بدل ما تضيع — المستخدم ميشوفش رد من غير مصادر وهو أصلًا بيدور.
              if (o.t === 'end' && o.sources && o.sources.length && !(m.sources || []).length) {
                m.sources = o.sources; m.checked = o.sourcesAll || [];
                try { render(); } catch (e0) {}
              }
              continue;
            }
            if (o.t === 'd') {
        if (!alive()) continue; if (m.isNote) { m.content = ''; m.isNote = false; } m.content += o.v; paint(); }
            else if (o.t === 'r') { if (!alive()) continue; m.content = ''; m.isNote = false; paint(); }   // the server is retrying: start the bubble clean
            // الخادم بيحاول تاني: نقولها للشخص بدل شاشة ساكتة، وأول ما ييجي نص حقيقي بنمسحها.
            else if (o.t === 'note') { if (!alive()) continue; m.content = '⏳ ' + String(o.v || ''); m.isNote = true; paint(); }
            else if (o.t === 'end') { sawEnd = true; m.sources = o.sources || []; m.checked = o.sourcesAll || []; if (o.webOffer) m.webOffer = true; if (typeof o.wantsSources === 'boolean') m.wantsSources = o.wantsSources || !!webOn; m.content = fixApology(m.content, m.sources); } else if (o.t === 'err') err = o.v;
          }
        }
        if (capT) { clearTimeout(capT); }
        if (wd) { clearInterval(wd); wd = 0; }
        m.searched = !!webOn;
        // لو الاتصال قفل قبل ما يوصل 'end'، النص اللي وصل ناقص — وكان بيتعرض كأنه رد كامل،
        // فالمستخدم ميعرفش إن في باقي ضاع. بنقولها على الرد نفسه.
        if (!sawEnd && !err && m.content && alive()) { m.content += '\n\n⚠️ الرد اتقطع قبل آخره — ابعت السؤال تاني لو محتاج الباقي.'; m.failed = true; }
        const already = chatAtSend.msgs.some(x => x && x.answers === userMsg.id);
        if (!m.content) { m.content = err || 'حصل خطأ، جرب تاني.'; m.failed = true; userMsg.state = 'failed'; if (!started && !already) { const at = chatAtSend.msgs.indexOf(userMsg); if (at >= 0) chatAtSend.msgs.splice(at + 1, 0, m); } }
        else if (!started && !already) { const at = chatAtSend.msgs.indexOf(userMsg); if (at >= 0) chatAtSend.msgs.splice(at + 1, 0, m); }
        if (ttsOn && m.content) { const u = new SpeechSynthesisUtterance(m.content.replace(/[`*#]/g, '')); u.lang = 'ar-EG'; speechSynthesis.speak(u); }
      }
    }
  } catch (e) {
    const at = chatAtSend.msgs.indexOf(userMsg);
    if (wd) { clearInterval(wd); wd = 0; }
    if (e.name === 'AbortError' && stalled) {
      // مش إيقاف من المستخدم: الخادم سكت. لازم تبان رسالة، مش «تم الإيقاف».
      userMsg.state = 'failed';
      const nx2 = at >= 0 ? chatAtSend.msgs[at + 1] : null;
      const why2 = 'الرد وقف في نصه — الخادم بطل يبعت. جرّب تاني.';
      if (nx2 && nx2.role === 'assistant') { if (!nx2.content) nx2.content = why2; else nx2.content += '\n\n⚠️ ' + why2; nx2.failed = true; }
      else if (at >= 0) chatAtSend.msgs.splice(at + 1, 0, { id: uid(), role: 'assistant', content: why2, failed: true, ts: Date.now(), answers: userMsg.id });
    }
    else if (e.name === 'AbortError') {
      userMsg.state = 'sent';
      const nx = at >= 0 ? chatAtSend.msgs[at + 1] : null;
      // الرد اللي اتوقف في نصه كان بيقعد كأنه رد كامل. بقى مكتوب عليه إنه متوقف.
      if (nx && nx.role === 'assistant' && !nx.content) chatAtSend.msgs.splice(at + 1, 1);
      else if (nx && nx.role === 'assistant') nx.stopped = true;
      else if (at >= 0) chatAtSend.msgs.splice(at + 1, 0, { id: uid(), role: 'assistant', content: '⏹ تم الإيقاف.', ts: Date.now(), answers: userMsg.id });
    }
    else { userMsg.state = 'failed'; if (!chatAtSend.msgs.some(x => x && x.answers === userMsg.id) && at >= 0) chatAtSend.msgs.splice(at + 1, 0, { id: uid(), role: 'assistant', content: 'تعذر الاتصال بالخادم، جرب تاني.', failed: true, ts: Date.now(), answers: userMsg.id }); }
  }
  if (chatAtSend.req === reqId) chatAtSend.req = '';   // this request is over; nothing else may paint into the chat
  busy = false; busyChat = null; abortCtl = null; setSendBtn(false); save(); render();
}
// On-screen keyboard: shrink the space under the composer by the real keyboard height, so the
// input and the last message are never hidden behind it (iOS and Android report it differently).
try {
  const vv = window.visualViewport;
  if (vv) {
    const apply = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      document.documentElement.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px');
      const s2 = document.getElementById('scroll');
      if (kb > 60 && s2) s2.scrollTop = s2.scrollHeight;
    };
    vv.addEventListener('resize', apply); vv.addEventListener('scroll', apply);
    document.getElementById('q')?.addEventListener('focus', () => setTimeout(apply, 250));
    document.getElementById('q')?.addEventListener('blur', () => setTimeout(() => { document.documentElement.style.setProperty('--kb', '0px'); }, 150));
  }
} catch {}
const autosize = () => { const q = $('#q'); q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 180) + 'px'; };
$('#q').oninput = autosize;
// مسودة مكتوبة ولسه مابعتتهاش كانت بتضيع لو قفلت التطبيق أو الصفحة اتحدّثت: كانت بتتحفظ بس لما
// تغيّر المحادثة. بقت بتتحفظ وهي بتتكتب (بعد وقفة قصيرة) عشان ترجع زي ما هي.
let draftTimer = 0;
$('#q').addEventListener('input', () => {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    try {
      if (!cur) return;
      const v = $('#q').value;
      if ((cur.draft || '') === v) return;
      cur.draft = v; save();
    } catch (e) {}
  }, 700);
});
window.addEventListener('beforeunload', () => { try { if (cur) cur.draft = $('#q').value; } catch (e) {} });
$('#q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) send(); } };
// A double tap on send used to abort the message it had just sent (the button becomes stop at
// once). Ignore stop taps for the first moment of a request; a real stop still works after that.
$('#f').onsubmit = e => { e.preventDefault(); if (busy) { if (Date.now() - sendAt > 900) abortCtl && abortCtl.abort(); return; } send(); };
$('#new').onclick = newChat;
const toggle = (id, get, set) => { $(id).onclick = () => { set(!get()); $(id).classList.toggle('on', get()); }; };
if (webOn && $('#web')) $('#web').classList.add('on');
// الزرار بيغيّر الحالة ويقفل قايمة «+» في نفس اللحظة، فالمستخدم مايشوفش أثر ويفتكر إنه ماعملش حاجة.
// شريحة صغيرة بتفضل ظاهرة طول ما البحث مفتوح، وبتقول «مقفول» لحظة ما يتقفل.
(function () {
  const pill = document.createElement('div');
  pill.id = 'webState';
  // كانت شريحة عايمة فوق المحتوى: بتقف على عنوان قسم في «مشاريعي» وعلى صف «اقتراحات» في المحادثة.
  // بقت جوه شريط الكتابة نفسها (بتاخد مكانها في السطر بدل ما تغطي حاجة) وبتختفي بعد ثانيتين.
  pill.style.cssText = 'display:none;align-items:center;white-space:nowrap;background:rgba(28,26,44,.95);color:#fff;font:11.5px system-ui,sans-serif;padding:5px 10px;border-radius:999px;border:1px solid rgba(156,134,255,.55);margin-inline-end:6px';
  const bar = document.querySelector('.bar');
  if (bar) bar.insertBefore(pill, bar.firstChild); else document.body.appendChild(pill);
  let hideT = 0;
  window.__webPill = function (on) {
    clearTimeout(hideT);
    pill.textContent = on ? '🔎 البحث على الإنترنت: مفتوح' : 'البحث على الإنترنت: مقفول';
    pill.style.display = 'inline-flex';
    hideT = setTimeout(function () { pill.style.display = 'none'; }, 2400);
  };
})();
toggle('#web', () => webOn, v => { webOn = v; try { localStorage.setItem('webOn', v ? '1' : '0'); } catch (e) {} try { window.__webPill(v); } catch (e) {} });
try { if (webOn) window.__webPill(true); } catch (e) {}
// الزرار معناه «مسموح تبحث»، والسيرفر هو اللي بيقرر يبحث فعلاً. بنعرّفه كسويتش للقارئ الآلي
// وبنوضّح لما يتقفل، عشان مايبقاش زرار غامض.
(function () {
  const b = $('#web'); if (!b) return;
  b.setAttribute('role', 'switch');
  const hint = document.createElement('span');
  hint.className = 'hint'; hint.id = 'webHint';
  b.insertAdjacentElement('afterend', hint);
  const sync = () => {
    b.setAttribute('aria-checked', webOn ? 'true' : 'false');
    b.title = webOn ? 'البحث على الإنترنت مفتوح' : 'البحث على الإنترنت مقفول';
    hint.textContent = webOn ? '' : 'البحث على الإنترنت مقفول';
  };
  b.addEventListener('click', sync);
  sync();
})(); toggle('#img', () => imgOn, v => imgOn = v);
// The read-aloud switch was lost on every reload because it only lived in memory.
try { ttsOn = (window.prefsGet ? !!window.prefsGet().ttsAuto : false); } catch {}
if (ttsOn && $('#tts')) $('#tts').classList.add('on');
toggle('#tts', () => ttsOn, v => { ttsOn = v; try { window.prefsSet && window.prefsSet('ttsAuto', v); } catch {} if (!v) speechSynthesis.cancel(); });

// لصق صورة (Ctrl+V) أو سحب ملف على الشاشة كان ميعملش أي حاجة: لازم تفتح زر + وتختار الملف.
// الاتنين بيدخلوا من نفس مسار زر + بالظبط، فكل الفحوصات (الحجم، الصيغة، شريط «بيترفع…») بتشتغل زي ما هي.
function attachFromFile(f) {
  if (!f) return false;
  try { const dt = new DataTransfer(); dt.items.add(f); $('#file').files = dt.files; $('#file').dispatchEvent(new Event('change')); return true; } catch (e) { return false; }
}
document.addEventListener('paste', e => {
  try {
    const cd = e.clipboardData; if (!cd) return;
    let f = null;
    if (cd.files && cd.files.length) f = cd.files[0];
    else if (cd.items) { for (const it of cd.items) { if (it.kind === 'file') { f = it.getAsFile(); if (f) break; } } }
    if (!f) return;                       // نص عادي: يلصقه زي ما هو
    if (attachFromFile(f)) e.preventDefault();
  } catch (err) {}
});
(() => {
  const zone = document.getElementById('scroll') || document.body;
  const on = () => { try { document.body.classList.add('dragging'); } catch (e) {} };
  const off = () => { try { document.body.classList.remove('dragging'); } catch (e) {} };
  document.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0) { e.preventDefault(); on(); } });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) off(); });
  document.addEventListener('drop', e => {
    try {
      const dt = e.dataTransfer; if (!dt) return;
      if (!dt.files || !dt.files.length) return;
      e.preventDefault(); off();
      attachFromFile(dt.files[0]);
    } catch (err) { off(); }
  });
})();
// صورة في الرسالة كانت بتتعرض صغيرة ومفيش طريقة تشوفها أكبر (لقطة شاشة مثلًا).
function imgLight(src) {
  let o = document.getElementById('imgLight');
  if (!o) {
    o = document.createElement('div'); o.id = 'imgLight';
    o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:14px;cursor:zoom-out';
    o.innerHTML = '<img alt="صورة مكبّرة" style="max-width:100%;max-height:100%;border-radius:12px;box-shadow:0 10px 44px rgba(0,0,0,.6)">';
    o.onclick = () => { try { o.remove(); } catch (e) {} };
    document.body.append(o);
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { try { o.remove(); } catch (e) {} } });
  }
  o.querySelector('img').src = src;
}
$('#cam').onchange = () => { const f = $('#cam').files[0]; if (!f) return; const dt = new DataTransfer(); dt.items.add(f); $('#file').files = dt.files; $('#file').dispatchEvent(new Event('change')); $('#cam').value = ''; };
$('#file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  // Some Android pickers (gallery / My Files) hand over a photo with an empty or generic MIME type: go by the extension too.
  const looksImg = /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name || '');
  if (looksImg) { try { imageData = await shrink(f); } catch (err) { alert('تعذر قراءة الصورة دي (غالبًا صيغة HEIC أو تالفة). جرب صورة JPG أو PNG، أو خد لقطة شاشة للصورة.'); e.target.value = ''; return; } fileName = f.name; const c = $('#filechip'); const fs = f.size >= 1048576 ? (f.size / 1048576).toFixed(1) + ' \u0645\u064a\u062c\u0627' : Math.max(1, Math.round(f.size / 1024)) + ' \u0643.\u0628'; c.hidden = false; c.innerHTML = `<i data-ic="image"></i> ${esc(f.name)} <span class="fz">${fs}</span> <button type="button">✕</button>`; if (window.fillIcons) window.fillIcons(c); c.querySelector('button').onclick = () => { imageData = ''; c.hidden = true; $('#file').value = ''; try { saveAtt(); } catch (e) {} }; e.target.value = ''; try { saveAtt(); } catch (e) {} return; }
  if (f.size > 2.8 * 1024 * 1024) { alert('الملف كبير (' + (f.size / 1048576).toFixed(1) + ' ميجا). الحد الأقصى حوالي 2.8 ميجا. جرب ملف أصغر أو قسّمه.'); e.target.value = ''; return; }
  const b64 = await new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result.split(',')[1]); x.readAsDataURL(f); });
  // حالة الرفع بتظهر على الشريط نفسه: بيترفع… → جاهز، ومعاها نوع الملف وحجمه.
  const chipEl = $('#filechip');
  const showChip = (state) => { if (!chipEl) return; chipEl.hidden = false; chipEl.innerHTML = state; };
    // الرفع كان ممكن يعلّق للأبد: الشريحة تفضل «بيترفع…» من غير زرار إلغاء ولا مهلة، والإرسال بعدها
    // يبعت النص من غير الملف وهو فاكر إن الملف معاه.
    showChip(`<i data-ic="clock"></i> ${esc(f.name)} <span class="fz">بيترفع…</span> <button type="button" aria-label="إلغاء الرفع">✕</button>`);
    let cancelled = false;
    try { const cb2 = chipEl && chipEl.querySelector('button'); if (cb2) cb2.onclick = () => { cancelled = true; try { chipEl.hidden = true; chipEl.innerHTML = ''; } catch (e) {} try { e.target.value = ''; } catch (e) {} }; } catch (e) {}
    uploading = true;
    let r; try {
      r = await Promise.race([
        post('/api/extract', { name: f.name, data: b64 }),
        new Promise(res => setTimeout(() => res({ error: 'الرفع خد وقت طويل — اتأكد من النت وجرب تاني.' }), 45000)),
      ]);
    } catch { r = { error: 'تعذر رفع الملف. اتأكد من النت وجرب تاني.' }; }
    uploading = false;
    if (cancelled) return;
  if (r.__status === 413) { if (chipEl) chipEl.hidden = true; alert('الملف كبير على الرفع (' + arNum((f.size / 1048576).toFixed(1)) + ' ميجا). جرّب ملف أصغر أو قسّمه على أكتر من ملف.'); e.target.value = ''; return; }
  if (r.error) { if (chipEl) chipEl.hidden = true; alert(userFacing(r.error) || 'تعذر رفع الملف. اتأكد من النت وحاول تاني.'); e.target.value = ''; return; }
  if (r.empty || !String(r.text || '').trim()) { if (chipEl) chipEl.hidden = true; alert(r.warning || 'مفيش نص يتقرى في الملف ده.'); e.target.value = ''; return; }
fileText = r.text; fileName = f.name;
  const c = $('#filechip'); const fs = f.size >= 1048576 ? (f.size / 1048576).toFixed(1) + ' \u0645\u064a\u062c\u0627' : Math.max(1, Math.round(f.size / 1024)) + ' \u0643.\u0628';
  const ty = /\.pdf$/i.test(f.name) ? 'PDF' : /\.docx$/i.test(f.name) ? 'DOCX' : /\.(txt|md|csv)$/i.test(f.name) ? 'نص' : 'ملف';
  c.hidden = false; // أيقونة الشريحة من مجموعة الأيقونات نفسها بدل إيموجي: الإيموجي كان بيطلع مربع فاضي على أجهزة ناقصة الخط.
  const ic = /^PDF$|^DOCX$/.test(ty) ? 'file' : 'note';
  c.innerHTML = `<i data-ic="${ic}"></i> ${esc(f.name)} <span class="fz">${ty} · ${fs} · جاهز</span> <button type="button">✕</button>`;
  if (window.fillIcons) window.fillIcons(c);
  c.querySelector('button').onclick = () => { fileText = ''; c.hidden = true; $('#file').value = ''; try { saveAtt(); } catch (e) {} };
  // لو الخانة فضلت شايلة نفس الملف، اختياره تاني مابيطلقش change والمستخدم يفتكر إن الرفع باظ.
  e.target.value = '';
  try { saveAtt(); } catch (e) {}
};
async function shrink(file) {
  let img;
  try { img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); }
  catch (e0) { if (!window.createImageBitmap) throw e0; img = await createImageBitmap(file); }
  const k = Math.min(1, 1024 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
// رسالة قصيرة تحت الشاشة من غير ما نعتمد على screens.js (اللي بيتحمّل متأخر).
function toastLite(msg) {
  try {
    var old = document.getElementById('tlite'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'tlite';
    d.setAttribute('role', 'status');
    d.style.cssText = 'pointer-events:none;position:fixed;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:2147483000;background:#221a3a;color:#EDE9FE;border:1px solid rgba(167,139,250,.45);border-radius:12px;padding:11px 14px;font:14px/1.6 system-ui,sans-serif;direction:rtl;box-shadow:0 10px 28px rgba(0,0,0,.45)';
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.remove(); }, 4500);
  } catch (e) {}
}
window.toastLite = toastLite;
// إعادة طلب صورة فشلت: نفس الوصف، ونفس الصورة الأصلية لو كانت تعديل. الشات العادي عنده
// «↻ حاول تاني»، والصورة مكانتش عندها حاجة، فكان لازم المستخدم يكتب الوصف من أوله.
window.__retryImage = function (prompt) {
  try {
    if (busy) return false;
    const t = String(prompt || '').trim();
    if (!t) return false;
    imgOn = true;
    const qb = $('#q'); if (qb) { qb.value = t; autosize(); }
    send();
    return true;
  } catch (e) { return false; }
};
// مفيش أي إشارة كانت بتقول للمستخدم إن النت قاطع: بيكتب سؤال طويل، يبعته، وبعد ثواني يطلع له
// «تعذر الاتصال بالخادم» وهو مش عارف إن السبب النت من الأول. شريط رفيع فوق بيقولها قبل ما يحاول.
(function () {
  function paint(on) {
    try {
      var b = document.getElementById('netbar');
      if (!on) { if (b) b.remove(); return; }
      if (b) return;
      b = document.createElement('div');
      b.id = 'netbar';
      b.setAttribute('role', 'status');
      b.textContent = 'مفيش نت — الرسائل مش هتوصل لحد ما الاتصال يرجع.';
      b.style.cssText = 'pointer-events:none;position:fixed;top:0;left:0;right:0;z-index:2147483001;background:#7f1d1d;color:#fff;font:13px/1.5 system-ui,sans-serif;text-align:center;padding:7px 10px;direction:rtl';
      document.body.appendChild(b);
    } catch (e) {}
  }
  function check() { paint(navigator.onLine === false); }
  window.addEventListener('online', check);
  window.addEventListener('offline', check);
  if (document.readyState === 'complete') check(); else window.addEventListener('load', check);
})();
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const micBtn = $('#micBtn'); if (micBtn && SR) { micBtn.hidden = false; micBtn.onclick = () => $('#mic').click(); }   // visible only where dictation really exists
$('#mic').onclick = () => {
  if (!SR) return alert('المتصفح لا يدعم الإدخال الصوتي، جرب Chrome');
  const r = new SR(); r.lang = 'ar-EG'; $('#mic').classList.add('on'); if (micBtn) micBtn.classList.add('on');
  // الكلام اللي اتكتب قبل المايك كان بيتمسح. بقى بيتضاف بعده، والإرسال زي ما هو.
  r.onresult = e => { const t2 = e.results[0][0].transcript || ''; const qb2 = $('#q'); const had = (qb2.value || '').trim(); qb2.value = (had ? had + ' ' : '') + t2; autosize(); send(); };
  r.onend = () => { $('#mic').classList.remove('on'); if (micBtn) micBtn.classList.remove('on'); };
  // قبل كده لو الإذن مرفوض أو مفيش مايك، الزرار كان بيرجع يطفي من غير أي كلمة.
  r.onerror = (ev) => {
    const code = (ev && ev.error) || '';
    const msg = (code === 'not-allowed' || code === 'service-not-allowed')
      ? 'المتصفح مش مسموح له بالمايك. اسمح بالوصول من إعدادات الموقع وجرب تاني.'
      : code === 'no-speech' ? 'مسمعتش صوت. اضغط المايك واتكلم تاني.'
      : code === 'audio-capture' ? 'مفيش مايك متاح على الجهاز ده.'
      : code === 'network' ? 'الإدخال الصوتي محتاج إنترنت، والاتصال مش راضي يشتغل.'
      : 'الإدخال الصوتي وقف' + (code ? ' (' + code + ')' : '') + '. جرب تاني.';
    toastLite(msg);
  };
  try { r.start(); } catch (e) { $('#mic').classList.remove('on'); if (micBtn) micBtn.classList.remove('on'); toastLite('مش قادر أبدأ الإدخال الصوتي على المتصفح ده.'); }
};
const chipBox = $('#chips'); if (chipBox) SUGGEST.forEach(s => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = mdPlain(s); b.onclick = () => { if (window.showView) showView('chat'); $('#q').value = s; if (/مع بحث/.test(s)) { webOn = true; $('#web').classList.add('on'); } send(); }; chipBox.append(b); });
chats.length ? (cur = chats.find(c => String(c.id) === String(localStorage.curId || '')) || chats[0]) : newChat(); render();
// التطبيق بيفتح على الصفحة الرئيسية دايمًا (طلب محمد): مفيش استرجاع تلقائي لآخر محادثة.
// المحادثة اللي كان فيها لسه محفوظة، وبتتفتح بضغطة من «محادثاتك» أو من كارت المحادثة في الرئيسية.
try { if (window.showView) window.showView('home'); } catch (e) {}
// استرجاع آخر شاشة بعد التحديث (R2-03) — بعد ما الواجهة تكون اتظبطت، وبهدوء لو فشلت.
setTimeout(function () { try { if (window.__restoreLastView) window.__restoreLastView(); } catch (e) {} }, 450);

// ---- memory (stored only in this browser; sent with chat requests only when enabled) ----
const memGet = () => { try { return JSON.parse(localStorage.mem || '[]'); } catch { return []; } };
const memSet = v => { localStorage.mem = JSON.stringify(v.slice(0, 20)); if (window.syncPush) window.syncPush(); };
const memEnabled = () => localStorage.memOn !== '0';
function memRender() {
  const l = $('#memList'); l.innerHTML = ''; $('#memOn').checked = memEnabled();
  const m = memGet();
  if (!m.length) l.innerHTML = '<p class="hint">لا توجد معلومات محفوظة.</p>';
  m.forEach((t, i) => {
    const d = document.createElement('div'); d.className = 'memitem';
    d.innerHTML = '<input maxlength="300"><button type="button" title="حذف">🗑</button>';
    const inp = d.querySelector('input'); inp.value = t;
    inp.onchange = () => { const a = memGet(); a[i] = inp.value.trim(); memSet(a.filter(Boolean)); memRender(); };
    d.querySelector('button').onclick = () => { const a = memGet(); a.splice(i, 1); memSet(a); memRender(); };
    l.append(d);
  });
}
$('#memBtn').onclick = () => { memRender(); $('#memModal').hidden = false; side(false); };
window.memRender = memRender;   // the answer sheet and the drawer open the same memory screen
$('#memClose').onclick = () => $('#memModal').hidden = true;
$('#memModal').onclick = e => { if (e.target.id === 'memModal') $('#memModal').hidden = true; };
$('#memOn').onchange = e => { localStorage.memOn = e.target.checked ? '1' : '0'; };
$('#memAdd').onclick = () => { const v = $('#memNew').value.trim(); if (!v) return; const a = memGet(); if (a.length >= 20) return alert('الحد الأقصى 20 معلومة'); a.push(v); memSet(a); $('#memNew').value = ''; memRender(); };
// confirm() بيتجاهله بعض المتصفحات وبيتحاصر في التصفح الآلي، فالزرار كان بيبقى ميت. خطوتين بدل نافذة.
$('#memClear').onclick = (ev) => {
  const b = (ev && ev.currentTarget) || $('#memClear');
  if (b.dataset.armed !== '1') {
    b.dataset.armed = '1'; b.textContent = 'متأكد؟ دوس تاني عشان تتمسح';
    setTimeout(() => { try { if (b.isConnected) { b.dataset.armed = ''; b.textContent = 'مسح كل الذاكرة'; } } catch (e) {} }, 5000);
    return;
  }
  b.dataset.armed = ''; b.textContent = 'مسح كل الذاكرة';
  memSet([]); memRender();
};

// Public surface for the optional feature files (reply actions, voice, chat organisation).
// They load after this file and every one of them is wrapped so a failure there cannot stop chat.
window.App = {
  chats: () => chats, setChats: v => { chats = v; }, cur: () => cur, setCur: c => { cur = c; },
  save, render, send, post, md, esc, memGet, memSet, memEnabled, newChat, openChat,
  whenLabel, chatAt, bubbleHTML, autosize, side, setBusy: v => { busy = v; }, isBusy: () => busy,
  // File attachment state, so the richer file card can live in its own file.
  getFile: () => ({ text: fileText, image: imageData, name: fileName }),
  setFile: o => { if ('text' in o) fileText = o.text; if ('image' in o) imageData = o.image; if ('name' in o) fileName = o.name; },
  shrink,
};

// ---- syntax highlighting (no libraries) ----
function hl(code, lang) {
  const KW = /^(?:function|return|const|let|var|if|else|for|while|do|break|continue|switch|case|default|new|class|extends|import|from|export|async|await|try|catch|finally|throw|typeof|in|of|def|elif|lambda|pass|None|True|False|and|or|not|is|with|as|print|null|undefined|true|false|this|public|private|static|void|int|string|float|double|bool|char)$/;
  const re = /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g;
  const lg = (lang || '').toLowerCase(); let out = '', last = 0, m;
  if (code.length > 20000) return esc(code);
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index)); last = re.lastIndex;
    const [t, com, str, num, id] = m;
    if (com) { if (com[0] === '#' && !/^(py|python|sh|bash|yaml|yml|rb|ruby)$/.test(lg)) out += esc(t); else out += `<span class="tk-c">${esc(t)}</span>`; }
    else if (str) out += `<span class="tk-s">${esc(t)}</span>`;
    else if (num) out += `<span class="tk-n">${esc(t)}</span>`;
    else if (id && KW.test(id)) out += `<span class="tk-k">${esc(t)}</span>`;
    else out += esc(t);
  }
  return out + esc(code.slice(last));
}
// ---- JS runner: sandboxed iframe (no access to the page, cookies or storage), 5 s limit ----
document.addEventListener('click', e => {
  const btn = e.target.closest && e.target.closest('.codeblock .run'); if (!btn) return;
  const cb = btn.closest('.codeblock'), out = cb.querySelector('.runout'), code = cb.querySelector('code').textContent;
  out.hidden = false; out.textContent = '⏳ جاري التشغيل...'; btn.disabled = true;
  const id = 'r' + Math.random().toString(36).slice(2); const lines = []; let done = false;
  const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts'); fr.style.display = 'none';
  const finish = msg => { if (done) return; done = true; window.removeEventListener('message', on); clearTimeout(tm); fr.remove(); btn.disabled = false; out.textContent = (lines.join('\n') + (msg ? '\n' + msg : '')).trim() || '(لا يوجد مخرجات)'; };
  const on = ev => { if (ev.source !== fr.contentWindow || !ev.data || ev.data.id !== id) return; if (ev.data.k === 'log') { lines.push(ev.data.v); if (lines.length > 200) lines.length = 200; } else finish(ev.data.k === 'err' ? '⚠️ خطأ: ' + ev.data.v : ''); };
  window.addEventListener('message', on);
  const tm = setTimeout(() => finish('⏹ توقف: تجاوز 5 ثواني'), 5000);
  const boot = `<script>const P=(k,v)=>parent.postMessage({id:${JSON.stringify(id)},k,v:String(v)},'*');const f=a=>typeof a==='string'?a:(()=>{try{return JSON.stringify(a)}catch(e){return String(a)}})();console.log=(...a)=>P('log',a.map(f).join(' '));console.error=console.warn=console.info=console.log;window.onerror=(m)=>{P('err',m);return true};window.onunhandledrejection=e=>P('err',e.reason);<\/script>`;
  const run = `<script>try{${code.replace(/<\/script/gi, '<\\/script')}\n}catch(e){P('err',e&&e.message||e)}P('done','')<\/script>`;
  fr.srcdoc = boot + run; document.body.appendChild(fr);
});

// Chat routes plain image requests to image generation automatically (the ð¨ button still works). No model call.
// Does the sentence ask for a change to the attached picture? "شيل الراجل من الصورة" is an edit;
// "إيه ده؟" is a question about it and must stay analysis. Only consulted when a photo is attached.
// الأوامر اللي بقت تتقرأ على إنها «عدّل الصورة» بقت كلمة كاملة، مش أي جزء من كلمة.
// «معدل» و«الجودة» و«اللون» و«حول» كانت بتتنطبق عليها الكلمات دي، فسؤال عن صورة
// («وضّح لي اللي في الصورة»، «إيه معدل النمو في الرسم ده؟») كان بيتبعت لمحرر الصور
// ويرجع صورة بدل إجابة. «وضّح» نفسها اتفصلت لأن معناها الأشهر في المصري «اشرح».
const EDIT_STEMS = ['عدل', 'غير', 'شيل', 'احذف', 'امسح', 'ازال', 'ضيف', 'اضف', 'حط', 'خلي', 'حسن', 'بدل', 'كبر', 'صغر', 'زود', 'قلل', 'قص', 'اقص', 'دمج', 'اطمس', 'احجب', 'بلور', 'رخم', 'اعملها'];
const arStem = w => String(w).replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
function editIntent(t) {
  const s = String(t || '').trim();
  if (!s || s.length > 400) return false;
  if (/^(ايه|إيه|اي|إي|هو|هي)\s+(ده|دي|دا)/.test(s)) return false;
  const stems = new Set(EDIT_STEMS.map(arStem));
  const words = arStem(s).split(/[^\u0621-\u064A]+/);
  for (let i = 0; i < words.length; i++) {
    const w = words[i]; if (!w) continue;
    const forms = [w, w.replace(/^(وال|بال|كال|فال|ال|و|ف|ب|ك|ل)/, '')];
    forms.slice().forEach(f => forms.push(f.replace(/(ها|هم|هن|ه|ي|لي|لنا|وني)$/, '')));
    if (forms.some(f => f.length >= 2 && stems.has(f))) return true;
    // «حوّل الصورة لرسمة» أمر تعديل، و«حول الصورة دي» حرف جر. الفرق إن بعدها حاجة مبدوءة بـ«لـ»
    // أو «إلى» في جملة مش سؤال.
    const lam = x => !!x && x.charAt(0) === 'ل' && !/^(لو|لكن|ليه|لسه|لم|لن|لما)$/.test(x);
    if (w === 'حول' && (lam(words[i + 1]) || lam(words[i + 2]))) return true;
  }
  return /\b(remove|delete|change|replace|edit|make it|add|turn|restyle|upscale|blur|crop|extend)\b/i.test(s);
}
// FLUX.2 [klein] refuses any input image 512px or larger, so the browser sends 500px on the long side.
async function shrinkForEdit(dataUrl) {
  const im = new Image(); im.src = dataUrl; await im.decode();
  const k = Math.min(1, 500 / Math.max(im.width, im.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92);
}

function imgDetect(t) {
  if (t.length > 400) return false;
  return /(^|\s)(ارسم|ارسمي|ارسملي|ارسم لي|صمم لي صورة|صممي صورة)(\s|$)/.test(t)
    || /(ابعت|ابعتلي|ابعث|ابعثلي|هات|هاتلي|جيب|جيبلي|اعمل|اعملي|اعمللي|سوي|سويلي|ولد|ولّد|أنشئ|انشئ|انشيء|صمم|عايز|عاوز|عايزة|أريد|اريد|محتاج|اطلب|ارغب)(\s+(لي|لى|ليا|لنا|منك))?\s+(صورة|صوره|صور|لوحة|لوحه|رسمة|رسمه|رسم)(?=\s|$|[،.!؟?])/.test(t)
    || /\b(draw|paint|sketch)\b.{3,}/i.test(t) && /^(please\s+)?(draw|paint|sketch)\b/i.test(t)
    || /\b(generate|create|make|produce)\s+(me\s+)?(an?\s+)?(image|picture|photo|illustration|drawing)\b/i.test(t)
    || /\b(send|give|show)\s+me\s+(an?\s+)?(image|picture|photo)\s+of\b/i.test(t);
}

// ---- composer "+" menu and greeting ----
(() => {
  const menu = $('#plusmenu'), plus = $('#plus');
  const set = open => { menu.hidden = !open; plus.setAttribute('aria-expanded', open); plus.classList.toggle('open', open); };
  plus.onclick = e => { e.stopPropagation(); set(menu.hidden); };
  document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('#plusmenu') && e.target !== plus) set(false); });
  ['#img', '#web', '#tts'].forEach(id => $(id).addEventListener('click', () => setTimeout(() => set(false), 150)));
  $('#file').addEventListener('click', () => setTimeout(() => set(false), 150)); $('#cam').addEventListener('click', () => setTimeout(() => set(false), 150));
  const ci = document.querySelector('.cin'), qq = $('#q');
  if (ci && qq) { const sync = () => ci.classList.toggle('typing', !!qq.value || document.activeElement === qq);
    qq.addEventListener('input', sync); qq.addEventListener('focus', sync); qq.addEventListener('blur', sync); sync(); }
  const hr = new Date().getHours(); const hello = hr < 5 ? 'سهران' : hr < 12 ? 'صباح الخير' : hr < 18 ? 'أهلاً' : 'مساء الخير';
  const nm = (() => { try { for (const x of JSON.parse(localStorage.mem || '[]')) { const m = String(x).match(/اسمي\s+([\u0600-\u06ffA-Za-z]+)/); if (m) return m[1]; } } catch {} return localStorage.userName || ''; })();
  const gEl = $('#greet'); if (gEl) gEl.textContent = nm ? `${hello} يا ${nm}، تحب نعمل إيه النهاردة؟` : `${hello}، تحب نعمل إيه النهاردة؟`;
})();

// home screen: category tabs + two suggestions each. Every suggestion just sends a normal chat message,
// so nothing here depends on a feature that does not exist.
const HOME_TABS = [
  { k: 'study', t: 'للدراسة', s: ['اشرحلي الذكاء الاصطناعي ببساطة', 'لخّص لي ملف PDF بعد ما أرفعه'] },
  { k: 'write', t: 'للكتابة', s: ['اكتب لي رسالة رسمية قصيرة لطلب إجازة', 'اكتب فقرة قصيرة عن أهمية القراءة'] },
  { k: 'code',  t: 'للبرمجة', s: ['اكتب كود بايثون لحساب المتوسط', 'اشرح لي الفرق بين list و tuple في بايثون'] },
  { k: 'life',  t: 'للحياة',  s: ['اقترح لي جدول يومي للمذاكرة والراحة', 'إيه أخبار الذكاء الاصطناعي النهاردة؟'] }
];
function renderHomeTabs(active) {
  const tabs = $('#homeTabs'), box = $('#homeChips'); if (!tabs || !box) return;
  const cur = HOME_TABS.find(x => x.k === active) || HOME_TABS[0];
  tabs.innerHTML = HOME_TABS.map(x => `<button type="button" role="tab" class="htab${x.k === cur.k ? ' on' : ''}" aria-selected="${x.k === cur.k}" data-k="${x.k}">${x.t}</button>`).join('');
  [...tabs.querySelectorAll('.htab')].forEach(b => { b.onclick = () => renderHomeTabs(b.dataset.k); });
  box.innerHTML = cur.s.map(s => `<button class="chip" type="button" data-q="${esc(mdPlain(s))}"><span>${esc(mdPlain(s))}</span><i aria-hidden="true">↖</i></button>`).join('');
  [...box.querySelectorAll('.chip')].forEach(b => {
    b.onclick = () => {
      const s = b.dataset.q || ''; if (!s) return;
      if (window.showView) showView('chat');
      const q = $('#q'); if (q) q.value = s;
      const f = $('#f');
      if (f && f.requestSubmit) f.requestSubmit(); else if (f) f.dispatchEvent(new Event('submit', { cancelable: true }));
    };
  });
}
renderHomeTabs('study');

// ── بحث جوه المحادثة المفتوحة ───────────────────────────────────────────────
// بيشتغل على الرسائل اللي معروضة على الشاشة، مفيش سيرفر ومفيش مفتاح.
// بيقبل العربي بأشكاله (صوره = صورة) وبيعدّ النتائج وبيتنقل بينها بأسهم فوق/تحت.
(function () {
  function nrm(x) {
    return String(x == null ? '' : x).toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/\s+/g, ' ').trim();
  }
  function rowText(r) {
    const b = r.querySelector('.bubble');
    if (!b) return '';
    const c = b.cloneNode(true);
    // النص اللي بيدوّر عليه لازم يبقى كلام الرسالة نفسها، مش «المصادر» و«وقفت الرد» و«نسخ»:
    // البحث عن كلمة كانت بيطلّع نتايج من العناوين اللي التطبيق نفسه بيكتبها.
    c.querySelectorAll('.actions, .codeblock .copy, button, .hint, .limitcard, .src').forEach(function (x) { x.remove(); });
    return c.textContent || '';
  }
  let rows = [], hits = [], at = -1, bar = null, input = null, countEl = null;

  // بيلوّن الكلمة نفسها جوه الفقاعة (مش بس بيعتّم الباقي).
  // بيمشي على نصوص الرسالة ويغلّف الكلمة المطابقة بـ<mark>، فمفيش innerHTML بيتغيّر
  // وأزرار النسخ/الإعادة بتفضل شغالة زي ما هي.
  function clearMarks() {
    document.querySelectorAll('#msgs mark.find-mark').forEach(function (mk) {
      const p = mk.parentNode; if (!p) return;
      p.replaceChild(document.createTextNode(mk.textContent), mk);
      try { p.normalize(); } catch (e) {}
    });
  }
  function markRow(r, qn) {
    const b = r.querySelector('.bubble'); if (!b) return;
    const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, null);
    const nodes = []; let n;
    while ((n = walker.nextNode())) {
      const p = n.parentNode;
      if (p && p.closest && p.closest('button, .actions, mark.find-mark')) continue;
      nodes.push(n);
    }
    nodes.forEach(function (node) {
      const raw = node.nodeValue || '';
      if (!raw.trim()) return;
      const parts = raw.split(/(\s+)/);
      let changed = false;
      for (let i = 0; i < parts.length; i++) {
        const tok = parts[i];
        if (!tok || /^\s+$/.test(tok)) continue;
        const tn = nrm(tok);
        if (!tn) continue;
        if (tn.indexOf(qn) >= 0) { parts[i] = { m: tok }; changed = true; }
        else if (qn.length >= 4 && tn.indexOf(qn.slice(0, qn.length - 1)) >= 0) { parts[i] = { m: tok }; changed = true; }
      }
      if (!changed) return;
      const frag = document.createDocumentFragment();
      parts.forEach(function (p2) {
        if (p2 && p2.m) { const mk = document.createElement('mark'); mk.className = 'find-mark'; mk.textContent = p2.m; frag.appendChild(mk); }
        else frag.appendChild(document.createTextNode(p2));
      });
      try { node.parentNode.replaceChild(frag, node); } catch (e) {}
    });
  }
  function paint() {
    const box = document.getElementById('msgs');
    if (!box) return;
    clearMarks();
    box.classList.toggle('find-on', !!(bar && !bar.hidden));
    rows.forEach(function (r) { r.classList.remove('find-dim', 'find-cur'); });
    if (!bar || bar.hidden) return;
    const q = nrm(input.value);
    if (!q) { hits = []; at = -1; countEl.textContent = '0/0'; return; }
    hits = rows.filter(function (r) { return nrm(rowText(r)).indexOf(q) >= 0; });
    rows.forEach(function (r) { if (hits.indexOf(r) < 0) r.classList.add('find-dim'); });
    if (!hits.length) { at = -1; countEl.textContent = '0/0'; return; }
    if (at < 0 || at >= hits.length) at = 0;
    countEl.textContent = (at + 1) + '/' + hits.length;
    hits.forEach(function (r) { r.classList.remove('find-cur'); });
    hits[at].classList.add('find-cur');
    hits.forEach(function (r) { markRow(r, q); });
  }
  function jump(step) {
    if (!hits.length) return;
    at = (at + step + hits.length) % hits.length;
    countEl.textContent = (at + 1) + '/' + hits.length;
    hits.forEach(function (r) { r.classList.remove('find-cur'); });
    hits[at].classList.add('find-cur');
    try { hits[at].scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { hits[at].scrollIntoView(); }
  }
  function close() {
    if (!bar) return;
    bar.hidden = true;
    input.value = '';
    at = -1; hits = [];
    paint();
  }
  function open() {
    if (!bar) return;
    bar.hidden = false;
    rows = Array.prototype.slice.call(document.querySelectorAll('#msgs .row'));
    paint();
    try { input.focus(); } catch (e) {}
  }
  function build() {
    const header = document.querySelector('header');
    if (!header || document.getElementById('chatFind')) return;
    const btn = document.createElement('button');
    btn.id = 'chatFind'; btn.type = 'button'; btn.className = 'hbtn';
    btn.setAttribute('aria-label', 'ابحث في المحادثة'); btn.title = 'ابحث في المحادثة';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></g></svg>';
    const before = document.getElementById('theme2');
    header.insertBefore(btn, before || null);
    bar = document.createElement('div');
    bar.id = 'findBar'; bar.hidden = true;
    bar.innerHTML = '<input id="findQ" type="text" placeholder="ابحث في المحادثة..." autocomplete="off" enterkeyhint="search" aria-label="ابحث في المحادثة">' +
      '<span id="findCount" aria-live="polite">0/0</span>' +
      '<button type="button" id="findUp" aria-label="النتيجة السابقة">&#9650;</button>' +
      '<button type="button" id="findDown" aria-label="النتيجة التالية">&#9660;</button>' +
      '<button type="button" id="findX" aria-label="إغلاق البحث">&#10005;</button>';
    header.parentNode.insertBefore(bar, header.nextSibling);
    input = bar.querySelector('#findQ'); countEl = bar.querySelector('#findCount');
    btn.onclick = function () { if (bar.hidden) open(); else close(); };
    bar.querySelector('#findX').onclick = close;
    bar.querySelector('#findUp').onclick = function () { jump(-1); };
    bar.querySelector('#findDown').onclick = function () { jump(1); };
    input.addEventListener('input', function () { at = -1; paint(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); jump(e.shiftKey ? -1 : 1); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    // أي إعادة رسم للمحادثة (رد جديد، تبديل محادثة) بتعيد حساب النتائج لو البحث مفتوح.
    const box = document.getElementById('msgs');
    if (box && window.MutationObserver) {
      new MutationObserver(function () {
        if (!bar || bar.hidden) return;
        rows = Array.prototype.slice.call(document.querySelectorAll('#msgs .row'));
        paint();   // مش بنصفّر النتيجة الحالية: كل جزء جديد في الرد كان بيرجّع البحث لأول نتيجة
      }).observe(box, { childList: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();

// ── بصمة النسخة + تنبيه «فيه تحديث» ────────────────────────────────────────
// المشكلة اللي بيحلها: لو المتصفح أو الـservice worker قدّمله نسخة قديمة، الشاشة بتبان
// سليمة تمامًا وهو مش عارف إن فيه بناء أحدث. التنبيه بيقارن بصمة البناء اللي شغالة
// بالبصمة اللي على السيرفر، وبيظهر بس لما يكون فيه فرق حقيقي.
(function () {
  function tokenFromSrc(src) {
    const m = String(src || '').match(/app\.js\?v=([0-9a-z]+)/i);
    return m ? m[1] : '';
  }
  function runningToken() {
    const s = document.querySelector('script[src*="app.js?v="]');
    return tokenFromSrc(s && s.getAttribute('src'));
  }
  function dismissedFor(tok) {
    try { return sessionStorage.getItem('updSkip') === tok; } catch (e) { return false; }
  }
  function bar() {
    let b = document.getElementById('updBar');
    if (b) return b;
    b = document.createElement('div');
    b.id = 'updBar';
    b.setAttribute('role', 'status');
    b.innerHTML = '<span>فيه تحديث جديد للتطبيق</span><button type="button" id="updGo">حدّث الصفحة</button><button type="button" id="updX" aria-label="إغلاق التنبيه">&#10005;</button>';
    const header = document.querySelector('header');
    const host = header && header.parentNode;
    if (host) host.insertBefore(b, header.nextSibling); else document.body.appendChild(b);
    b.querySelector('#updX').onclick = function () {
      try { sessionStorage.setItem('updSkip', b.dataset.tok || '1'); } catch (e) {}
      b.remove();
    };
    b.querySelector('#updGo').onclick = function () {
      // بنطلب من الـservice worker يحدّث نفسه الأول، وبعدين بنعمل reload،
      // عشان الضغط ما يرجّعوش لنفس النسخة المخزّنة.
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
          navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update && r.update(); }).catch(function () {}).then(function () { location.reload(); });
          return;
        }
      } catch (e) {}
      location.reload();
    };
    return b;
  }
  function show(tok) {
    if (!tok || dismissedFor(tok)) return;
    if (document.getElementById('updBar2')) return; // الشريط الداخلي بيغطي الحالة دي
    const b = bar();
    b.dataset.tok = tok;
    b.hidden = false;
  }
  function check() {
    const mine = runningToken();
    if (!mine) return;
    fetch(location.pathname + '?_upd=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        const theirs = tokenFromSrc(html);
        if (theirs && theirs !== mine) show(theirs);
      })
      .catch(function () {});
  }
  function stamp() {
    const box = document.querySelector('#setModal .modal-box') || document.getElementById('setModal');
    if (!box || document.getElementById('buildRow')) return;
    const tok = runningToken() || '—';
    const row = document.createElement('button');
    row.id = 'buildRow'; row.type = 'button'; row.className = 'ghost';
    row.title = 'اضغط لنسخ رقم النسخة';
    row.innerHTML = 'النسخة: <b style="direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums">' + tok + '</b>';
    row.onclick = async function () {
      let ok = true;
      try { await navigator.clipboard.writeText(tok); } catch (e) { ok = false; }
      row.textContent = ok ? 'تم نسخ رقم النسخة' : 'مقدرتش أنسخ — رقم النسخة: ' + tok;
      setTimeout(function () { row.innerHTML = 'النسخة: <b style="direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums">' + tok + '</b>'; }, 1800);
    };
    const clear = document.getElementById('clrChats');
    if (clear && clear.parentNode === box) box.insertBefore(row, clear); else box.appendChild(row);
  }
  function init() {
    try { window.__updCheck = check; } catch (e) {}
    try { stamp(); } catch (e) {}
    setTimeout(check, 3500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
    window.addEventListener('focus', check);
    try { if (window.MutationObserver) new MutationObserver(stamp).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// ── تنبيه: المحادثات محلية لما مش مسجل دخول ────────────────────────────────
// من غير الحساب، المحادثات محفوظة في المتصفح بس؛ مسح بيانات المتصفح بيمسحها.
// سطر واحد، بيتقفل بضغطة، ومش بيرجع تاني بعد ما يتقفل.
(function () {
  function signedIn() {
    try { return !!localStorage.dataOwner; } catch (e) { return false; }
  }
  // التنبيه بيتقفل للجلسة الواحدة بس: قبل كده كان localStorage، يعني أول قفل = مفيش تنبيه تاني
  // أبدًا، والمستخدم اللي مسح بيانات المتصفح كان بيضيع شغله وهو فاكر إنه محفوظ.
  function dismissed() {
    try { return sessionStorage.localNote === '1'; } catch (e) { return false; }
  }
  function hasChats() {
    try {
      const v = JSON.parse(localStorage.chats || '[]');
      return Array.isArray(v) && v.some(function (c) { return c && (c.msgs || []).length; });
    } catch (e) { return false; }
  }
  function show() {
    if (signedIn() || dismissed() || document.getElementById('localNote')) return true;
    if (!hasChats()) return false;
    const n = document.createElement('div');
    n.id = 'localNote';
    n.setAttribute('role', 'status');
    n.innerHTML = '<span>انت بتستخدم كضيف — محادثاتك متخزنة على الجهاز ده بس. اعمل حساب مجاني ومتضيعش.</span>' +
      '<button type="button" id="localNoteGo">اعمل حساب مجاني</button>' +
      '<button type="button" id="localNoteX" aria-label="إغلاق التنبيه">&#10005;</button>';
    const h = document.querySelector('header');
    const host = h && h.parentNode;
    if (host) host.insertBefore(n, h.nextSibling); else document.body.appendChild(n);
    n.querySelector('#localNoteX').onclick = function () {
      try { sessionStorage.localNote = '1'; } catch (e) {}
      n.remove();
    };
    var go = n.querySelector('#localNoteGo');
    if (go) go.onclick = function () { try { var m = document.getElementById('authModal'); if (m) m.hidden = false; } catch (e) {} };
    return true;
  }
  let tries = 0;
  function tick() {
    if (show()) return;
    if (++tries < 8) setTimeout(tick, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(tick, 1200); });
  else setTimeout(tick, 1200);
})();
// لو الصفحة اتحدّثت أو التطبيق اتقفل والرد لسه مابوصلش، الرسالة كانت تفضل كأنها مبعوتة عادي، من غير
// جواب ومن غير أي زرار «إعادة»، فالمستخدم يفتكر إن الرد ضاع منه ومش عارف يعمل إيه. بنعلّمها إنها اتقطعت.
(function markCutReplies() {
  try {
    let changed = false;
    (chats || []).forEach(c => {
      const msgs = (c && c.msgs) || [];
      const hits = [];
      msgs.forEach((m, i) => { if (m && m.role === 'user' && m.state === 'sending') hits.push(i); });
      for (let k = hits.length - 1; k >= 0; k--) {
        const i = hits[k], m = msgs[i], nx = msgs[i + 1];
        if (nx && nx.role === 'assistant' && nx.answers === m.id) { m.state = 'sent'; changed = true; continue; }
        m.state = 'failed';
        msgs.splice(i + 1, 0, { id: uid(), role: 'assistant', content: 'الرد اتقطع لأن الصفحة اتقفلت أو اتحدّثت قبل ما يخلص. دوس «إعادة» تحت السؤال أو ابعته تاني.', failed: true, ts: Date.now(), answers: m.id });
        changed = true;
      }
    });
    if (changed) save();
  } catch (e) {}
})();
// إشارة إن الملف اشتغل لآخره. index.html بيقراها عشان يعرف لو الصفحة طلعت ميّتة.
window.__appBooted = 1;
