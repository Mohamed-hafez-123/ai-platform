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
  reg('calc', 'حاسبة علمية', '√', {
    body: function () {
      // الشكل اللي محمد بعته في الصورتين (3:13 ص): شاشة سودا كاملة، فوقها أيقونات، والرقم
      // كبير على اليمين، وكيبورد دايرة 4×5. مفيش هيدر ولا كارت ولا شرح — ده هو الطلب.
      const css = '<style>' +
        '#toolScr.clfull{background:#000}' +
        '#toolScr.clfull .vhead{display:none}' +
        '#toolScr.clfull .vbody{padding:0;background:#000;height:100%;display:flex;flex-direction:column}' +
        '.clapp{flex:1;display:flex;flex-direction:column;background:#000;color:#fff;padding:6px 12px 8px;min-height:0;direction:ltr}' +
        '.cltop{display:flex;align-items:center;gap:6px;height:46px;flex:none}' +
        '.cltop .sp{flex:1}' +
        '.clic{width:42px;height:42px;border:0;background:none;color:#d4d4d4;display:grid;place-items:center;border-radius:50%;padding:0}' +
        '.clic:active{background:#191919}' +
        '.cldisp{flex:1;display:flex;align-items:flex-end;justify-content:flex-end;font-size:60px;font-weight:300;overflow:hidden;padding:0 6px 10px;white-space:nowrap;direction:ltr;unicode-bidi:isolate;min-height:0}' +
        '.cldisp.small{font-size:34px}' +
        '.clrow{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:10px;flex:none}' +
        '.clk{border:0;background:#1f1f1f;color:#fff;border-radius:50%;aspect-ratio:1;font-size:25px;font-weight:500;display:grid;place-items:center;padding:0;direction:ltr;unicode-bidi:isolate;line-height:1}' +
        '.clk:active{filter:brightness(1.45)}' +
        '.clk.red{color:#f87171}' +
        '.clk.eq{background:#0f766e;color:#fff;font-size:30px}' +
        '.clsci{display:none}' +
        '.clapp.sci .clsci{display:grid}' +
        '.clapp.sci .clk{border-radius:22px;aspect-ratio:auto;height:50px;font-size:19px}' +
        '.clapp.sci .clsci .clk{background:#1b2233;font-size:17px}' +
        '.clapp.sci .clk.eq{background:#2563eb}' +
        '.clhist{position:absolute;inset:0;background:rgba(0,0,0,.94);z-index:5;display:none;flex-direction:column;padding:14px;direction:rtl}' +
        '.clhist.on{display:flex}' +
        '.clhist h4{margin:0 0 10px;font-size:15px;color:#d4d4d4;font-weight:600}' +
        '.clhist .row{display:flex;justify-content:space-between;gap:10px;padding:9px 6px;border-bottom:1px solid #222;color:#eee;font-size:15px}' +
        '.clhist .row b{color:#93c5fd;font-weight:600;direction:ltr;unicode-bidi:isolate}' +
        '.clhist .row span{color:#9ca3af;direction:ltr;unicode-bidi:isolate;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '</style>';
      const ic = {
        back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l6 6-6 6"/></svg>',
        hist: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 12a8.8 8.8 0 1 0 2.6-6.2"/><path d="M3 4.5V9h4.5"/><path d="M12 8.2V12l2.8 1.7"/></svg>',
        ruler: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.4" y="7.6" width="19.2" height="8.8" rx="2.2" transform="rotate(-12 12 12)"/><path d="M7.4 9.4l.9 2.6M11 8.6l.9 2.6M14.6 7.8l.9 2.6M18.2 7l.9 2.6"/></svg>',
        padOff: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3.4"/><path d="M8 12.2l2.7 2.7L16.4 9"/></svg>',
        padOn: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3.4"/><path d="M12 8v8M8 12h8"/></svg>'
      };
      const K = function (k, label, cls) {
        return '<button type="button" class="clk' + (cls ? ' ' + cls : '') + '" data-k="' + k + '">' + label + '</button>';
      };
      const row = function (cells, sci) { return '<div class="clrow' + (sci ? ' clsci' : '') + '">' + cells + '</div>'; };
      return css +
        '<div class="clapp" id="clApp">' +
          '<div class="cltop">' +
            '<button type="button" class="clic" id="clBack" aria-label="رجوع">' + ic.back + '</button>' +
            '<button type="button" class="clic" id="clHistBtn" aria-label="السجل">' + ic.hist + '</button>' +
            '<span class="sp"></span>' +
            '<button type="button" class="clic" id="clUnits" aria-label="محوّل الوحدات">' + ic.ruler + '</button>' +
            '<button type="button" class="clic" id="clPadBtn" aria-label="الدوال العلمية">' + ic.padOff + '</button>' +
          '</div>' +
          '<div class="cldisp" id="clOut">0</div>' +
          row(K('mode', '⟳') + K('mode', 'Rad') + K('sqrt(', '√') + K('abs(', '|x|'), true) +
          row(K('sin(', 'sin') + K('cos(', 'cos') + K('tan(', 'tan') + K('pi', 'π'), true) +
          row(K('ln(', 'ln') + K('log(', 'log') + K('inv', '1/x') + K('e', 'e'), true) +
          row(K('exp(', 'eˣ') + K('x2', 'x²') + K('^', 'xʸ') + K('sign', '+/-'), true) +
          row(K('C', 'C', 'red') + K('del', '<svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9.5 5H20a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9.5L3 12z\"/><path d=\"M12.5 9.5l5 5M17.5 9.5l-5 5\"/></svg>', 'red') + K('%', '%') + K('/', '÷')) +
          row(K('7', '7') + K('8', '8') + K('9', '9') + K('*', '×')) +
          row(K('4', '4') + K('5', '5') + K('6', '6') + K('-', '−')) +
          row(K('1', '1') + K('2', '2') + K('3', '3') + K('+', '+')) +
          row(K('paren', '()') + K('0', '0') + K('.', '.') + K('=', '=', 'eq')) +
          '<div class="clhist" id="clHist"><h4>آخر العمليات</h4><div id="clHistList"></div></div>' +
        '</div>';
    },
    bind: function () {
      const app = $('#clApp'), scr = document.getElementById('toolScr'), out = $('#clOut');
      if (!app || !out) return;
      if (scr) scr.classList.add('clfull');
      const back = $('#clBack'); if (back) back.onclick = function () { const b = document.getElementById('tBack'); if (b) b.click(); };
      const units = $('#clUnits'); if (units) units.onclick = function () { if (window.openTool) window.openTool('units'); };
      let expr = '';
      let deg = false;
      const paint = function (v) {
        const t = String(v == null ? '' : v);
        out.textContent = t || '0';
        out.classList.toggle('small', t.length > 11);
      };
      const hist = function () { try { return JSON.parse(localStorage.getItem('calcHist') || '[]'); } catch (e) { return []; } };
      const push = function (e, r) {
        const h = hist(); h.unshift({ e: e, r: r, at: Date.now() });
        try { localStorage.setItem('calcHist', JSON.stringify(h.slice(0, 20))); } catch (err) {}
      };
      const showHist = function () {
        const box = $('#clHist'), list = $('#clHistList');
        if (!box || !list) return;
        const h = hist();
        list.innerHTML = h.length
          ? h.map(function (x) { return '<div class="row" data-e="' + esc(x.e) + '"><span>' + esc(x.e) + '</span><b>' + esc(x.r) + '</b></div>'; }).join('')
          : '<div class="row"><span>لسه مفيش عمليات.</span><b></b></div>';
        list.querySelectorAll('.row[data-e]').forEach(function (r) {
          r.onclick = function () { expr = r.dataset.e || ''; paint(expr); box.classList.remove('on'); };
        });
        box.classList.add('on');
      };
      const hb = $('#clHistBtn'); if (hb) hb.onclick = showHist;
      const hbox = $('#clHist'); if (hbox) hbox.onclick = function (e) { if (e.target === hbox) hbox.classList.remove('on'); };
      const run = function () {
        const src = expr.trim();
        if (!src) { paint('0'); return; }
        try {
          const r = evalExpr(src);
          const shown = fmt(r, 6);
          push(src, shown);
          expr = String(r);
          paint(shown);
        } catch (e) {
          paint('خطأ');
        }
      };
      const modeKey = function () {
        const bs = document.querySelectorAll('#clApp .clk[data-k="mode"]');
        if (bs.length > 1) bs[1].textContent = deg ? 'Deg' : 'Rad';
      };
      const press = function (k) {
        if (k === 'C') { expr = ''; paint('0'); return; }
        if (k === 'del') { expr = expr.slice(0, -1); paint(expr); return; }
        if (k === '=') { run(); return; }
        if (k === 'mode') { deg = !deg; degMode = deg; modeKey(); if (expr.trim()) { try { paint(fmt(evalExpr(expr), 6)); } catch (e) {} } return; }
        if (k === 'x2') { expr += '^2'; paint(expr); return; }
        if (k === 'sign') { expr = /^-/.test(expr) ? expr.slice(1) : '-' + expr; paint(expr); return; }
        if (k === 'fact') { expr += '!'; paint(expr); return; }
        if (k === 'inv') { expr += '1/('; paint(expr); return; }
        if (k === 'paren') {
          const o = (expr.match(/\(/g) || []).length, c = (expr.match(/\)/g) || []).length;
          expr += o > c ? ')' : '(';
          paint(expr); return;
        }
        expr += k;
        paint(expr);
      };
      document.querySelectorAll('#clApp .clk').forEach(function (b) { b.onclick = function () { press(b.dataset.k); }; });
      const pb = $('#clPadBtn');
      if (pb) pb.onclick = function () {
        const on = app.classList.toggle('sci');
        pb.innerHTML = on ? '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3.4"/><path d="M12 8v8M8 12h8"/></svg>'
          : '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3.4"/><path d="M8 12.2l2.7 2.7L16.4 9"/></svg>';
      };
      // الكيبورد بتاع الموبايل مش مطلوب هنا: كل حاجة على الشاشة، والكتابة من الكيبورد بتشتغل برضه.
      const keyHandler = function (e) {
        // مهم: الكيبورد ده بيشتغل بس والحاسبة ظاهرة. من غير الشرط ده، أي رقم تكتبه في الشات
        // بعد ما تفتح الحاسبة كان هيتحسب هنا ويتاكل.
        if (!app.offsetParent) return;
        const t = e.target;
        if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
        const k = e.key;
        if (/^[0-9.+\-*/%()^!]$/.test(k)) { expr += k; paint(expr); e.preventDefault(); return; }
        if (k === 'Enter' || k === '=') { run(); e.preventDefault(); return; }
        if (k === 'Backspace') { expr = expr.slice(0, -1); paint(expr); e.preventDefault(); return; }
        if (k === 'Escape') { expr = ''; paint('0'); }
      };
      if (window.__calcKeys) { try { document.removeEventListener('keydown', window.__calcKeys); } catch (e) {} }
      window.__calcKeys = keyHandler;
      document.addEventListener('keydown', keyHandler);
      modeKey();
      paint('0');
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
      return '<div class="hint">الصق النص، وشوف عدد الكلمات والحروف على طول.</div>' +
      '<div class="pbox"><b>النص</b><textarea id="wcIn" rows="7" placeholder="الصق النص هنا..."></textarea></div>' +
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
      return '<div class="hint">الصق النص، واختار حروف كبيرة أو صغيرة أو أول كل كلمة.</div>' +
      '<div class="pbox"><b>النص</b><textarea id="csIn" rows="6" placeholder="اكتب أو الصق النص..."></textarea></div>' +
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
      return '<div class="hint">الصق نص فيه مسافات زيادة أو أسطر فاضية، والأداة تنظّفه.</div>' +
      '<div class="pbox"><b>النص</b><textarea id="cnIn" rows="6" placeholder="الصق النص..."></textarea></div>' +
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

  window.__tools60 = ['calc', 'units', 'pct', 'loan', 'vat', 'age', 'wc', 'case', 'clean', 'b64', 'diff', 'pass'];
})();
