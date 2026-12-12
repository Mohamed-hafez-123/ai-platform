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
      return '<div class="hint">اكتب كود HTML / CSS / JS وشوف النتيجة فورًا. الكود بيشتغل في إطار معزول: مش بيوصل لحسابك ولا لبياناتك.</div>' +
        '<div class="pbox"><b>HTML</b><textarea dir="ltr" id="pgHtml" rows="4" spellcheck="false"><h1>مرحبا</h1>\n<button id="b">اضغط</button>\n<p id="out"></p></textarea></div>' +
        '<div class="pbox"><b>CSS</b><textarea dir="ltr" id="pgCss" rows="3" spellcheck="false">h1{color:#7c5cff}\nbutton{padding:8px 14px;border-radius:10px;border:0;background:#7c5cff;color:#fff}</textarea></div>' +
        '<div class="pbox"><b>JavaScript</b><textarea dir="ltr" id="pgJs" rows="4" spellcheck="false">var b = document.getElementById("b");\nvar out = document.getElementById("out");\nout.textContent = "الكود شغال — اضغط الزر.";\nb.onclick = function () {\n  out.textContent = "اتضغط — الساعة " + new Date().toLocaleTimeString("ar-EG");\n};</textarea></div>' +
        '<div class="filerow"><button type="button" id="pgRun" class="genbtn">شغّل</button><button type="button" id="pgClear" class="ghost">امسح النتيجة</button></div>' +
        '<div class="pbox"><b>النتيجة</b><div id="pgWrap" style="background:#fff;border-radius:12px;overflow:hidden;min-height:80px"></div></div>' +
        '<div class="pbox"><b>الكونسول</b><pre id="pgLog" class="snpre" style="max-height:160px;overflow:auto">جاهز.</pre></div>' +
        '<div id="pgMsg" class="hint"></div>';
    },
    bind: function () {
      const run = $('#pgRun');
      if (!run) return;
      let runId = 0;
      let frame = null;
      const clearBtn = $('#pgClear');
      if (clearBtn) clearBtn.onclick = function () {
        runId++;
        frame = null;
        const wrap = $('#pgWrap'); if (wrap) wrap.innerHTML = '';
        say('#pgLog', 'جاهز.');
        say('#pgMsg', '');
      };
      run.onclick = function () {
        const html = val('#pgHtml'), css = val('#pgCss'), js = val('#pgJs');
        const myId = runId + 1;
        const doc = '<!doctype html><meta charset="utf-8"><style>body{font-family:system-ui,Tahoma,sans-serif;padding:14px;margin:0}' + css.replace(/<\/style/gi, '<\\/style') + '</style>' + html +
          '<script>(function(){var send=function(t){try{parent.postMessage({__pg:' + myId + ',text:String(t)},"*")}catch(e){}};' +
          'var fmt=function(x){try{return (typeof x==="object"&&x!==null)?JSON.stringify(x):String(x)}catch(e){return String(x)}};' +
          '["log","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){send(k+": "+Array.prototype.map.call(arguments,fmt).join(" "));o.apply(console,arguments)}});' +
          'window.onerror=function(m){send("error: "+m)};try{' + js.replace(/<\/script/gi, '<\\/script') + '}catch(e){send("error: "+e.message)}})();<\/script>';
        const wrap = $('#pgWrap');
        if (!wrap) return;
        const myRun = ++runId;
        const f = document.createElement('iframe');
        frame = f;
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
      // رسائل التشغيلة القديمة (أو أي إطار تاني) ما تدخلش كونسول التشغيلة الحالية،
      // والمستمع نفسه ما بيتراكمش مع كل فتح للأداة.
      if (window.__pgMsg) { try { window.removeEventListener('message', window.__pgMsg); } catch (e) {} }
      window.__pgMsg = function (e) {
        const d = e.data || {};
        if (!d.__pg || d.__pg !== runId) return;
        if (frame && e.source && e.source !== frame.contentWindow) return;
        const log = $('#pgLog');
        if (log) log.textContent = (log.textContent === 'جاهز.' || log.textContent === 'بيشتغل...' ? '' : log.textContent + '\n') + d.text;
      };
      window.addEventListener('message', window.__pgMsg);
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

  // ---- 3) Git Visualizer ---------------------------------------------------------------------
  const gitState = { commits: [], branches: { main: 0 } };
  // الحالة كانت في الذاكرة بس، فأي تحديث للصفحة كان بيمسح الكوميتات والفروع ويرجّع «0 كوميت على
  // فرع main» — اللي بيقراها كإن شغله ضاع. بقت بتتحفظ في المتصفح زي ملفات المحرر.
  const GKEY = 'mansati_gitviz_v1';
  const gitSave = function () {
    try { localStorage.setItem(GKEY, JSON.stringify(gitState)); } catch (e) {}
  };
  const gitLoad = function () {
    try {
      const j = JSON.parse(localStorage.getItem(GKEY) || 'null');
      if (!j || !Array.isArray(j.commits) || !j.branches || typeof j.branches !== 'object') return;
      const lanes = Object.keys(j.branches);
      if (!lanes.length) return;
      gitState.commits = j.commits.filter(function (c) { return c && c.msg; }).map(function (c) {
        return { msg: String(c.msg), branch: lanes.indexOf(c.branch) >= 0 ? c.branch : lanes[0] };
      });
      gitState.branches = {};
      lanes.forEach(function (b) { gitState.branches[b] = Number(j.branches[b]) || 0; });
    } catch (e) {}
  };
  gitLoad();
  function gitDraw() {
    const c = $('#gvCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    // الكانفس كان بعرض 680 ثابت جوه صندوق أضيق، وفي واجهة RTL الجزء الشمال بيتقص، فاسم الكوميت
    // كان بيظهر مقصوص من أول حرف والعقدة على حدود الصندوق. بقى بياخد عرض الصندوق نفسه.
    const box = c.parentElement;
    // أول رسم بيحصل قبل ما الشاشة تبقى ظاهرة، فالعرض المقاس بيطلع صفر والكانفس بيترسم على أصغر
    // عرض (240) ويفضل صغير في نص الصندوق. لو المقاس مش معقول بنعيد الرسم بعد ما الشاشة تظهر.
    const measured = Math.round((box ? box.getBoundingClientRect().width : 0) || c.getBoundingClientRect().width || 0);
    const cssW = Math.max(240, Math.min(680, (measured || 680) - 4));
    if (measured < 300) {
      gitDraw.tries = (gitDraw.tries || 0) + 1;
      if (gitDraw.tries <= 8) setTimeout(gitDraw, 90);
    } else { gitDraw.tries = 0; }
    // ترتيب مهم: تغيير c.width أو c.height بيرجّع كل إعدادات الكانفس للافتراضي (textAlign='start'
    // وdirection='inherit')، فلو اتظبطوا قبله بيضيعوا. الأول المقاس، وبعده الاتجاه والمحاذاة.
    c.width = cssW;
    c.height = Math.max(150, 34 + gitState.commits.length * 46);
    c.style.width = cssW + 'px';
    c.style.height = c.height + 'px';
    // الصفحة RTL، والكانفس بيورث اتجاه النص، فـfillText كان بيرسم النص على شمال النقطة فيتقص عند
    // حد الصندوق (ده اللي كان بيقطع اسم الكوميت). الرسم نفسه لازم يبقى من الشمال لليمين.
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.clearRect(0, 0, c.width, c.height);
    const lanes = Object.keys(gitState.branches);
    const laneGap = lanes.length > 1 ? Math.min(90, Math.max(60, Math.floor((cssW - 60) / lanes.length))) : 90;
    const laneX = (b) => 34 + lanes.indexOf(b) * laneGap;
    gitState.commits.forEach(function (cm, i) {
      const y = 34 + i * 46;
      ctx.strokeStyle = '#7c5cff';
      ctx.lineWidth = 2;
      if (i > 0) { ctx.beginPath(); ctx.moveTo(laneX(cm.branch), y - 46); ctx.lineTo(laneX(cm.branch), y); ctx.stroke(); }
      ctx.fillStyle = '#7c5cff';
      ctx.beginPath(); ctx.arc(laneX(cm.branch), y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ddd';
      ctx.font = '12px system-ui';
      const room = Math.max(24, cssW - (laneX(cm.branch) + 14) - 6);
      // القصّ بقى بالقياس الحقيقي لنص الرسالة بدل تقدير «7 بكسل لكل حرف»، عشان الاسم ميتقصّش
      // بدري ولا يعدّي حدود الصندوق.
      let label = String(cm.msg);
      if (ctx.measureText(label).width > room) {
        while (label.length > 1 && ctx.measureText(label + '…').width > room) label = label.slice(0, -1);
        label += '…';
      }
      ctx.fillText(label, laneX(cm.branch) + 14, y + 4);
    });
    lanes.forEach(function (b) {
      ctx.fillStyle = '#8b8b9e';
      ctx.font = '11px system-ui';
      const w = ctx.measureText(b).width;
      ctx.fillText(b, Math.max(2, Math.min(cssW - w - 2, laneX(b) - w / 2)), 16);
    });
    const info = $('#gvInfo');
    if (info) info.textContent = gitState.commits.length + ' كوميت على ' + lanes.length + ' فرع: ' + lanes.join(' · ') + '';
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
        const br = val('#gvBranch').trim().replace(/\s+/g, '-') || 'main';
        gitState.branches[br] = gitState.commits.length;
        gitState.commits.push({ msg: msg, branch: br });
        gitSave();
        say('#gvMsgOut', 'اتضاف: ' + msg + ' على ' + br);
        gitDraw();
      };
      const nb = $('#gvNew');
      // prompt المتصفح كان بيطلع بره شكل المنتج، وفي متصفحات بيتمنع أو بيتقفل لوحده فمفيش حاجة
      // بتحصل. بقى بياخد اسم الفرع من خانة «الفرع» اللي على الشاشة أصلًا.
      if (nb) nb.onclick = function () {
        const f = $('#gvBranch');
        const name = String((f && f.value) || '').trim().replace(/\s+/g, '-');
        if (!name) { say('#gvMsgOut', 'اكتب اسم الفرع في خانة «الفرع» الأول.'); if (f) f.focus(); return; }
        if (Object.prototype.hasOwnProperty.call(gitState.branches, name)) { say('#gvMsgOut', 'الفرع «' + name + '» موجود بالفعل.'); return; }
        gitState.branches[name] = gitState.commits.length;
        gitSave();
        say('#gvMsgOut', 'اتعمل فرع «' + name + '» من ' + gitState.commits.length + ' كوميت.');
        gitDraw();
      };
      const rs = $('#gvReset');
      if (rs) rs.onclick = function () { gitState.commits = []; gitState.branches = { main: 0 }; gitSave(); gitDraw(); say('#gvMsgOut', 'اتصفّر.'); };
    },
  });

  // ---- 4) Database Designer ------------------------------------------------------------------
  const dbState = { tables: [{ name: 'users', cols: [{ name: 'id', type: 'INTEGER', pk: true }, { name: 'email', type: 'TEXT', pk: false }] }] };
  // نفس مشكلة مستعرض Git: الجداول كانت في الذاكرة بس، فأي تحديث للصفحة بيمسح شغل المستخدم.
  const DKEY = 'mansati_dbdesign_v1';
  const dbSave = function () {
    try { localStorage.setItem(DKEY, JSON.stringify(dbState)); } catch (e) {}
  };
  (function dbLoad() {
    try {
      const j = JSON.parse(localStorage.getItem(DKEY) || 'null');
      if (!j || !Array.isArray(j.tables) || !j.tables.length) return;
      const ok = j.tables.filter(function (t) { return t && t.name && Array.isArray(t.cols); }).map(function (t) {
        return {
          name: String(t.name),
          cols: t.cols.filter(function (c) { return c && c.name; }).map(function (c) {
            return { name: String(c.name), type: String(c.type || 'TEXT'), pk: !!c.pk };
          }),
        };
      });
      if (ok.length) dbState.tables = ok;
    } catch (e) {}
  })();
  function dbSql() {
    return dbState.tables.map(function (t) {
      const cols = t.cols.map(function (c) { return '  ' + c.name + ' ' + c.type + (c.pk ? ' PRIMARY KEY' : ''); });
      return 'CREATE TABLE ' + t.name + ' (\n' + cols.join(',\n') + '\n);';
    }).join('\n\n');
  }
  function dbDraw() {
    const box = $('#dbList');
    if (!box) return;
    dbSave();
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
})();
