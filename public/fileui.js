// The browser's own file picker ("No file chosen | Choose File") is a white control dropped into a
// dark page. Every file input becomes a platform button plus the chosen file's name, wherever it
// appears — including tools written before this rule existed.
(function () {
  const LABEL = 'اختار ملف';
  const convert = function (inp) {
    if (!inp || inp.getAttribute('data-fancy') === '1') return;
    // جوه قائمة + الصف كله أصلاً زرار باسمه (كاميرا / صور وملفات)، فكان بيطلع جنبه زرار
    // «اختار ملف» تاني ومربع «مفيش ملف مختار» — شكل مكرر ومش مفهوم. بنخلي الحقل مخفي وبس.
    if (inp.closest && inp.closest('#plusmenu')) { inp.style.display = 'none'; return; }
    inp.setAttribute('data-fancy', '1');
    const wrap = document.createElement('div');
    wrap.className = 'filerow fi-wrap';
    wrap.style.cssText = 'gap:8px;align-items:center;flex-wrap:nowrap;width:100%';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ghost fi-btn';
    btn.textContent = LABEL;
    btn.style.cssText = 'width:auto;flex:0 0 auto;white-space:nowrap';
    const name = document.createElement('span');
    name.className = 'hint fi-name';
    name.textContent = 'مفيش ملف مختار';
    name.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right';
    if (inp.parentNode) inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(btn);
    wrap.appendChild(name);
    wrap.appendChild(inp);
    inp.style.display = 'none';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      inp.click();
    });
    const sync = function () {
      const f = inp.files && inp.files[0];
      name.textContent = f ? f.name : 'مفيش ملف مختار';
      name.title = f ? f.name : '';
    };
    inp.addEventListener('change', sync);
    sync();
  };
  const scan = function (root) {
    const r = root || document;
    if (!r.querySelectorAll) return;
    r.querySelectorAll('input[type="file"]').forEach(convert);
  };
  const boot = function () {
    scan(document);
    const mo = new MutationObserver(function (muts) {
      for (let i = 0; i < muts.length; i++) {
        const added = muts[i].addedNodes;
        if (!added || !added.length) continue;
        for (let j = 0; j < added.length; j++) {
          const n = added[j];
          if (n.nodeType !== 1) continue;
          if (n.matches && n.matches('input[type="file"]')) convert(n);
          else if (n.querySelector && n.querySelector('input[type="file"]')) scan(n);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
