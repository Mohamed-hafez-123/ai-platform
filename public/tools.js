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
    idea: ['مختبر الأفكار', '💡'],
    color: ['لون المشروع', '🎨'],
    qr: ['مولّد QR', '▦'],
    fmt: ['منسّق الأكواد', '⌘'],
    snip: ['مكتبة الأكواد', '⌘'],
    sum: ['الملخص الذكي', '📝'],
    content: ['استوديو المحتوى', '✍️'],
    agents: ['الوكلاء المتخصصون', '🤖'],
    tests: ['الاختبارات الآلية', '🧪'],
    editor: ['محرر الأكواد', '⌨️'],
  };

  const TOOLS = {};

  // ---- 1) مختبر الأفكار ---------------------------------------------------------------------
  // A real model call through the existing chat route: no new endpoint, and the answer is parsed
  // into cards the user can copy, not dumped as one wall of text.
  TOOLS.idea = {
    body: function () {
      return '<div class="pbox"><b>فكرتك أو المجال</b><textarea id="ilIdea" rows="3" placeholder="مثال: تطبيق يساعد أصحاب المحلات الصغيرة يحسبوا الدخل اليومي"></textarea></div>' +
        '<div class="pbox"><b>لمين؟ (اختياري)</b><textarea id="ilWho" rows="2" placeholder="مثال: أصحاب المحلات في مصر"></textarea></div>' +
        '<button type="button" id="ilGo" class="genbtn">💡 اقترح 5 أفكار</button>' +
        '<div id="ilMsg" class="hint"></div><div id="ilRes"></div>';
    },
    bind: function () {
      const go = $('#ilGo');
      if (!go) return;
      go.onclick = async function () {
        const idea = ($('#ilIdea').value || '').trim();
        const who = ($('#ilWho').value || '').trim();
        const res = $('#ilRes');
        if (!idea) { say('#ilMsg', 'اكتب المجال أو الفكرة الأول.'); return; }
        go.disabled = true;
        say('#ilMsg', 'بفكر...');
        res.innerHTML = '';
        const prompt = 'اعطني 5 أفكار عملية لمشروع في المجال ده: ' + idea + (who ? (' — الجمهور: ' + who) : '') +
          '.\nاكتب كل فكرة في 3 سطور بالظبط بالشكل ده، ومن غير أي كلام قبله أو بعده:\n' +
          '1) الاسم: ...\nالمشكلة: ...\nأول خطوة: ...\n' +
          'وبعد الخمسة سطر واحد يبدأ بـ«أفضل بداية:» ويقول أنهي فكرة يبدأ بيها وليه. خليك واقعي ومختصر وممنوع تخترع أرقام سوق.';
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', {
            method: 'POST', headers: h,
            body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], tool: true, persona: '', style: '' }),
          });
          const j = await r.json().catch(() => ({}));
          go.disabled = false;
          if (!r.ok || !j.reply) { say('#ilMsg', j.error || 'مش قادر أجيب أفكار دلوقتي، جرب تاني.'); return; }
          const cards = parseIdeas(j.reply);
          if (!cards.length) { say('#ilMsg', 'الرد جه بشكل مش متوقع، جرّب تاني.'); res.textContent = j.reply.slice(0, 600); return; }
          say('#ilMsg', cards.length + ' أفكار');
          cards.forEach(function (c, i) {
            const box = mk('<div class="pbox"><b>' + (i + 1) + ') ' + esc(c.name || 'فكرة') + '</b>' +
              (c.problem ? '<div class="hint">المشكلة: ' + esc(c.problem) + '</div>' : '') +
              (c.step ? '<div class="hint">أول خطوة: ' + esc(c.step) + '</div>' : '') +
              '<button type="button" class="ghost">📋 انسخ الفكرة</button></div>');
            box.querySelector('button').onclick = async function () {
              const t = [c.name, c.problem ? 'المشكلة: ' + c.problem : '', c.step ? 'أول خطوة: ' + c.step : ''].filter(Boolean).join('\n');
              this.textContent = (await copy(t)) ? '✓ اتنسخت' : 'مش قادر أنسخ';
              const b = this; setTimeout(() => { b.textContent = '📋 انسخ الفكرة'; }, 1600);
            };
            res.appendChild(box);
          });
          if (j.reply.indexOf('أفضل بداية') >= 0) {
            const line = j.reply.split('\n').find((l) => l.indexOf('أفضل بداية') >= 0);
            if (line) res.appendChild(mk('<div class="facts"><div>' + esc(line.replace(/^[-*\s]+/, '')) + '</div></div>'));
          }
        } catch (e) {
          go.disabled = false;
          say('#ilMsg', 'مش قادر أجيب أفكار دلوقتي، جرب تاني.');
        }
      };
    },
  };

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

  TOOLS.color = {
    body: function () {
      return '<div class="pbox"><b>اللون الأساسي (HEX)</b><input id="csHex" dir="ltr" style="text-align:left" value="#7C3AED" autocapitalize="off" autocomplete="off" spellcheck="false">' +
        '<div class="swrow" id="csPre">' + ['#7C3AED', '#4F7BFF', '#16A34A', '#DC2626', '#F59E0B', '#0EA5E9', '#111827'].map((h) => '<button type="button" class="swdot" data-hex="' + h + '" style="background:' + h + '"></button>').join('') + '</div></div>' +
        '<div class="filerow"><button type="button" id="csGo" class="genbtn">🎨 ولّد اللوحة</button><button type="button" id="csApply" class="ghost">🎯 طبّق على المشروع</button></div><div id="csMsg" class="hint"></div>' +
        '<div id="csOut"></div>';
    },
    bind: function () {
      const go = $('#csGo');
      const pre = $('#csPre');
      if (pre) pre.querySelectorAll('.swdot').forEach((b) => { b.onclick = function () { const h = $('#csHex'); if (h) h.value = b.dataset.hex; render(); }; });
      if (go) go.onclick = render;
      const apply = $('#csApply');
      if (apply) apply.onclick = async function () {
        let pid = null;
        try { pid = localStorage.projLast || null; } catch (e) {}
        if (!pid) { say('#csMsg', 'افتح مشروع الأول من «مشاريعي».'); return; }
        const base = hex2rgb($('#csHex').value || '');
        if (!base) { say('#csMsg', 'اكتب لون صح بالشكل ده: #7C3AED'); return; }
        apply.disabled = true;
        say('#csMsg', 'بطبّق اللون على المشروع...');
        const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
        let v = {};
        try {
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify({ action: 'colorApply', id: pid, hex: rgb2hex(base) }) });
          v = await r.json();
        } catch (e) { v = {}; }
        apply.disabled = false;
        say('#csMsg', v.ok ? (v.honest || 'اتطبّق على المشروع.') : (v.error || 'مش قادر أطبّق اللون دلوقتي.'));
      };
      function render() {
        const raw = ($('#csHex').value || '').trim();
        const base = hex2rgb(raw);
        const out = $('#csOut');
        if (!base) { say('#csMsg', 'اكتب لون صح بالشكل ده: #7C3AED'); out.innerHTML = ''; return; }
        say('#csMsg', '');
        const hex = rgb2hex(base);
        // اللي اتولد هو ده اللي يفضل مكتوب في الخانة، عشان الخانة ما تدّعيش لون تاني.
        const field = $('#csHex');
        if (field && field.value.trim().toUpperCase() !== hex) field.value = hex;
        const hsl = rgb2hsl(base); const h = hsl[0], s = hsl[1];
        const white = [255, 255, 255], black = [0, 0, 0];
        const shades = [0.9, 0.75, 0.6, 0.45, 0.3, 0.15].map((a) => rgb2hex(mix(base, white, a)));
        shades.push(hex);
        [0.12, 0.24, 0.36, 0.5, 0.65].forEach((a) => shades.push(rgb2hex(mix(base, black, a))));
        const mates = [
          ['مكمّل', rgb2hex(hsl2rgb((h + 180) % 360, s, 0.5))],
          ['مكمّل فاتح', rgb2hex(hsl2rgb((h + 180) % 360, s, 0.7))],
          ['مجاور', rgb2hex(hsl2rgb((h + 30) % 360, s, 0.5))],
          ['مجاور تاني', rgb2hex(hsl2rgb((h + 330) % 360, s, 0.5))],
          ['ثلاثي', rgb2hex(hsl2rgb((h + 120) % 360, s, 0.5))],
          ['ثلاثي تاني', rgb2hex(hsl2rgb((h + 240) % 360, s, 0.5))],
        ];
        const cw = contrast(base, white), cb = contrast(base, black);
        const rate = (c) => (c >= 7 ? 'AAA' : c >= 4.5 ? 'AA' : c >= 3 ? 'كبير بس' : 'ضعيف');
        out.innerHTML =
          '<div class="sty-h">درجات اللون</div><div class="swgrid">' + shades.map((x) => swatch(x)).join('') + '</div>' +
          '<div class="sty-h">ألوان متناسقة</div><div class="swgrid">' + mates.map((m) => swatch(m[1], m[0])).join('') + '</div>' +
          '<div class="sty-h">تباين النص</div><div class="facts">' +
          '<div>نص أبيض على اللون ده: ' + cw.toFixed(2) + ':1 — ' + rate(cw) + '</div>' +
          '<div>نص أسود على اللون ده: ' + cb.toFixed(2) + ':1 — ' + rate(cb) + '</div>' +
          '<div>الأنسب: ' + (cw >= cb ? 'نص أبيض' : 'نص أسود') + '</div></div>' +
          '<div class="hint">دوس على أي لون ينسخ الكود.</div>';
        out.querySelectorAll('.sw').forEach((b) => {
          b.onclick = async function () {
            const ok = await copy(b.dataset.hex);
            const msg = $('#csMsg');
            if (msg) msg.textContent = ok ? ('اتنسخ ' + b.dataset.hex) : 'مش قادر أنسخ';
          };
        });
      }
      render();
    },
  };

  // ---- 3) مولّد QR --------------------------------------------------------------------------
  // The encoder is vendored (MIT, Kazuhiko Arase) and runs here: the text never leaves the device.
  TOOLS.qr = {
    body: function () {
      return '<div class="pbox"><b>النص أو الرابط</b><textarea id="qrText" rows="3" placeholder="https://example.com أو أي نص"></textarea></div>' +
        '<div class="sty-h">الحجم</div><div class="filerow" id="qrSize">' +
        '<button type="button" class="ghost on" data-sz="256">256</button><button type="button" class="ghost" data-sz="512">512</button><button type="button" class="ghost" data-sz="1024">1024</button></div>' +
        '<button type="button" id="qrGo" class="genbtn">▦ ولّد الكود</button><div id="qrMsg" class="hint"></div>' +
        '<div id="qrBox" hidden><div class="qrw"><canvas id="qrCv" width="256" height="256"></canvas></div>' +
        '<button type="button" id="qrDl" class="ghost">⬇ نزّل الصورة PNG</button></div>';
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
      go.onclick = function () {
        const text = ($('#qrText').value || '').trim();
        const cv = $('#qrCv');
        const box = $('#qrBox');
        if (!text) { say('#qrMsg', 'اكتب النص أو الرابط الأول.'); box.hidden = true; return; }
        if (typeof window.qrcode !== 'function') { say('#qrMsg', 'المولّد مش محمّل، حدّث الصفحة وجرب تاني.'); return; }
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
  TOOLS.fmt = {
    body: function () {
      return '<div class="hint">الصق كود JSON أو JS أو CSS، والأداة تنسّقه وتظبط المسافات.</div>' +
      '<div class="sty-h">النوع</div><div class="filerow" id="fmKind">' +
        '<button type="button" class="ghost on" data-k="json">JSON</button>' +
        '<button type="button" class="ghost" data-k="js">JS</button>' +
        '<button type="button" class="ghost" data-k="css">CSS</button>' +
        '<button type="button" class="ghost" data-k="html">HTML</button></div>' +
        '<div class="pbox"><b>الكود</b><textarea id="fmIn" rows="10" spellcheck="false" placeholder="{&quot;a&quot;:1}"></textarea></div>' +
        '<div class="filerow"><button type="button" id="fmGo" class="genbtn">🪄 نسّق</button><button type="button" id="fmMin" class="ghost">صغّر</button></div>' +
        '<div class="filerow"><button type="button" id="fmCopy" class="ghost">📋 انسخ النتيجة</button><button type="button" id="fmDl" class="ghost">⬇ نزّل الملف</button></div>' +
        '<div id="fmMsg" class="hint"></div>' +
        '<div class="pbox" id="fmOutBox" hidden><b>النتيجة</b><textarea id="fmOut" rows="12" spellcheck="false" readonly></textarea></div>';
    },
    bind: function () {
      let kind = 'json';
      const row = $('#fmKind');
      if (row) row.querySelectorAll('button').forEach((b) => {
        b.onclick = function () {
          kind = b.dataset.k;
          row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          // رسالة الخطأ والنتيجة بتاعت النوع القديم متبقاش معروضة على النوع الجديد
          say('#fmMsg', '');
          const src = $('#fmIn').value || '';
          if (src.trim()) { run(false); }
          else { const box = $('#fmOutBox'); if (box) box.hidden = true; }
        };
      });
      const show = (text) => {
        const box = $('#fmOutBox'), out = $('#fmOut');
        out.value = text; box.hidden = false;
      };
      const run = (minify) => {
        const src = $('#fmIn').value || '';
        if (!src.trim()) { say('#fmMsg', 'الصق الكود الأول.'); return; }
        try {
          if (kind === 'json') {
            const val = JSON.parse(src);
            show(JSON.stringify(val, null, minify ? 0 : 2));
            say('#fmMsg', 'JSON سليم.');
            return;
          }
          const text = minify ? minifyCode(src, kind) : indentCode(src, kind);
          show(text);
          say('#fmMsg', 'تنسيق بسيط (مسافات بس)، مش منسّق كامل.');
        } catch (e) {
          say('#fmMsg', kind === 'json' ? ('JSON فيه خطأ: ' + String(e.message || e).slice(0, 160)) : ('مش قادر أنسّق: ' + String(e.message || e).slice(0, 120)));
        }
      };
      const go = $('#fmGo'); if (go) go.onclick = () => run(false);
      const mn = $('#fmMin'); if (mn) mn.onclick = () => run(true);
      const cp = $('#fmCopy');
      if (cp) cp.onclick = async function () {
        const out = $('#fmOut').value;
        if (!out) { say('#fmMsg', 'مفيش نتيجة تنسخها.'); return; }
        say('#fmMsg', (await copy(out)) ? 'اتنسخت.' : 'مش قادر أنسخ.');
      };
      const dl = $('#fmDl');
      if (dl) dl.onclick = function () {
        const out = $('#fmOut').value;
        if (!out) { say('#fmMsg', 'مفيش نتيجة تنزّلها.'); return; }
        const ext = { json: 'json', js: 'js', css: 'css', html: 'html' }[kind] || 'txt';
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([out], { type: 'text/plain;charset=utf-8' }));
        a.download = 'formatted.' + ext;
        document.body.append(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      };
    },
  };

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
  TOOLS.snip = {
    body: function () {
      return '<div class="hint">محفوظة على حسابك — بتظهر على أي جهاز تدخل منه.</div>' +
        '<div class="pbox"><b>عنوان المقتطف</b><input id="snTitle" autocapitalize="off" autocomplete="off" placeholder="مثال: قراءة ملف JSON"></div>' +
        '<div class="sty-h">اللغة</div><div class="filerow" id="snLang">' +
        ['js', 'css', 'html', 'sql', 'bash'].map((l, i) => '<button type="button" class="ghost' + (i === 0 ? ' on' : '') + '" data-l="' + l + '">' + l + '</button>').join('') + '</div>' +
        '<div class="pbox"><b>الكود</b><textarea id="snCode" rows="6" spellcheck="false" placeholder="const x = 1;"></textarea></div>' +
        '<button type="button" id="snAdd" class="genbtn">💾 احفظ المقتطف</button><div id="snMsg" class="hint"></div>' +
        '<div class="pbox"><input id="snSearch" placeholder="ابحث في المقتطفات..." autocapitalize="off" autocomplete="off"></div>' +
        '<div class="sty-h">المقتطفات</div><div id="snList"></div>';
    },
    bind: function () {
      let lang = 'js';
      let list = snipLocal();
      const api = async (payload) => {
        const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
        const r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload) });
        return { status: r.status, body: await r.json().catch(() => ({})) };
      };
      async function push() {
        snipLocalSave(list);
        let r;
        try { r = await api({ action: 'snipsSave', snippets: list }); } catch (e) { r = { body: {} }; }
        if (!r.body || !r.body.ok) { say('#snMsg', 'اتحفظ على الجهاز بس — مش قادر أوصله لحسابك دلوقتي.'); return false; }
        return true;
      }
      async function pull() {
        let r;
        try { r = await api({ action: 'snipsGet' }); } catch (e) { r = { body: {} }; }
        if (!r.body || !r.body.ok || !Array.isArray(r.body.snippets)) return;
        const server = r.body.snippets;
        // لو الحساب فاضي والجهاز فيه مقتطفات قديمة، بنرفعها بدل ما نمسحها.
        if (!server.length && list.length) { await push(); render(); return; }
        list = server;
        snipLocalSave(list);
        render();
      }
      const row = $('#snLang');
      if (row) row.querySelectorAll('button').forEach((b) => {
        b.onclick = function () { lang = b.dataset.l; row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
      });
      const add = $('#snAdd');
      if (add) add.onclick = async function () {
        const title = ($('#snTitle').value || '').trim();
        const code = ($('#snCode').value || '').trim();
        if (!title || !code) { say('#snMsg', 'اكتب العنوان والكود.'); return; }
        list.unshift({ id: 's' + Date.now(), title: title.slice(0, 120), lang: lang, code: code.slice(0, 8000), at: Date.now() });
        $('#snTitle').value = '';
        $('#snCode').value = '';
        say('#snMsg', 'بحفظ على حسابك...');
        const ok = await push();
        if (ok) say('#snMsg', 'اتحفظ على حسابك.');
        render();
      };
      const search = $('#snSearch');
      if (search) search.oninput = render;
      function render() {
        const box = $('#snList');
        if (!box) return;
        const q = (($('#snSearch') && $('#snSearch').value) || '').trim().toLowerCase();
        const shown = list.filter((x) => !q || (x.title + ' ' + x.code).toLowerCase().indexOf(q) >= 0);
        if (!shown.length) { box.innerHTML = '<div class="facts"><div>مفيش مقتطفات' + (q ? ' بالبحث ده' : ' لسه') + '.</div></div>'; return; }
        box.innerHTML = '';
        shown.forEach(function (x) {
          const el = mk('<div class="pbox"><b>' + esc(x.title) + '</b><div class="hint">' + esc(x.lang) + ' · ' + String(x.code).split('\n').length + ' سطر</div>' +
            '<pre class="snpre">' + esc(String(x.code).slice(0, 400)) + '</pre>' +
            '<div class="filerow"><button type="button" class="ghost" data-a="cp">📋 نسخ</button><button type="button" class="ghost" data-a="del">🗑 حذف</button></div></div>');
          el.querySelector('[data-a="cp"]').onclick = async function () { say('#snMsg', (await copy(x.code)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
          el.querySelector('[data-a="del"]').onclick = async function () {
            if (!confirm('تحذف المقتطف ده؟')) return;
            list = list.filter((y) => y.id !== x.id);
            const ok = await push();
            if (ok) say('#snMsg', 'اتمسح من حسابك.');
            render();
          };
          box.appendChild(el);
        });
      }
      render();
      pull();
    },
  };

  // ---- 6) الملخص الذكي ----------------------------------------------------------------------
  // One model call through the chat route, with the length chosen in the screen. The text never goes
  // anywhere else: no file upload, no new endpoint.
  TOOLS.sum = {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="smIn" rows="9" placeholder="الصق النص أو المقال اللي عايز تلخّصه"></textarea></div>' +
        '<div class="sty-h">الطول</div><div class="filerow" id="smLen">' +
        '<button type="button" class="ghost" data-n="3">3 نقاط</button><button type="button" class="ghost on" data-n="5">5 نقاط</button><button type="button" class="ghost" data-n="8">8 نقاط</button></div>' +
        '<button type="button" id="smGo" class="genbtn">📝 لخّص</button><div id="smMsg" class="hint"></div>' +
        '<div class="pbox" id="smBox" hidden><b>الملخص</b><textarea id="smOut" rows="10" readonly></textarea>' +
        '<div class="filerow"><button type="button" id="smCopy" class="ghost">📋 انسخ الملخص</button></div></div>';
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
        const wd = setTimeout(function () { say('#smMsg', 'السيرفر لسه بيجهّز الرد…'); }, 12000);
        box.hidden = true;
        const prompt = 'لخّص النص ده في ' + n + ' نقاط قصيرة وواضحة بالعربي.\n' +
          'قواعد: كل نقطة سطر واحد يبدأ بـ«- »، من غير مقدمة ولا خاتمة ولا كلام عن نفسك، وممنوع تخترع أي معلومة مش موجودة في النص. لو النص فيه أرقام أو أسماء مهمة اذكرها في النقطة بتاعتها.\n\nالنص:\n' + text.slice(0, 6000);
        try {
          // بث: المربع بيفتح من أول سطر بدل ما يفضل فاضي ١٥ ثانية.
          const res = await streamChat({ messages: [{ role: 'user', content: prompt }], tool: true }, function (t) {
            if (!t) return;
            box.hidden = false;
            $('#smOut').value = t;
            say('#smMsg', 'بيكتب…');
          });
          const text2 = String(res.reply || '').trim();
          if (!text2) { box.hidden = true; say('#smMsg', 'الرد رجع فاضي، جرّب تاني.'); return; }
          $('#smOut').value = text2;
          box.hidden = false;
          say('#smMsg', '');
          logEvent('summary', 'اتولّد ملخص من ' + n + ' نقاط (' + text2.length + ' حرف)');
        } catch (e) {
          box.hidden = true;
          // سبب واضح من السيرفر (زي الحد اليومي) أهم من «جرب تاني».
          // أي رسالة إنجليزي خام (Failed to fetch) بتتحول لعربي مفهوم عن طريق arErr.
          say('#smMsg', window.arErr(e, 'مش قادر ألخّص دلوقتي — جرّب تاني.'));
        } finally { clearTimeout(wd); go.disabled = false; }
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
        '<button type="button" id="cnGo" class="genbtn">✍️ اكتب</button><div id="cnMsg" class="hint"></div>' +
        '<div class="pbox" id="cnBox" hidden><b>النص</b><textarea id="cnOut" rows="12" readonly></textarea>' +
        '<div class="filerow"><button type="button" id="cnCopy" class="ghost">📋 انسخ</button></div></div>';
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
    { k: 'pm', n: 'مدير المشروع', ic: '🗂️', d: 'بيلاقي TODO وروابط مكسورة وفحوصات فاشلة في المشروع ويحوّلها مهام في اللوحة.' },
    { k: 'research', n: 'وكيل البحث', ic: '🔎', d: 'محتاج بحث خارجي أو موديل — مش شغال من غير مفتاح.', off: true },
    { k: 'arch', n: 'المعماري', ic: '🏗️', d: 'بيقرا ملفات المشروع ويطلع الطبقات والفجوات.' },
    { k: 'design', n: 'المصمم', ic: '🎨', d: 'بيقيس تباين الألوان في design/tokens.json.' },
    { k: 'dev', n: 'المطوّر', ic: '🧑‍💻', d: 'بيصلّح الأخطاء اللي ليها حل واحد صح وبيكتبها في الملفات.' },
    { k: 'db', n: 'قاعدة البيانات', ic: '🗄️', d: 'جداول المشروع وأعمدتها وعدد صفوفها من القاعدة نفسها.' },
    { k: 'tester', n: 'المختبر', ic: '🧪', d: 'بيفحص الملفات: JSON وJS وCSS وHTML والروابط المحلية.' },
    { k: 'security', n: 'الأمان', ic: '🔒', d: 'أسرار مكتوبة في الكود، eval، innerHTML بمتغير، وروابط http.' },
    { k: 'perf', n: 'الأداء', ic: '⚡', d: 'أحجام الملفات والصور والملفات الخارجية والستايل المباشر.' },
    { k: 'reviewer', n: 'المراجع', ic: '✅', d: 'تقييم جودة على بنود مقاسة من الملفات.' },
  ];
  TOOLS.agents = {
    body: function () {
      return '<div class="hint">كل وكيل بيشتغل على آخر مشروع فتحته، بأدوات حقيقية على ملفاته، ونتيجته بتتسجّل في لوحة المشروع. مفيش موديل ولا مفتاح في المسار ده.</div>' +
        '<div id="agList">' + AGENTS.map((r) => '<div class="pbox"><b>' + r.ic + ' ' + esc(r.n) + '</b><div class="hint">' + esc(r.d) + '</div>' +
          (['dev', 'tester', 'reviewer'].indexOf(r.k) >= 0
            ? '<div class="hint">وكيل متعدد الخطوات: يفحص ← يقترح التغييرات ← توافق ← ينفّذ ← يعيد الفحص.</div>' +
              '<button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="scan">① افحص المشروع</button>' +
              '<div id="agMs-' + r.k + '-plan"></div>' +
              '<div id="agMs-' + r.k + '-act" hidden><button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="apply">② موافقة وتنفيذ</button> ' +
              '<button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="cancel">إلغاء</button></div>' +
              '<button type="button" class="genbtn" data-ms="' + r.k + '" data-msact="recheck" hidden>③ إعادة الفحص</button>' +
              '<div id="agMs-' + r.k + '-out"></div>'
            : (r.off
              ? '<div class="hint">⛔ مش شغال من غير موديل</div>'
              : '<button type="button" class="genbtn" data-r="' + r.k + '">▶ شغّله على المشروع</button>')) +
          '<div class="hint" id="agm-' + r.k + '"></div><div id="ago-' + r.k + '"></div></div>').join('') + '</div>';
    },
    bind: function () {
      const api = async (payload) => {
        const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
        const r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload) });
        return { status: r.status, body: await r.json().catch(() => ({})) };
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
          if (!pid) return;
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
      b.onclick = async function () {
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
        '<button type="button" id="tsGo" class="genbtn">🧪 شغّل الاختبارات</button>' +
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
        if (!pid) { say('#tsMsg', 'افتح مشروع الأول من «مشاريعي».'); return; }
        go.disabled = true; say('#tsMsg', 'بختبر...');
        const out = $('#tsOut'); out.innerHTML = '';
        const res = [];
        const r = await api({ action: 'get', id: pid });
        if (!r.body || !r.body.ok) { go.disabled = false; say('#tsMsg', (r.body && r.body.error) || 'مش قادر أجيب الملفات.'); return; }
        const files = (r.body.files || []).filter((f) => !String(f.path).endsWith('/'));
        if (!files.length) { go.disabled = false; say('#tsMsg', 'المشروع مفيهوش ملفات تختبرها.'); return; }
        const paths = new Set(files.map((f) => f.path));
        const contents = {};
        for (const f of files) {
          const one = await api({ action: 'readFile', id: pid, path: f.path });
          contents[f.path] = (one.body && one.body.ok) ? String(one.body.content || '') : '';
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
        const pv = await api({ action: 'preview', id: pid });
        res.push(pv.body && pv.body.ok
          ? { ok: true, file: 'المعاينة', what: 'بتتبني من ' + pv.body.entry + ' (' + pv.body.files + ' ملف)' }
          : { ok: false, file: 'المعاينة', what: (pv.body && pv.body.error) || 'مش بتتبني' });
        const pass = res.filter((x) => x.ok).length, fail = res.length - pass;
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
    '<b id="tTitle">أداة</b><span class="vic" id="tIc">✨</span></div>' +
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

  window.openTool = function (id) {
    const t = TOOLS[id];
    if (!t) return false;
    // الحاسبة بتاخد الشاشة كلها (شكل طلبه محمد)، فلازم الوضع ده يتشال أول ما أداة تانية تفتح.
    try { scr.classList.remove('clfull'); } catch (e) {}
    try {
      const pb = document.getElementById('pbScr'), pd = document.getElementById('projDetScr'), pr = document.getElementById('projScr');
      cameFrom = (pb && !pb.hidden) ? 'pb' : (pd && !pd.hidden) ? 'projDet' : (pr && !pr.hidden) ? 'proj' : 'chat';
    } catch (e) { cameFrom = 'chat'; }
    const title = TITLES[id] || ['أداة', '✨'];
    const tt = scr.querySelector('#tTitle'); if (tt) tt.textContent = title[0];
    const ti = scr.querySelector('#tIc'); if (ti) ti.textContent = title[1];
    const body = scr.querySelector('#tBody');
    body.innerHTML = t.body();
    if (t.bind) { try { t.bind(); } catch (e) {} }
    if (window.showView) window.showView('tool');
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
