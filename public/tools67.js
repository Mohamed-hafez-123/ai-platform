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

  function buildPlan(subjects, perDay, days) {
    const items = subjects.map(function (s) { return { name: s.name, left: s.hours, examIn: s.examIn }; })
      .sort(function (a, b) { return a.examIn - b.examIn; });
    const plan = [];
    const starved = [];
    for (let d = 1; d <= days; d++) {
      let cap = perDay;
      const row = [];
      items.forEach(function (it) {
        if (cap <= 0 || it.left <= 0) return;
        if (it.examIn <= d) return;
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
        '<input id="spPer" type="number" min="1" max="16" value="3" style="' + INP + ';max-width:130px" />' +
        '<span class="hint">ساعات المذاكرة في اليوم</span></div>' +
        '<div class="filerow"><button type="button" id="spGo" class="genbtn">▶ اعمل المخطط</button><button type="button" id="spDl" class="ghost">⬇ نزّل المخطط</button></div>' +
        '<div class="pbox"><b>المخطط</b><div id="spOut"><div class="hint">لسه مفيش مخطط.</div></div></div>' +
        '<div id="spMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#spGo');
      if (!go) return;
      let last = null;
      go.onclick = function () {
        say('#spMsg', '');
        const rows = val('#spIn').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
        const subs = [];
        for (const l of rows) {
          const p = l.split('|').map(function (x) { return x.trim(); });
          if (p.length < 3) { say('#spMsg', 'السطر «' + l.slice(0, 20) + '» ناقص. لازم اسم | ساعات | أيام.'); return; }
          const h = Number(p[1]), d = Number(p[2]);
          if (!p[0] || isNaN(h) || isNaN(d) || h <= 0 || d <= 0) { say('#spMsg', 'السطر «' + l.slice(0, 20) + '» فيه أرقام غلط.'); return; }
          subs.push({ name: p[0], hours: h, examIn: Math.round(d) });
        }
        if (!subs.length) { say('#spMsg', 'اكتب مادة واحدة على الأقل.'); return; }
        const perDay = Math.max(1, Number(val('#spPer')) || 3);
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
          say('#spMsg', 'تحذير: الساعات مش كفاية لـ ' + r.starved.map(function (s) { return s.name + ' (ناقص ' + s.left + ' ساعة قبل يوم ' + s.examIn + ')'; }).join(' · ') + '.');
        } else {
          say('#spMsg', 'المخطط كافي: كل مادة خلصت قبل امتحانها.');
        }
      };
      const d = $('#spDl');
      if (d) d.onclick = function () {
        if (!last) { say('#spMsg', 'اعمل المخطط الأول.'); return; }
        let txt = 'اليوم,المادة,ساعات\n';
        last.plan.forEach(function (day) { day.items.forEach(function (it) { txt += day.day + ',' + it.name + ',' + it.hours + '\n'; }); });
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
        '<div class="filerow"><button type="button" id="mmAdd" class="genbtn">＋ ضيف فرع</button><button type="button" id="mmDel" class="ghost">امسح المختار</button><button type="button" id="mmNew" class="ghost">خريطة جديدة</button><button type="button" id="mmDl" class="ghost">⬇ SVG</button></div>' +
        '<div class="pbox"><b>الخريطة</b><div id="mmWrap" style="overflow:auto"><svg id="mmSvg" viewBox="0 0 360 300" style="width:100%;height:auto;background:rgba(255,255,255,.03);border-radius:12px"></svg></div></div>' +
        '<div id="mmMsg" class="hint"></div>';
    },
    bind: function () {
      const svg = $('#mmSvg');
      if (!svg) return;
      let nodes = store.get(MM_KEY, [{ id: 1, text: 'الفكرة الرئيسية', parent: 0 }]);
      let sel = 1;
      let next = Math.max.apply(null, nodes.map(function (n) { return n.id; })) + 1;
      const paint = function () {
        const W = 360, H = 300, cx = W / 2, cy = H / 2;
        svg.innerHTML = '';
        const root = nodes.filter(function (n) { return n.parent === 0; })[0] || nodes[0];
        if (!root) return;
        const kids = nodes.filter(function (n) { return n.parent === root.id; });
        const pos = {};
        pos[root.id] = { x: cx, y: cy };
        kids.forEach(function (k, i) {
          const ang = (Math.PI * 2 * i) / Math.max(1, kids.length) - Math.PI / 2;
          const r = kids.length > 1 ? 100 : 0;
          pos[k.id] = { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
        });
        const NS = 'http://www.w3.org/2000/svg';
        kids.forEach(function (k) {
          if (!pos[k.id]) return;
          const el = document.createElementNS(NS, 'line');
          el.setAttribute('x1', pos[root.id].x); el.setAttribute('y1', pos[root.id].y);
          el.setAttribute('x2', pos[k.id].x); el.setAttribute('y2', pos[k.id].y);
          el.setAttribute('stroke', 'rgba(167,139,250,.55)'); el.setAttribute('stroke-width', '1.6');
          svg.appendChild(el);
        });
        const box = function (n, fill) {
          const p = pos[n.id]; if (!p) return;
          const w = Math.max(60, n.text.length * 7 + 16), h = 24;
          const g = document.createElementNS(NS, 'g');
          g.style.cursor = 'pointer';
          const rect = document.createElementNS(NS, 'rect');
          rect.setAttribute('x', p.x - w / 2); rect.setAttribute('y', p.y - h / 2);
          rect.setAttribute('width', w); rect.setAttribute('height', h); rect.setAttribute('rx', 8);
          rect.setAttribute('fill', fill); rect.setAttribute('stroke', n.id === sel ? '#c4b5fd' : 'rgba(255,255,255,.18)');
          const t = document.createElementNS(NS, 'text');
          t.setAttribute('x', p.x); t.setAttribute('y', p.y + 4); t.setAttribute('text-anchor', 'middle');
          t.setAttribute('fill', '#fff'); t.setAttribute('font-size', '11'); t.textContent = n.text.slice(0, 22);
          g.appendChild(rect); g.appendChild(t);
          g.onclick = function () { sel = n.id; paint(); };
          svg.appendChild(g);
        };
        box(root, 'rgba(139,92,246,.85)');
        kids.forEach(function (k) { box(k, 'rgba(59,130,246,.55)'); });
      };
      const rootIn = $('#mmRoot');
      if (rootIn) { const r0 = nodes.filter(function (n) { return n.parent === 0; })[0]; rootIn.value = r0 ? r0.text : ''; }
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
        nodes = nodes.filter(function (n) { return n.id !== sel; });
        sel = root.id; store.set(MM_KEY, nodes); paint(); say('#mmMsg', 'الفرع اتمسح.');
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
  reg('notesstudio', 'دفتر ملاحظات', '📓', {
    body: function () {
      return '<div class="hint">ملاحظات بعنوان ونص ووسوم، بتتحفظ على جهازك، بتدوّر فيها، وبتصدّرها ملف Markdown.</div>' +
        '<div class="pbox"><b>العنوان</b><input id="nsT" style="' + INP + '" placeholder="ملاحظة عن الفصل التاني" /></div>' +
        '<div class="pbox"><b>النص</b><textarea id="nsB" rows="5" style="' + INP + '" placeholder="اكتب اللي عايزه..."></textarea>' +
        '<input id="nsG" style="' + INP + ';margin-top:6px" placeholder="وسوم مفصولة بمسافة (اختياري)" /></div>' +
        '<div class="filerow"><button type="button" id="nsSave" class="genbtn">💾 احفظ</button><button type="button" id="nsNew" class="ghost">جديدة</button><button type="button" id="nsExp" class="ghost">⬇ نزّل الكل</button></div>' +
        '<div class="pbox"><b>البحث</b><input id="nsQ" style="' + INP + '" placeholder="دوّر في الملاحظات" /></div>' +
        '<div class="pbox"><b>ملاحظاتك (<span id="nsCount">0</span>)</b><div id="nsList" class="hint">لسه مفيش ملاحظات.</div></div>' +
        '<div id="nsMsg" class="hint"></div>';
    },
    bind: function () {
      const sv = $('#nsSave');
      if (!sv) return;
      let notes = store.get(NS_KEY, []), editId = null;
      const paint = function () {
        const q = val('#nsQ').trim().toLowerCase();
        const shown = notes.filter(function (n) { return !q || (n.t + ' ' + n.b + ' ' + n.g).toLowerCase().indexOf(q) >= 0; });
        const c = $('#nsCount'); if (c) c.textContent = String(notes.length);
        const l = $('#nsList');
        if (!l) return;
        if (!shown.length) { l.innerHTML = q ? 'مفيش نتايج للبحث.' : 'لسه مفيش ملاحظات.'; return; }
        l.innerHTML = '';
        shown.forEach(function (n) {
          const box = document.createElement('div');
          box.style.cssText = 'padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.10);margin:6px 0';
          box.innerHTML = '<div style="font-weight:700;margin-bottom:3px">' + esc(n.t || 'بدون عنوان') + '</div>' +
            '<div style="white-space:pre-wrap;font-size:12.5px;opacity:.9">' + esc(n.b.slice(0, 220)) + (n.b.length > 220 ? '…' : '') + '</div>' +
            (n.g ? '<div class="hint" style="margin-top:4px">#' + esc(n.g.split(/\s+/).join(' #')) + '</div>' : '');
          const row = document.createElement('div');
          row.className = 'filerow';
          const e = document.createElement('button'); e.type = 'button'; e.className = 'ghost'; e.textContent = 'تعديل';
          e.onclick = function () {
            editId = n.id;
            const t = $('#nsT'), b = $('#nsB'), g = $('#nsG');
            if (t) t.value = n.t; if (b) b.value = n.b; if (g) g.value = n.g;
            say('#nsMsg', 'بتعدّل ملاحظة موجودة. اضغط احفظ.');
          };
          const x = document.createElement('button'); x.type = 'button'; x.className = 'ghost'; x.textContent = 'امسح';
          x.onclick = function () { notes = notes.filter(function (m) { return m.id !== n.id; }); store.set(NS_KEY, notes); paint(); say('#nsMsg', 'الملاحظة اتمسحت.'); };
          row.appendChild(e); row.appendChild(x);
          box.appendChild(row);
          l.appendChild(box);
        });
      };
      sv.onclick = function () {
        const t = val('#nsT').trim(), b = val('#nsB'), g = val('#nsG').trim();
        if (!t && !b.trim()) { say('#nsMsg', 'اكتب عنوان أو نص.'); return; }
        if (editId) {
          notes = notes.map(function (n) { return n.id === editId ? { id: n.id, t: t, b: b, g: g } : n; });
          editId = null; say('#nsMsg', 'اتعدّلت.');
        } else {
          notes.unshift({ id: Date.now(), t: t, b: b, g: g });
          say('#nsMsg', 'اتحفظت على جهازك.');
        }
        store.set(NS_KEY, notes); paint();
      };
      const nw = $('#nsNew');
      if (nw) nw.onclick = function () { editId = null; ['#nsT', '#nsB', '#nsG'].forEach(function (s) { const e = $(s); if (e) e.value = ''; }); say('#nsMsg', 'ملاحظة جديدة.'); };
      const ex = $('#nsExp');
      if (ex) ex.onclick = function () {
        if (!notes.length) { say('#nsMsg', 'مفيش ملاحظات تنزّلها.'); return; }
        dl('notes.md', notes.map(function (n) { return '# ' + (n.t || 'بدون عنوان') + '\n\n' + n.b + (n.g ? '\n\nوسوم: ' + n.g : '') + '\n'; }).join('\n---\n\n'), 'text/markdown;charset=utf-8');
      };
      const q = $('#nsQ'); if (q) q.oninput = paint;
      paint();
    }
  });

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

  reg('citations', 'مولد المراجع', '📚', {
    body: function () {
      return '<div class="hint">بيكوّن مرجع بصيغة APA أو MLA من بيانات الكتاب أو المقال أو الموقع، وبيجمعهم في قائمة تقدر تنسخها أو تنزّلها.</div>' +
        '<div class="filerow" style="gap:8px;align-items:center">' +
        '<select id="ctType" style="' + INP + ';max-width:130px"><option value="book">كتاب</option><option value="article">مقال</option><option value="web">موقع</option></select>' +
        '<select id="ctStyle" style="' + INP + ';max-width:110px"><option value="apa">APA</option><option value="mla">MLA</option></select></div>' +
        '<div class="pbox">' +
        '<input id="ctAuthor" style="' + INP + ';margin-bottom:6px" placeholder="المؤلف (اسم العائلة، الحرف الأول)" />' +
        '<input id="ctTitle" style="' + INP + ';margin-bottom:6px" placeholder="العنوان" />' +
        '<input id="ctYear" style="' + INP + ';margin-bottom:6px" placeholder="السنة" />' +
        '<input id="ctPub" style="' + INP + ';margin-bottom:6px" placeholder="الناشر أو المجلة" />' +
        '<input id="ctUrl" style="' + INP + ';' + MONO + '" placeholder="https://..." /></div>' +
        '<div class="filerow"><button type="button" id="ctAdd" class="genbtn">＋ ضيف المرجع</button><button type="button" id="ctCopy" class="ghost">📋 انسخ القائمة</button><button type="button" id="ctDl" class="ghost">⬇ نزّل</button><button type="button" id="ctWipe" class="ghost">امسح</button></div>' +
        '<div class="pbox"><b>القائمة (<span id="ctCount">0</span>)</b><div id="ctList" class="hint">لسه مفيش مراجع.</div></div>' +
        '<div id="ctMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#ctAdd');
      if (!add) return;
      let list = store.get(CT_KEY, []);
      const paint = function () {
        const c = $('#ctCount'); if (c) c.textContent = String(list.length);
        const l = $('#ctList');
        if (l) l.innerHTML = list.length ? list.map(function (x, i) { return '<div style="margin:4px 0;direction:ltr;text-align:left;font-size:12.5px">' + (i + 1) + '. ' + esc(x) + '</div>'; }).join('') : 'لسه مفيش مراجع.';
      };
      add.onclick = function () {
        const f = { author: val('#ctAuthor').trim(), title: val('#ctTitle').trim(), year: val('#ctYear').trim(), publisher: val('#ctPub').trim(), url: val('#ctUrl').trim() };
        if (!f.title) { say('#ctMsg', 'العنوان مطلوب على الأقل.'); return; }
        list.push(citeOne(val('#ctType'), f, val('#ctStyle')));
        store.set(CT_KEY, list); paint();
        ['#ctAuthor', '#ctTitle', '#ctYear', '#ctPub', '#ctUrl'].forEach(function (s) { const e = $(s); if (e) e.value = ''; });
        say('#ctMsg', 'اتضاف. عندك ' + list.length + ' مرجع.');
      };
      const cp = $('#ctCopy');
      if (cp) cp.onclick = async function () {
        if (!list.length) { say('#ctMsg', 'مفيش مراجع.'); return; }
        say('#ctMsg', (await copy(list.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n'))) ? 'اتنسخت القائمة.' : 'مش قادر أنسخ.');
      };
      const d = $('#ctDl');
      if (d) d.onclick = function () { if (!list.length) { say('#ctMsg', 'مفيش مراجع.'); return; } dl('references.txt', list.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n')); };
      const w = $('#ctWipe');
      if (w) w.onclick = function () { list = []; store.set(CT_KEY, list); paint(); say('#ctMsg', 'اتمسحت القائمة.'); };
      paint();
    }
  });

  window.__tools60g = ['studyplan', 'mindmap', 'notesstudio', 'citations'];
})();
