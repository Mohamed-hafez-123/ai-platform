// Assistant preferences: persona, answer style, learning/focus mode, auto follow-ups, TTS speed,
// and the settings UI for all of it. Everything is local (localStorage) and sent per request, so a
// failure here can never stop the chat from working.
(function () {
  try {
    const DEF = { persona: '', style: '', mode: '', suggest: true, ttsRate: 1, feedback: [] };
    const read = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.prefs || '{}')); } catch { return Object.assign({}, DEF); } };
    const write = v => { try { localStorage.prefs = JSON.stringify(v); } catch {} };
    window.prefsGet = read;
    window.prefsSet = (k, v) => { const p = read(); p[k] = v; write(p); };
    window.chatExtra = () => {
      const p = read();
      const fb = (p.feedback || []).slice(-3).map(x => (x && x.reason) || '').filter(Boolean);
      return { persona: p.persona || '', style: p.style || '', mode: p.mode || '', focus: p.mode === 'focus', feedback: fb };
    };

    // Daily usage as the server reports it, so the settings screen can show what is left.
    try {
      const rf = window.fetch.bind(window);
      window.fetch = function (u, o) {
        const p = rf(u, o);
        try {
          const url = typeof u === 'string' ? u : (u && u.url) || '';
          if (url.indexOf('/api/chat') >= 0) p.then(r => {
            const left = r.headers.get('X-Usage-Left'), lim = r.headers.get('X-Usage-Limit');
            if (left != null && lim != null) { localStorage.usage = JSON.stringify({ left: Number(left), limit: Number(lim), at: Date.now() }); }
          }).catch(() => {});
        } catch {}
        return p;
      };
    } catch {}

    const PERSONAS = [['', 'افتراضي'], ['friendly', 'ودود ومرح'], ['formal', 'رسمي'], ['tech', 'خبير تقني'], ['teacher', 'مدرس صبور'], ['brief', 'مختصر ومباشر']];
    const STYLES = [['', 'افتراضي'], ['short', 'مختصر'], ['medium', 'متوسط'], ['long', 'شرح مفصل'], ['egyptian', 'مصري طبيعي'], ['fusha', 'عربي فصيح'], ['official', 'رسمي'], ['simple', 'مبسط للمبتدئين']];

    function sel(label, opts, value, onpick) {
      const row = document.createElement('div'); row.className = 'set-row';
      const l = document.createElement('span'); l.textContent = label;
      const s = document.createElement('select');
      opts.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; if (v === value) o.selected = true; s.append(o); });
      s.onchange = () => onpick(s.value);
      row.append(l, s); return row;
    }
    function chk(label, value, onpick) {
      const row = document.createElement('div'); row.className = 'set-row';
      const lb = document.createElement('label');
      const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!value;
      c.onchange = () => onpick(c.checked);
      lb.append(c, document.createTextNode(label));
      row.append(lb); return row;
    }

    function mountSettings() {
      const box = document.querySelector('#setModal .modal-box');
      if (!box || box.querySelector('#setPrefs')) return;
      const p = read();
      const sec = document.createElement('div'); sec.className = 'set-sec'; sec.id = 'setPrefs';
      sec.innerHTML = '<h4>شخصية المساعد وأسلوب الرد</h4>';
      sec.append(
        sel('شخصية المساعد', PERSONAS, p.persona || '', v => { window.prefsSet('persona', v); mountModes(); }),
        sel('أسلوب الإجابة', STYLES, p.style || '', v => window.prefsSet('style', v)),
        sel('وضع المحادثة', [['', 'عادي'], ['learn', 'تعلم (خطوة بخطوة)'], ['focus', 'تركيز (مختصر ومباشر)']], p.mode || '', v => { window.prefsSet('mode', v); mountModes(); }),
        chk('اقتراحات متابعة تلقائية بعد كل رد', p.suggest !== false, v => window.prefsSet('suggest', v)),
      );
      const speed = document.createElement('div'); speed.className = 'set-row';
      speed.innerHTML = '<span>سرعة القراءة الصوتية</span>';
      const ss = document.createElement('select');
      [['0.75', 'بطيء'], ['1', 'عادي'], ['1.25', 'أسرع شوية'], ['1.5', 'سريع'], ['2', 'سريع جدًا']].forEach(([v, t]) => {
        const o = document.createElement('option'); o.value = v; o.textContent = t; if (Number(p.ttsRate) === Number(v)) o.selected = true; ss.append(o);
      });
      ss.onchange = () => window.prefsSet('ttsRate', Number(ss.value));
      speed.append(ss); sec.append(speed);

      const usage = document.createElement('p'); usage.className = 'hint'; usage.id = 'setUsage';
      try {
        const u = JSON.parse(localStorage.usage || 'null');
        usage.textContent = u && u.limit ? ('متبقي لك النهاردة ' + u.left + ' من ' + u.limit + ' طلب. الحد بيتجدد 2 صباحًا بتوقيت القاهرة.') : 'استهلاكك اليومي هيظهر هنا بعد أول رسالة.';
      } catch { usage.textContent = ''; }
      sec.append(usage);

      const hint = document.createElement('p'); hint.className = 'hint';
      hint.textContent = 'الشخصية والأسلوب بيتطبقوا على الردود الجديدة وعلى أزرار «بسّط» و«فصّل» وغيرها.';
      sec.append(hint);

      // Keep the privacy/hint paragraph last, exactly where it already sits.
      const last = box.lastElementChild;
      if (last && last.classList && last.classList.contains('hint')) box.insertBefore(sec, last); else box.append(sec);
    }

    // Learning / focus chips above the composer, same pill language as the other tools.
    function mountModes() {
      const wrap = document.querySelector('.composer-wrap');
      if (!wrap) return;
      let bar = document.getElementById('modesBar');
      if (!bar) { bar = document.createElement('div'); bar.id = 'modesBar'; bar.className = 'modesbar'; wrap.insertBefore(bar, wrap.firstChild); }
      const p = read();
      bar.innerHTML = '';
      const mk = (k, label, on) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = on ? 'on' : '';
        b.onclick = () => { const q = read(); window.prefsSet('mode', q.mode === k ? '' : k); mountModes(); };
        bar.append(b);
      };
      // The modes used to show a chip only while they were already on, so the way to turn them on
      // was buried in settings and the reviewer could not find them. Both chips now sit above the
      // composer in the same pill style, dimmed when off and filled when the mode is running.
      mk('learn', '🎓 وضع التعلم', p.mode === 'learn');
      mk('focus', '⚡ وضع التركيز', p.mode === 'focus');
      const name = (PERSONAS.find(x => x[0] === (p.persona || '')) || PERSONAS[0])[1];
      if (p.persona) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '🎭 ' + name; b.className = 'on'; b.title = 'تغيير الشخصية من الإعدادات'; b.onclick = () => { const m = document.querySelector('#setModal'); if (m) { m.hidden = false; mountSettings(); } }; bar.append(b); }
      bar.style.display = bar.children.length ? '' : 'none';
    }

    const boot = () => { try { mountSettings(); } catch {} try { mountModes(); } catch {} };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    window.mountPrefs = boot;
  } catch (e) { try { console.warn('prefs', e); } catch {} }
})();
