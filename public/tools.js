// New tools, one screen, one file. Each tool is a small screen built from the same pieces the rest
// of the app uses (vhead, pbox, genbtn, ghost, hint, facts), so nothing here looks like a second
// product. Everything that can run in the browser runs there: no new serverless function, because
// the plan allows only 12 of them.
(function () {
  const $ = (s) => document.querySelector(s);
  const mk = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true;
      } catch (e2) { return false; }
    }
  };
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };

  const TITLES = {
    idea: ['مختبر الأفكار', '💡'],
    color: ['استوديو الألوان', '🎨'],
    qr: ['مولّد QR', '▦'],
    fmt: ['منسّق الأكواد', '⌘'],
  };

  const TOOLS = {};

  // ---- 1) مختبر الأفكار ---------------------------------------------------------------------
  // A real model call through the existing chat route: no new endpoint, and the answer is parsed
  // into cards the user can copy, not dumped as one wall of text.
  TOOLS.idea = {
    body: function () {
      return '<div class="pbox"><b>فكرتك أو المجال</b><textarea id="ilIdea" rows="3" placeholder="مثال: تطبيق يساعد أصحاب المحلات الصغيرة يحسبوا الدخل اليومي"></textarea></div>' +
        '<div class="pbox"><b>لمين؟ (اختياري)</b><textarea id="ilWho" rows="2" placeholder="مثال: أصحاب المحلات في مصر"></textarea></div>' +
        '<button type="button" id="ilGo" class="genbtn">💡 اقترح 5 أفكار</button>' +
        '<div id="ilMsg" class="hint"></div><div id="ilRes"></div>';
    },
    bind: function () {
      const go = $('#ilGo');
      if (!go) return;
      go.onclick = async function () {
        const idea = ($('#ilIdea').value || '').trim();
        const who = ($('#ilWho').value || '').trim();
        const res = $('#ilRes');
        if (!idea) { say('#ilMsg', 'اكتب المجال أو الفكرة الأول.'); return; }
        go.disabled = true;
        say('#ilMsg', 'بفكر...');
        res.innerHTML = '';
        const prompt = 'اعطني 5 أفكار عملية لمشروع في المجال ده: ' + idea + (who ? (' — الجمهور: ' + who) : '') +
          '.\nاكتب كل فكرة في 3 سطور بالظبط بالشكل ده، ومن غير أي كلام قبله أو بعده:\n' +
          '1) الاسم: ...\nالمشكلة: ...\nأول خطوة: ...\n' +
          'وبعد الخمسة سطر واحد يبدأ بـ«أفضل بداية:» ويقول أنهي فكرة يبدأ بيها وليه. خليك واقعي ومختصر وممنوع تخترع أرقام سوق.';
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/chat') : '/api/chat', {
            method: 'POST', headers: h,
            body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], persona: '', style: '' }),
          });
          const j = await r.json().catch(() => ({}));
          go.disabled = false;
          if (!r.ok || !j.reply) { say('#ilMsg', j.error || 'مش قادر أجيب أفكار دلوقتي، جرب تاني.'); return; }
          const cards = parseIdeas(j.reply);
          if (!cards.length) { say('#ilMsg', 'الرد جه بشكل مش متوقع، جرّب تاني.'); res.textContent = j.reply.slice(0, 600); return; }
          say('#ilMsg', cards.length + ' أفكار');
          cards.forEach(function (c, i) {
            const box = mk('<div class="pbox"><b>' + (i + 1) + ') ' + esc(c.name || 'فكرة') + '</b>' +
              (c.problem ? '<div class="hint">المشكلة: ' + esc(c.problem) + '</div>' : '') +
              (c.step ? '<div class="hint">أول خطوة: ' + esc(c.step) + '</div>' : '') +
              '<button type="button" class="ghost">📋 انسخ الفكرة</button></div>');
            box.querySelector('button').onclick = async function () {
              const t = [c.name, c.problem ? 'المشكلة: ' + c.problem : '', c.step ? 'أول خطوة: ' + c.step : ''].filter(Boolean).join('\n');
              this.textContent = (await copy(t)) ? '✓ اتنسخت' : 'مش قادر أنسخ';
              const b = this; setTimeout(() => { b.textContent = '📋 انسخ الفكرة'; }, 1600);
            };
            res.appendChild(box);
          });
          if (j.reply.indexOf('أفضل بداية') >= 0) {
            const line = j.reply.split('\n').find((l) => l.indexOf('أفضل بداية') >= 0);
            if (line) res.appendChild(mk('<div class="facts"><div>' + esc(line.replace(/^[-*\s]+/, '')) + '</div></div>'));
          }
        } catch (e) {
          go.disabled = false;
          say('#ilMsg', 'مش قادر أجيب أفكار دلوقتي، جرب تاني.');
        }
      };
    },
  };

  function parseIdeas(text) {
    const out = [];
    const lines = String(text || '').split('\n').map((l) => l.replace(/[*_#]/g, '').trim()).filter(Boolean);
    let cur = null;
    lines.forEach(function (l) {
      const m = l.match(/^(?:\d+|[٠-٩]+)\s*[).\-:]?\s*(?:الاسم\s*[:：]\s*)?(.*)$/);
      if (/^(?:\d+|[٠-٩]+)\s*[).\-]/.test(l)) {
        if (cur) out.push(cur);
        cur = { name: (m ? m[1] : l).replace(/^الاسم\s*[:：]\s*/, '').slice(0, 120), problem: '', step: '' };
        return;
      }
      if (!cur) return;
      if (/^المشكلة\s*[:：]/.test(l)) cur.problem = l.replace(/^المشكلة\s*[:：]\s*/, '').slice(0, 300);
      else if (/^(أول خطوة|اول خطوة)\s*[:：]/.test(l)) cur.step = l.replace(/^(أول خطوة|اول خطوة)\s*[:：]\s*/, '').slice(0, 300);
      else if (/^الاسم\s*[:：]/.test(l)) cur.name = l.replace(/^الاسم\s*[:：]\s*/, '').slice(0, 120);
    });
    if (cur) out.push(cur);
    return out.filter((c) => c.name).slice(0, 5);
  }

  // ---- screen + router ----------------------------------------------------------------------
  const scr = mk('<section id="toolScr" class="view" hidden><div class="vhead">' +
    '<button type="button" class="icon vback" id="tBack" aria-label="رجوع">›</button>' +
    '<b id="tTitle">أداة</b><span class="vic" id="tIc">✨</span></div>' +
    '<div class="vbody" id="tBody"></div></section>');
  const host = document.querySelector('main') || document.body;
  host.appendChild(scr);
  if (window.registerView) window.registerView('tool', scr);
  const backBtn = scr.querySelector('#tBack');
  if (backBtn) backBtn.onclick = function () { if (window.showView) window.showView('chat'); };

  window.openTool = function (id) {
    const t = TOOLS[id];
    if (!t) return false;
    const title = TITLES[id] || ['أداة', '✨'];
    const tt = scr.querySelector('#tTitle'); if (tt) tt.textContent = title[0];
    const ti = scr.querySelector('#tIc'); if (ti) ti.textContent = title[1];
    const body = scr.querySelector('#tBody');
    body.innerHTML = t.body();
    if (t.bind) { try { t.bind(); } catch (e) {} }
    if (window.showView) window.showView('tool');
    const s = scr.querySelector('.vbody'); if (s) s.scrollTop = 0;
    return true;
  };
  window.__toolsReady = Object.keys(TOOLS);
})();
