// Drawer, mascot, suggestion chips and small modals. Every item calls a real existing feature.
(function () {
  const $ = s => document.querySelector(s);
  // One consistent line-icon set for the drawer and the tools screen (replaces emoji).
  const ICONS = {
    trash: '<path d="M4 7h16M9.5 7V4.8h5V7M6.6 7l.9 12.2h9l.9-12.2M10 11v5M14 11v5"/>',
    pin: '<path d="M9 4h6M12 4v7M8.5 11h7l-1.2 4.5H9.7zM12 15.5V21"/>',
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
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 9.5h17M8 3.5v3M16 3.5v3"/><path d="M7.5 13h3M13.5 13h3M7.5 16.6h3"/>',
    timer: '<circle cx="12" cy="13.4" r="7.4"/><path d="M12 9.8v3.8l2.6 1.6"/><path d="M9.4 3.4h5.2"/>',
    calc: '<rect x="4.5" y="3.4" width="15" height="17.2" rx="2.6"/><path d="M7.6 7.2h8.8"/><path d="M8 11.4h.01M12 11.4h.01M16 11.4h.01M8 15h.01M12 15h.01M16 15h.01M8 18.4h.01M12 18.4h.01M16 18.4h.01"/>',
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
  // الشاشات الكسولة (الوكيل/الصور) أول فتح ليها بيستنى ملفها ينزل والشاشة ثابتة، فالدوسة
  // بتتكرر. لو الفتح طول عن لحظة بنقول إننا بنجهّزه بدل السكوت.
  const slowOpen = (r, msg) => {
    if (!r || typeof r.then !== 'function') return;
    const t = setTimeout(() => { try { slowNotice(msg); } catch (e) {} }, 700);
    r.then(() => clearTimeout(t), () => clearTimeout(t));
  };
  act('#drAgent', () => { close(); if (window.__agentOpen) { try { slowOpen(window.__agentOpen(), 'بنجهّز الوكيل… ثانية واحدة'); return; } catch (e) {} } if (window.toastLite) toastLite('الوكيل مش متاح دلوقتي — جرّب تحدّث الصفحة.'); });
  act('#drImg', () => { if (window.showView) { close(); slowOpen(showView('img'), 'بنجهّز شاشة الصور… ثانية واحدة'); return; } close(); if (!$('#img').classList.contains('on')) $('#img').click(); $('#q').placeholder = 'صف الصورة التي تريد إنشاءها...'; $('#q').focus(); });
  act('#drWeb', () => { close(); if (!$('#web').classList.contains('on')) $('#web').click(); $('#q').focus(); });
  // «تحليل ملف» كان بيدوس على input ملف مخفي: لو المتصفح منع الدوسة البرمجية، أو المستخدم مش عارف
  // إن اللي فتح ده ويندو اختيار ملف، الشاشة مش بتتغيّر خالص. دلوقتي بيفتح لوحة «ملخص الملفات» نفسها
  // اللي فيها مربع لصق + رفع ملف، فالطريق شغال حتى لو الرفع نفسه مش متاح.
  // حزمة الأدوات ١٧ ملف وبتتحمّل أول ما حد يفتح أداة. لو الشبكة وقعت في نصهم، openTool بيرجع
  // false في صمت: الدُرج بيقفل والصفحة بتفضل زي ما هي، فالزرار يبان ميت من غير أي كلمة. كل زرار
  // بيفتح أداة بقى بيمر من هنا: محاولة، ومحاولة تانية بعد تفريغ الكاش، وبعدها كلمة للمستخدم
  // وبديل حقيقي بدل السكوت.
  // أول فتح لأداة بيستنى تحميل حزمة الأدوات (ويمكن شاشة الأدوات نفسها) والشاشة ما بتتغيّرش
  // خالص في الوقت ده، فالمستخدم بيدوس تاني وتالت. كل دوسة زيادة كانت بتحجز فتحة تانية
  // لنفس الأداة: الجسم بيتبني ويتربط من الأول كذا مرة ورا بعض أول ما التحميل يخلص.
  // دلوقتي الفتحة اللي شغالة هي اللي بتكمل، والدوسات الزيادة بترجع لنفس الوعد، ولو
  // الانتظار طول عن لحظة بنقول إننا بنجهّزها (رسالة ما بتلقطش اللمس).
  const toolOpening = {};
  function slowNotice(msg) {
    let n = document.getElementById('noticeBox');
    if (!n) {
      n = document.createElement('div');
      n.id = 'noticeBox';
      n.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:9999;max-width:min(92vw,420px);padding:10px 14px;border-radius:14px;background:#1b1b22;border:1px solid #33333d;color:#fff;font-size:14px;line-height:1.5;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.35);pointer-events:none';
      document.body.appendChild(n);
    }
    n.textContent = msg;
    n.hidden = false;
    clearTimeout(n._t);
    n._t = setTimeout(function () { n.hidden = true; }, 2600);
  }
  window.__slowNotice = slowNotice;
  function openToolSafe(id, fallback) {
    if (toolOpening[id]) return toolOpening[id];
    // tools.js مش مع أول رسم: أول ضغطة على أي أداة بتحمّل سجل الأدوات (tools.js) وحزمة
    // الأدوات (TOOL_SRCS) الأول. من غير الحزمة TOOLS[id] مش موجود وopenTool بيرجع false،
    // فالأداة كانت تبان ميتة أول ضغطة بعد التحميل المتأخر.
    const prep = function () {
      const reg = (!window.openTool && window.loadToolReg) ? window.loadToolReg() : Promise.resolve(!!window.openTool);
      return reg.then(function () {
        if (!window.openTool) return false;
        if (window.loadTools && !window.__toolsLoaded) return window.loadTools().then(function () { return true; }).catch(function () { return false; });
        return true;
      }).catch(function () { return false; });
    };
    const attempt = () => {
      if (!window.openTool) return Promise.resolve(false);
      try {
        const r = window.openTool(id);
        if (r && typeof r.then === 'function') return r.then(v => v !== false).catch(() => false);
        return Promise.resolve(r !== false);
      } catch (e) { return Promise.resolve(false); }
    };
    const slow = setTimeout(() => { try { slowNotice('بنجهّز الأداة… ثانية واحدة'); } catch (e) {} }, 700);
    const p = prep().then(function (ready) { return ready ? attempt() : false; }).then(ok => {
      if (ok) { clearTimeout(slow); try { const nb = document.getElementById('noticeBox'); if (nb) nb.hidden = true; } catch (e) {} return true; }
      try { window.__toolsScript = null; window.__toolsLoaded = false; } catch (e) {}
      return attempt();
    }).then(ok => {
      if (ok) return true;
      if (typeof fallback === 'function') { try { fallback(); return false; } catch (e) {} }
      try { if (window.toastLite) window.toastLite('الأداة مش راضية تفتح دلوقتي — جرّب تاني بعد لحظة.'); } catch (e) {}
      return false;
    }).catch(() => false);
    toolOpening[id] = p;
    p.then(() => { clearTimeout(slow); if (toolOpening[id] === p) delete toolOpening[id]; });
    return p;
  }
  window.openToolSafe = openToolSafe;
  act('#drFile', () => {
    close();
    openToolSafe('filesummary', () => {
      // البديل لما لوحة تحليل الملف ما تفتحش: المحادثة نفسها، والملف يتفتح من هناك ويترفع ويتحلل.
      try { if (window.showView) showView('chat'); } catch (e) {}
      try { if (window.toastLite) window.toastLite('لوحة تحليل الملف مش متاحة دلوقتي (ملفات الأدوات ما وصلتش). ارفع الملف هنا في المحادثة وهحللهولك.'); } catch (e) {}
      const q = $('#q'); if (q) { try { q.focus(); } catch (e) {} }
      const f = $('#file'); if (f) { try { f.click(); } catch (e) {} }
    });
  });
  act('#drCode', () => { close(); try { if (window.showView) window.showView('chat'); } catch (e) {} const q = $('#q'); if (q) { q.value = 'اكتب لي كود بايثون يطبع الأرقام من 1 إلى 10 ثم شغّله'; q.focus(); } });
  act('#drVoice', () => { close(); $('#mic').click(); });
  const open = id => { close(); $(id).hidden = false; };
  act('#drSet', () => open('#setModal')); act('#drHelp', () => open('#helpModal')); act('#drAbout', () => open('#aboutModal'));
  document.querySelectorAll('.modal .mclose').forEach(b => b.onclick = () => b.closest('.modal').hidden = true);
  ['#setModal', '#helpModal', '#aboutModal'].forEach(id => { const e = $(id); e.onclick = ev => { if (ev.target === e) e.hidden = true; }; });
  // المحادثات محفوظة على المتصفح بس. «مسح كل المحادثات» أو مسح بيانات المتصفح = ضياع كل حاجة
  // ومفيش أي طريق لاسترجاعها. زرارين: واحد بينزّل نسخة كاملة، وواحد بيرجّعها من الملف.
  act('#bkChats', () => {
    try {
      const all = (typeof chats !== 'undefined' && chats) ? chats : [];
      const data = { app: 'mansati', v: 1, at: new Date().toISOString(), chats: all, memory: (window.memGet ? window.memGet() : []) };
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const d = new Date(), pad = n => String(n).padStart(2, '0');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mansati-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 4000);
      if (window.toastLite) toastLite('نزلت نسخة فيها ' + all.length + ' محادثة.');
    } catch (e) { if (window.toastLite) toastLite('مقدرتش أعمل النسخة — جرّب تاني.'); }
  });
  act('#bkRestore', () => { const f = $('#bkFile'); if (f) f.click(); });
  {
    const inp = $('#bkFile');
    if (inp) inp.onchange = function () {
      const f = inp.files && inp.files[0]; inp.value = '';
      if (!f) return;
      const rd = new FileReader();
      rd.onload = function () {
        try {
          const j = JSON.parse(String(rd.result || '{}'));
          const inc = Array.isArray(j.chats) ? j.chats : (Array.isArray(j) ? j : []);
          if (!inc.length) { if (window.toastLite) toastLite('الملف ده مفيهوش محادثات.'); return; }
          const have = {}; (chats || []).forEach(c => { if (c && c.id) have[c.id] = 1; });
          let added = 0;
          inc.forEach(c => { if (c && c.id && !have[c.id]) { chats.push(c); added++; } });
          // الملف فيه الذاكرة كمان — بنرجّعها مع المحادثات بدل ما تتساب.
          let memAdded = 0;
          try {
            const memIn = Array.isArray(j.memory) ? j.memory.filter(x => typeof x === 'string' && x.trim()) : [];
            if (memIn.length && window.App && window.App.memGet && window.App.memSet) {
              const cur2 = window.App.memGet() || [];
              const seen = {}; cur2.forEach(x => { seen[String(x)] = 1; });
              const merged = cur2.slice();
              memIn.forEach(x => { if (!seen[String(x)] && merged.length < 20) { merged.push(x); seen[String(x)] = 1; memAdded++; } });
              if (memAdded) { window.App.memSet(merged); try { window.memRender && window.memRender(); } catch (e) {} }
            }
          } catch (e) {}
          if (added) { try { save(); } catch (e) {} try { render(); } catch (e) {} }
          if (window.toastLite) toastLite((added || memAdded) ? ('رجعت ' + added + ' محادثة' + (memAdded ? (' و' + memAdded + ' معلومة في الذاكرة') : '') + ' من الملف.') : 'المحادثات اللي في الملف موجودة عندك أصلاً.');
        } catch (e) { if (window.toastLite) toastLite('الملف مش مقروء — لازم يكون ملف النسخة اللي نزّلته.'); }
      };
      // فشل قراءة الملف نفسه (مش فشل التحليل) كان بيبلع في صمت: مفيش رسالة ومفيش حاجة بتحصل.
      rd.onerror = function () { if (window.toastLite) toastLite('مقدرتش أقرا الملف — جرّب تاني.'); };
      rd.readAsText(f);
    };
  }
  // مسح كل المحادثات: confirm() بيتجاهله بعض المتصفحات وبيتحاصر في وضع التصفح الآلي، وكان أول
  // ضغطة كفاية تمسح كل حاجة. بقى خطوتين على الزرار نفسه، وبيرشّد على زرار النسخة اللي فوقه.
  let clrArmed = 0;
  act('#clrChats', () => {
    const b = $('#clrChats');
    if (Date.now() - clrArmed > 5000) {
      clrArmed = Date.now();
      if (b) { b.dataset.old = b.textContent; b.textContent = 'متأكد؟ دوس تاني للمسح — أو نزّل نسخة الأول'; }
      setTimeout(() => { if (Date.now() - clrArmed >= 4900) { clrArmed = 0; if (b && b.dataset.old) b.textContent = b.dataset.old; } }, 5200);
      return;
    }
    clrArmed = 0;
    if (b && b.dataset.old) b.textContent = b.dataset.old;
    if (window.markChatsCleared) window.markChatsCleared();
    chats = []; newChat();
    const m = $('#setModal'); if (m) m.hidden = true;
    if (window.toastLite) toastLite('اتمسحت كل المحادثات. لو عندك نسخة نزّلتها، تقدر ترجعها من «استرجع من نسخة».');
  });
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
        let hit = !q || t.includes(q);
        // العنوان الظاهر ممكن يكون مقصوص أو مبدّل بأول سؤال، والردود بتخزّن نصها في تقرير
        // الخطوات مش في content — فالبحث بيشمل نص المحادثة كله (chatSearchText).
        if (!hit && q && r.dataset && r.dataset.id) {
          const c = (chats || []).filter(x => x && String(x.id) === String(r.dataset.id))[0];
          if (c) hit = (window.chatSearchText ? window.chatSearchText(c) : '').includes(q);
        }
        r.style.display = hit ? '' : 'none';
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
  // كان بيفتح أول محادثة في القايمة مهما كانت اللي كان فيها. بقى يفتح آخر واحدة فتحها.
  if (chats[0]) {
    let last = null;
    try { const id = localStorage.lastChat; if (id) last = chats.filter(c => c && String(c.id) === String(id))[0] || null; } catch (e) {}
    cur = last || chats[0]; render();
    // المسودة كانت بتتحفظ وترجع في المحادثة، بس خانة الكتابة كانت بتفضل فاضية بعد إعادة التحميل.
    try { const qb = document.getElementById('q'); if (qb && cur && cur.draft) { qb.value = cur.draft; qb.dispatchEvent(new Event('input')); } } catch (e) {}
    try { if (window.loadAtt && cur) window.loadAtt(cur); } catch (e) {}
  }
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

  // قايمة أوامر قديمة (TOOLS + go + closePal) اتشالت: الصفوف في الدُرج كلها متوصّلة لوحدها تحت،
  // وكانت بتنادي closePal اللي مش موجودة في أي ملف.

  const wire = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
  const shut = () => { if (window.side) try { side(false); } catch (e) {} };
  // رسالة قصيرة بدل نافذة الأوامر القديمة: بتظهر تحت وتختفي لوحدها، ومفيش أي شاشة زيادة.
  let noticeEl = null, noticeT = null;
  function notice(msg) {
    shut();
    if (!noticeEl) {
      noticeEl = document.createElement('div');
      noticeEl.id = 'noticeBox';
      noticeEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:9999;max-width:min(92vw,420px);padding:10px 14px;border-radius:14px;background:#1b1b22;border:1px solid #33333d;color:#fff;font-size:14px;line-height:1.5;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.35);pointer-events:none';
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
  const openToolRow = (id) => () => { shut(); openToolSafe(id); };
  wire('drContent', openToolRow('content'));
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

// ---- أدوات مسجلة كانت بلا مدخل في «كل المزايا» -------------------------------------------------
// ١٨ أداة شغالة (اتفحصت واحدة واحدة: تسجيلها ودالة عرضها وربطها) مكانتش بتوصلها أي زرار:
// قايمة الشاشة (ALL_FEATURES) في screens.js، فبنضيف كروتها من هنا بنفس الكلاسات والنمط
// (domh/allrows/allpill) بعد كل رسم للشاشة، وبتتفلتر مع بحث الشاشة نفسه وبتدخل عدّاد الكروت.
// الحل الأنضف على المدى الطويل: نقل نفس المجموعات دي جوه ALL_FEATURES في screens.js وحذف الجزء ده.
(function extraTools() {
  const GROUPS = [
    { g: 'الكتابة والبحث', ic: 'note', tone: 'amber', items: [
      { t: 'استوديو المحتوى', ic: 'note', tone: 'violet', tool: 'content', k: 'منشورات لينكدإن تغريدة كابشن إيميل' },
      { t: 'مساعد البحث', ic: 'web', tone: 'cyan', tool: 'research', k: 'خطة بحث موجز مصادر' },
      { t: 'إعادة الصياغة', ic: 'note', tone: 'amber', tool: 'rewriter', k: 'صياغة تحسين نص' },
      { t: 'كتابة القصص', ic: 'sparkle', tone: 'amber', tool: 'storywriter', k: 'قصة حكاية تكملة' },
    ] },
    { g: 'الدراسة', ic: 'clipboard', tone: 'violet', items: [
      { t: 'مخطط الدراسة', ic: 'clipboard', tone: 'violet', tool: 'studyplan', k: 'مذاكرة جدول مواد امتحان' },
      { t: 'خرائط ذهنية', ic: 'grid', tone: 'teal', tool: 'mindmap', k: 'خريطة ذهنية أفكار فروع' },
      { t: 'صانع الاختبارات', ic: 'clipboard', tone: 'teal', tool: 'quizmaker', k: 'أسئلة اختبار امتحان كويز' },
      { t: 'الاختبارات الآلية', ic: 'shield', tone: 'indigo', tool: 'tests', k: 'فحص ملفات المشروع أخطاء', note: 'على آخر مشروع' },
    ] },
    { g: 'حساب ويومية', ic: 'chart', tone: 'blue', items: [
      { t: 'حاسبة القسط', ic: 'chart', tone: 'blue', tool: 'loan', k: 'قرض فايدة تمويل' },
      { t: 'محوّل الوحدات', ic: 'pulse', tone: 'blue', tool: 'units', k: 'طول وزن حرارة تحويل' },
      { t: 'حساب التواريخ', ic: 'clock', tone: 'amber', tool: 'dates', k: 'فرق أيام تاريخ' },
      { t: 'التاريخ الهجري', ic: 'clock', tone: 'teal', tool: 'hijri', k: 'هجري ميلادي تحويل' },
      { t: 'حاسبة كتلة الجسم', ic: 'heart', tone: 'pink', tool: 'bmi', k: 'وزن طول صحة' },
      { t: 'استوديو الجداول', ic: 'grid', tone: 'indigo', tool: 'sheet', k: 'جدول إكسل خلايا معادلات' },
    ] },
    { g: 'المطوّر', ic: 'code', tone: 'indigo', items: [
      { t: 'مختبر API', ic: 'web', tone: 'indigo', tool: 'apitest', k: 'طلبات واجهات برمجية' },
      { t: 'معاينة المواقع', ic: 'web', tone: 'cyan', tool: 'webpreview', k: 'موقع إطار موبايل ديسكتوب' },
      { t: 'مختبر SQL', ic: 'code', tone: 'indigo', tool: 'sqlplay', k: 'قاعدة بيانات استعلام' },
    ] },
    { g: 'الصوت', ic: 'speaker', tone: 'pink', items: [
      { t: 'الكلام لنص', ic: 'voice', tone: 'pink', tool: 'speechtext', k: 'ميكروفون إملاء تسجيل صوتي' },
    ] },
  ];
  const nrm = x => String(x == null ? '' : x).toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  function bump(name) {
    try {
      const u = JSON.parse(localStorage.getItem('allFavs') || '{}') || {};
      u[name] = (u[name] || 0) + 1;
      localStorage.setItem('allFavs', JSON.stringify(u));
    } catch (e) {}
  }
  function pill(it) {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'allpill';
    c.setAttribute('data-tool', it.tool);
    const ic = document.createElement('span');
    ic.className = 'pill-ic tone-' + (it.tone || 'violet');
    ic.setAttribute('data-ic', it.ic || 'grid');
    const tx = document.createElement('span');
    tx.className = 'pill-tx';
    const b = document.createElement('b');
    b.textContent = it.t;
    tx.appendChild(b);
    if (it.note) { const sm = document.createElement('small'); sm.textContent = it.note; tx.appendChild(sm); c.classList.add('has-note'); }
    const go = document.createElement('i');
    go.className = 'pill-go';
    go.textContent = '‹';
    c.appendChild(ic); c.appendChild(tx); c.appendChild(go);
    c.onclick = function () {
      if (c.getAttribute('aria-busy') === 'true') return;
      c.setAttribute('aria-busy', 'true');
      c.classList.add('card-loading');
      setTimeout(function () { c.removeAttribute('aria-busy'); c.classList.remove('card-loading'); }, 4000);
      try { if (window.side) side(false); } catch (e) {}
      bump(it.t);
      if (window.openToolSafe) return window.openToolSafe(it.tool);
      if (window.openTool) return window.openTool(it.tool);
    };
    return c;
  }
  function inject() {
    const box = document.getElementById('allBody');
    if (!box) return false;
    const wrap = box.firstElementChild;
    if (!wrap || wrap.querySelector('[data-extra-tools]')) return true;
    // وضع «المفضلة» بيعرض الأكثر استخدامًا بس؛ الكروت دي بتتسجل في نفس عدّاد الاستخدام
    // أول ما تتفتح، فمفيش داعي نزحم الوضع ده بمجموعات كاملة.
    if (document.querySelector('.allnav [data-n="fav"].on')) return true;
    const q = document.getElementById('allQ');
    const f = nrm(q ? q.value : '');
    const art = wrap.querySelector('.allart');
    let added = 0;
    GROUPS.forEach(function (grp) {
      const items = grp.items.filter(function (it) {
        // الكروت اللي محمد طلب شيلها (١٨ ديسمبر): نفس قايمة tools.js، مش بتترسم هنا كمان.
        if (window.__removedTools && it && it.tool && window.__removedTools.has(it.tool)) return false;
        if (!f) return true;
        const hay = nrm(it.t + ' ' + it.tool + ' ' + (it.k || ''));
        return f.split(' ').every(function (w) { return hay.indexOf(w.replace(/^ال/, '')) >= 0 || hay.indexOf(w) >= 0; });
      });
      if (!items.length) return;
      const h = document.createElement('div');
      h.className = 'domh';
      h.setAttribute('data-extra-tools', '1');
      const di = document.createElement('span');
      di.className = 'domic tone-' + (grp.tone || 'violet');
      di.setAttribute('data-ic', grp.ic || 'grid');
      const hb = document.createElement('b');
      hb.textContent = grp.g;
      h.appendChild(di); h.appendChild(hb);
      const rows = document.createElement('div');
      rows.className = 'allrows';
      rows.setAttribute('data-extra-tools', '1');
      items.forEach(function (it) { rows.appendChild(pill(it)); added++; });
      if (art) { wrap.insertBefore(h, art); wrap.insertBefore(rows, art); }
      else { wrap.appendChild(h); wrap.appendChild(rows); }
    });
    if (!added) return true;
    // بحث الشاشة ممكن يكون قال «مفيش أداة بالاسم ده» قبل ما كروتنا توصل.
    wrap.querySelectorAll(':scope > .hint').forEach(function (n) {
      if (n.textContent.indexOf('مفيش أداة بالاسم ده') >= 0) n.remove();
    });
    if (window.fillIcons) window.fillIcons(wrap);
    // العدّاد اتحسب قبل ما الكروت دي توصل؛ نعيد حسابه بنفس صيغة الشاشة من الكروت المرسومة فعلًا.
    const cnt = document.getElementById('allCount');
    if (cnt) {
      const pills = wrap.querySelectorAll('.allrows > *').length;
      const grps = wrap.querySelectorAll('.domh').length;
      cnt.textContent = f ? pills + ' من ' + pills + ' كارت' : pills + ' كارت في ' + grps + ' أقسام';
    }
    return true;
  }
  if (!window.MutationObserver) return;
  let queued = false;
  const kick = function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; try { inject(); } catch (e) {} });
  };
  // شاشة «كل المزايا» بتتبني في screens.js اللي بيتحمّل كسولًا، فبنراقب الصفحة لحد ما تظهر
  // وبعدها بنراقب جسم الشاشة نفسه (كل رسم/بحث/تبديل وضع بيبدّل محتواه).
  const boot = new MutationObserver(function () {
    const box = document.getElementById('allBody');
    if (!box) return;
    boot.disconnect();
    new MutationObserver(kick).observe(box, { childList: true, subtree: true });
    kick();
  });
  boot.observe(document.documentElement, { childList: true, subtree: true });
  kick();
})();
