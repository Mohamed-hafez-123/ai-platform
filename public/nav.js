// Drawer, mascot, suggestion chips and small modals. Every item calls a real existing feature.
(function () {
  const $ = s => document.querySelector(s);
  // One consistent line-icon set for the drawer and the tools screen (replaces emoji).
  const ICONS = {
    chat: '<path d="M4 6.5A3.5 3.5 0 0 1 7.5 3h9A3.5 3.5 0 0 1 20 6.5v7A3.5 3.5 0 0 1 16.5 17H10l-4.6 3.6V17H7.5A3.5 3.5 0 0 1 4 13.5z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',
    memory: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h6M9 13h4"/>',
    agent: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l4.5-4.5 3.5 3.5 3-3L20 17"/>',
    web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5s1.2-6.2 3.6-8.5z"/>',
    file: '<path d="M6 3.5h7L18.5 9v11.5H6z"/><path d="M13 3.5V9h5.5"/>',
    code: '<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>',
    voice: '<rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"/>',
    help: '<path d="M4.5 13v-1a7.5 7.5 0 0 1 15 0v1"/><rect x="3" y="13" width="4" height="6" rx="2"/><rect x="17" y="13" width="4" height="6" rx="2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.6"/>',
    home: '<path d="M4 10.5L12 4l8 6.5V20H4z"/>',
    heart: '<path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 7.6a4 4 0 0 1 7 3.1C19 15.6 12 20 12 20z"/>',
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6"/>',
    sparkle: '<path d="M12 3.4l1.9 5.2 5.2 1.9-5.2 1.9L12 17.6l-1.9-5.2L4.9 10.5l5.2-1.9z"/><path d="M18.6 15.4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    folder: '<path d="M3.6 7.6a2 2 0 0 1 2-2h3.6l1.8 2.2h7.4a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2z"/>',
    note: '<path d="M6 3.6h8.2L19 8.4v12H6z"/><path d="M14 3.6v5h5"/><path d="M9 13.4h6M9 16.6h4"/>',
    chart: '<path d="M5 20V12M10 20V6M15 20V9M20 20V4"/>',
    pulse: '<path d="M3 12.4h4l2.2-5.2 3.4 10.4 2.4-6.4 1.8 3.2H21"/>',
    clipboard: '<rect x="6" y="4.4" width="12" height="15.6" rx="2.4"/><path d="M9.4 4.4V3.2h5.2v1.2"/><path d="M9.2 11.2l1.8 1.8 3.4-3.4"/>',
    shield: '<path d="M12 3.4l7.2 2.8v5.4c0 4-3 7.4-7.2 8.6-4.2-1.2-7.2-4.6-7.2-8.6V6.2z"/><path d="M9.2 12.2l2 2 3.6-3.8"/>',
    speaker: '<path d="M4 9.5h3.2L12 5.4v13.2L7.2 14.5H4z"/><path d="M15.6 9a4 4 0 0 1 0 6M18.2 6.6a7.4 7.4 0 0 1 0 10.8"/>',
    subs: '<rect x="3.4" y="5.4" width="17.2" height="13.2" rx="3"/><path d="M6.6 14.4h3.6M12 14.4h5.4M6.6 10.6h4.4M13.4 10.6h4"/>',
    film: '<rect x="3.4" y="5" width="17.2" height="14" rx="3"/><path d="M7.6 5v14M16.4 5v14M3.4 12h17.2"/>',
    briefcase: '<rect x="3.4" y="7.6" width="17.2" height="11.6" rx="2.6"/><path d="M9 7.6V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.6"/><path d="M3.4 12.6h17.2"/>'
  };
  window.ico = n => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  window.fillIcons = root => (root || document).querySelectorAll('[data-ic]').forEach(el => { if (!el.firstChild) el.innerHTML = window.ico(el.dataset.ic); });
  window.fillIcons();
  // home logo is inline SVG in index.html (no mascot)

  // suggestion chips (real prompts)
  const ch = $('#chips');
  if (ch) {
    ch.innerHTML = '';
    [['✦', 'اكتب لي مقالاً عن الذكاء الاصطناعي', 'send'], ['🖼', 'أنشئ صورة لمشهد طبيعي', 'send'], ['🔍', 'ابحث عن معلومات دقيقة', 'web'], ['</>', 'ساعدني في البرمجة', 'send']].forEach(([ic, t, mode]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
      b.innerHTML = '<i>' + ic.replace('<', '&lt;').replace('>', '&gt;') + '</i><span></span>'; b.querySelector('span').textContent = t;
      b.onclick = () => {
        if (window.showView) showView('chat');
        if (mode === 'web') { if (!$('#web').classList.contains('on')) $('#web').click(); $('#q').value = 'ابحث عن: '; $('#q').focus(); return; }
        $('#q').value = t; $('#f').requestSubmit ? $('#f').requestSubmit() : $('#send').click();
      };
      ch.append(b);
    });
  }

  const histOff = () => { const s = $('#side'), l = $('#list'); if (s) s.classList.remove('hist'); if (l) l.classList.remove('open'); };
  const close = () => { histOff(); if (window.side) side(false); };
  const act = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  const setActive = el => { document.querySelectorAll('.dr-item').forEach(x => x.classList.toggle('on', x === el)); };
  act('#drClose', close);
  act('#new', () => { histOff(); setActive($('#new')); });
  act('#drHist', () => { const l = $('#list'); if (l) l.classList.add('open'); $('#side').classList.add('hist'); requestAnimationFrame(fitHist); });
  // history panel: show whole rows only (height = N * row pitch), so no row is cut mid-glyph
  function fitHist() {
    const side = $('#side'), l = $('#list');
    if (!l || !side || !side.classList.contains('hist')) return;
    l.style.flex = ''; l.style.height = '';
    const rows = l.querySelectorAll('.item');
    if (rows.length < 2) return;
    const avail = l.clientHeight, cs = getComputedStyle(l);
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const pitch = rows[1].offsetTop - rows[0].offsetTop;
    if (!(pitch > 20)) return;
    const n = Math.floor((avail - pad) / pitch);
    if (n >= rows.length) return;            // everything fits: nothing to clip
    l.style.flex = '0 0 auto';
    l.style.height = (Math.max(n, 1) * pitch + pad) + 'px';
  }
  window.addEventListener('resize', fitHist);
  { const l0 = $('#list'); if (l0 && window.MutationObserver) new MutationObserver(() => requestAnimationFrame(fitHist)).observe(l0, { childList: true }); }
  act('#drAgent', () => { close(); if (window.__agentOpen) window.__agentOpen(); });
  act('#drImg', () => { if (window.showView) { close(); showView('img'); return; } close(); if (!$('#img').classList.contains('on')) $('#img').click(); $('#q').placeholder = 'صف الصورة التي تريد إنشاءها...'; $('#q').focus(); });
  act('#drWeb', () => { close(); if (!$('#web').classList.contains('on')) $('#web').click(); $('#q').focus(); });
  act('#drFile', () => { close(); $('#file').click(); });
  act('#drCode', () => { close(); try { if (window.showView) window.showView('chat'); } catch (e) {} const q = $('#q'); if (q) { q.value = 'اكتب لي كود بايثون يطبع الأرقام من 1 إلى 10 ثم شغّله'; q.focus(); } });
  act('#drVoice', () => { close(); $('#mic').click(); });
  const open = id => { close(); $(id).hidden = false; };
  act('#drSet', () => open('#setModal')); act('#drHelp', () => open('#helpModal')); act('#drAbout', () => open('#aboutModal'));
  document.querySelectorAll('.modal .mclose').forEach(b => b.onclick = () => b.closest('.modal').hidden = true);
  ['#setModal', '#helpModal', '#aboutModal'].forEach(id => { const e = $(id); e.onclick = ev => { if (ev.target === e) e.hidden = true; }; });
  act('#clrChats', () => { if (confirm('مسح كل المحادثات؟')) { if (window.markChatsCleared) window.markChatsCleared(); chats = []; newChat(); $('#setModal').hidden = true; } });
  // placeholder reset when image mode is turned off
  act('#img', () => setTimeout(() => { $('#q').placeholder = $('#img').classList.contains('on') ? 'صف الصورة التي تريد إنشاءها...' : 'اسأل أي حاجة...'; }, 50));
  // ---- drawer: real counts and a real search over the saved conversations ----
  (() => {
    const list = $('#list'), count = $('#drCount'), libCount = $('#drLibCount'), box = $('#drSearch');
    const norm = t => String(t || '').replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
    const refresh = () => {
      if (!list) return;
      const rows = [...list.children];
      // Count conversations, not section headings: the badge said 5 while the list showed 3.
      const chatsShown = rows.filter(r => r.classList && r.classList.contains('dr-item') && !r.classList.contains('dr-more')).length;
      if (count) { count.textContent = String(chatsShown); count.hidden = !chatsShown; }
      const q = norm(box && box.value).trim();
      rows.forEach(r => {
        const t = norm((r.querySelector('.t') || r).textContent);
        r.style.display = !q || t.includes(q) ? '' : 'none';
      });
    };
    const lib = () => {
      if (!libCount) return;
      let n = 0;
      try { (chats || []).forEach(c => (c.msgs || []).forEach(m => { if (m.img) n++; })); } catch (e) {}
      libCount.textContent = String(n); libCount.hidden = !n;
    };
    if (list) { new MutationObserver(() => { refresh(); lib(); }).observe(list, { childList: true, subtree: true, characterData: true }); refresh(); lib(); }
    if (box) box.addEventListener('input', refresh);
  })();
  $('#menu').onclick = () => side(true);
  // Open on the home screen with an empty chat in view, but do not create a new stored chat on every
  // load: the drawer filled up with empty "محادثة جديدة" rows after each reload. The empty chat is
  // created only when the user actually sends something.
  if (chats[0]) { cur = chats[0]; render(); }
  // memory moved into the settings modal: close settings first so only one sheet is open
  act('#memBtn', () => { const s = $('#setModal'); if (s) s.hidden = true; });
})();

