// أدوات الدراسة والتعليم (2/2): مخطط الدراسة، الخرائط الذهنية، دفتر الملاحظات، مولد المراجع.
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
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';
  const TH = 'text-align:right;padding:8px 10px;background:rgba(139,92,246,.16);white-space:nowrap';
  const TD = 'padding:7px 10px;border-top:1px solid rgba(255,255,255,.07)';

  // الأرقام العربية المشرقية (٠-٩) والشرقية (۰-۹) والفاصلة العشرية العربية (٫)
  // بتتقبل في المدخلات زي الأرقام الإنجليزية بالظبط: ٦ ساعات و٥ أيام.
  function numAr(s) {
    const t = String(s == null ? '' : s).trim()
      .replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 0x6f0); })
      .replace(/٫/g, '.').replace(/٬/g, '')
      .replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, '');
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t) ? Number(t) : NaN;
  }

  function buildPlan(subjects, perDay, days) {
    const items = subjects.map(function (s) { return { name: s.name, left: s.hours, examIn: s.examIn }; })
      .sort(function (a, b) { return a.examIn - b.examIn; });
    const plan = [];
    const starved = [];
    for (let d = 1; d <= days; d++) {
      // لو كل المواد خلصت أو امتحانها عدّى، مفيش داعي نكمّل لف على أيام فاضية.
      if (items.every(function (it) { return it.left <= 0.001 || it.examIn < d || (it.examIn === d && it.examIn !== 1); })) break;
      let cap = perDay;
      const row = [];
      items.forEach(function (it) {
        if (cap <= 0 || it.left <= 0) return;
        // المواد بتتذاكر قبل يوم امتحانها، إلا اللي امتحانها بعد يوم واحد:
        // دي بتتذاكر النهاردة (يوم 1) بحد أقصى ساعات اليوم، بدل ما تطلع صفر ساعة.
        if (it.examIn <= d && !(it.examIn === 1 && d === 1)) return;
        const take = Math.min(it.left, cap);
        it.left -= take; cap -= take;
        row.push({ name: it.name, hours: Math.round(take * 100) / 100 });
      });
      if (row.length) plan.push({ day: d, items: row });
    }
    items.forEach(function (it) { if (it.left > 0.001) starved.push({ name: it.name, left: Math.round(it.left * 100) / 100, examIn: it.examIn }); });
    return { plan: plan, starved: starved };
  }

  reg('studyplan', 'مخطط الدراسة', '🗓', {
    body: function () {
      return '<div class="hint">اكتب كل مادة في سطر: <b>اسم المادة | عدد الساعات | فاضل كام يوم للامتحان</b>. المخطط بيرتّب الساعات على الأيام، وبيحطّ المواد اللي امتحانها أقرب الأول، وبيقولك لو الساعات مش كفاية.</div>' +
        '<div class="pbox"><b>المواد</b><textarea id="spIn" rows="4" spellcheck="false" style="' + INP + '" placeholder="رياضة | 6 | 5&#10;فيزياء | 4 | 3&#10;عربي | 3 | 7"></textarea></div>' +
        '<div class="filerow" style="gap:8px;align-items:center">' +
        '<input id="spPer" type="text" inputmode="decimal" value="3" aria-label="ساعات المذاكرة في اليوم" style="' + INP + ';max-width:130px" />' +
        '<span class="hint">ساعات المذاكرة في اليوم</span></div>' +
        '<div class="filerow"><button type="button" id="spGo" class="genbtn">اعمل المخطط</button><button type="button" id="spDl" class="ghost">نزّل المخطط</button></div>' +
        '<div class="pbox"><b>المخطط</b><div id="spOut"><div class="hint">لسه مفيش مخطط.</div></div></div>' +
        '<div id="spMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#spGo');
      if (!go) return;
      let last = null;
      // أي خطأ بيمسح المخطط القديم من الشاشة ومن زرار التنزيل، عشان ما يفضلش
      // مخطط قديم باين كأنه نتيجة المدخلات الجديدة الغلط.
      const clearPlan = function (msg) {
        last = null;
        const out = $('#spOut');
        if (out) out.innerHTML = '<div class="hint">لسه مفيش مخطط.</div>';
        say('#spMsg', msg);
      };
      go.onclick = function () {
        say('#spMsg', '');
        const rows = val('#spIn').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
        const subs = [];
        for (const l of rows) {
          const p = l.split(/[|｜]/).map(function (x) { return x.trim(); });
          if (p.length !== 3) { clearPlan('السطر «' + l.slice(0, 20) + '» ناقص. لازم اسم | ساعات | أيام.'); return; }
          const h = numAr(p[1]), d = numAr(p[2]);
          if (!p[0] || isNaN(h) || isNaN(d) || h <= 0 || d <= 0) { clearPlan('السطر «' + l.slice(0, 20) + '» فيه أرقام غلط.'); return; }
          if (h > 10000 || d > 366) { clearPlan('السطر «' + l.slice(0, 20) + '» أرقامه كبيرة أوي. الساعات لحد 10000 والأيام لحد 366.'); return; }
          subs.push({ name: p[0], hours: h, examIn: Math.max(1, Math.round(d)) });
        }
        if (!subs.length) { clearPlan('اكتب مادة واحدة على الأقل.'); return; }
        const perRaw = val('#spPer').trim();
        const perDay = perRaw === '' ? 3 : numAr(perRaw);
        if (isNaN(perDay) || perDay <= 0 || perDay > 24) { clearPlan('ساعات المذاكرة في اليوم لازم تكون رقم أكبر من صفر ولحد 24.'); return; }
        const days = Math.max.apply(null, subs.map(function (s) { return s.examIn; }));
        const r = buildPlan(subs, perDay, days);
        last = r;
        const out = $('#spOut');
        let html = '<div style="overflow:auto;border-radius:12px;border:1px solid rgba(255,255,255,.10)"><table style="border-collapse:collapse;width:100%;font-size:12.5px"><thead><tr><th style="' + TH + '">اليوم</th><th style="' + TH + '">المادة</th><th style="' + TH + '">ساعات</th></tr></thead><tbody>';
        r.plan.forEach(function (d) {
          d.items.forEach(function (it, i) {
            html += '<tr><td style="' + TD + '">' + (i === 0 ? 'يوم ' + d.day : '') + '</td><td style="' + TD + '">' + esc(it.name) + '</td><td style="' + TD + '">' + it.hours + '</td></tr>';
          });
        });
        html += '</tbody></table></div>';
        const total = r.plan.reduce(function (a, d) { return a + d.items.reduce(function (x, it) { return x + it.hours; }, 0); }, 0);
        html += '<div class="hint" style="margin-top:6px">إجمالي الساعات المخططة: ' + Math.round(total * 100) / 100 + ' على ' + days + ' يوم.</div>';
        if (out) out.innerHTML = html;
        if (r.starved.length) {
          say('#spMsg', 'تحذير: الساعات مش كفاية لـ ' + r.starved.map(function (s) { return s.name + ' (ناقص ' + s.left + ' ساعة قبل الامتحان اللي بعد ' + s.examIn + ' يوم)'; }).join(' · ') + '.');
        } else {
          say('#spMsg', 'المخطط كافي: كل مادة خلصت قبل امتحانها.');
        }
      };
      const d = $('#spDl');
      if (d) d.onclick = function () {
        if (!last) { say('#spMsg', 'اعمل المخطط الأول.'); return; }
        const cell = function (v) { const t = String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
        let txt = 'اليوم,المادة,ساعات\n';
        last.plan.forEach(function (day) { day.items.forEach(function (it) { txt += day.day + ',' + cell(it.name) + ',' + it.hours + '\n'; }); });
        dl('study-plan.csv', txt, 'text/csv;charset=utf-8');
      };
    }
  });

  const MM_KEY = 'studyMindmap';
  reg('mindmap', 'خرائط ذهنية', '🕸', {
    body: function () {
      return '<div class="hint">اكتب الفكرة الرئيسية، وبعدين ضيف فروع. دوس على أي عقدة عشان تختارها وتضيف تحتها، والرسم بيتظبط لوحده.</div>' +
        '<div class="pbox"><b>الفكرة الرئيسية</b><input id="mmRoot" style="' + INP + '" placeholder="الخلية" /></div>' +
        '<div class="pbox"><b>فرع جديد</b><input id="mmChild" style="' + INP + '" placeholder="النواة" /></div>' +
        '<div class="filerow"><button type="button" id="mmAdd" class="genbtn">+ ضيف فرع</button><button type="button" id="mmDel" class="ghost">امسح المختار</button><button type="button" id="mmNew" class="ghost">خريطة جديدة</button><button type="button" id="mmDl" class="ghost">SVG</button></div>' +
        '<div class="pbox"><b>الخريطة</b><div id="mmWrap" style="overflow:auto"><svg id="mmSvg" viewBox="0 0 360 300" style="width:100%;height:auto;background:rgba(255,255,255,.03);border-radius:12px"></svg></div></div>' +
        '<div id="mmMsg" class="hint"></div>';
    },
    bind: function () {
      const svg = $('#mmSvg');
      if (!svg) return;
      let nodes = store.get(MM_KEY, [{ id: 1, text: 'الفكرة الرئيسية', parent: 0 }]);
      if (!Array.isArray(nodes)) nodes = [];
      nodes = nodes.filter(function (n) { return n && isFinite(Number(n.id)) && typeof n.text === 'string'; })
        .map(function (n) { return { id: Number(n.id), text: n.text, parent: Number(n.parent) || 0 }; });
      if (!nodes.some(function (n) { return n.parent === 0; })) nodes = [{ id: 1, text: 'الفكرة الرئيسية', parent: 0 }];
      const root0 = nodes.filter(function (n) { return n.parent === 0; })[0];
      const idSet = {};
      nodes.forEach(function (n) { idSet[n.id] = true; });
      nodes.forEach(function (n) { if (n.parent !== 0 && !idSet[n.parent]) n.parent = root0.id; });
      let sel = root0.id;
      let next = Math.max.apply(null, nodes.map(function (n) { return n.id; }).concat([0])) + 1;
      const paint = function () {
        const W = 360, H = 300, cx = W / 2, cy = H / 2;
        svg.innerHTML = '';
        const root = nodes.filter(function (n) { return n.parent === 0; })[0] || nodes[0];
        if (!root) return;
        const kidsOf = function (id) { return nodes.filter(function (n) { return n.parent === id; }); };
        // كل عقدة ليها قطاع زاوي على قد فروعها، فالفروع اللي تحت فروع بتظهر بدل ما تتضاف
        // في التخزين وتختفي من الرسم (وفرع واحد وحيد كان بيترسم فوق الفكرة الرئيسية).
        const pos = {};
        const place = function (n, depth, a0, a1) {
          const ang = (a0 + a1) / 2;
          if (depth === 0) pos[n.id] = { x: cx, y: cy };
          else {
            const rx = depth === 1 ? 104 : 148;
            const ry = depth === 1 ? 80 : 120;
            pos[n.id] = { x: cx + Math.cos(ang) * rx, y: cy + Math.sin(ang) * ry };
          }
          const kids = kidsOf(n.id);
          if (!kids.length) return;
          const leafMemo = {};
          const leaves = function (x) {
            if (leafMemo[x.id]) return leafMemo[x.id];
            const k = kidsOf(x.id);
            leafMemo[x.id] = k.length ? k.reduce(function (a, y) { return a + leaves(y); }, 0) : 1;
            return leafMemo[x.id];
          };
          const total = kids.reduce(function (a, k) { return a + leaves(k); }, 0) || 1;
          let cur = a0;
          kids.forEach(function (k) {
            const span = (a1 - a0) * leaves(k) / total;
            place(k, depth + 1, cur, cur + span);
            cur += span;
          });
        };
        place(root, 0, -Math.PI / 2, Math.PI * 1.5);
        const NS = 'http://www.w3.org/2000/svg';
        nodes.forEach(function (n) {
          if (n.id === root.id || !pos[n.id] || !pos[n.parent]) return;
          const el = document.createElementNS(NS, 'line');
          el.setAttribute('x1', pos[n.parent].x); el.setAttribute('y1', pos[n.parent].y);
          el.setAttribute('x2', pos[n.id].x); el.setAttribute('y2', pos[n.id].y);
          el.setAttribute('stroke', 'rgba(167,139,250,.55)'); el.setAttribute('stroke-width', '1.6');
          svg.appendChild(el);
        });
        const box = function (n, fill) {
          const p = pos[n.id]; if (!p) return;
          const label = n.text.slice(0, 22);
          const w = Math.max(60, label.length * 7 + 16), h = 24;
          const g = document.createElementNS(NS, 'g');
          g.style.cursor = 'pointer';
          const rect = document.createElementNS(NS, 'rect');
          rect.setAttribute('x', Math.max(2, Math.min(W - w - 2, p.x - w / 2))); rect.setAttribute('y', Math.max(2, Math.min(H - h - 2, p.y - h / 2)));
          rect.setAttribute('width', w); rect.setAttribute('height', h); rect.setAttribute('rx', 8);
          rect.setAttribute('fill', fill); rect.setAttribute('stroke', n.id === sel ? '#c4b5fd' : 'rgba(255,255,255,.18)');
          const t = document.createElementNS(NS, 'text');
          t.setAttribute('x', Math.max(2 + w / 2, Math.min(W - w / 2 - 2, p.x))); t.setAttribute('y', Math.max(16, Math.min(H - 8, p.y + 4))); t.setAttribute('text-anchor', 'middle');
          t.setAttribute('fill', '#fff'); t.setAttribute('font-size', '11'); t.textContent = label;
          g.appendChild(rect); g.appendChild(t);
          g.onclick = function () { sel = n.id; paint(); };
          svg.appendChild(g);
        };
        nodes.forEach(function (n) { if (n.id !== root.id) box(n, 'rgba(59,130,246,.55)'); });
        box(root, 'rgba(139,92,246,.85)');
      };
      const rootIn = $('#mmRoot');
      if (rootIn) {
        const r0 = nodes.filter(function (n) { return n.parent === 0; })[0];
        rootIn.value = r0 ? r0.text : '';
        rootIn.addEventListener('input', function () {
          const r = nodes.filter(function (n) { return n.parent === 0; })[0];
          if (!r) return;
          r.text = rootIn.value.trim() || 'الفكرة الرئيسية';
          store.set(MM_KEY, nodes);
          paint();
        });
      }
      const add = $('#mmAdd');
      if (add) add.onclick = function () {
        const root = nodes.filter(function (n) { return n.parent === 0; })[0];
        const t = val('#mmChild').trim();
        if (!t) { say('#mmMsg', 'اكتب اسم الفرع.'); return; }
        nodes.push({ id: next++, text: t, parent: sel || root.id });
        store.set(MM_KEY, nodes);
        const c = $('#mmChild'); if (c) c.value = '';
        say('#mmMsg', 'اتضاف فرع. دوس على أي عقدة عشان تضيف تحتها.');
        paint();
      };
      const del = $('#mmDel');
      if (del) del.onclick = function () {
        const root = nodes.filter(function (n) { return n.parent === 0; })[0];
        if (!root || sel === root.id) { say('#mmMsg', 'مش ممكن تمسح الفكرة الرئيسية. امسح فرع.'); return; }
        const dead = {};
        const kill = function (id) {
          dead[id] = true;
          nodes.forEach(function (n) { if (n.parent === id) kill(n.id); });
        };
        kill(sel);
        nodes = nodes.filter(function (n) { return !dead[n.id]; });
        sel = root.id; store.set(MM_KEY, nodes); paint(); say('#mmMsg', 'الفرع اتمسح هو واللي تحته.');
      };
      const nw = $('#mmNew');
      if (nw) nw.onclick = function () {
        const t = val('#mmRoot').trim() || 'فكرة جديدة';
        nodes = [{ id: 1, text: t, parent: 0 }]; sel = 1; next = 2;
        store.set(MM_KEY, nodes); paint(); say('#mmMsg', 'خريطة جديدة جاهزة.');
      };
      const dwn = $('#mmDl');
      if (dwn) dwn.onclick = function () { dl('mindmap.svg', svg.outerHTML, 'image/svg+xml'); };
      paint();
    }
  });

  const NS_KEY = 'studyNotes';

  const CT_KEY = 'studyCitations';
  function citeOne(type, f, style) {
    const A = f.author || 'بدون مؤلف';
    const Y = f.year || 'بدون سنة';
    if (type === 'book') {
      if (style === 'mla') return A + '. ' + (f.title || 'بدون عنوان') + '. ' + (f.publisher || '') + ', ' + Y + '.';
      return A + ' (' + Y + '). ' + (f.title || 'بدون عنوان') + '. ' + (f.publisher || '') + '.';
    }
    if (type === 'article') {
      if (style === 'mla') return A + '. "' + (f.title || 'بدون عنوان') + '." ' + (f.publisher || '') + ', ' + Y + '.';
      return A + ' (' + Y + '). ' + (f.title || 'بدون عنوان') + '. ' + (f.publisher || '') + '.';
    }
    if (style === 'mla') return A + '. "' + (f.title || 'بدون عنوان') + '." ' + (f.publisher || '') + ', ' + Y + ', ' + (f.url || '') + '.';
    return A + ' (' + Y + '). ' + (f.title || 'بدون عنوان') + '. ' + (f.publisher || '') + '. ' + (f.url || '');
  }


  window.__tools60g = ['studyplan', 'mindmap', 'notesstudio', 'citations'];
})();
