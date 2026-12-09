// أدوات المطوّر والملفات والصور. كل المعالجة على الجهاز: مفيش رفع لأي سيرفر.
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
  // أرقام عربية-هندية (٠١٢…) كانت بتترفض كإن الخانة فاضية: الطالب بيكتب ٧٠ وياخد «اكتب الرقمين».
  const ar2en = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  const num = (v) => { const t = ar2en(v).replace(/[٫٬,]/g, (c) => (c === '٬' || c === ',' ? '' : '.')).trim(); if (t === '') return null; const n = Number(t); return isFinite(n) ? n : null; };

  // ---- Regex tester --------------------------------------------------------------------------

  // ---- SQL formatter -------------------------------------------------------------------------

  // ---- .gitignore ----------------------------------------------------------------------------

  // ---- Meta tags -----------------------------------------------------------------------------

  // ---- Cron ----------------------------------------------------------------------------------

  // ---- CSV → جدول Markdown -------------------------------------------------------------------

  // ---- ضغط/تصغير صورة ------------------------------------------------------------------------

  // ---- صورة → Base64 -------------------------------------------------------------------------

  // ---- فافيكون من نص -------------------------------------------------------------------------

  // ---- نمط SVG -------------------------------------------------------------------------------

  // ---- معاينة خط -----------------------------------------------------------------------------

  // ---- ميزانية 50/30/20 ----------------------------------------------------------------------

  // ---- متوسط الدرجات -------------------------------------------------------------------------

  // ---- أرقام بالعربي -------------------------------------------------------------------------

  // ---- Markdown ------------------------------------------------------------------------------

  // ---- سحب لون من صورة -----------------------------------------------------------------------

  window.__tools60d = ['regex', 'sqlfmt', 'gitignore', 'metatags', 'cron', 'mdtable', 'imgresize', 'img2b64', 'favicon', 'pattern', 'fontpreview', 'budget', 'grades', 'numwords', 'markdown', 'colorpick'];
})();