// Only one modal/sheet visible at a time: opening one hides the others.
(() => {
  const mo = new MutationObserver(list => {
    for (const m of list) {
      const t = m.target;
      if (!t.classList || !t.classList.contains('modal') || t.hidden) continue;
      document.querySelectorAll('.modal').forEach(o => { if (o !== t && !o.hidden) o.hidden = true; });
    }
  });
  mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
})();

// ---- drawer sections + command palette ------------------------------------------------------
// The sections open and close (the open state is remembered per device) and the palette reaches the
// tools that actually exist. Tools that are not built yet say so instead of pretending.
(function () {
  const $ = s => document.querySelector(s);
  const KEY = 'drFold';
  let saved = {};
  try { saved = JSON.parse(localStorage[KEY] || '{}') || {}; } catch (e) {}
  document.querySelectorAll('.dr-fold').forEach(function (f) {
    if (saved[f.id] === '0' || saved[f.id] === '1') f.dataset.open = saved[f.id];
    const head = f.querySelector('.dr-fold-h');
    if (!head) return;
    const sync = () => head.setAttribute('aria-expanded', f.dataset.open === '1' ? 'true' : 'false');
    sync();
    head.onclick = function () {
      f.dataset.open = f.dataset.open === '1' ? '0' : '1';
      sync();
      try { saved[f.id] = f.dataset.open; localStorage[KEY] = JSON.stringify(saved); } catch (e) {}
    };
  });

  const go = (fn) => { closePal(); try { fn(); } catch (e) {} };
  const TOOLS = [
    { t: 'مشاريعي', ic: 'grid', fn: () => window.showView && window.showView('proj') },
    { t: 'لوحة المشروع', ic: 'grid', fn: () => window.openBoard && window.openBoard('top') },
    { t: 'لوحة المهام', ic: 'memory', fn: () => { if (window.showView) window.showView('proj'); if (window.projShowSection) window.projShowSection('tasks'); } },
    { t: 'مركز النشاط', ic: 'clock', fn: () => { if (window.showView) window.showView('proj'); if (window.projShowSection) window.projShowSection('act'); } },
    { t: 'الوكيل الذكي', ic: 'agent', fn: () => window.__agentOpen && window.__agentOpen() },
    { t: 'محادثة جديدة', ic: 'chat', fn: () => { const n = $('#new'); if (n) n.click(); window.showView && window.showView('chat'); } },
    { t: 'المكتبة', ic: 'grid', fn: () => window.showView && window.showView('lib') },
    { t: 'إنشاء صورة', ic: 'image', fn: () => window.showView && window.showView('img') },
    { t: 'تحليل ملف', ic: 'file', fn: () => { const f = $('#file'); if (f) f.click(); } },
    { t: 'الوكلاء المتخصصون', ic: 'agent', fn: () => window.openTool && window.openTool('agents') },
    { t: 'كل المزايا', ic: 'home', fn: () => window.showView && window.showView('hub') },
    { t: 'فاحص المواقع', ic: 'web', fn: () => window.openProjSection && window.openProjSection('inspect') },
    { t: 'مختبر الأفكار', ic: 'agent', fn: () => window.openTool && window.openTool('idea') },
    { t: 'استوديو الألوان', ic: 'image', fn: () => window.openTool && window.openTool('color') },
    { t: 'مصمم الواجهات', ic: 'grid', fn: () => window.openProjSection && window.openProjSection('ui') },
    { t: 'استوديو الهوية', ic: 'image', fn: () => window.openProjSection && window.openProjSection('brand') },
    { t: 'استوديو العروض', ic: 'file', fn: () => window.openProjSection && window.openProjSection('slides') },
    { t: 'استوديو المحتوى', ic: 'file', fn: () => window.openTool && window.openTool('content') },
    { t: 'منسّق الأكواد', ic: 'code', fn: () => window.openTool && window.openTool('fmt') },
    { t: 'مكتبة الأكواد', ic: 'code', fn: () => window.openTool && window.openTool('snip') },
    { t: 'مختبر API', ic: 'web', fn: () => window.openProjSection && window.openProjSection('api') },
    { t: 'مولّد QR', ic: 'grid', fn: () => window.openTool && window.openTool('qr') },
    { t: 'مكتبة الأصول', ic: 'image', soon: 'مكتبة الأصول' },

    { t: 'الاختبارات الآلية', ic: 'code', fn: () => window.openTool && window.openTool('tests') },
    { t: 'مركز النشر', ic: 'web', soon: 'مركز النشر' },
    { t: 'استوديو الملاحظات', ic: 'chat', soon: 'استوديو الملاحظات' },
    { t: 'السبورة', ic: 'grid', soon: 'السبورة' },
    { t: 'الملخص الذكي', ic: 'memory', fn: () => window.openTool && window.openTool('sum') }
  ];

  const wire = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
  const shut = () => { if (window.side) try { side(false); } catch (e) {} };
  // رسالة قصيرة بدل نافذة الأوامر القديمة: بتظهر تحت وتختفي لوحدها، ومفيش أي شاشة زيادة.
  let noticeEl = null, noticeT = null;
  function notice(msg) {
    shut();
    if (!noticeEl) {
      noticeEl = document.createElement('div');
      noticeEl.id = 'noticeBox';
      noticeEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:9999;max-width:min(92vw,420px);padding:10px 14px;border-radius:14px;background:#1b1b22;border:1px solid #33333d;color:#fff;font-size:14px;line-height:1.5;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.35)';
      document.body.appendChild(noticeEl);
    }
    noticeEl.textContent = msg;
    noticeEl.hidden = false;
    clearTimeout(noticeT);
    noticeT = setTimeout(function () { if (noticeEl) noticeEl.hidden = true; }, 2600);
  }
  wire('drBoard', () => { shut(); window.openBoard && window.openBoard('top'); });
  wire('drTasks', () => { shut(); window.openBoard && window.openBoard('tasks'); });
  wire('drAct', () => { shut(); window.openBoard && window.openBoard('activity'); });
  // الأدوات اللي خلصت بتفتح شغلها الحقيقي. قبل كده صفوفها كانت لسه مربوطة برسالة «لسه بتتبني»،
  // فاللي يدوس من القايمة كان يفتكرها مش موجودة وهي موجودة.
  const openToolRow = (id) => () => { shut(); if (window.openTool) window.openTool(id); };
  wire('drIdeas', openToolRow('idea'));
  wire('drColors', openToolRow('color'));
  wire('drContent', openToolRow('content'));
  wire('drFormat', openToolRow('fmt'));
  wire('drSnippets', openToolRow('snip'));
  wire('drQr', openToolRow('qr'));
  wire('drSummary', openToolRow('sum'));
  // الملاحظات بتتعمل جوه المشروع نفسه، فالصف بيقول مكانها بدل ما يقول «لسه بتتبني».
  wire('drFeedback', () => notice('استوديو الملاحظات جوه المشروع: افتح مشروعك من «مشاريعي» وهتلاقي قسم «الملاحظات».'));
  // These five are sections inside the project screen, so the row opens the project and jumps
  // there. Before this they said «لسه بتتبني» while the section was working inside the project.
  [['drInspect', 'inspect'], ['drUi', 'ui'], ['drBrand', 'brand'],
   ['drSlides', 'slides'], ['drApi', 'api']
  ].forEach(([id, sec]) => wire(id, () => {
    shut();
    if (window.openProjSection) return window.openProjSection(sec);
    notice('افتح مشروعك من «مشاريعي» الأول، وبعدها هتلاقي القسم ده جواه.');
  }));
})();

// Drawer scroll hint: «بناء المشاريع» and «مشاريعي» sit below the fold on a phone, so a thin line
// under the last visible row says there is more. It disappears once the list is at its end.
(function drawerMore() {
  const menu = document.querySelector('.dr-menu');
  if (!menu) return;
  let ln = document.getElementById('drMore');
  if (!ln) {
    ln = document.createElement('div');
    ln.id = 'drMore';
    ln.setAttribute('aria-hidden', 'true');
    menu.appendChild(ln);
  }
  const upd = () => { ln.hidden = menu.scrollTop + menu.clientHeight >= menu.scrollHeight - 4; };
  menu.addEventListener('scroll', upd, { passive: true });
  window.addEventListener('resize', upd);
  const side = document.getElementById('side');
  if (side && window.MutationObserver) new MutationObserver(upd).observe(side, { attributes: true, attributeFilter: ['class', 'hidden'] });
  upd();
})();
