// New tools, one screen, one file. Each tool is a small screen built from the same pieces the rest
// of the app uses (vhead, pbox, genbtn, ghost, hint, facts), so nothing here looks like a second
// product. Everything that can run in the browser runs there: no new serverless function, because
// the plan allows only 12 of them.
(function () {
  const $ = (s) => document.querySelector(s);
  const mk = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true;
      } catch (e2) { return false; }
    }
  };
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };

  // نفس /api/chat بس على مسار البث: النص بيظهر وهو بيتكتب، فمفيش «مربع فاضي وزرار عالق»
  // لما التوليد يطول، ومفيش 504 بياكل الرد. بيرجّع {reply, sources, checked} زي الرد العادي.
  const streamChat = async (body, onText) => {
    const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
    const url = window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat';
    const r = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify(Object.assign({}, body, { stream: true })) });
    const ct = String(r.headers.get('content-type') || '');
    const looksJson = ct.indexOf('json') >= 0 && ct.indexOf('ndjson') < 0;
    if (looksJson) {
      // رد عادي (خطأ قبل البث، أو سيرفر قديم): بنقراه بدل ما نعلّق الواجهة.
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.reply) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
      if (onText) onText(String(j.reply));
      return { reply: String(j.reply), sources: j.sources || [], checked: j.sourcesAll || [] };
    }
    // أي content-type تاني (أو ناقص) بيتقرا كبث، ولو طلع JSON عادي بنفكّه كـJSON.
    // ده بيخلي العميل يفهم الشكلين مهما كان البروكسي أو النسخة اللي في الكاش.
    const rd = r.body.getReader(), dec = new TextDecoder();
    let buf = '', full = '', err = '', sources = [], checked = [];
    for (;;) {
      const step = await rd.read();
      if (step.done) break;
      buf += dec.decode(step.value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let o = null; try { o = JSON.parse(line); } catch (e) { continue; }
        if (o.t === 'd') { full += o.v; if (onText) onText(full); }
        else if (o.t === 'r') { full = ''; if (onText) onText(''); }
        else if (o.t === 'err') err = o.v;
        else if (o.t === 'end') { sources = o.sources || []; checked = o.sourcesAll || []; }
      }
    }
    if (!full.trim()) {
      // مكانش بث: يمكن رد JSON عادي على هيئة نص.
      const t = buf.trim();
      if (t) {
        try {
          const j = JSON.parse(t);
          if (j && j.reply) { if (onText) onText(String(j.reply)); return { reply: String(j.reply), sources: j.sources || [], checked: j.sourcesAll || [] }; }
          if (j && j.error) throw new Error(j.error);
        } catch (e) { if (e && e.message && !/JSON/i.test(e.message)) throw e; }
      }
      if (err) throw new Error(err);
    }
    return { reply: full.trim(), sources: sources, checked: checked };
  };

  // الأحداث اللي بتحصل في المتصفح (ملخص، اختبارات) لازم تدخل نفس سجل النشاط بتاع السيرفر،
  // وإلا «مركز النشاط» يفضل فاضي رغم إن الشغل اتعمل.
  const logEvent = async (kind, text) => {
    let pid = null;
    try { pid = localStorage.projLast || null; } catch (e) {}
    if (!pid || !text) return;
    try {
      const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
      await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', {
        method: 'POST', headers: h,
        body: JSON.stringify({ action: 'logEvent', id: pid, kind: kind, text: String(text).slice(0, 160) }),
      });
    } catch (e) {}
  };

  const TITLES = {
    qr: ['مولّد QR', '▦'],
    sum: ['الملخص الذكي', '📝'],
    content: ['استوديو المحتوى', '✍️'],
    agents: ['الوكلاء المتخصصون', '🤖'],
    tests: ['الاختبارات الآلية', '🧪'],
    editor: ['محرر الأكواد', '⌨️'],
  };

  // الأيقونة اللي في هيدر الأداة كانت إيموجي؛ على أجهزة كتير بتطلع مربع فاضي. بقت أيقونة SVG من مجموعة التطبيق.
  const EMOJI_IC = {
    '\u25A6': 'grid', '\u{1F4DD}': 'note', '\u270D\uFE0F': 'note', '\u{1F916}': 'agent', '\u{1F9EA}': 'clipboard',
    '\u2328\uFE0F': 'code', '\u{1F5D3}\uFE0F': 'clock', '\u{1F5D3}': 'clock', '\u{1F9EE}': 'chart', '\u{1F5E3}\uFE0F': 'speaker',
    '\u{1F5D2}\uFE0F': 'note', '\u{1F5D2}': 'note', '\u{1F578}\uFE0F': 'web', '\u{1F50C}': 'pulse', '\u{1F50A}': 'speaker',
    '\u{1F501}': 'sparkle', '\u{1F4D6}': 'note', '\u{1F4CA}': 'chart', '\u{1F4C5}': 'clock', '\u{1F3E6}': 'briefcase',
    '\u{1F3AC}': 'film', '\u{1F3A4}': 'speaker', '\u{1F5E3}': 'speaker', '\u{1F382}': 'heart', '\u{1F319}': 'clock', '\u{1F310}': 'web', '\u{1F30D}': 'web',
    '\uFF05': 'chart', '\u2726': 'sparkle', '\u270E': 'note', '\u270D': 'note', '\u2696\uFE0F': 'shield',
    '\u25B6': 'film', '\u2442': 'code', '\u23F3': 'clock', '\u221A': 'chart', '\u2211': 'chart', '\u21C4': 'pulse'
  };

  const TOOLS = {};

  // ---- 1) مختبر الأفكار ---------------------------------------------------------------------
  // A real model call through the existing chat route: no new endpoint, and the answer is parsed
  // into cards the user can copy, not dumped as one wall of text.

  function parseIdeas(text) {
    const out = [];
    const lines = String(text || '').split('\n').map((l) => l.replace(/[*_#]/g, '').trim()).filter(Boolean);
    let cur = null;
    lines.forEach(function (l) {
      const m = l.match(/^(?:\d+|[٠-٩]+)\s*[).\-:]?\s*(?:الاسم\s*[:：]\s*)?(.*)$/);
      if (/^(?:\d+|[٠-٩]+)\s*[).\-]/.test(l)) {
        if (cur) out.push(cur);
        cur = { name: (m ? m[1] : l).replace(/^الاسم\s*[:：]\s*/, '').slice(0, 120), problem: '', step: '' };
        return;
      }
      if (!cur) return;
      if (/^المشكلة\s*[:：]/.test(l)) cur.problem = l.replace(/^المشكلة\s*[:：]\s*/, '').slice(0, 300);
      else if (/^(أول خطوة|اول خطوة)\s*[:：]/.test(l)) cur.step = l.replace(/^(أول خطوة|اول خطوة)\s*[:：]\s*/, '').slice(0, 300);
      else if (/^الاسم\s*[:：]/.test(l)) cur.name = l.replace(/^الاسم\s*[:：]\s*/, '').slice(0, 120);
    });
    if (cur) out.push(cur);
    return out.filter((c) => c.name).slice(0, 5);
  }

  // ---- 2) استوديو الألوان -------------------------------------------------------------------
  // All in the browser: pick a colour, get usable shades, matching colours and a real contrast
  // check against white and black text. No service, no key, nothing to go down.
  const hex2rgb = (h) => {
    let x = String(h || '').trim().replace('#', '');
    if (x.length === 3) x = x.split('').map((c) => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(x)) return null;
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
  };
  const rgb2hex = (r) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const mix = (rgb, target, amount) => rgb.map((v, i) => v + (target[i] - v) * amount);
  const lum = (rgb) => {
    const a = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  };
  const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const rgb2hsl = (rgb) => {
    const [r, g, b] = rgb.map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    const l = (mx + mn) / 2;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    return [h, s, l];
  };
  const hsl2rgb = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let rgb;
    if (h < 60) rgb = [c, x, 0]; else if (h < 120) rgb = [x, c, 0]; else if (h < 180) rgb = [0, c, x];
    else if (h < 240) rgb = [0, x, c]; else if (h < 300) rgb = [x, 0, c]; else rgb = [c, 0, x];
    return rgb.map((v) => (v + m) * 255);
  };
  const swatch = (hex, label) => '<button type="button" class="sw" data-hex="' + hex + '">' +
    '<span class="sw-c" style="background:' + hex + '"></span><b>' + hex + '</b><small>' + esc(label || '') + '</small></button>';


  // حد النص المعلن لمولّد QR: كود واحد مقروء بيشيل لحد كده، وفوقه بنقول للمستخدم بدل القص الصامت.
  const QRLIM = 800;

  // ---- 3) مولّد QR --------------------------------------------------------------------------
  // The encoder is vendored (MIT, Kazuhiko Arase) and runs here: the text never leaves the device.
  TOOLS.qr = {
    body: function () {
      return '<div class="pbox"><b>النص أو الرابط</b><textarea id="qrText" rows="3" placeholder="https://example.com أو أي نص"></textarea>' +
        // عدّاد وحد معلن: قبل كده النص الطويل كان بيتقص بصمت (تقرير QA الجولة ٢، R2-08).
        '<div id="qrCount" class="hint" style="margin-top:6px">0 / ' + QRLIM + ' حرف</div></div>' +
        '<div class="sty-h">الحجم</div><div class="filerow" id="qrSize">' +
        '<button type="button" class="ghost on" data-sz="256">256</button><button type="button" class="ghost" data-sz="512">512</button><button type="button" class="ghost" data-sz="1024">1024</button></div>' +
        '<button type="button" id="qrGo" class="genbtn">▦ ولّد الكود</button><div id="qrMsg" class="hint"></div>' +
        '<div id="qrBox" hidden><div class="qrw"><canvas id="qrCv" width="256" height="256"></canvas></div>' +
        '<button type="button" id="qrDl" class="ghost">نزّل الصورة (PNG)</button></div>';
    },
    bind: function () {
      let size = 256;
      const row = $('#qrSize');
      if (row) row.querySelectorAll('button').forEach((b) => {
        b.onclick = function () {
          size = Number(b.dataset.sz) || 256;
          row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        };
      });
      const go = $('#qrGo');
      if (!go) return;
      // حد واضح للنص: المولّد مش بيعرف يشيل أكتر من كده في كود واحد مقروء، وبنقولها للمستخدم
      // قبل ما يضغط بدل ما الكود يتولّد لنص مقصوص.
      const cnt = $('#qrCount');
      const updCount = function () {
        const t = $('#qrText'); if (!cnt || !t) return;
        const n = (t.value || '').length;
        cnt.textContent = n + ' / ' + QRLIM + ' حرف';
        const over = n > QRLIM;
        cnt.style.color = over ? '#f87171' : '';
        cnt.textContent += over ? ' — أطول من الحد، قصّره عشان الكود يبقى مقروء.' : '';
        go.disabled = over;
      };
      const qt = $('#qrText');
      if (qt) { qt.addEventListener('input', updCount); updCount(); }
      go.onclick = function () {
        const text = ($('#qrText').value || '').trim();
        const cv = $('#qrCv');
        const box = $('#qrBox');
        if (!text) { say('#qrMsg', 'اكتب النص أو الرابط الأول.'); box.hidden = true; return; }
        if (text.length > QRLIM) { say('#qrMsg', 'النص أطول من الحد (' + QRLIM + ' حرف) — قصّره وجرب تاني.'); box.hidden = true; return; }
        // المكتبة بقت تتحمّل عند الحاجة: أول ضغطة بتجيبها وبعدها بتولّد عادي.
        if (typeof window.qrcode !== 'function') {
          const load = window.loadQr ? window.loadQr() : Promise.reject(new Error('qr'));
          say('#qrMsg', 'بنجهّز المولّد…');
          go.disabled = true;
          load.then(function () { go.disabled = false; go.click(); }, function () {
            go.disabled = false;
            box.hidden = true;
            say('#qrMsg', 'المولّد مش راضي يتحمّل — اتأكد من النت وجرّب تاني.');
          });
          return;
        }
        try {
          const qr = window.qrcode(0, 'M');
          qr.addData(text);
          qr.make();
          const n = qr.getModuleCount();
          const quiet = 4;
          const total = n + quiet * 2;
          const px = Math.max(2, Math.floor(size / total));
          const dim = px * total;
          cv.width = dim; cv.height = dim;
          const ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, dim, dim);
          ctx.fillStyle = '#000';
          for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * px, (r + quiet) * px, px, px);
          box.hidden = false;
          say('#qrMsg', n + '×' + n + ' وحدة · ' + dim + ' بكسل');
        } catch (e) {
          say('#qrMsg', 'النص طويل أوي على كود واحد. قصّره وجرب تاني.');
          box.hidden = true;
        }
      };
      const dl = $('#qrDl');
      if (dl) dl.onclick = function () {
        const cv = $('#qrCv');
        if (!cv || !cv.width) return;
        cv.toBlob(function (blob) {
          if (!blob) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'qr-' + Date.now() + '.png';
          document.body.append(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        }, 'image/png');
      };
    },
  };

  // ---- 4) منسّق الأكواد ---------------------------------------------------------------------
  // JSON is done properly (parse + rebuild, so it either formats or says what is wrong). JS, CSS and
  // HTML get a real re-indent, and the screen says plainly that it is an indenter, not a full
  // formatter: pretending otherwise would be the shell of a tool.

  // A simple, predictable re-indent: enough to read a paste, and honest about its limits.
  function indentCode(src, kind) {
    const text = String(src).replace(/\r\n/g, '\n');
    if (kind === 'css') {
      let out = '', depth = 0;
      text.split(/([{}])/).forEach(function (part) {
        const t = part.trim();
        if (t === '}') depth = Math.max(0, depth - 1);
        if (t) out += '  '.repeat(depth) + t + '\n';
        if (t === '{') depth++;
      });
      return out.replace(/\n{2,}/g, '\n').trim();
    }
    if (kind === 'html') {
      let depth = 0;
      return text.replace(/>\s*</g, '>\n<').split('\n').map(function (line) {
        const t = line.trim();
        if (!t) return '';
        if (/^<\//.test(t)) depth = Math.max(0, depth - 1);
        const s = '  '.repeat(depth) + t;
        if (/^<[^!?/][^>]*[^/]>$/.test(t) && !/<\//.test(t)) depth++;
        return s;
      }).filter(Boolean).join('\n');
    }
    // JS: indent by braces, keep strings untouched by only looking at the line ends.
    let depth = 0;
    return text.split('\n').map(function (line) {
      const t = line.trim();
      if (!t) return '';
      const startsClose = /^[}\])]/.test(t);
      if (startsClose) depth = Math.max(0, depth - 1);
      const s = '  '.repeat(depth) + t;
      const opens = (t.match(/[{[(]/g) || []).length;
      const closes = (t.match(/[}\])]/g) || []).length;
      depth = Math.max(0, depth + opens - closes + (startsClose ? 1 : 0));
      return s;
    }).filter(Boolean).join('\n');
  }

  function minifyCode(src, kind) {
    const text = String(src).replace(/\r\n/g, '\n');
    if (kind === 'css') return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*([{}:;,])\s*/g, '$1').replace(/;}/g, '}').trim();
    if (kind === 'html') return text.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    // JS: a careful strip that keeps line breaks, because dropping them breaks return statements.
    return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.replace(/\s{2,}/g, ' ')).join('\n');
  }

  // ---- 5) مكتبة الأكواد ---------------------------------------------------------------------
  // بتتحفظ على حساب المستخدم (مشروع مخفي حالته 'library' + ملف .builder/snippets.json)، فبتظهر على
  // أي جهاز يدخل منه. النسخة المحلية بتفضل ككاش لو النت قطع، والرسالة بتقول بالظبط إيه اللي حصل.
  const SNIP_KEY = 'snips';
  const snipLocal = () => { try { const v = JSON.parse(localStorage[SNIP_KEY] || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const snipLocalSave = (list) => { try { localStorage[SNIP_KEY] = JSON.stringify(list.slice(0, 300)); } catch (e) {} };

  // ---- 6) الملخص الذكي ----------------------------------------------------------------------
  // One model call through the chat route, with the length chosen in the screen. The text never goes
  // anywhere else: no file upload, no new endpoint.
  TOOLS.sum = {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="smIn" rows="9" placeholder="الصق النص أو المقال اللي عايز تلخّصه"></textarea></div>' +
        '<div class="sty-h">الطول</div><div class="filerow" id="smLen">' +
        '<button type="button" class="ghost" data-n="3">3 نقاط</button><button type="button" class="ghost on" data-n="5">5 نقاط</button><button type="button" class="ghost" data-n="8">8 نقاط</button></div>' +
        '<button type="button" id="smGo" class="genbtn">لخّص</button><div id="smMsg" class="hint"></div>' +
        '<div class="pbox" id="smBox" hidden><b>الملخص</b><textarea id="smOut" rows="10" readonly></textarea>' +
        '<div class="filerow"><button type="button" id="smCopy" class="ghost">انسخ الملخص</button></div></div>';
    },
    bind: function () {
      let n = 5;
      const row = $('#smLen');
      if (row) row.querySelectorAll('button').forEach((b) => {
        b.onclick = function () { n = Number(b.dataset.n) || 5; row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
      });
      const go = $('#smGo');
      if (!go) return;
      go.onclick = async function () {
        const text = ($('#smIn').value || '').trim();
        const box = $('#smBox');
        if (text.length < 40) { say('#smMsg', 'النص قصير أوي على تلخيص — الصق فقرة على الأقل.'); box.hidden = true; return; }
        go.disabled = true;
        say('#smMsg', 'بلخّص...');
        const wd = 0;
        // عدّاد ثواني بدل «بلخّص...» الساكنة، ورسالة خلاص بعد ما يخلص بدل سطر فاضي.
        const t0 = Date.now();
        let streaming = false;
        const tick = setInterval(function () {
          if (streaming) return;
          say('#smMsg', 'بجهّز الملخص… ' + Math.round((Date.now() - t0) / 1000) + 'ث');
        }, 1000);
        box.hidden = true;
        const prompt = 'لخّص النص ده في ' + n + ' نقاط قصيرة وواضحة بالعربي.\n' +
          'قواعد: كل نقطة سطر واحد يبدأ بـ«- »، من غير مقدمة ولا خاتمة ولا كلام عن نفسك، وممنوع تخترع أي معلومة مش موجودة في النص. لو النص فيه أرقام أو أسماء مهمة اذكرها في النقطة بتاعتها.\n\nالنص:\n' + text.slice(0, 6000);
        try {
          // بث: المربع بيفتح من أول سطر بدل ما يفضل فاضي ١٥ ثانية.
          const res = await streamChat({ messages: [{ role: 'user', content: prompt }], tool: true }, function (t) {
            if (!t) return;
            box.hidden = false;
            $('#smOut').value = t;
            if (!streaming) { streaming = true; clearInterval(tick); }
            say('#smMsg', 'بيكتب…');
          });
          const text2 = String(res.reply || '').trim();
          if (!text2) { box.hidden = true; say('#smMsg', 'الرد رجع فاضي، جرّب تاني.'); return; }
          $('#smOut').value = text2;
          box.hidden = false;
          say('#smMsg', 'الملخص جاهز — ' + Math.round((Date.now() - t0) / 1000) + 'ث.');
          logEvent('summary', 'اتولّد ملخص من ' + n + ' نقاط (' + text2.length + ' حرف)');
        } catch (e) {
          box.hidden = true;
          // سبب واضح من السيرفر (زي الحد اليومي) أهم من «جرب تاني».
          // أي رسالة إنجليزي خام (Failed to fetch) بتتحول لعربي مفهوم عن طريق arErr.
          say('#smMsg', window.arErr(e, 'مش قادر ألخّص دلوقتي — جرّب تاني.'));
        } finally { clearTimeout(wd); clearInterval(tick); go.disabled = false; }
      };
      const cp = $('#smCopy');
      if (cp) cp.onclick = async function () { say('#smMsg', (await copy($('#smOut').value)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
    },
  };

  // ---- 7) استوديو المحتوى -------------------------------------------------------------------
  // One model call, one screen: pick the format and the tone, write the topic, get text you can copy.
  TOOLS.content = {
    body: function () {
      return '<div class="hint">اكتب موضوعك، واختار الشكل (لينكدإن أو تغريدة أو كابشن)، والأداة تكتبهولك جاهز.</div>' +
      '<div class="sty-h">الشكل</div><div class="filerow" id="cnKind">' +
        '<button type="button" class="ghost on" data-k="linkedin">لينكدإن</button>' +
        '<button type="button" class="ghost" data-k="tweet">تغريدة</button>' +
        '<button type="button" class="ghost" data-k="caption">كابشن</button>' +
        '<button type="button" class="ghost" data-k="email">إيميل</button></div>' +
        '<div class="sty-h">النبرة</div><div class="filerow" id="cnTone">' +
        '<button type="button" class="ghost on" data-t="ودّي">ودّي</button>' +
        '<button type="button" class="ghost" data-t="رسمي">رسمي</button>' +
        '<button type="button" class="ghost" data-t="تسويقي">تسويقي</button></div>' +
        '<div class="pbox"><b>الموضوع</b><textarea id="cnTopic" rows="4" placeholder="مثال: إطلاق ميزة جديدة في تطبيق إدارة المشاريع"></textarea></div>' +
        '<button type="button" id="cnGo" class="genbtn">اكتب</button><div id="cnMsg" class="hint"></div>' +
        '<div class="pbox" id="cnBox" hidden><b>النص</b><textarea id="cnOut" rows="12" readonly></textarea>' +
        '<div class="filerow"><button type="button" id="cnCopy" class="ghost">انسخ</button></div></div>';
    },
    bind: function () {
      let kind = 'linkedin', tone = 'ودّي';
      const k = $('#cnKind'), t = $('#cnTone');
      if (k) k.querySelectorAll('button').forEach((b) => { b.onclick = function () { kind = b.dataset.k; k.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; });
      if (t) t.querySelectorAll('button').forEach((b) => { b.onclick = function () { tone = b.dataset.t; t.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; });
      const rules = {
        linkedin: 'منشور لينكدإن: 4 إلى 6 سطور قصيرة، أول سطر يشد، وفي الآخر سؤال أو دعوة للتعليق. من غير هاشتاجات كتير (2 بالكتير). النص لازم يكون 4 لـ6 سطور كاملة ومن 300 لـ500 حرف — سطر واحد يبقى ناقص',
        tweet: 'تغريدة واحدة: أقل من 280 حرف، جملة قوية، من غير مقدمات. لازم تكون ٦٠ حرف على الأقل.',
        caption: 'كابشن إنستجرام: 2 إلى 3 سطور قصيرة + 5 هاشتاجات مناسبة. الطول ٩٠ حرف على الأقل.',
        email: 'إيميل قصير: سطر موضوع في الأول يبدأ بـ«الموضوع:»، وبعده 3 فقرات قصيرة، وبعدها توقيع بسيط. الطول ٢٢٠ حرف على الأقل.',
      };
      const go = $('#cnGo');
      if (!go) return;
      go.onclick = async function () {
        const topic = ($('#cnTopic').value || '').trim();
        const box = $('#cnBox');
        if (!topic) { say('#cnMsg', 'اكتب الموضوع الأول.'); box.hidden = true; return; }
        go.disabled = true;
        say('#cnMsg', 'بكتب...');
        const wd = setTimeout(function () { say('#cnMsg', 'السيرفر لسه بيجهّز الرد…'); }, 12000);
        box.hidden = true;
        const prompt = 'اكتب ' + rules[kind] + '\nالنبرة: ' + tone + '.\nالموضوع: ' + topic +
          '\nاكتب بالعربي المصري الواضح، من غير حشو ولا كلام عن نفسك، ومن غير أي شرح قبل النص أو بعده. متخترعش أرقام أو أسماء مش موجودة في الموضوع.';
        try {
          // بث بدل محاولتين ورا بعض: النص بيظهر وهو بيتكتب، ومفيش زرار عالق لو التوليد طال.
          const res = await streamChat({ messages: [{ role: 'user', content: prompt }], tool: true }, function (t) {
            if (!t) return;
            box.hidden = false;
            $('#cnOut').value = t;
            say('#cnMsg', 'بيكتب…');
          });
          let text = String(res.reply || '').trim();
          // الطول المطلوب جزء من الطلب: لو الرد رجع أقصر من الشكل المطلوب بنعيد مرة واحدة
          // بدل ما نعرض على المستخدم نص ناقص ونقول تم.
          const MIN = { linkedin: 200, tweet: 60, caption: 90, email: 220 };
          if (text && text.length < (MIN[kind] || 120)) {
            say('#cnMsg', 'بيكتب نسخة كاملة…');
            try {
              const r2 = await streamChat({ messages: [{ role: 'user', content: prompt + '\n\nالنسخة اللي قبل كده طلعت قصيرة (' + text.length + ' حرف). اكتب النسخة الكاملة بالطول المطلوب من غير أي اختصار.' }], tool: true }, function (t2) {
                if (!t2) return;
                box.hidden = false;
                $('#cnOut').value = t2;
              });
              const t2s = String(r2.reply || '').trim();
              if (t2s.length > text.length) text = t2s;
            } catch (e) {}
          }
          if (!text) { box.hidden = true; say('#cnMsg', 'الرد رجع فاضي، جرّب تاني.'); return; }
          $('#cnOut').value = text;
          box.hidden = false;
          say('#cnMsg', text.length < (MIN[kind] || 120) ? 'النص طلع أقصر من المطلوب — زوّد تفاصيل الموضوع واضغط «اكتب» تاني.' : '');
        } catch (e) {
          box.hidden = true;
          say('#cnMsg', window.arErr(e, 'مش قادر أكتب دلوقتي — جرّب تاني.'));
        } finally { clearTimeout(wd); go.disabled = false; }
      };
      const cp = $('#cnCopy');
      if (cp) cp.onclick = async function () { say('#cnMsg', (await copy($('#cnOut').value)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
    },
  };

  // ---- 8) الوكلاء المتخصصون ------------------------------------------------------------------
  // كل وكيل بيشغّل أداة حقيقية على ملفات المشروع (نفس الأدوات اللي في التبويبات التانية) وبيسجّل
  // نتيجته في لوحة المشروع. الوكيل اللي محتاج موديل مكتوب عليه كده بصراحة بدل ما يطلع كلام عام.
  const AGENTS = [
    { k: 'pm', n: 'مدير المشروع', ic: 'folder', d: 'بيلاقي TODO وروابط مكسورة وفحوصات فاشلة في المشروع ويحوّلها مهام في اللوحة.' },
    { k: 'research', n: 'وكيل البحث', ic: 'web', d: 'اكتب موضوع وهو يدوّر عليه ويرجّعلك موجز منظّم بمصادره — نفس مسار «مساعد البحث».' },
    { k: 'arch', n: 'المعماري', ic: 'grid', d: 'بيقرا ملفات المشروع ويطلع الطبقات والفجوات.' },
    { k: 'design', n: 'المصمم', ic: 'sparkle', d: 'بيقيس تباين الألوان في design/tokens.json.' },
    { k: 'dev', n: 'المطوّر', ic: 'code', d: 'بيصلّح الأخطاء اللي ليها حل واحد صح وبيكتبها في الملفات.' },
    { k: 'db', n: 'قاعدة البيانات', ic: 'memory', d: 'جداول المشروع وأعمدتها وعدد صفوفها من القاعدة نفسها.' },
    { k: 'tester', n: 'المختبر', ic: 'clipboard', d: 'بيفحص الملفات: JSON وJS وCSS وHTML والروابط المحلية.' },
    { k: 'security', n: 'الأمان', ic: 'shield', d: 'أسرار مكتوبة في الكود، eval، innerHTML بمتغير، وروابط http.' },
    { k: 'perf', n: 'الأداء', ic: 'pulse', d: 'أحجام الملفات والصور والملفات الخارجية والستايل المباشر.' },
    { k: 'reviewer', n: 'المراجع', ic: 'clipboard', d: 'تقييم جودة على بنود مقاسة من الملفات.' },
  ];
  // عدّاد مهام لكل وكيل: بيتزوّد لما الوكيل يخلص مهمة فعلية (مش رقم متخيّل).
  function agRuns(k) { try { return Number(localStorage.getItem('agRuns_' + k)) || 0; } catch (e) { return 0; } }
  function agBump(k) {
    try { localStorage.setItem('agRuns_' + k, String(agRuns(k) + 1)); } catch (e) {}
    const el = document.querySelector('[data-count="' + k + '"]');
    if (el) el.textContent = String(agRuns(k));
  }
  window.agBump = agBump;
  TOOLS.agents = {
    body: function () {
      return '<div class="nx-sub">فريق وكلاء — كل وكيل بيشتغل على آخر مشروع فتحته</div>' +
        // كارت وكيل زي المرجع: أيقونة في مربع، اسم ودور، وحالة — والزرار جواه.
        // سطر عدد الوكلاء زي الكارت المرجعي (عدد حقيقي من قائمة الوكلاء نفسها).
        '<div class="nx-sub" style="margin-top:-4px;font-weight:700;color:#e9d5ff">' + AGENTS.length + ' وكلاء · كلهم متاحين دلوقتي</div>' +
        '<div id="agList">' + AGENTS.map((r) => '<div class="nx-agent-card" style="flex-direction:column;align-items:stretch;gap:10px">' +
          '<div class="nx-row"><div class="ava"><i data-ic="' + r.ic + '"></i></div>' +
          '<div class="nx-grow"><b>' + esc(r.n) + '</b><span class="role">' + esc(r.d) + '</span></div>' +
          '<div class="tasks"><b class="agcount" data-count="' + r.k + '">0</b><span>مهمة</span></div></div><div>' +
          (['dev', 'tester', 'reviewer'].indexOf(r.k) >= 0
            ? '<div class="hint">وكيل متعدد الخطوات: يفحص ← يقترح التغييرات ← توافق ← ينفّذ ← يعيد الفحص.</div>' +
              '<button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="scan">① افحص المشروع</button>' +
              '<div id="agMs-' + r.k + '-plan"></div>' +
              '<div id="agMs-' + r.k + '-act" hidden><button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="apply">② موافقة وتنفيذ</button> ' +
              '<button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="cancel">إلغاء</button></div>' +
              '<button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="recheck" hidden>③ إعادة الفحص</button>' +
              '<div id="agMs-' + r.k + '-out"></div>'
            : (r.k === 'research'
              ? '<input id="agRsTopic" placeholder="موضوع البحث" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px" />' +
                '<button type="button" class="genbtn" data-rs="1">ابحث دلوقتي</button>'
              : '<button type="button" class="genbtn" data-r="' + r.k + '">شغّله على المشروع</button>')) +
          '</div><div class="hint" id="agm-' + r.k + '"></div><div id="ago-' + r.k + '"></div></div>').join('') + '</div>';
    },
    bind: function () {
      const api = async (payload) => {
        const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
        const r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload) });
        return { status: r.status, body: await r.json().catch(() => ({})) };
      };
      document.querySelectorAll('#agList [data-count]').forEach(function (el) {
        el.textContent = String(agRuns(el.getAttribute('data-count')));
      });
      // وكيل البحث: نفس مسار «مساعد البحث» بالظبط (نفس /api/chat ونفس البحث) من كارت الوكلاء.
      const rsBtn = document.querySelector('#agList [data-rs]');
      if (rsBtn) rsBtn.onclick = async function () {
        const inp = document.querySelector('#agRsTopic');
        const topic = inp ? String(inp.value || '').trim() : '';
        const out = document.querySelector('#ago-research');
        if (topic.length < 3) { if (out) out.innerHTML = ''; say('#agm-research', 'اكتب موضوع البحث الأول.'); return; }
        rsBtn.disabled = true;
        say('#agm-research', 'بيدوّر…');
        const q = 'اعمل موجز بحث منظّم عن: ' + topic + '\nابدأ بالموجز مباشرة من غير ترحيب ولا مقدمة، بعناوين قصيرة. اذكر [1] [2] جوه الكلام لكل مصدر تستخدمه. ممنوع تمامًا تذكر أي جهة أو نسبة أو رقم منسوب لمصدر لو مفيش لينك حقيقي، ولو مفيش مصادر حقيقية متكتبش قسم مصادر خالص.';
        try {
          const r = await streamChat({ messages: [{ role: 'user', content: q }], useSearch: true, allSources: true }, function (t) {
            if (out && t) out.innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.85">' + esc(t) + '</div>';
            say('#agm-research', 'بيكتب الموجز…');
          });
          const srcs = (r.sources || []).filter(function (s) { return s && /^https?:\/\//i.test(String(s.url || '')); });
          // علامات الماركداون بتتشال هنا (مفيش رندر ماركداون في كارت الوكيل)، وقسم «المصادر» بيتقطع
          // لو مفيش لينك حقيقي — نفس قاعدة «مساعد البحث»: مفيش قسم مصادر فاضي ولا مصادر متخيّلة.
          const plain = function (t) {
            return String(t || '')
              .replace(/^\s{0,3}#{1,6}\s*/gm, '')
              .replace(/\*\*(.+?)\*\*/g, '$1')
              .replace(/`([^`]+)`/g, '$1')
              .replace(/^\s*[-*]\s+/gm, '• ')
              .replace(/\n{3,}/g, '\n\n')
              .trim();
          };
          let body = plain(r.reply);
          if (!srcs.length) {
            const cut = body.search(/\n\s*\**\s*المصادر\s*\**\s*:?\s*\n/);
            if (cut > 40) body = body.slice(0, cut).trim();
          }
          if (out) out.innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.85">' + esc(body) + '</div>' +
            (srcs.length ? '<div style="margin-top:8px">' + srcs.map(function (s, i) {
              return '<div style="margin:4px 0;font-size:12px">[' + (i + 1) + '] <a href="' + esc(s.url) + '" target="_blank" rel="noopener" style="color:#a78bfa;word-break:break-all">' + esc(s.title || s.url) + '</a></div>';
            }).join('') + '</div>' : '');
          agBump('research');
          say('#agm-research', srcs.length ? 'خلص — ' + srcs.length + ' مصدر.' : 'خلص — مفيش مصادر حقيقية للموضوع ده، الموجز ده من معرفة النموذج مش من بحث.');
        } catch (e) {
          if (out) out.innerHTML = '';
          say('#agm-research', window.arErr ? window.arErr(e) : 'مش قادر أدوّر دلوقتي.');
        } finally { rsBtn.disabled = false; }
      };
      document.querySelectorAll('#agList [data-r]').forEach((b) => {
        b.onclick = async function () {
          let pid = null;
          try { pid = localStorage.projLast || null; } catch (e) {}
          const msg = document.getElementById('agm-' + b.dataset.r);
          const out = document.getElementById('ago-' + b.dataset.r);
          if (!pid) { if (msg) msg.textContent = 'افتح مشروع الأول من «مشاريعي».'; return; }
          b.disabled = true;
          if (msg) msg.textContent = 'بيشتغل على ملفات المشروع...';
          if (out) out.innerHTML = '';
          let r;
          try { r = await api({ action: 'agentRun', id: pid, role: b.dataset.r }); }
          catch (e) { b.disabled = false; if (msg) msg.textContent = 'مش قادر أوصل للسيرفر.'; return; }
          b.disabled = false;
          const v = r.body || {};
          if (!v.ok) { if (msg) msg.textContent = v.why || v.error || 'الوكيل مش قادر يشتغل دلوقتي.'; return; }
          if (msg) msg.textContent = 'خلص: ' + (v.title || '');
          agBump(b.dataset.r);
          if (out) {
            out.innerHTML = '';
            (v.lines || []).forEach((t) => {
              const d = document.createElement('div');
              d.className = 'hint';
              d.textContent = t;
              out.appendChild(d);
            });
          }
        };
      });

      // ---- وكلاء متعددو الخطوات: فحص ← اقتراح ← موافقة ← تنفيذ ← إعادة فحص ----
      // نفس المحرك للتلاتة: الفحص بيرجع من الوكيل نفسه (dev/tester/reviewer)،
      // والتنفيذ دايمًا من محرك الإصلاح الواحد، وإعادة الفحص بترجع للوكيل الأصلي.
      ['dev', 'tester', 'reviewer'].forEach(function (role) {
        const scanBtn = document.querySelector('#agList [data-ms="' + role + '"][data-msact="scan"]');
        if (!scanBtn) return;
        const plan = document.getElementById('agMs-' + role + '-plan');
        const act = document.getElementById('agMs-' + role + '-act');
        const out = document.getElementById('agMs-' + role + '-out');
        const re = document.querySelector('#agList [data-ms="' + role + '"][data-msact="recheck"]');
        const cancel = document.querySelector('#agList [data-ms="' + role + '"][data-msact="cancel"]');
        const applyBtn = document.querySelector('#agList [data-ms="' + role + '"][data-msact="apply"]');
        const msg = document.getElementById('agm-' + role);
        const row = (host, txt) => {
          if (!host) return;
          const d = document.createElement('div');
          d.className = 'hint';
          d.textContent = txt;
          host.appendChild(d);
        };
        const pidNow = () => { try { return localStorage.projLast || null; } catch (e) { return null; } };

        const scan = async function () {
          const pid = pidNow();
          if (!pid) { if (msg) msg.textContent = 'افتح مشروع الأول من «مشاريعي».'; return; }
          scanBtn.disabled = true;
          if (msg) msg.textContent = 'بيفحص ملفات المشروع...';
          if (plan) plan.innerHTML = '';
          if (out) out.innerHTML = '';
          if (act) act.hidden = true;
          let r;
          try { r = await api({ action: 'agentRun', id: pid, role: role, dry: true }); }
          catch (e) { scanBtn.disabled = false; if (msg) msg.textContent = 'مش قادر أوصل للسيرفر.'; return; }
          scanBtn.disabled = false;
          const v = r.body || {};
          if (!v.ok) { if (msg) msg.textContent = v.why || v.error || 'الفحص مش راجع بنتيجة.'; return; }
          if (msg) msg.textContent = v.title || 'خلص الفحص';
          (v.lines || []).forEach((t) => row(plan, t));
          const props = v.propose || [];
          if (props.length) {
            row(plan, 'التغييرات المقترحة (' + props.length + ' ملف) — مش متكتبة لسه:');
            props.forEach((f) => row(plan, '  ' + f.path + (f.isNew ? ' (ملف جديد)' : '') + ' · ' + f.linesBefore + ' → ' + f.linesAfter + ' سطر'));
            if (act) act.hidden = false;
          } else {
            row(plan, v.honest || 'مفيش تغيير مقترح: مفيش مشكلة ليها إصلاح واحد صح في الملفات دي.');
          }
          if (re) re.hidden = true;
        };

        const apply = async function () {
          const pid = pidNow();
          if (!pid) { if (msg) msg.textContent = 'افتح مشروع الأول من «مشاريعي».'; return; }
          scanBtn.disabled = true;
          if (msg) msg.textContent = 'بينفّذ التغييرات اللي وافقت عليها...';
          let r;
          try { r = await api({ action: 'agentRun', id: pid, role: 'dev', dry: false }); }
          catch (e) { scanBtn.disabled = false; if (msg) msg.textContent = 'مش قادر أوصل للسيرفر.'; return; }
          scanBtn.disabled = false;
          const v = r.body || {};
          if (!v.ok) { if (msg) msg.textContent = v.why || v.error || 'التنفيذ فشل.'; return; }
          if (msg) msg.textContent = v.title || 'خلص التنفيذ';
          if (act) act.hidden = true;
          if (out) out.innerHTML = '';
          (v.lines || []).forEach((t) => row(out, t));
          if (re) re.hidden = false;
        };

        scanBtn.onclick = scan;
        if (applyBtn) applyBtn.onclick = apply;
        if (cancel) cancel.onclick = function () { if (act) act.hidden = true; if (msg) msg.textContent = 'اتلغى — مفيش حاجة اتكتبت.'; };
        if (re) re.onclick = async function () { re.disabled = true; await scan(); re.disabled = false; };
      });
    },
  };

  // ---- محرر الأكواد (الشاشة الكاملة) -----------------------------------------------------------
  // بيفتح المحرر الجديد اللي بنفس تصميم المرجع، ويحفظ الملفات في المشروع المفتوح.
  TOOLS.editor = {
    body: function () {
      return '<div class="hint">محرر كامل: تبويبات، أرقام أسطر، تلوين 10 لغات، كونسول، وحفظ في المشروع.</div>' +
        '<button type="button" id="edOpenBtn" class="genbtn">⌨️ افتح المحرر</button><div id="edOpenMsg" class="hint"></div>';
    },
    bind: function () {
      const b = $('#edOpenBtn');
      if (!b) return;
      let opening = false;
      b.onclick = async function () {
        if (opening) return;
        opening = true;
        b.disabled = true;
        try { await openEditorNow(); } finally { opening = false; b.disabled = false; }
      };
      const openEditorNow = async function () {
        if (!window.editorOpen && window.loadEditor) { say('#edOpenMsg', 'بفتح المحرر...'); try { await window.loadEditor(); } catch (e) {} }
        if (!window.editorOpen) { say('#edOpenMsg', 'المحرر مش متحمّل. حدّث الصفحة وجرب.'); return; }
        let pid = null;
        try { pid = localStorage.projLast || null; } catch (e) {}
        const api = async (payload) => {
          const h = { 'Content-Type': 'application/json' };
          if (window.authHdr) { const a = await window.authHdr(); Object.assign(h, a); }
          const r = await fetch('/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload) });
          return { status: r.status, body: await r.json().catch(() => ({})) };
        };
        let files = [];
        if (pid) {
          const g = await api({ action: 'get', id: pid });
          const list = (g.body && g.body.files) || [];
          for (const f of list.slice(0, 12)) {
            const one = await api({ action: 'readFile', id: pid, path: f.path });
            if (one.body && one.body.ok) files.push({ path: f.path, content: one.body.content || '' });
          }
        }
        window.editorOpen({
          files: files,
          projectId: pid,
          onSave: async function (rows) {
            if (!pid) return { ok: false, error: 'مفيش مشروع مفتوح' };
            // حزام أمان: لو المشروع اللي مفتوح اتغيّر والمحرر لسه على مشروع قديم، الحفظ بيترفض
            // بدل ما ملف يتحفظ في المشروع الغلط.
            let now = null; try { now = localStorage.projLast || null; } catch (e) {}
            if (now && now !== pid) return { ok: false, error: 'المشروع اللي مفتوح اتغيّر — اقفل المحرر وافتحه تاني عشان مفيش ملف يتحفظ في المشروع الغلط.' };
            return (await api({ action: 'saveFiles', id: pid, files: rows })).body;
          },
          // المحرر بيسأل عن نسخة السيرفر قبل أي حفظ. لو الملف اتغيّر من مكان تاني بيرفض
          // الكتابة بدل ما يمسح تعديل أحدث. فشل القراءة بيرجع null = مانمنعش الحفظ.
          onRead: async function (path) {
            if (!pid) return null;
            const one = await api({ action: 'readFile', id: pid, path: path });
            return (one.body && one.body.ok) ? String(one.body.content == null ? '' : one.body.content) : null;
          },
        });
      };
    },
  };

  // ---- 9) التصدير والتوثيق -------------------------------------------------------------------

  // ---- 10) الاختبارات الآلية ------------------------------------------------------------------
  // Real checks on the project's own saved files, run here: JSON parses, JS compiles (compiled, not
  // executed), CSS braces balance, HTML tags close, local links point at files that exist, and the
  // preview actually builds. Every line is a check that ran, not a promise that it would pass.
  TOOLS.tests = {
    body: function () {
      return '<div class="hint">بيشتغل على آخر مشروع فتحته، وبيختبر الملفات المحفوظة فعلًا.</div>' +
        '<button type="button" id="tsGo" class="genbtn">شغّل الاختبارات</button>' +
        '<div id="tsMsg" class="hint"></div><div id="tsOut"></div>';
    },
    bind: function () {
      const api = async (payload) => {
        const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
        const r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload) });
        return { status: r.status, body: await r.json().catch(() => ({})) };
      };
      const go = $('#tsGo');
      if (!go) return;
      go.onclick = async function () {
        let pid = null; try { pid = localStorage.projLast || null; } catch (e) {}
        const out = $('#tsOut');
        if (!pid) { if (out) out.innerHTML = ''; say('#tsMsg', 'افتح مشروع الأول من «مشاريعي».'); return; }
        go.disabled = true; say('#tsMsg', 'بختبر...');
        out.innerHTML = '';
        const res = [];
        let r;
        try { r = await api({ action: 'get', id: pid }); }
        catch (e) { go.disabled = false; say('#tsMsg', 'مش قادر أوصل للسيرفر — جرّب تاني.'); return; }
        if (!r.body || !r.body.ok) { go.disabled = false; say('#tsMsg', (r.body && r.body.error) || 'مش قادر أجيب الملفات.'); return; }
        const files = (r.body.files || []).filter((f) => !String(f.path).endsWith('/'));
        if (!files.length) { go.disabled = false; say('#tsMsg', 'المشروع مفيهوش ملفات تختبرها.'); return; }
        const paths = new Set(files.map((f) => f.path));
        const contents = {};
        for (const f of files) {
          let one = null;
          try { one = await api({ action: 'readFile', id: pid, path: f.path }); } catch (e) { one = null; }
          contents[f.path] = (one && one.body && one.body.ok) ? String(one.body.content || '') : '';
        }
        files.forEach(function (f) {
          const code = contents[f.path];
          const name = f.path;
          if (!code.trim()) res.push({ ok: false, file: name, what: 'الملف فاضي' });
          if (/\.json$/i.test(name)) {
            try { JSON.parse(code); res.push({ ok: true, file: name, what: 'JSON سليم' }); }
            catch (e) { res.push({ ok: false, file: name, what: 'JSON فيه خطأ: ' + String(e.message || e).slice(0, 80) }); }
          }
          if (/\.(js|mjs)$/i.test(name)) {
            try { new Function(code); res.push({ ok: true, file: name, what: 'الجافاسكريبت بيتقرا صح' }); }
            catch (e) { res.push({ ok: false, file: name, what: 'خطأ في الجافاسكريبت: ' + String(e.message || e).slice(0, 80) }); }
          }
          if (/\.css$/i.test(name)) {
            const open = (code.match(/{/g) || []).length, close = (code.match(/}/g) || []).length;
            res.push(open === close ? { ok: true, file: name, what: 'الأقواس متوازنة' } : { ok: false, file: name, what: 'أقواس مش متوازنة (' + open + ' فتح، ' + close + ' قفل)' });
          }
          if (/\.html?$/i.test(name)) {
            const bad = htmlUnclosed(code);
            res.push(bad.length ? { ok: false, file: name, what: 'وسم مش مقفول: ' + bad.slice(0, 3).join(', ') } : { ok: true, file: name, what: 'كل الوسوم مقفولة' });
            const refs = localRefs(code).filter((x) => !paths.has(x.replace(/^\.\//, '')));
            if (refs.length) res.push({ ok: false, file: name, what: 'بيشاور على ملفات مش موجودة: ' + refs.slice(0, 4).join(', ') });
            else if (localRefs(code).length) res.push({ ok: true, file: name, what: 'كل الملفات اللي بيشاور عليها موجودة' });
          }
        });
        let pv;
        try { pv = await api({ action: 'preview', id: pid }); }
        catch (e) { pv = { body: { ok: false, error: 'مش قادر أبني المعاينة دلوقتي' } }; }
        res.push(pv.body && pv.body.ok
          ? { ok: true, file: 'المعاينة', what: 'بتتبني من ' + pv.body.entry + ' (' + pv.body.files + ' ملف)' }
          : { ok: false, file: 'المعاينة', what: (pv.body && pv.body.error) || 'مش بتتبني' });
        const pass = res.filter((x) => x.ok).length, fail = res.length - pass;
        go.disabled = false;
        say('#tsMsg', pass + ' نجح · ' + fail + ' فشل');
        logEvent('test', 'اتشغّلت الاختبارات: ' + pass + ' نجح · ' + fail + ' فشل');
        out.appendChild(mk('<div class="facts"><div>' + (fail ? '⚠️ فيه ' + fail + ' مشكلة محتاجة تتصلح' : '✅ كل الاختبارات نجحت') + '</div></div>'));
        res.forEach(function (x) {
          out.appendChild(mk('<div class="pbox"><b>' + (x.ok ? '✅ ' : '❌ ') + esc(x.file) + '</b><div class="hint">' + esc(x.what) + '</div></div>'));
        });
        go.disabled = false;
      };
    },
  };

  const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  function htmlUnclosed(code) {
    const stack = [];
    const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g;
    let m;
    const body = String(code).replace(/<!--[\s\S]*?-->/g, '');
    while ((m = re.exec(body))) {
      const tag = m[1].toLowerCase();
      if (VOID_TAGS.has(tag) || m[2] === '/') continue;
      if (m[0].charAt(1) === '/') {
        const at = stack.lastIndexOf(tag);
        if (at >= 0) stack.length = at; else stack.push('/' + tag);
      } else stack.push(tag);
    }
    return stack.filter((t) => t.charAt(0) !== '/');
  }
  function localRefs(code) {
    const out = [];
    const re = /(?:src|href)\s*=\s*["']([^"'#?]+)["']/gi;
    let m;
    while ((m = re.exec(String(code)))) {
      const v = m[1].trim();
      if (!v || /^(https?:|\/\/|mailto:|tel:|data:|javascript:|#)/i.test(v)) continue;
      out.push(v);
    }
    return out;
  }

  // ---- screen + router ----------------------------------------------------------------------
  const scr = mk('<section id="toolScr" class="view" hidden><div class="vhead">' +
    '<button type="button" class="icon vback" id="tBack" aria-label="رجوع">›</button>' +
    '<b id="tTitle">أداة</b><span class="vic" id="tIc"></span></div>' +
    '<div class="vbody" id="tBody"></div></section>');
  const host = document.querySelector('main') || document.body;
  host.appendChild(scr);
  if (window.registerView) window.registerView('tool', scr);
  // من أين فُتحت الأداة: من اللوحة أو من شاشة المشروع ترجع لهما، ومن أي مكان تاني ترجع للمحادثة.
  let cameFrom = 'chat';
  const backBtn = scr.querySelector('#tBack');
  if (backBtn) backBtn.onclick = function () {
    if (!window.showView) return;
    const target = cameFrom;
    cameFrom = 'chat';
    window.showView(target === 'chat' ? 'chat' : target);
  };

  // محمد (١٨ ديسمبر، بعد ما علّم بالأحمر على سكرين شوت «كل المزايا»): ٣٣ كارت يتشالوا من التطبيق.
  // الكود نفسه مش بيتمسح (ولا أي بيانات)، بس الكارت مش بيترسم والأداة مش بتتفتح من أي مسار —
  // رجوع القرار بيبقى بسطر واحد.
  const REMOVED = new Set(['research','content','rewriter','storywriter','writingassistant','translate',
    'mathsolve','eqedit','studyplan','mindmap','quizmaker','tests','sum','playground','gitviz','videoeditor',
    'qr','currency','pct','age','units','loan','hijri','dates','sheet','bmi','apitest','sqlplay','webpreview',
    'speechtext','webresearch','promptstudio']);
  window.__removedTools = REMOVED;
  window.openTool = function (id) {
    if (REMOVED.has(String(id))) { try { if (window.toastLite) window.toastLite('الأداة دي اتشالت من التطبيق.'); } catch (e) {} return false; }
    const t = TOOLS[id];
    if (!t) return false;
    try { localStorage.lastTool = String(id); } catch (e) {}
    // الحاسبة بتاخد الشاشة كلها (شكل طلبه محمد)، فلازم الوضع ده يتشال أول ما أداة تانية تفتح.
    try { scr.classList.remove('clfull'); } catch (e) {}
    try {
      const pb = document.getElementById('pbScr'), pd = document.getElementById('projDetScr'), pr = document.getElementById('projScr');
      cameFrom = (pb && !pb.hidden) ? 'pb' : (pd && !pd.hidden) ? 'projDet' : (pr && !pr.hidden) ? 'proj' : 'chat';
    } catch (e) { cameFrom = 'chat'; }
    // كل ميزة ليها هوية بصرية خاصة: الكلاس ده بيشغّل ثيمها من apps.css من غير ما نلمس أي وظيفة.
    try {
      scr.className = 'view app-' + String(id).replace(/[^a-z0-9_-]/gi, '');
      if (id === 'editor') scr.classList.add('app-editor');
    } catch (e) {}
    const title = TITLES[id] || ['أداة', '✨'];
    const tt = scr.querySelector('#tTitle'); if (tt) tt.textContent = title[0];
    const ti = scr.querySelector('#tIc');
    if (ti) { ti.textContent = ''; ti.setAttribute('data-ic', EMOJI_IC[title[1]] || 'sparkle'); }
    const body = scr.querySelector('#tBody');
    try {
      body.innerHTML = t.body();
    } catch (e) {
      try { console.error('[tool body]', id, e); } catch (e2) {}
      body.innerHTML = '<div class="hint">الأداة دي مش راضية تفتح دلوقتي — ارجع وجرّب تاني بعد لحظة.</div>';
      if (window.showView) window.showView('tool');
      return true;
    }
    // الشاشة تظهر قبل الربط: الربط بيقيس أبعاد ويركّز خانات، وعلى شاشة مخفية المقاسات
    // صفر والتركيز بيضيع، فأول نقرات كانت بتضيع. الربط نفسه متزامن، فمفيش نقرة بتلحق
    // توصل قبل ما يخلص.
    if (window.showView) window.showView('tool');
    try { if (window.fillIcons) window.fillIcons(scr); } catch (e) {}
    if (t.bind) {
      try { t.bind(); }
      catch (e) {
        // خطأ الربط كان بيتبلع: الأداة تفتح وشكلها سليم وكل أزرارها ميتة من غير كلمة.
        try { console.error('[tool bind]', id, e); } catch (e2) {}
        const warn = document.createElement('div');
        warn.className = 'hint';
        warn.textContent = 'حصلت مشكلة في تجهيز الأداة دي، فممكن أزرار ما تستجيبش. ارجع وافتحها تاني، ولو فضلت كده حدّث الصفحة.';
        body.insertBefore(warn, body.firstChild);
      }
    }
    const s = scr.querySelector('.vbody'); if (s) s.scrollTop = 0;
    return true;
  };
  // Tools live in more than one file: any file loaded after this one can add its own tool and it
  // shows in the same screen, with the same back button and the same styling.
  window.registerTool = function (id, title, icon, def) {
    if (!id || !def || typeof def.body !== 'function') return false;
    TITLES[id] = [title || 'أداة', icon || '✨'];
    TOOLS[id] = def;
    window.__toolsReady = Object.keys(TOOLS);
    return true;
  };
  window.__toolIds = function () { return Object.keys(TOOLS); };
  window.__toolsReady = Object.keys(TOOLS);
})();
