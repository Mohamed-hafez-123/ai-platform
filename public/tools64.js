// أدوات البرمجة والتقنية الجديدة: تشغيل كود، محرر JSON شجري، مستعرض Git، مصمم قواعد بيانات.
// كل حاجة بتشتغل على الجهاز، ومفيش أي مكتبة خارجية.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) { try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e2) { return false; } }
  };
  const dl = (name, data, type) => {
    const b = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };

  // ---- 1) Live Code Playground ---------------------------------------------------------------
  reg('playground', 'تجربة الأكواد مباشرة', '▶', {
    body: function () {
      return '<div class="hint">اكتب HTML وCSS وJS وشوف النتيجة فورًا. الكود بيشتغل في إطار معزول: مش بيوصل لحسابك ولا لبياناتك.</div>' +
        '<div class="pbox"><b>HTML</b><textarea id="pgHtml" rows="4" spellcheck="false"><h1>مرحبا</h1>\n<button id="b">اضغط</button>\n<p id="out"></p></textarea></div>' +
        '<div class="pbox"><b>CSS</b><textarea id="pgCss" rows="3" spellcheck="false">h1{color:#7c5cff}\nbutton{padding:8px 14px;border-radius:10px;border:0;background:#7c5cff;color:#fff}</textarea></div>' +
        '<div class="pbox"><b>JavaScript</b><textarea id="pgJs" rows="4" spellcheck="false">var b = document.getElementById("b");\nvar out = document.getElementById("out");\nout.textContent = "الكود شغال — اضغط الزر.";\nb.onclick = function () {\n  out.textContent = "اتضغط — الساعة " + new Date().toLocaleTimeString("ar-EG");\n};</textarea></div>' +
        '<div class="filerow"><button type="button" id="pgRun" class="genbtn">▶ شغّل</button><button type="button" id="pgClear" class="ghost">امسح النتيجة</button></div>' +
        '<div class="pbox"><b>النتيجة</b><div id="pgWrap" style="background:#fff;border-radius:12px;overflow:hidden;min-height:80px"></div></div>' +
        '<div class="pbox"><b>الكونسول</b><pre id="pgLog" class="snpre" style="max-height:160px;overflow:auto">جاهز.</pre></div>' +
        '<div id="pgMsg" class="hint"></div>';
    },
    bind: function () {
      const run = $('#pgRun');
      if (!run) return;
      let runId = 0;
      run.onclick = function () {
        const html = val('#pgHtml'), css = val('#pgCss'), js = val('#pgJs');
        const doc = '<!doctype html><meta charset="utf-8"><style>body{font-family:system-ui,Tahoma,sans-serif;padding:14px;margin:0}' + css + '</style>' + html +
          '<script>(function(){var send=function(t){try{parent.postMessage({__pg:1,text:String(t)},"*")}catch(e){}};' +
          '["log","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){send(k+": "+Array.prototype.slice.call(arguments).join(" "));o.apply(console,arguments)}});' +
          'window.onerror=function(m){send("error: "+m)};try{' + js + '}catch(e){send("error: "+e.message)}})();<\/script>';
        const wrap = $('#pgWrap');
        if (!wrap) return;
        const myRun = ++runId;
        const f = document.createElement('iframe');
        f.srcdoc = doc;
        f.style.cssText = 'width:100%;height:240px;border:0;background:#fff';
        f.setAttribute('sandbox', 'allow-scripts');
        wrap.innerHTML = '';
        wrap.appendChild(f);
        say('#pgLog', 'بيشتغل...');
        say('#pgMsg', '');
        setTimeout(function () {
          const lg = $('#pgLog');
          if (myRun === runId && lg && lg.textContent === 'بيشتغل...') lg.textContent = 'مفيش أخطاء — الكود اشتغل';
        }, 1500);
      };
      window.addEventListener('message', function (e) {
        const d = e.data || {};
        if (!d.__pg) return;
        const log = $('#pgLog');
        if (log) log.textContent = (log.textContent === 'جاهز.' || log.textContent === 'بيشتغل...' ? '' : log.textContent + '\n') + d.text;
      });
    },
  });

  // ---- 2) JSON Editor (tree) -----------------------------------------------------------------
  const jTree = { data: null };
  function jRender(node, el, path) {
    el.innerHTML = '';
    if (node === null || typeof node !== 'object') {
      const span = document.createElement('span');
      span.textContent = JSON.stringify(node);
      span.style.color = typeof node === 'string' ? '#2f9e44' : '#1c7ed6';
      el.appendChild(span);
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'ghost'; edit.textContent = '✏️'; edit.style.marginInlineStart = '6px';
      edit.onclick = function () {
        const nv = prompt('القيمة الجديدة (JSON):', JSON.stringify(node));
        if (nv === null) return;
        let parsed;
        try { parsed = JSON.parse(nv); } catch (e) { alert('قيمة JSON غلط'); return; }
        jSet(path, parsed);
        jDraw();
      };
      el.appendChild(edit);
      return;
    }
    const isArr = Array.isArray(node);
    const box = document.createElement('div');
    box.style.marginInlineStart = '14px';
    Object.keys(node).forEach(function (k) {
      const row = document.createElement('div');
      row.style.padding = '2px 0';
      const key = document.createElement('b');
      key.textContent = (isArr ? '[' + k + ']' : k) + ': ';
      row.appendChild(key);
      const child = document.createElement('div');
      child.style.display = 'inline-block';
      jRender(node[k], child, path.concat([isArr ? Number(k) : k]));
      row.appendChild(child);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ghost'; del.textContent = '🗑'; del.style.marginInlineStart = '6px';
      del.onclick = function () { jDel(path.concat([isArr ? Number(k) : k])); jDraw(); };
      row.appendChild(del);
      box.appendChild(row);
    });
    el.appendChild(box);
  }
  function jGet(path) { let cur = jTree.data; for (const p of path) cur = cur[p]; return cur; }
  function jSet(path, v) {
    if (!path.length) { jTree.data = v; return; }
    const parent = jGet(path.slice(0, -1));
    parent[path[path.length - 1]] = v;
  }
  function jDel(path) {
    const parent = jGet(path.slice(0, -1));
    const last = path[path.length - 1];
    if (Array.isArray(parent)) parent.splice(last, 1);
    else delete parent[last];
  }
  function jDraw() {
    const out = $('#jsTree');
    if (!out) return;
    out.innerHTML = '';
    if (jTree.data === null) { out.textContent = 'لسه مفيش JSON.'; return; }
    jRender(jTree.data, out, []);
  }
  reg('jsonedit', 'محرر JSON', '{ }', {
    body: function () {
      return '<div class="hint">الصق JSON، وبعدين عدّل أي قيمة أو امسح أي مفتاح من الشجرة نفسها.</div>' +
        '<div class="pbox"><b>النص</b><textarea id="jsIn" rows="6" spellcheck="false" placeholder=\'{"name":"محمد","items":[1,2]}\'></textarea></div>' +
        '<div class="filerow"><button type="button" id="jsLoad" class="genbtn">افتح الشجرة</button><button type="button" id="jsSave" class="ghost">رجّع للنص</button><button type="button" id="jsCopy" class="ghost">انسخ</button><button type="button" id="jsDl" class="ghost">نزّل</button></div>' +
        '<div class="pbox"><b>الشجرة</b><div id="jsTree" class="facts" style="max-height:320px;overflow:auto">لسه مفيش JSON.</div></div>' +
        '<div id="jsMsg" class="hint"></div>';
    },
    bind: function () {
      const load = $('#jsLoad');
      if (!load) return;
      load.onclick = function () {
        try { jTree.data = JSON.parse(val('#jsIn')); }
        catch (e) { say('#jsMsg', window.arErr(e, 'JSON غلط — راجع الصياغة.')); return; }
        say('#jsMsg', 'اتفتحت الشجرة. التعديل بيتحفظ في الذاكرة — اضغط «رجّع للنص» عشان تاخد الناتج.');
        jDraw();
      };
      // مثال جاهز بدل صندوق فاضي بيرمي «JSON غلط» من أول ضغطة.
      const ta0 = $('#jsIn');
      if (ta0 && !ta0.value) { ta0.value = '{"الاسم":"محمد","المهارات":["JavaScript","Python"],"عدد المشاريع":2,"نشط":true}'; load.click(); }
      const save = $('#jsSave');
      if (save) save.onclick = function () { const t = $('#jsIn'); if (t) t.value = JSON.stringify(jTree.data, null, 2); say('#jsMsg', 'رجّع للنص المحدّث.'); };
      const cp = $('#jsCopy');
      if (cp) cp.onclick = async function () { const ok = await copy(JSON.stringify(jTree.data, null, 2)); say('#jsMsg', ok ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
      const d1 = $('#jsDl');
      if (d1) d1.onclick = function () { dl('data.json', JSON.stringify(jTree.data, null, 2), 'application/json'); };
    },
  });

  // ---- 3) Git Visualizer ---------------------------------------------------------------------
  const gitState = { commits: [], branches: { main: 0 } };
  function gitDraw() {
    const c = $('#gvCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const lanes = Object.keys(gitState.branches);
    const laneX = (b) => 40 + lanes.indexOf(b) * 90;
    gitState.commits.forEach(function (cm, i) {
      const y = 30 + i * 46;
      ctx.strokeStyle = '#7c5cff';
      ctx.lineWidth = 2;
      if (i > 0) { ctx.beginPath(); ctx.moveTo(laneX(cm.branch), y - 46); ctx.lineTo(laneX(cm.branch), y); ctx.stroke(); }
      ctx.fillStyle = '#7c5cff';
      ctx.beginPath(); ctx.arc(laneX(cm.branch), y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ddd';
      ctx.font = '12px system-ui';
      ctx.fillText(cm.msg.slice(0, 18), laneX(cm.branch) + 14, y + 4);
    });
    lanes.forEach(function (b, i) {
      ctx.fillStyle = '#8b8b9e';
      ctx.fillText(b, laneX(b) - 12, 14);
    });
    const info = $('#gvInfo');
    if (info) info.textContent = gitState.commits.length + ' كوميت على ' + lanes.length + ' فرع: ' + lanes.join(' · ');
  }
  reg('gitviz', 'مستعرض تغييرات Git', '⑂', {
    body: function () {
      return '<div class="hint">ضيف كوميتات وبدّل الفرع، وشوف الشجرة بتترسم. ده تمثيل للفكرة، مش ربط بريبو حقيقي.</div>' +
        '<div class="pbox"><b>رسالة الكوميت</b><input id="gvMsg" placeholder="أول كوميت"></div>' +
        '<div class="pbox"><b>الفرع</b><input id="gvBranch" value="main"></div>' +
        '<div class="filerow"><button type="button" id="gvAdd" class="genbtn">+ كوميت</button><button type="button" id="gvNew" class="ghost">فرع جديد</button><button type="button" id="gvReset" class="ghost">من الأول</button></div>' +
        '<div class="pbox"><canvas id="gvCanvas" width="680" height="300" style="width:100%;height:auto;background:#0f0f1a;border-radius:12px"></canvas></div>' +
        '<div class="facts" id="gvInfo"></div>' +
        '<div id="gvMsgOut" class="hint"></div>';
    },
    bind: function () {
      const add = $('#gvAdd');
      if (!add) return;
      gitDraw();
      add.onclick = function () {
        const msg = val('#gvMsg') || ('كوميت ' + (gitState.commits.length + 1));
        const br = val('#gvBranch') || 'main';
        gitState.branches[br] = gitState.commits.length;
        gitState.commits.push({ msg: msg, branch: br });
        say('#gvMsgOut', 'اتضاف: ' + msg + ' على ' + br);
        gitDraw();
      };
      const nb = $('#gvNew');
      if (nb) nb.onclick = function () { const b = prompt('اسم الفرع الجديد:', 'feature'); if (!b) return; gitState.branches[b] = gitState.commits.length; const f = $('#gvBranch'); if (f) f.value = b; gitDraw(); };
      const rs = $('#gvReset');
      if (rs) rs.onclick = function () { gitState.commits = []; gitState.branches = { main: 0 }; gitDraw(); say('#gvMsgOut', 'اتصفّر.'); };
    },
  });

  // ---- 4) Database Designer ------------------------------------------------------------------
  const dbState = { tables: [{ name: 'users', cols: [{ name: 'id', type: 'INTEGER', pk: true }, { name: 'email', type: 'TEXT', pk: false }] }] };
  function dbSql() {
    return dbState.tables.map(function (t) {
      const cols = t.cols.map(function (c) { return '  ' + c.name + ' ' + c.type + (c.pk ? ' PRIMARY KEY' : ''); });
      return 'CREATE TABLE ' + t.name + ' (\n' + cols.join(',\n') + '\n);';
    }).join('\n\n');
  }
  function dbDraw() {
    const box = $('#dbList');
    if (!box) return;
    box.innerHTML = '';
    dbState.tables.forEach(function (t, ti) {
      const card = document.createElement('div');
      card.className = 'pbox';
      const h = document.createElement('b');
      h.textContent = t.name;
      card.appendChild(h);
      t.cols.forEach(function (c, ci) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.gap = '6px';
        row.style.alignItems = 'center';
        const nm = document.createElement('input');
        nm.value = c.name;
        nm.onchange = function () { c.name = nm.value; dbDraw(); };
        const ty = document.createElement('select');
        ['INTEGER', 'TEXT', 'REAL', 'BOOLEAN', 'TIMESTAMP'].forEach(function (x) { const o = document.createElement('option'); o.value = x; o.textContent = x; if (x === c.type) o.selected = true; ty.appendChild(o); });
        ty.onchange = function () { c.type = ty.value; dbDraw(); };
        const pk = document.createElement('input');
        pk.type = 'checkbox'; pk.checked = !!c.pk;
        pk.onchange = function () { c.pk = pk.checked; dbDraw(); };
        const pkL = document.createElement('span'); pkL.textContent = 'PK'; pkL.style.fontSize = '11px';
        const del = document.createElement('button');
        del.type = 'button'; del.className = 'ghost'; del.textContent = '🗑';
        del.onclick = function () { t.cols.splice(ci, 1); dbDraw(); };
        row.appendChild(nm); row.appendChild(ty); row.appendChild(pk); row.appendChild(pkL); row.appendChild(del);
        card.appendChild(row);
      });
      const addCol = document.createElement('button');
      addCol.type = 'button'; addCol.className = 'ghost'; addCol.textContent = '+ عمود';
      addCol.onclick = function () { t.cols.push({ name: 'col' + (t.cols.length + 1), type: 'TEXT', pk: false }); dbDraw(); };
      card.appendChild(addCol);
      const delT = document.createElement('button');
      delT.type = 'button'; delT.className = 'ghost'; delT.textContent = '🗑 امسح الجدول';
      delT.onclick = function () { dbState.tables.splice(ti, 1); dbDraw(); };
      card.appendChild(delT);
      box.appendChild(card);
    });
    const out = $('#dbSql');
    if (out) out.textContent = dbSql();
  }
  reg('dbdesign', 'مصمم قواعد البيانات', '▤', {
    body: function () {
      return '<div class="hint">صمّم الجداول والأعمدة، وخد SQL جاهز. المفاتيح الأساسية والأنواع بتتكتب في الـSQL نفسه.</div>' +
        '<div id="dbList"></div>' +
        '<div class="filerow"><button type="button" id="dbAddT" class="genbtn">+ جدول</button><button type="button" id="dbCopy" class="ghost">انسخ SQL</button><button type="button" id="dbDl" class="ghost">نزّل schema.sql</button></div>' +
        '<div class="pbox"><b>SQL</b><pre id="dbSql" class="snpre" dir="ltr" style="text-align:left">--</pre></div>' +
        '<div id="dbMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#dbAddT');
      if (!add) return;
      dbDraw();
      add.onclick = function () { const n = prompt('اسم الجدول:', 'table' + (dbState.tables.length + 1)); if (!n) return; dbState.tables.push({ name: n, cols: [{ name: 'id', type: 'INTEGER', pk: true }] }); dbDraw(); };
      const cp = $('#dbCopy');
      if (cp) cp.onclick = async function () { const ok = await copy(dbSql()); say('#dbMsg', ok ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
      const d1 = $('#dbDl');
      if (d1) d1.onclick = function () { dl('schema.sql', dbSql(), 'text/plain'); };
    },
  });
})();
