// أدوات الأعمال: فاتورة، عرض سعر، تتبع المصاريف (الجزء الأول).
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
  const TD = 'padding:7px 8px;border-top:1px solid rgba(255,255,255,.07)';
  const TH = 'text-align:right;padding:8px;background:rgba(139,92,246,.16);white-space:nowrap';
  const money = (n, cur) => (Math.round(n * 100) / 100).toLocaleString('en-US') + ' ' + (cur || 'ج.م');

  reg('invoice', 'صانع الفواتير', '🧾', {
    body: function () {
      return '<div class="hint">فاتورة بنود وكميات وضريبة، بحساب تلقائي للإجمالي، وتنزيلها صفحة HTML تقدر تطبعها PDF من المتصفح.</div>' +
        '<div class="filerow" style="gap:6px"><input id="ivNum" style="' + INP + ';max-width:120px" value="001" placeholder="رقم" />' +
        '<input id="ivDate" type="date" style="' + INP + ';max-width:160px" /></div>' +
        '<div class="pbox"><input id="ivFrom" style="' + INP + ';margin-bottom:6px" placeholder="من (اسمك أو شركتك)" />' +
        '<input id="ivTo" style="' + INP + '" placeholder="إلى (اسم العميل)" /></div>' +
        '<div class="pbox"><b>البنود</b><div id="ivRows"></div>' +
        '<div class="filerow"><button type="button" id="ivAdd" class="ghost">＋ بند</button>' +
        '<input id="ivTax" type="number" min="0" max="100" value="14" style="' + INP + ';max-width:90px" /><span class="hint">ضريبة %</span></div></div>' +
        '<div class="pbox"><b>الإجمالي</b><div id="ivTotal" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="ivCalc" class="genbtn">↻ احسب</button><button type="button" id="ivDl" class="ghost">⬇ نزّل الفاتورة</button></div>' +
        '<div id="ivMsg" class="hint"></div>';
    },
    bind: function () {
      const rows = $('#ivRows');
      if (!rows) return;
      let totals = { sub: 0, tax: 0, all: 0 };
      const items = function () {
        return Array.from(rows.children).map(function (r) {
          return { d: r.querySelector('.ivD').value, q: Number(r.querySelector('.ivQ').value) || 0, p: Number(r.querySelector('.ivP').value) || 0 };
        });
      };
      const calc = function () {
        const its = items();
        const sub = its.reduce(function (a, it) { return a + it.q * it.p; }, 0);
        const tax = sub * (Number(val('#ivTax')) / 100 || 0);
        totals = { sub: sub, tax: tax, all: sub + tax };
        const t = $('#ivTotal');
        if (t) t.innerHTML = 'المجموع: <b>' + money(sub) + '</b> · الضريبة: <b>' + money(tax) + '</b> · <b>الإجمالي: ' + money(sub + tax) + '</b>';
      };
      const addRow = function (d, q, p) {
        const div = document.createElement('div');
        div.className = 'filerow';
        div.style.cssText = 'gap:6px;margin:4px 0';
        div.innerHTML = '<input class="ivD" style="' + INP + ';flex:2;min-width:110px" placeholder="الوصف" value="' + esc(d || '') + '" />' +
          '<input class="ivQ" type="number" min="0" step="1" style="' + INP + ';max-width:70px" value="' + (q || 1) + '" />' +
          '<input class="ivP" type="number" min="0" step="0.01" style="' + INP + ';max-width:90px" value="' + (p || 0) + '" />' +
          '<button type="button" class="ghost ivX">✕</button>';
        rows.appendChild(div);
        div.querySelector('.ivX').onclick = function () { div.remove(); calc(); };
        div.querySelectorAll('input').forEach(function (i) { i.oninput = calc; });
      };
      $('#ivAdd').onclick = function () { addRow(); calc(); };
      const tax = $('#ivTax'); if (tax) tax.oninput = calc;
      const calcBtn = $('#ivCalc'); if (calcBtn) calcBtn.onclick = calc;
      const dt = $('#ivDate'); if (dt && !dt.value) dt.value = new Date().toISOString().slice(0, 10);
      addRow('خدمة تصميم', 1, 500);
      calc();
      $('#ivDl').onclick = function () {
        const its = items().filter(function (it) { return it.d || it.q || it.p; });
        if (!its.length) { say('#ivMsg', 'ضيف بند واحد على الأقل.'); return; }
        const html = '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><title>فاتورة ' + esc(val('#ivNum')) + '</title>' +
          '<style>body{font-family:Tahoma,sans-serif;max-width:760px;margin:30px auto;padding:0 18px;color:#111}h1{font-size:22px}' +
          'table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ddd;padding:8px;text-align:right;font-size:13px}' +
          'th{background:#f3f0ff}.tot{font-size:15px;font-weight:700;text-align:left}</style>' +
          '<h1>فاتورة رقم ' + esc(val('#ivNum')) + '</h1><div>التاريخ: ' + esc(val('#ivDate')) + '</div>' +
          '<p>من: <b>' + esc(val('#ivFrom')) + '</b><br>إلى: <b>' + esc(val('#ivTo')) + '</b></p>' +
          '<table><thead><tr><th>الوصف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' +
          its.map(function (it) { return '<tr><td>' + esc(it.d) + '</td><td>' + it.q + '</td><td>' + money(it.p) + '</td><td>' + money(it.q * it.p) + '</td></tr>'; }).join('') +
          '</tbody></table><div class="tot">المجموع: ' + money(totals.sub) + '<br>الضريبة: ' + money(totals.tax) + '<br>الإجمالي: ' + money(totals.all) + '</div></html>';
        dl('invoice-' + (val('#ivNum') || '001') + '.html', html, 'text/html;charset=utf-8');
        say('#ivMsg', 'اتنزلت. افتحها في المتصفح واطبعها PDF لو محتاج.');
      };
    }
  });

  reg('proposal', 'عرض السعر', '📑', {
    body: function () {
      return '<div class="hint">عرض سعر منظّم: مقدمة، نطاق العمل، المدة، والسعر — وتنزّله صفحة جاهزة للإرسال.</div>' +
        '<div class="pbox"><input id="ppClient" style="' + INP + ';margin-bottom:6px" placeholder="اسم العميل" />' +
        '<input id="ppProject" style="' + INP + '" placeholder="اسم المشروع" /></div>' +
        '<div class="pbox"><b>نطاق العمل (سطر لكل بند)</b><textarea id="ppScope" rows="4" style="' + INP + '">تصميم صفحة هبوط\nتنفيذ الواجهة\nربط نموذج التواصل</textarea></div>' +
        '<div class="filerow" style="gap:6px"><input id="ppDays" type="number" min="1" value="7" style="' + INP + ';max-width:90px" /><span class="hint">المدة بالأيام</span>' +
        '<input id="ppPrice" type="number" min="0" value="5000" style="' + INP + ';max-width:120px" /><span class="hint">السعر</span></div>' +
        '<div class="pbox"><b>معاينة</b><div id="ppOut" style="white-space:pre-wrap;line-height:1.9;font-size:13px"></div></div>' +
        '<div class="filerow"><button type="button" id="ppGo" class="genbtn">↻ اعرض</button><button type="button" id="ppDl" class="ghost">⬇ نزّل</button></div>' +
        '<div id="ppMsg" class="hint"></div>';
    },
    bind: function () {
      const out = $('#ppOut');
      if (!out) return;
      const build = function () {
        const scope = val('#ppScope').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
        const days = Number(val('#ppDays')) || 0, price = Number(val('#ppPrice')) || 0;
        return ['عرض سعر — ' + (val('#ppProject') || 'مشروع'),
          'العميل: ' + (val('#ppClient') || '—'),
          '',
          'نطاق العمل:',
          scope.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n'),
          '',
          'المدة: ' + days + ' يوم',
          'السعر: ' + money(price),
          'السعر يشمل التنفيذ والتعديلات المتفق عليها، وأي إضافة خارج النطاق بتتسعّر لوحدها.'].join('\n');
      };
      $('#ppGo').onclick = function () { out.textContent = build(); say('#ppMsg', 'المعاينة اتحدّثت.'); };
      $('#ppDl').onclick = function () {
        const html = '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><title>عرض سعر</title>' +
          '<style>body{font-family:Tahoma,sans-serif;max-width:700px;margin:40px auto;padding:0 20px;line-height:2;color:#111}h1{color:#4c1d95}</style>' +
          '<pre style="white-space:pre-wrap;font-family:inherit;font-size:15px">' + esc(build()) + '</pre></html>';
        dl('proposal.html', html, 'text/html;charset=utf-8');
      };
      out.textContent = build();
    }
  });

  const EX_KEY = 'bizExpenses';
  reg('expenses', 'تتبع المصاريف', '💸', {
    body: function () {
      return '<div class="hint">سجّل مصاريفك بالفئة، وشوف الإجمالي وكل فئة، ونزّل CSV. البيانات محفوظة على جهازك.</div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<input id="exD" style="' + INP + ';flex:2;min-width:130px" placeholder="الوصف" />' +
        '<input id="exA" type="number" min="0" step="0.01" style="' + INP + ';max-width:100px" placeholder="المبلغ" />' +
        '<input id="exC" style="' + INP + ';max-width:120px" placeholder="الفئة" list="exCats" />' +
        '<datalist id="exCats"><option>مواصلات</option><option>أكل</option><option>أدوات</option><option>اشتراكات</option><option>أخرى</option></datalist>' +
        '<button type="button" id="exAdd" class="genbtn">＋ ضيف</button></div>' +
        '<div class="pbox"><b>الإجمالي</b><div id="exSum" class="hint">—</div></div>' +
        '<div class="pbox"><b>المصاريف</b><div id="exList" class="hint">لسه مفيش مصاريف.</div></div>' +
        '<div class="filerow"><button type="button" id="exCsv" class="ghost">⬇ CSV</button><button type="button" id="exWipe" class="ghost">امسح الكل</button></div>' +
        '<div id="exMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#exAdd');
      if (!add) return;
      let list = store.get(EX_KEY, []);
      const paint = function () {
        const sum = list.reduce(function (a, x) { return a + x.a; }, 0);
        const byCat = {};
        list.forEach(function (x) { byCat[x.c || 'أخرى'] = (byCat[x.c || 'أخرى'] || 0) + x.a; });
        const s = $('#exSum');
        if (s) s.innerHTML = '<b>' + money(sum) + '</b> على ' + list.length + ' مصروف' +
          (Object.keys(byCat).length ? '<div style="margin-top:6px">' + Object.keys(byCat).map(function (k) {
            const pct = sum ? Math.round((byCat[k] / sum) * 100) : 0;
            return '<div style="margin:3px 0"><span class="hint">' + esc(k) + '</span> ' + money(byCat[k]) + ' (' + pct + '%)<div style="height:6px;border-radius:4px;background:rgba(255,255,255,.08);margin-top:2px"><div style="height:6px;border-radius:4px;background:linear-gradient(90deg,#a78bfa,#3b82f6);width:' + pct + '%"></div></div></div>';
          }).join('') + '</div>' : '');
        const l = $('#exList');
        if (!l) return;
        if (!list.length) { l.innerHTML = 'لسه مفيش مصاريف.'; return; }
        l.innerHTML = '<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12.5px"><thead><tr><th style="' + TH + '">الوصف</th><th style="' + TH + '">الفئة</th><th style="' + TH + '">المبلغ</th><th style="' + TH + '"></th></tr></thead><tbody>' +
          list.map(function (x, i) {
            return '<tr><td style="' + TD + '">' + esc(x.d) + '</td><td style="' + TD + '">' + esc(x.c || 'أخرى') + '</td><td style="' + TD + '">' + money(x.a) + '</td>' +
              '<td style="' + TD + '"><button type="button" class="ghost" data-del="' + i + '">✕</button></td></tr>';
          }).join('') + '</tbody></table></div>';
        l.querySelectorAll('[data-del]').forEach(function (b) {
          b.onclick = function () { list.splice(Number(b.getAttribute('data-del')), 1); store.set(EX_KEY, list); paint(); };
        });
      };
      add.onclick = function () {
        const d = val('#exD').trim(), a = Number(val('#exA'));
        if (!d || !a) { say('#exMsg', 'اكتب الوصف والمبلغ.'); return; }
        list.unshift({ d: d, a: a, c: val('#exC').trim() || 'أخرى', t: Date.now() });
        store.set(EX_KEY, list); paint();
        ['#exD', '#exA', '#exC'].forEach(function (s) { const e = $(s); if (e) e.value = ''; });
        say('#exMsg', 'اتضاف.');
      };
      $('#exCsv').onclick = function () {
        if (!list.length) { say('#exMsg', 'مفيش مصاريف تنزّلها.'); return; }
        dl('expenses.csv', 'الوصف,الفئة,المبلغ\n' + list.map(function (x) { return '"' + x.d.replace(/"/g, '""') + '",' + (x.c || 'أخرى') + ',' + x.a; }).join('\n'), 'text/csv;charset=utf-8');
      };
      $('#exWipe').onclick = function () { list = []; store.set(EX_KEY, list); paint(); say('#exMsg', 'اتمسح الكل.'); };
      paint();
    }
  });

  // ============ 4) تحليل SWOT ===============================================================
  reg('swot', 'تحليل SWOT', '🎯', {
    body: function () {
      return '<div class="hint">أربع خانات: القوة والضعف والفرص والتهديدات. اكتب نقطة في كل سطر، وشوف المربع كامل، ونزّله ملف.</div>' +
        '<div class="pbox"><b style="color:#4ade80">القوة</b><textarea id="swS" rows="3" style="' + INP + '">فريق صغير وسريع\nتكلفة تشغيل منخفضة</textarea></div>' +
        '<div class="pbox"><b style="color:#f87171">الضعف</b><textarea id="swW" rows="3" style="' + INP + '">مفيش ميزانية تسويق</textarea></div>' +
        '<div class="pbox"><b style="color:#60a5fa">الفرص</b><textarea id="swO" rows="3" style="' + INP + '">طلب متزايد على الأدوات العربية</textarea></div>' +
        '<div class="pbox"><b style="color:#fbbf24">التهديدات</b><textarea id="swT" rows="3" style="' + INP + '">منافسين عالميين بينزلوا مجانًا</textarea></div>' +
        '<div class="filerow"><button type="button" id="swRun" class="genbtn">↻ اعرض المربع</button><button type="button" id="swDl" class="ghost">⬇ نزّل</button></div>' +
        '<div class="pbox"><b>المربع</b><div id="swOut" class="hint">لسه مفيش تحليل.</div></div>' +
        '<div id="swMsg" class="hint"></div>';
    },
    bind: function () {
      const run = $('#swRun');
      if (!run) return;
      const parts = function () {
        const g = (s) => val(s).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        return { S: g('#swS'), W: g('#swW'), O: g('#swO'), T: g('#swT') };
      };
      run.onclick = function () {
        const p = parts();
        const out = $('#swOut');
        if (!p.S.length && !p.W.length && !p.O.length && !p.T.length) { say('#swMsg', 'اكتب نقطة واحدة على الأقل.'); return; }
        const quad = function (title, arr, color) {
          return '<div style="flex:1;min-width:140px;padding:10px;border-radius:12px;border:1px solid ' + color + ';background:rgba(255,255,255,.03)">' +
            '<b style="color:' + color + '">' + title + ' (' + arr.length + ')</b>' +
            (arr.length ? '<ul style="margin:6px 0 0;padding-inline-start:16px;line-height:1.8;font-size:12.5px">' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<div class="hint">فاضي</div>') + '</div>';
        };
        if (out) out.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap">' + quad('القوة', p.S, '#4ade80') + quad('الضعف', p.W, '#f87171') + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + quad('الفرص', p.O, '#60a5fa') + quad('التهديدات', p.T, '#fbbf24') + '</div>';
        say('#swMsg', 'المربع جاهز.');
      };
      $('#swDl').onclick = function () {
        const p = parts();
        const txt = 'تحليل SWOT\n\nالقوة:\n' + p.S.map(function (x) { return '- ' + x; }).join('\n') +
          '\n\nالضعف:\n' + p.W.map(function (x) { return '- ' + x; }).join('\n') +
          '\n\nالفرص:\n' + p.O.map(function (x) { return '- ' + x; }).join('\n') +
          '\n\nالتهديدات:\n' + p.T.map(function (x) { return '- ' + x; }).join('\n');
        dl('swot.txt', txt);
      };
    }
  });

  // ============ 5) لوحة مؤشرات ==============================================================
  const KPI_KEY = 'bizKpis';
  reg('kpi', 'لوحة مؤشرات', '📈', {
    body: function () {
      return '<div class="hint">حدّد مؤشراتك (الاسم · الهدف · القيمة الحالية) وشوف نسبة الإنجاز وحالة كل مؤشر.</div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<input id="kpN" style="' + INP + ';flex:2;min-width:120px" placeholder="المؤشر" />' +
        '<input id="kpT" type="number" min="0" style="' + INP + ';max-width:90px" placeholder="الهدف" />' +
        '<input id="kpC" type="number" min="0" style="' + INP + ';max-width:90px" placeholder="الحالي" />' +
        '<button type="button" id="kpAdd" class="genbtn">＋ ضيف</button></div>' +
        '<div class="pbox"><b>المؤشرات</b><div id="kpList" class="hint">لسه مفيش مؤشرات.</div></div>' +
        '<div class="filerow"><button type="button" id="kpWipe" class="ghost">امسح الكل</button></div>' +
        '<div id="kpMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#kpAdd');
      if (!add) return;
      let list = store.get(KPI_KEY, []);
      const paint = function () {
        const l = $('#kpList');
        if (!l) return;
        if (!list.length) { l.innerHTML = 'لسه مفيش مؤشرات.'; return; }
        l.innerHTML = list.map(function (k, i) {
          const pct = k.t ? Math.min(100, Math.round((k.c / k.t) * 100)) : 0;
          const color = pct >= 100 ? '#4ade80' : pct >= 60 ? '#60a5fa' : pct >= 30 ? '#fbbf24' : '#f87171';
          return '<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-size:12.5px"><b>' + esc(k.n) + '</b><span class="hint">' + k.c + ' / ' + k.t + ' · ' + pct + '%</span></div>' +
            '<div style="height:8px;border-radius:6px;background:rgba(255,255,255,.08);margin-top:4px"><div style="height:8px;border-radius:6px;background:' + color + ';width:' + pct + '%"></div></div>' +
            '<button type="button" class="ghost" data-kdel="' + i + '" style="margin-top:4px">✕ امسح</button></div>';
        }).join('');
        l.querySelectorAll('[data-kdel]').forEach(function (b) { b.onclick = function () { list.splice(Number(b.getAttribute('data-kdel')), 1); store.set(KPI_KEY, list); paint(); }; });
      };
      add.onclick = function () {
        const n = val('#kpN').trim(), t = Number(val('#kpT')), c = Number(val('#kpC'));
        if (!n || !t) { say('#kpMsg', 'اكتب اسم المؤشر والهدف.'); return; }
        list.push({ n: n, t: t, c: c || 0 });
        store.set(KPI_KEY, list); paint();
        ['#kpN', '#kpT', '#kpC'].forEach(function (s) { const e = $(s); if (e) e.value = ''; });
      };
      $('#kpWipe').onclick = function () { list = []; store.set(KPI_KEY, list); paint(); };
      paint();
    }
  });

  // ============ 6) مولّد خطط العمل ==========================================================
  reg('businessplan', 'مولّد خطط العمل', '📋', {
    body: function () {
      return '<div class="hint">بيكوّن خطة عمل من إجاباتك: الفكرة، الجمهور، طريقة الكسب، التكاليف، والخطوات. الخطة نص منظّم تقدر تنزّله — مش نموذج ذكاء اصطناعي بيكتب من عنده.</div>' +
        '<div class="pbox"><input id="bpName" style="' + INP + ';margin-bottom:6px" placeholder="اسم المشروع" />' +
        '<input id="bpIdea" style="' + INP + ';margin-bottom:6px" placeholder="الفكرة في سطر" />' +
        '<input id="bpAud" style="' + INP + ';margin-bottom:6px" placeholder="الجمهور المستهدف" />' +
        '<input id="bpRev" style="' + INP + ';margin-bottom:6px" placeholder="طريقة الكسب" />' +
        '<input id="bpCost" type="number" min="0" style="' + INP + '" placeholder="التكاليف الشهرية" /></div>' +
        '<div class="pbox"><b>الخطوات (سطر لكل خطوة)</b><textarea id="bpSteps" rows="4" style="' + INP + '">تجهيز نسخة أولى\nتجربة مع 10 مستخدمين\nإطلاق محدود</textarea></div>' +
        '<div class="filerow"><button type="button" id="bpGo" class="genbtn">↻ كوّن الخطة</button><button type="button" id="bpDl" class="ghost">⬇ نزّل</button></div>' +
        '<div class="pbox"><b>الخطة</b><div id="bpOut" style="white-space:pre-wrap;line-height:1.9;font-size:13px" class="hint">لسه مفيش خطة.</div></div>' +
        '<div id="bpMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#bpGo');
      if (!go) return;
      const build = function () {
        const steps = val('#bpSteps').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        const cost = Number(val('#bpCost')) || 0;
        return 'خطة عمل — ' + (val('#bpName') || 'مشروع جديد') + '\n' +
          '='.repeat(30) + '\n\n' +
          '1) الفكرة\n' + (val('#bpIdea') || '—') + '\n\n' +
          '2) الجمهور\n' + (val('#bpAud') || '—') + '\n\n' +
          '3) طريقة الكسب\n' + (val('#bpRev') || '—') + '\n\n' +
          '4) التكاليف\n' + money(cost) + ' شهريًا · ' + money(cost * 12) + ' في السنة\n\n' +
          '5) الخطوات\n' + steps.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n') + '\n\n' +
          '6) المخاطر\n- منافسة قوية: التركيز على جودة التجربة العربية\n- تكلفة عالية: البدء بالنسخة المجانية والمفتوحة المصدر\n';
      };
      go.onclick = function () {
        const o = $('#bpOut');
        if (o) { o.classList.remove('hint'); o.textContent = build(); }
        say('#bpMsg', 'الخطة اتكوّنت من اللي كتبته.');
      };
      $('#bpDl').onclick = function () { dl('business-plan.txt', build()); };
    }
  });

  // ============ 7) إدارة المشاريع ===========================================================
  const PM_KEY = 'bizTasks';
  reg('projectmgmt', 'إدارة المشاريع', '🗂', {
    body: function () {
      return '<div class="hint">مهام بحالة (لسه · شغال · خلص) ونسبة إنجاز، محفوظة على جهازك.</div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<input id="pmT" style="' + INP + ';flex:2;min-width:140px" placeholder="المهمة" />' +
        '<select id="pmS" style="' + INP + ';max-width:120px"><option value="todo">لسه</option><option value="doing">شغال</option><option value="done">خلص</option></select>' +
        '<button type="button" id="pmAdd" class="genbtn">＋ ضيف</button></div>' +
        '<div class="pbox"><b>الإنجاز</b><div id="pmBar" class="hint">—</div></div>' +
        '<div class="pbox"><b>المهام</b><div id="pmList" class="hint">لسه مفيش مهام.</div></div>' +
        '<div id="pmMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#pmAdd');
      if (!add) return;
      let list = store.get(PM_KEY, []);
      const LABEL = { todo: 'لسه', doing: 'شغال', done: 'خلص' };
      const paint = function () {
        const done = list.filter(function (t) { return t.s === 'done'; }).length;
        const pct = list.length ? Math.round((done / list.length) * 100) : 0;
        const bar = $('#pmBar');
        if (bar) bar.innerHTML = '<b>' + pct + '%</b> · ' + done + ' خلصوا من ' + list.length +
          '<div style="height:8px;border-radius:6px;background:rgba(255,255,255,.08);margin-top:6px"><div style="height:8px;border-radius:6px;background:linear-gradient(90deg,#a78bfa,#3b82f6);width:' + pct + '%"></div></div>';
        const l = $('#pmList');
        if (!l) return;
        if (!list.length) { l.innerHTML = 'لسه مفيش مهام.'; return; }
        l.innerHTML = list.map(function (t, i) {
          const color = t.s === 'done' ? '#4ade80' : t.s === 'doing' ? '#fbbf24' : 'rgba(255,255,255,.35)';
          return '<div style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:10px;border:1px solid rgba(255,255,255,.10);margin:5px 0">' +
            '<span style="width:8px;height:8px;border-radius:50%;background:' + color + '"></span>' +
            '<span style="flex:1;font-size:13px;' + (t.s === 'done' ? 'text-decoration:line-through;opacity:.6' : '') + '">' + esc(t.t) + '</span>' +
            '<select data-i="' + i + '" style="' + INP + ';max-width:95px;padding:4px 8px">' +
            ['todo', 'doing', 'done'].map(function (k) { return '<option value="' + k + '"' + (t.s === k ? ' selected' : '') + '>' + LABEL[k] + '</option>'; }).join('') +
            '</select><button type="button" class="ghost" data-pdel="' + i + '">✕</button></div>';
        }).join('');
        l.querySelectorAll('select[data-i]').forEach(function (s) {
          s.onchange = function () { list[Number(s.getAttribute('data-i'))].s = s.value; store.set(PM_KEY, list); paint(); };
        });
        l.querySelectorAll('[data-pdel]').forEach(function (b) {
          b.onclick = function () { list.splice(Number(b.getAttribute('data-pdel')), 1); store.set(PM_KEY, list); paint(); };
        });
      };
      add.onclick = function () {
        const t = val('#pmT').trim();
        if (!t) { say('#pmMsg', 'اكتب اسم المهمة.'); return; }
        list.push({ t: t, s: val('#pmS') || 'todo' });
        store.set(PM_KEY, list); paint();
        const i = $('#pmT'); if (i) i.value = '';
        say('#pmMsg', 'اتضافت.');
      };
      paint();
    }
  });

  window.__tools60k = ['invoice', 'proposal', 'expenses', 'swot', 'kpi', 'businessplan', 'projectmgmt'];
})();
