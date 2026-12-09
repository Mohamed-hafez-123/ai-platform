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
  const num = (v) => { const n = Number(String(v).trim()); return isFinite(n) ? n : null; };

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
      if (minIn) minIn.oninput = function () { if (!id) { left = Math.max(1, Number(minIn.value) || 25) * 60; show(); } };
      const tick = function () {
        left--;
        show();
        if (left <= 0) { stop(); say('#tmMsg', 'خلص الوقت ✅'); beep(); }
      };
      const run = function () {
        if (id) return;
        id = setInterval(tick, 1000);
        saveState();
      };
      if (start) start.onclick = function () {
        if (id) return;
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
      if (reset) reset.onclick = function () { stop(); left = Math.max(1, Number(val('#tmMin')) || 25) * 60; show(); say('#tmMsg', ''); };
      show();
    }
  });

  reg('dates', 'حساب التواريخ', '📅', {
    body: function () {
      return '<div class="pbox"><b>من تاريخ</b><input id="dtA" type="date"></div>' +
        '<div class="pbox"><b>إلى تاريخ</b><input id="dtB" type="date"></div>' +
        '<div class="filerow"><button type="button" id="dtGo" class="genbtn">احسب الفرق</button></div>' +
        '<div class="facts" id="dtOut" hidden></div><div id="dtMsg" class="hint"></div>';
    },
    bind: function () {
      const b = $('#dtB');
      if (b && !b.value) b.value = new Date().toISOString().slice(0, 10);
      const go = $('#dtGo');
      if (!go) return;
      go.onclick = function () {
        const a = val('#dtA'), bb = val('#dtB');
        if (!a || !bb) { say('#dtMsg', 'اختار التاريخين.'); return; }
        const d1 = new Date(a + 'T00:00:00'), d2 = new Date(bb + 'T00:00:00');
        if (isNaN(d1) || isNaN(d2)) { say('#dtMsg', 'تاريخ غلط.'); return; }
        const days = Math.round((d2 - d1) / 86400000);
        let work = 0;
        const step = days >= 0 ? 1 : -1;
        for (let i = 0; i !== days + step; i += step) {
          const d = new Date(d1.getTime() + i * 86400000);
          const w = d.getDay();
          if (w !== 5 && w !== 6) work++;
        }
        const out = $('#dtOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + Math.abs(days) + ' يوم</b> (' + (days >= 0 ? 'بعد' : 'قبل') + ')</div>' +
            '<div>' + (Math.abs(days) / 7).toFixed(1) + ' أسبوع · ' + (Math.abs(days) / 30.44).toFixed(1) + ' شهر</div>' +
            '<div>أيام عمل (بدون جمعة وسبت): ' + work + '</div>';
        }
        say('#dtMsg', '');
      };
    }
  });

  reg('hijri', 'التاريخ الهجري', '🌙', {
    body: function () {
      return '<div class="pbox"><b>تاريخ ميلادي</b><input id="hjIn" type="date"></div>' +
        '<div class="filerow"><button type="button" id="hjGo" class="genbtn">حوّل للهجري</button></div>' +
        '<div class="facts" id="hjOut" hidden></div><div id="hjMsg" class="hint"></div>' +
        '<div class="hint">التحويل بيستخدم تقويم أم القرى اللي في المتصفح، وممكن يفرق يوم عن التقويم المحلي.</div>';
    },
    bind: function () {
      const go = $('#hjGo');
      if (!go) return;
      go.onclick = function () {
        const v = val('#hjIn');
        if (!v) { say('#hjMsg', 'اختار تاريخ.'); return; }
        const d = new Date(v + 'T12:00:00');
        try {
          const h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { dateStyle: 'full' }).format(d);
          const g = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full' }).format(d);
          const out = $('#hjOut');
          if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(h) + '</b></div><div class="hint">' + esc(g) + '</div>'; }
          say('#hjMsg', '');
        } catch (e) { say('#hjMsg', 'المتصفح ده مش بيدعم التقويم الهجري.'); }
      };
    }
  });

  reg('sleep', 'حاسبة النوم', '😴', {
    body: function () {
      return '<div class="pbox"><b>هتصحى الساعة</b><input id="spWake" type="time" value="07:00"></div>' +
        '<div class="filerow"><button type="button" id="spGo" class="genbtn">احسب أوقات النوم</button></div>' +
        '<div class="facts" id="spOut" hidden></div><div id="spMsg" class="hint"></div>' +
        '<div class="hint">الحساب على دورات نوم 90 دقيقة + 15 دقيقة للدخول في النوم.</div>';
    },
    bind: function () {
      const go = $('#spGo');
      if (!go) return;
      go.onclick = function () {
        const t = val('#spWake');
        if (!t) { say('#spMsg', 'اختار وقت الصحيان.'); return; }
        const parts = t.split(':');
        const wake = new Date();
        wake.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
        if (wake < new Date()) wake.setDate(wake.getDate() + 1);
        const rows = [];
        for (let c = 6; c >= 3; c--) {
          const d = new Date(wake.getTime() - (c * 90 + 15) * 60000);
          rows.push('<div>' + c + ' دورات (' + (c * 1.5) + ' ساعة): <b>' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + '</b></div>');
        }
        const out = $('#spOut');
        if (out) { out.hidden = false; out.innerHTML = rows.join(''); }
        say('#spMsg', '');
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
        if (!w || !h || w <= 0 || h <= 0) { say('#bmMsg', 'اكتب وزن وطول صحيحين.'); return; }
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

  reg('tip', 'قسمة الحساب', '🍽️', {
    body: function () {
      return '<div class="pbox"><b>الحساب</b><input id="tpBill" inputmode="decimal" placeholder="250"></div>' +
        '<div class="pbox"><b>البقشيش %</b><input id="tpPct" inputmode="decimal" value="10"></div>' +
        '<div class="pbox"><b>عدد الأشخاص</b><input id="tpN" inputmode="numeric" value="2"></div>' +
        '<div class="filerow"><button type="button" id="tpGo" class="genbtn">احسب</button></div>' +
        '<div class="facts" id="tpOut" hidden></div><div id="tpMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#tpGo');
      if (!go) return;
      go.onclick = function () {
        const b = num(val('#tpBill')), p = num(val('#tpPct')) || 0, n = Math.max(1, num(val('#tpN')) || 1);
        if (b === null) { say('#tpMsg', 'اكتب الحساب.'); return; }
        const tip = b * p / 100, total = b + tip;
        const out = $('#tpOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>الإجمالي: ' + total.toFixed(2) + '</b></div><div>البقشيش: ' + tip.toFixed(2) + '</div><div>نصيب كل واحد: ' + (total / n).toFixed(2) + '</div>';
        }
        say('#tpMsg', '');
      };
    }
  });


  // ---- تنظيم (بيتحفظ على الجهاز) --------------------------------------------------------------
  const store = {
    get: function (k, d) { try { return JSON.parse(localStorage.getItem('t60_' + k) || 'null') || d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('t60_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  reg('notes', 'ملاحظات سريعة', '🗒️', {
    body: function () {
      return '<div class="pbox"><b>ملاحظة جديدة</b><textarea id="ntIn" rows="4" placeholder="اكتب أي حاجة..."></textarea></div>' +
        '<div class="filerow"><button type="button" id="ntAdd" class="genbtn">احفظ</button><button type="button" id="ntClear" class="ghost">امسح الكل</button></div>' +
        '<div class="facts" id="ntList"></div><div id="ntMsg" class="hint"></div>' +
        '<div class="hint">الملاحظات بتتحفظ على جهازك بس.</div>';
    },
    bind: function () {
      const render = function () {
        const list = store.get('notes', []);
        const box = $('#ntList'); if (!box) return;
        if (!list.length) { box.innerHTML = '<div>مفيش ملاحظات لسه.</div>'; return; }
        box.innerHTML = '';
        list.forEach(function (n, i) {
          const row = document.createElement('div');
          row.className = 'filrowx';
          const t = document.createElement('span');
          t.textContent = new Date(n.at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + n.text;
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'ghost'; del.textContent = 'حذف';
          del.onclick = function () { const l = store.get('notes', []); l.splice(i, 1); store.set('notes', l); render(); };
          row.appendChild(t); row.appendChild(del); box.appendChild(row);
        });
      };
      const add = $('#ntAdd');
      if (add) add.onclick = function () {
        const t = val('#ntIn').trim();
        if (!t) { say('#ntMsg', 'اكتب حاجة الأول.'); return; }
        const l = store.get('notes', []); l.unshift({ text: t, at: Date.now() }); store.set('notes', l);
        const e = $('#ntIn'); if (e) e.value = '';
        say('#ntMsg', 'اتحفظت.'); render();
      };
      const c = $('#ntClear');
      if (c) c.onclick = function () { if (!confirm('هتمسح كل الملاحظات؟')) return; store.set('notes', []); render(); say('#ntMsg', 'اتمسحت.'); };
      render();
    }
  });


  window.__tools60c = [ 'timer',  'dates',  'hijri',  'sleep',  'bmi',  'tip',  'notes'];
})();
