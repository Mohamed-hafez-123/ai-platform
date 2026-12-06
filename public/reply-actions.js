// Buttons under every answer: copy, listen, regenerate, like/dislike, simplify, more detail, example,
// shorter, step by step, easier, continue, follow-up suggestions, share, save as file, remember,
// and edit-the-question. Every button calls /api/reply (or the clipboard/share API) and shows its
// real result; nothing here is decorative. Loaded after app.js, wrapped so a failure cannot stop chat.
(function () {
  try {
    const app = () => window.App;
    const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
    const busyModes = new Set();

    const prefs = () => (window.prefsGet ? window.prefsGet() : {});

    function questionFor(cur, i) {
      for (let k = i; k >= 0; k--) { const m = cur.msgs[k]; if (m && m.role === 'user' && m.content) return String(m.content); }
      return '';
    }
    function historyFor(cur, i) {
      return (cur.msgs || []).slice(0, i + 1).filter(m => m && m.content && !m.img).map(m => ({ role: m.role, content: String(m.content).slice(0, 1500) })).slice(-10);
    }
    function toast(t) {
      let n = document.getElementById('featToast');
      if (!n) { n = el('div', 'vstat'); n.id = 'featToast'; document.querySelector('.composer-wrap').prepend(n); }
      n.textContent = t; n.classList.add('show'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('show'), 1800);
    }
    async function copy(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch {
        try { const ta = el('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch { return false; }
      }
    }

    // ---- streaming call to /api/reply --------------------------------------------------------
    async function runReply(mode, opts) {
      const a = app(); if (!a) return;
      const cur = a.cur(); if (!cur) return;
      if (busyModes.size) return;
      const { index, question, answer } = opts;
      let target, at;
      if (mode === 'regen') {
        target = cur.msgs[index]; at = index;
        if (!target) return;
        target.content = ''; target.failed = false; target.sources = [];
      } else {
        target = { role: 'assistant', content: '', mode, at: Date.now() };
        at = index + 1;
        cur.msgs.splice(at, 0, target);
      }
      target.pending = true;
      a.render();
      busyModes.add(mode);
      const p = prefs();
      const body = {
        mode, question, answer,
        history: historyFor(cur, index),
        persona: p.persona || '', style: p.style || '', focus: p.mode === 'focus',
      };
      try {
        const res = await fetch(window.apiUrl ? window.apiUrl('/api/reply') : '/api/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) },
          body: JSON.stringify(body),
        });
        if (!res.ok || /^application\/json/.test(res.headers.get('content-type') || '')) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.reply || j.error || 'تعذر تنفيذ الطلب دلوقتي.');
        }
        const rd = res.body.getReader(), dec = new TextDecoder();
        let buf = '', err = '';
        const paint = () => {
          const row = document.querySelector('#msgs .row[data-i="' + at + '"]');
          const box = row && row.querySelector('.md');
          if (box) box.innerHTML = a.md(target.content);
          const s = document.getElementById('scroll'); if (s) s.scrollTop = s.scrollHeight;
        };
        while (true) {
          const { done, value } = await rd.read(); if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue;
            let o; try { o = JSON.parse(line); } catch { continue; }
            if (o.t === 'd') { target.content += o.v; paint(); } else if (o.t === 'err') err = o.v;
          }
        }
        if (!target.content) { target.content = err || 'تعذر تنفيذ الطلب دلوقتي، جرب تاني.'; target.failed = true; }
      } catch (e) {
        target.content = target.content || (String(e.message || e) || 'تعذر تنفيذ الطلب دلوقتي، جرب تاني.');
        if (!target.content.trim()) target.content = 'تعذر تنفيذ الطلب دلوقتي، جرب تاني.';
        target.failed = true;
      }
      target.pending = false;
      busyModes.delete(mode);
      if (mode === 'suggest') parseSuggestions(target);
      if (mode === 'tasks') parseTasks(target);
      if (mode === 'memory') parseMemory(target);
      a.save(); a.render();
    }

    const lines = t => String(t || '').split('\n').map(x => x.replace(/^\s*[-*•\d.)]+\s*/, '').trim()).filter(x => x && !/^(لا يوجد|لا توجد)$/.test(x));
    function parseSuggestions(m) { const l = lines(m.content).filter(x => x.length < 90).slice(0, 3); if (l.length) { m.follow = l; m.content = ''; } else { m.content = m.content || 'مفيش اقتراحات دلوقتي.'; } }
    function parseTasks(m) { const l = lines(m.content).slice(0, 12); if (l.length && l[0] !== 'لا يوجد') { m.tasks = l.map(t => ({ t, done: false })); m.content = ''; } }
    function parseMemory(m) { const l = lines(m.content).slice(0, 8); if (l.length && l[0] !== 'لا يوجد') { m.mem = l; m.content = ''; } else { m.content = 'مفيش حاجة جديدة تستحق الحفظ من الكلام ده.'; } }

    // ---- the bar ----------------------------------------------------------------------------
    function btn(label, title, fn, cls) {
      const b = el('button', cls || '', label); b.type = 'button'; if (title) b.title = title;
      b.onclick = e => { e.stopPropagation(); fn(b); };
      return b;
    }

    function buildBar(m, i, cur) {
      const bar = el('div', 'actions feat');
      const isAssistant = m.role === 'assistant';
      if (!isAssistant) {
        bar.append(
          btn('✏️ تعديل', 'عدّل سؤالك وأعد الإجابة', () => editQuestion(i, cur)),
          btn('🧠 احفظ', 'احفظ ده في الذاكرة', () => saveMemory(String(m.content || ''))),
        );
        return bar;
      }
      if (m.follow || m.tasks || m.mem || m.pending) return bar; // these render their own card
      const q = questionFor(cur, i), ans = String(m.content || '');
      bar.append(
        btn('نسخ', 'انسخ الإجابة', async b => { b.textContent = (await copy(ans)) ? 'تم النسخ' : 'تعذر'; setTimeout(() => b.textContent = 'نسخ', 1200); }),
        btn('🔊 استمع', 'اقرأ الإجابة بصوت', () => { if (window.Speak) window.Speak.speak(ans, document.querySelector('#msgs .row[data-i="' + i + '"]')); else toast('الصوت مش متاح على المتصفح ده'); }),
        btn('↻ إعادة', 'إجابة مختلفة على نفس السؤال', () => runReply('regen', { index: i, question: q, answer: ans })),
        btn('👍', 'إجابة مفيدة', () => like(m, true)),
        btn('👎', 'مش مفيدة', () => dislike(m, i, cur)),
        btn('⋯ المزيد', 'أدوات أكتر على الإجابة', () => more.hidden = !more.hidden),
      );
      // "المزيد" opens one organised sheet instead of stacking a long row of buttons under the
      // answer. Groups match the agreed layout; every tool that used to live in the row is still here.
      bar.querySelector('button:last-child').onclick = () => openSheet(i, cur, q, ans);
      const more = el('div', 'actions more'); more.hidden = true; more.style.display = 'none';
      const wrap = el('div'); wrap.append(bar, more);
      return wrap;
    }


    // ---- the "more" sheet ---------------------------------------------------------------
    // One bottom sheet, grouped tools, same wording the user asked for. Built on demand and removed
    // on close; the backdrop, the grip, the close button and Esc all close it.
    let sheetEl = null, sheetCtx = null;
    function closeSheet() {
      if (!sheetEl) return;
      const node = sheetEl;
      node.classList.remove('on');
      setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 180);
      sheetEl = null; sheetCtx = null;
      document.removeEventListener('keydown', sheetEsc);
      document.documentElement.classList.remove('sheet-open');
    }
    function sheetEsc(e) { if (e.key === 'Escape') closeSheet(); }
    function openSheet(i, cur, q, ans) {
      if (sheetEl && sheetCtx === i) { closeSheet(); return; }
      closeSheet();
      sheetCtx = i;
      const run = mode => { closeSheet(); runReply(mode, { index: i, question: q, answer: ans }); };
      const root = el('div', 'sheet-wrap');
      root.innerHTML = '<div class="sheet-backdrop"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="أدوات الإجابة"><div class="sheet-grip"></div>'
        + '<div class="sheet-head"><span>أدوات الإجابة</span><button type="button" class="sheet-x" aria-label="إغلاق">✕</button></div><div class="sheet-body"></div>'
        + '<button type="button" class="sheet-close">⌃ إغلاق القائمة</button></div>';
      const body = root.querySelector('.sheet-body');
      const group = (title, items) => {
        const g = el('div', 'sheet-group');
        g.append(el('div', 'sheet-title', title));
        const grid = el('div', 'sheet-grid');
        for (const [icon, label, fn] of items) {
          const b = el('button', 'sheet-btn'); b.type = 'button';
          b.innerHTML = '<span class="si">' + icon + '</span><span class="sl">' + label + '</span>';
          b.onclick = fn; grid.append(b);
        }
        g.append(grid); body.append(g);
      };
      group('✨ أدوات الإجابة', [
        ['🔁', 'إعادة الصياغة', () => run('rephrase')],
        ['🅰️', 'الترجمة', () => run('translate')],
        ['📋', 'التلخيص', () => run('shorten')],
      ]);
      group('🎓 أدوات التعلم', [
        ['📖', 'شرح بالتفصيل', () => run('detail')],
        ['💡', 'أمثلة', () => run('example')],
        ['📊', 'خطوة بخطوة', () => run('steps')],
      ]);
      group('💬 أدوات المحادثة', [
        ['🔗', 'مشاركة', () => { closeSheet(); share(ans); }],
        ['📄', 'حفظ', () => { closeSheet(); download(ans, cur); }],
        ['✅', 'تحويل إلى مهمة', () => run('tasks')],
      ]);
      group('➕ أدوات إضافية', [
        ['🪄', 'بسّط', () => run('simplify')],
        ['🌱', 'أسهل', () => run('easier')],
        ['➡️', 'كمّل', () => run('continue')],
        ['💭', 'اقتراحات', () => run('suggest')],
        ['🧠', 'ذاكرة', () => run('memory')],
      ]);
      root.querySelector('.sheet-backdrop').onclick = closeSheet;
      root.querySelector('.sheet-x').onclick = closeSheet;
      root.querySelector('.sheet-close').onclick = closeSheet;
      root.querySelector('.sheet-grip').onclick = closeSheet;
      document.body.append(root);
      document.documentElement.classList.add('sheet-open');
      requestAnimationFrame(() => root.classList.add('on'));
      document.addEventListener('keydown', sheetEsc);
      sheetEl = root;
    }

    function like(m, on) { m.liked = on; m.disliked = on ? false : m.disliked; if (on) pushFeedback({ like: true }); app().save(); app().render(); }
    function dislike(m, i, cur) {
      m.disliked = !m.disliked; m.liked = false;
      if (!m.disliked) { app().save(); app().render(); return; }
      app().render();
      const row = document.querySelector('#msgs .row[data-i="' + i + '"]');
      if (!row || row.querySelector('.fbrow')) return;
      const box = el('div', 'fbrow');
      const inp = el('input'); inp.placeholder = 'إيه اللي مش عاجبك؟ (اختياري)'; inp.maxLength = 200;
      const send = el('button', '', 'ابعت');
      send.onclick = () => { pushFeedback({ like: false, reason: inp.value.trim(), q: questionFor(cur, i), a: String(m.content || '').slice(0, 300) }); box.remove(); toast('شكرًا، هحاول أحسن الردود الجاية'); };
      box.append(inp, send);
      const bubble = row.querySelector('.bubble'); if (bubble) bubble.append(box);
    }
    function pushFeedback(item) {
      const p = prefs(); const fb = (p.feedback || []).slice(-20); fb.push(Object.assign({ at: Date.now() }, item));
      window.prefsSet('feedback', fb);
    }

    function editQuestion(i, cur) {
      const m = cur.msgs[i]; if (!m) return;
      const q = document.getElementById('q');
      q.value = String(m.content || ''); q.focus();
      if (window.App.autosize) window.App.autosize();
      // drop the answer that followed, so the edited question is answered again
      const after = cur.msgs[i + 1];
      if (after && after.role === 'assistant') cur.msgs.splice(i + 1, 1);
      cur.msgs.splice(i, 1);
      app().save(); app().render();
      toast('عدّل سؤالك واضغط إرسال');
    }

    async function share(text) {
      if (navigator.share) { try { await navigator.share({ text }); return; } catch {} }
      toast((await copy(text)) ? 'اتنسخ، الصقه في أي مكان' : 'تعذر النسخ');
    }
    function download(text, cur) {
      const name = String((cur && cur.title) || 'إجابة').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'إجابة';
      const blob = new Blob(['# ' + name + '\n\n' + text], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.md';
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      toast('الملف اتنزل');
    }
    function saveMemory(text) {
      const t = String(text || '').trim().slice(0, 300); if (!t) return;
      const mem = app().memGet(); if (mem.includes(t)) return toast('محفوظة بالفعل');
      if (mem.length >= 20) return toast('الذاكرة مليانة (20 معلومة)، امسح واحدة من الإعدادات');
      mem.push(t); app().memSet(mem); toast('اتحفظت في الذاكرة');
    }

    // ---- extra cards: follow-ups, tasks, memory candidates ------------------------------------
    function cards(m, i, cur) {
      const frag = document.createDocumentFragment();
      if (m.follow && m.follow.length) {
        const box = el('div', 'follow');
        m.follow.forEach(s => {
          const b = el('button', '', s); b.type = 'button';
          b.onclick = () => { if (window.showView) window.showView('chat'); const q = document.getElementById('q'); q.value = s; const f = document.getElementById('f'); if (f && f.requestSubmit) f.requestSubmit(); else if (f) f.dispatchEvent(new Event('submit', { cancelable: true })); };
          box.append(b);
        });
        frag.append(box);
      }
      if (m.tasks && m.tasks.length) {
        const card = el('div', 'card'); card.append(el('h4', '', '✅ مهام من الإجابة'));
        const ul = el('ul');
        m.tasks.forEach((t, k) => {
          const li = el('li', t.done ? 'done' : '');
          const c = el('input'); c.type = 'checkbox'; c.checked = !!t.done;
          c.onchange = () => { t.done = c.checked; li.classList.toggle('done', t.done); app().save(); };
          li.append(c, el('span', '', t.t)); ul.append(li);
        });
        card.append(ul); frag.append(card);
      }
      if (m.mem && m.mem.length) {
        const card = el('div', 'card'); card.append(el('h4', '', '🧠 معلومات ممكن أحفظها'));
        const ul = el('ul'); const picks = [];
        m.mem.forEach(t => {
          const li = el('li'); const c = el('input'); c.type = 'checkbox'; c.checked = true;
          c.onchange = () => { const k = picks.indexOf(t); if (c.checked && k < 0) picks.push(t); if (!c.checked && k >= 0) picks.splice(k, 1); };
          picks.push(t);
          li.append(c, el('span', '', t)); ul.append(li);
        });
        card.append(ul);
        const add = el('button', '', 'أضف المحدد للذاكرة'); add.type = 'button';
        add.onclick = () => { const mem = app().memGet(); picks.forEach(t => { if (!mem.includes(t) && mem.length < 20) mem.push(t); }); app().memSet(mem); add.textContent = 'اتحفظت'; add.disabled = true; };
        card.append(add); frag.append(card);
      }
      return frag;
    }

    // ---- decorate after every render ---------------------------------------------------------
    let decorating = false;
    window.afterRender = function () {
      if (decorating) return;
      decorating = true;
      try {
        document.body.classList.add('feat-on');
        const a = app(); if (!a) return;
        const cur = a.cur(); if (!cur) return;
        document.querySelectorAll('#msgs .row').forEach(row => {
          const i = Number(row.dataset.i);
          const m = cur.msgs[i];
          const bubble = row.querySelector('.bubble');
          if (!m || !bubble || row.querySelector('.feat')) return;
          const old = bubble.querySelector('.actions'); if (old) old.style.display = 'none';
          const bar = buildBar(m, i, cur);
          if (bar) bubble.append(bar);
          if (m.role === 'assistant') { try { bubble.append(cards(m, i, cur)); } catch {} }
          if (m.liked || m.disliked) {
            const b = bubble.querySelectorAll('.feat > .actions button');
            if (b[3] && m.liked) b[3].classList.add('on');
            if (b[4] && m.disliked) b[4].classList.add('on');
          }
        });
        autoFollow();
      } catch (e) { try { console.warn('feat', e); } catch {} }
      finally { decorating = false; }
    };

    // One automatic suggestion request per reply, and only when the user left it on.
    let autoTimer = null;
    function autoFollow() {
      const a = app(); const cur = a && a.cur(); if (!cur || !cur.msgs || !cur.msgs.length) return;
      const p = prefs(); if (p.suggest === false) return;
      const last = cur.msgs[cur.msgs.length - 1];
      if (!last || last.role !== 'assistant' || last.pending || last.follow || last.fuTried || last.failed) return;
      if (!last.content || String(last.content).length < 60) return;
      last.fuTried = true;
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => { if (!busyModes.size) runReply('suggest', { index: cur.msgs.length - 1, question: questionFor(cur, cur.msgs.length - 1), answer: String(last.content) }); }, 600);
    }

    window.ReplyActions = { run: runReply, saveMemory };
    // app.js renders once while this file is still loading, so decorate that first screen too.
    const boot = () => { try { window.afterRender(); } catch {} };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 60);
    setTimeout(boot, 1300);
  } catch (e) { try { console.warn('reply-actions', e); } catch {} }
})();
