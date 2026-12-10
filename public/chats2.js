// Conversation organisation: pin, folders, search, rename, archive, share, a chat summary, a
// temporary chat that is never stored, and "continue where I stopped". Builds only on the drawer's
// existing row and modal patterns, so the drawer looks the same; each action is real.
(function () {
  try {
    const $ = s => document.querySelector(s);
    const A = () => window.App;
    const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    const store = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch {} };
    const load = (k, d) => { try { return JSON.parse(localStorage[k] || 'null') || d; } catch { return d; } };
    const folders = () => load('folders', []);
    const q = () => String((document.getElementById('drSearch') || {}).value || '').trim();

    // ---------- modal ----------
    function modal(id, title) {
      let m = document.getElementById(id);
      if (m) { m.remove(); }
      m = el('div', 'modal'); m.id = id;
      const box = el('div', 'modal-box');
      const head = el('div', 'modal-head');
      const b = el('b', '', title);
      const x = el('button', 'icon', '✕'); x.type = 'button'; x.onclick = () => m.remove();
      head.append(b, x); box.append(head); m.append(box);
      m.onclick = e => { if (e.target === m) m.remove(); };
      document.body.append(m);
      return { m, box };
    }
    const row = (label, fn, danger) => { const b = el('button', 'ghost' + (danger ? ' danger' : ''), label); b.type = 'button'; b.onclick = fn; return b; };

    function toast(t) {
      let n = document.getElementById('featToast');
      if (!n) { n = el('div', 'vstat'); n.id = 'featToast'; const w = $('.composer-wrap'); if (!w) return; w.prepend(n); }
      n.textContent = t; n.classList.add('show'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('show'), 1900);
    }

    // ---------- list ----------
    function matches(c, needle) {
      if (!needle) return true;
      // نفس نص البحث اللي في الدُرج: العنوان + الرسايل + تقرير الخطوات والمصادر، مع تطبيع عربي.
      const hay = window.chatSearchText ? window.chatSearchText(c) : String(c.title || '').toLowerCase();
      const n = window.arNorm ? window.arNorm(needle) : String(needle).toLowerCase();
      return hay.indexOf(n) >= 0;
    }
    // سطر واحد تحت العنوان بيوضّح فين الكلمة اتلاقت، مقصوص حواليها، والكلمة نفسها ملوّنة.
    function snipEl(c) {
      const needleRaw = q(); if (!needleRaw) return null;
      const nrm = window.arNorm ? window.arNorm : function (x) { return String(x == null ? '' : x).toLowerCase(); };
      const needle = nrm(needleRaw); if (!needle) return null;
      const ms = (c && c.msgs) || [];
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i]; if (!m || !m.content) continue;
        const t = String(m.content).replace(/```[\s\S]*?```/g, ' كود ').replace(/\s+/g, ' ').trim();
        if (!t) continue;
        const at = nrm(t).indexOf(needle);
        if (at < 0) continue;
        const st = Math.max(0, at - 22);
        const en = Math.min(t.length, at + needle.length + 34);
        const sn = el('span', 'snip');
        sn.append(document.createTextNode((st > 0 ? '…' : '') + t.slice(st, at)));
        const mk = el('mark', 'snipmark');
        mk.textContent = t.slice(at, at + needle.length);
        sn.append(mk);
        sn.append(document.createTextNode(t.slice(at + needle.length, en) + (en < t.length ? '…' : '')));
        return sn;
      }
      return null;
    }
    // الحذف كان نهائي على طول. بقى فيه ٧ ثواني «تراجع» — وبيتشال كمان من قايمة المحذوفات
    // عشان المزامنة متمسحهوش تاني بعد ما المستخدم يرجّعه.
    let undoEl = null, undoTimer = null;
    function delChat(c) {
      const a = A();
      const list = a.chats().slice();
      const idx = list.indexOf(c);
      if (window.markChatDeleted) window.markChatDeleted(c.id);
      a.setChats(list.filter(x => x !== c));
      if (a.cur() === c) { const n = a.chats()[0]; if (n) a.openChat(n); else a.newChat(); } else { a.save(); a.render(); }
      try { if (undoEl) undoEl.remove(); } catch (e) {}
      try { clearTimeout(undoTimer); } catch (e) {}
      try {
        const el2 = document.createElement('div');
        el2.id = 'undoDel'; el2.setAttribute('role', 'status');
        el2.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:2147483000;background:#221a3a;color:#EDE9FE;border:1px solid rgba(167,139,250,.45);border-radius:12px;padding:10px 12px;font:14px/1.6 system-ui,sans-serif;direction:rtl;display:flex;align-items:center;gap:10px;justify-content:space-between;box-shadow:0 10px 28px rgba(0,0,0,.45)';
        const sp = document.createElement('span');
        sp.textContent = 'اتحذفت «' + String(c.title || 'محادثة').slice(0, 28) + '»';
        sp.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        const ub = document.createElement('button');
        ub.type = 'button'; ub.textContent = 'تراجع';
        ub.style.cssText = 'background:#7c5cff;color:#fff;border:0;border-radius:9px;padding:6px 14px;font:inherit;font-weight:600;cursor:pointer;flex:0 0 auto';
        ub.onclick = () => {
          try {
            if (window.unmarkChatDeleted) window.unmarkChatDeleted(c.id);
            const now = a.chats().slice();
            now.splice(Math.max(0, Math.min(idx, now.length)), 0, c);
            a.setChats(now); a.openChat(c);
          } catch (e) {}
          try { el2.remove(); } catch (e) {}
        };
        el2.append(sp, ub); document.body.append(el2);
        undoEl = el2;
        undoTimer = setTimeout(() => { try { el2.remove(); } catch (e) {} undoEl = null; }, 7000);
      } catch (e) {}
    }
    function itemEl(c, cur) {
      const d = el('div', 'item' + (c === cur ? ' on' : '') + (c.arch ? ' arch' : ''));
      // المعرّف على الصف عشان البحث في الدُرج يقدر يوصل لجسم المحادثة مش العنوان بس.
      try { d.dataset.id = String(c.id || ''); } catch (e) {}
      const t0 = String(c.title || '').trim();
      const dflt = !t0 || /^محادثة( جديدة|\s*\d+)?$/.test(t0);
      const first = (c.msgs || []).find(m => m.role === 'user' && m.content);
      const label = (!dflt && t0) || (first && String(first.content).replace(/\s+/g, ' ').trim().slice(0, 40)) || t0 || 'محادثة جديدة';
      d.innerHTML = '<span class="it-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.9-.9L3 21l1.9-4.6A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4Z"/></svg></span>' +
        '<button type="button" class="t" title="' + A().esc(label) + '">' + (c.pin ? '<i data-ic="pin"></i> ' : '') + A().esc(label) + '</button><span class="w">' + A().esc(A().whenLabel(A().chatAt(c))) + '</span>' +
        '<button class="more" title="خيارات" aria-label="خيارات">⋯</button><button class="del" title="حذف" aria-label="حذف"><i data-ic="trash"></i></button>';
      d.onclick = e => { if (e.target.closest('button')) return; A().openChat(c); };
      // The title itself is a button now: an archived chat used to be plain text, so the only way in
      // was to restore it first. The row also takes keyboard focus and opens with Enter or Space.
      d.querySelector('.t').onclick = e => { e.stopPropagation(); A().openChat(c); };
      d.tabIndex = 0; d.setAttribute('role', 'group'); d.setAttribute('aria-label', label);
      d.onkeydown = e => { if (e.target !== d) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); A().openChat(c); } };
      d.querySelector('.del').onclick = e => {
        e.stopPropagation();
        // نفس مشكلة النوافذ: confirm() بيتجاهله بعض المتصفحات فالزرار يبقى ميت. خطوتين على الزرار.
        const db = e.currentTarget;
        if (db.dataset.armed !== '1') {
          db.dataset.orig = db.innerHTML;
          db.dataset.armed = '1'; db.textContent = 'متأكد؟'; db.title = 'دوس تاني عشان تتحذف نهائيًا';
          setTimeout(() => { try { if (db.isConnected) { db.dataset.armed = ''; db.innerHTML = db.dataset.orig || ''; db.title = 'حذف'; } } catch (err) {} }, 5000);
          return;
        }
        delChat(c);
      };
      d.querySelector('.more').onclick = e => { e.stopPropagation(); menu(c); };
      // لما فيه بحث: سطر واحد يوضّح مكان الكلمة، عشان ميفتحش تلات محادثات عشان يلاقي اللي يقصده.
      try { const sn = snipEl(c); if (sn) { sn.setAttribute('aria-hidden', 'true'); d.append(sn); } } catch (e) {}
      return d;
    }
    function section(title, extra) {
      const h = el('div', 'dr-sec'); const s = el('span', '', title); h.append(s);
      if (extra) h.append(extra);
      return h;
    }
    function renderList() {
      const list = document.getElementById('list'); if (!list) return;
      const a = A(); if (!a) return;
      const cur = a.cur(), needle = q().toLowerCase();
      // الترتيب كان بترتيب الإنشاء: المحادثة اللي بتتكلم فيها دلوقتي تفضل مدفونة تحت محادثات
      // قديمة. بقى بترتيب آخر استخدام، زي الشاشة الرئيسية.
      const all = a.chats().filter(c => c && (c.msgs || []).length && matches(c, needle)).slice().sort((x, y) => a.chatAt(y) - a.chatAt(x));
      const pinned = all.filter(c => c.pin && !c.arch);
      const rest = all.filter(c => !c.pin && !c.arch);
      const arch = all.filter(c => c.arch);
      const fnames = folders();
      list.innerHTML = '';
      const addAll = (arr) => arr.forEach(c => list.append(itemEl(c, cur)));
      if (pinned.length) { list.append(section('مثبتة')); addAll(pinned); }
      if (fnames.length) {
        const noFolder = rest.filter(c => !c.folder || fnames.indexOf(c.folder) < 0);
        fnames.forEach(f => {
          const inF = rest.filter(c => c.folder === f);
          if (!inF.length) return;
          list.append(section('مجلد · ' + f)); addAll(inF);
        });
        if (noFolder.length) { list.append(section(pinned.length ? 'باقي المحادثات' : 'محادثاتك')); addAll(noFolder); }
      } else {
        list.append(section(pinned.length ? 'باقي المحادثات' : 'محادثاتك'));
        addAll(rest);
      }
      if (!all.length) {
        // A blank list looked like the chats had been deleted. One heading, not two: the section
        // above already says «محادثاتك», so an empty drawer used to show the title twice.
        const e = el('div', 'dr-empty', needle ? 'مفيش محادثة بالاسم ده. جرّب كلمة تانية.' : 'لسه مفيش محادثات. ابدأ محادثة جديدة.');
        list.append(e);
        return;
      }
      if (arch.length) {
        const b = el('button', 'dr-item dr-more', 'الأرشيف (' + arch.length + ')');
        b.type = 'button'; b.onclick = () => { list.querySelectorAll('.arch').forEach(n => n.hidden = !n.hidden); };
        list.append(b);
        arch.forEach(c => { const n = itemEl(c, cur); n.hidden = true; list.append(n); });
      }
      if (!all.length) list.innerHTML = '<p class="hint" style="padding:8px 12px">' + (needle ? 'مفيش نتائج للبحث ده.' : 'لسه مفيش محادثات.') + '</p>';
      // القسم اللي فيه العدد بقى هو نفسه اللي بيترسم هنا: كان في عنوان ثابت في الصفحة
      // وعنوان تاني بيترسم من الكود، فكان «محادثاتك» بيظهر مرتين فوق بعض.
      if (window.fillIcons) window.fillIcons(list);
      let cnt = document.getElementById('drCount');
      if (!cnt) { const first = list.querySelector('.dr-sec'); if (first) { cnt = document.createElement('b'); cnt.id = 'drCount'; cnt.hidden = true; first.append(cnt); } }
      if (cnt) { cnt.hidden = !all.length; cnt.textContent = String(all.length); }
    }

    // ---------- per-chat menu ----------
    function menu(c) {
      const { box } = modal('chatMenu', 'خيارات المحادثة');
      box.append(
        row(c.pin ? 'إلغاء التثبيت' : 'تثبيت المحادثة', () => { c.pin = !c.pin; A().save(); A().render(); document.getElementById('chatMenu').remove(); }),
        row('✏️ إعادة تسمية', () => rename(c)),
        row('نقل إلى مجلد', () => pickFolder(c)),
        row(c.arch ? 'رجّع من الأرشيف' : 'أرشفة', () => { c.arch = !c.arch; A().save(); A().render(); document.getElementById('chatMenu').remove(); }),
        row('⬇️ تصدير المحادثة (ملف نصي)', () => exportChat(c)),
        row('مشاركة المحادثة', () => shareChat(c)),
        row('ملخص المحادثة', () => summarize(c)),
        row('▶️ كمّل من حيث وقفت', () => recap(c)),
        row('حذف المحادثة', function () {
          // confirm() بيتجاهله بعض المتصفحات ووضع التصفح الآلي، فالزرار كان بيبقى ميت تمامًا.
          // خطوتين على نفس الصف: أول ضغطة بتحوّله لسؤال، والتانية بتحذف فعلاً.
          const self = this;
          if (!self || !self.dataset || !self.dataset.armed) {
            if (self && self.dataset) { self.dataset.armed = '1'; self.dataset.old = self.textContent; self.textContent = 'متأكد؟ دوس تاني عشان تتحذف نهائيًا'; }
            setTimeout(function () { if (self && self.dataset && self.dataset.armed) { self.dataset.armed = ''; if (self.dataset.old) self.textContent = self.dataset.old; } }, 5000);
            return;
          }
          if (self.dataset.old) self.textContent = self.dataset.old;
          self.dataset.armed = '';
           delChat(c); document.getElementById('chatMenu').remove(); }, true),
      );
    }
    function rename(c) {
      const { box } = modal('renChat', 'إعادة تسمية');
      const inp = el('input'); inp.value = c.title || ''; inp.maxLength = 60;
      inp.style.cssText = 'width:100%;background:var(--panel2);border:1px solid var(--line);border-radius:var(--r-sm);color:var(--text);padding:10px;font:inherit;margin:8px 0';
      const save = el('button', 'btn-new', 'حفظ'); save.type = 'button';
      save.onclick = () => { const v = inp.value.trim(); if (v) { c.title = v; A().save(); A().render(); } document.getElementById('renChat').remove(); };
      box.append(inp, save);
      document.getElementById('chatMenu').remove();
    }
    function pickFolder(c) {
      const { box } = modal('foldChat', 'نقل إلى مجلد');
      folders().forEach(f => box.append(row('مجلد · ' + f, () => { c.folder = f; A().save(); A().render(); document.getElementById('foldChat').remove(); })));
      const inp = el('input'); inp.placeholder = 'اسم مجلد جديد'; inp.maxLength = 30;
      inp.style.cssText = 'width:100%;background:var(--panel2);border:1px solid var(--line);border-radius:var(--r-sm);color:var(--text);padding:10px;font:inherit;margin:8px 0';
      const add = el('button', 'btn-new', 'أنشئ وانقل'); add.type = 'button';
      add.onclick = () => {
        const v = inp.value.trim(); if (!v) return;
        const f = folders(); if (f.indexOf(v) < 0) f.push(v); store('folders', f);
        c.folder = v; A().save(); A().render(); document.getElementById('foldChat').remove();
      };
      box.append(inp, add);
      if (c.folder) box.append(row('بدون مجلد', () => { c.folder = ''; A().save(); A().render(); document.getElementById('foldChat').remove(); }));
      // إعادة تسمية المجلد: كانت ناقصة — كان ينفع تنشئ مجلد وتحذفه بس مش تغيّر اسمه.
      if (c.folder) box.append(row('✏️ إعادة تسمية المجلد', () => {
        const oldName = c.folder;
        const { box: b2 } = modal('renFold', 'إعادة تسمية المجلد');
        const inp2 = el('input'); inp2.value = oldName; inp2.maxLength = 30;
        inp2.style.cssText = 'width:100%;background:var(--panel2);border:1px solid var(--line);border-radius:var(--r-sm);color:var(--text);padding:10px;font:inherit;margin:8px 0';
        const sv = el('button', 'btn-new', 'حفظ'); sv.type = 'button';
        sv.onclick = () => {
          const v = inp2.value.trim();
          if (v && v !== oldName) {
            const f = folders(); const i = f.indexOf(oldName); if (i >= 0) f[i] = v; else f.push(v);
            store('folders', f);
            A().chats().forEach(x => { if (x.folder === oldName) x.folder = v; });
            A().save(); A().render();
          }
          document.getElementById('renFold').remove();
        };
        b2.append(inp2, sv);
        document.getElementById('foldChat').remove();
      }));
      const del = row('حذف مجلد (المحادثات تفضل)', () => {
        const f = folders(); const i = f.indexOf(c.folder); if (i >= 0) f.splice(i, 1); store('folders', f);
        A().chats().forEach(x => { if (x.folder === c.folder) x.folder = ''; });
        A().save(); A().render(); document.getElementById('foldChat').remove();
      }, true);
      if (c.folder) box.append(del);
      document.getElementById('chatMenu').remove();
    }
    function chatText(c) {
      return (c.msgs || []).map(m => (m.role === 'user' ? 'أنا: ' : 'المساعد: ') + String(m.content || '')).join('\n\n');
    }
    function exportChat(c) {
      // Share needs navigator.share (phones) or clipboard permission; a plain file download works
      // everywhere, so the text of a conversation can always be taken out of the app.
      try {
        const text = String(c.title || 'محادثة') + '\n\n' + chatText(c);
        const name = (String(c.title || 'محادثة').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40) || 'محادثة') + '.txt';
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = name; a.style.display = 'none';
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 3000);
        toast('اتصدّرت المحادثة');
      } catch (e) { toast('تعذر التصدير'); }
      const m = document.getElementById('chatMenu'); if (m) m.remove();
    }
    async function shareChat(c) {
      const text = String(c.title || 'محادثة') + '\n\n' + chatText(c);
      if (navigator.share) { try { await navigator.share({ text }); document.getElementById('chatMenu').remove(); return; } catch {} }
      try { await navigator.clipboard.writeText(text); toast('اتنسخت المحادثة'); } catch { toast('تعذر النسخ'); }
      document.getElementById('chatMenu').remove();
    }

    // ---------- model-backed: summary / recap / temporary ----------
    async function streamInto(c, payload, at, failMsg) {
      const a = A();
      const msg = { role: 'assistant', content: '', summary: true, pending: true };
      c.msgs.splice(at, 0, msg); a.setCur(c); a.render();
      try {
        const res = await fetch('/api/reply', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) }, body: JSON.stringify(payload) });
        const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
        const paint = () => { const row = document.querySelector('#msgs .row[data-i="' + at + '"] .md'); if (row) row.innerHTML = a.md(msg.content); };
        while (true) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue; let o; try { o = JSON.parse(line); } catch { continue; } if (o.t === 'd') { msg.content += o.v; paint(); } } }
        if (!msg.content) msg.content = failMsg || 'تعذر تنفيذ الطلب دلوقتي، جرب تاني.';
      } catch { msg.content = msg.content || 'تعذر الاتصال، جرب تاني.'; }
      msg.pending = false; a.save(); a.render();
    }
    function history(c) { return (c.msgs || []).filter(m => m && m.content && !m.summary).slice(-20).map(m => ({ role: m.role, content: String(m.content).slice(0, 1200) })); }
    function summarize(c) {
      document.getElementById('chatMenu').remove();
      A().openChat(c);
      streamInto(c, { mode: 'summarize', history: history(c), question: '', answer: '' }, 0, 'تعذر توليد ملخص المحادثة دلوقتي، جرب تاني من «خيارات».');
      toast('بعمل ملخص…');
    }
    function recap(c) {
      document.getElementById('chatMenu').remove();
      A().openChat(c);
      streamInto(c, { mode: 'recap', history: history(c), question: '', answer: '' }, c.msgs.length, 'تعذر استكمال المحادثة من آخر نقطة، جرب تاني من «خيارات».');
      toast('بسترجع السياق…');
    }
    function tempChat() {
      const a = A();
      try { if (window.__drClearSearch) window.__drClearSearch(); } catch (e) {}
      const c = { id: Date.now(), title: 'محادثة مؤقتة', msgs: [], temp: true, at: Date.now() };
      a.setChats([c, ...a.chats()]); a.openChat(c);
      // No toast here: the banner inside the conversation already says it once.
    }

    // ---------- mount ----------
    function mount() {
      const a = A(); if (!a) return;
      const list = document.getElementById('list'); if (!list) return;
      if (!list.dataset.owned) {
        list.dataset.owned = '1';
        const search = document.getElementById('drSearch');
        if (search) search.addEventListener('input', () => { try { renderList(); } catch {} try { if (!q()) window.__findJump = ''; } catch (e) {} });
        // فتح محادثة من نتيجة بحث لازم ينزّل على الرسالة اللي فيها الكلمة، مش على آخر المحادثة.
        list.addEventListener('click', () => { try { const v = q(); if (v) window.__findJump = v; } catch (e) {} }, true);
        // على الموبايل مسح كلمة البحث كان محتاج تحدد النص وتمسحه حرف حرف. بقى فيه ✕ واحد.
        window.__drClearSearch = () => { try { const sc = document.getElementById('drSearch'); if (sc) { sc.value = ''; sc.dispatchEvent(new Event('input')); } window.__findJump = ''; } catch (e) {} };
        try {
          const wrap = search && search.parentNode;
          if (wrap && !document.getElementById('drClear')) {
            const cb = document.createElement('button');
            cb.id = 'drClear'; cb.type = 'button'; cb.setAttribute('aria-label', 'امسح البحث'); cb.title = 'امسح البحث';
            cb.textContent = '✕';
            cb.style.cssText = 'background:none;border:0;color:inherit;font:inherit;font-size:15px;padding:0 8px;cursor:pointer;opacity:.75;display:none';
            cb.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); window.__drClearSearch(); try { search.focus(); } catch (e) {} };
            wrap.append(cb);
            const sync = () => { cb.style.display = search.value ? 'block' : 'none'; };
            search.addEventListener('input', sync); sync();
            search._drSync = sync;
          }
        } catch (e) {}
        // Esc: يقفل قائمة خيارات المحادثة الأول، وبعدها الدُرج نفسه.
        document.addEventListener('keydown', ev => {
          if (ev.key !== 'Escape') return;
          try { const m = document.getElementById('chatMenu'); if (m) { m.remove(); ev.preventDefault(); return; } } catch (e) {}
          try { const sd = document.getElementById('side'); if (sd && sd.classList.contains('open')) { a.side(false); ev.preventDefault(); } } catch (e) {}
        });
        const nav = document.querySelector('.dr-menu');
        if (nav && !document.getElementById('tempChatBtn')) {
          const b = el('button', 'dr-item', ''); b.id = 'tempChatBtn'; b.type = 'button';
          b.innerHTML = '<i data-ic="chat"></i><span>محادثة مؤقتة</span>';
          const anchor = document.getElementById('drHist');
          if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(b, anchor.nextSibling); else nav.append(b);
          b.onclick = () => { tempChat(); a.side(false); };
        }
      }
      renderList();
      // a temporary chat says so, right at the top of the conversation
      const cur = a.cur();
      let banner = document.getElementById('tempBanner');
      if (cur && cur.temp) {
        if (!banner) { banner = el('div', 'vstat show'); banner.id = 'tempBanner'; const sc = document.getElementById('scroll'); if (sc) sc.prepend(banner); }
        banner.textContent = '⏳ محادثة مؤقتة — مش بتتحفظ ومش بتستخدم كذاكرة.';
      } else if (banner) banner.remove();
    }

    const prev = window.afterRender;
    window.afterRender = function () {
      try { if (prev) prev(); } catch {}
      try { mount(); } catch (e) { try { console.warn('chats2', e); } catch {} }
    };
    window.Chats2 = { renderList, menu, summarize, tempChat };
    const boot = () => { try { mount(); } catch {} };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 60);
    setTimeout(boot, 1300);
  } catch (e) { try { console.warn('chats2', e); } catch {} }
})();
