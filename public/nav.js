// Drawer, mascot, suggestion chips and small modals. Every item calls a real existing feature.
(function () {
  const $ = s => document.querySelector(s);
  const MASCOT = '<svg viewBox="0 0 240 230" width="100%" height="100%" aria-hidden="true"><defs>' +
    '<radialGradient id="mg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#4f7bff" stop-opacity=".55"/><stop offset="1" stop-color="#4f7bff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="mh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9c8f5"/></linearGradient>' +
    '<linearGradient id="mv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b2150"/><stop offset="1" stop-color="#0a0d2a"/></linearGradient></defs>' +
    '<circle cx="120" cy="105" r="100" fill="url(#mg)"/><ellipse cx="120" cy="105" rx="104" ry="40" fill="none" stroke="#6f8cff" stroke-opacity=".35" transform="rotate(-18 120 105)"/>' +
    '<line x1="120" y1="26" x2="120" y2="42" stroke="#b9c8f5" stroke-width="4"/><circle cx="120" cy="22" r="6" fill="#38d6ff"/>' +
    '<rect x="62" y="70" width="14" height="42" rx="7" fill="#6f8cff"/><rect x="164" y="70" width="14" height="42" rx="7" fill="#6f8cff"/>' +
    '<rect x="72" y="42" width="96" height="86" rx="34" fill="url(#mh)"/><rect x="82" y="58" width="76" height="52" rx="24" fill="url(#mv)"/>' +
    '<ellipse cx="104" cy="82" rx="8" ry="10" fill="#38e1ff"/><ellipse cx="136" cy="82" rx="8" ry="10" fill="#38e1ff"/>' +
    '<path d="M108 98q12 9 24 0" fill="none" stroke="#38e1ff" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M70 96q-6 26 22 32" fill="none" stroke="#6f8cff" stroke-width="4" stroke-linecap="round"/><circle cx="94" cy="129" r="5" fill="#38d6ff"/>' +
    '<rect x="86" y="132" width="68" height="62" rx="26" fill="url(#mh)"/><circle cx="120" cy="160" r="9" fill="#6f8cff"/>' +
    '<rect x="150" y="128" width="16" height="48" rx="8" fill="#e8efff" transform="rotate(25 158 150)"/><circle cx="178" cy="118" r="9" fill="#e8efff"/><rect x="174" y="92" width="9" height="30" rx="4.500" fill="#e8efff"/></svg>';
  const m = $('.mascot'); if (m) m.innerHTML = MASCOT;

  // suggestion chips (real prompts)
  const ch = $('#chips');
  if (ch) {
    ch.innerHTML = '';
    [['✦', 'اكتب لي مقالاً عن الذكاء الاصطناعي', 'send'], ['🖼', 'أنشئ صورة لمشهد طبيعي', 'send'], ['🔍', 'ابحث عن معلومات دقيقة', 'web'], ['</>', 'ساعدني في البرمجة', 'send']].forEach(([ic, t, mode]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
      b.innerHTML = '<i>' + ic.replace('<', '&lt;').replace('>', '&gt;') + '</i><span></span>'; b.querySelector('span').textContent = t;
      b.onclick = () => {
        if (mode === 'web') { if (!$('#web').classList.contains('on')) $('#web').click(); $('#q').value = 'ابحث عن: '; $('#q').focus(); return; }
        $('#q').value = t; $('#f').requestSubmit ? $('#f').requestSubmit() : $('#send').click();
      };
      ch.append(b);
    });
  }

  const close = () => { if (window.side) side(false); };
  const act = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  const setActive = el => { document.querySelectorAll('.dr-item').forEach(x => x.classList.toggle('on', x === el)); };
  act('#drClose', close);
  act('#new', () => setActive($('#new')));
  act('#drHist', () => { $('#list').classList.toggle('open'); });
  act('#drAgent', () => { $('#mAgent').click(); close(); });
  act('#drImg', () => { if (window.showView) { showView('img'); return; } close(); if (!$('#img').classList.contains('on')) $('#img').click(); $('#q').placeholder = 'صف الصورة التي تريد إنشاءها...'; $('#q').focus(); });
  act('#drWeb', () => { close(); if (!$('#web').classList.contains('on')) $('#web').click(); $('#q').focus(); });
  act('#drFile', () => { close(); $('#file').click(); });
  act('#drCode', () => { close(); $('#mChat').click(); $('#q').value = 'اكتب لي كود بايثون يطبع الأرقام من 1 إلى 10 ثم شغّله'; $('#q').focus(); });
  act('#drVoice', () => { close(); $('#mic').click(); });
  const open = id => { close(); $(id).hidden = false; };
  act('#drSet', () => open('#setModal')); act('#drHelp', () => open('#helpModal')); act('#drAbout', () => open('#aboutModal'));
  document.querySelectorAll('.modal .mclose').forEach(b => b.onclick = () => b.closest('.modal').hidden = true);
  ['#setModal', '#helpModal', '#aboutModal'].forEach(id => { const e = $(id); e.onclick = ev => { if (ev.target === e) e.hidden = true; }; });
  act('#clrChats', () => { if (confirm('مسح كل المحادثات؟')) { chats = []; newChat(); $('#setModal').hidden = true; } });
  // placeholder reset when image mode is turned off
  act('#img', () => setTimeout(() => { $('#q').placeholder = $('#img').classList.contains('on') ? 'صف الصورة التي تريد إنشاءها...' : 'اسأل أي حاجة...'; }, 50));
  $('#menu').onclick = () => side(true);
  // always open on the robot home (a fresh empty chat); old chats stay in the drawer
  if (chats[0] && chats[0].msgs && chats[0].msgs.length) newChat(); else if (chats[0]) { cur = chats[0]; render(); }
})();
