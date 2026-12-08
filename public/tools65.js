// أدوات البرمجة (تكملة): مختبر SQL بمحرّك حقيقي في الصفحة، مختبر واجهات API، معاينة المواقع.
// مفيش أي مكتبة خارجية ولا سيرفر: كل حاجة بتشتغل جوه الصفحة.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';

  // ================= محرّك SQL صغير ==========================================================
  function lit(t) {
    t = String(t).trim();
    if (/^'.*'$/.test(t) || /^".*"$/.test(t)) return t.slice(1, -1);
    if (/^null$/i.test(t)) return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (/^true$/i.test(t)) return true;
    if (/^false$/i.test(t)) return false;
    throw new Error('قيمة غير مفهومة: ' + t);
  }
  function cmp(a, op, b) {
    if (a == null || b == null) {
      if (op === '=') return a === b;
      if (op === '!=' || op === '<>') return a !== b;
      return false;
    }
    const bothNum = (typeof a === 'number' || /^-?\d+(\.\d+)?$/.test(String(a))) && (typeof b === 'number' || /^-?\d+(\.\d+)?$/.test(String(b)));
    const A = bothNum ? Number(a) : String(a), B = bothNum ? Number(b) : String(b);
    switch (op) {
      case '=': return A === B;
      case '!=': case '<>': return A !== B;
      case '>': return A > B;
      case '<': return A < B;
      case '>=': return A >= B;
      case '<=': return A <= B;
    }
    return false;
  }
  function like(a, pat) {
    const src = '^' + String(pat).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$';
    try { return new RegExp(src, 'i').test(String(a == null ? '' : a)); } catch (e) { return false; }
  }
  function evalTerm(row, t) {
    t = String(t).trim();
    if (/^\(.*\)$/.test(t)) return evalWhere(row, t.slice(1, -1));
    let m = /^([A-Za-z_]\w*)\s+(not\s+)?like\s+(.+)$/i.exec(t);
    if (m) { const r = like(row[m[1]], lit(m[3])); return m[2] ? !r : r; }
    m = /^([A-Za-z_]\w*)\s*(>=|<=|<>|!=|=|>|<)\s*(.+)$/.exec(t);
    if (!m) throw new Error('شرط غير مفهوم: ' + t);
    if (!(m[1] in row)) throw new Error('مفيش عمود اسمه ' + m[1] + ' في الجدول ده');
    return cmp(row[m[1]], m[2], lit(m[3]));
  }
  function evalWhere(row, w) {
    return String(w).split(/\s+or\s+/i).some(function (part) {
      return part.split(/\s+and\s+/i).every(function (t) { return evalTerm(row, t); });
    });
  }
  function aggValue(fn, col, g) {
    const vals = g.map(function (r) { return r[col]; });
    if (fn === 'count') return col === '*' ? g.length : vals.filter(function (v) { return v != null; }).length;
    const nums = vals.filter(function (v) { return typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(String(v)); }).map(Number);
    if (!nums.length) return fn === 'sum' ? 0 : null;
    const sum = nums.reduce(function (a, b) { return a + b; }, 0);
    if (fn === 'sum') return sum;
    if (fn === 'avg') return Math.round((sum / nums.length) * 100) / 100;
    if (fn === 'min') return Math.min.apply(null, nums);
    if (fn === 'max') return Math.max.apply(null, nums);
  }
  function splitTop(s) {
    const out = []; let depth = 0, q = null, cur = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { cur += ch; if (ch === q) q = null; continue; }
      if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function doSelect(db, colsStr, tname, rest) {
    const t = db[String(tname).toLowerCase()];
    if (!t) throw new Error('مفيش جدول اسمه ' + tname + '. المتاح: ' + Object.keys(db).join(' · '));
    let rows = t.rows.map(function (r) { return Object.assign({}, r); });
    const cl = {}; const re = /\b(where|group\s+by|order\s+by|limit)\b/gi; let mm; const marks = [];
    while ((mm = re.exec(rest))) marks.push({ k: mm[1].toLowerCase().replace(/\s+/g, ' '), i: mm.index, e: re.lastIndex });
    marks.forEach(function (mk, idx) { cl[mk.k] = rest.slice(mk.e, idx + 1 < marks.length ? marks[idx + 1].i : rest.length).trim(); });
    if (cl.where) rows = rows.filter(function (r) { return evalWhere(r, cl.where); });
    const items = splitTop(colsStr);
    const star = items.length === 1 && items[0] === '*';
    function parseItem(it) {
      let alias = null;
      const a = /^([\s\S]+?)\s+as\s+([A-Za-z_]\w*)$/i.exec(it);
      if (a) { alias = a[2]; it = a[1].trim(); }
      const ag = /^(count|sum|avg|min|max)\s*\(\s*(\*|[A-Za-z_]\w*)\s*\)$/i.exec(it);
      if (ag) return { agg: ag[1].toLowerCase(), col: ag[2], name: alias || (ag[1].toUpperCase() + '(' + ag[2] + ')') };
      const c = /^([A-Za-z_]\w*)$/.exec(it);
      if (!c) throw new Error('عمود غير مفهوم: ' + it);
      return { col: c[1], name: alias || c[1] };
    }
    let cols, outRows;
    if (star) {
      cols = t.cols.slice();
      outRows = rows.map(function (r) { return cols.map(function (c) { return r[c]; }); });
    } else {
      const parsed = items.map(parseItem);
      cols = parsed.map(function (p) { return p.name; });
      const hasAgg = parsed.some(function (p) { return p.agg; });
      if (cl['group by'] || hasAgg) {
        const gcol = cl['group by'] ? cl['group by'].trim() : null;
        const groups = {}; const order = [];
        rows.forEach(function (r) {
          const key = gcol ? String(r[gcol]) : '__all';
          if (!groups[key]) { groups[key] = []; order.push(key); }
          groups[key].push(r);
        });
        outRows = order.map(function (k) {
          const g = groups[k];
          return parsed.map(function (p) { return p.agg ? aggValue(p.agg, p.col, g) : g[0][p.col]; });
        });
      } else {
        outRows = rows.map(function (r) {
          return parsed.map(function (p) {
            if (!(p.col in r)) throw new Error('مفيش عمود اسمه ' + p.col + ' في الجدول ده');
            return r[p.col];
          });
        });
      }
    }
    if (cl['order by']) {
      const ob = /^([A-Za-z_]\w*)(?:\s+(asc|desc))?$/i.exec(cl['order by']);
      if (!ob) throw new Error('ORDER BY بيتقبل عمود واحد بس');
      let idx = cols.indexOf(ob[1]);
      if (idx < 0) idx = cols.map(function (c) { return String(c).toLowerCase(); }).indexOf(ob[1].toLowerCase());
      if (idx < 0) throw new Error('عمود الترتيب مش في نتيجة الاستعلام: ' + ob[1]);
      const dir = (ob[2] || 'asc').toLowerCase();
      outRows.sort(function (a, b) {
        const x = a[idx], y = b[idx];
        let r;
        if (x == null && y == null) r = 0; else if (x == null) r = 1; else if (y == null) r = -1;
        else if (typeof x === 'number' && typeof y === 'number') r = x - y;
        else r = String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
        return dir === 'desc' ? -r : r;
      });
    }
    if (cl.limit) outRows = outRows.slice(0, parseInt(cl.limit, 10) || 0);
    return { cols: cols, rows: outRows, count: outRows.length };
  }
  function createTable(db, name, body) {
    const key = String(name).toLowerCase();
    if (db[key]) throw new Error('الجدول ' + name + ' موجود بالفعل');
    const cols = splitTop(body).map(function (def) {
      const m = /^([A-Za-z_]\w*)\s+([A-Za-z]+(?:\([^)]*\))?)/.exec(def.trim());
      if (!m) throw new Error('تعريف عمود غير مفهوم: ' + def);
      return m[1];
    });
    if (!cols.length) throw new Error('الجدول لازم يكون فيه عمود واحد على الأقل');
    db[key] = { cols: cols, rows: [] };
    return 'اتعمل جدول ' + name + ' بـ ' + cols.length + ' عمود';
  }
  function insertRow(db, name, colsStr, valsStr) {
    const key = String(name).toLowerCase();
    const t = db[key];
    if (!t) throw new Error('مفيش جدول اسمه ' + name);
    const vals = splitTop(valsStr).map(lit);
    let cols = t.cols;
    if (colsStr) cols = splitTop(colsStr);
    const row = {};
    t.cols.forEach(function (c) { row[c] = null; });
    cols.forEach(function (c, i) {
      if (t.cols.indexOf(c) < 0) throw new Error('مفيش عمود اسمه ' + c + ' في ' + name);
      row[c] = vals[i] === undefined ? null : vals[i];
    });
    t.rows.push(row);
    return 'اتضاف صف في ' + name + ' (بقى فيه ' + t.rows.length + ')';
  }
  function deleteRows(db, name, where) {
    const key = String(name).toLowerCase();
    const t = db[key];
    if (!t) throw new Error('مفيش جدول اسمه ' + name);
    const before = t.rows.length;
    t.rows = where ? t.rows.filter(function (r) { return !evalWhere(r, where); }) : [];
    return before - t.rows.length;
  }
  function runSql(db, sql) {
    const stmts = String(sql).split(';').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!stmts.length) throw new Error('اكتب استعلام الأول');
    const results = [];
    stmts.forEach(function (s) {
      let m = /^select\s+([\s\S]+?)\s+from\s+([A-Za-z_]\w*)([\s\S]*)$/i.exec(s);
      if (m) { results.push(doSelect(db, m[1], m[2], m[3])); return; }
      m = /^create\s+table\s+(?:if\s+not\s+exists\s+)?([A-Za-z_]\w*)\s*\(([\s\S]+)\)$/i.exec(s);
      if (m) { results.push({ msg: createTable(db, m[1], m[2]) }); return; }
      m = /^insert\s+into\s+([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?\s*values\s*\(([\s\S]+)\)$/i.exec(s);
      if (m) { results.push({ msg: insertRow(db, m[1], m[2], m[3]) }); return; }
      m = /^delete\s+from\s+([A-Za-z_]\w*)(?:\s+where\s+([\s\S]+))?$/i.exec(s);
      if (m) { results.push({ msg: 'اتمسح ' + deleteRows(db, m[1], m[2]) + ' صف من ' + m[1] }); return; }
      throw new Error('الجملة دي مش مدعومة. المدعوم: SELECT و CREATE TABLE و INSERT و DELETE، ومعاهم WHERE و GROUP BY و ORDER BY و LIMIT.');
    });
    return results;
  }
  function seedDb() {
    const db = {};
    db.users = { cols: ['id', 'name', 'city', 'age'], rows: [
      { id: 1, name: 'محمد', city: 'الجيزة', age: 23 },
      { id: 2, name: 'سارة', city: 'القاهرة', age: 28 },
      { id: 3, name: 'عمر', city: 'الإسكندرية', age: 35 },
      { id: 4, name: 'نور', city: 'القاهرة', age: 31 },
      { id: 5, name: 'يوسف', city: 'أسيوط', age: 26 }
    ] };
    db.orders = { cols: ['id', 'user_id', 'amount', 'status'], rows: [
      { id: 101, user_id: 1, amount: 250, status: 'مدفوع' },
      { id: 102, user_id: 1, amount: 90, status: 'معلق' },
      { id: 103, user_id: 2, amount: 400, status: 'مدفوع' },
      { id: 104, user_id: 3, amount: 120, status: 'مدفوع' },
      { id: 105, user_id: 2, amount: 75, status: 'ملغي' },
      { id: 106, user_id: 4, amount: 620, status: 'مدفوع' }
    ] };
    return db;
  }
  function dbTablesHtml(db) {
    return Object.keys(db).map(function (k) {
      const t = db[k];
      return '<div class="hint" style="margin:2px 0"><b>' + esc(k) + '</b> — ' + t.rows.length + ' صف · ' + t.cols.map(esc).join(' , ') + '</div>';
    }).join('');
  }
  function renderResults(box, results) {
    if (!box) return;
    box.innerHTML = '';
    results.forEach(function (r) {
      if (r.msg) {
        const d = document.createElement('div'); d.className = 'hint'; d.style.margin = '6px 0';
        d.textContent = '✓ ' + r.msg; box.appendChild(d); return;
      }
      const wrap = document.createElement('div'); wrap.style.cssText = 'overflow:auto;margin:6px 0;border-radius:12px;border:1px solid rgba(255,255,255,.10)';
      let html = '<table style="border-collapse:collapse;width:100%;font-size:12.5px">';
      html += '<thead><tr>' + r.cols.map(function (c) { return '<th style="text-align:right;padding:8px 10px;background:rgba(139,92,246,.16);white-space:nowrap">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
      if (!r.rows.length) html += '<tr><td colspan="' + r.cols.length + '" style="padding:10px" class="hint">مفيش صفوف مطابقة.</td></tr>';
      r.rows.forEach(function (row) {
        html += '<tr>' + row.map(function (v) {
          return '<td style="padding:7px 10px;border-top:1px solid rgba(255,255,255,.07)">' + esc(v == null ? 'NULL' : v) + '</td>';
        }).join('') + '</tr>';
      });
      html += '</tbody></table>';
      wrap.innerHTML = html;
      box.appendChild(wrap);
      const c = document.createElement('div'); c.className = 'hint'; c.textContent = r.rows.length + ' صف · ' + r.cols.length + ' عمود';
      box.appendChild(c);
    });
  }

  reg('sqlplay', 'مختبر SQL', '🧪', {
    body: function () {
      return '<div class="hint">محرّك SQL شغال جوه الصفحة على جدولين في الذاكرة (<b>users</b> و<b>orders</b>). المدعوم: SELECT · WHERE · GROUP BY · ORDER BY · LIMIT · COUNT/SUM/AVG/MIN/MAX · CREATE TABLE · INSERT · DELETE. الجمل المتقدمة (JOIN · Subquery · Window) مش مدعومة في النسخة دي.</div>' +
        '<div class="pbox"><b>الجداول الحالية</b><div id="sqTables"></div></div>' +
        '<div class="pbox"><b>الاستعلام</b><textarea id="sqIn" rows="4" spellcheck="false" style="' + INP + ';' + MONO + '">SELECT name, city, age FROM users WHERE age > 25 ORDER BY age DESC;</textarea></div>' +
        '<div class="filerow"><button type="button" id="sqGo" class="genbtn">▶ شغّل</button><button type="button" id="sqReset" class="ghost">رجّع الجداول لأصلها</button></div>' +
        '<div class="filerow" style="flex-wrap:wrap;gap:6px">' +
        '<button type="button" class="ghost" data-q="SELECT city, COUNT(*) AS people FROM users GROUP BY city ORDER BY people DESC;">عدد الناس في كل مدينة</button>' +
        '<button type="button" class="ghost" data-q="SELECT status, SUM(amount) AS total FROM orders GROUP BY status ORDER BY total DESC;">إجمالي الأوردرات لكل حالة</button>' +
        '<button type="button" class="ghost" data-q="SELECT * FROM orders WHERE amount >= 120 AND status = \'مدفوع\' ORDER BY amount DESC LIMIT 3;">أوردرات مدفوعة كبيرة</button>' +
        '</div>' +
        '<div class="pbox"><b>النتيجة</b><div id="sqOut"></div></div>' +
        '<div id="sqMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#sqGo');
      if (!go) return;
      let db = seedDb();
      const paint = function () { const t = $('#sqTables'); if (t) t.innerHTML = dbTablesHtml(db); };
      paint();
      go.onclick = function () {
        say('#sqMsg', '');
        try {
          const res = runSql(db, val('#sqIn'));
          renderResults($('#sqOut'), res);
          paint();
          say('#sqMsg', 'اتنفّذ محليًا على البيانات اللي في الذاكرة. أي تعديل (INSERT/DELETE) بيرجع لأصله لو قفلت الصفحة.');
        } catch (e) { say('#sqMsg', window.arErr(e, 'مش قادر أنفّذ الاستعلام — راجع صياغته.')); }
      };
      const rs = $('#sqReset');
      if (rs) rs.onclick = function () { db = seedDb(); paint(); say('#sqOut', ''); say('#sqMsg', 'الجداول رجعت لحالتها الأصلية.'); };
      document.querySelectorAll('[data-q]').forEach(function (b) {
        b.onclick = function () { const ta = $('#sqIn'); if (ta) ta.value = b.getAttribute('data-q'); go.click(); };
      });
    }
  });

  // ================= مختبر واجهات API =======================================================
  reg('apitest', 'مختبر واجهات API', '🔌', {
    body: function () {
      return '<div class="hint">ابعت طلب HTTP حقيقي من المتصفح وشوف الرد كامل. الطلب بيروح من جهازك مباشرة للعنوان اللي بتكتبه. لو الموقع مش بيسمح للمتصفح (CORS) الطلب هيفشل، وده قيد في المتصفح نفسه مش في الأداة.</div>' +
        '<div class="filerow" style="gap:8px;align-items:center">' +
        '<select id="atM" style="' + INP + ';max-width:110px">' +
        '<option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select>' +
        '<input id="atU" type="url" placeholder="https://api.github.com/repos/Mohamed-hafez-123/ai-platform" style="' + INP + ';flex:1;min-width:180px;' + MONO + '" />' +
        '</div>' +
        '<div class="pbox"><b>الهيدرز (JSON)</b><textarea id="atH" rows="2" spellcheck="false" style="' + INP + ';' + MONO + '">{"Accept":"application/json"}</textarea></div>' +
        '<div class="pbox"><b>جسم الطلب (لـ POST/PUT/PATCH)</b><textarea id="atB" rows="3" spellcheck="false" style="' + INP + ';' + MONO + '" placeholder=\'{"title":"تجربة"}\'></textarea></div>' +
        '<div class="filerow"><button type="button" id="atGo" class="genbtn">▶ ابعت الطلب</button><button type="button" id="atClr" class="ghost">امسح</button></div>' +
        '<div class="filerow" style="flex-wrap:wrap;gap:6px">' +
        '<button type="button" class="ghost" data-u="https://api.github.com/repos/Mohamed-hafez-123/ai-platform" data-m="GET">GitHub API</button>' +
        '<button type="button" class="ghost" data-u="https://open.er-api.com/v6/latest/USD" data-m="GET">أسعار العملات</button>' +
        '<button type="button" class="ghost" data-u="https://jsonplaceholder.typicode.com/posts/1" data-m="GET">JSONPlaceholder</button>' +
        '</div>' +
        '<div class="pbox"><b>الرد</b><div id="atOut"><div class="hint">لسه مفيش طلب.</div></div></div>' +
        '<div id="atMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#atGo');
      if (!go) return;
      // أول تجربة لازم تطلع نتيجة من غير ما المستخدم يكتب أي حاجة: عنوان حقيقي على نفس الهوست بيرجّع JSON.
      const uEl = $('#atU');
      if (uEl && !uEl.value) uEl.value = location.origin + '/api/version';
      go.onclick = async function () {
        const url = val('#atU').trim();
        if (!url) { say('#atMsg', 'اكتب عنوان الأول.'); return; }
        if (!/^https?:\/\//i.test(url)) { say('#atMsg', 'العنوان لازم يبدأ بـ http:// أو https://'); return; }
        let headers = {};
        const rawH = val('#atH').trim();
        if (rawH) { try { headers = JSON.parse(rawH); } catch (e) { say('#atMsg', 'الهيدرز لازم تكون JSON صحيح.'); return; } }
        const method = val('#atM') || 'GET';
        const body = val('#atB').trim();
        const out = $('#atOut');
        if (out) out.innerHTML = '<div class="hint">بيتبعت...</div>';
        const ctrl = new AbortController();
        const timer = setTimeout(function () { ctrl.abort(); }, 20000);
        const t0 = performance.now();
        try {
          const opt = { method: method, headers: headers, signal: ctrl.signal };
          if (body && method !== 'GET' && method !== 'DELETE') opt.body = body;
          const res = await fetch(url, opt);
          const ms = Math.round(performance.now() - t0);
          const text = await res.text();
          clearTimeout(timer);
          let shown = text;
          let isJson = false;
          try { shown = JSON.stringify(JSON.parse(text), null, 2); isJson = true; } catch (e) {}
          const hs = [];
          res.headers.forEach(function (v, k) { hs.push(k + ': ' + v); });
          if (out) {
            out.innerHTML = '';
            const head = document.createElement('div');
            head.className = 'hint';
            head.innerHTML = '<b style="color:' + (res.ok ? '#4ade80' : '#f87171') + '">' + res.status + ' ' + esc(res.statusText) + '</b> · ' + ms + ' مللي ثانية · ' + shown.length + ' حرف · ' + (isJson ? 'JSON' : 'نص');
            out.appendChild(head);
            const h1 = document.createElement('div'); h1.className = 'hint'; h1.textContent = 'هيدرز الرد:';
            out.appendChild(h1);
            const preH = document.createElement('pre'); preH.className = 'snpre'; preH.style.cssText = 'max-height:120px;overflow:auto;' + MONO;
            preH.textContent = hs.join('\n'); out.appendChild(preH);
            const pre = document.createElement('pre'); pre.className = 'snpre'; pre.style.cssText = 'max-height:320px;overflow:auto;' + MONO;
            pre.textContent = shown.slice(0, 20000); out.appendChild(pre);
          }
          say('#atMsg', res.ok ? '' : 'الرد رجع بحالة ' + res.status + ' — ده رد السيرفر نفسه، مش خطأ في الأداة.');
        } catch (e) {
          clearTimeout(timer);
          const cors = /Failed to fetch|NetworkError|load failed/i.test(String(e.message));
          if (out) out.innerHTML = '';
          say('#atMsg', cors
            ? 'المتصفح منع الطلب: العنوان ده مش بيسمح للصفحات تبعته (CORS) أو الشبكة قافلة. جرّب عنوان من الأمثلة اللي تحت، أو جرّبه من سيرفر.'
            : window.arErr(e, 'الطلب فشل — جرّب تاني.'));
        }
      };
      const clr = $('#atClr');
      if (clr) clr.onclick = function () { say('#atOut', ''); say('#atMsg', ''); const o = $('#atOut'); if (o) o.innerHTML = '<div class="hint">لسه مفيش طلب.</div>'; };
      document.querySelectorAll('[data-u]').forEach(function (b) {
        b.onclick = function () {
          const u = $('#atU'), m = $('#atM');
          if (u) u.value = b.getAttribute('data-u');
          if (m) m.value = b.getAttribute('data-m') || 'GET';
          go.click();
        };
      });
    }
  });

  // ================= معاينة المواقع =========================================================
  reg('webpreview', 'معاينة المواقع', '🌐', {
    body: function () {
      return '<div class="hint">شوف موقع جوه المنصة بمقاس موبايل أو تابلت أو ديسكتوب. بعض المواقع بترفض تتعرض جوه إطار (سياسة أمان عندها) — لو ظهر مربع فاضي استخدم زرار «افتح في تاب جديد».</div>' +
        '<div class="filerow" style="gap:8px;align-items:center">' +
        '<input id="wvU" type="url" placeholder="example.com" style="' + INP + ';flex:1;min-width:170px;' + MONO + '" />' +
        '<select id="wvW" style="' + INP + ';max-width:130px"><option value="390">موبايل 390</option><option value="768">تابلت 768</option><option value="1280" selected>ديسكتوب 1280</option></select>' +
        '</div>' +
        '<div class="filerow"><button type="button" id="wvGo" class="genbtn">▶ اعرض</button><button type="button" id="wvOpen" class="ghost">افتح في تاب جديد</button></div>' +
        '<div class="pbox"><b>المعاينة</b><div id="wvWrap" style="overflow:auto;background:rgba(0,0,0,.25);border-radius:12px;min-height:260px;padding:8px"><div class="hint">اكتب عنوان واضغط اعرض.</div></div></div>' +
        '<div id="wvMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#wvGo');
      if (!go) return;
      const norm = function () {
        let u = val('#wvU').trim();
        if (!u) return '';
        if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
        return u;
      };
      go.onclick = function () {
        const u = norm();
        if (!u) { say('#wvMsg', 'اكتب عنوان الموقع.'); return; }
        try { new URL(u); } catch (e) { say('#wvMsg', 'العنوان مش صحيح.'); return; }
        const w = parseInt(val('#wvW'), 10) || 1280;
        const wrap = $('#wvWrap');
        if (!wrap) return;
        wrap.innerHTML = '';
        const f = document.createElement('iframe');
        f.src = u;
        f.style.cssText = 'width:' + w + 'px;max-width:100%;height:460px;border:0;border-radius:10px;background:#fff';
        f.setAttribute('referrerpolicy', 'no-referrer');
        f.setAttribute('loading', 'lazy');
        wrap.appendChild(f);
        say('#wvMsg', 'لو المربع فاضي أو ظهر رفض، الموقع بيمنع العرض جوه إطار. اضغط «افتح في تاب جديد».');
      };
      const op = $('#wvOpen');
      if (op) op.onclick = function () {
        const u = norm();
        if (!u) { say('#wvMsg', 'اكتب عنوان الموقع.'); return; }
        window.open(u, '_blank', 'noopener');
      };
    }
  });

  window.__tools60e = ['sqlplay', 'apitest', 'webpreview'];
})();
