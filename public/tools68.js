// أدوات التصميم والإبداع (1/2): استوديو الشعارات، محرر الصور، استوديو الألوان، مصمم SVG.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';

  function logoSvg(o) {
    let mark = '';
    if (o.shape === 'circle') mark = '<circle cx="80" cy="80" r="60" fill="' + o.c1 + '"/>';
    else if (o.shape === 'round') mark = '<rect x="24" y="24" width="112" height="112" rx="34" fill="' + o.c1 + '"/>';
    else if (o.shape === 'hex') mark = '<polygon points="80,16 135,48 135,112 80,144 25,112 25,48" fill="' + o.c1 + '"/>';
    else if (o.shape === 'square') mark = '<rect x="26" y="26" width="108" height="108" rx="8" fill="' + o.c1 + '"/>';
    else mark = '<path d="M80 18 L146 142 H14 Z" fill="' + o.c1 + '"/>';
    const initial = (o.text || 'M').trim().slice(0, 1);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200">' +
      '<rect width="400" height="200" fill="' + o.bg + '"/>' +
      '<g transform="translate(24,20)">' + mark +
      '<text x="80" y="102" text-anchor="middle" font-family="' + o.font + '" font-size="66" font-weight="700" fill="' + o.c2 + '">' + esc(initial) + '</text></g>' +
      '<text x="212" y="100" font-family="' + o.font + '" font-size="34" font-weight="700" fill="' + o.c3 + '">' + esc(o.text || 'علامتي') + '</text>' +
      '<text x="212" y="130" font-family="' + o.font + '" font-size="15" fill="' + o.c3 + '" opacity="0.75">' + esc(o.sub || '') + '</text>' +
      '</svg>';
  }



  function hex2rgb(h) { const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0]; }
  function rgb2hex(r, g, b) { const f = (n) => ('0' + Math.max(0, Math.min(255, Math.round(n))).toString(16)).slice(-2); return '#' + f(r) + f(g) + f(b); }
  function hsl2hex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgb2hex(f(0) * 255, f(8) * 255, f(4) * 255);
  }
  function lum(hex) { const c = hex2rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function ratio(a, b) { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }



  window.__tools60h = ['logostudio', 'imageeditor', 'colorstudio', 'svgdesign'];
})();
