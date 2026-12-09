// أدوات الأعمال: فاتورة، عرض سعر، تتبع المصاريف (الجزء الأول).
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const TD = 'padding:7px 8px;border-top:1px solid rgba(255,255,255,.07)';
  const TH = 'text-align:right;padding:8px;background:rgba(139,92,246,.16);white-space:nowrap';
  const money = (n, cur) => (Math.round(n * 100) / 100).toLocaleString('en-US') + ' ' + (cur || 'ج.م');



  const EX_KEY = 'bizExpenses';

  // ============ 4) تحليل SWOT ===============================================================

  // ============ 5) لوحة مؤشرات ==============================================================
  const KPI_KEY = 'bizKpis';

  // ============ 6) مولّد خطط العمل ==========================================================

  // ============ 7) إدارة المشاريع ===========================================================
  const PM_KEY = 'bizTasks';

  window.__tools60k = ['invoice', 'proposal', 'expenses', 'swot', 'kpi', 'businessplan', 'projectmgmt'];
})();
