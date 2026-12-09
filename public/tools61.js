// أدوات البيانات والأكواد: تحويل وترميز وفحص، كلها جوه المتصفح.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e2) { return false; }
    }
  };
  const dl = (name, text, type) => {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const outBox = (id) => '<div class="pbox"><b>الناتج</b><textarea id="' + id + '" rows="7" readonly></textarea></div>';

  // ---- URL -----------------------------------------------------------------------------------

  // ---- JSON ----------------------------------------------------------------------------------

  // ---- CSV ↔ JSON ----------------------------------------------------------------------------
  function parseCsv(text) {
    const rows = [];
    let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === ';') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
  }

  // ---- Hash ----------------------------------------------------------------------------------

  // ---- HEX / Binary --------------------------------------------------------------------------

  // ---- HTML entities -------------------------------------------------------------------------

  // ---- UUID ----------------------------------------------------------------------------------

  // ---- Timestamp -----------------------------------------------------------------------------

  // ---- أنظمة العد ----------------------------------------------------------------------------

  // ---- ترتيب الأسطر --------------------------------------------------------------------------

  // ---- Slug ----------------------------------------------------------------------------------

  // ---- JWT -----------------------------------------------------------------------------------

  // ---- تحليل رابط ----------------------------------------------------------------------------

  // ---- أرقام رومانية -------------------------------------------------------------------------

  // ---- نص تجريبي -----------------------------------------------------------------------------

  window.__tools60b = [];
})();
