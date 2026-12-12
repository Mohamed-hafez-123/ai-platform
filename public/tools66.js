// أدوات الدراسة والتعليم (1/2): مساعد حل المسائل، محرر المعادلات، صانع البطاقات، صانع الاختبارات.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';

  // ============ 1) مساعد حل المسائل ==========================================================
  // الأرقام العربية المشرقية (٠-٩) والشرقية (۰-۹) والفاصلة العشرية العربية (٫)
  // بتتحوّل لأرقام إنجليزية قبل أي حساب، فـ ٢x+٣=١١ بتتحل زي 2x+3=11 بالظبط.
  function normDigits(s) {
    return String(s)
      .replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 0x6f0); })
      .replace(/[０-９]/g, function (c) { return String(c.charCodeAt(0) - 0xff10); })
      .replace(/٫/g, '.').replace(/٬/g, '')
      .replace(/(\d),(\d)/g, '$1.$2');
  }
  // صيغة برّه اللي الأداة بتعرف تحلّه: بنقول كده صراحة بدل ما نطلّع إجابة غلط بثقة
  // (زي «مفيش حل» لمعادلة ليها حل، أو «حلول لا نهائية» لمعادلة مالهاش).
  function unsupported(why) {
    return new Error('الصيغة دي مش مدعومة هنا' + (why ? ': ' + why : '') +
      '. الأداة بتحل معادلات خطية وتربيعية في x بس، والأقواس والكسور اللي مقامها رقم ثابت مسموحة. جرّب تكتبها بصيغة أبسط زي 2x+3=11 أو x/2=3.');
  }
  function badSyntax() {
    return new Error('مش فاهم صيغة المعادلة دي. اكتبها زي 2x+3=11 أو x/2=3 أو 3(x+1)=12.');
  }
  // كل طرف بيتمثّل كتعبير تربيعي a·x²+b·x+c، والعمليات عليه بتتحقق من الدرجة:
  // أي حاجة تعدّي الدرجة التانية أو تقسم على تعبير فيه x بتترفض بدل ما تتخمّن.
  function poly(a, b, c) {
    if (!isFinite(a) || !isFinite(b) || !isFinite(c)) throw new Error('الأرقام في المعادلة كبيرة أوي على الأداة دي. جرّب أرقام أصغر.');
    return { a: a, b: b, c: c };
  }
  function pDeg(p) { return p.a !== 0 ? 2 : (p.b !== 0 ? 1 : 0); }
  function pAdd(p, q, sign) { return poly(p.a + sign * q.a, p.b + sign * q.b, p.c + sign * q.c); }
  function pMul(p, q) {
    if (pDeg(p) + pDeg(q) > 2) throw unsupported('الدرجة أعلى من التانية');
    return poly(p.a * q.c + p.b * q.b + p.c * q.a, p.b * q.c + p.c * q.b, p.c * q.c);
  }
  function pDiv(p, q) {
    if (q.a !== 0 || q.b !== 0) throw unsupported('القسمة على تعبير فيه x (كسور جبرية)');
    if (q.c === 0) throw new Error('فيه قسمة على صفر في المعادلة، وده غير معرّف. راجع المقام.');
    return poly(p.a / q.c, p.b / q.c, p.c / q.c);
  }
  function tokenize(s) {
    const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
    s = normDigits(s)
      .replace(/[×✕·]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, function (m) {
        return '^' + m.split('').map(function (c) { return SUP[c]; }).join('');
      })
      .replace(/س/g, 'x').replace(/X/g, 'x');
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s[i + 1] || ''))) {
        const m = s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
        toks.push({ t: 'n', v: Number(m[0]) });
        i += m[0].length;
        continue;
      }
      if (ch === 'x') { toks.push({ t: 'x' }); i++; continue; }
      if ('+-*/^()'.indexOf(ch) >= 0) { toks.push({ t: ch }); i++; continue; }
      if (ch === '|') throw unsupported('القيمة المطلقة |x|');
      if (ch === '√') throw unsupported('الجذور');
      if (ch === '<' || ch === '>' || ch === '≤' || ch === '≥') throw unsupported('دي متباينة مش معادلة');
      if (ch === '%') throw unsupported('النسب المئوية');
      if (/[A-Za-z\u0370-\u03FF\u0600-\u06FF]/.test(ch)) throw unsupported('فيها رمز أو دالة غير x زي «' + ch + '»');
      throw badSyntax();
    }
    return toks;
  }
  // محلّل نزولي بسيط: جمع/طرح، ضرب/قسمة (وضرب ضمني زي 3(x+1) و2x)، أس، أقواس.
  function parseSide(s) {
    const toks = tokenize(s);
    let i = 0;
    if (!toks.length) throw badSyntax();
    const peek = function () { return toks[i]; };
    function expr() {
      let p = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const sign = toks[i++].t === '-' ? -1 : 1;
        p = pAdd(p, term(), sign);
      }
      return p;
    }
    function term() {
      let p = factor();
      for (;;) {
        const t = peek();
        if (!t) return p;
        if (t.t === '*' || t.t === '/') {
          i++;
          const q = factor();
          p = t.t === '*' ? pMul(p, q) : pDiv(p, q);
        } else if (t.t === 'x' || t.t === '(') {
          p = pMul(p, factor()); // ضرب ضمني: 2x أو 3(x+1) أو (x+1)(x+2)
        } else if (t.t === 'n') {
          // رقم بعد تعبير من غير علامة (x2 أو (x+1)2 أو 2 3) صيغة ملخبطة: بنرفضها
          // بدل ما نخمّن قصد اللي كتبها.
          throw new Error('الصيغة ملخبطة: فيه رقم بعد تعبير من غير علامة. اكتب × لو قصدك ضرب، زي (x+1)×2.');
        } else return p;
      }
    }
    function factor() {
      const t = peek();
      if (t && t.t === '+') { i++; return factor(); }
      if (t && t.t === '-') { i++; const p = factor(); return poly(-p.a, -p.b, -p.c); }
      return power();
    }
    function power() {
      const base = atom();
      if (!peek() || peek().t !== '^') return base;
      i++;
      let sign = 1;
      if (peek() && (peek().t === '+' || peek().t === '-')) { if (toks[i++].t === '-') sign = -1; }
      let v;
      if (peek() && peek().t === '(') {
        i++;
        const e = expr();
        if (!peek() || peek().t !== ')') throw badSyntax();
        i++;
        if (e.a !== 0 || e.b !== 0) throw unsupported('الأس فيه x');
        v = sign * e.c;
      } else if (peek() && peek().t === 'n') {
        v = sign * toks[i++].v;
      } else if (peek() && peek().t === 'x') {
        throw unsupported('الأس فيه x');
      } else throw badSyntax();
      if (peek() && peek().t === '^') throw unsupported('أسس مركّبة فوق بعض');
      if (base.a !== 0 || base.b !== 0) {
        if (v === 1) return base;
        if (v === 2) return pMul(base, base);
        if (v === 0) throw unsupported('الأس صفر مع x');
        if (Number.isInteger(v) && v > 2) throw unsupported('الدرجة أعلى من التانية');
        throw unsupported('أسس كسرية أو سالبة مع x');
      }
      if (base.c === 0 && v <= 0) throw new Error('فيه قسمة على صفر في المعادلة، وده غير معرّف. راجع الأس.');
      return poly(0, 0, Math.pow(base.c, v));
    }
    function atom() {
      const t = peek();
      if (!t) throw badSyntax();
      if (t.t === 'n') { i++; return poly(0, 0, t.v); }
      if (t.t === 'x') { i++; return poly(0, 1, 0); }
      if (t.t === '(') {
        i++;
        const p = expr();
        if (!peek() || peek().t !== ')') throw badSyntax();
        i++;
        return p;
      }
      throw badSyntax();
    }
    const p = expr();
    if (i < toks.length) throw badSyntax();
    return p;
  }
  function fmt(n) {
    if (!isFinite(n)) return String(n);
    const r = Math.round(n * 1000000) / 1000000;
    if (r !== 0) return String(r);
    if (n === 0) return '0';
    return String(parseFloat(n.toPrecision(6))); // قيمة صغيرة أوي ما تتقرّبش لصفر
  }
  // صفر تقريبي نسبي: بيفرّق بين خطأ تقريب الكسور العشرية (0.1x+0.2x=0.3x)
  // وبين معامل صغير حقيقي، فما بنقولش «لا نهائية/مفيش حل» بالغلط.
  function nearZero(v, scale) { return Math.abs(v) <= 4 * Number.EPSILON * scale; }
  function solvePoly(a, b, c, scale) {
    // المقياس من معاملات الطرفين الأصلية مش من الباقي بعد التجميع، وإلا باقي
    // تقريب زي 5e-17 (من 0.1x+0.2x=0.3x) هيبان معامل حقيقي ويطلّع حل وحيد غلط.
    scale = Math.max(scale || 0, Math.abs(a), Math.abs(b), Math.abs(c));
    if (scale === 0 || (nearZero(a, scale) && nearZero(b, scale) && nearZero(c, scale))) {
      return { answer: 'حلول لا نهائية', steps: ['الطرفين متساويين: أي قيمة لـ x بتحقق المعادلة (حلول لا نهائية).'] };
    }
    if (nearZero(a, scale)) {
      // خطية: bx + c = 0
      const steps = ['نجمّع الحدود: ' + fmt(b) + 'x = ' + fmt(-c)];
      if (nearZero(b, scale)) throw new Error('مفيش حل: بعد التجميع بقى ' + fmt(c) + ' = 0 وده مستحيل.');
      const x = -c / b;
      if (!isFinite(x)) throw new Error('الحل رقم كبير أوي على الأداة دي.');
      steps.push('نقسم الطرفين على ' + fmt(b) + ': x = ' + fmt(-c) + ' ÷ ' + fmt(b));
      steps.push('النتيجة: x = ' + fmt(x));
      return { answer: 'x = ' + fmt(x), steps: steps };
    }
    const steps = [];
    steps.push('نكتبها في الصورة: ' + fmt(a) + 'x² ' + (b < 0 ? '− ' + fmt(-b) : '+ ' + fmt(b)) + 'x ' + (c < 0 ? '− ' + fmt(-c) : '+ ' + fmt(c)) + ' = 0');
    const d = b * b - 4 * a * c;
    if (!isFinite(d)) throw new Error('الأرقام في المعادلة كبيرة أوي على الأداة دي. جرّب أرقام أصغر.');
    steps.push('المميّز Δ = b² − 4ac = (' + fmt(b) + ')² − 4×(' + fmt(a) + ')×(' + fmt(c) + ') = ' + fmt(d));
    if (nearZero(d, Math.max(b * b, Math.abs(4 * a * c)))) {
      const r = -b / (2 * a);
      steps.push('Δ = 0 → حل واحد مكرر.');
      steps.push('x = −b ÷ 2a = ' + fmt(r));
      return { answer: 'x = ' + fmt(r) + ' (مكرر)', steps: steps };
    }
    if (d > 0) {
      // الصيغة المستقرة: الطرح المباشر كان بيضيّع الجذر الصغير لما b كبيرة (x²+10¹⁴x+1
      // كان جذرها الصغير بيطلع صفر بدل -10⁻¹⁴).
      const q = -0.5 * (b + (b >= 0 ? Math.sqrt(d) : -Math.sqrt(d)));
      const r1 = q / a, r2 = q !== 0 ? c / q : (-b - Math.sqrt(d)) / (2 * a);
      if (!isFinite(r1) || !isFinite(r2)) throw new Error('الحل رقم كبير أوي على الأداة دي.');
      steps.push('Δ > 0 → فيه حلين حقيقيين مختلفين.');
      steps.push('x₁ = (−b + √Δ) ÷ 2a = ' + fmt(r1));
      steps.push('x₂ = (−b − √Δ) ÷ 2a = ' + fmt(r2));
      return { answer: 'x₁ = ' + fmt(r1) + ' · x₂ = ' + fmt(r2), steps: steps };
    }
    const re = -b / (2 * a), im = Math.abs(Math.sqrt(-d) / (2 * a));
    if (!isFinite(re) || !isFinite(im)) throw new Error('الحل رقم كبير أوي على الأداة دي.');
    steps.push('Δ < 0 → مفيش حلول حقيقية، فيه حلين مركّبين.');
    steps.push('x = ' + fmt(re) + ' ± ' + fmt(im) + 'i');
    return { answer: fmt(re) + ' ± ' + fmt(im) + 'i', steps: steps };
  }
  function solveInput(raw) {
    const s = String(raw).trim().replace(/＝/g, '=');
    if (!s) throw new Error('اكتب المعادلة الأول.');
    const parts = s.split('=');
    if (parts.length !== 2) throw new Error('المعادلة لازم يكون فيها = واحدة.');
    if (!parts[0].trim() || !parts[1].trim()) throw badSyntax();
    const L = parseSide(parts[0]), R = parseSide(parts[1]);
    const scale = Math.max(Math.abs(L.a), Math.abs(L.b), Math.abs(L.c),
      Math.abs(R.a), Math.abs(R.b), Math.abs(R.c));
    return solvePoly(L.a - R.a, L.b - R.b, L.c - R.c, scale);
  }

  reg('mathsolve', 'مساعد حل المسائل', '🧮', {
    body: function () {
      return '<div class="hint">بتحل معادلات من الدرجة الأولى والتانية وبتوريك الخطوات. اكتب زي <b>2x+3=11</b> أو <b>x^2-5x+6=0</b>. الأقواس والكسور اللي مقامها رقم ثابت والأرقام العربية (٢x+٣=١١) مدعومة. الدرجة الأعلى من التانية والجذور واللوغاريتمات والكسور الجبرية مش مدعومة، والأداة هتقولك كده صراحة بدل ما تخمّن إجابة.</div>' +
        '<div class="pbox"><b>المعادلة</b><input id="msIn" style="' + INP + ';' + MONO + '" placeholder="x^2-5x+6=0" /></div>' +
        '<div class="filerow"><button type="button" id="msGo" class="genbtn">حل</button>' +
        '<button type="button" class="ghost" data-ex="2x+3=11">مثال خطّي</button>' +
        '<button type="button" class="ghost" data-ex="x^2-5x+6=0">مثال تربيعي</button></div>' +
        '<div class="pbox"><b>الخطوات</b><div id="msOut"><div class="hint">لسه مفيش مسألة.</div></div></div>' +
        '<div id="msMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#msGo');
      if (!go) return;
      go.onclick = function () {
        say('#msMsg', '');
        const out = $('#msOut');
        try {
          const r = solveInput(val('#msIn'));
          if (out) {
            out.innerHTML = '<div style="font-size:15px;font-weight:700;margin-bottom:6px">الإجابة: ' + esc(r.answer) + '</div>' +
              r.steps.map(function (s, i) { return '<div class="hint" style="margin:3px 0">' + (i + 1) + '. ' + esc(s) + '</div>'; }).join('');
          }
        } catch (e) { if (out) out.innerHTML = '<div class="hint">لسه مفيش مسألة.</div>'; say('#msMsg', window.arErr ? window.arErr(e, 'مش قادر أحل المسألة دي.') : ((e && e.message) || 'مش قادر أحل المسألة دي.')); }
      };
      document.querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = function () { const i = $('#msIn'); if (i) i.value = b.getAttribute('data-ex'); go.click(); }; });
    }
  });

  // ============ 2) محرر المعادلات ============================================================
  function renderMath(src) {
    let s = esc(src);
    const SYM = { '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ', '\\pi': 'π', '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ', '\\sigma': 'σ', '\\omega': 'ω', '\\times': '×', '\\div': '÷', '\\pm': '±', '\\le': '≤', '\\ge': '≥', '\\neq': '≠', '\\approx': '≈', '\\infty': '∞', '\\sum': 'Σ', '\\int': '∫', '\\partial': '∂', '\\to': '→', '\\cdot': '·' };
    Object.keys(SYM).forEach(function (k) { s = s.split(k).join(SYM[k]); });
    // الكسور: لازم نتّبع الأقواس المتداخلة. القاعدة القديمة كانت بتقف عند أول قوس، فمعادلة
    // الدرجة التانية (بسطها فيه \sqrt{...}) ماكانتش بتترسم خالص وتفضل LaTeX خام تحت «المعاينة».
    const group = function (str, i) {
      if (str[i] !== '{') return null;
      let d = 0;
      for (let k = i; k < str.length; k++) {
        if (str[k] === '{') d++;
        else if (str[k] === '}') { d--; if (!d) return { body: str.slice(i + 1, k), end: k }; }
      }
      return null;
    };
    for (let guard = 0; guard < 50; guard++) {
      let pos = s.lastIndexOf('\\frac'), hit = null;
      while (pos >= 0 && !hit) {
        const a = group(s, pos + 5);
        if (a) { const b = group(s, a.end + 1); if (b) hit = { pos: pos, a: a, b: b }; }
        pos = pos > 0 ? s.lastIndexOf('\\frac', pos - 1) : -1;
      }
      if (!hit) break;
      s = s.slice(0, hit.pos) + '<span style="display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;margin:0 2px"><span style="border-bottom:1px solid currentColor;padding:0 4px">' + hit.a.body + '</span><span style="padding:0 4px">' + hit.b.body + '</span></span>' + s.slice(hit.b.end + 1);
    }
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
    s = s.replace(/\^(\{[^{}]*\}|[A-Za-z0-9])/g, function (m, a) { return '<sup>' + (a.charAt(0) === '{' ? a.slice(1, -1) : a) + '</sup>'; });
    s = s.replace(/_(\{[^{}]*\}|[A-Za-z0-9])/g, function (m, a) { return '<sub>' + (a.charAt(0) === '{' ? a.slice(1, -1) : a) + '</sub>'; });
    s = s.replace(/\\left|\\right/g, '').replace(/\\\\/g, '<br>');
    // لو فضل أي أمر LaTeX أو قوس مفتوح، الرسمة ناقصة: بنقول كده بصراحة بدل ما نعرض الكود الخام
    // تحت عنوان «المعاينة» — معاينة بتعرض المصدر بتكدب على اللي بيقراها.
    if (/\\[A-Za-z]+|[{}]/.test(s)) return null;
    return s;
  }

  reg('eqedit', 'محرر المعادلات', '∑', {
    body: function () {
      return '<div class="hint">اكتب المعادلة بصيغة LaTeX مبسّطة وشوفها بتترسم على طول، وانسخ صيغة LaTeX جاهزة لأي محرر تاني. المدعوم: الكسور وsqrt والأسس والرموز اليونانية.</div>' +
        '<div class="pbox"><b>الصيغة</b><textarea id="eqIn" rows="3" spellcheck="false" style="' + INP + ';' + MONO + '">\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}</textarea></div>' +
        '<div class="filerow" style="flex-wrap:wrap;gap:6px">' +
        '<button type="button" class="ghost" data-t="\\frac{a}{b}">كسر</button>' +
        '<button type="button" class="ghost" data-t="\\sqrt{x}">جذر</button>' +
        '<button type="button" class="ghost" data-t="x^{2}">أس</button>' +
        '<button type="button" class="ghost" data-t="\\alpha">α</button>' +
        '<button type="button" class="ghost" data-t="\\pi">π</button>' +
        '<button type="button" class="ghost" data-t="\\sum_{i=1}^{n}">مجموع</button>' +
        '</div>' +
        '<div class="pbox"><b>المعاينة</b><div id="eqOut" style="min-height:60px;display:flex;align-items:center;justify-content:center;font-size:22px;direction:ltr"></div></div>' +
        '<div class="filerow"><button type="button" id="eqCopy" class="ghost">انسخ LaTeX</button><button type="button" id="eqPng" class="ghost">نزّل صورة SVG</button></div>' +
        '<div id="eqMsg" class="hint"></div>';
    },
    bind: function () {
      const inp = $('#eqIn');
      if (!inp) return;
      const paint = function () {
        const o = $('#eqOut'); if (!o) return;
        say('#eqMsg', '');
        const html = renderMath(inp.value);
        o.innerHTML = html === null
          ? '<div class="hint" style="font-size:13.5px;line-height:1.7">الصيغة دي فيها حاجة الأداة مش قادرة ترسمها. جرّب صيغة أبسط، أو اضغط «انسخ LaTeX» وكمّلها في محرر تاني.</div>'
          : html;
      };
      inp.oninput = paint;
      paint();
      document.querySelectorAll('[data-t]').forEach(function (b) {
        b.onclick = function () { inp.value += b.getAttribute('data-t'); paint(); };
      });
      const cp = $('#eqCopy');
      if (cp) cp.onclick = async function () { say('#eqMsg', (await copy(inp.value)) ? 'اتنسخت صيغة LaTeX.' : 'مش قادر أنسخ.'); };
      const png = $('#eqPng');
      if (png) png.onclick = function () {
        const math = renderMath(inp.value);
        if (math === null) { say('#eqMsg', 'مش قادر أرسم الصيغة دي كصورة. جرّب صيغة أبسط.'); return; }
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="120"><foreignObject width="600" height="120"><div xmlns="http://www.w3.org/1999/xhtml" style="font:22px system-ui;direction:ltr;padding:16px">' + math + '</div></foreignObject></svg>';
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        a.download = 'equation.svg';
        document.body.append(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        say('#eqMsg', 'نزلت المعادلة كـ SVG.');
      };
    }
  });

  // ============ 3) صانع البطاقات التعليمية ===================================================
  const FC_KEY = 'studyFlashcards';
  function fcLoad() { return store.get(FC_KEY, []); }
  function fcSave(a) { store.set(FC_KEY, a); }


  // ============ 4) صانع الاختبارات ===========================================================
  const QZ_KEY = 'studyQuiz';
  // رد الموديل المفروض يبقى JSON؛ بنستخرج أول مصفوفة فيه ونتحقق من كل سؤال قبل ما نضيفه.
  function qzParse(txt) {
    const s = String(txt || '');
    const a = s.indexOf('['), b = s.lastIndexOf(']');
    let arr = null;
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = null; } }
    if (!Array.isArray(arr)) return [];
    const out = [];
    arr.forEach(function (it) {
      if (!it || !it.q || !Array.isArray(it.opts)) return;
      const rawOpts = it.opts.slice(0, 4).map(function (o) { return String(o == null ? '' : o).trim(); });
      const k0 = parseInt(it.k, 10);
      if (!(k0 >= 0 && k0 < rawOpts.length) || !rawOpts[k0]) return;
      const opts = [], remap = {};
      rawOpts.forEach(function (o, i) { if (o) { remap[i] = opts.length; opts.push(o); } });
      if (opts.length < 2) return;
      out.push({ q: String(it.q).trim().slice(0, 400), opts: opts, k: remap[k0] });
    });
    return out;
  }
  function qzLoad() { return store.get(QZ_KEY, []); }
  function qzSave(a) { store.set(QZ_KEY, a); }

  reg('quizmaker', 'صانع الاختبارات', '📝', {
    body: function () {
      return '<div class="hint">اكتب موضوع والمنصة تولّد لك أسئلة اختيار من متعدد، أو ضيف أسئلة بإيدك. بعدين امتحن نفسك: التصحيح بيحصل في الصفحة وبيوريك الإجابة الصح لكل سؤال. الأسئلة محفوظة على جهازك.</div>' +
        '<div class="pbox"><b>ولّد أسئلة من موضوع</b>' +
        '<div class="hint">اكتب الموضوع أو الصق جزء من مذكراتك — التوليد بيشتغل لما تدوس الزرار بس.</div>' +
        '<input id="qzTopic" placeholder="مثال: الخلية ومكوناتها" style="' + INP + ';margin-bottom:6px" />' +
        '<div class="filerow" style="gap:6px;align-items:center"><span class="hint" style="white-space:nowrap">عدد الأسئلة</span><input id="qzN" type="number" min="1" max="10" value="5" aria-label="عدد الأسئلة" style="' + INP + ';max-width:80px" /><button type="button" id="qzGen" class="genbtn" style="flex:1;min-width:0">ولّد الأسئلة</button></div>' +
        '<div id="qzGenMsg" class="hint"></div></div>' +
        '<div class="pbox"><b>سؤال جديد</b>' +
        '<input id="qzQ" placeholder="نص السؤال" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzA" placeholder="اختيار 1" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzB" placeholder="اختيار 2" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzC" placeholder="اختيار 3" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzD" placeholder="اختيار 4" style="' + INP + ';margin-bottom:6px" />' +
        '<select id="qzK" style="' + INP + '"><option value="0">الصح: اختيار 1</option><option value="1">الصح: اختيار 2</option><option value="2">الصح: اختيار 3</option><option value="3">الصح: اختيار 4</option></select>' +
        '</div>' +
        '<div class="filerow"><button type="button" id="qzAdd" class="genbtn">+ ضيف السؤال</button><button type="button" id="qzStart" class="ghost">ابدأ الاختبار</button><button type="button" id="qzWipe" class="ghost">امسح الكل</button></div>' +
        '<div class="pbox"><b>الأسئلة (<span id="qzCount">0</span>)</b><div id="qzList" class="hint">لسه مفيش أسئلة.</div></div>' +
        '<div class="pbox" id="qzRun" hidden><b>الاختبار</b><div id="qzBody"></div><div class="filerow"><button type="button" id="qzGrade" class="genbtn">صحّح</button></div><div id="qzScore" class="hint"></div></div>' +
        '<div id="qzMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#qzAdd');
      if (!add) return;
      let qs = qzLoad();
      const paint = function () {
        const c = $('#qzCount'); if (c) c.textContent = String(qs.length);
        const l = $('#qzList');
        if (l) {
          l.innerHTML = qs.length ? qs.map(function (q, i) {
            return '<div style="margin:4px 0;display:flex;gap:6px;align-items:flex-start"><div style="flex:1;min-width:0">' + (i + 1) + '. ' + esc(q.q) + ' <span class="hint">(الصح: ' + esc(q.opts[q.k]) + ')</span></div>' +
              '<button type="button" class="ghost" data-qze="' + i + '" style="flex:0 0 auto;width:auto;padding:4px 10px;font-size:12px">تعديل</button></div>';
          }).join('') : 'لسه مفيش أسئلة.';
          // «تعديل» بيرجّع السؤال للخانة اللي فوق، فتعدّله وتضيفه تاني — نفس الفورم، مفيش شاشة جديدة.
          Array.prototype.forEach.call(l.querySelectorAll('[data-qze]'), function (btn) {
            btn.onclick = function () {
              const i = Number(btn.getAttribute('data-qze'));
              const q = qs[i]; if (!q) return;
              const t = $('#qzQ'); if (t) t.value = q.q;
              ['#qzA', '#qzB', '#qzC', '#qzD'].forEach(function (s, j) { const e = $(s); if (e) e.value = q.opts[j] || ''; });
              const k = $('#qzK'); if (k) k.value = String(q.k);
              qs.splice(i, 1); qzSave(qs); paint();
              say('#qzMsg', 'السؤال بقى في الخانة اللي فوق — عدّله واضغط «ضيف السؤال».');
              if (t) { try { t.focus(); t.scrollIntoView({ block: 'center' }); } catch (e) {} }
            };
          });
        }
      };
      add.onclick = function () {
        const q = val('#qzQ').trim();
        const opts = [val('#qzA'), val('#qzB'), val('#qzC'), val('#qzD')].map(function (x) { return x.trim(); });
        if (!q) { say('#qzMsg', 'اكتب نص السؤال.'); return; }
        if (opts.filter(Boolean).length < 2) { say('#qzMsg', 'لازم اختيارين على الأقل.'); return; }
        const k = parseInt(val('#qzK'), 10) || 0;
        if (!opts[k]) { say('#qzMsg', 'الاختيار اللي مختاره كإجابة صح فاضي.'); return; }
        const kept = opts.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return x.o; });
        qs.push({ q: q, opts: kept.map(function (x) { return x.o; }), k: kept.findIndex(function (x) { return x.i === k; }) });
        qzSave(qs); paint();
        ['#qzQ', '#qzA', '#qzB', '#qzC', '#qzD'].forEach(function (s) { const e = $(s); if (e) e.value = ''; });
        say('#qzMsg', 'اتضاف السؤال. عندك ' + qs.length + '.');
      };
      const gen = $('#qzGen');
      if (gen) gen.onclick = async function () {
        const topic = val('#qzTopic').trim();
        const n = Math.max(1, Math.min(10, parseInt(val('#qzN'), 10) || 5));
        if (topic.length < 3) { say('#qzGenMsg', 'اكتب الموضوع الأول (٣ حروف على الأقل).'); return; }
        gen.disabled = true;
        const t0 = Date.now();
        // «بيولّد…» ثابتة كانت بتقعد دقيقة كاملة من غير أي إشارة إن فيه حاجة بتحصل.
        const tick = setInterval(function () { say('#qzGenMsg', 'بحضّر الأسئلة… ' + Math.round((Date.now() - t0) / 1000) + 'ث'); }, 1000);
        say('#qzGenMsg', 'بحضّر الأسئلة… 0ث');
        try {
          const h = { 'Content-Type': 'application/json' };
          try { if (window.authHdr) Object.assign(h, await window.authHdr()); } catch (e) {}
          const baseAsk = 'اعمل ' + n + ' سؤال اختيار من متعدد (٤ اختيارات لكل سؤال، إجابة صح واحدة) عن الموضوع ده:\n' + topic.slice(0, 3000) +
            '\n\nرجّع JSON بس من غير أي كلام تاني، بالشكل ده بالظبط:\n[{"q":"نص السؤال","opts":["اختيار 1","اختيار 2","اختيار 3","اختيار 4"],"k":0}]\n(k رقم الاختيار الصح من 0 لـ3)' +
            '\n\nكل الأسئلة والاختيارات بالعربي الفصيح. ممنوع أي كلمة إنجليزية إلا اسم علم أو صيغة رياضية.';
          const arabic = /[\u0600-\u06FF]/.test(topic);
          const hasLatin = function (list) {
            if (!arabic) return false;
            const latin = /[A-Za-z]{3,}/;
            return list.some(function (q) { return latin.test(String(q.q || '')) || (q.opts || []).some(function (o) { return latin.test(String(o || '')); }); });
          };
          const askQuiz = async function (note) {
            const r = await fetch('/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: baseAsk + (note || '') }] }) });
            const ct = String(r.headers.get('content-type') || '');
            let reply = '';
            if (ct.indexOf('ndjson') >= 0) {
              const rd = r.body.getReader(), dec = new TextDecoder();
              let buf = '';
              for (;;) {
                const st = await rd.read(); if (st.done) break;
                buf += dec.decode(st.value, { stream: true });
                let i;
                while ((i = buf.indexOf('\n')) >= 0) {
                  const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
                  if (!line) continue;
                  let o = null;
                  try { o = JSON.parse(line); } catch (e) { continue; }
                  if (o && o.t === 'd' && o.v) reply += o.v;
                  if (o && (o.t === 'error' || o.t === 'err') && o.v) throw new Error(o.v);
                }
              }
            } else {
              const j = await r.json().catch(function () { return null; });
              if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
              reply = String(j.reply || j.text || '');
            }
            return qzParse(reply);
          };
          let got = await askQuiz('');
          // سؤال عربي جواه كلمة إنجليزي عيب بيبان للطالب: بنعيد التوليد مرة واحدة بطلب أشد،
          // ولو لسه فيه كلمة إنجليزية بنقولها بصراحة بدل ما نسلّمها كأنها سليمة.
          if (got.length && hasLatin(got)) {
            const again = await askQuiz('\n\nمهم: الأسئلة اللي فاتت كان فيها كلمات إنجليزية جوه جمل عربية. اكتب كل حاجة بالعربي، وأي مصطلح إنجليزي اكتبه بالعربي أو بين قوسين.');
            if (again.length) got = again;
          }
          if (!got.length) { say('#qzGenMsg', 'الرد مكنش على شكل أسئلة — جرّب تاني أو اكتب الموضوع أوضح.'); return; }
          qs = qs.concat(got); qzSave(qs); paint();
          say('#qzGenMsg', 'اتولد ' + got.length + ' سؤال واتضافوا تحت. دوس «تعديل» على أي سؤال لو عايز تغيّره.' + (hasLatin(got) ? ' لاحظ: فيه سؤال فيه كلمة إنجليزي — دوس «تعديل» وغيّرها.' : ''));
        } catch (e) {
          say('#qzGenMsg', 'مش قادر أولّد دلوقتي — ' + (window.arErr ? window.arErr(e) : (e && e.message) || 'خطأ'));
        } finally { clearInterval(tick); gen.disabled = false; }
      };
      const wipe = $('#qzWipe');
      if (wipe) wipe.onclick = function () { qs = []; qzSave(qs); paint(); const r = $('#qzRun'); if (r) r.hidden = true; say('#qzMsg', 'اتمسحت كل الأسئلة.'); };
      let runQs = [];
      const start = $('#qzStart');
      if (start) start.onclick = function () {
        if (!qs.length) { const r0 = $('#qzRun'); if (r0) r0.hidden = true; runQs = []; say('#qzMsg', 'ضيف أسئلة الأول.'); return; }
        const run = $('#qzRun'), body = $('#qzBody');
        if (!run || !body) return;
        runQs = qs.slice();
        run.hidden = false;
        body.innerHTML = runQs.map(function (q, i) {
          return '<div style="margin:10px 0"><b>' + (i + 1) + '. ' + esc(q.q) + '</b>' +
            q.opts.map(function (o, j) { return '<label style="display:block;margin:3px 0"><input type="radio" name="qz' + i + '" value="' + j + '" /> ' + esc(o) + '</label>'; }).join('') + '</div>';
        }).join('');
        say('#qzScore', '');
      };
      const grade = $('#qzGrade');
      if (grade) grade.onclick = function () {
        const list = runQs.length ? runQs : qs;
        let right = 0, answered = 0;
        list.forEach(function (q, i) {
          const sel = document.querySelector('input[name="qz' + i + '"]:checked');
          if (sel) answered++;
          if (sel && Number(sel.value) === q.k) right++;
        });
        const pct = list.length ? Math.round((right / list.length) * 100) : 0;
        say('#qzScore', 'نتيجتك: ' + right + ' من ' + list.length + ' (' + pct + '%) · جاوبت على ' + answered + ' سؤال.');
      };
      paint();
    }
  });

  window.__tools60f = ['mathsolve', 'eqedit', 'flashcards', 'quizmaker'];
})();
