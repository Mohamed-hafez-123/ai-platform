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

  const TITLES = {
    idea: ['مختبر الأفكار', '💡'],
    color: ['استوديو الألوان', '🎨'],
    qr: ['مولّد QR', '▦'],
    fmt: ['منسّق الأكواد', '⌘'],
    snip: ['مكتبة الأكواد', '⌘'],
    sum: ['الملخص الذكي', '📝'],
    content: ['استوديو المحتوى', '✍️'],
    agents: ['الوكلاء المتخصصون', '🤖'],
    export: ['التصدير والتوثيق', '📦'],
    tests: ['الاختبارات الآلية', '🧪'],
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
      return '<div class="pbox"><b>اللون الأساسي (HEX)</b><input id="csHex" value="#7C3AED" autocapitalize="off" autocomplete="off" spellcheck="false">' +
        '<div class="swrow" id="csPre">' + ['#7C3AED', '#4F7BFF', '#16A34A', '#DC2626', '#F59E0B', '#0EA5E9', '#111827'].map((h) => '<button type="button" class="swdot" data-hex="' + h + '" style="background:' + h + '"></button>').join('') + '</div></div>' +
        '<button type="button" id="csGo" class="genbtn">🎨 ولّد اللوحة</button><div id="csMsg" class="hint"></div>' +
        '<div id="csOut"></div>';
    },
    bind: function () {
      const go = $('#csGo');
      const pre = $('#csPre');
      if (pre) pre.querySelectorAll('.swdot').forEach((b) => { b.onclick = function () { const h = $('#csHex'); if (h) h.value = b.dataset.hex; render(); }; });
      if (go) go.onclick = render;
      function render() {
        const raw = ($('#csHex').value || '').trim();
        const base = hex2rgb(raw);
        const out = $('#csOut');
        if (!base) { say('#csMsg', 'اكتب لون صح بالشكل ده: #7C3AED'); out.innerHTML = ''; return; }
        say('#csMsg', '');
        const hex = rgb2hex(base);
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
      return '<div class="sty-h">النوع</div><div class="filerow" id="fmKind">' +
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
  // Saved on this device only, and the screen says so: syncing snippets to the account needs a table
  // that has not been approved yet, so nothing is promised that is not there.
  const SNIP_KEY = 'snips';
  const snipLoad = () => { try { const v = JSON.parse(localStorage[SNIP_KEY] || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const snipSave = (list) => { try { localStorage[SNIP_KEY] = JSON.stringify(list.slice(0, 300)); } catch (e) {} };
  TOOLS.snip = {
    body: function () {
      return '<div class="hint">محفوظة على الجهاز ده بس، مش على حسابك.</div>' +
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
      const row = $('#snLang');
      if (row) row.querySelectorAll('button').forEach((b) => {
        b.onclick = function () { lang = b.dataset.l; row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
      });
      const add = $('#snAdd');
      if (add) add.onclick = function () {
        const title = ($('#snTitle').value || '').trim();
        const code = ($('#snCode').value || '').trim();
        if (!title || !code) { say('#snMsg', 'اكتب العنوان والكود.'); return; }
        const list = snipLoad();
        list.unshift({ id: 's' + Date.now(), title: title.slice(0, 120), lang: lang, code: code.slice(0, 8000), at: Date.now() });
        snipSave(list);
        $('#snTitle').value = ''; $('#snCode').value = '';
        say('#snMsg', 'اتحفظ.');
        render();
      };
      const search = $('#snSearch');
      if (search) search.oninput = render;
      function render() {
        const box = $('#snList');
        const q = (($('#snSearch') && $('#snSearch').value) || '').trim().toLowerCase();
        const list = snipLoad().filter((x) => !q || (x.title + ' ' + x.code).toLowerCase().indexOf(q) >= 0);
        if (!list.length) { box.innerHTML = '<div class="facts"><div>مفيش مقتطفات' + (q ? ' بالبحث ده' : ' لسه') + '.</div></div>'; return; }
        box.innerHTML = '';
        list.forEach(function (x) {
          const el = mk('<div class="pbox"><b>' + esc(x.title) + '</b><div class="hint">' + esc(x.lang) + ' · ' + String(x.code).split('\n').length + ' سطر</div>' +
            '<pre class="snpre">' + esc(String(x.code).slice(0, 400)) + '</pre>' +
            '<div class="filerow"><button type="button" class="ghost" data-a="cp">📋 نسخ</button><button type="button" class="ghost" data-a="del">🗑 حذف</button></div></div>');
          el.querySelector('[data-a="cp"]').onclick = async function () { say('#snMsg', (await copy(x.code)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
          el.querySelector('[data-a="del"]').onclick = function () {
            if (!confirm('تحذف المقتطف ده؟')) return;
            snipSave(snipLoad().filter((y) => y.id !== x.id));
            render();
          };
          box.appendChild(el);
        });
      }
      render();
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
        box.hidden = true;
        const prompt = 'لخّص النص ده في ' + n + ' نقاط قصيرة وواضحة بالعربي.\n' +
          'قواعد: كل نقطة سطر واحد يبدأ بـ«- »، من غير مقدمة ولا خاتمة ولا كلام عن نفسك، وممنوع تخترع أي معلومة مش موجودة في النص. لو النص فيه أرقام أو أسماء مهمة اذكرها في النقطة بتاعتها.\n\nالنص:\n' + text.slice(0, 6000);
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], tool: true }) });
          const j = await r.json().catch(() => ({}));
          go.disabled = false;
          if (!r.ok || !j.reply) { say('#smMsg', j.error || 'مش قادر ألخّص دلوقتي، جرب تاني.'); return; }
          $('#smOut').value = j.reply.trim();
          box.hidden = false;
          say('#smMsg', '');
        } catch (e) { go.disabled = false; say('#smMsg', 'مش قادر ألخّص دلوقتي، جرب تاني.'); }
      };
      const cp = $('#smCopy');
      if (cp) cp.onclick = async function () { say('#smMsg', (await copy($('#smOut').value)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
    },
  };

  // ---- 7) استوديو المحتوى -------------------------------------------------------------------
  // One model call, one screen: pick the format and the tone, write the topic, get text you can copy.
  TOOLS.content = {
    body: function () {
      return '<div class="sty-h">الشكل</div><div class="filerow" id="cnKind">' +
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
        linkedin: 'منشور لينكدإن: 4 إلى 6 سطور قصيرة، أول سطر يشد، وفي الآخر سؤال أو دعوة للتعليق. من غير هاشتاجات كتير (2 بالكتير).',
        tweet: 'تغريدة واحدة: أقل من 280 حرف، جملة قوية، من غير مقدمات.',
        caption: 'كابشن إنستجرام: 2 إلى 3 سطور قصيرة + 5 هاشتاجات مناسبة.',
        email: 'إيميل قصير: سطر موضوع في الأول يبدأ بـ«الموضوع:»، وبعده 3 فقرات قصيرة، وبعدها توقيع بسيط.',
      };
      const go = $('#cnGo');
      if (!go) return;
      go.onclick = async function () {
        const topic = ($('#cnTopic').value || '').trim();
        const box = $('#cnBox');
        if (!topic) { say('#cnMsg', 'اكتب الموضوع الأول.'); box.hidden = true; return; }
        go.disabled = true;
        say('#cnMsg', 'بكتب...');
        box.hidden = true;
        const prompt = 'اكتب ' + rules[kind] + '\nالنبرة: ' + tone + '.\nالموضوع: ' + topic +
          '\nاكتب بالعربي المصري الواضح، من غير حشو ولا كلام عن نفسك، ومن غير أي شرح قبل النص أو بعده. متخترعش أرقام أو أسماء مش موجودة في الموضوع.';
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], tool: true }) });
          const j = await r.json().catch(() => ({}));
          go.disabled = false;
          if (!r.ok || !j.reply) { say('#cnMsg', j.error || 'مش قادر أكتب دلوقتي، جرب تاني.'); return; }
          $('#cnOut').value = j.reply.trim();
          box.hidden = false;
          say('#cnMsg', '');
        } catch (e) { go.disabled = false; say('#cnMsg', 'مش قادر أكتب دلوقتي، جرب تاني.'); }
      };
      const cp = $('#cnCopy');
      if (cp) cp.onclick = async function () { say('#cnMsg', (await copy($('#cnOut').value)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
    },
  };

  // ---- 8) الوكلاء المتخصصون ------------------------------------------------------------------
  // Each role opens a chat already carrying that role's instructions. The screen says exactly that:
  // these are role presets, not processes that run on their own.
  const ROLES = [
    { k: 'data', n: 'محلل بيانات', ic: '📊', d: 'يقرأ جدول أو أرقام ويطلع منها الخلاصة والأخطاء.',
      p: 'أنت محلل بيانات. لما أديك أرقام أو جدول، اطلع أهم 3 استنتاجات، واذكر أي مشكلة في البيانات (قيم ناقصة أو متضاربة)، ومتخترعش أرقام مش موجودة.' },
    { k: 'writer', n: 'كاتب محتوى', ic: '✍️', d: 'يكتب بوست أو كابشن أو إيميل بنبرة تحددها.',
      p: 'أنت كاتب محتوى بالعربي المصري. اسألني عن الشكل والنبرة لو مش واضحين، وبعدها اكتب النص جاهز للنسخ من غير مقدمات.' },
    { k: 'code', n: 'مراجع كود', ic: '🧑‍💻', d: 'يراجع الكود ويقول الأخطاء والتحسينات المهمة.',
      p: 'أنت مراجع كود. راجع الكود اللي هبعتلك، واذكر الأخطاء الحقيقية الأول، وبعدها تحسينات مختصرة، ومتكتبش الكود كله تاني إلا لو الفرق مهم.' },
    { k: 'plan', n: 'مخطط مشاريع', ic: '🗂️', d: 'يحول فكرة لمهام ومراحل بمواعيد واقعية.',
      p: 'أنت مخطط مشاريع. حوّل الفكرة لمهام صغيرة مرتبة بمراحل، وكل مهمة في سطر واحد، وقول أنهي مهمة تبدأ بيها وليه.' },
    { k: 'study', n: 'مدرّس', ic: '📚', d: 'يشرح أي موضوع بمستوى يناسبك وبأمثلة.',
      p: 'أنت مدرّس. اشرح الموضوع ببساطة وبأمثلة من الحياة، واسألني سؤال صغير في الآخر تتأكد إني فهمت.' },
    { k: 'market', n: 'مساعد تسويق', ic: '📣', d: 'يقترح رسائل تسويقية وقنوات مناسبة.',
      p: 'أنت مساعد تسويق. اقترح رسائل وقنوات مناسبة للمشروع اللي هقوله، ومتخترعش أرقام سوق أو نتائج مضمونة.' },
  ];
  TOOLS.agents = {
    body: function () {
      return '<div class="hint">كل وكيل بيفتحلك محادثة ومعاها تعليمات الدور. مفيش وكيل بيشتغل لوحده من غيرك.</div>' +
        '<div id="agList">' + ROLES.map((r) => '<div class="pbox"><b>' + r.ic + ' ' + esc(r.n) + '</b><div class="hint">' + esc(r.d) + '</div>' +
          '<button type="button" class="ghost" data-k="' + r.k + '">ابدأ مع ' + esc(r.n) + '</button></div>').join('') + '</div>';
    },
    bind: function () {
      document.querySelectorAll('#agList [data-k]').forEach((b) => {
        b.onclick = function () {
          const r = ROLES.find((x) => x.k === b.dataset.k);
          if (!r) return;
          if (window.showView) window.showView('chat');
          const q = document.querySelector('#q');
          if (q) {
            q.value = r.p + '\n\nمهمتي: ';
            q.dispatchEvent(new Event('input', { bubbles: true }));
            try { q.focus(); } catch (e) {}
          }
        };
      });
    },
  };

  // ---- 9) التصدير والتوثيق -------------------------------------------------------------------
  // Works on the project the user opened last: real files from builder_files, a README written from
  // those files, and downloads that are the files themselves, not a picture of them.
  TOOLS.export = {
    body: function () {
      return '<div class="hint">بيشتغل على آخر مشروع فتحته.</div>' +
        '<button type="button" id="exLoad" class="genbtn">📦 هات ملفات المشروع</button>' +
        '<div id="exMsg" class="hint"></div><div id="exFiles"></div>' +
        '<div id="exDoc" hidden><button type="button" id="exReadme" class="genbtn">📝 ولّد README من الملفات</button>' +
        '<div id="exDocMsg" class="hint"></div>' +
        '<div class="pbox" id="exBox" hidden><b>README.md</b><textarea id="exOut" rows="14" readonly></textarea>' +
        '<div class="filerow"><button type="button" id="exDl" class="ghost">⬇ نزّل README</button><button type="button" id="exSave" class="ghost">💾 احفظه في المشروع</button></div></div></div>';
    },
    bind: function () {
      let files = [];
      let pid = null;
      const api = async (payload) => {
        const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
        const r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload) });
        return { status: r.status, body: await r.json().catch(() => ({})) };
      };
      const load = $('#exLoad');
      if (load) load.onclick = async function () {
        pid = null; try { pid = localStorage.projLast || null; } catch (e) {}
        if (!pid) { say('#exMsg', 'افتح مشروع الأول من «مشاريعي».'); return; }
        load.disabled = true; say('#exMsg', 'بجيب الملفات...');
        const r = await api({ action: 'get', id: pid });
        load.disabled = false;
        if (!r.body || !r.body.ok) { say('#exMsg', (r.body && r.body.error) || 'مش قادر أجيب ملفات المشروع.'); return; }
        files = r.body.files || [];
        const proj = r.body.project || {};
        say('#exMsg', (proj.name || 'مشروع') + ' · ' + files.length + ' ملف');
        const box = $('#exFiles');
        box.innerHTML = '';
        if (!files.length) { box.innerHTML = '<div class="facts"><div>المشروع مفيهوش ملفات لسه.</div></div>'; $('#exDoc').hidden = true; return; }
        const list = mk('<div class="facts"></div>');
        files.forEach(function (f) {
          const row = document.createElement('div');
          row.className = 'filrowx';
          const name = document.createElement('span');
          name.textContent = String(f.path).replace(/\/$/, '') + (String(f.path).endsWith('/') ? ' (مجلد)' : '');
          row.appendChild(name);
          if (!String(f.path).endsWith('/')) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'ghost'; b.textContent = '⬇';
            b.title = 'نزّل الملف';
            b.onclick = async function () {
              const one = await api({ action: 'readFile', id: pid, path: f.path });
              if (!one.body || !one.body.ok) { say('#exMsg', 'مش قادر أقرا الملف ده.'); return; }
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([one.body.content || ''], { type: 'text/plain;charset=utf-8' }));
              a.download = String(f.path).split('/').pop();
              document.body.append(a); a.click();
              setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
            };
            row.appendChild(b);
          }
          list.appendChild(row);
        });
        box.appendChild(list);
        $('#exDoc').hidden = false;
      };

      const gen = $('#exReadme');
      if (gen) gen.onclick = async function () {
        if (!pid || !files.length) { say('#exDocMsg', 'هات ملفات المشروع الأول.'); return; }
        gen.disabled = true; say('#exDocMsg', 'بقرا الملفات وبكتب...');
        const code = files.filter((f) => !String(f.path).endsWith('/')).slice(0, 10);
        const parts = [];
        for (const f of code) {
          const one = await api({ action: 'readFile', id: pid, path: f.path });
          if (one.body && one.body.ok) parts.push('### ' + f.path + '\n```\n' + String(one.body.content || '').slice(0, 1500) + '\n```');
        }
        if (!parts.length) { gen.disabled = false; say('#exDocMsg', 'مش قادر أقرا الملفات.'); return; }
        const prompt = 'دي ملفات مشروع برمجي. اكتب README.md بالعربي المصري المختصر: عنوان المشروع، إيه اللي بيعمله، طريقة التشغيل، وشرح سريع لكل ملف.\n' +
          'قواعد: ماركداون نضيف، من غير كلام عن نفسك، ومتخترعش أي حاجة مش في الملفات، ولو حاجة مش واضحة قول «غير واضح من الملفات». ابدأ بالعنوان على طول من غير أي جملة ترحيب أو «خد الكلام ده».\n\n' + parts.join('\n\n').slice(0, 9000);
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], tool: true }) });
          const j = await r.json().catch(() => ({}));
          gen.disabled = false;
          if (!r.ok || !j.reply) { say('#exDocMsg', j.error || 'مش قادر أكتب README دلوقتي.'); return; }
          $('#exOut').value = j.reply.trim();
          $('#exBox').hidden = false;
          say('#exDocMsg', '');
        } catch (e) { gen.disabled = false; say('#exDocMsg', 'مش قادر أكتب README دلوقتي.'); }
      };
      const dl = $('#exDl');
      if (dl) dl.onclick = function () {
        const text = $('#exOut').value;
        if (!text) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
        a.download = 'README.md';
        document.body.append(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      };
      const sv = $('#exSave');
      if (sv) sv.onclick = async function () {
        const text = $('#exOut').value;
        if (!pid || !text) return;
        sv.disabled = true;
        const r = await api({ action: 'saveFiles', id: pid, files: [{ path: 'README.md', content: text }] });
        sv.disabled = false;
        say('#exDocMsg', (r.body && r.body.ok) ? 'اتحفظ README.md في المشروع.' : ((r.body && r.body.error) || 'مش قادر أحفظ.'));
      };
    },
  };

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
  window.__toolsReady = Object.keys(TOOLS);
})();
