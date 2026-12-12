// أدوات التصميم والوقت والتنظيم. كل حاجة بتشتغل على الجهاز، والملفات بتتحمّل من المتصفح مباشرة.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) { try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e2) { return false; } }
  };
  const dl = (name, text, type) => {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  // أرقام عربية-هندية (٠١٢…) كانت بتترفض كإن الخانة فاضية: الطالب بيكتب ٧٠ وياخد «اكتب الرقمين».
  const ar2en = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  const num = (v) => { const t = ar2en(v).replace(/[٫٬,]/g, (c) => c === '٬' || c === ',' ? '' : '.').trim(); if (t === '') return null; const n = Number(t); return isFinite(n) ? n : null; };

  // ---- ألوان ---------------------------------------------------------------------------------
  function hex2rgb(h) {
    let s = String(h).trim().replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
  }
  const lum = (c) => { const a = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };









  // ---- وقت -----------------------------------------------------------------------------------

  reg('timer', 'مؤقّت التركيز', '⏳', {
    body: function () {
      return '<div class="pbox"><b>الدقائق</b><input id="tmMin" type="number" min="1" max="180" value="25"></div>' +
        '<div class="facts" id="tmShow" style="text-align:center;font-size:34px;font-weight:800">25:00</div>' +
        '<div class="filerow"><button type="button" id="tmStart" class="genbtn">ابدأ</button><button type="button" id="tmPause" class="ghost">وقف مؤقت</button><button type="button" id="tmReset" class="ghost">من الأول</button></div>' +
        '<div id="tmMsg" class="hint"></div><div class="hint">المؤقّت بيكمّل من مكانه لو عملت تحديث للصفحة أو قفلت التطبيق ورجعت.</div>';
    },
    bind: function () {
      let left = 25 * 60, id = null;
      // وقت النهاية محفوظ على الجهاز، فالتحديث مش بيرجّع المؤقّت من الأول.
      const KEY = 'focusTimer1';
      const saveState = function () {
        try {
          if (id) localStorage.setItem(KEY, JSON.stringify({ end: Date.now() + left * 1000 }));
          else localStorage.removeItem(KEY);
        } catch (e) {}
      };
      const show = function () {
        const m = Math.floor(left / 60), s = left % 60;
        const e = $('#tmShow'); if (e) e.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      };
      const stop = function () { if (id) { clearInterval(id); id = null; } saveState(); };
      const beep = function () {
        try {
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          const o = ac.createOscillator(), g = ac.createGain();
          o.connect(g); g.connect(ac.destination);
          o.frequency.value = 880; g.gain.value = 0.15;
          o.start(); setTimeout(() => { o.stop(); ac.close(); }, 700);
        } catch (e) {}
      };
      const start = $('#tmStart'), pause = $('#tmPause'), reset = $('#tmReset'), minIn = $('#tmMin');
      const minsOf = function () { const n = num(val('#tmMin')); return (n === null || n < 1 || n > 180) ? null : n; };
      if (minIn) minIn.oninput = function () { if (!id) { const m = minsOf(); if (m !== null) { left = Math.round(m * 60); show(); } } };
      let endAt = 0;
      const tick = function () {
        left = endAt ? Math.round((endAt - Date.now()) / 1000) : left - 1;
        if (left <= 0) { left = 0; show(); stop(); say('#tmMsg', 'خلص الوقت ✅'); beep(); return; }
        show();
      };
      const run = function () {
        if (id) return;
        endAt = Date.now() + left * 1000;
        id = setInterval(tick, 250);
        saveState();
      };
      if (start) start.onclick = function () {
        if (id) return;
        if (left <= 0) {
          const m = minsOf();
          if (m === null) { say('#tmMsg', 'اكتب الدقائق من 1 لـ180.'); return; }
          left = Math.round(m * 60); show();
        }
        say('#tmMsg', 'شغال...');
        run();
      };
      // رجوع من تحديث الصفحة: نكمّل من وقت النهاية المحفوظ.
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (saved && saved.end) {
          const rest = Math.round((saved.end - Date.now()) / 1000);
          if (rest > 0) {
            left = rest;
            show();
            run();
            say('#tmMsg', 'كمّلت من آخر مرة: فاضل ' + Math.floor(left / 60) + ' دقيقة.');
          } else {
            localStorage.removeItem(KEY);
          }
        }
      } catch (e) {}
      if (pause) pause.onclick = function () { stop(); say('#tmMsg', 'متوقف مؤقتًا.'); };
      if (reset) reset.onclick = function () { const m = minsOf(); if (m === null) { say('#tmMsg', 'اكتب الدقائق من 1 لـ180.'); return; } stop(); left = Math.round(m * 60); show(); say('#tmMsg', ''); };
      show();
    }
  });

  reg('dates', 'حساب التواريخ', '📅', {
    body: function () {
      return dateBox('من تاريخ', 'dtA') +
        dateBox('إلى تاريخ', 'dtB') +
        '<div class="filerow"><button type="button" id="dtGo" class="genbtn">احسب الفرق</button></div>' +
        '<div class="facts" id="dtOut" hidden></div><div id="dtMsg" class="hint"></div>';
    },
    bind: function () {
      const b = $('#dtB');
      if (b && !b.value) b.value = dmy(new Date());
      const go = $('#dtGo');
      if (!go) return;
      go.onclick = function () {
        const a = dIso(val('#dtA')), bb = dIso(val('#dtB'));
        const out0 = $('#dtOut');
        if (!a || !bb) { if (out0) out0.hidden = true; say('#dtMsg', 'اكتب التاريخين بصيغة يوم/شهر/سنة، مثال 14/05/2003.'); return; }
        const d1 = new Date(a + 'T00:00:00'), d2 = new Date(bb + 'T00:00:00');
        if (isNaN(d1) || isNaN(d2)) { if (out0) out0.hidden = true; say('#dtMsg', 'تاريخ غلط.'); return; }
        const days = Math.round((d2 - d1) / 86400000);
        if (Math.abs(days) > 36600) { if (out0) out0.hidden = true; say('#dtMsg', 'المدى كبير أوي على الحاسبة دي (أكتر من ١٠٠ سنة).'); return; }
        // «من 1 ديسمبر لـ1 ديسمبر» كان بيقول 0 يوم ويعدّ يوم عمل واحد. مفيش مدى = مفيش أيام عمل.
        let work = 0;
        const step = days >= 0 ? 1 : -1;
        for (let i = 0; days !== 0 && i !== days + step; i += step) {
          const d = new Date(d1.getTime() + i * 86400000);
          const w = d.getDay();
          if (w !== 5 && w !== 6) work++;
        }
        const out = $('#dtOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div>' + dmy(d1) + ' ← ' + dmy(d2) + '</div>' +
          '<div><b>' + Math.abs(days) + ' يوم</b> (' + (days >= 0 ? 'بعد' : 'قبل') + ')</div>' +
            '<div>' + (Math.abs(days) / 7).toFixed(1) + ' أسبوع · ' + (Math.abs(days) / 30.44).toFixed(1) + ' شهر</div>' +
            '<div>أيام عمل (بدون جمعة وسبت): ' + work + '</div>';
        }
        say('#dtMsg', '');
      };
    }
  });

  reg('hijri', 'التاريخ الهجري', '🌙', {
    body: function () {
      return dateBox('تاريخ ميلادي', 'hjIn') +
        '<div class="filerow"><button type="button" id="hjGo" class="genbtn">حوّل للهجري</button></div>' +
        '<div class="facts" id="hjOut" hidden></div><div id="hjMsg" class="hint"></div>' +
        '<div class="hint">التحويل بيستخدم تقويم أم القرى اللي في المتصفح، وممكن يفرق يوم عن التقويم المحلي.</div>';
    },
    bind: function () {
      const go = $('#hjGo');
      if (!go) return;
      go.onclick = function () {
        const v = dIso(val('#hjIn'));
        if (!v) { const o0 = $('#hjOut'); if (o0) o0.hidden = true; say('#hjMsg', 'اكتب تاريخ بصيغة يوم/شهر/سنة، مثال 14/05/2003.'); return; }
        const d = new Date(v + 'T12:00:00');
        try {
          const h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { dateStyle: 'full' }).format(d);
          const g = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full' }).format(d);
          const out = $('#hjOut');
          if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(h) + '</b></div><div class="hint">' + esc(g) + '</div>' + (window.dmy ? '<div class="hint">الميلادي: ' + esc(window.dmy(v)) + '</div>' : ''); }
          say('#hjMsg', '');
        } catch (e) { const o1 = $('#hjOut'); if (o1) o1.hidden = true; say('#hjMsg', 'المتصفح ده مش بيدعم التقويم الهجري.'); }
      };
    }
  });


  reg('bmi', 'حاسبة كتلة الجسم', '⚖️', {
    body: function () {
      return '<div class="pbox"><b>الوزن (كجم)</b><input id="bmW" inputmode="decimal" placeholder="70"></div>' +
        '<div class="pbox"><b>الطول (سم)</b><input id="bmH" inputmode="decimal" placeholder="175"></div>' +
        '<div class="filerow"><button type="button" id="bmGo" class="genbtn">احسب</button></div>' +
        '<div class="facts" id="bmOut" hidden></div><div id="bmMsg" class="hint"></div>' +
        '<div class="hint">ده مؤشر تقريبي، مش تشخيص طبي.</div>';
    },
    bind: function () {
      const go = $('#bmGo');
      if (!go) return;
      go.onclick = function () {
        const w = num(val('#bmW')), h = num(val('#bmH'));
        const o0 = $('#bmOut');
        if (!w || !h || w <= 0 || h <= 0) { if (o0) o0.hidden = true; say('#bmMsg', 'اكتب وزن وطول صحيحين.'); return; }
        // مدخلات مستحيلة (10 سم طول) كانت بتطلع نتيجة واثقة من غير تحذير.
        if (w < 2 || w > 500) { if (o0) o0.hidden = true; say('#bmMsg', 'الوزن لازم يكون بين 2 و500 كجم.'); return; }
        if (h < 50 || h > 250) { if (o0) o0.hidden = true; say('#bmMsg', 'الطول لازم يكون بين 50 و250 سم.'); return; }
        const m = h / 100;
        const bmi = w / (m * m);
        const cat = bmi < 18.5 ? 'نقص وزن' : bmi < 25 ? 'وزن طبيعي' : bmi < 30 ? 'زيادة وزن' : 'سمنة';
        const lo = 18.5 * m * m, hi = 24.9 * m * m;
        const out = $('#bmOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + bmi.toFixed(1) + ' — ' + cat + '</b></div><div>الوزن الصحي لطولك: ' + lo.toFixed(1) + ' إلى ' + hi.toFixed(1) + ' كجم</div>';
        }
        say('#bmMsg', '');
      };
    }
  });



  // ---- تنظيم (بيتحفظ على الجهاز) --------------------------------------------------------------
  const store = {
    get: function (k, d) { try { return JSON.parse(localStorage.getItem('t60_' + k) || 'null') || d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('t60_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };



  window.__tools60c = [ 'timer',   'dates',   'hijri',   'bmi'];
})();
