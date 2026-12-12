// أدوات الكتابة والمحتوى: محرر المستندات، مدقق القواعد، صانع العروض (محلية)، ومساعد الكتابة وإعادة الصياغة والترجمة وكتابة القصص (بتستخدم ذكاء المنصة نفسه).
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';

  async function aiRun(mode, text, outSel, msgSel) {
    const out = $(outSel), msg = $(msgSel);
    if (out) out.textContent = 'بيتكتب...';
    if (msg) msg.textContent = '';
    // عدّاد وقت بدل كلمة ثابتة: الأدوات دي بتاخد من ٢٠ لـ٦٠ ثانية، وكلمة واحدة ساكنة بتبان كأنها واقفة.
    let gotFirst = false;
    const t0 = Date.now();
    const tick = setInterval(function () {
      if (gotFirst || !out) return;
      out.textContent = 'بيتكتب… ' + Math.round((Date.now() - t0) / 1000) + 'ث';
    }, 1000);
    try {
      const res = await fetch('/api/reply', {
        method: 'POST',
        // هيدر الجلسة: من غيره السيرفر بيحسب المستخدم المسجّل ضيف.
        headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) },
        body: JSON.stringify({ mode: mode, question: '', answer: String(text || '').slice(0, 6000) })
      });
      if (!res.ok || !res.body) throw new Error('الخدمة رجّعت ' + res.status);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '', acc = '';
      let streamErr = '';
      const handleLine = function (line) {
        const t = String(line || '').trim();
        if (!t) return;
        try {
          const o = JSON.parse(t);
          if (o.t === 'd' && o.v) { acc += o.v; gotFirst = true; if (out) out.textContent = acc; }
          if (o.t === 'r') { acc = ''; if (out) out.textContent = ''; }
          if ((o.t === 'error' || o.t === 'err') && o.v) streamErr = String(o.v);
        } catch (e) {}
      };
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop();
        lines.forEach(handleLine);
      }
      buf += dec.decode();
      handleLine(buf);
      if (!acc) throw new Error(streamErr || 'مفيش نتيجة');
      return acc;
    } catch (e) {
      if (out) out.textContent = 'لسه مفيش نتيجة.';
      // جملة «على النسخة المنشورة بيشتغل، ومحليًا محتاج السيرفر» اتشالت: كلام مطوّرين في وش المستخدم،
      // وبيدّيه إحساس إن الأداة شغالة في مكان تاني. التفاصيل بتتكتب في الكونسول بس.
      try { console.warn('[ai] request failed:', e); } catch (e2) {}
      if (msg) msg.textContent = 'مش قادر أوصل لخدمة الذكاء دلوقتي — ' + window.arErr(e);
      return '';
    } finally { clearInterval(tick); }
  }


  function checkText(t) {
    const issues = [];
    const push = (i, type, msg) => issues.push({ i: i, type: type, msg: msg });
    const s = String(t || '');
    if (/\s{2,}/.test(s)) push(s.search(/\s{2,}/), 'مسافات', 'في أكتر من مسافة ورا بعض.');
    if (/[،؛,.!؟?]\S/.test(s)) push(s.search(/[،؛,.!؟?]\S/), 'ترقيم', 'ناقص مسافة بعد علامة الترقيم.');
    const rep = /(\b[\u0600-\u06FF]{2,}\b)\s+\1/g;
    let m;
    while ((m = rep.exec(s))) push(m.index, 'تكرار', 'الكلمة «' + m[1] + '» مكرّرة.');
    if (/\s+[،؛.!؟?]/.test(s)) push(s.search(/\s+[،؛.!؟?]/), 'ترقيم', 'في مسافة قبل علامة الترقيم.');
    if (/[a-zA-Z]\s*[\u0600-\u06FF]|[\u0600-\u06FF]\s*[a-zA-Z]/.test(s)) push(s.search(/[a-zA-Z]\s*[\u0600-\u06FF]|[\u0600-\u06FF]\s*[a-zA-Z]/), 'خلط', 'عربي وإنجليزي ملزوقين من غير مسافة.');
    const sents = s.split(/[.!؟?]\s+/).filter(function (x) { return x.trim().length; });
    sents.forEach(function (sn) {
      if (sn.split(/\s+/).length > 40) push(s.indexOf(sn.slice(0, 10)), 'طول', 'جملة طويلة (' + sn.split(/\s+/).length + ' كلمة) — الأفضل تقسيمها.');
    });
    return { issues: issues, words: s.trim().split(/\s+/).filter(Boolean).length, sentences: sents.length };
  }



  function aiBody(id, title, hint, btn) {
    return '<div class="hint">' + hint + '</div>' +
      '<div class="pbox"><b>النص</b><textarea id="' + id + 'In" rows="6" style="' + INP + '"></textarea></div>' +
      '<div class="filerow"><button type="button" id="' + id + 'Go" class="genbtn">' + btn + '</button>' +
      '<button type="button" id="' + id + 'Copy" class="ghost">انسخ النتيجة</button>' +
      '<button type="button" id="' + id + 'Use" class="ghost">حطها مكان النص</button></div>' +
      '<div class="pbox"><b>النتيجة</b><div id="' + id + 'Out" style="white-space:pre-wrap;line-height:1.9;min-height:60px" class="hint">لسه مفيش نتيجة.</div></div>' +
      '<div id="' + id + 'Msg" class="hint"></div>';
  }
  function aiBind(id, mode) {
    const go = $('#' + id + 'Go');
    if (!go) return;
    const resultOf = function () {
      const o = $('#' + id + 'Out');
      const t = o ? String(o.textContent || '').trim() : '';
      return (t && t !== 'لسه مفيش نتيجة.' && t.indexOf('بيتكتب') !== 0) ? t : '';
    };
    go.onclick = async function () {
      if (go._aiBusy) return;
      const t = val('#' + id + 'In');
      if (!t.trim()) {
        const o = $('#' + id + 'Out'); if (o) o.textContent = 'لسه مفيش نتيجة.';
        say('#' + id + 'Msg', 'اكتب النص الأول.'); return;
      }
      go._aiBusy = true; go.disabled = true;
      try { await aiRun(mode, t, '#' + id + 'Out', '#' + id + 'Msg'); }
      finally { go._aiBusy = false; go.disabled = false; }
    };
    const cp = $('#' + id + 'Copy');
    if (cp) cp.onclick = async function () {
      const t = resultOf();
      if (!t) { say('#' + id + 'Msg', 'مفيش نتيجة تنسخها لسه.'); return; }
      say('#' + id + 'Msg', (await copy(t)) ? 'اتنسخت.' : 'مش قادر أنسخ.');
    };
    const us = $('#' + id + 'Use');
    if (us) us.onclick = function () {
      const t = resultOf(), i = $('#' + id + 'In');
      if (!t) { say('#' + id + 'Msg', 'مفيش نتيجة تحطها مكان النص لسه.'); return; }
      if (i) { i.value = t; say('#' + id + 'Msg', 'النتيجة بقت في خانة النص.'); }
    };
  }

  reg('writingassistant', 'مساعد الكتابة', '✍', {
    body: function () {
      return aiBody('wa', 'مساعد الكتابة', 'بسّط النص أو وسّعه أو اختصره بذكاء المنصة نفسه (نفس المحرك اللي في الشات). مفيش مفتاح ولا اشتراك.', 'اشتغل على النص') +
        '<div class="filerow" style="gap:6px"><button type="button" class="ghost" data-wa="simplify">بسّط</button><button type="button" class="ghost" data-wa="detail">وسّع</button><button type="button" class="ghost" data-wa="shorten">اختصر</button></div>';
    },
    bind: function () {
      let mode = 'simplify';
      aiBind('wa', mode);
      document.querySelectorAll('[data-wa]').forEach(function (b) {
        b.onclick = function () { mode = b.getAttribute('data-wa'); aiBind('wa', mode); const g = $('#waGo'); if (g) g.click(); };
      });
    }
  });

  reg('rewriter', 'إعادة الصياغة', '🔁', {
    body: function () { return aiBody('rw', 'إعادة الصياغة', 'بيعيد صياغة النص بنفس المعنى وبكلمات وترتيب مختلف، عن طريق ذكاء المنصة نفسه.', 'أعد الصياغة'); },
    bind: function () { aiBind('rw', 'rephrase'); }
  });

  reg('translate', 'استوديو الترجمة', '🌍', {
    body: function () { return aiBody('tr', 'استوديو الترجمة', 'ترجمة عربي ↔ إنجليزي طبيعية بذكاء المنصة نفسه، والمصطلحات التقنية بتفضل زي ما هي.', 'ترجم'); },
    bind: function () { aiBind('tr', 'translate'); }
  });

  reg('storywriter', 'كتابة القصص', '📖', {
    body: function () {
      return '<div class="hint">اكتب بداية القصة والأداة تكمّلها بذكاء المنصة، أو ابدأ من هيكل جاهز (شخصية · مكان · مشكلة · حل) وبعدين كمّل.</div>' +
        '<div class="pbox"><b>هيكل سريع</b><div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<input id="swHero" style="' + INP + ';max-width:130px" placeholder="البطل" />' +
        '<input id="swPlace" style="' + INP + ';max-width:130px" placeholder="المكان" />' +
        '<input id="swProb" style="' + INP + ';max-width:150px" placeholder="المشكلة" />' +
        '<button type="button" id="swBuild" class="ghost">كوّن البداية</button></div></div>' +
        '<div class="pbox"><b>القصة</b><textarea id="swIn" rows="7" style="' + INP + '" placeholder="اكتب أول سطرين وخلي الأداة تكمّل..."></textarea></div>' +
        '<div class="filerow"><button type="button" id="swGo" class="genbtn">كمّل القصة</button><button type="button" id="swCopy" class="ghost">انسخ</button><button type="button" id="swDl" class="ghost">نزّل</button></div>' +
        '<div class="pbox"><b>التكملة</b><div id="swOut" style="white-space:pre-wrap;line-height:1.9;min-height:60px" class="hint">لسه مفيش تكملة.</div></div>' +
        '<div id="swMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#swGo');
      if (!go) return;
      let last = '';
      $('#swBuild').onclick = function () {
        const h = val('#swHero').trim() || 'طفل', p = val('#swPlace').trim() || 'قرية صغيرة', pr = val('#swProb').trim() || 'ضاع منه شيء غالي';
        const ta = $('#swIn');
        if (ta) ta.value = 'في ' + p + '، كان ' + h + ' بيعيش يومه عادي. وفي صباح واحد اكتشف إن ' + pr + '. قرر إنه مايسكتش، وبدأ يدوّر على حل. ';
      };
      let swBusy = false;
      go.onclick = async function () {
        if (swBusy) return;
        const t = val('#swIn');
        if (!t.trim()) {
          last = '';
          const o = $('#swOut'); if (o) o.textContent = 'لسه مفيش تكملة.';
          say('#swMsg', 'اكتب بداية القصة الأول.'); return;
        }
        swBusy = true; go.disabled = true;
        let r = '';
        try { r = await aiRun('story', t, '#swOut', '#swMsg'); }
        finally { swBusy = false; go.disabled = false; }
        last = r || '';
        if (r) say('#swMsg', 'التكملة جاهزة. تقدر تنزّلها أو تنسخها.');
      };
      $('#swCopy').onclick = async function () {
        if (!last) { say('#swMsg', 'مفيش تكملة تنسخها لسه.'); return; }
        say('#swMsg', (await copy(last)) ? 'اتنسخت.' : 'مش قادر أنسخ.');
      };
      $('#swDl').onclick = function () {
        if (!last) { say('#swMsg', 'كمّل القصة الأول عشان تنزّلها.'); return; }
        dl('story.txt', (val('#swIn') || '') + '\n\n' + last);
      };
    }
  });

  window.__tools60j = ['doceditor', 'grammar', 'presentation', 'writingassistant', 'rewriter', 'translate', 'storywriter'];
})();
