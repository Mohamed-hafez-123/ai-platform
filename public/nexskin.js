// ليبلات مونوسبيس: نفس أسلوب المرجع (last_7_days() / // تعليقات / routine_mohamed.py).
// بصري بحت: بيضيف كلاس .nx-mono على العناصر اللي نصها لاتيني/أرقام بالكامل، ومش بيلمس
// أي نص عربي ولا أي وظيفة. لو الملف اتشال، كل حاجة ترجع زي ما كانت.
(function () {
  'use strict';
  var RE = /^[\x20-\x7E\u00B7\u2022\u2192\u2026\u2013\u2014\u060C]{2,48}$/;
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, PRE: 1 };
  var SEL = 'b,span,small,em,i,strong,code,div,p,li,button,td,th,label,figcaption';

  function tag(root) {
    var els = root.querySelectorAll(SEL);
    for (var n = 0; n < els.length; n++) {
      var el = els[n];
      if (SKIP[el.tagName]) continue;
      if (el.children.length) continue;
      if (el.closest && el.closest('.ed-root,.cm-editor,.cm-content,.monaco-editor,.lx,.codeblock')) continue; // محرر الأكواد خارج اللعبة
      if (el.classList.contains('nx-mono')) continue;
      var t = (el.textContent || '').trim();
      if (!t || t.length > 48) continue;
      if (!RE.test(t)) continue;
      if (!/[A-Za-z]/.test(t)) continue;      // أرقام بس تفضل بخط الواجهة
      el.classList.add('nx-mono');
    }
  }

  var timer = null;
  function run() {
    try { tag(document.body); } catch (e) {}
  }
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; run(); }, 350);
  }

  function boot() {
    run();
    try {
      // childList بس (مش attributes) عشان إضافة الكلاس نفسها ما تعملش حلقة.
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
