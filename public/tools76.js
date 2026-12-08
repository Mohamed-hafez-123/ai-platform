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
  function fmt(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') {
      if (!isFinite(v)) return '#خطأ';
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
    if (stack.indexOf(id) >= 0) return '#دائري';
    const t = raw(id).trim();
    let out;
    if (!t) out = '';
    else if (t.charAt(0) !== '=') {
      const clean = t.replace(/,/g, '');
      out = (/^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : t);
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
    if (cur !== '') out.push(cur);
    return out;
  }
  function rangeIds(a, b) {
    const A = parseRef(a), B = parseRef(b);
    if (!A || !B) return [];
    const ids = [];
    for (let r = Math.min(A.r, B.r); r <= Math.max(A.r, B.r); r++)
      for (let c = Math.min(A.c, B.c); c <= Math.max(A.c, B.c); c++) ids.push(colName(c) + (r + 1));
    return ids;
  }
  function fn(name, argstr, stack) {
    const nums = [];
    splitArgs(argstr).forEach(function (a) {
      a = String(a).trim();
      if (!a) return;
      const rm = /^([A-Za-z]+)(\d+):([A-Za-z]+)(\d+)$/.exec(a);
      if (rm) {
        rangeIds(rm[1] + rm[2], rm[3] + rm[4]).forEach(function (id) {
          const v = valOf(id, stack);
          if (typeof v === 'number' && isFinite(v)) nums.push(v);
        });
      } else {
        const v = evalExpr(a, stack);
        if (typeof v === 'number' && isFinite(v)) nums.push(v);
      }
    });
    if (name === 'COUNT') return nums.length;
    if (!nums.length) return 0;
    if (name === 'SUM') return nums.reduce(function (x, y) { return x + y; }, 0);
    if (name === 'AVG' || name === 'AVERAGE') return nums.reduce(function (x, y) { return x + y; }, 0) / nums.length;
    if (name === 'MIN') return Math.min.apply(null, nums);
    if (name === 'MAX') return Math.max.apply(null, nums);
    return '#خطأ';
  }
  function evalExpr(src, stack) {
    const s = String(src).replace(/\s+/g, '');
    let i = 0;
    const peek = () => s.charAt(i);
    function expr() {
      let v = term();
      while (peek() === '+' || peek() === '-') { const op = s.charAt(i++); const r = term(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    function term() {
      let v = factor();
      while (peek() === '*' || peek() === '/') { const op = s.charAt(i++); const r = factor(); v = op === '*' ? v * r : (r === 0 ? NaN : v / r); }
      return v;
    }
    function factor() {
      if (peek() === '-') { i++; return -factor(); }
      if (peek() === '+') { i++; return factor(); }
      if (peek() === '(') { i++; const v = expr(); if (peek() === ')') i++; return v; }
      const rest = s.slice(i);
      const mf = /^([A-Za-z]+)\(/.exec(rest);
      if (mf) {
        const start = i + mf[0].length - 1;
        let depth = 0, j = start;
        for (; j < s.length; j++) { if (s.charAt(j) === '(') depth++; else if (s.charAt(j) === ')') { depth--; if (depth === 0) break; } }
        const argstr = s.slice(start + 1, j);
        i = j + 1;
        return fn(mf[1].toUpperCase(), argstr, stack);
      }
      const m = /^([A-Za-z]+)(\d+)/.exec(rest);
      if (m) {
        i += m[0].length;
        const v = valOf(m[1].toUpperCase() + m[2], stack);
        if (typeof v === 'number') return v;
        return 0;
      }
      const mn = /^\d+(\.\d+)?/.exec(rest);
      if (mn) { i += mn[0].length; return Number(mn[0]); }
      i = s.length;
      return NaN;
    }
    const out = expr();
    if (typeof out !== 'number' || !isFinite(out)) return '#خطأ';
    return out;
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

  reg('sheets', 'استوديو الجداول', '▦', {
    body: function () {
      return CSS +
        '<div class="hint">جدول شغّال في المتصفح: اكتب رقم أو نص في الشريط، والصيغ بتبدأ بـ = (زي =SUM(A1:A5) · =AVG(B1:B4) · =COUNT(C1:C9) · =A1*2). بيتحفظ لوحده على جهازك.</div>' +
        '<div class="ssbar"><span class="ssref" id="ssRef">A1</span><input id="ssBar" placeholder="=SUM(A1:A5)" autocomplete="off" spellcheck="false"><button type="button" id="ssSet" class="genbtn" style="flex:0 0 auto;width:auto;min-width:56px;padding:10px 14px">حط</button></div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<button type="button" id="ssAddR" class="ghost">+ صف</button><button type="button" id="ssDelR" class="ghost">− صف</button>' +
        '<button type="button" id="ssAddC" class="ghost">+ عمود</button><button type="button" id="ssDelC" class="ghost">− عمود</button>' +
        '<button type="button" id="ssCsv" class="ghost">⬇ CSV</button><button type="button" id="ssXlsx" class="ghost">⬇ XLSX</button>' +
        '<button type="button" id="ssClear" class="ghost">مسح الخلايا</button></div>' +
        '<div class="sswrap"><table class="ssgrid" id="ssGrid"></table></div>' +
        '<div id="ssMsg" class="hint"></div>';
    },
    bind: function () {
      const grid = $('#ssGrid');
      if (!grid) return;
      function draw() {
        recalc();
        let h = '<thead><tr><th style="width:38px"></th>';
        for (let c = 0; c < G.cols; c++) h += '<th>' + colName(c) + '</th>';
        h += '</tr></thead><tbody>';
        for (let r = 0; r < G.rows; r++) {
          h += '<tr><th>' + (r + 1) + '</th>';
          for (let c = 0; c < G.cols; c++) {
            const id = colName(c) + (r + 1);
            const v = CACHE[id];
            const cls = 'ssc' + (id === sel ? ' on' : '') + (typeof v === 'number' ? ' num' : '');
            h += '<td class="' + cls + '" data-id="' + id + '" title="' + esc(raw(id)) + '">' + esc(fmt(v)) + '</td>';
          }
          h += '</tr>';
        }
        grid.innerHTML = h + '</tbody>';
        const ref = $('#ssRef'); if (ref) ref.textContent = sel;
        const bar = $('#ssBar'); if (bar && document.activeElement !== bar) bar.value = raw(sel);
      }
      function setCell(id, text) {
        const t = String(text == null ? '' : text);
        if (t === '') delete G.cells[id]; else G.cells[id] = t;
        save(); draw();
      }
      grid.addEventListener('click', function (e) {
        const td = e.target.closest('td[data-id]');
        if (!td) return;
        sel = td.getAttribute('data-id');
        draw();
        const bar = $('#ssBar'); if (bar) { bar.focus(); bar.select(); }
      });
      const bar = $('#ssBar');
      if (bar) {
        bar.addEventListener('input', function () { setCell(sel, bar.value); });
        bar.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            const p = parseRef(sel);
            if (p && p.r + 1 < G.rows) { sel = colName(p.c) + (p.r + 2); draw(); const b = $('#ssBar'); if (b) { b.focus(); b.select(); } }
          }
        });
      }
      const set = $('#ssSet');
      if (set) set.onclick = function () { const b = $('#ssBar'); setCell(sel, b ? b.value : ''); say('#ssMsg', 'اتحفظت في ' + sel + '.'); };
      const addR = $('#ssAddR'); if (addR) addR.onclick = function () { G.rows = Math.min(200, G.rows + 1); save(); draw(); };
      const delR = $('#ssDelR'); if (delR) delR.onclick = function () {
        if (G.rows <= 2) { say('#ssMsg', 'الجدول لازم يفضل فيه صفين على الأقل.'); return; }
        const last = G.rows;
        for (let c = 0; c < G.cols; c++) delete G.cells[colName(c) + last];
        G.rows--; save(); draw(); say('#ssMsg', 'اتشال الصف ' + last + '.');
      };
      const addC = $('#ssAddC'); if (addC) addC.onclick = function () { G.cols = Math.min(26, G.cols + 1); save(); draw(); };
      const delC = $('#ssDelC'); if (delC) delC.onclick = function () {
        if (G.cols <= 2) { say('#ssMsg', 'الجدول لازم يفضل فيه عمودين على الأقل.'); return; }
        const last = colName(G.cols - 1);
        for (let r = 1; r <= G.rows; r++) delete G.cells[last + r];
        G.cols--; save(); draw(); say('#ssMsg', 'اتشال العمود ' + last + '.');
      };
      const csv = $('#ssCsv'); if (csv) csv.onclick = function () {
        recalc(); download('sheet.csv', csvText(), 'text/csv;charset=utf-8');
        say('#ssMsg', 'اتنزّل sheet.csv (' + G.rows + ' صف × ' + G.cols + ' عمود).');
      };
      const xl = $('#ssXlsx'); if (xl) xl.onclick = function () {
        recalc();
        if (typeof window.zipBlob !== 'function') { download('sheet.csv', csvText(), 'text/csv;charset=utf-8'); say('#ssMsg', 'XLSX مش متاح دلوقتي، نزّلت CSV بدله.'); return; }
        try { download('sheet.xlsx', xlsxBlob(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); say('#ssMsg', 'اتنزّل sheet.xlsx.'); }
        catch (e) { download('sheet.csv', csvText(), 'text/csv;charset=utf-8'); say('#ssMsg', 'حصلت مشكلة في XLSX، نزّلت CSV بدله.'); }
      };
      const clr = $('#ssClear'); if (clr) clr.onclick = function () { G.cells = {}; save(); draw(); say('#ssMsg', 'الخلايا اتقضت.'); };
      draw();
    }
  });
})();
