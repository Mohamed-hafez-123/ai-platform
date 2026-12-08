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
  function coef(t) {
    t = String(t).replace(/\*/g, '');
    if (t === '' || t === '+') return 1;
    if (t === '-') return -1;
    const n = Number(t);
    return isNaN(n) ? 0 : n;
  }
  function terms(s) {
    s = String(s).replace(/\s+/g, '').replace(/×/g, '*').replace(/−/g, '-').replace(/\*\*/g, '^').replace(/\^2/g, '²');
    return s.replace(/-/g, '+-').split('+').filter(function (x) { return x !== ''; });
  }
  function parseQuad(s) {
    let a = 0, b = 0, c = 0;
    terms(s).forEach(function (t) {
      if (t.indexOf('²') >= 0) a += coef(t.replace('x²', '').replace('²', ''));
      else if (t.indexOf('x') >= 0) b += coef(t.replace('x', ''));
      else c += Number(t) || 0;
    });
    return { a: a, b: b, c: c };
  }
  function fmt(n) {
    const r = Math.round(n * 1000000) / 1000000;
    return String(r);
  }
  function solveLinear(left, right) {
    const L = parseQuad(left), R = parseQuad(right);
    if (L.a || R.a) throw new Error('المعادلة دي من الدرجة التانية. اكتبها في صيغة ax²+bx+c=0.');
    const a = L.b - R.b, b = R.c - L.c;
    const steps = [];
    steps.push('نجمّع الحدود: ' + fmt(a) + 'x = ' + fmt(b));
    if (a === 0) {
      if (b === 0) { steps.push('الطرفين متساويين: أي قيمة لـ x بتحقق المعادلة (حلول لا نهائية).'); return { answer: 'حلول لا نهائية', steps: steps }; }
      throw new Error('مفيش حل: بعد التجميع بقى ' + fmt(b) + ' = 0 وده مستحيل.');
    }
    const x = b / a;
    steps.push('نقسم الطرفين على ' + fmt(a) + ': x = ' + fmt(b) + ' ÷ ' + fmt(a));
    steps.push('النتيجة: x = ' + fmt(x));
    return { answer: 'x = ' + fmt(x), steps: steps };
  }
  function solveQuad(left, right) {
    const L = parseQuad(left), R = parseQuad(right);
    const a = L.a - R.a, b = L.b - R.b, c = L.c - R.c;
    if (a === 0) return solveLinear(left, right);
    const steps = [];
    steps.push('نكتبها في الصورة: ' + fmt(a) + 'x² + ' + fmt(b) + 'x + ' + fmt(c) + ' = 0');
    const d = b * b - 4 * a * c;
    steps.push('المميّز Δ = b² − 4ac = (' + fmt(b) + ')² − 4×(' + fmt(a) + ')×(' + fmt(c) + ') = ' + fmt(d));
    if (d > 0) {
      const r1 = (-b + Math.sqrt(d)) / (2 * a), r2 = (-b - Math.sqrt(d)) / (2 * a);
      steps.push('Δ > 0 → فيه حلين حقيقيين مختلفين.');
      steps.push('x₁ = (−b + √Δ) ÷ 2a = ' + fmt(r1));
      steps.push('x₂ = (−b − √Δ) ÷ 2a = ' + fmt(r2));
      return { answer: 'x₁ = ' + fmt(r1) + ' · x₂ = ' + fmt(r2), steps: steps };
    }
    if (d === 0) {
      const r = -b / (2 * a);
      steps.push('Δ = 0 → حل واحد مكرر.');
      steps.push('x = −b ÷ 2a = ' + fmt(r));
      return { answer: 'x = ' + fmt(r) + ' (مكرر)', steps: steps };
    }
    const re = -b / (2 * a), im = Math.sqrt(-d) / (2 * a);
    steps.push('Δ < 0 → مفيش حلول حقيقية، فيه حلين مركّبين.');
    steps.push('x = ' + fmt(re) + ' ± ' + fmt(im) + 'i');
    return { answer: fmt(re) + ' ± ' + fmt(im) + 'i', steps: steps };
  }
  function solveInput(raw) {
    const s = String(raw).trim();
    if (!s) throw new Error('اكتب المعادلة الأول.');
    const parts = s.split('=');
    if (parts.length !== 2) throw new Error('المعادلة لازم يكون فيها = واحدة.');
    const left = parts[0], right = parts[1];
    const quad = /x\s*\^?\s*2|²/.test(left + right);
    return quad ? solveQuad(left, right) : solveLinear(left, right);
  }

  reg('mathsolve', 'مساعد حل المسائل', '🧮', {
    body: function () {
      return '<div class="hint">بتحل معادلات من الدرجة الأولى والتانية وبتوريك الخطوات. اكتب زي <b>2x+3=11</b> أو <b>x^2-5x+6=0</b>. ده مش برنامج جبر كامل: الكسور والمتعددة الحدود الأعلى واللوغاريتمات مش مدعومة.</div>' +
        '<div class="pbox"><b>المعادلة</b><input id="msIn" style="' + INP + ';' + MONO + '" placeholder="x^2-5x+6=0" /></div>' +
        '<div class="filerow"><button type="button" id="msGo" class="genbtn">▶ حل</button>' +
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
        } catch (e) { say('#msMsg', window.arErr(e, 'مش قادر أحل المسألة دي.')); if (out) out.innerHTML = '<div class="hint">لسه مفيش مسألة.</div>'; }
      };
      document.querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = function () { const i = $('#msIn'); if (i) i.value = b.getAttribute('data-ex'); go.click(); }; });
    }
  });

  // ============ 2) محرر المعادلات ============================================================
  function renderMath(src) {
    let s = esc(src);
    const SYM = { '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ', '\\pi': 'π', '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ', '\\sigma': 'σ', '\\omega': 'ω', '\\times': '×', '\\div': '÷', '\\pm': '±', '\\le': '≤', '\\ge': '≥', '\\neq': '≠', '\\approx': '≈', '\\infty': '∞', '\\sum': 'Σ', '\\int': '∫', '\\partial': '∂', '\\to': '→', '\\cdot': '·' };
    Object.keys(SYM).forEach(function (k) { s = s.split(k).join(SYM[k]); });
    for (let i = 0; i < 6; i++) {
      const before = s;
      s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, function (m, a, b) {
        return '<span style="display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;margin:0 2px"><span style="border-bottom:1px solid currentColor;padding:0 4px">' + a + '</span><span style="padding:0 4px">' + b + '</span></span>';
      });
      if (s === before) break;
    }
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
    s = s.replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>').replace(/\^(\w)/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/_(\w)/g, '<sub>$1</sub>');
    s = s.replace(/\\left|\\right/g, '').replace(/\\\\/g, '<br>');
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
        '<div class="filerow"><button type="button" id="eqCopy" class="ghost">📋 انسخ LaTeX</button><button type="button" id="eqPng" class="ghost">⬇ نزّل صورة SVG</button></div>' +
        '<div id="eqMsg" class="hint"></div>';
    },
    bind: function () {
      const inp = $('#eqIn');
      if (!inp) return;
      const paint = function () { const o = $('#eqOut'); if (o) o.innerHTML = renderMath(inp.value); };
      inp.oninput = paint;
      paint();
      document.querySelectorAll('[data-t]').forEach(function (b) {
        b.onclick = function () { inp.value += b.getAttribute('data-t'); paint(); };
      });
      const cp = $('#eqCopy');
      if (cp) cp.onclick = async function () { say('#eqMsg', (await copy(inp.value)) ? 'اتنسخت صيغة LaTeX.' : 'مش قادر أنسخ.'); };
      const png = $('#eqPng');
      if (png) png.onclick = function () {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="120"><foreignObject width="600" height="120"><div xmlns="http://www.w3.org/1999/xhtml" style="font:22px system-ui;direction:ltr;padding:16px">' + renderMath(inp.value) + '</div></foreignObject></svg>';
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

  reg('flashcards', 'صانع البطاقات التعليمية', '🗂', {
    body: function () {
      return '<div class="hint">اكتب كل بطاقة في سطر بالشكل <b>السؤال | الجواب</b>، وبعدين ذاكرها بوضع البطاقات: تقلبها وتعلّم اللي عارفه. البطاقات محفوظة على جهازك.</div>' +
        '<div class="pbox"><b>إضافة بطاقات</b><textarea id="fcIn" rows="4" spellcheck="false" style="' + INP + '" placeholder="عاصمة مصر | القاهرة&#10;2+2 | 4"></textarea></div>' +
        '<div class="filerow"><button type="button" id="fcAdd" class="genbtn">＋ ضيف</button><button type="button" id="fcClear" class="ghost">امسح الكل</button></div>' +
        '<div class="pbox"><b>بطاقاتك (<span id="fcCount">0</span>)</b><div id="fcList" class="hint">لسه مفيش بطاقات.</div></div>' +
        '<div class="pbox" id="fcStudy" hidden><b>وضع المراجعة</b>' +
        '<div id="fcCard" style="margin:10px 0;padding:18px;border-radius:14px;background:rgba(139,92,246,.14);text-align:center;font-size:17px;min-height:60px;display:flex;align-items:center;justify-content:center"></div>' +
        '<div class="filerow"><button type="button" id="fcFlip" class="genbtn">اقلب البطاقة</button><button type="button" id="fcNext" class="ghost">اللي بعدها ›</button></div>' +
        '<div class="hint" id="fcProg"></div></div>' +
        '<div id="fcMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#fcAdd');
      if (!add) return;
      let deck = fcLoad(), idx = 0, flipped = false;
      const paint = function () {
        const list = $('#fcList'), cnt = $('#fcCount');
        if (cnt) cnt.textContent = String(deck.length);
        if (list) list.innerHTML = deck.length ? deck.map(function (c, i) { return '<div style="margin:2px 0">' + (i + 1) + '. ' + esc(c.q) + ' ← ' + esc(c.a) + '</div>'; }).join('') : 'لسه مفيش بطاقات.';
        const st = $('#fcStudy');
        if (st) st.hidden = !deck.length;
        const card = $('#fcCard');
        if (card && deck.length) {
          const c = deck[idx % deck.length];
          card.textContent = flipped ? c.a : c.q;
        }
        const prog = $('#fcProg');
        if (prog) prog.textContent = deck.length ? 'بطاقة ' + ((idx % deck.length) + 1) + ' من ' + deck.length : '';
      };
      add.onclick = function () {
        const lines = val('#fcIn').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
        let n = 0;
        lines.forEach(function (l) {
          const p = l.split('|');
          if (p.length >= 2 && p[0].trim() && p[1].trim()) { deck.push({ q: p[0].trim(), a: p.slice(1).join('|').trim() }); n++; }
        });
        if (!n) { say('#fcMsg', 'مفيش سطر بالشكل الصح. لازم «سؤال | جواب».'); return; }
        fcSave(deck); const t = $('#fcIn'); if (t) t.value = '';
        say('#fcMsg', 'اتضافت ' + n + ' بطاقة.'); idx = 0; flipped = false; paint();
      };
      const cl = $('#fcClear');
      if (cl) cl.onclick = function () { deck = []; fcSave(deck); idx = 0; flipped = false; paint(); say('#fcMsg', 'اتمسحت كل البطاقات من جهازك.'); };
      const flip = $('#fcFlip');
      if (flip) flip.onclick = function () { flipped = !flipped; paint(); };
      const nx = $('#fcNext');
      if (nx) nx.onclick = function () { idx = (idx + 1) % Math.max(1, deck.length); flipped = false; paint(); };
      paint();
    }
  });

  // ============ 4) صانع الاختبارات ===========================================================
  const QZ_KEY = 'studyQuiz';
  function qzLoad() { return store.get(QZ_KEY, []); }
  function qzSave(a) { store.set(QZ_KEY, a); }

  reg('quizmaker', 'صانع الاختبارات', '📝', {
    body: function () {
      return '<div class="hint">ضيف أسئلة اختيار من متعدد، وبعدين امتحن نفسك: التصحيح بيحصل في الصفحة وبيوريك الإجابة الصح لكل سؤال. الأسئلة محفوظة على جهازك.</div>' +
        '<div class="pbox"><b>سؤال جديد</b>' +
        '<input id="qzQ" placeholder="نص السؤال" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzA" placeholder="اختيار 1" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzB" placeholder="اختيار 2" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzC" placeholder="اختيار 3" style="' + INP + ';margin-bottom:6px" />' +
        '<input id="qzD" placeholder="اختيار 4" style="' + INP + ';margin-bottom:6px" />' +
        '<select id="qzK" style="' + INP + '"><option value="0">الصح: اختيار 1</option><option value="1">الصح: اختيار 2</option><option value="2">الصح: اختيار 3</option><option value="3">الصح: اختيار 4</option></select>' +
        '</div>' +
        '<div class="filerow"><button type="button" id="qzAdd" class="genbtn">＋ ضيف السؤال</button><button type="button" id="qzStart" class="ghost">▶ ابدأ الاختبار</button><button type="button" id="qzWipe" class="ghost">امسح الكل</button></div>' +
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
        if (l) l.innerHTML = qs.length ? qs.map(function (q, i) { return '<div style="margin:3px 0">' + (i + 1) + '. ' + esc(q.q) + ' <span class="hint">(الصح: ' + esc(q.opts[q.k]) + ')</span></div>'; }).join('') : 'لسه مفيش أسئلة.';
      };
      add.onclick = function () {
        const q = val('#qzQ').trim();
        const opts = [val('#qzA'), val('#qzB'), val('#qzC'), val('#qzD')].map(function (x) { return x.trim(); });
        if (!q) { say('#qzMsg', 'اكتب نص السؤال.'); return; }
        if (opts.filter(Boolean).length < 2) { say('#qzMsg', 'لازم اختيارين على الأقل.'); return; }
        const k = parseInt(val('#qzK'), 10) || 0;
        if (!opts[k]) { say('#qzMsg', 'الاختيار اللي مختاره كإجابة صح فاضي.'); return; }
        qs.push({ q: q, opts: opts.filter(Boolean), k: Math.min(k, opts.filter(Boolean).length - 1) });
        qzSave(qs); paint();
        ['#qzQ', '#qzA', '#qzB', '#qzC', '#qzD'].forEach(function (s) { const e = $(s); if (e) e.value = ''; });
        say('#qzMsg', 'اتضاف السؤال. عندك ' + qs.length + '.');
      };
      const wipe = $('#qzWipe');
      if (wipe) wipe.onclick = function () { qs = []; qzSave(qs); paint(); const r = $('#qzRun'); if (r) r.hidden = true; say('#qzMsg', 'اتمسحت كل الأسئلة.'); };
      const start = $('#qzStart');
      if (start) start.onclick = function () {
        if (!qs.length) { say('#qzMsg', 'ضيف أسئلة الأول.'); return; }
        const run = $('#qzRun'), body = $('#qzBody');
        if (!run || !body) return;
        run.hidden = false;
        body.innerHTML = qs.map(function (q, i) {
          return '<div style="margin:10px 0"><b>' + (i + 1) + '. ' + esc(q.q) + '</b>' +
            q.opts.map(function (o, j) { return '<label style="display:block;margin:3px 0"><input type="radio" name="qz' + i + '" value="' + j + '" /> ' + esc(o) + '</label>'; }).join('') + '</div>';
        }).join('');
        say('#qzScore', '');
      };
      const grade = $('#qzGrade');
      if (grade) grade.onclick = function () {
        let right = 0, answered = 0;
        qs.forEach(function (q, i) {
          const sel = document.querySelector('input[name="qz' + i + '"]:checked');
          if (sel) answered++;
          if (sel && Number(sel.value) === q.k) right++;
        });
        const pct = qs.length ? Math.round((right / qs.length) * 100) : 0;
        say('#qzScore', 'نتيجتك: ' + right + ' من ' + qs.length + ' (' + pct + '%) · جاوبت على ' + answered + ' سؤال.');
      };
      paint();
    }
  });

  window.__tools60f = ['mathsolve', 'eqedit', 'flashcards', 'quizmaker'];
})();
