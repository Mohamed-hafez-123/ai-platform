// أدوات يومية: محوّل العملات (أسعار حقيقية من سيرفر المنصة) وتقويم.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';

  // ── محوّل العملات ────────────────────────────────────────────────────────
  const CUR = {
    USD: 'دولار أمريكي', EGP: 'جنيه مصري', SAR: 'ريال سعودي', AED: 'درهم إماراتي', EUR: 'يورو',
    GBP: 'جنيه إسترليني', KWD: 'دينار كويتي', QAR: 'ريال قطري', IQD: 'دينار عراقي', TRY: 'ليرة تركية',
    MAD: 'درهم مغربي', DZD: 'دينار جزائري', TND: 'دينار تونسي', JOD: 'دينار أردني', LYD: 'دينار ليبي',
    SDG: 'جنيه سوداني', LBP: 'ليرة لبنانية', BHD: 'دينار بحريني', OMR: 'ريال عماني', YER: 'ريال يمني',
    PKR: 'روبية باكستانية', INR: 'روبية هندية', CNY: 'يوان صيني', JPY: 'ين ياباني', CAD: 'دولار كندي',
    AUD: 'دولار أسترالي', CHF: 'فرنك سويسري', SEK: 'كرونة سويدية', NOK: 'كرونة نرويجية', RUB: 'روبل روسي',
    BRL: 'ريال برازيلي', ZAR: 'راند جنوب أفريقي', NGN: 'نايرا نيجيري', KES: 'شلن كيني', THB: 'بات تايلاندي',
    MYR: 'رينجيت ماليزي', IDR: 'روبية إندونيسية', PHP: 'بيسو فلبيني', KRW: 'وون كوري', SYP: 'ليرة سورية'
  };
  const CURKEY = 'fxRatesCache';

  reg('currency', 'محوّل العملات', '⇄', {
    body: function () {
      const opts = function (sel) {
        return Object.keys(CUR).map(function (c) {
          return '<option value="' + c + '"' + (c === sel ? ' selected' : '') + '>' + CUR[c] + ' (' + c + ')</option>';
        }).join('');
      };
      return '<div class="hint">أسعار صرف حقيقية من سيرفر المنصة (مصدر مجاني بيتحدّث مرة في اليوم)، والتحويل بيتحسب لحظيًا. لو الأسعار مش متاحة تقدر تكتب السعر بإيدك.</div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><span class="hint" style="white-space:nowrap">المبلغ</span><input id="cuAmt" type="number" step="any" value="100" aria-label="المبلغ" style="' + INP + ';flex:1;min-width:0" />' +
        '<span class="hint" style="white-space:nowrap">من</span><select id="cuFrom" aria-label="من عملة" style="' + INP + ';max-width:170px">' + opts('USD') + '</select></div>' +
        '<div class="filerow" style="margin:6px 0"><button type="button" id="cuSwap" class="ghost">⇅ اقلب</button></div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><span class="hint" style="white-space:nowrap">إلى</span><select id="cuTo" aria-label="إلى عملة" style="' + INP + ';max-width:170px">' + opts('EGP') + '</select></div>' +
        '<div class="pbox"><b>النتيجة</b><div id="cuOut" class="hint">—</div><div id="cuRate" class="hint"></div></div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="cuManual" type="number" step="any" style="' + INP + ';flex:1;min-width:0" placeholder="سعر الصرف بإيدك (اختياري)" /><button type="button" id="cuUse" class="ghost" style="flex:0 0 auto;width:auto">استخدمه</button></div>' +
        '<div class="pbox"><b>مقارنة سريعة</b><div id="cuTable" class="hint">—</div></div>' +
        '<div id="cuMsg" class="hint"></div>';
    },
    bind: function () {
      const amt = $('#cuAmt');
      if (!amt) return;
      let rates = null, updated = '', manual = null;
      const fmt = function (n) {
        if (!isFinite(n)) return '—';
        const digits = n !== 0 && Math.abs(n) < 0.01 ? 6 : 2;
        return n.toLocaleString('en-US', { maximumFractionDigits: digits });
      };
      const numAr = function (v) {
        const t = String(v == null ? '' : v).trim()
          .replace(/[\u0660-\u0669]/g, function (x) { return String(x.charCodeAt(0) - 0x660); })
          .replace(/[\u06F0-\u06F9]/g, function (x) { return String(x.charCodeAt(0) - 0x6f0); })
          .replace(/٫/g, '.').replace(/٬/g, '').replace(/,/g, '');
        if (t === '') return null;
        const n = Number(t);
        return isFinite(n) ? n : null;
      };
      const calc = function () {
        const a = numAr(val('#cuAmt'));
        if (a === null || a < 0) {
          say('#cuOut', '—');
          say('#cuRate', '');
          const tb0 = $('#cuTable'); if (tb0) tb0.innerHTML = '—';
          say('#cuMsg', 'اكتب مبلغ صحيح (صفر أو أكبر).');
          return;
        }
        const f = val('#cuFrom'), t = val('#cuTo');
        let rate = 0, how = '';
        if (manual && manual.from === f && manual.to === t && manual.v > 0) { rate = manual.v; how = 'سعر بإيدك'; }
        else if (manual && manual.from === t && manual.to === f && manual.v > 0) { rate = 1 / manual.v; how = 'سعر بإيدك (مقلوب)'; }
        else if (rates && rates[f] && rates[t]) { rate = rates[t] / rates[f]; how = 'سعر السيرفر'; }
        if (!rate || !isFinite(rate) || rate < 0) {
          say('#cuOut', '—');
          say('#cuRate', '');
          const tb1 = $('#cuTable'); if (tb1) tb1.innerHTML = '—';
          say('#cuMsg', 'الأسعار مش متاحة دلوقتي — اكتب سعر الصرف في الخانة اللي تحت.');
          return;
        }
        // أي سطر فيه أرقام وكود عملة لاتيني لازم يتعزل LTR، وإلا العربي بيقلب ترتيبه (USD = 13,493.98 EGP 250).
        const ltr = function (s) { return '<span dir="ltr" style="display:inline-block;unicode-bidi:isolate;font-variant-numeric:tabular-nums">' + esc(s) + '</span>'; };
        // وقت آخر تحديث كان بيطلع إنجليزي بتوقيت UTC. بيتحوّل لعربي بتوقيت القاهرة، ولو المتصفح مش عارف يتعامل معاه بيرجع زي ما هو.
        const whenAr = function (v) {
          const d = new Date(v);
          if (!v || isNaN(d.getTime())) return String(v || '');
          try {
            return new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
          } catch (e) { return String(v || ''); }
        };
        const o = $('#cuOut');
        if (o) o.innerHTML = '<span dir="ltr" style="display:inline-block;unicode-bidi:isolate;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums">' + esc(fmt(a) + ' ' + f + ' = ' + fmt(a * rate) + ' ' + t) + '</span>';
        const rt = $('#cuRate');
        if (rt) rt.innerHTML = ltr('1 ' + f + ' = ' + fmt(rate) + ' ' + t) + ' · ' + esc(how) + (updated && how === 'سعر السيرفر' ? ' · آخر تحديث ' + esc(whenAr(updated)) : '');
        const box = $('#cuTable');
        if (box) {
          const base = rates || {};
          const list = ['USD', 'EGP', 'SAR', 'AED', 'EUR', 'GBP'];
          box.innerHTML = !rates || how.indexOf('بإيدك') >= 0 ? '—' : list.filter(function (c) { return c !== f && base[c]; }).map(function (c) {
            return '<div style="font-size:12.5px;margin:3px 0">' + ltr('1 ' + f + ' = ' + fmt(base[c] / base[f]) + ' ' + c) + '</div>';
          }).join('');
        }
        say('#cuMsg', '');
      };
      const load = async function () {
        const cached = store.get(CURKEY, null);
        if (cached && cached.rates && typeof cached.rates === 'object' && Date.now() - cached.at < 6 * 3600 * 1000) {
          rates = cached.rates; updated = cached.updated || '';
          calc();
        }
        try {
          const r = await fetch('/api/rates', { cache: 'no-store' });
          const j = await r.json();
          if (!r.ok || !j || !j.rates) throw new Error('bad');
          rates = j.rates; updated = j.updated || '';
          store.set(CURKEY, { rates: rates, updated: updated, at: Date.now() });
          calc();
        } catch (e) {
          if (!rates) say('#cuMsg', 'أسعار الصرف الحقيقية بتيجي من سيرفر المنصة — مش متاحة في التست المحلي، هتشتغل على اللايف.');
        }
      };
      amt.oninput = calc;
      $('#cuFrom').onchange = calc;
      $('#cuTo').onchange = calc;
      $('#cuSwap').onclick = function () {
        const f = val('#cuFrom'), t = val('#cuTo');
        $('#cuFrom').value = t; $('#cuTo').value = f;
        calc();
      };
      $('#cuUse').onclick = function () {
        const v = numAr(val('#cuManual'));
        if (v === null || v <= 0) {
          manual = null;
          say('#cuOut', '—');
          say('#cuRate', '');
          const tb2 = $('#cuTable'); if (tb2) tb2.innerHTML = '—';
          say('#cuMsg', 'سعر الصرف لازم يكون رقم أكبر من صفر.');
          return;
        }
        manual = { v: v, from: val('#cuFrom'), to: val('#cuTo') };
        calc();
      };
      load();
    }
  });

  // ── تقويم ────────────────────────────────────────────────────────────────
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const DAYS_SHORT = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  reg('calendar', 'تقويم', '🗓', {
    body: function () {
      return '<div class="hint">تقويم شهري بمواعيدك: دوس على أي يوم تضيف ميعاد، وكل حاجة بتتحفظ عندك على الجهاز. وتقدر تصدّر مواعيدك ملف .ics يفتح في تقويم جوجل أو الآيفون.</div>' +
        '<div class="filerow" style="gap:6px;align-items:center;justify-content:space-between">' +
        '<button type="button" id="clPrev" class="ghost" style="width:auto;flex:0 0 auto">‹</button>' +
        '<b id="clMonth" style="flex:1;text-align:center;font-size:15px">—</b>' +
        '<button type="button" id="clNext" class="ghost" style="width:auto;flex:0 0 auto">›</button></div>' +
        '<div class="pbox"><div id="clGrid"></div></div>' +
        '<div class="pbox"><b id="clDayTitle">اختار يوم</b>' +
        '<input id="clTitle" style="' + INP + ';margin:6px 0" placeholder="اسم الميعاد (مثال: اجتماع المشروع)" />' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="clTime" type="time" style="' + INP + ';max-width:130px" /><button type="button" id="clAdd" class="genbtn" style="flex:1;min-width:0">+ ضيف الميعاد</button></div></div>' +
        '<div class="pbox"><b>مواعيد اليوم</b><div id="clList" class="hint">—</div></div>' +
        '<div class="pbox"><b>الجاي</b><div id="clNext7" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="clIcs" class="ghost">تصدير .ics</button></div>' +
        '<div id="clMsg" class="hint"></div>';
    },
    bind: function () {
      const grid = $('#clGrid');
      if (!grid) return;
      const KEY = 'calEvents2';
      let events = store.get(KEY, []);
      if (!Array.isArray(events)) events = [];
      events = events.filter(function (e) {
        return e && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || '')) && typeof e.title === 'string' && e.title.trim();
      }).map(function (e) {
        return { date: String(e.date), time: /^\d{2}:\d{2}$/.test(String(e.time || '')) ? String(e.time) : '', title: e.title };
      });
      let cursor = new Date();
      let sel = iso(new Date());
      const paint = function () {
        const y = cursor.getFullYear(), m = cursor.getMonth();
        say('#clMonth', MONTHS[m] + ' ' + y);
        const first = new Date(y, m, 1);
        const start = first.getDay();
        const daysIn = new Date(y, m + 1, 0).getDate();
        const today = iso(new Date());
        let html = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;font-size:11px;text-align:center;opacity:.7">' +
          DAYS_SHORT.map(function (d) { return '<div>' + d + '</div>'; }).join('') + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:6px">';
        for (let i = 0; i < start; i++) html += '<div></div>';
        for (let d = 1; d <= daysIn; d++) {
          const key = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          const n = events.filter(function (e) { return e.date === key; }).length;
          const isToday = key === today, isSel = key === sel;
          html += '<button type="button" data-day="' + key + '" style="cursor:pointer;border:0;border-radius:10px;padding:7px 0;font:inherit;font-size:12.5px;' +
            'background:' + (isSel ? 'rgba(139,92,246,.45)' : isToday ? 'rgba(139,92,246,.18)' : 'rgba(255,255,255,.04)') + ';color:inherit;position:relative">' +
            d + (n ? '<span style="position:absolute;bottom:2px;left:50%;transform:translateX(-50%);width:5px;height:5px;border-radius:50%;background:#a78bfa"></span>' : '') + '</button>';
        }
        html += '</div>';
        grid.innerHTML = html;
        grid.querySelectorAll('[data-day]').forEach(function (b) {
          b.onclick = function () { sel = b.getAttribute('data-day'); paint(); };
        });
        const dsel = new Date(sel + 'T00:00:00');
        say('#clDayTitle', DAYS[dsel.getDay()] + ' ' + dsel.getDate() + ' ' + MONTHS[dsel.getMonth()]);
        const mine = events.filter(function (e) { return e.date === sel; }).sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
        $('#clList').innerHTML = mine.length ? mine.map(function (e) {
          const i = events.indexOf(e);
          return '<div style="display:flex;gap:6px;align-items:center;margin:5px 0"><span class="hint" style="font-variant-numeric:tabular-nums">' + esc(e.time || '—') + '</span>' +
            '<b style="flex:1;font-size:12.5px;font-weight:600">' + esc(e.title) + '</b>' +
            '<button type="button" class="ghost" data-cedel="' + i + '" style="width:auto">✕</button></div>';
        }).join('') : 'مفيش مواعيد في اليوم ده.';
        $('#clList').querySelectorAll('[data-cedel]').forEach(function (b) {
          b.onclick = function () { events.splice(Number(b.getAttribute('data-cedel')), 1); store.set(KEY, events); paint(); };
        });
        const now = new Date();
        const upcoming = events.filter(function (e) {
          const t = new Date(e.date + 'T' + (e.time || '00:00') + ':00');
          return t >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
        }).sort(function (a, b) { return (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')); }).slice(0, 8);
        $('#clNext7').innerHTML = upcoming.length ? upcoming.map(function (e) {
          const d = new Date(e.date + 'T00:00:00');
          return '<div style="font-size:12.5px;margin:4px 0"><b>' + esc(e.title) + '</b> — ' + DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (e.time ? ' · ' + esc(e.time) : '') + '</div>';
        }).join('') : 'مفيش مواعيد جاية.';
      };
      $('#clPrev').onclick = function () { cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1); paint(); };
      $('#clNext').onclick = function () { cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1); paint(); };
      $('#clAdd').onclick = function () {
        const t = val('#clTitle').trim();
        if (!t) { say('#clMsg', 'اكتب اسم الميعاد.'); return; }
        events.push({ date: sel, time: val('#clTime'), title: t });
        store.set(KEY, events);
        $('#clTitle').value = '';
        paint();
        say('#clMsg', 'اتحفظ في ' + sel + '.');
      };
      $('#clIcs').onclick = function () {
        if (!events.length) { say('#clMsg', 'مفيش مواعيد تصدّرها.'); return; }
        const pad = (n) => String(n).padStart(2, '0');
        const stamp = function (d) {
          return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
        };
        const utcStamp = function (d) {
          return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
        };
        const escIcs = function (t) {
          return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
        };
        const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nexora//Calendar//AR', 'CALSCALE:GREGORIAN'].concat(
          events.map(function (e, i) {
            const start = new Date(e.date + 'T' + (e.time || '09:00') + ':00');
            const end = new Date(start.getTime() + 3600000);
            return ['BEGIN:VEVENT', 'UID:' + Date.now() + '-' + i + '@nexora', 'DTSTAMP:' + utcStamp(new Date()),
              'DTSTART:' + stamp(start), 'DTEND:' + stamp(end), 'SUMMARY:' + escIcs(e.title), 'END:VEVENT'].join('\r\n');
          })
        ).concat(['END:VCALENDAR']).join('\r\n');
        dl('مواعيدي.ics', body, 'text/calendar;charset=utf-8');
        say('#clMsg', 'نزل ملف .ics — افتحه في تقويم جوجل أو الآيفون.');
      };
      paint();
    }
  });
})();
