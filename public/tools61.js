// أدوات البيانات والأكواد: تحويل وترميز وفحص، كلها جوه المتصفح.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e2) { return false; }
    }
  };
  const dl = (name, text, type) => {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const outBox = (id) => '<div class="pbox"><b>الناتج</b><textarea id="' + id + '" rows="7" readonly></textarea></div>';

  // ---- URL -----------------------------------------------------------------------------------
  reg('url', 'ترميز الروابط', '🔗', {
    body: function () {
      return '<div class="pbox"><b>النص أو الرابط</b><textarea id="uIn" rows="5"></textarea></div>' +
        '<div class="filerow"><button type="button" id="uEnc" class="genbtn">ترميز</button><button type="button" id="uDec" class="ghost">فك الترميز</button><button type="button" id="uCp" class="ghost">انسخ</button></div>' +
        outBox('uOut') + '<div id="uMsg" class="hint"></div>';
    },
    bind: function () {
      const enc = $('#uEnc'), dec = $('#uDec'), cp = $('#uCp');
      if (enc) enc.onclick = function () {
        try { $('#uOut').value = encodeURIComponent(val('#uIn')); say('#uMsg', ''); } catch (e) { say('#uMsg', 'مش قادر أرمّز النص ده.'); }
      };
      if (dec) dec.onclick = function () {
        try { $('#uOut').value = decodeURIComponent(val('#uIn')); say('#uMsg', ''); } catch (e) { say('#uMsg', 'النص فيه % غلط مش بيتفك.'); }
      };
      if (cp) cp.onclick = async function () { say('#uMsg', (await copy(val('#uOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- JSON ----------------------------------------------------------------------------------
  reg('json', 'منسّق JSON', '{}', {
    body: function () {
      return '<div class="pbox"><b>JSON</b><textarea id="jsIn" rows="8" placeholder=\'{"name":"محمد","items":[1,2,3]}\'></textarea></div>' +
        '<div class="filerow"><button type="button" id="jsFmt" class="genbtn">رتّب</button><button type="button" id="jsMin" class="ghost">اضغط</button><button type="button" id="jsVal" class="ghost">افحص</button><button type="button" id="jsCp" class="ghost">انسخ</button></div>' +
        '<div class="facts" id="jsInfo" hidden></div>' + outBox('jsOut') + '<div id="jsMsg" class="hint"></div>';
    },
    bind: function () {
      const parse = function () {
        const t = val('#jsIn').trim();
        if (!t) { say('#jsMsg', 'الصق JSON الأول.'); return null; }
        try { return JSON.parse(t); } catch (e) { say('#jsMsg', window.arErr(e, 'JSON غلط — راجع الصياغة.')); return null; }
      };
      const f = $('#jsFmt');
      if (f) f.onclick = function () {
        const o = parse(); if (o === null) return;
        $('#jsOut').value = JSON.stringify(o, null, 2);
        say('#jsMsg', 'سليم ✓');
        const info = $('#jsInfo');
        if (info) { info.hidden = false; info.innerHTML = '<div>نوع الجذر: ' + (Array.isArray(o) ? 'مصفوفة' : typeof o) + (Array.isArray(o) ? ' · ' + o.length + ' عنصر' : '') + '</div>'; }
      };
      const m = $('#jsMin');
      if (m) m.onclick = function () { const o = parse(); if (o === null) return; $('#jsOut').value = JSON.stringify(o); say('#jsMsg', 'اتضغط.'); };
      const v = $('#jsVal');
      if (v) v.onclick = function () { const o = parse(); if (o === null) return; say('#jsMsg', 'JSON سليم ✓'); };
      const c = $('#jsCp');
      if (c) c.onclick = async function () { say('#jsMsg', (await copy(val('#jsOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- CSV ↔ JSON ----------------------------------------------------------------------------
  function parseCsv(text) {
    const rows = [];
    let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === ';') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
  }
  reg('csvjson', 'CSV ↔ JSON', '⇄', {
    body: function () {
      return '<div class="pbox"><b>CSV (أول سطر عناوين)</b><textarea id="cvIn" rows="6" placeholder="name,age&#10;محمد,23&#10;سارة,30"></textarea></div>' +
        '<div class="filerow"><button type="button" id="cvToJson" class="genbtn">CSV → JSON</button><button type="button" id="cvToCsv" class="ghost">JSON → CSV</button><button type="button" id="cvDl" class="ghost">نزّل CSV</button></div>' +
        outBox('cvOut') + '<div id="cvMsg" class="hint"></div>';
    },
    bind: function () {
      const toJson = $('#cvToJson');
      if (toJson) toJson.onclick = function () {
        const rows = parseCsv(val('#cvIn'));
        if (rows.length < 2) { say('#cvMsg', 'محتاج سطر عناوين وسطر بيانات على الأقل.'); return; }
        const head = rows[0].map((h) => h.trim());
        const objs = rows.slice(1).map((r) => { const o = {}; head.forEach((h, i) => { o[h] = r[i] == null ? '' : r[i]; }); return o; });
        $('#cvOut').value = JSON.stringify(objs, null, 2);
        say('#cvMsg', objs.length + ' صف اتحوّل.');
      };
      const toCsv = $('#cvToCsv');
      if (toCsv) toCsv.onclick = function () {
        let arr;
        try { arr = JSON.parse(val('#cvIn')); } catch (e) { say('#cvMsg', window.arErr(e, 'JSON غلط — راجع الصياغة.')); return; }
        if (!Array.isArray(arr) || !arr.length) { say('#cvMsg', 'لازم مصفوفة فيها عناصر.'); return; }
        const head = Object.keys(arr[0]);
        const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        const lines = [head.join(',')].concat(arr.map((o) => head.map((h) => cell(o[h])).join(',')));
        $('#cvOut').value = lines.join('\n');
        say('#cvMsg', arr.length + ' عنصر اتحوّل.');
      };
      const d = $('#cvDl');
      if (d) d.onclick = function () { const t = val('#cvOut'); if (!t) { say('#cvMsg', 'حوّل الأول.'); return; } dl('data.csv', t, 'text/csv;charset=utf-8'); };
    }
  });

  // ---- Hash ----------------------------------------------------------------------------------
  reg('hash', 'بصمة SHA', '#️⃣', {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="hsIn" rows="5"></textarea></div>' +
        '<div class="pbox"><b>النوع</b><select id="hsAlg"><option>SHA-256</option><option>SHA-1</option><option>SHA-512</option><option>SHA-384</option></select></div>' +
        '<div class="filerow"><button type="button" id="hsGo" class="genbtn">احسب البصمة</button><button type="button" id="hsCp" class="ghost">انسخ</button></div>' +
        outBox('hsOut') + '<div id="hsMsg" class="hint"></div>' +
        '<div class="hint">الحساب بيتم بمكتبة التشفير بتاعة المتصفح، والنص مش بيتسجل في أي مكان.</div>';
    },
    bind: function () {
      const go = $('#hsGo');
      if (go) go.onclick = async function () {
        const t = val('#hsIn');
        if (!t) { say('#hsMsg', 'اكتب نص الأول.'); return; }
        try {
          const alg = val('#hsAlg') || 'SHA-256';
          const buf = await crypto.subtle.digest(alg, new TextEncoder().encode(t));
          const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
          $('#hsOut').value = hex;
          say('#hsMsg', alg + ' · ' + hex.length * 4 + ' بت');
        } catch (e) { say('#hsMsg', 'المتصفح ده مش بيدعم الحساب ده (محتاج HTTPS).'); }
      };
      const c = $('#hsCp');
      if (c) c.onclick = async function () { say('#hsMsg', (await copy(val('#hsOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- HEX / Binary --------------------------------------------------------------------------
  reg('hex', 'نص ↔ HEX/ثنائي', '01', {
    body: function () {
      return '<div class="pbox"><b>المدخل</b><textarea id="hxIn" rows="5"></textarea></div>' +
        '<div class="filerow"><button type="button" id="hxToHex" class="genbtn">نص → HEX</button><button type="button" id="hxToBin" class="ghost">نص → ثنائي</button><button type="button" id="hxFromHex" class="ghost">HEX → نص</button><button type="button" id="hxFromBin" class="ghost">ثنائي → نص</button></div>' +
        outBox('hxOut') + '<div id="hxMsg" class="hint"></div>';
    },
    bind: function () {
      const bytes = (t) => Array.from(new TextEncoder().encode(t));
      const a = $('#hxToHex');
      if (a) a.onclick = function () { const t = val('#hxIn'); if (!t) { say('#hxMsg', 'اكتب نص.'); return; } $('#hxOut').value = bytes(t).map((b) => b.toString(16).padStart(2, '0')).join(' '); say('#hxMsg', ''); };
      const b = $('#hxToBin');
      if (b) b.onclick = function () { const t = val('#hxIn'); if (!t) { say('#hxMsg', 'اكتب نص.'); return; } $('#hxOut').value = bytes(t).map((x) => x.toString(2).padStart(8, '0')).join(' '); say('#hxMsg', ''); };
      const c = $('#hxFromHex');
      if (c) c.onclick = function () {
        const parts = val('#hxIn').replace(/0x/gi, '').split(/[^0-9a-fA-F]+/).filter(Boolean);
        if (!parts.length) { say('#hxMsg', 'اكتب HEX زي: 41 42 43'); return; }
        try { $('#hxOut').value = new TextDecoder().decode(new Uint8Array(parts.map((h) => parseInt(h, 16)))); say('#hxMsg', ''); }
        catch (e) { say('#hxMsg', 'فيه بايت غلط في HEX.'); }
      };
      const d = $('#hxFromBin');
      if (d) d.onclick = function () {
        const parts = val('#hxIn').split(/\s+/).filter(Boolean);
        if (!parts.length) { say('#hxMsg', 'اكتب بايتات ثنائية زي: 01000001'); return; }
        try { $('#hxOut').value = new TextDecoder().decode(new Uint8Array(parts.map((x) => parseInt(x, 2)))); say('#hxMsg', ''); }
        catch (e) { say('#hxMsg', 'فيه بايت غلط في الثنائي.'); }
      };
    }
  });

  // ---- HTML entities -------------------------------------------------------------------------
  reg('entities', 'رموز HTML', '&amp;', {
    body: function () {
      return '<div class="pbox"><b>المدخل</b><textarea id="enIn" rows="5"></textarea></div>' +
        '<div class="filerow"><button type="button" id="enEnc" class="genbtn">ترميز</button><button type="button" id="enDec" class="ghost">فك</button><button type="button" id="enCp" class="ghost">انسخ</button></div>' +
        outBox('enOut') + '<div id="enMsg" class="hint"></div>';
    },
    bind: function () {
      const a = $('#enEnc');
      if (a) a.onclick = function () { $('#enOut').value = esc(val('#enIn')); say('#enMsg', ''); };
      const b = $('#enDec');
      if (b) b.onclick = function () {
        const d = document.createElement('textarea'); d.innerHTML = val('#enIn');
        $('#enOut').value = d.value; say('#enMsg', '');
      };
      const c = $('#enCp');
      if (c) c.onclick = async function () { say('#enMsg', (await copy(val('#enOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- UUID ----------------------------------------------------------------------------------
  reg('uuid', 'مولّد UUID', '🆔', {
    body: function () {
      return '<div class="pbox"><b>عدد الـ UUID</b><input id="uuN" type="number" min="1" max="200" value="1"></div>' +
        '<div class="filerow"><button type="button" id="uuGo" class="genbtn">ولّد</button><button type="button" id="uuCp" class="ghost">انسخ الكل</button></div>' +
        outBox('uuOut') + '<div id="uuMsg" class="hint"></div>';
    },
    bind: function () {
      const gen = function () {
        const n = Math.max(1, Math.min(200, Number(val('#uuN')) || 1));
        const list = [];
        for (let i = 0; i < n; i++) list.push(crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = crypto.getRandomValues(new Uint8Array(1))[0] % 16; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16); }));
        $('#uuOut').value = list.join('\n');
        say('#uuMsg', n + ' واحد.');
      };
      const g = $('#uuGo'); if (g) g.onclick = gen;
      const c = $('#uuCp'); if (c) c.onclick = async function () { say('#uuMsg', (await copy(val('#uuOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
      gen();
    }
  });

  // ---- Timestamp -----------------------------------------------------------------------------
  reg('stamp', 'الوقت والتاريخ', '🕒', {
    body: function () {
      return '<div class="facts" id="stNow"></div>' +
        '<div class="pbox"><b>رقم (ثواني أو مللي ثانية)</b><input id="stTs" inputmode="numeric" placeholder="1733600000"></div>' +
        '<div class="filerow"><button type="button" id="stGo" class="genbtn">حوّل لوقت</button><button type="button" id="stNowBtn" class="ghost">وقت دلوقتي</button></div>' +
        '<div class="facts" id="stOut" hidden></div><div id="stMsg" class="hint"></div>';
    },
    bind: function () {
      const show = function () {
        const n = $('#stNow'); if (!n) return;
        const d = new Date();
        n.innerHTML = '<div><b>' + esc(d.toLocaleString('ar-EG', { dateStyle: 'full', timeStyle: 'medium' })) + '</b></div>' +
          '<div>ثواني: ' + Math.floor(d.getTime() / 1000) + '</div><div>مللي: ' + d.getTime() + '</div>';
      };
      show();
      const t = setInterval(show, 1000);
      window.__stampTimer = t;
      const go = $('#stGo');
      if (go) go.onclick = function () {
        let v = Number(val('#stTs').trim());
        if (!isFinite(v) || v <= 0) { say('#stMsg', 'اكتب رقم صحيح.'); return; }
        if (v < 1e11) v *= 1000;
        const d = new Date(v);
        const out = $('#stOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + esc(d.toLocaleString('ar-EG', { dateStyle: 'full', timeStyle: 'medium' })) + '</b></div>' +
            '<div>ISO: ' + esc(d.toISOString()) + '</div><div>UTC: ' + esc(d.toUTCString()) + '</div>';
        }
        say('#stMsg', '');
      };
      const nb = $('#stNowBtn');
      if (nb) nb.onclick = function () { const e = $('#stTs'); if (e) e.value = String(Math.floor(Date.now() / 1000)); go && go.click(); };
    }
  });

  // ---- أنظمة العد ----------------------------------------------------------------------------
  reg('radix', 'تحويل أنظمة العد', '10', {
    body: function () {
      return '<div class="pbox"><b>الرقم</b><input id="rxVal" inputmode="text" placeholder="مثال: 255 أو ff أو 11111111"></div>' +
        '<div class="pbox"><b>نظامه</b><select id="rxFrom"><option value="10">عشري</option><option value="16">ست عشري HEX</option><option value="2">ثنائي</option><option value="8">ثماني</option></select></div>' +
        '<div class="filerow"><button type="button" id="rxGo" class="genbtn">حوّل</button></div>' +
        '<div class="facts" id="rxOut" hidden></div><div id="rxMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#rxGo');
      if (!go) return;
      go.onclick = function () {
        const raw = val('#rxVal').trim().replace(/^0x/i, '');
        const base = Number(val('#rxFrom')) || 10;
        const n = parseInt(raw, base);
        if (!isFinite(n)) { say('#rxMsg', 'الرقم مش سليم في النظام ده.'); return; }
        const out = $('#rxOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div>عشري: <b>' + n + '</b></div><div>HEX: ' + n.toString(16).toUpperCase() + '</div>' +
            '<div>ثنائي: ' + n.toString(2) + '</div><div>ثماني: ' + n.toString(8) + '</div>';
        }
        say('#rxMsg', '');
      };
    }
  });

  // ---- ترتيب الأسطر --------------------------------------------------------------------------
  reg('sortlines', 'ترتيب الأسطر', '↕', {
    body: function () {
      return '<div class="pbox"><b>الأسطر</b><textarea id="slIn" rows="7"></textarea></div>' +
        '<div class="filerow"><button type="button" class="ghost" data-sl="az">أبجدي تصاعدي</button><button type="button" class="ghost" data-sl="za">تنازلي</button>' +
        '<button type="button" class="ghost" data-sl="num">رقمي</button><button type="button" class="ghost" data-sl="len">بالطول</button>' +
        '<button type="button" class="ghost" data-sl="rev">اعكس</button><button type="button" class="ghost" data-sl="uniq">شيل المكرر</button>' +
        '<button type="button" id="slCp" class="genbtn">انسخ</button></div>' +
        outBox('slOut') + '<div id="slMsg" class="hint"></div>';
    },
    bind: function () {
      const run = function (mode) {
        const src = val('#slIn');
        if (!src.trim()) { say('#slMsg', 'اكتب أسطر الأول.'); return; }
        let lines = src.split('\n');
        if (mode === 'az') lines.sort((a, b) => a.localeCompare(b, 'ar'));
        else if (mode === 'za') lines.sort((a, b) => b.localeCompare(a, 'ar'));
        else if (mode === 'num') lines.sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0));
        else if (mode === 'len') lines.sort((a, b) => a.length - b.length);
        else if (mode === 'rev') lines.reverse();
        else if (mode === 'uniq') { const seen = new Set(); lines = lines.filter((l) => { if (seen.has(l)) return false; seen.add(l); return true; }); }
        $('#slOut').value = lines.join('\n');
        say('#slMsg', lines.length + ' سطر.');
      };
      document.querySelectorAll('[data-sl]').forEach(function (b) { b.onclick = function () { run(b.dataset.sl); }; });
      const c = $('#slCp'); if (c) c.onclick = async function () { say('#slMsg', (await copy(val('#slOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- Slug ----------------------------------------------------------------------------------
  reg('slug', 'مولّد الروابط (Slug)', '🔤', {
    body: function () {
      return '<div class="pbox"><b>العنوان</b><input id="sgIn" placeholder="مثال: أفضل 10 أدوات ذكاء اصطناعي"></div>' +
        '<div class="filerow"><button type="button" id="sgGo" class="genbtn">ولّد</button><button type="button" id="sgCp" class="ghost">انسخ</button></div>' +
        outBox('sgOut') + '<div id="sgMsg" class="hint"></div>' +
        '<div class="hint">العربي بيتحوّل لصيغة إنجليزية مقروءة، والمسافات بتبقى شرطات.</div>';
    },
    bind: function () {
      const tr = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'h', 'ء': 'a', 'ئ': 'e', 'ؤ': 'o' };
      const go = $('#sgGo');
      if (!go) return;
      go.onclick = function () {
        let t = val('#sgIn').trim();
        if (!t) { say('#sgMsg', 'اكتب عنوان.'); return; }
        t = t.toLowerCase().replace(/[\u0621-\u064A]/g, (c) => (tr[c] != null ? tr[c] : ''));
        t = t.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
        $('#sgOut').value = t;
        say('#sgMsg', t ? '' : 'مش قادر أطلّع رابط من النص ده، جرّب كلمات لاتينية أو عربية واضحة.');
      };
      const c = $('#sgCp'); if (c) c.onclick = async function () { say('#sgMsg', (await copy(val('#sgOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- JWT -----------------------------------------------------------------------------------
  reg('jwt', 'فك JWT', '🎫', {
    body: function () {
      return '<div class="pbox"><b>التوكن</b><textarea id="jwIn" rows="5" placeholder="eyJhbGciOi..."></textarea></div>' +
        '<div class="filerow"><button type="button" id="jwGo" class="genbtn">فك</button></div>' +
        '<div class="facts" id="jwHead" hidden></div><div class="pbox"><b>المحتوى</b><textarea id="jwOut" rows="7" readonly></textarea></div>' +
        '<div id="jwMsg" class="hint"></div><div class="hint">الفك بيقرأ التوكن بس — مفيش تحقق من التوقيع، فمتستخدمهوش كتأمين.</div>';
    },
    bind: function () {
      const go = $('#jwGo');
      if (!go) return;
      go.onclick = function () {
        const t = val('#jwIn').trim();
        const parts = t.split('.');
        if (parts.length < 2) { say('#jwMsg', 'التوكن لازم يكون 3 أجزاء بينهم نقط.'); return; }
        const dec = function (s) {
          const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
          const bytes = Uint8Array.from(b, (c) => c.charCodeAt(0));
          return new TextDecoder().decode(bytes);
        };
        try {
          const head = JSON.parse(dec(parts[0]));
          const body = JSON.parse(dec(parts[1]));
          $('#jwOut').value = JSON.stringify(body, null, 2);
          const h = $('#jwHead');
          if (h) { h.hidden = false; h.innerHTML = '<div>الخوارزمية: <b>' + esc(head.alg || '—') + '</b>' + (body.exp ? (' · بينتهي: ' + esc(new Date(body.exp * 1000).toLocaleString('ar-EG'))) : '') + '</div>'; }
          say('#jwMsg', 'اتفك (من غير تحقق من التوقيع).');
        } catch (e) { say('#jwMsg', 'التوكن مش سليم أو مش JSON.'); }
      };
    }
  });

  // ---- تحليل رابط ----------------------------------------------------------------------------
  reg('urlparse', 'تحليل رابط', '🧭', {
    body: function () {
      return '<div class="pbox"><b>الرابط</b><input id="upIn" placeholder="https://example.com/path?x=1&y=2#top"></div>' +
        '<div class="filerow"><button type="button" id="upGo" class="genbtn">حلّل</button></div>' +
        '<div class="facts" id="upOut" hidden></div><div id="upMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#upGo');
      if (!go) return;
      go.onclick = function () {
        let t = val('#upIn').trim();
        if (!t) { say('#upMsg', 'اكتب رابط.'); return; }
        if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
        let u;
        try { u = new URL(t); } catch (e) { say('#upMsg', 'الرابط مش سليم.'); return; }
        const params = [];
        u.searchParams.forEach((v, k) => params.push('<div>' + esc(k) + ' = ' + esc(v) + '</div>'));
        const out = $('#upOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div>البروتوكول: ' + esc(u.protocol) + '</div><div>الدومين: ' + esc(u.hostname) + '</div>' +
            '<div>المنفذ: ' + esc(u.port || '(افتراضي)') + '</div><div>المسار: ' + esc(u.pathname) + '</div>' +
            '<div>الهاش: ' + esc(u.hash || '—') + '</div>' + (params.length ? '<div>الپاراميترات:</div>' + params.join('') : '<div>مفيش پاراميترات.</div>');
        }
        say('#upMsg', '');
      };
    }
  });

  // ---- أرقام رومانية -------------------------------------------------------------------------
  reg('roman', 'أرقام رومانية', 'Ⅻ', {
    body: function () {
      return '<div class="pbox"><b>رقم أو روماني</b><input id="rmIn" placeholder="مثال: 1994 أو MCMXCIV"></div>' +
        '<div class="filerow"><button type="button" id="rmGo" class="genbtn">حوّل</button></div>' +
        '<div class="facts" id="rmOut" hidden></div><div id="rmMsg" class="hint"></div>';
    },
    bind: function () {
      const map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
      const go = $('#rmGo');
      if (!go) return;
      go.onclick = function () {
        const t = val('#rmIn').trim().toUpperCase();
        const out = $('#rmOut');
        if (!t) { say('#rmMsg', 'اكتب رقم.'); return; }
        if (/^\d+$/.test(t)) {
          let n = Number(t);
          if (n < 1 || n > 3999) { say('#rmMsg', 'من 1 لـ 3999 بس.'); return; }
          let r = '';
          map.forEach(([v, s]) => { while (n >= v) { r += s; n -= v; } });
          if (out) { out.hidden = false; out.innerHTML = '<div><b>' + r + '</b></div>'; }
          say('#rmMsg', '');
        } else {
          const vals = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
          let sum = 0, ok = true;
          for (let i = 0; i < t.length; i++) {
            const c = vals[t[i]];
            if (!c) { ok = false; break; }
            const nx = vals[t[i + 1]] || 0;
            sum += c < nx ? -c : c;
          }
          if (!ok) { say('#rmMsg', 'فيه حرف مش روماني.'); return; }
          if (out) { out.hidden = false; out.innerHTML = '<div><b>' + sum + '</b></div>'; }
          say('#rmMsg', '');
        }
      };
    }
  });

  // ---- نص تجريبي -----------------------------------------------------------------------------
  reg('lorem', 'نص تجريبي', '📄', {
    body: function () {
      return '<div class="pbox"><b>عدد الفقرات</b><input id="lrN" type="number" min="1" max="20" value="3"></div>' +
        '<div class="pbox"><b>اللغة</b><select id="lrLang"><option value="ar">عربي</option><option value="en">إنجليزي</option></select></div>' +
        '<div class="filerow"><button type="button" id="lrGo" class="genbtn">ولّد</button><button type="button" id="lrCp" class="ghost">انسخ</button></div>' +
        outBox('lrOut') + '<div id="lrMsg" class="hint"></div>';
    },
    bind: function () {
      const ar = 'المنصة الذكية تساعدك على تحويل الفكرة إلى مشروع حقيقي خطوة بخطوة. الكتابة الواضحة تجعل الفكرة أقرب للناس، والتفاصيل الصغيرة هي التي تصنع الفرق في النهاية. جرب، قيس، وحسّن ثم كرر.'.split(' ');
      const en = 'the quick brown fox jumps over the lazy dog while the platform turns a small idea into something people can actually use every single day'.split(' ');
      const go = $('#lrGo');
      if (!go) return;
      go.onclick = function () {
        const n = Math.max(1, Math.min(20, Number(val('#lrN')) || 3));
        const words = val('#lrLang') === 'en' ? en : ar;
        const paras = [];
        for (let p = 0; p < n; p++) {
          const len = 25 + ((p * 7) % 20);
          const sent = [];
          for (let i = 0; i < len; i++) sent.push(words[(i * 3 + p * 5) % words.length]);
          let s = sent.join(' ');
          s = s.charAt(0).toUpperCase() + s.slice(1) + '.';
          paras.push(s);
        }
        $('#lrOut').value = paras.join('\n\n');
        say('#lrMsg', n + ' فقرة.');
      };
      const c = $('#lrCp'); if (c) c.onclick = async function () { say('#lrMsg', (await copy(val('#lrOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  window.__tools60b = ['url', 'json', 'csvjson', 'hash', 'hex', 'entities', 'uuid', 'stamp', 'radix', 'sortlines', 'slug', 'jwt', 'urlparse', 'roman', 'lorem'];
})();
