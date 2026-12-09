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

  // ---- JSON ----------------------------------------------------------------------------------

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

  // ---- Hash ----------------------------------------------------------------------------------

  // ---- HEX / Binary --------------------------------------------------------------------------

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

  // ---- Timestamp -----------------------------------------------------------------------------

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
      return '<div class="hint">الصق الأسطر، والأداة ترتّبها أبجديًا تصاعدي أو تنازلي.</div>' +
      '<div class="pbox"><b>الأسطر</b><textarea id="slIn" rows="7"></textarea></div>' +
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

  // ---- تحليل رابط ----------------------------------------------------------------------------

  // ---- أرقام رومانية -------------------------------------------------------------------------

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

  window.__tools60b = [ 'entities',  'radix',  'sortlines',  'slug',  'lorem'];
})();
