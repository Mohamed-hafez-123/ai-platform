// استوديو الجداول: شبكة خلايا، صيغ بسيطة (=SUM =AVG =COUNT =MIN =MAX + حساب عادي)،
// تزويد/شيل صفوف وأعمدة، وتصدير CSV و XLSX. كل الحساب في المتصفح، مفيش سيرفر.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const KEY = 'sheetStudio1';
  const DEF = { rows: 14, cols: 6, cells: {} };

  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!v || typeof v !== 'object') return JSON.parse(JSON.stringify(DEF));
      return {
        rows: Math.max(2, Math.min(200, v.rows | 0 || DEF.rows)),
        cols: Math.max(2, Math.min(26, v.cols | 0 || DEF.cols)),
        cells: (v.cells && typeof v.cells === 'object') ? v.cells : {}
      };
    } catch (e) { return JSON.parse(JSON.stringify(DEF)); }
  }
  let G = load();
  let sel = 'A1';
  function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }

  function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function parseRef(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(String(ref).toUpperCase());
    if (!m) return null;
    let c = 0;
    for (let k = 0; k < m[1].length; k++) c = c * 26 + (m[1].charCodeAt(k) - 64);
    return { r: parseInt(m[2], 10) - 1, c: c - 1 };
  }
  const raw = (id) => String(G.cells[id] == null ? '' : G.cells[id]);
  // أخطاء الصيغ بتظهر في الخلية نفسها (#خطأ / #دائري) وبتتنقل لأي خلية معتمدة عليها،
  // بدل ما تتحول لصفر صامت يبان كأنه نتيجة صح (مرجع دائري كان بيطلع 0، و=1e5 كانت بتطلع 1).
  const ERR = '#خطأ', CIRC = '#دائري';
  const isErr = (v) => v === ERR || v === CIRC;
  const ar2en = (t) => String(t).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/٫/g, '.').replace(/٬/g, '');
  function fmt(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') {
      if (!isFinite(v)) return ERR;
      if (Math.abs(v) >= 1e307) return String(v);
      const r = Math.round(v * 100) / 100;
      return String(r);
    }
    return String(v);
  }

  // ---- محرّك الصيغ ----
  let CACHE = {};
  function valOf(id, stack) {
    if (Object.prototype.hasOwnProperty.call(CACHE, id)) return CACHE[id];
    stack = stack || [];
    if (stack.indexOf(id) >= 0) return CIRC;
    const t = raw(id).trim();
    let out;
    if (!t) out = '';
    else if (t.charAt(0) !== '=') {
      const clean = ar2en(t).replace(/,/g, '');
      if (/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(clean)) {
        const n = Number(clean);
        out = isFinite(n) ? n : ERR;
      } else out = t;
    } else out = evalExpr(t.slice(1), stack.concat([id]));
    CACHE[id] = out;
    return out;
  }
  function splitArgs(s) {
    const out = []; let depth = 0, cur = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur);
    return out;
  }
  // مرجع بره حدود الشبكة الممكنة (أكتر من 26 عمود أو 200 صف، أو صف صفر) خطأ صريح،
  // مش خلية فاضية قيمتها صفر.
  function refOk(p) { return !!p && p.r >= 0 && p.r < 200 && p.c >= 0 && p.c < 26; }
  function rangeIds(a, b) {
    const A = parseRef(a), B = parseRef(b);
    if (!refOk(A) || !refOk(B)) return null;
    const ids = [];
    for (let r = Math.min(A.r, B.r); r <= Math.max(A.r, B.r); r++)
      for (let c = Math.min(A.c, B.c); c <= Math.max(A.c, B.c); c++) ids.push(colName(c) + (r + 1));
    return ids;
  }
  function fn(name, argstr, stack) {
    if (['SUM', 'AVG', 'AVERAGE', 'COUNT', 'MIN', 'MAX'].indexOf(name) < 0) return ERR;
    const nums = [];
    const args = splitArgs(argstr);
    for (let ai = 0; ai < args.length; ai++) {
      const a = String(args[ai]).trim();
      if (!a) return ERR;
      const rm = /^([A-Za-z]+)(\d+):([A-Za-z]+)(\d+)$/.exec(a);
      const single = /^([A-Za-z]+)(\d+)$/.exec(a);
      if (rm) {
        const ids = rangeIds(rm[1] + rm[2], rm[3] + rm[4]);
        if (!ids) return ERR;
        for (let k = 0; k < ids.length; k++) {
          const v = valOf(ids[k], stack);
          if (isErr(v)) return v;
          if (typeof v === 'number' && isFinite(v)) nums.push(v);
        }
      } else if (single) {
        if (!refOk(parseRef(a))) return ERR;
        const v = valOf(single[1].toUpperCase() + single[2], stack);
        if (isErr(v)) return v;
        if (typeof v === 'number' && isFinite(v)) nums.push(v);
      } else {
        const v = evalExpr(a, stack);
        if (isErr(v)) return v;
        if (typeof v === 'number' && isFinite(v)) nums.push(v);
        else return ERR;
      }
    }
    if (name === 'COUNT') return nums.length;
    if (name === 'SUM') {
      const sum = nums.reduce(function (x, y) { return x + y; }, 0);
      return isFinite(sum) ? sum : ERR;
    }
    // متوسط/أقل/أكبر من غير أي رقم مش صفر: دي عملية على فراغ، فبتظهر خطأ.
    if (!nums.length) return ERR;
    if (name === 'AVG' || name === 'AVERAGE') {
      let mean = 0;
      nums.forEach(function (x, i) { mean += (x - mean) / (i + 1); });
      return isFinite(mean) ? mean : ERR;
    }
    if (name === 'MIN') return Math.min.apply(null, nums);
    if (name === 'MAX') return Math.max.apply(null, nums);
    return ERR;
  }
  function evalExpr(src, stack) {
    const s = ar2en(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
    let i = 0;
    const peek = () => { while (s.charAt(i) === ' ' || s.charAt(i) === '\t') i++; return s.charAt(i); };
    const bin = function (v, op, r) {
      if (isErr(v)) return v;
      if (isErr(r)) return r;
      if (typeof v !== 'number' || typeof r !== 'number') return ERR;
      const out = op === '+' ? v + r : op === '-' ? v - r : op === '*' ? v * r : (r === 0 ? NaN : v / r);
      return isFinite(out) ? out : ERR;
    };
    function expr() {
      let v = term();
      while (peek() === '+' || peek() === '-') { const op = s.charAt(i++); v = bin(v, op, term()); }
      return v;
    }
    function term() {
      let v = factor();
      while (peek() === '*' || peek() === '/') { const op = s.charAt(i++); v = bin(v, op, factor()); }
      return v;
    }
    function factor() {
      const ch = peek();
      if (ch === '-' || ch === '+') { i++; const v = factor(); return isErr(v) ? v : (typeof v === 'number' ? (ch === '-' ? -v : v) : ERR); }
      if (ch === '(') {
        i++; const v = expr();
        if (peek() !== ')') return ERR;
        i++; return v;
      }
      const rest = s.slice(i);
      const mf = /^([A-Za-z]+)\(/.exec(rest);
      if (mf) {
        const start = i + mf[0].length - 1;
        let depth = 0, j = start;
        for (; j < s.length; j++) { if (s.charAt(j) === '(') depth++; else if (s.charAt(j) === ')') { depth--; if (depth === 0) break; } }
        if (j >= s.length) { i = s.length; return ERR; }
        const argstr = s.slice(start + 1, j);
        i = j + 1;
        return fn(mf[1].toUpperCase(), argstr, stack);
      }
      const m = /^([A-Za-z]+)(\d+)/.exec(rest);
      if (m) {
        i += m[0].length;
        const id = m[1].toUpperCase() + m[2];
        if (!refOk(parseRef(id))) return ERR;
        const v = valOf(id, stack);
        if (typeof v === 'number' || isErr(v)) return v;
        if (v === '') return 0;
        return ERR;
      }
      const mn = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(rest);
      if (mn) {
        i += mn[0].length;
        const n = Number(mn[0]);
        return isFinite(n) ? n : ERR;
      }
      i = s.length;
      return ERR;
    }
    const out = expr();
    if (peek() !== '') return ERR;
    if (isErr(out)) return out;
    return (typeof out === 'number' && isFinite(out)) ? out : ERR;
  }
  function recalc() {
    CACHE = {};
    const ids = Object.keys(G.cells);
    for (let k = 0; k < ids.length; k++) valOf(ids[k]);
  }
  function shown(id) { return fmt(Object.prototype.hasOwnProperty.call(CACHE, id) ? CACHE[id] : ''); }

  // ---- التصدير ----
  function matrix() {
    const out = [];
    for (let r = 0; r < G.rows; r++) {
      const row = [];
      for (let c = 0; c < G.cols; c++) {
        const id = colName(c) + (r + 1);
        const v = CACHE[id];
        row.push(v === undefined || v === '' ? '' : (typeof v === 'number' ? v : String(v)));
      }
      out.push(row);
    }
    return out;
  }
  function csvText() {
    return matrix().map(function (row) {
      return row.map(function (v) {
        const t = String(v);
        return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
      }).join(',');
    }).join('\r\n');
  }
  function xlsxBlob() {
    const esc2 = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const rows = [];
    for (let r = 0; r < G.rows; r++) {
      const cells = [];
      for (let c = 0; c < G.cols; c++) {
        const id = colName(c) + (r + 1);
        const v = CACHE[id];
        if (v === undefined || v === '') continue;
        if (typeof v === 'number') cells.push('<c r="' + id + '"><v>' + v + '</v></c>');
        else cells.push('<c r="' + id + '" t="inlineStr"><is><t xml:space="preserve">' + esc2(v) + '</t></is></c>');
      }
      rows.push('<row r="' + (r + 1) + '">' + cells.join('') + '</row>');
    }
    const files = [
      { name: '[Content_Types].xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
      { name: '_rels/.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
      { name: 'xl/worksheets/sheet1.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + rows.join('') + '</sheetData></worksheet>' }
    ];
    return new Blob([window.zipBlob(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function download(name, blobOrText, type) {
    const blob = blobOrText instanceof Blob ? blobOrText : new Blob([String(blobOrText)], { type: type || 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  const CSS = '<style>' +
    '.sswrap{overflow:auto;max-height:50vh;border-radius:12px;direction:ltr;-webkit-overflow-scrolling:touch}' +
    '.ssgrid{border-collapse:separate;border-spacing:0;width:max-content;min-width:100%;font:600 12px system-ui}' +
    '.ssgrid th{position:sticky;top:0;background:#171425;color:#b9b3d6;font-weight:700;padding:7px 4px;text-align:center;border:1px solid rgba(255,255,255,.10);min-width:84px}' +
    '.ssgrid thead th:first-child{left:0;z-index:3;min-width:38px;width:38px}' +
    '.ssgrid tbody th{position:sticky;top:auto;left:0;z-index:2;background:#171425;min-width:38px;width:38px;padding:7px 2px;border:1px solid rgba(255,255,255,.10);color:#8f89ad;font-weight:700;text-align:center}' +
    '.ssgrid td{border:1px solid rgba(255,255,255,.10);padding:7px 8px;color:#fff;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:cell;min-width:84px;max-width:84px;height:30px;background:#0f0d18}' +
    '.ssgrid td.on{outline:2px solid #a78bfa;outline-offset:-2px;background:rgba(167,139,250,.18)}' +
    '.ssgrid td.num{text-align:right}' +
    '.ssbar{display:flex;gap:6px;align-items:center;margin-bottom:8px}' +
    '.ssref{min-width:44px;text-align:center;font:700 12px system-ui;color:#c9c3e6;background:rgba(255,255,255,.06);border-radius:8px;padding:8px 6px}' +
    '.ssbar input{flex:1 1 0;min-width:90px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;font:600 13px system-ui;direction:ltr}' +
    '</style>';

  // ---- الشاشة ----
  function refOf(r, c) { return colName(c) + (r + 1); }
  let builtShape = '';
  function paintGrid() {
    const box = $('#ssGrid');
    if (!box) return;
    recalc();
    // نفس أبعاد الشبكة: حدّث النصوص والتحديد في مكانهم بدل إعادة بناء الجدول كله
    // مع كل نقرة خلية (على ٢٠٠×٢٦ إعادة البناء كانت بتعلّق اللمس).
    const shape = G.rows + 'x' + G.cols;
    if (builtShape === shape && box.querySelector('td[data-cell]')) {
      box.querySelectorAll('td[data-cell]').forEach(function (td) {
        const id = td.getAttribute('data-cell');
        const v = CACHE[id];
        const isNum = typeof v === 'number' && isFinite(v);
        td.className = (id === sel ? 'on ' : '') + (isNum ? 'num' : '');
        const t = shown(id);
        if (td.textContent !== t) td.textContent = t;
      });
      const rf0 = $('#ssRef');
      if (rf0) rf0.textContent = sel;
      const inp0 = $('#ssInput');
      if (inp0 && document.activeElement !== inp0) inp0.value = raw(sel);
      return;
    }
    builtShape = shape;
    let html = '<table class="ssgrid"><thead><tr><th></th>';
    for (let c = 0; c < G.cols; c++) html += '<th>' + colName(c) + '</th>';
    html += '</tr></thead><tbody>';
    for (let r = 0; r < G.rows; r++) {
      html += '<tr><th>' + (r + 1) + '</th>';
      for (let c = 0; c < G.cols; c++) {
        const id = refOf(r, c);
        const v = CACHE[id];
        const isNum = typeof v === 'number' && isFinite(v);
        html += '<td data-cell="' + id + '" class="' + (id === sel ? 'on ' : '') + (isNum ? 'num' : '') + '">' + esc(shown(id)) + '</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    box.innerHTML = html;
    const rf = $('#ssRef');
    if (rf) rf.textContent = sel;
    const inp = $('#ssInput');
    if (inp && document.activeElement !== inp) inp.value = raw(sel);
  }
  function setCell(id, text) {
    const v = String(text == null ? '' : text);
    if (v === '') delete G.cells[id]; else G.cells[id] = v;
    save();
    paintGrid();
  }
  function moveSel(dr, dc) {
    const p = parseRef(sel) || { r: 0, c: 0 };
    const r = Math.max(0, Math.min(G.rows - 1, p.r + dr));
    const c = Math.max(0, Math.min(G.cols - 1, p.c + dc));
    sel = refOf(r, c);
    paintGrid();
  }

  reg('sheet', 'استوديو الجداول', '📊', {
    body: function () {
      return CSS +
        '<div class="hint">جدول بتحسب فيه بنفسك: اكتب رقم أو نص، أو صيغة تبدأ بـ = (زي =SUM(A1:A5) أو =AVG(B1:B4) أو =A1*2). بيتحفظ لوحده، وتقدر تنزله CSV أو Excel.</div>' +
        '<div class="ssbar"><span class="ssref" id="ssRef">A1</span><input id="ssInput" autocomplete="off" spellcheck="false" placeholder="اكتب القيمة أو الصيغة، مثال =SUM(A1:A5)"></div>' +
        '<div class="sswrap" id="ssWrap"><div id="ssGrid"></div></div>' +
        '<div class="filerow" style="margin-top:10px"><button type="button" id="ssRow" class="ghost">+ صف</button><button type="button" id="ssCol" class="ghost">+ عمود</button><button type="button" id="ssDel" class="ghost">امسح الخلية</button><button type="button" id="ssCsv" class="ghost">CSV</button><button type="button" id="ssXlsx" class="ghost">Excel</button><button type="button" id="ssReset" class="ghost">جديد</button></div>' +
        '<div id="ssMsg" class="hint"></div>';
    },
    bind: function () {
      const grid = $('#ssGrid');
      if (!grid) return;
      paintGrid();
      grid.addEventListener('click', function (ev) {
        const td = ev.target && ev.target.closest ? ev.target.closest('td[data-cell]') : null;
        if (!td) return;
        sel = td.getAttribute('data-cell');
        paintGrid();
        const inp = $('#ssInput');
        if (inp) inp.focus();
      });
      const inp = $('#ssInput');
      if (inp) {
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); setCell(sel, inp.value); moveSel(1, 0); inp.focus(); }
          else if (ev.key === 'Escape') { inp.value = raw(sel); }
        });
        inp.addEventListener('blur', function () { setCell(sel, inp.value); });
      }
      const on = function (id, fn) { const b = $('#' + id); if (b) b.onclick = fn; };
      on('ssRow', function () { if (G.rows >= 200) { say('#ssMsg', 'الحد الأقصى ٢٠٠ صف.'); return; } G.rows++; save(); paintGrid(); say('#ssMsg', 'اتضاف صف.'); });
      on('ssCol', function () { if (G.cols >= 26) { say('#ssMsg', 'الحد الأقصى ٢٦ عمود.'); return; } G.cols++; save(); paintGrid(); say('#ssMsg', 'اتضاف عمود.'); });
      on('ssDel', function () { setCell(sel, ''); say('#ssMsg', 'اتمسحت ' + sel + '.'); });
      on('ssCsv', function () {
        recalc();
        download('جدول.csv', '\ufeff' + csvText(), 'text/csv;charset=utf-8');
        say('#ssMsg', 'اتنزل ملف CSV فيه ' + G.rows + ' صف و ' + G.cols + ' عمود.');
      });
      on('ssXlsx', function () {
        recalc();
        try { download('جدول.xlsx', xlsxBlob()); say('#ssMsg', 'اتنزل ملف Excel.'); }
        catch (e) { say('#ssMsg', 'مش قادر أعمل ملف Excel دلوقتي — استخدم CSV.'); }
      });
      on('ssReset', function () {
        G = JSON.parse(JSON.stringify(DEF));
        sel = 'A1';
        save();
        paintGrid();
        say('#ssMsg', 'جدول جديد فاضي. اللي قبله مش محفوظ تاني.');
      });
    },
  });

})();
