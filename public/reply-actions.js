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
        try { const ta = el('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.focus(); ta.select(); const ok = document.execCommand('copy'); ta.remove(); if (ok) return true; } catch {}
        try { const ta = el('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch { return false; }
      }
    }

    // ---- streaming call to /api/reply --------------------------------------------------------
    async function runReply(mode, opts) {
      const a = app(); if (!a) return;
      const cur = a.cur(); if (!cur) return;
      if (busyModes.size) return;
      const { index, question, answer } = opts;
      // The history must end at the turn the answer belongs to. On an image reply that is an
      // earlier message; sending the image prompt as the last turn made the model answer the
      // picture request instead of rewriting the text it was given.
      const histAt = Number.isFinite(opts.histAt) ? opts.histAt : index;
      // A rewrite needs something to rewrite. On an image reply whose chat has no earlier text
      // answer, `answer` is empty and the request used to carry the image prompt instead, so the
      // model replied as if the user had just asked for a picture. Say it plainly instead.
      const REWRITE = ['rephrase', 'translate', 'shorten', 'detail', 'example', 'steps', 'simplify', 'easier', 'continue'];
      if (REWRITE.includes(mode) && !String(answer || '').trim()) {
        toast('مفيش رد نصي قبل الرسالة دي أعيد صياغته. ابعت سؤال الأول وبعدها الأزرار دي تشتغل.');
        return;
      }
      let target, at;
      if (mode === 'regen') {
        target = cur.msgs[index]; at = index;
        if (!target) return;
        // «إعادة» على رسالة صورة فاشلة لازم تعيد طلب الصورة نفسه (نفس الوصف ونفس الصورة الأصلية
        // لو كانت تعديل). قبل كده كانت بتروح كسؤال نصي، فالرد ييجي كلام بدل صورة.
        if (target.imgFail && window.__retryImage) {
          const qi = cur.msgs.indexOf(target);
          if (qi >= 0) cur.msgs.splice(qi, 1);
          a.render();
          if (window.__retryImage(question)) return;
        }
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
        history: historyFor(cur, histAt),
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
      // لو طلب الاقتراحات نفسه فشل، رسالة الخطأ مش اقتراح: الكارت بيتشال بدل ما يبان كأنه اقتراح.
      if (mode === 'suggest' && target.failed) {
        const row = document.querySelector('#msgs .row[data-i="' + at + '"]');
        if (row) row.remove();
        else target.hide = true;
        return;
      }
      if (mode === 'suggest') parseSuggestions(target);
      if (mode === 'tasks') parseTasks(target);
      if (mode === 'memory') parseMemory(target);
      a.save(); a.render();
    }

    const lines = t => String(t || '').split('\n').map(x => x.replace(/^\s*[-*•\d.)]+\s*/, '').trim()).filter(x => x && !/^(لا يوجد|لا توجد)$/.test(x));
    // الشريحة بتترسم كنص عادي، فأي **نجوم** أو `باكتيك` جوه الاقتراح كان بيظهر بالعلامات نفسها.
    // بنشيل علامات الماركداون من نص الشريحة (والبحث اللي بيتبعت بعدها يبقى نضيف كمان).
    const cleanMd = (x) => String(x || '')
      .replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1')
      .replace(/(^|[\s(«"])\*([^*\n]+)\*/g, '$1$2')
      .replace(/`([^`]+)`/g, '$1').replace(/^#+\s*/, '').trim();
    function parseSuggestions(m) { const l = lines(m.content).map(cleanMd).filter(x => x.length && x.length < 90).slice(0, 3); if (l.length) { m.follow = l; m.content = ''; } else { m.content = m.content || 'مفيش اقتراحات دلوقتي.'; } }
    function parseTasks(m) { const l = lines(m.content).slice(0, 12); if (l.length && l[0] !== 'لا يوجد') { m.tasks = l.map(t => ({ t, done: false })); m.content = ''; } }
    function parseMemory(m) { const l = lines(m.content).slice(0, 8); if (l.length && l[0] !== 'لا يوجد') { m.mem = l; m.content = ''; } else { m.content = 'مفيش حاجة جديدة تستحق الحفظ من الكلام ده.'; } }

    // ---- the bar ----------------------------------------------------------------------------
    function btn(label, title, fn, cls) {
      const b = el('button', cls || '', label); b.type = 'button'; if (title) b.title = title;
      b.onclick = e => { e.stopPropagation(); fn(b); };
      return b;
    }


    // ---- listen button: real state, second tap stops ------------------------------------
    // A tap used to call speak() and nothing visible happened, so a device with no Arabic voice
    // looked like a dead button. Now the button shows playing/paused, a second tap stops, and a
    // missing voice says so in words instead of failing silently.
    let speakingBtn = null, speakingAt = -1;
    function resetListen(btn) { if (btn) { btn.textContent = 'استمع'; btn.dataset.on = ''; } if (!btn || speakingBtn === btn) { speakingBtn = null; speakingAt = -1; } }
    function listenBtn(ans, i) {
      const b = btn('استمع', 'اقرأ الإجابة بصوت');
      // The list re-renders when suggestions or a new reply arrive, which used to reset this button
      // to «استمع» while the answer was still being read. Keep the playing state on its own row.
      if (speakingAt === i && window.Speak && window.Speak.isPlaying && window.Speak.isPlaying()) { speakingBtn = b; b.dataset.on = '1'; b.textContent = '⏸ إيقاف'; }
      // A reply that is only an image has no text: the button must say so instead of calling the
      // engine with an empty string (which looked like a dead button).
      if (!String(ans || '').replace(/[\s*#`_>]/g, '').length) {
        // Kept enabled on purpose: a disabled button swallows the tap and looks dead, which is
        // exactly what the user reported. Tapping it now explains why there is nothing to read.
        b.title = 'مفيش نص في الرد ده يتقري';
        b.onclick = () => toast('الرد ده صورة بس، مفيهوش نص يتقري.');
        return b;
      }
      b.onclick = () => {
        if (!window.Speak) { toast('القراءة الصوتية مش مدعومة في المتصفح ده. جرّب Chrome.'); return; }
        if (b.dataset.on === '1') { window.Speak.stop(); resetListen(b); return; }
        if (speakingBtn && speakingBtn !== b) resetListen(speakingBtn);
        speakingBtn = b; speakingAt = i; b.dataset.on = '1'; b.textContent = '⏳ بجهّز الصوت…';
        window.__speakState = (kind, msg) => {
          if (kind === 'playing') { b.textContent = '⏸ إيقاف'; }
          else { resetListen(b); if (msg) toast(msg); }
        };
        const row = document.querySelector('#msgs .row[data-i="' + i + '"]');
        const started = window.Speak.speak(ans, row);
        if (!started) { resetListen(b); toast('مفيش إجابة تتقري هنا.'); return; }
        // The engine can stay silent without ever firing an event: if nothing started in 1.6s,
        // say what is wrong instead of leaving the button spinning.
        setTimeout(() => {
          if (b.dataset.on === '1' && !window.Speak.isPlaying()) {
            resetListen(b);
            toast(window.Speak.hasArabicVoice ? (window.Speak.hasArabicVoice() ? 'الصوت بدأ… لو مش سامع، ارفع صوت الوسائط.' : 'مفيش صوت عربي متسطب على الجهاز. سطّب صوت عربي من إعدادات الجهاز وجرب تاني.') : 'مفيش صوت عربي متسطب على الجهاز.');
          }
        }, 1600);
      };
      return b;
    }

    function buildBar(m, i, cur) {
      // A daily-limit card is a state, not an answer: it gets no copy/listen/rewrite buttons.
      if (m && m.limit) { const empty = el('div'); empty.hidden = true; return empty; }
      const bar = el('div', 'actions feat');
      const isAssistant = m.role === 'assistant';
      if (!isAssistant) {
        bar.append(
          btn('✏️ تعديل', 'عدّل سؤالك وأعد الإجابة', () => editQuestion(i, cur)),
          btn('احفظ', 'احفظ ده في الذاكرة', () => saveMemory(String(m.content || ''))),
        );
        return bar;
      }
      if (m.follow || m.tasks || m.mem || m.pending) return bar; // these render their own card
      // own = this reply's own text, empty on an image reply. The rewrite buttons work on the last
      // real answer (ans), but «استمع» and «نسخ» must never borrow it: tapping listen on an image
      // used to play an unrelated earlier answer instead of saying there is nothing to read.
      const own = String(m.content || '');
      let ans = own, ansAt = i;
      if (!ans.trim()) {
        for (let k = i - 1; k >= 0; k--) { const p = cur.msgs[k]; if (p && p.role === 'assistant' && p.content && String(p.content).trim()) { ans = String(p.content); ansAt = k; break; } }
      }
      // The question belongs to the answer being rewritten, so it is read after ansAt is known.
      const q = questionFor(cur, ansAt);
      if (m.img) bar.append(
        btn('⬇ تحميل', 'نزّل الصورة على جهازك', () => saveImage(m.img)),
        btn('⛶ تكبير', 'اعرض الصورة كبيرة', () => { if (window.openZoom) window.openZoom(m.img, m, cur); else window.open(m.img, '_blank'); }),
      );
      bar.append(
        btn('نسخ', 'انسخ الإجابة', async b => {
          if (!own.trim()) { toast('الرد ده صورة، استخدم ⬇ تحميل'); return; }
          const ok = await copy(own); b.textContent = ok ? '✓ تم النسخ' : 'تعذر النسخ'; toast(ok ? 'اتنسخ' : 'مقدرتش أنسخ، حدد النص بإيدك'); setTimeout(() => b.textContent = 'نسخ', 1400);
        }),
        listenBtn(own, i),
        btn('↻ إعادة', 'إجابة مختلفة على نفس السؤال', () => runReply('regen', { index: i, question: q, answer: ans })),
        btn('👍', 'إجابة مفيدة', () => like(m, true)),
        btn('👎', 'مش مفيدة', () => dislike(m, i, cur)),
        btn('⋯ المزيد', 'أدوات أكتر على الإجابة', () => more.hidden = !more.hidden),
      );
      // "المزيد" opens one organised sheet instead of stacking a long row of buttons under the
      // answer. Groups match the agreed layout; every tool that used to live in the row is still here.
      bar.querySelector('button:last-child').onclick = () => openSheet(i, cur, q, ans, ansAt);
      const more = el('div', 'actions more'); more.hidden = true; more.style.display = 'none';
      const wrap = el('div'); wrap.append(bar, more);
      return wrap;
    }


    // ---- the "more" sheet ---------------------------------------------------------------
    // Matches the user's mockup: one compact sheet, three groups of three, line icons in the app's
    // own style (no emoji), equal three-column grid, handle on top and a close control beside it.
    const ICO = {
      rephrase: '<path d="M4 8h12l-3-3M20 16H8l3 3"/>',
      translate: '<path d="M5 18l4.5-11L14 18M6.8 14.5h5.4M16 12h5M18.5 12c0 3-1.4 5-4 6"/>',
      summarize: '<path d="M5 7h14M5 12h10M5 17h7"/>',
      detail: '<path d="M4 5.5A1.5 1.5 0 015.5 4H11v16H5.5A1.5 1.5 0 014 18.5zM20 5.5A1.5 1.5 0 0018.5 4H13v16h5.5A1.5 1.5 0 0020 18.5z"/>',
      example: '<path d="M9.5 18h5M10 21h4M12 3a6 6 0 00-3.5 10.9c.3.2.5.6.5 1V15h6v-.1c0-.4.2-.8.5-1A6 6 0 0012 3z"/>',
      steps: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
      share: '<path d="M8.5 13.5l7-4M8.5 10.5l7 4M18 8a2.5 2.5 0 10-5 0 2.5 2.5 0 005 0zM8 12a2.5 2.5 0 10-5 0 2.5 2.5 0 005 0zM18 16a2.5 2.5 0 10-5 0 2.5 2.5 0 005 0z"/>',
      save: '<path d="M6 4h12v17l-6-4-6 4z"/>',
      task: '<path d="M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5zM8 12l2.5 2.5L16 9"/>',
      simplify: '<path d="M6 12h12M9 8h6M10 16h4"/>',
      easier: '<path d="M12 20V6M7 11l5-5 5 5M5 4h14"/>',
      cont: '<path d="M4 12h13M13 7l5 5-5 5"/>',
      suggest: '<path d="M12 4a5 5 0 00-2 9.6V16h4v-2.4A5 5 0 0012 4zM10 19h4"/>',
      memory: '<path d="M9 4h6v3h3v6h-3v3H9v-3H6V7h3z"/>',
    };
    const ic = k => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICO[k] + '</svg>';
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
    function openSheet(i, cur, q, ans, ansAt) {
      if (sheetEl && sheetCtx === i) { closeSheet(); return; }
      closeSheet();
      sheetCtx = i;
      const run = mode => { closeSheet(); runReply(mode, { index: i, question: q, answer: ans, histAt: ansAt }); };
      const root = el('div', 'sheet-wrap');
      root.innerHTML = '<div class="sheet-backdrop"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="أدوات الإجابة">'
        + '<div class="sheet-grip"></div>'
        + '<div class="sheet-head"><span class="st">أدوات الإجابة</span><button type="button" class="sheet-x" aria-label="إغلاق">✕</button></div>'
        + '<div class="sheet-body"></div></div>';
      const body = root.querySelector('.sheet-body');
      const group = (gicon, title, items) => {
        const g = el('div', 'sheet-group');
        const h = el('div', 'sheet-title');
        h.innerHTML = '<span class="gi">' + gicon + '</span><span>' + title + '</span>';
        const grid = el('div', 'sheet-grid');
        for (const [icon, label, fn] of items) {
          const b = el('button', 'sheet-btn'); b.type = 'button';
          b.innerHTML = '<span class="sl">' + label + '</span>' + ic(icon);
          b.onclick = fn; grid.append(b);
        }
        g.append(h, grid); body.append(g);
      };
      const G1 = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z"/></svg>';
      const G2 = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4L2.5 9 12 14l9.5-5zM6 11v4.5c0 1.5 2.7 3 6 3s6-1.5 6-3V11"/></svg>';
      const G3 = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5A1.5 1.5 0 015.5 5h13A1.5 1.5 0 0120 6.5v8a1.5 1.5 0 01-1.5 1.5H9l-5 4z"/></svg>';
      group(G1, 'أدوات الإجابة', [
        ['rephrase', 'إعادة الصياغة', () => run('rephrase')],
        ['translate', 'الترجمة', () => run('translate')],
        ['summarize', 'التلخيص', () => run('shorten')],
      ]);
      group(G2, 'أدوات التعلم', [
        ['detail', 'شرح بالتفصيل', () => run('detail')],
        ['example', 'أمثلة', () => run('example')],
        ['steps', 'خطوة بخطوة', () => run('steps')],
      ]);
      group(G3, 'أدوات المحادثة', [
        ['share', 'مشاركة', () => { closeSheet(); share(ans); }],
        ['save', 'حفظ', () => { closeSheet(); download(ans, cur); }],
        ['task', 'تحويل إلى مهمة', () => run('tasks')],
      ]);
      // The tools that used to sit in the long row stay reachable, folded away so the default view
      // is exactly the agreed layout.
      const fold = el('button', 'sheet-fold'); fold.type = 'button';
      fold.innerHTML = '<span>أدوات إضافية</span><span class="chev">⌄</span>';
      const extra = el('div', 'sheet-grid extra'); extra.hidden = true;
      for (const [icon, label, fn] of [
        ['simplify', 'بسّط', () => run('simplify')],
        ['easier', 'أسهل', () => run('easier')],
        ['cont', 'كمّل', () => run('continue')],
        ['suggest', 'اقتراحات', () => run('suggest')],
        ['memory', 'ذاكرة', () => { closeSheet(); if (window.memRender) window.memRender(); const mm = document.getElementById('memModal'); if (mm) mm.hidden = false; }],
      ]) {
        const b = el('button', 'sheet-btn'); b.type = 'button';
        b.innerHTML = '<span class="sl">' + label + '</span>' + ic(icon);
        b.onclick = fn; extra.append(b);
      }
      fold.onclick = () => { extra.hidden = !extra.hidden; fold.classList.toggle('on', !extra.hidden); };
      body.append(fold, extra);
      root.querySelector('.sheet-backdrop').onclick = closeSheet;
      root.querySelector('.sheet-x').onclick = closeSheet;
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
      // كان بيرندر من غير حفظ، فعلامة عدم الإعجاب كانت بتضيع بعد إعادة التحميل
      app().save(); app().render();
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

    // «تعديل» كان بيحذف السؤال والجواب من المحادثة فورًا وبعدين يحفظ — فلو المستخدم غيّر رأيه
    // أو قفل الصفحة، الرسالة تضيع نهائيًا (تقرير QA ١٨ ديسمبر، مشكلة حرجة). دلوقتي مفيش حذف هنا:
    // بنسجّل تعديل معلّق، والحذف بيحصل لحظة الإرسال الفعلي في app.js/send، مع زرار «إلغاء» بيرجّع
    // الأصل زي ما كان.
    function editChip(text, onCancel) {
      let chip = document.getElementById('editChip');
      if (!chip) {
        chip = document.createElement('div');
        chip.id = 'editChip';
        chip.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;margin:0 auto 6px;max-width:760px;padding:7px 10px;border-radius:12px;background:rgba(139,92,246,.14);border:1px solid rgba(139,92,246,.35);font-size:12.5px;color:#ddd6fe';
        const box = document.getElementById('composer') || document.querySelector('.composer') || document.getElementById('q').parentElement;
        if (box && box.parentElement) box.parentElement.insertBefore(chip, box);
        else document.body.appendChild(chip);
      }
      chip.innerHTML = '<span>' + text + '</span>';
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'إلغاء'; b.className = 'ghost';
      b.style.cssText = 'flex:0 0 auto;padding:4px 10px;border-radius:9px;font-size:12.5px';
      b.onclick = onCancel;
      chip.appendChild(b);
      chip.hidden = false;
      return chip;
    }
    window.__editChipHide = function () { const c = document.getElementById('editChip'); if (c) { c.hidden = true; c.innerHTML = ''; } };
    function editQuestion(i, cur) {
      const m = cur.msgs[i]; if (!m) return;
      const q = document.getElementById('q');
      q.value = String(m.content || ''); q.focus();
      if (window.App.autosize) window.App.autosize();
      const prevInput = q.value;
      window.__pendingEdit = { chatId: cur.id, id: m.id, content: m.content, prevInput: prevInput };
      editChip('بتعدّل رسالة — الحذف بيحصل لما تبعت بس', function () {
        window.__pendingEdit = null;
        window.__editChipHide();
        q.value = ''; if (window.App.autosize) window.App.autosize();
        toast('اتلغى التعديل، والرسالة الأصلية زي ما هي');
      });
      toast('عدّل سؤالك واضغط إرسال — أو «إلغاء» يرجّع الأصل');
    }

    async function share(text) {
      const body = String(text || '').trim();
      if (!body) { toast('مفيش نص أشاركه في الرد ده.'); return; }
      if (navigator.share) { try { await navigator.share({ text: body }); toast('اتفتح شيت المشاركة'); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      // No Web Share (desktop Chrome, older Android WebView): copy and say so, always with a toast.
      const ok = await copy(body);
      toast(ok ? 'اتنسخ، الصقه في أي مكان' : 'مقدرتش أنسخ. حدد النص وانسخه بإيدك.');
    }
    function download(text, cur) {
      const name = String((cur && cur.title) || 'إجابة').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'إجابة';
      const blob = new Blob(['# ' + name + '\n\n' + text], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.md';
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      toast('الملف اتنزل');
    }
    function saveImage(src) {
      if (!src) return;
      const a = document.createElement('a'); a.href = src; a.download = 'image-' + Date.now() + '.jpg';
      document.body.append(a); a.click(); setTimeout(() => a.remove(), 500);
      toast('الصورة اتنزلت');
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
        // A one-line label so the suggestions are not read as a second answer. Same size/colour as
        // the other small hints, nothing new in the design.
        frag.append(el('div', 'hint follow-lab', 'اقتراحات'));
        const box = el('div', 'follow');
        m.follow.forEach(raw => {
          // المحادثات المحفوظة قبل التصليح لسه فيها نجوم جوه m.follow، فالتنضيف وقت الرسم كمان
          // مش بس وقت القراءة. النص اللي بيتبعت هو نفسه النضيف.
          const s = cleanMd(raw);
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
        const card = el('div', 'card'); card.append(el('h4', '', 'معلومات ممكن أحفظها'));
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
        // Leftovers from earlier renders: the pre-feature bar and empty bars that show as blank space.
      document.querySelectorAll('#msgs .row .actions').forEach(a => { if (!a.classList.contains('feat') || !a.querySelector('button')) a.remove(); });
      document.querySelectorAll('#msgs .row').forEach(row => {
          const i = Number(row.dataset.i);
          const m = cur.msgs[i];
          const bubble = row.querySelector('.bubble');
          if (!m || !bubble || row.querySelector('.feat')) return;
          // A message that renders its own card (suggestions, tasks, memory) never gets the small
          // action bar, so the .feat check above stayed false and every extra decorate() call added
          // a second identical block. The row itself records that it was decorated.
          if (row.dataset.dec === '1') return;
          row.dataset.dec = '1';
          const old = bubble.querySelector('.actions'); if (old) old.remove();
          const bar = buildBar(m, i, cur);
          if (bar && bar.querySelector('button')) bubble.append(bar);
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
      // وضع التركيز معناه «إجابة مباشرة بدون اقتراحات إضافية» (نص الوضع في _style.js). كان الطلب
      // التلقائي للاقتراحات بيتبعت برضه، فالكروت كانت بتظهر تحت الرد في الوضعين.
      const p = prefs(); if (p.suggest === false || p.mode === 'focus') return;
      const last = cur.msgs[cur.msgs.length - 1];
      if (!last || last.role !== 'assistant' || last.limit || last.pending || last.follow || last.fuTried || last.failed) return;
      if (document.body.classList.contains('limit-hit')) return;   // no model calls once the daily limit is gone
      if (!last.content || String(last.content).length < 60) return;
      // A restored suggestions message is a short list and nothing else. Before it is parsed it looks
      // like an ordinary answer, so a reload asked for suggestions again and the chat grew a second
      // identical block. Recognise it here, the same way parseSuggestions does.
      const rawLines = String(last.content).split('\n').map(x => x.trim()).filter(Boolean);
      if (rawLines.length && rawLines.length <= 3 && rawLines.every(x => x.length < 90)) return;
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
