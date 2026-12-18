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
      // الهيكل من كارت «التقويم» في المرجع: عنوان الشهر + أسهم، شبكة الشهر بأسماء الأيام،
      // شريط «أحداث اليوم» مع شريحة «＋ حدث»، وبعده صفوف الأحداث بالساعة والخط الملون.
      return '<div class="nx-sub">أجندتك اليومية</div>' +
        '<div class="nx-cal-head"><b id="clMonth">—</b><div class="nav">' +
        '<button type="button" id="clPrev" aria-label="الشهر السابق">›</button>' +
        '<button type="button" id="clNext" aria-label="الشهر الجاي">‹</button></div></div>' +
        '<div class="nx-cal"><div class="nx-dow" id="clDow"></div><div class="nx-days" id="clGrid"></div></div>' +
        '<div class="nx-row" style="justify-content:space-between;margin:14px 2px 10px">' +
        '<b id="clDayTitle" style="font-size:15px">أحداث اليوم</b>' +
        '<button type="button" id="clAddChip" class="nx-chip on">＋ حدث</button></div>' +
        '<div id="clList"><div class="hint">—</div></div>' +
        '<div class="nx-panel" style="margin-top:12px"><h4>ميعاد جديد</h4>' +
        '<input id="clTitle" style="' + INP + ';margin:6px 0" placeholder="اسم الميعاد (مثال: اجتماع المشروع)" />' +
        '<div class="filerow" style="gap:8px;align-items:center"><input id="clTime" type="time" style="' + INP + ';max-width:140px" />' +
        '<button type="button" id="clAdd" class="nx-btn" style="flex:1;min-width:0">＋ ضيف الميعاد</button></div></div>' +
        '<div class="nx-panel" style="margin-top:12px"><h4>الجاي</h4><div id="clNext7" class="hint">—</div></div>' +
        '<div class="filerow" style="margin-top:12px"><button type="button" id="clIcs" class="nx-btn ghost">تصدير .ics</button></div>' +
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
        const dow = $('#clDow');
        if (dow) dow.innerHTML = DAYS_SHORT.map(function (d) { return '<span>' + d + '</span>'; }).join('');
        const prevDays = new Date(y, m, 0).getDate();
        let html = '';
        for (let i = start - 1; i >= 0; i--) html += '<span class="nx-day off" aria-hidden="true">' + (prevDays - i) + '</span>';
        for (let d = 1; d <= daysIn; d++) {
          const key = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          const n = events.filter(function (e) { return e.date === key; }).length;
          const isToday = key === today, isSel = key === sel;
          html += '<button type="button" data-day="' + key + '" class="nx-day' + (isSel ? ' sel' : '') +
            (isToday ? ' today' : '') + (n ? ' has' : '') + '">' + d + '</button>';
        }
        const tail = (7 - ((start + daysIn) % 7)) % 7;
        for (let i = 1; i <= tail; i++) html += '<span class="nx-day off" aria-hidden="true">' + i + '</span>';
        grid.innerHTML = html;
        grid.querySelectorAll('[data-day]').forEach(function (b) {
          b.onclick = function () { sel = b.getAttribute('data-day'); paint(); };
        });
        const dsel = new Date(sel + 'T00:00:00');
        say('#clDayTitle', 'أحداث اليوم · ' + DAYS[dsel.getDay()] + ' ' + dsel.getDate());
        const mine = events.filter(function (e) { return e.date === sel; }).sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
        // صف الحدث زي الكارت: الساعة فوقها الفترة (صباحاً/عصراً/مساءً)، خط ملون، وبعده العنوان.
        const per = function (t) {
          if (!/^\d{2}:\d{2}$/.test(String(t || ''))) return 'اليوم';
          const h = Number(String(t).slice(0, 2));
          return h < 12 ? 'صباحاً' : h < 17 ? 'ظهراً' : h < 20 ? 'عصراً' : 'مساءً';
        };
        const LINE = ['#f97316', '#38bdf8', '#a78bfa', '#34d399'];
        $('#clList').innerHTML = mine.length ? mine.map(function (e, k) {
          const i = events.indexOf(e);
          return '<div class="nx-event"><div class="etime"><b>' + esc(e.time || '—') + '</b><span>' + per(e.time) + '</span></div>' +
            '<span class="eline" style="background:' + LINE[k % LINE.length] + '"></span>' +
            '<div class="nx-grow"><b class="tt">' + esc(e.title) + '</b>' +
            '<div class="nx-mut nx-small">' + esc(DAYS[dsel.getDay()]) + ' ' + dsel.getDate() + ' ' + esc(MONTHS[dsel.getMonth()]) + '</div></div>' +
            '<button type="button" class="del" data-cedel="' + i + '" aria-label="احذف الميعاد">✕</button></div>';
        }).join('') : '<div class="hint">مفيش مواعيد في اليوم ده. اضغط «＋ حدث» وتضيف واحد.</div>';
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
      const addChip = $('#clAddChip');
      if (addChip) addChip.onclick = function () { const t = $('#clTitle'); if (t) { try { t.focus(); } catch (e) {} } };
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
