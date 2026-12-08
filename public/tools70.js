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
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop();
        for (const line of lines) {
          const t = line.trim();
          if (!t) continue;
          try {
            const o = JSON.parse(t);
            if (o.t === 'd' && o.v) { acc += o.v; if (out) out.textContent = acc; }
            if (o.t === 'error' && o.v && msg) msg.textContent = o.v;
          } catch (e) {}
        }
      }
      if (!acc) throw new Error('مفيش نتيجة');
      return acc;
    } catch (e) {
      if (out) out.textContent = '';
      if (msg) msg.textContent = 'مش قادر أوصل لخدمة الذكاء دلوقتي — ' + window.arErr(e) + ' على النسخة المنشورة بيشتغل، ومحليًا محتاج السيرفر.';
      return '';
    }
  }

  reg('doceditor', 'محرر المستندات', '📃', {
    body: function () {
      return '<div class="hint">مستند بسيط بعنوان ونص منسّق، وعدّاد كلمات، وتصدير TXT أو Markdown أو HTML.</div>' +
        '<div class="pbox"><b>العنوان</b><input id="deT" style="' + INP + '" placeholder="عنوان المستند" /></div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<button type="button" class="ghost" data-cmd="bold"><b>غامق</b></button>' +
        '<button type="button" class="ghost" data-cmd="italic"><i>مائل</i></button>' +
        '<button type="button" class="ghost" data-cmd="underline">تحته خط</button>' +
        '<button type="button" class="ghost" data-cmd="insertUnorderedList">قائمة</button>' +
        '<button type="button" class="ghost" data-cmd="formatBlock:h2">عنوان</button>' +
        '<button type="button" class="ghost" data-cmd="removeFormat">مسح التنسيق</button>' +
        '</div>' +
        '<div class="pbox"><b>النص</b><div id="deBody" contenteditable="true" style="min-height:220px;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.03);outline:none;line-height:1.9">اكتب هنا...</div></div>' +
        '<div class="filerow"><button type="button" id="deTxt" class="ghost">⬇ TXT</button><button type="button" id="deMd" class="ghost">⬇ Markdown</button><button type="button" id="deHtml" class="genbtn">⬇ HTML</button></div>' +
        '<div id="deMsg" class="hint"></div>';
    },
    bind: function () {
      const body = $('#deBody');
      if (!body) return;
      document.querySelectorAll('[data-cmd]').forEach(function (b) {
        b.onclick = function () {
          const c = b.getAttribute('data-cmd');
          if (c.indexOf('formatBlock:') === 0) document.execCommand('formatBlock', false, c.split(':')[1]);
          else document.execCommand(c, false, null);
          body.focus();
        };
      });
      const words = function () { return (body.innerText || '').trim().split(/\s+/).filter(Boolean).length; };
      const name = function () { return (val('#deT').trim() || 'مستند').replace(/[\\/:*?"<>|]/g, '-'); };
      $('#deTxt').onclick = function () { dl(name() + '.txt', (val('#deT') ? val('#deT') + '\n\n' : '') + body.innerText); };
      $('#deMd').onclick = function () {
        let md = '# ' + (val('#deT') || 'مستند') + '\n\n';
        body.childNodes.forEach(function (n) {
          const t = (n.textContent || '').trim();
          if (!t) return;
          if (n.nodeName === 'H1' || n.nodeName === 'H2' || n.nodeName === 'H3') md += '## ' + t + '\n\n';
          else if (n.nodeName === 'UL') md += Array.from(n.querySelectorAll('li')).map(function (li) { return '- ' + li.textContent.trim(); }).join('\n') + '\n\n';
          else md += t + '\n\n';
        });
        dl(name() + '.md', md, 'text/markdown;charset=utf-8');
      };
      $('#deHtml').onclick = function () {
        const html = '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><title>' + esc(val('#deT')) + '</title>' +
          '<style>body{font-family:Tahoma,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.9;color:#1a1a1a}h1{color:#4c1d95}</style>' +
          '<h1>' + esc(val('#deT') || 'مستند') + '</h1>' + body.innerHTML + '</html>';
        dl(name() + '.html', html, 'text/html;charset=utf-8');
      };
      body.oninput = function () { say('#deMsg', words() + ' كلمة'); };
      say('#deMsg', '0 كلمة');
    }
  });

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

  reg('grammar', 'مدقق القواعد', '✓', {
    body: function () {
      return '<div class="hint">فحص فوري للنص: مسافات زيادة، ترقيم ناقص، كلمات مكرّرة، خلط عربي وإنجليزي، وجمل طويلة. القواعد دي مبنية على قواعد ثابتة، مش نموذج ذكاء اصطناعي — ومكتوب ده بصراحة.</div>' +
        '<div class="pbox"><b>النص</b><textarea id="grIn" rows="7" style="' + INP + '">الطالب  كتب الدرس ، وبعدها راح  المدرسة.الدرس كان سهل جدا</textarea></div>' +
        '<div class="filerow"><button type="button" id="grGo" class="genbtn">🔍 افحص</button><button type="button" id="grFix" class="ghost">صلّح الأساسيات</button></div>' +
        '<div class="pbox"><b>النتيجة</b><div id="grOut" class="hint">لسه مفيش فحص.</div></div>' +
        '<div id="grMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#grGo');
      if (!go) return;
      go.onclick = function () {
        const t = val('#grIn');
        if (!t.trim()) { say('#grMsg', 'اكتب نص الأول.'); return; }
        const r = checkText(t);
        const out = $('#grOut');
        if (!out) return;
        if (!r.issues.length) { out.innerHTML = '<b>مفيش مشاكل واضحة في القواعد الأساسية.</b><div class="hint">' + r.words + ' كلمة · ' + r.sentences + ' جملة</div>'; return; }
        out.innerHTML = '<b>' + r.issues.length + ' ملاحظة</b> · ' + r.words + ' كلمة · ' + r.sentences + ' جملة' +
          r.issues.slice(0, 20).map(function (x) { return '<div style="margin:4px 0"><span class="hint">[' + esc(x.type) + ']</span> ' + esc(x.msg) + '</div>'; }).join('');
      };
      const fix = $('#grFix');
      if (fix) fix.onclick = function () {
        let t = val('#grIn');
        t = t.replace(/\s{2,}/g, ' ').replace(/\s+([،؛.!؟?])/g, '$1').replace(/([،؛.!؟?])(\S)/g, '$1 $2').trim();
        t = t.replace(/(\b[\u0600-\u06FF]{2,}\b)\s+\1/g, '$1');
        const ta = $('#grIn'); if (ta) ta.value = t;
        say('#grMsg', 'اتصلّحت الأساسيات: المسافات والترقيم والكلمات المكرّرة. راجع النص تاني.');
      };
    }
  });

  reg('presentation', 'صانع العروض', '📊', {
    body: function () {
      return '<div class="hint">شرائح بسيطة: عنوان + نقاط لكل شريحة، تتنقّل بينها، وتنزّلها ملف HTML بيفتح في أي متصفح وبيتشغّل بالأسهم.</div>' +
        '<div class="pbox"><b>شرائحك</b><textarea id="prIn" rows="6" style="' + INP + '" placeholder="مقدمة | الفكرة الأساسية&#10;المشكلة | بطء التنفيذ; صعوبة المتابعة&#10;الحل | أتمتة الخطوات"></textarea>' +
        '<div class="hint">كل سطر = شريحة. الشكل: العنوان | نقطة ; نقطة ; نقطة</div></div>' +
        '<div class="filerow"><button type="button" id="prGo" class="genbtn">↻ اعرض</button><button type="button" id="prPrev" class="ghost">‹ السابقة</button><button type="button" id="prNext" class="ghost">التالية ›</button><button type="button" id="prDl" class="ghost">⬇ HTML</button></div>' +
        '<div class="pbox"><b>الشريحة</b><div id="prStage" style="min-height:200px;border-radius:14px;background:linear-gradient(135deg,rgba(124,92,255,.25),rgba(37,99,235,.25));padding:18px;display:flex;flex-direction:column;justify-content:center"></div></div>' +
        '<div id="prMsg" class="hint"></div>';
    },
    bind: function () {
      const stage = $('#prStage');
      if (!stage) return;
      let slides = [], at = 0;
      const parse = function () {
        slides = val('#prIn').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
          const p = l.split('|');
          return { t: (p[0] || '').trim(), b: (p[1] || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean) };
        });
        at = 0;
      };
      const paint = function () {
        if (!slides.length) { stage.innerHTML = '<div class="hint">اكتب شريحة واحدة على الأقل.</div>'; return; }
        const s = slides[at];
        stage.innerHTML = '<div style="font-size:19px;font-weight:700;margin-bottom:10px">' + esc(s.t) + '</div>' +
          (s.b.length ? '<ul style="margin:0;padding-inline-start:18px;line-height:1.9">' + s.b.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
          '<div class="hint" style="margin-top:10px">شريحة ' + (at + 1) + ' من ' + slides.length + '</div>';
      };
      $('#prGo').onclick = function () { parse(); paint(); say('#prMsg', slides.length + ' شريحة.'); };
      $('#prPrev').onclick = function () { if (at > 0) { at--; paint(); } };
      $('#prNext').onclick = function () { if (at < slides.length - 1) { at++; paint(); } };
      $('#prDl').onclick = function () {
        if (!slides.length) { say('#prMsg', 'اعمل الشرائح الأول.'); return; }
        const html = '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><title>عرض</title>' +
          '<style>body{margin:0;font-family:Tahoma,sans-serif;background:#0f0d1a;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh}' +
          '.s{display:none;max-width:820px;padding:40px;border-radius:20px;background:linear-gradient(135deg,#2a1d5e,#1b2a6b)}.s.on{display:block}' +
          'h2{font-size:30px;margin:0 0 18px}li{line-height:2;font-size:18px}.n{opacity:.6;margin-top:16px;font-size:13px}</style>' +
          slides.map(function (s, i) { return '<section class="s' + (i === 0 ? ' on' : '') + '"><h2>' + esc(s.t) + '</h2>' + (s.b.length ? '<ul>' + s.b.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '<div class="n">' + (i + 1) + ' / ' + slides.length + '</div></section>'; }).join('') +
          '<script>let i=0;const S=[...document.querySelectorAll(".s")];addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){S[i].classList.remove("on");i=(i+(e.key==="ArrowRight"?1:-1)+S.length)%S.length;S[i].classList.add("on")}});</script></html>';
        dl('slides.html', html, 'text/html;charset=utf-8');
      };
    }
  });

  function aiBody(id, title, hint, btn) {
    return '<div class="hint">' + hint + '</div>' +
      '<div class="pbox"><b>النص</b><textarea id="' + id + 'In" rows="6" style="' + INP + '"></textarea></div>' +
      '<div class="filerow"><button type="button" id="' + id + 'Go" class="genbtn">' + btn + '</button>' +
      '<button type="button" id="' + id + 'Copy" class="ghost">📋 انسخ النتيجة</button>' +
      '<button type="button" id="' + id + 'Use" class="ghost">↩ حطها مكان النص</button></div>' +
      '<div class="pbox"><b>النتيجة</b><div id="' + id + 'Out" style="white-space:pre-wrap;line-height:1.9;min-height:60px" class="hint">لسه مفيش نتيجة.</div></div>' +
      '<div id="' + id + 'Msg" class="hint"></div>';
  }
  function aiBind(id, mode) {
    const go = $('#' + id + 'Go');
    if (!go) return;
    go.onclick = function () {
      const t = val('#' + id + 'In');
      if (!t.trim()) { say('#' + id + 'Msg', 'اكتب النص الأول.'); return; }
      aiRun(mode, t, '#' + id + 'Out', '#' + id + 'Msg');
    };
    const cp = $('#' + id + 'Copy');
    if (cp) cp.onclick = async function () { const o = $('#' + id + 'Out'); say('#' + id + 'Msg', (await copy(o ? o.textContent : '')) ? 'اتنسخت.' : 'مش قادر أنسخ.'); };
    const us = $('#' + id + 'Use');
    if (us) us.onclick = function () { const o = $('#' + id + 'Out'), i = $('#' + id + 'In'); if (o && i && o.textContent) { i.value = o.textContent; say('#' + id + 'Msg', 'النتيجة بقت في خانة النص.'); } };
  }

  reg('writingassistant', 'مساعد الكتابة', '✍', {
    body: function () {
      return aiBody('wa', 'مساعد الكتابة', 'بسّط النص أو وسّعه أو اختصره بذكاء المنصة نفسه (نفس المحرك اللي في الشات). مفيش مفتاح ولا اشتراك.', '✨ اشتغل على النص') +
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
    body: function () { return aiBody('rw', 'إعادة الصياغة', 'بيعيد صياغة النص بنفس المعنى وبكلمات وترتيب مختلف، عن طريق ذكاء المنصة نفسه.', '🔁 أعد الصياغة'); },
    bind: function () { aiBind('rw', 'rephrase'); }
  });

  reg('translate', 'استوديو الترجمة', '🌍', {
    body: function () { return aiBody('tr', 'استوديو الترجمة', 'ترجمة عربي ↔ إنجليزي طبيعية بذكاء المنصة نفسه، والمصطلحات التقنية بتفضل زي ما هي.', '🌍 ترجم'); },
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
        '<div class="filerow"><button type="button" id="swGo" class="genbtn">▶ كمّل القصة</button><button type="button" id="swCopy" class="ghost">📋 انسخ</button><button type="button" id="swDl" class="ghost">⬇ نزّل</button></div>' +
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
      go.onclick = async function () {
        const t = val('#swIn');
        if (!t.trim()) { say('#swMsg', 'اكتب بداية القصة الأول.'); return; }
        const r = await aiRun('continue', t, '#swOut', '#swMsg');
        if (r) { last = r; say('#swMsg', 'التكملة جاهزة. تقدر تنزّلها أو تنسخها.'); }
      };
      $('#swCopy').onclick = async function () { const o = $('#swOut'); say('#swMsg', (await copy(o ? o.textContent : '')) ? 'اتنسخت.' : 'مش قادر أنسخ.'); };
      $('#swDl').onclick = function () { const o = $('#swOut'); dl('story.txt', (val('#swIn') || '') + '\n\n' + (o ? o.textContent : '')); };
    }
  });

  window.__tools60j = ['doceditor', 'grammar', 'presentation', 'writingassistant', 'rewriter', 'translate', 'storywriter'];
})();
