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
  // أرقام عربية-هندية (٠١٢…) كانت بتترفض كإن الخانة فاضية: الطالب بيكتب ٧٠ وياخد «اكتب الرقمين».
  const ar2en = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  // خانة فاضية كانت بترجع صفر (Number('') = 0)، فالحاسبة كانت تطبع «0% من 0 = 0» كأنها نتيجة.
  const num = (v) => { const t = ar2en(v).replace(/[٫٬]/g, (c) => c === '٬' ? '' : '.').replace(/,/g, '').trim(); if (t === '') return null; const n = Number(t); return isFinite(n) ? n : null; };
  // تنسيق واحد لكل الأرقام في التطبيق: فاصلة للآلاف ونقطة للعشري (4,707.35). قبل كده كان
  // في أدوات بتطبع 112.976,33 جنب 4,707.35 على نفس الشاشة، والشكل بيبان غير مكتمل.
  const fmt = (n, d) => {
    if (!isFinite(n)) return '—';
    const dd = d == null ? 4 : d;
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: dd });
  };
  // التاريخ بنفس الصيغة في كل شاشة: يوم/شهر/سنة (09/12/2026)، مش صيغة المتصفح.
  const dmy = (v) => {
    const d = (v instanceof Date) ? v : new Date(String(v || '') + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    const p2 = (x) => (x < 10 ? '0' : '') + x;
    return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
  };
  window.dmy = dmy;
  // خانة التاريخ: كروم بيرسم <input type="date"> بصيغة شهر/يوم/سنة مهما كانت لغة الصفحة —
  // الـlang على الخانة نفسها مش بيغيّر الرسم — فالمستخدم كان بيشوف 05/14/2003 جوه واجهة عربية.
  // بقى الحقل نص بنفس المنسّق (يوم/شهر/سنة)، وجنبه زرار بيفتح منتقي التاريخ الأصلي ويرجع
  // يكتب النتيجة بنفس الصيغة.
  const dParse = (s) => {
    const raw = ar2en(String(s || '')).trim();
    const m = raw.split(/[^0-9]+/).filter(function (x) { return x !== ''; });
    if (m.length !== 3) return '';
    let y, mo, d;
    if (Number(m[0]) > 31) { y = Number(m[0]); mo = Number(m[1]); d = Number(m[2]); }
    else { d = Number(m[0]); mo = Number(m[1]); y = Number(m[2]); }
    if (y < 100) y += y > 30 ? 1900 : 2000;
    const dt = new Date(y, mo - 1, d);
    if (isNaN(dt.getTime()) || dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
    return dmy(dt);
  };
  // بيرجّع التاريخ بصيغة ISO (سنة-شهر-يوم) عشان الحسابات، أو '' لو المدخل مش تاريخ حقيقي.
  const dIso = (s) => {
    const v = dParse(s);
    if (!v) return '';
    const p = v.split('/');
    return p[2] + '-' + p[1] + '-' + p[0];
  };
  window.dParse = dParse;
  window.dIso = dIso;
  const dateBox = (label, id, ph) => '<div class="pbox"><b>' + label + '</b>' +
    '<div style="display:flex;gap:8px;align-items:center">' +
    '<input id="' + id + '" inputmode="numeric" autocomplete="off" style="flex:1 1 auto;min-width:0" placeholder="' + (ph || 'يوم/شهر/سنة — مثال 14/05/2003') + '">' +
    '<div style="position:relative;flex:0 0 52px;width:52px;align-self:stretch;min-height:44px">' +
    '<button type="button" class="ghost" style="width:52px;height:100%;padding:0;pointer-events:none">📅</button>' +
    '<input type="date" data-pick="' + id + '" aria-label="منتقي التاريخ" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;padding:0;margin:0;cursor:pointer">' +
    '</div></div></div>';
  window.dateBox = dateBox;
  // منتقي التاريخ لازم يفتح فوق الزرار نفسه: كروم بيرسم التقويم جنب الخانة اللي عليها الضغط، فلو
  // الخانة متخبية في مكان بعيد التقويم يفتح بره الشاشة ومفيش أي حاجة بتحصل. الخانة بقت فوق الزرار.
  document.addEventListener('change', function (ev) {
    const el = ev.target;
    if (!el || el.type !== 'date' || !el.getAttribute || !el.getAttribute('data-pick')) return;
    const inp = document.getElementById(el.getAttribute('data-pick'));
    if (inp && el.value) { inp.value = dmy(el.value); inp.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  // عرض الرقم على الشاشة: 12 رقم معنوي على الأكثر وشيل الأصفار الزيادة،
  // عشان sin 30 تطلع 0.5 مش 0.49999999999999994. الحساب جوه بيفضل بدقته الكاملة.
  const disp = (n) => {
    if (!isFinite(n)) return '—';
    if (n === 0) return '0';
    const an = Math.abs(n);
    if (an >= 1e12 || an < 1e-9) return String(Number(n.toExponential(8))).replace('e+', 'e');
    let t = String(Number(n.toPrecision(12)));
    if (t.indexOf('e') >= 0) return t.replace('e+', 'e');
    const neg = t.charAt(0) === '-'; if (neg) t = t.slice(1);
    const pr = t.split('.');
    pr[0] = pr[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + pr.join('.');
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
  // أخطاء المجال برسالة بتقول السبب، بدل «خطأ» العامة أو ناتج وهمي زي tan(90°) اللي كانت
  // بتطلع رقم ضخم في وضع الدرجات وهي أصلاً غير معرفة.
  const tanFn = function (v) {
    if (degMode) {
      const m = ((v % 180) + 180) % 180;
      if (Math.abs(m - 90) < 1e-10) throw new Error('tan غير معرفة عند الزاوية دي');
    }
    return Math.tan(degMode ? v * Math.PI / 180 : v);
  };
  const sqrtFn = function (v) { if (v < 0) throw new Error('جذر عدد سالب غير معرف'); return Math.sqrt(v); };
  const logFn = function (f, name) {
    return function (v) { if (v <= 0) throw new Error(name + ' بياخد رقم أكبر من صفر'); return f(v); };
  };
  const arcFn = function (f, name) {
    return function (v) { if (v < -1 || v > 1) throw new Error(name + ' بياخد رقم من -1 لـ 1'); return invTrig(f)(v); };
  };
  function evalExpr(src) {
    const t = ar2en(String(src)).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/٫/g, '.');
    // الرقم بيشمل الصيغة العلمية (1e5 و 1e+21) والكسر اللي بيبدأ بنقطة (.5). من غير كده
    // 1e5 كانت بتتقرأ 1×e×5، وإعادة = على ناتج زي 1e21 كانت بتغيّر النتيجة.
    // الـe لوحدها من غير أرقام بعدها بتفضل ثابت أويلر، فـ 2e معناها 2×e زي ما هي.
    const raw = t.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z]+|\*\*|\S/g) || [];
    const isNum = function (x) { return /^(?:\d|\.\d)/.test(x); };
    // ضرب ضمني: 2pi و 2(3+4) و (1+1)(2+2) من غير ما يكتب ×. رقمين ورا بعض (1.2.3) غلطة
    // كتابة مش ضرب، فبتترفض بدل ما تتحسب بصمت.
    const tokens = [];
    const endsVal = function (x) { return isNum(x) || x === ')' || x === '%' || x === '!' || x === 'pi' || x === 'e'; };
    const startsVal = function (x) { return isNum(x) || x === '(' || /^[a-zA-Z]+$/.test(x); };
    for (const x of raw) {
      const prev = tokens[tokens.length - 1];
      if (prev && isNum(prev) && isNum(x)) throw new Error('رقمين ورا بعض من غير عملية');
      if (prev && endsVal(prev) && startsVal(x)) tokens.push('*');
      tokens.push(x);
    }
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3, '**': 3, 'u-': 2.5 };
    const fn1 = { sin: degTrig(Math.sin), cos: degTrig(Math.cos), tan: tanFn, asin: arcFn(Math.asin, 'sin⁻¹'), acos: arcFn(Math.acos, 'cos⁻¹'), atan: invTrig(Math.atan), sqrt: sqrtFn, cbrt: Math.cbrt, exp: Math.exp, log: logFn(Math.log10, 'log'), ln: logFn(Math.log, 'ln'), abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, fact: factFn };
    const out = [], ops = [];
    let prevTok = null;
    for (const tk of tokens) {
      // سالب أو موجب في أول التعبير أو بعد قوس أو دالة أو عملية = إشارة، مش طرح/جمع.
      const unaryPos = prevTok === null || prevTok === '(' || !!prec[prevTok] || !!fn1[prevTok];
      if ((tk === '-' || tk === '+') && unaryPos) {
        if (tk === '-') ops.push('u-');
        prevTok = tk;
        continue;
      }
      if (isNum(tk)) out.push(parseFloat(tk));
      else if (tk === '!') {
        // المضروب عملية لاحقة على اللي قبلها أياً كان: رقم أو قوس مقفول، فـ (2+3)! = 120.
        // قبل كده كان بيتحول بدالة على الرقم اللي قبله بس، والقوس كان بيترفض.
        if (prevTok === null || prevTok === '(' || !!prec[prevTok] || !!fn1[prevTok]) throw new Error('المضروب محتاج رقم أو قوس قبله');
        out.push('fact');
      }
      else if (tk === 'pi') out.push(Math.PI);
      else if (tk === 'e') out.push(Math.E);
      else if (fn1[tk]) ops.push(tk);
      else if (tk === '(') ops.push('(');
      else if (tk === ')') {
        while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
        if (!ops.length) throw new Error('قوس مقفول زيادة');
        ops.pop();
        if (ops.length && fn1[ops[ops.length - 1]]) out.push(ops.pop());
      } else if (tk === '%') { out.push('pct'); }
      else if (prec[tk]) {
        while (ops.length && prec[ops[ops.length - 1]] && (prec[ops[ops.length - 1]] > prec[tk] || (prec[ops[ops.length - 1]] === prec[tk] && tk !== '^' && tk !== '**'))) out.push(ops.pop());
        ops.push(tk);
      } else throw new Error('رمز مش معروف: ' + tk);
      prevTok = tk;
    }
    while (ops.length) { const o = ops.pop(); if (o === '(') throw new Error('قوس مش مقفول'); out.push(o); }
    const st = [], pf = [];
    const put = function (v, f) { st.push(v); pf.push(!!f); };
    for (const tk of out) {
      if (typeof tk === 'number') put(tk, false);
      else if (fn1[tk]) { const a = st.pop(); pf.pop(); if (a === undefined) throw new Error('ناقص رقم'); put(fn1[tk](a), false); }
      else if (tk === 'u-') { const a = st.pop(); pf.pop(); if (a === undefined) throw new Error('ناقص رقم'); put(-a, false); }
      // النسبة: الرقم اللي قبل % بيتقسم على 100، ولو اللي بعدها + أو − تتحسب نسبة من اللي قبلها
      else if (tk === 'pct') { const a = st.pop(); pf.pop(); if (a === undefined) throw new Error('ناقص رقم'); put(a / 100, true); }
      else {
        const b = st.pop(), a = st.pop(); const fb = pf.pop(); pf.pop();
        if (a === undefined || b === undefined) throw new Error('التعبير ناقص');
        let r;
        if (tk === '+') r = fb ? a + a * b : a + b;
        else if (tk === '-') r = fb ? a - a * b : a - b;
        else if (tk === '*') r = a * b;
        else if (tk === '/') {
          if (b === 0) throw new Error('القسمة على صفر غير معرفة');
          r = a / b;
        } else {
          if (a === 0 && b < 0) throw new Error('القسمة على صفر غير معرفة');
          r = Math.pow(a, b);
          if (isNaN(r)) throw new Error('الناتج مش رقم حقيقي');
        }
        put(r, false);
      }
    }
    if (st.length !== 1) throw new Error('مش قادر أفهم التعبير ده');
    if (isNaN(st[0])) throw new Error('الناتج مش رقم حقيقي');
    if (!isFinite(st[0])) throw new Error('الناتج كبير جداً');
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
        // flex:1 مع min-height:0 كان بيخلّي الشاشة تنضغط ل١٠ بكسل لما الصفوف تاخد المساحة كلها،
        // فالطالب يدوس 17×23 ومايشوفش أي رقم. الشاشة بقت عنصر بارتفاع حقيقي: سطر للتعبير وسطر للنتيجة.
        '.cldisp{flex:0 0 auto;min-height:104px;display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-end;gap:2px;overflow:hidden;padding:6px 6px 10px;direction:ltr;unicode-bidi:isolate}' +
        '.cldisp .expr{font-size:15px;color:#9aa0a6;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:18px;font-weight:400}' +
        '.cldisp .val{font-size:56px;font-weight:300;line-height:1.15;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.cldisp.small .val{font-size:34px}' +
        '.clrow{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:10px;flex:none}' +
        '.clk{border:0;background:#1f1f1f;color:#fff;border-radius:50%;aspect-ratio:1;font-size:25px;font-weight:500;display:grid;place-items:center;padding:0;direction:ltr;unicode-bidi:isolate;line-height:1}' +
        '.clk:active{filter:brightness(1.45)}' +
        '.clk.red{color:#f87171}' +
        '.clk.eq{background:#0f766e;color:#fff;font-size:30px}' +
        '.clsci{display:none}' +
        '.clapp.sci .clsci{display:grid}' +
        // صف علمي خامس (المعكوسات والمضروب) اتضاف، فارتفاع الزرار قلّ من 50 لـ44 والمسافة بين
        // الصفوف من 10 لـ7 عشان الشاشة ما تطولش عن اللي كانت عليه قبل الصف الجديد.
        '.clapp.sci .clrow{margin-bottom:7px}' +
        '.clapp.sci .clk{border-radius:22px;aspect-ratio:auto;height:44px;font-size:19px}' +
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
          '<div class="cldisp" id="clOut"><div class="expr" id="clExpr"></div><div class="val" id="clVal">0</div></div>' +
          row(K('mode', '⟳') + K('mode', 'Rad') + K('sqrt(', '√') + K('abs(', '|x|'), true) +
          row(K('sin(', 'sin') + K('cos(', 'cos') + K('tan(', 'tan') + K('pi', 'π'), true) +
          // المعكوسات والمضروب: المحلّل بيدعم asin/acos/atan و! أصلاً (وبيتبعوا وضع الدرجات/الراديان)،
          // كان الناقص الأزرار بس. المضروب بيتلزق بعد رقم أو قوس مقفول (fact في press).
          row(K('asin(', 'sin⁻¹') + K('acos(', 'cos⁻¹') + K('atan(', 'tan⁻¹') + K('fact', 'x!'), true) +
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
      const app = $('#clApp'), scr = document.getElementById('toolScr'), out = $('#clVal'), outExpr = $('#clExpr');
      if (!app || !out) return;
      if (scr) scr.classList.add('clfull');
      const back = $('#clBack'); if (back) back.onclick = function () { const b = document.getElementById('tBack'); if (b) b.click(); };
      const units = $('#clUnits'); if (units) units.onclick = function () { if (window.openToolSafe) window.openToolSafe('units'); else if (window.openTool) window.openTool('units'); };
      let expr = '';
      // وضع الزوايا بيتحفظ زي السجل، فإعادة فتح الأداة بترجع على نفس الوضع بدل ما ترجع
      // لراديان في الشكل وتفضل درجات في الحساب (degMode العام مكانش بيتصفّر هنا).
      let deg = false;
      try { deg = localStorage.getItem('calcDeg') === '1'; } catch (e) {}
      degMode = deg;
      // بعد = النتيجة معروضة: رقم جديد بيبدأ تعبير جديد، وعملية بتكمّل على النتيجة.
      let justEval = false;
      const paint = function (v) {
        const t = String(v == null ? '' : v);
        out.textContent = t || '0';
        // السطر الصغير فوق بيعرض العملية اللي اتكتبت، عشان الطالب يشوف «17×23» قبل وبعد النتيجة.
        if (outExpr) outExpr.textContent = (expr && expr !== t) ? expr : '';
        const box = out.parentElement;
        if (box) box.classList.toggle('small', t.length > 11);
      };
      const hist = function () { try { return JSON.parse(localStorage.getItem('calcHist') || '[]'); } catch (e) { return []; } };
      const push = function (e, r) {
        const h = hist(); h.unshift({ e: e, r: r, at: Date.now() });
        try { localStorage.setItem('calcHist', JSON.stringify(h.slice(0, 20))); } catch (err) {}
      };
      const showHist = function () {
        const box = $('#clHist'), list = $('#clHistList');
        if (!box || !list) return;
        // نفس الزرار يقفل: كان بيفتح بس، والقائمة بتغطي الآلة كلها فمفيش مخرج غير إعادة تحميل
        // (تقرير QA ١٨ ديسمبر: «فخ»).
        if (box.classList.contains('on')) { box.classList.remove('on'); return; }
        const h = hist();
        list.innerHTML = h.length
          ? h.map(function (x) { return '<div class="row" data-e="' + esc(x.e) + '"><span>' + esc(x.e) + '</span><b>' + esc(x.r) + '</b></div>'; }).join('')
          : '<div class="row"><span>لسه مفيش عمليات.</span><b></b></div>';
        list.querySelectorAll('.row[data-e]').forEach(function (r) {
          r.onclick = function () { expr = r.dataset.e || ''; justEval = false; paint(expr); box.classList.remove('on'); };
        });
        box.classList.add('on');
      };
      const hb = $('#clHistBtn'); if (hb) hb.onclick = showHist;
      // Escape يقفل السجل زي أي نافذة، وزر ✕ واضح جوه العنوان.
      try {
        const hd = $('#clHist'); if (hd && !hd.querySelector('.clx')) {
          const x = document.createElement('button');
          x.type = 'button'; x.className = 'clic clx'; x.textContent = '✕';
          x.setAttribute('aria-label', 'إغلاق السجل');
          x.style.cssText = 'position:absolute;top:10px;left:10px;z-index:6;width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,.10);color:#fff;border:0;font-size:15px';
          x.onclick = function () { hd.classList.remove('on'); };
          hd.appendChild(x);
        }
        if (!window.__calcHistEsc) {
          window.__calcHistEsc = 1;
          document.addEventListener('keydown', function (ev) {
            if (ev.key !== 'Escape') return;
            const b = document.getElementById('clHist');
            if (b && b.classList.contains('on')) { b.classList.remove('on'); ev.preventDefault(); ev.stopPropagation(); }
          }, true);
        }
      } catch (e) {}
      const hbox = $('#clHist'); if (hbox) hbox.onclick = function (e) { if (e.target === hbox) hbox.classList.remove('on'); };
      const run = function () {
        const src = expr.trim();
        if (!src) { justEval = false; paint('0'); return; }
        try {
          const r = evalExpr(src);
          const shown = disp(r);
          if (!justEval) push(src, shown);
          // الناتج بيتحفظ بدقته الكاملة (ممكن يكون بصيغة 1e+21 والمحلل بيقرأها صح دلوقتي)،
          // وjustEval بيخلي الرقم اللي جاي يبدأ من جديد بدل ما يلزق في النتيجة.
          expr = String(r);
          justEval = true;
          paint(shown);
        } catch (e) {
          // سبب الخطأ نفسه، مش «خطأ» بس، والتعبير بيفضل زي ما هو عشان يتصلّح بالحذف.
          justEval = false;
          paint('خطأ: ' + ((e && e.message) || 'مش قادر أحسبها'));
        }
      };
      const modeKey = function () {
        const bs = document.querySelectorAll('#clApp .clk[data-k="mode"]');
        if (bs.length > 1) bs[1].textContent = deg ? 'Deg' : 'Rad';
      };
      const endsWithValue = function () { return /[0-9)%!]$/.test(expr) || /(pi|e)$/.test(expr); };
      // كتابة عادية: بعد = الرقم أو النقطة أو الدالة أو الثابت بيبدأ تعبير جديد (5 ثم = ثم 4
      // مش 54)، والعملية بتكمّل على النتيجة زي ما هي.
      const input = function (k) {
        if (justEval && (/^[0-9.]$/.test(k) || k === '(' || /\($/.test(k) || k === 'pi' || k === 'e')) expr = '';
        justEval = false;
        expr += k;
        paint(expr);
      };
      const press = function (k) {
        if (k === 'C') { expr = ''; justEval = false; paint('0'); return; }
        if (k === 'del') { expr = expr.slice(0, -1); justEval = false; paint(expr); return; }
        if (k === '=') { run(); return; }
        if (k === 'mode') {
          deg = !deg; degMode = deg; modeKey();
          try { localStorage.setItem('calcDeg', deg ? '1' : '0'); } catch (e) {}
          if (expr.trim() && !justEval) { try { paint(disp(evalExpr(expr))); } catch (e) { paint(expr); } }
          return;
        }
        // x² و+/− و1/x بيشتغلوا على التعبير كله بقوس واضح: 2+3 ثم x² بقت (2+3)^2 مش 2+3^2=11،
        // و+/− بقت -(2+3) مش -2+3. لو التعبير ناقص (آخره عملية) الزرار مش بيعمل حاجة مضللة.
        if (k === 'x2') { if (endsWithValue()) { expr = '(' + expr + ')^2'; justEval = false; paint(expr); } return; }
        if (k === 'sign') {
          if (!endsWithValue()) return;
          let depth = 0, outer = /^-\(/.test(expr) && expr.slice(-1) === ')';
          if (outer) {
            for (let i = 1; i < expr.length; i++) {
              if (expr[i] === '(') depth++;
              else if (expr[i] === ')') { depth--; if (depth === 0 && i < expr.length - 1) { outer = false; break; } }
            }
          }
          expr = outer ? expr.slice(2, -1) : '-(' + expr + ')';
          justEval = false; paint(expr); return;
        }
        if (k === 'fact') { if (endsWithValue()) { expr += '!'; justEval = false; paint(expr); } return; }
        if (k === 'inv') {
          if (!expr.trim()) { expr = '1/('; justEval = false; paint(expr); }
          else if (endsWithValue()) { expr = '1/(' + expr + ')'; justEval = false; paint(expr); }
          return;
        }
        if (k === 'paren') {
          // بعد = القوس بيبدأ تعبير جديد. غير كده القوس بيتقفل بس لو اللي قبله رقم أو قوس
          // مقفول؛ قبل كده كان بيقفل بمجرد وجود قوس مفتوح، فـ 2(3+ كان بيطلع 2(3+)
          if (justEval) { input('('); return; }
          const last = expr.slice(-1);
          const o = (expr.match(/\(/g) || []).length, c = (expr.match(/\)/g) || []).length;
          const val = /[0-9)%!]/.test(last) || /(pi|e)$/.test(expr);
          expr += (o > c && val) ? ')' : '(';
          paint(expr); return;
        }
        input(k);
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
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key;
        // نفس سلوك الأزرار بالظبط، وحرف e عشان الصيغة العلمية تتكتب من الكيبورد (1e5).
        if (/^[0-9.+\-*/%()^!]$/.test(k)) { input(k); e.preventDefault(); return; }
        if (k === 'e' || k === 'E') { input('e'); e.preventDefault(); return; }
        if (k === 'Enter' || k === '=') { run(); e.preventDefault(); return; }
        if (k === 'Backspace') { expr = expr.slice(0, -1); justEval = false; paint(expr); e.preventDefault(); return; }
        if (k === 'Escape') { expr = ''; justEval = false; paint('0'); }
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
        const out = $('#lnOut');
        // النتيجة القديمة بتتخفي مع أي خطأ، عشان ما تفضلش باينة كإنها نتيجة المدخلات الجديدة.
        if (P === null || r === null || n === null || P <= 0 || n <= 0 || r < 0 || n !== Math.floor(n)) { if (out) out.hidden = true; say('#lnMsg', 'اكتب مبلغ ومدة (شهور كاملة) أكبر من صفر، وفايدة مش سالبة.'); return; }
        const i = r / 100 / 12;
        const m = i === 0 ? P / n : P * i / (1 - Math.pow(1 + i, -n));
        const total = m * n;
        if (!isFinite(m) || !isFinite(total)) { if (out) out.hidden = true; say('#lnMsg', 'الأرقام دي بره نطاق الحساب.'); return; }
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

  // ---- 6) حاسبة العمر ------------------------------------------------------------------------
  reg('age', 'حاسبة العمر', '🎂', {
    body: function () {
      return dateBox('تاريخ الميلاد', 'agD') +
        '<div class="filerow"><button type="button" id="agGo" class="genbtn">احسب</button></div>' +
        '<div id="agMsg" class="hint"></div><div class="facts" id="agOut" hidden></div>';
    },
    bind: function () {
      const go = $('#agGo');
      if (!go) return;
      go.onclick = function () {
        const v = dIso(val('#agD'));
        const out0 = $('#agOut');
        if (!v) { if (out0) out0.hidden = true; say('#agMsg', 'اكتب تاريخ الميلاد بصيغة يوم/شهر/سنة، مثال 14/05/2003.'); return; }
        const b = new Date(v + 'T00:00:00');
        const now = new Date();
        if (isNaN(b.getTime()) || b > now) { if (out0) out0.hidden = true; say('#agMsg', 'التاريخ لازم يكون في الماضي.'); return; }
        // الطريقة القديمة كانت بتطلع «يوم سالب» لما المولد يوم ٣١ والنهارده أول يوم في شهر أقصر:
        // 31 يناير ← 1 مارس كان بيطلع «26 سنة و1 شهر و-2 يوم». بقى بيثبّت عدد الشهور الكاملة
        // الأول (مع تثبيت اليوم لآخر الشهر لو الشهر أقصر) وبعدها يعدّ الأيام الباقية.
        const bd = b.getDate();
        const anchor = (k) => new Date(b.getFullYear(), b.getMonth() + k, Math.min(bd, new Date(b.getFullYear(), b.getMonth() + k + 1, 0).getDate()));
        let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
        if (now < anchor(months)) months--;
        const a0 = anchor(months);
        const d = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - a0) / 86400000);
        const y = Math.floor(months / 12), m = months % 12;
        const days = Math.floor((now - b) / 86400000);
        const next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
        if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next.setFullYear(now.getFullYear() + 1);
        const left = Math.ceil((next - now) / 86400000);
        const out = $('#agOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + y + ' سنة و ' + m + ' شهر و ' + d + ' يوم</b></div>' +
            '<div>تاريخ الميلاد: ' + dmy(b) + '</div>' +
            '<div>يعني ' + fmt(days) + ' يوم</div>' +
            '<div>عيد الميلاد الجاي بعد ' + left + ' يوم</div>';
        }
        say('#agMsg', '');
      };
    }
  });

  // ---- 7) عدّاد الكلمات ----------------------------------------------------------------------

  // ---- 8) تغيير حالة الأحرف ------------------------------------------------------------------

  // ---- 9) تنظيف النص -------------------------------------------------------------------------

  // ---- 10) Base64 ----------------------------------------------------------------------------

  // ---- 11) مقارنة نصين -----------------------------------------------------------------------

  // ---- 12) مولّد كلمة سر ---------------------------------------------------------------------

  // ---- 13) محوّل الوحدات ----------------------------------------------------------------------
  // جدول الوحدات كان موجود في الملف من غير شاشة بتستعمله. الحرارة مش ضرب في معامل (نقطة البداية
  // مختلفة)، فبتتحول للكلڤن في النص وبعدين للوحدة التانية.
  // الاسم لازم يطابق مفتاح جدول الوحدات حرفياً ('كلفن' بالفاء): كان مكتوب 'كلڤن' هنا،
  // فأي تحويل من أو إلى كلفن كان بيقف عند «اختار الوحدتين».
  const T_IN = { 'سيلزيوس': function (x) { return x + 273.15; }, 'فهرنهايت': function (x) { return (x - 32) * 5 / 9 + 273.15; }, 'كلفن': function (x) { return x; } };
  const T_OUT = { 'سيلزيوس': function (k) { return k - 273.15; }, 'فهرنهايت': function (k) { return (k - 273.15) * 9 / 5 + 32; }, 'كلفن': function (k) { return k; } };
  function unFill(selEl, names, keep) {
    if (!selEl) return;
    selEl.innerHTML = '';
    names.forEach(function (n) {
      const o = document.createElement('option');
      o.value = n; o.textContent = n;
      selEl.appendChild(o);
    });
    if (keep && names.indexOf(keep) >= 0) selEl.value = keep;
  }
  function unCalc() {
    const cat = val('#unCat');
    const from = val('#unFrom'), to = val('#unTo');
    const v = num(val('#unVal'));
    const out = $('#unOut');
    if (!out) return;
    if (v === null) { out.hidden = true; say('#unMsg', 'اكتب رقم الأول.'); return; }
    const set = UNITS[cat] || {};
    let res;
    if (cat === 'حرارة') {
      if (!T_IN[from] || !T_OUT[to]) { out.hidden = true; say('#unMsg', 'اختار الوحدتين.'); return; }
      res = T_OUT[to](T_IN[from](v));
    } else {
      if (!set[from] || !set[to]) { out.hidden = true; say('#unMsg', 'اختار الوحدتين.'); return; }
      res = v * set[from] / set[to];
    }
    if (cat === 'حرارة' && T_IN[from](v) < 0) { out.hidden = true; say('#unMsg', 'الحرارة دي أقل من الصفر المطلق، وده مستحيل فيزيائيًا.'); return; }
    if (!isFinite(res)) { out.hidden = true; say('#unMsg', 'الناتج بره نطاق الحساب.'); return; }
    out.hidden = false;
    // الحرارة مش ليها معامل ثابت (نقطة البداية مختلفة)، فسطر «١ وحدة = كام» مش صحيح ليها ومش بيتعرض.
    out.innerHTML = '<div><b>' + fmt(v) + ' ' + esc(from) + ' = ' + fmt(res, 6) + ' ' + esc(to) + '</b></div>' +
      (cat === 'حرارة' ? '<div class="hint">' + esc(cat) + ' · التحويل عن طريق الكلفن</div>'
        : '<div class="hint">' + esc(cat) + ' · 1 ' + esc(from) + ' = ' + fmt(set[from] / set[to], 6) + ' ' + esc(to) + '</div>');
    say('#unMsg', '');
  }
  reg('units', 'محوّل الوحدات', '📐', {
    body: function () {
      const cats = Object.keys(UNITS);
      return '<div class="pbox"><b>النوع</b><select id="unCat">' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
        '<div class="pbox"><b>من وإلى</b><div class="filerow" style="align-items:center"><input id="unVal" inputmode="decimal" placeholder="1"><select id="unFrom"></select><button type="button" id="unSwap" class="ghost">⇄</button><select id="unTo"></select></div></div>' +
        '<div class="facts" id="unOut" hidden></div><div id="unMsg" class="hint"></div>' +
        '<div class="hint">التحويل بمعاملات ثابتة. الحرارة بتتحوّل عن طريق الكلفن.</div>';
    },
    bind: function () {
      const cat = $('#unCat');
      if (!cat) return;
      const refill = function () {
        const names = Object.keys(UNITS[val('#unCat')] || {});
        const f0 = val('#unFrom'), t0 = val('#unTo');
        unFill($('#unFrom'), names, f0 || names[0]);
        unFill($('#unTo'), names, t0 && names.indexOf(t0) >= 0 ? t0 : (names[1] || names[0]));
        unCalc();
      };
      cat.onchange = refill;
      ['#unFrom', '#unTo', '#unVal'].forEach(function (s) {
        const e = $(s);
        if (!e) return;
        e.addEventListener('input', unCalc);
        e.addEventListener('change', unCalc);
      });
      const sw = $('#unSwap');
      if (sw) sw.onclick = function () {
        const a = $('#unFrom'), b = $('#unTo');
        const t = a.value; a.value = b.value; b.value = t;
        unCalc();
      };
      refill();
      const v0 = $('#unVal');
      if (v0 && !v0.value) v0.value = '1';
      unCalc();
    },
  });

  window.__tools60 = ['calc', 'units', 'pct', 'loan', 'vat', 'age', 'wc', 'case', 'clean', 'b64', 'diff', 'pass'];
})();
