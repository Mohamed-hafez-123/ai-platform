// أدوات إضافية: كل أداة بتشتغل جوه المتصفح بجد، ومفيش ولا زرار بيعمل حاجة وهمية.
// كل واحدة بتتسجّل في نفس شاشة الأدوات (tools.js) فبترجع لنفس المكان اللي جيت منه.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const mk = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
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
  const dl = (name, text, type) => {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const num = (v) => { const n = Number(String(v).replace(/[٫,]/g, '.').trim()); return isFinite(n) ? n : null; };
  const fmt = (n, d) => {
    if (!isFinite(n)) return '—';
    const r = Math.round(n * Math.pow(10, d == null ? 4 : d)) / Math.pow(10, d == null ? 4 : d);
    return String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  const toast = (msg) => { try { if (window.toast) return window.toast(msg); } catch (e) {} };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };

  // حساب تعبير رياضي من غير eval: تحويل لنظام RPN ثم حساب.
  // وضع الزوايا: راديان (الافتراضي، زي الأول) أو درجات. الدوال المثلثية والعكسية بتتبع الاختيار.
  let degMode = false;
  const degTrig = (f) => function (v) { return f(degMode ? v * Math.PI / 180 : v); };
  const invTrig = (f) => function (v) { return degMode ? f(v) * 180 / Math.PI : f(v); };
  const factFn = function (n) {
    if (n < 0 || n !== Math.floor(n) || n > 170) throw new Error('المضروب بياخد عدد صحيح من 0 لـ 170');
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  };
  function evalExpr(src) {
    const t = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/٫/g, '.').replace(/(\d+(?:\.\d+)?)\s*!/g, 'fact($1)');
    const tokens = t.match(/\d+\.?\d*|[a-zA-Z]+|\*\*|\S/g) || [];
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3, '**': 3 };
    const fn1 = { sin: degTrig(Math.sin), cos: degTrig(Math.cos), tan: degTrig(Math.tan), asin: invTrig(Math.asin), acos: invTrig(Math.acos), atan: invTrig(Math.atan), sqrt: Math.sqrt, cbrt: Math.cbrt, exp: Math.exp, log: Math.log10, ln: Math.log, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, fact: factFn };
    const out = [], ops = [];
    for (const tk of tokens) {
      if (/^\d/.test(tk)) out.push(parseFloat(tk));
      else if (tk === 'pi') out.push(Math.PI);
      else if (tk === 'e') out.push(Math.E);
      else if (fn1[tk]) ops.push(tk);
      else if (tk === '(') ops.push('(');
      else if (tk === ')') {
        while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
        if (!ops.length) throw new Error('قوس مقفول زيادة');
        ops.pop();
        if (ops.length && fn1[ops[ops.length - 1]]) out.push(ops.pop());
      } else if (prec[tk]) {
        while (ops.length && prec[ops[ops.length - 1]] && (prec[ops[ops.length - 1]] > prec[tk] || (prec[ops[ops.length - 1]] === prec[tk] && tk !== '^' && tk !== '**'))) out.push(ops.pop());
        ops.push(tk);
      } else throw new Error('رمز مش معروف: ' + tk);
    }
    while (ops.length) { const o = ops.pop(); if (o === '(') throw new Error('قوس مش مقفول'); out.push(o); }
    const st = [];
    for (const tk of out) {
      if (typeof tk === 'number') st.push(tk);
      else if (fn1[tk]) { const a = st.pop(); if (a === undefined) throw new Error('ناقص رقم'); st.push(fn1[tk](a)); }
      else {
        const b = st.pop(), a = st.pop();
        if (a === undefined || b === undefined) throw new Error('التعبير ناقص');
        st.push(tk === '+' ? a + b : tk === '-' ? a - b : tk === '*' ? a * b : tk === '/' ? a / b : tk === '%' ? a % b : Math.pow(a, b));
      }
    }
    if (st.length !== 1) throw new Error('مش قادر أفهم التعبير ده');
    if (!isFinite(st[0])) throw new Error('الناتج مش رقم سليم (قسمة على صفر؟)');
    return st[0];
  }

  // ---- 1) حاسبة علمية ------------------------------------------------------------------------
  reg('calc', 'حاسبة علمية', '🧮', {
    body: function () {
      return '<div class="pbox"><b>التعبير</b>' +
        '<input id="clIn" inputmode="text" placeholder="مثال: 2+3*4 أو sqrt(16)+sin(pi/2)" style="width:100%">' +
        '<div class="hint">مسموح: + - * / % ^ ( ) و ! للمضروب، والدوال sin cos tan asin acos atan sqrt cbrt exp log ln abs round floor ceil fact، والثوابت pi و e.</div></div>' +
        '<div class="filerow"><button type="button" id="clRad" class="ghost on">راديان</button><button type="button" id="clDeg" class="ghost">درجات</button></div>' +
        '<div class="hint" id="clMode">الزوايا بالراديان: sin(pi/2) = 1. لو عايز sin(30) = 0.5 اختار «درجات».</div>' +
        '<div class="filerow"><button type="button" id="clGo" class="genbtn">احسب</button>' +
        '<button type="button" id="clCopy" class="ghost">انسخ الناتج</button></div>' +
        '<div id="clMsg" class="hint"></div>' +
        '<div class="facts" id="clOut" hidden></div>';
    },
    bind: function () {
      const run = function () {
        const src = val('#clIn').trim();
        const out = $('#clOut');
        if (!src) { say('#clMsg', 'اكتب التعبير الأول.'); if (out) out.hidden = true; return; }
        try {
          const r = evalExpr(src);
          if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(fmt(r, 6)) + '</b></div><div class="hint">' + esc(src) + '</div>'; }
          say('#clMsg', '');
          out.dataset.v = String(r);
        } catch (e) { say('#clMsg', window.arErr(e)); if (out) out.hidden = true; }
      };
      const setMode = function (deg) {
        degMode = !!deg;
        const rad = $('#clRad'), dg = $('#clDeg');
        if (rad) rad.classList.toggle('on', !degMode);
        if (dg) dg.classList.toggle('on', degMode);
        const m = $('#clMode');
        if (m) m.textContent = degMode ? 'الزوايا بالدرجات: sin(30) = 0.5، و asin(0.5) = 30.' : 'الزوايا بالراديان: sin(pi/2) = 1. لو عايز sin(30) = 0.5 اختار «درجات».';
        if ($('#clIn') && val('#clIn').trim()) run();
      };
      const radBtn = $('#clRad'); if (radBtn) radBtn.onclick = function () { setMode(false); };
      const degBtn = $('#clDeg'); if (degBtn) degBtn.onclick = function () { setMode(true); };
      const go = $('#clGo'); if (go) go.onclick = run;
      const inp = $('#clIn');
      if (inp) inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } };
      const cp = $('#clCopy');
      if (cp) cp.onclick = async function () {
        const v = $('#clOut') && $('#clOut').dataset.v;
        if (!v) { say('#clMsg', 'احسب الأول.'); return; }
        say('#clMsg', (await copy(v)) ? 'اتنسخ.' : 'النسخ مش متاح في المتصفح ده.');
      };
    }
  });

  // ---- 2) محوّل وحدات -------------------------------------------------------------------------
  const UNITS = {
    'طول': { 'متر': 1, 'سنتيمتر': 0.01, 'مليمتر': 0.001, 'كيلومتر': 1000, 'ميل': 1609.344, 'قدم': 0.3048, 'بوصة': 0.0254, 'ياردة': 0.9144 },
    'وزن': { 'كيلوجرام': 1, 'جرام': 0.001, 'ملليجرام': 1e-6, 'طن': 1000, 'باوند': 0.45359237, 'أونصة': 0.028349523125 },
    'حجم': { 'لتر': 1, 'ملليلتر': 0.001, 'متر مكعب': 1000, 'جالون أمريكي': 3.785411784, 'كوب': 0.2365882365 },
    'مساحة': { 'متر مربع': 1, 'كيلومتر مربع': 1e6, 'سنتيمتر مربع': 1e-4, 'فدان': 4046.8564224, 'هكتار': 10000, 'قدم مربع': 0.09290304 },
    'سرعة': { 'متر/ثانية': 1, 'كم/ساعة': 0.277777778, 'ميل/ساعة': 0.44704, 'عقدة': 0.514444444 },
    'بيانات': { 'بايت': 1, 'كيلوبايت': 1024, 'ميجابايت': 1048576, 'جيجابايت': 1073741824, 'تيرابايت': 1099511627776 },
    'زمن': { 'ثانية': 1, 'دقيقة': 60, 'ساعة': 3600, 'يوم': 86400, 'أسبوع': 604800, 'سنة (365 يوم)': 31536000 },
    // الحرارة مش ضرب في معامل: ليها نقطة بداية مختلفة، فبتتحوّل لكلفن في النص.
    'حرارة': { 'سيلزيوس': 1, 'فهرنهايت': 1, 'كلفن': 1 }
  };
  reg('units', 'محوّل الوحدات', '📐', {
    body: function () {
      const cats = Object.keys(UNITS);
      return '<div class="pbox"><b>النوع</b><select id="unCat">' +
        cats.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('') +
        '</select></div>' +
        '<div class="pbox"><b>من</b><input id="unVal" inputmode="decimal" value="1"><select id="unFrom"></select></div>' +
        '<div class="pbox"><b>إلى</b><select id="unTo"></select></div>' +
        '<div class="filerow"><button type="button" id="unGo" class="genbtn">حوّل</button></div>' +
        '<div id="unMsg" class="hint"></div><div class="facts" id="unOut" hidden></div>';
    },
    bind: function () {
      const fill = function () {
        const cat = val('#unCat') || 'طول';
        const keys = Object.keys(UNITS[cat] || {});
        const from = $('#unFrom'), to = $('#unTo');
        if (from) from.innerHTML = keys.map((k) => '<option>' + esc(k) + '</option>').join('');
        if (to) to.innerHTML = keys.map((k, i) => '<option' + (i === 1 ? ' selected' : '') + '>' + esc(k) + '</option>').join('');
      };
      const cat = $('#unCat'); if (cat) cat.onchange = fill;
      fill();
      const go = $('#unGo');
      if (go) go.onclick = function () {
        const c = val('#unCat'), f = val('#unFrom'), t = val('#unTo');
        const n = num(val('#unVal'));
        if (n === null) { say('#unMsg', 'اكتب رقم صحيح.'); return; }
        const table = UNITS[c] || {};
        if (!table[f] || !table[t]) { say('#unMsg', 'اختار وحدتين.'); return; }
        let r;
        if (c === 'حرارة') {
          const toK = { 'سيلزيوس': (v) => v + 273.15, 'فهرنهايت': (v) => (v - 32) * 5 / 9 + 273.15, 'كلفن': (v) => v };
          const fromK = { 'سيلزيوس': (v) => v - 273.15, 'فهرنهايت': (v) => (v - 273.15) * 9 / 5 + 32, 'كلفن': (v) => v };
          if (toK[f](n) < 0) { say('#unMsg', 'الحرارة دي أقل من الصفر المطلق، راجع الرقم.'); return; }
          r = fromK[t](toK[f](n));
        } else {
          r = n * table[f] / table[t];
        }
        const out = $('#unOut');
        if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(fmt(r, 6)) + ' ' + esc(t) + '</b></div><div class="hint">' + esc(fmt(n, 6)) + ' ' + esc(f) + ' = ' + esc(fmt(r, 6)) + ' ' + esc(t) + '</div>'; }
        say('#unMsg', '');
      };
    }
  });

  // ---- 3) حاسبة النسبة -----------------------------------------------------------------------
  reg('pct', 'حاسبة النسبة المئوية', '％', {
    body: function () {
      return '<div class="pbox"><b>كام في المية من رقم؟</b><div class="filerow"><input id="paA" inputmode="decimal" placeholder="النسبة %"><input id="paB" inputmode="decimal" placeholder="الرقم"></div><button type="button" id="paGo1" class="ghost">احسب</button><div id="paO1" class="hint"></div></div>' +
        '<div class="pbox"><b>رقم ده كام في المية من رقم تاني؟</b><div class="filerow"><input id="pbA" inputmode="decimal" placeholder="الجزء"><input id="pbB" inputmode="decimal" placeholder="الكل"></div><button type="button" id="pbGo" class="ghost">احسب</button><div id="pbO" class="hint"></div></div>' +
        '<div class="pbox"><b>نسبة التغيّر من رقم لرقم</b><div class="filerow"><input id="pcA" inputmode="decimal" placeholder="قبل"><input id="pcB" inputmode="decimal" placeholder="بعد"></div><button type="button" id="pcGo" class="ghost">احسب</button><div id="pcO" class="hint"></div></div>';
    },
    bind: function () {
      const w = function (btn, fn) { const b = $(btn); if (b) b.onclick = fn; };
      w('#paGo1', function () {
        const a = num(val('#paA')), b = num(val('#paB'));
        if (a === null || b === null) { say('#paO1', 'اكتب الرقمين.'); return; }
        say('#paO1', fmt(a) + '% من ' + fmt(b) + ' = ' + fmt(a * b / 100, 4));
      });
      w('#pbGo', function () {
        const a = num(val('#pbA')), b = num(val('#pbB'));
        if (a === null || b === null || b === 0) { say('#pbO', 'اكتب رقمين، والكل مش صفر.'); return; }
        say('#pbO', fmt(a) + ' من ' + fmt(b) + ' = ' + fmt(a / b * 100, 4) + '%');
      });
      w('#pcGo', function () {
        const a = num(val('#pcA')), b = num(val('#pcB'));
        if (a === null || b === null || a === 0) { say('#pcO', 'اكتب رقمين، والرقم الأول مش صفر.'); return; }
        const d = (b - a) / a * 100;
        say('#pcO', (d >= 0 ? 'زيادة ' : 'نقص ') + fmt(Math.abs(d), 4) + '% (' + fmt(a) + ' ← ' + fmt(b) + ')');
      });
    }
  });

  // ---- 4) حاسبة الأقساط ----------------------------------------------------------------------
  reg('loan', 'حاسبة القسط', '🏦', {
    body: function () {
      return '<div class="pbox"><b>المبلغ</b><input id="lnP" inputmode="decimal" placeholder="مثال: 100000"></div>' +
        '<div class="pbox"><b>الفايدة السنوية %</b><input id="lnR" inputmode="decimal" placeholder="مثال: 12"></div>' +
        '<div class="pbox"><b>المدة بالشهور</b><input id="lnN" inputmode="decimal" placeholder="مثال: 24"></div>' +
        '<div class="filerow"><button type="button" id="lnGo" class="genbtn">احسب القسط</button></div>' +
        '<div id="lnMsg" class="hint"></div><div class="facts" id="lnOut" hidden></div>' +
        '<div class="hint">الحساب تقديري: البنك بيضيف مصاريف إدارية وتأمين ممكن تغيّر الرقم النهائي.</div>';
    },
    bind: function () {
      const go = $('#lnGo');
      if (!go) return;
      go.onclick = function () {
        const P = num(val('#lnP')), r = num(val('#lnR')), n = num(val('#lnN'));
        if (P === null || r === null || n === null || P <= 0 || n <= 0) { say('#lnMsg', 'اكتب مبلغ ومدة أكبر من صفر.'); return; }
        const i = r / 100 / 12;
        const m = i === 0 ? P / n : P * i / (1 - Math.pow(1 + i, -n));
        const total = m * n;
        const out = $('#lnOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>القسط الشهري: ' + esc(fmt(m, 2)) + '</b></div>' +
            '<div>إجمالي اللي هتدفعه: ' + esc(fmt(total, 2)) + '</div>' +
            '<div>الفايدة: ' + esc(fmt(total - P, 2)) + ' (' + esc(fmt((total - P) / P * 100, 2)) + '% من المبلغ)</div>';
        }
        say('#lnMsg', '');
      };
    }
  });

  // ---- 5) ضريبة القيمة المضافة ---------------------------------------------------------------
  reg('vat', 'حاسبة الضريبة', '🧾', {
    body: function () {
      return '<div class="pbox"><b>المبلغ</b><input id="vtA" inputmode="decimal" placeholder="مثال: 1000"></div>' +
        '<div class="pbox"><b>نسبة الضريبة %</b><input id="vtR" inputmode="decimal" value="14"></div>' +
        '<div class="filerow"><button type="button" id="vtAdd" class="genbtn">ضيف الضريبة</button><button type="button" id="vtRem" class="ghost">شيل الضريبة</button></div>' +
        '<div id="vtMsg" class="hint"></div><div class="facts" id="vtOut" hidden></div>';
    },
    bind: function () {
      const calc = function (mode) {
        const a = num(val('#vtA')), r = num(val('#vtR'));
        if (a === null || r === null) { say('#vtMsg', 'اكتب المبلغ والنسبة.'); return; }
        const out = $('#vtOut');
        let base, tax, total;
        if (mode === 'add') { base = a; tax = a * r / 100; total = a + tax; }
        else { total = a; base = a / (1 + r / 100); tax = total - base; }
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>الإجمالي: ' + esc(fmt(total, 2)) + '</b></div>' +
            '<div>قبل الضريبة: ' + esc(fmt(base, 2)) + '</div>' +
            '<div>الضريبة (' + esc(fmt(r)) + '%): ' + esc(fmt(tax, 2)) + '</div>';
        }
        say('#vtMsg', '');
      };
      const a = $('#vtAdd'); if (a) a.onclick = function () { calc('add'); };
      const b = $('#vtRem'); if (b) b.onclick = function () { calc('rem'); };
    }
  });

  // ---- 6) حاسبة العمر ------------------------------------------------------------------------
  reg('age', 'حاسبة العمر', '🎂', {
    body: function () {
      return '<div class="pbox"><b>تاريخ الميلاد</b><input id="agD" type="date"></div>' +
        '<div class="filerow"><button type="button" id="agGo" class="genbtn">احسب</button></div>' +
        '<div id="agMsg" class="hint"></div><div class="facts" id="agOut" hidden></div>';
    },
    bind: function () {
      const go = $('#agGo');
      if (!go) return;
      go.onclick = function () {
        const v = val('#agD');
        if (!v) { say('#agMsg', 'اختار التاريخ الأول.'); return; }
        const b = new Date(v + 'T00:00:00');
        const now = new Date();
        if (isNaN(b.getTime()) || b > now) { say('#agMsg', 'التاريخ لازم يكون في الماضي.'); return; }
        let y = now.getFullYear() - b.getFullYear();
        let m = now.getMonth() - b.getMonth();
        let d = now.getDate() - b.getDate();
        if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        const days = Math.floor((now - b) / 86400000);
        const next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
        if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next.setFullYear(now.getFullYear() + 1);
        const left = Math.ceil((next - now) / 86400000);
        const out = $('#agOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + y + ' سنة و ' + m + ' شهر و ' + d + ' يوم</b></div>' +
            '<div>يعني ' + fmt(days) + ' يوم</div>' +
            '<div>عيد الميلاد الجاي بعد ' + left + ' يوم</div>';
        }
        say('#agMsg', '');
      };
    }
  });

  // ---- 7) عدّاد الكلمات ----------------------------------------------------------------------
  reg('wc', 'عدّاد الكلمات', '🔢', {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="wcIn" rows="7" placeholder="الصق النص هنا..."></textarea></div>' +
        '<div class="facts" id="wcOut"><div>لسه مفيش نص.</div></div>' +
        '<div class="filerow"><button type="button" id="wcClear" class="ghost">فضّي</button></div>';
    },
    bind: function () {
      const upd = function () {
        const t = val('#wcIn');
        const out = $('#wcOut');
        if (!out) return;
        if (!t.trim()) { out.innerHTML = '<div>لسه مفيش نص.</div>'; return; }
        const words = (t.trim().match(/[^\s]+/g) || []).length;
        const lines = t.split(/\n/).length;
        const sentences = (t.match(/[.!؟?]+/g) || []).length || (t.trim() ? 1 : 0);
        const readMin = Math.max(1, Math.round(words / 200));
        out.innerHTML = '<div>كلمات: <b>' + fmt(words) + '</b></div>' +
          '<div>حروف (بدون مسافات): ' + fmt(t.replace(/\s/g, '').length) + '</div>' +
          '<div>حروف (بالمسافات): ' + fmt(t.length) + '</div>' +
          '<div>أسطر: ' + fmt(lines) + ' · جمل: ' + fmt(sentences) + '</div>' +
          '<div>وقت القراءة التقريبي: ' + readMin + ' دقيقة</div>';
      };
      const i = $('#wcIn'); if (i) i.oninput = upd;
      const c = $('#wcClear'); if (c) c.onclick = function () { const t = $('#wcIn'); if (t) t.value = ''; upd(); };
      upd();
    }
  });

  // ---- 8) تغيير حالة الأحرف ------------------------------------------------------------------
  reg('case', 'تغيير حالة الأحرف', 'Aa', {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="csIn" rows="6" placeholder="اكتب أو الصق النص..."></textarea></div>' +
        '<div class="filerow"><button type="button" class="ghost" data-cs="upper">ABC كبير</button>' +
        '<button type="button" class="ghost" data-cs="lower">abc صغير</button>' +
        '<button type="button" class="ghost" data-cs="title">كل كلمة كبيرة</button>' +
        '<button type="button" class="ghost" data-cs="sentence">أول الجملة كبيرة</button>' +
        '<button type="button" class="ghost" data-cs="flip">اعكس الحالة</button>' +
        '<button type="button" id="csCopy" class="genbtn">انسخ</button></div>' +
        '<div class="pbox"><b>الناتج</b><textarea id="csOut" rows="6" placeholder="هيظهر هنا..."></textarea></div>' +
        '<div id="csMsg" class="hint"></div>';
    },
    bind: function () {
      const run = function (mode) {
        const t = val('#csIn');
        let r = t;
        if (mode === 'upper') r = t.toUpperCase();
        else if (mode === 'lower') r = t.toLowerCase();
        else if (mode === 'title') r = t.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
        else if (mode === 'sentence') r = t.replace(/(^\s*\S)|([.!؟?]\s*\S)/g, (m) => m.toUpperCase());
        else if (mode === 'flip') r = t.replace(/[a-zA-Z]/g, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
        const o = $('#csOut'); if (o) o.value = r;
        say('#csMsg', t ? '' : 'اكتب نص الأول.');
      };
      document.querySelectorAll('[data-cs]').forEach(function (b) { b.onclick = function () { run(b.dataset.cs); }; });
      const cp = $('#csCopy');
      if (cp) cp.onclick = async function () { say('#csMsg', (await copy(val('#csOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- 9) تنظيف النص -------------------------------------------------------------------------
  reg('clean', 'تنظيف النص', '🧽', {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="cnIn" rows="6" placeholder="الصق النص..."></textarea></div>' +
        '<div class="filerow"><button type="button" class="ghost" data-cn="spaces">مسافات زيادة</button>' +
        '<button type="button" class="ghost" data-cn="blank">أسطر فاضية</button>' +
        '<button type="button" class="ghost" data-cn="dups">أسطر مكررة</button>' +
        '<button type="button" class="ghost" data-cn="tashkeel">شيل التشكيل</button>' +
        '<button type="button" class="ghost" data-cn="tabs">شيل التبويب</button>' +
        '<button type="button" id="cnCopy" class="genbtn">انسخ</button></div>' +
        '<div class="pbox"><b>الناتج</b><textarea id="cnOut" rows="6"></textarea></div>' +
        '<div id="cnMsg" class="hint"></div>';
    },
    bind: function () {
      const run = function (mode) {
        let t = val('#cnIn');
        if (!t) { say('#cnMsg', 'الصق نص الأول.'); return; }
        if (mode === 'spaces') t = t.replace(/[ \t]+/g, ' ').replace(/^ | $/gm, '');
        else if (mode === 'blank') t = t.replace(/\n{2,}/g, '\n').replace(/^\n+|\n+$/g, '');
        else if (mode === 'dups') { const seen = new Set(); t = t.split('\n').filter((l) => { const k = l.trim(); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; }).join('\n'); }
        else if (mode === 'tashkeel') t = t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
        else if (mode === 'tabs') t = t.replace(/\t/g, ' ');
        const o = $('#cnOut'); if (o) o.value = t;
        say('#cnMsg', 'تم.');
      };
      document.querySelectorAll('[data-cn]').forEach(function (b) { b.onclick = function () { run(b.dataset.cn); }; });
      const cp = $('#cnCopy');
      if (cp) cp.onclick = async function () { say('#cnMsg', (await copy(val('#cnOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- 10) Base64 ----------------------------------------------------------------------------
  reg('b64', 'Base64', '🔐', {
    body: function () {
      return '<div class="pbox"><b>النص</b><textarea id="b64In" rows="6" placeholder="نص عادي أو Base64"></textarea></div>' +
        '<div class="filerow"><button type="button" id="b64Enc" class="genbtn">شفّر</button><button type="button" id="b64Dec" class="ghost">فك التشفير</button><button type="button" id="b64Copy" class="ghost">انسخ الناتج</button></div>' +
        '<div class="pbox"><b>الناتج</b><textarea id="b64Out" rows="6"></textarea></div><div id="b64Msg" class="hint"></div>';
    },
    bind: function () {
      const enc = function () {
        const t = val('#b64In');
        if (!t) { say('#b64Msg', 'اكتب نص.'); return; }
        try {
          const bytes = new TextEncoder().encode(t);
          let bin = '';
          bytes.forEach((b) => { bin += String.fromCharCode(b); });
          const o = $('#b64Out'); if (o) o.value = btoa(bin);
          say('#b64Msg', 'اتشفّر (UTF-8).');
        } catch (e) { say('#b64Msg', 'مش قادر أشفّر النص ده.'); }
      };
      const dec = function () {
        const t = val('#b64In').trim();
        if (!t) { say('#b64Msg', 'اكتب Base64.'); return; }
        try {
          const bin = atob(t.replace(/\s/g, ''));
          const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
          const o = $('#b64Out'); if (o) o.value = new TextDecoder().decode(bytes);
          say('#b64Msg', 'اتفك.');
        } catch (e) { say('#b64Msg', 'النص ده مش Base64 سليم.'); }
      };
      const a = $('#b64Enc'); if (a) a.onclick = enc;
      const b = $('#b64Dec'); if (b) b.onclick = dec;
      const c = $('#b64Copy');
      if (c) c.onclick = async function () { say('#b64Msg', (await copy(val('#b64Out'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- 11) مقارنة نصين -----------------------------------------------------------------------
  reg('diff', 'مقارنة نصين', '🆚', {
    body: function () {
      return '<div class="pbox"><b>النص الأول</b><textarea id="dfA" rows="5"></textarea></div>' +
        '<div class="pbox"><b>النص التاني</b><textarea id="dfB" rows="5"></textarea></div>' +
        '<div class="filerow"><button type="button" id="dfGo" class="genbtn">قارن</button></div>' +
        '<div id="dfMsg" class="hint"></div><div class="facts" id="dfOut" hidden></div>';
    },
    bind: function () {
      const go = $('#dfGo');
      if (!go) return;
      go.onclick = function () {
        const a = val('#dfA').split('\n'), b = val('#dfB').split('\n');
        if (!a.length || !b.length) { say('#dfMsg', 'اكتب النصين.'); return; }
        const out = $('#dfOut');
        const rows = [];
        const n = Math.max(a.length, b.length);
        let same = 0;
        for (let i = 0; i < n; i++) {
          const x = a[i] == null ? null : a[i], y = b[i] == null ? null : b[i];
          if (x === y) { same++; continue; }
          rows.push('<div>سطر ' + (i + 1) + ':</div><div class="hint">− ' + esc(x == null ? '(مش موجود)' : x) + '</div><div class="hint">+ ' + esc(y == null ? '(مش موجود)' : y) + '</div>');
        }
        if (out) {
          out.hidden = false;
          out.innerHTML = rows.length ? ('<div><b>' + rows.length + ' سطر مختلف</b> · ' + same + ' سطر متطابق</div>' + rows.slice(0, 80).join('')) : '<div><b>النصين متطابقين سطر بسطر.</b></div>';
        }
        say('#dfMsg', rows.length > 80 ? 'باعرض أول 80 اختلاف.' : '');
      };
    }
  });

  // ---- 12) مولّد كلمة سر ---------------------------------------------------------------------
  reg('pass', 'مولّد كلمة سر', '🔑', {
    body: function () {
      return '<div class="pbox"><b>الطول</b><input id="pwLen" type="number" min="8" max="64" value="16"></div>' +
        '<div class="filerow"><label class="ghost"><input type="checkbox" id="pwUp" checked> حروف كبيرة</label>' +
        '<label class="ghost"><input type="checkbox" id="pwLow" checked> صغيرة</label>' +
        '<label class="ghost"><input type="checkbox" id="pwNum" checked> أرقام</label>' +
        '<label class="ghost"><input type="checkbox" id="pwSym" checked> رموز</label></div>' +
        '<div class="filerow"><button type="button" id="pwGo" class="genbtn">ولّد</button><button type="button" id="pwCopy" class="ghost">انسخ</button></div>' +
        '<div class="facts" id="pwOut" hidden></div><div id="pwMsg" class="hint"></div>' +
        '<div class="hint">التوليد بيحصل على جهازك بمولّد أرقام المتصفح، ومفيش حاجة بتتبعت لأي سيرفر.</div>';
    },
    bind: function () {
      const gen = function () {
        const len = Math.max(8, Math.min(64, num(val('#pwLen')) || 16));
        let chars = '';
        if ($('#pwUp') && $('#pwUp').checked) chars += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        if ($('#pwLow') && $('#pwLow').checked) chars += 'abcdefghijkmnopqrstuvwxyz';
        if ($('#pwNum') && $('#pwNum').checked) chars += '23456789';
        if ($('#pwSym') && $('#pwSym').checked) chars += '!@#$%^&*-_=+?';
        if (!chars) { say('#pwMsg', 'اختار نوع حرف واحد على الأقل.'); return; }
        const sets = [];
        if ($('#pwUp') && $('#pwUp').checked) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
        if ($('#pwLow') && $('#pwLow').checked) sets.push('abcdefghijkmnopqrstuvwxyz');
        if ($('#pwNum') && $('#pwNum').checked) sets.push('23456789');
        if ($('#pwSym') && $('#pwSym').checked) sets.push('!@#$%^&*-_=+?');
        const arr = new Uint32Array(len);
        crypto.getRandomValues(arr);
        let p = '';
        for (let i = 0; i < len; i++) p += chars[arr[i] % chars.length];
        // كل نوع مختار لازم يظهر مرة على الأقل: كلمة فيها حروف ورموز بس من غير رقم بتبقى أضعف
        // وكمان بعض المواقع بترفضها.
        if (sets.length && len >= sets.length) {
          const extra = new Uint32Array(sets.length * 2);
          crypto.getRandomValues(extra);
          const used = {};
          sets.forEach(function (st, i) {
            let idx = extra[i] % len;
            let guard = 0;
            while (used[idx] && guard++ < len) idx = (idx + 1) % len;
            used[idx] = 1;
            p = p.slice(0, idx) + st[extra[sets.length + i] % st.length] + p.slice(idx + 1);
          });
        }
        const bits = Math.round(len * Math.log2(chars.length));
        const strength = bits >= 90 ? 'قوية جدًا' : bits >= 70 ? 'قوية' : bits >= 50 ? 'مقبولة' : 'ضعيفة';
        const out = $('#pwOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div style="word-break:break-all"><b>' + esc(p) + '</b></div>' +
            '<div class="hint">' + len + ' حرف · ' + bits + ' بت تقريبًا · ' + strength + ' · فيها من كل نوع اخترته</div>';
          out.dataset.v = p;
        }
        say('#pwMsg', '');
      };
      const g = $('#pwGo'); if (g) g.onclick = gen;
      const c = $('#pwCopy');
      if (c) c.onclick = async function () {
        const v = $('#pwOut') && $('#pwOut').dataset.v;
        if (!v) { say('#pwMsg', 'ولّد الأول.'); return; }
        say('#pwMsg', (await copy(v)) ? 'اتنسخت.' : 'النسخ مش متاح.');
      };
      gen();
    }
  });

  window.__tools60 = ['calc', 'units', 'pct', 'loan', 'vat', 'age', 'wc', 'case', 'clean', 'b64', 'diff', 'pass'];
})();
