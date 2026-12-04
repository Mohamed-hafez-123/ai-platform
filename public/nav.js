// Drawer, mascot, suggestion chips and small modals. Every item calls a real existing feature.
(function () {
  const $ = s => document.querySelector(s);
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
