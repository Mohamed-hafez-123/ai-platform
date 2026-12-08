// أدوات البحث والذكاء: مساعد بحث، استوديو PDF، بحث ويب، تحليل بيانات، استوديو برومبت، ملخّص ملفات، تنظيم معرفة.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const TA = INP + ';min-height:90px;resize:vertical;line-height:1.7';
  // الرسالة دي كانت بتتطبع مع أي خطأ حتى وإحنا على اللايف، فالمستخدم بيقرا «جرّبها بعد النشر» وهو على الموقع.\n  const LIVE = 'السيرفر اتأخر في الرد — جرّب تاني بعد شوية.';
  // هيدر الجلسة لازم يتبعت، وإلا السيرفر بيحسب المستخدم المسجّل ضيف ويحسبله من حد ١٠ طلبات.
  const authHeaders = async () => ({ 'content-type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) });
  const post = async (url, body) => {
    const r = await fetch(url, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(body || {}) });
    const j = await r.json().catch(function () { return null; });
    if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
    return j;
  };
  // بث: الموجز بيظهر وهو بيتكتب بدل مربع فاضي + زرار عالق لحد ما التوليد يخلص.
  // لو السيرفر رجّع رد عادي (خطأ قبل البث) بنقراه عادي، فمفيش مسار بيتكسر.
  const streamChat = async (body, onText) => {
    const r = await fetch('/api/chat', { method: 'POST', headers: await authHeaders(), body: JSON.stringify(Object.assign({}, body, { stream: true })) });
    const ct = String(r.headers.get('content-type') || '');
    if (ct.indexOf('ndjson') < 0) {
      const j = await r.json().catch(function () { return null; });
      if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
      if (onText) onText(String(j.reply || ''));
      return { reply: String(j.reply || ''), sources: Array.isArray(j.sources) ? j.sources : [], checked: Array.isArray(j.sourcesAll) ? j.sourcesAll : [] };
    }
    const rd = r.body.getReader(), dec = new TextDecoder();
    let buf = '', full = '', err = '', sources = [], checked = [];
    for (;;) {
      const step = await rd.read();
      if (step.done) break;
      buf += dec.decode(step.value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let o = null; try { o = JSON.parse(line); } catch (e) { continue; }
        if (o.t === 'd') { full += o.v; if (onText) onText(full); }
        else if (o.t === 'r') { full = ''; if (onText) onText(''); }
        else if (o.t === 'err') err = o.v;
        else if (o.t === 'end') { sources = o.sources || []; checked = o.sourcesAll || []; }
      }
    }
    if (!full.trim() && err) throw new Error(err);
    return { reply: full.trim(), sources: sources, checked: checked };
  };
  const askAI = async (q, search, onText) => {
    const r = await streamChat({ messages: [{ role: 'user', content: q }], useSearch: !!search, allSources: true }, onText);
    return { reply: r.reply, sources: r.sources, checked: r.checked };
  };
  // A link the answer never cites is still worth showing next to a research answer, as long as it is
  // labelled as what was checked rather than as what backs the text. Empty stays a clear sentence,
  // never a blank box.
  // مفيش مصادر خالص ← قسم المصادر بيتشال من الصفحة بدل ما يفضل ظاهر ومكتوب جواه «مفيش مصادر»،
  // عشان القارئ مايشوفش صندوق فاضي ولا يستنتج إن فيه مصادر متخبية.
  const paintSources = (el, r) => {
    const box = $(el);
    if (!box) return '';
    const sect = box.closest ? box.closest('.pbox') : null;
    const show = () => { if (sect) sect.style.display = ''; };
    const hide = () => { if (sect) sect.style.display = 'none'; };
    const srcs = realSources(r.sources), chk = realSources(r.checked);
    if (srcs.length) { show(); box.innerHTML = srcList(srcs); return 'خلص — ' + srcs.length + ' مصدر.'; }
    if (chk.length) {
      show();
      box.innerHTML = '<div class="hint" style="margin-bottom:6px">الرد ده مجاش باستشهاد من المحرك، دي الصفحات اللي اتفحصت فعلًا (بلينكاتها):</div>' + srcList(chk);
      return 'خلص — ' + chk.length + ' صفحة اتفحصت، من غير استشهاد.';
    }
    hide();
    box.innerHTML = '';
    return 'خلص — من غير مصادر.';
  };
  // علامة [n] في النص لازم تشاور على مصدر موجود فعلًا في القايمة اللي بتتعرض.
  // لو مفيش مصادر، العلامات بتتشال خالص — قراءة [1] جنب «مفيش مصادر» بتوهم القارئ بمصدر مش موجود.
  const cleanCites = (text, sources) => {
    const max = realSources(sources).length;
    const out = String(text || '').replace(/\s*\[(\d{1,2})\]/g, function (m, n) {
      const k = Number(n);
      return k >= 1 && k <= max ? m : '';
    }).replace(/[ \t]{2,}/g, ' ');
    return stripClaims(out, sources);
  };
  // مصدر من غير لينك مش مصدر: اسم جهة اتدفن في القايمة بيدي القارئ إحساس بمصدر مش موجود.
  const hasUrl = (s) => /^https?:\/\//i.test(String((s && s.url) || ''));
  const realSources = (list) => (list || []).filter(hasUrl);
  // من غير أي مصدر حقيقي: أي جملة بتنسب رقم أو كلام لجهة (وزارة/يونسكو/البنك الدولي/…) بتتشال،
  // لأن ده أخطر من استشهاد فاضي — بيبان كأن وراه مصدر رسمي.
  const CLAIM = /(حسب|وفق|طبق|تقارير|تقرير|تشير|أشارت|اشارت|ذكرت|دراسة|دراسات|بيانات|إحصاء|احصاء|منظمة)/;
  const ORG = /(وزارة|يونسكو|اليونسكو|UNESCO|البنك الدولي|World Bank|IDSC|بنك|مجلس|أكاديمية|اكاديمية|معهد|اتحاد|جمعية|صندوق|جهاز|منظمة|مركز|هيئة|جامعة|مؤسسة|الاتصالات|التعليم العالي)/i;
  const ORG_G = new RegExp(ORG.source, 'gi');
  const stripClaims = (text, sources) => {
    const hay = (sources || []).map(function (s3) { return String((s3 && (s3.title || '')) + ' ' + ((s3 && s3.url) || '')); }).join(' ').toLowerCase();
    return String(text || '').split(/(?<=[.!؟\n])\s+/).filter(function (s2) {
      if (!(CLAIM.test(s2) && ORG.test(s2))) return true;
      if (/\[\d{1,2}\]/.test(s2)) return true;            // فيه استشهاد حقيقي جنبه
      const orgs = s2.match(ORG_G) || [];
      return orgs.some(function (o) { return hay.indexOf(o.toLowerCase()) >= 0; });
    }).join(' ');
  };
  const srcList = (sources) => realSources(sources).map(function (s, i) {
    const t = esc(s.title || s.url || 'مصدر');
    const u = s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener" style="color:#a78bfa;word-break:break-all">' + esc(s.url) + '</a>' : '';
    return '<div style="margin:6px 0;font-size:12.5px"><b>[' + (i + 1) + ']</b> ' + t + '<br />' + u + '</div>';
  }).join('');

  // ── مساعد البحث ──────────────────────────────────────────────────────────
  reg('research', 'مساعد البحث', '✦', {
    body: function () {
      return '<div class="hint">اكتب الموضوع، وهو يبني خطة بحث (أسئلة) وينفّذها ويرجّعلك موجز منظّم بمصادره. البحث بيشتغل على محرك المنصة (بدون مفتاح).</div>' +
        '<input id="rsTopic" style="' + INP + '" placeholder="الموضوع (مثال: أثر الذكاء الاصطناعي على التعليم في مصر)" />' +
        '<div class="pbox"><b>خطة البحث</b><div id="rsPlan" class="hint">اكتب الموضوع واضغط «خطة البحث».</div></div>' +
        '<div class="filerow"><button type="button" id="rsPlanBtn" class="ghost">✦ خطة البحث</button><button type="button" id="rsGo" class="genbtn" style="flex:1;min-width:0">🔎 ابحث</button></div>' +
        '<div class="pbox"><b>الموجز</b><div id="rsOut" class="hint">لسه مفيش نتيجة.</div></div>' +
        '<div class="pbox"><b>المصادر</b><div id="rsSrc" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="rsDl" class="ghost">⬇ نزّل الموجز</button></div>' +
        '<div id="rsMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#rsGo');
      if (!go) return;
      let plan = [], brief = '', sources = [];
      const QUESTIONS = [
        'إيه أهم التعريفات والأرقام الحالية عن الموضوع؟',
        'مين أهم الجهات أو الأمثلة العملية المرتبطة بيه؟',
        'إيه أبرز الفوائد وأبرز التحديات؟',
        'إيه آخر التطورات أو الأخبار خلال آخر سنة؟',
        'إيه التوصيات أو الخطوات العملية اللي تتفيد بيها؟'
      ];
      const buildPlan = function () {
        const t = val('#rsTopic').trim();
        if (!t) { say('#rsMsg', 'اكتب الموضوع الأول.'); return; }
        plan = QUESTIONS.map(function (q, i) { return (i + 1) + '. ' + q.replace('الموضوع', '«' + t + '»'); });
        $('#rsPlan').innerHTML = plan.map(function (p) { return '<div style="margin:4px 0;font-size:12.5px">' + esc(p) + '</div>'; }).join('');
        say('#rsMsg', 'الخطة جاهزة (' + plan.length + ' أسئلة).');
      };
      $('#rsPlanBtn').onclick = buildPlan;
      go.onclick = async function () {
        const t = val('#rsTopic').trim();
        if (!t) { say('#rsMsg', 'اكتب الموضوع الأول.'); return; }
        if (!plan.length) buildPlan();
        say('#rsMsg', 'بيدوّر…');
        const q = 'اعمل موجز بحث منظّم عن: ' + t + '\nغطّي النقاط دي بإيجاز:\n' + plan.join('\n') + '\nاكتب بالعربي، بعناوين قصيرة. ممنوع تمامًا تذكر أي جهة (وزارة/بنك/مجلس/هيئة/مركز/جامعة/مؤسسة/أكاديمية) أو أي نسبة أو رقم منسوب لمصدر لو مفيش لينك حقيقي في المصادر، وممنوع توعد بأرقام أو مصادر مش موجودة. واذكر [1] [2] جوه الكلام لكل مصدر تستخدمه.';
        try {
          const r = await askAI(q, true, function (t) {
            if (!t) return;
            $('#rsOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.8">' + mdLite(cleanCites(t, [])) + '</div>';
            say('#rsMsg', 'بيكتب الموجز…');
          });
          sources = realSources(r.sources.length ? r.sources : r.checked);
          brief = cleanCites(r.reply, sources);
          $('#rsOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.8">' + mdLite(brief) + '</div>';
          say('#rsMsg', paintSources('#rsSrc', r));
        } catch (e) {
          // السبب الحقيقي (حد يومي/خدمة مشغولة) بيظهر زي ما هو بدل ما نقول «جرّب تاني».
          const m = String(window.arErr(e) || '');
          say('#rsMsg', /^HTTP\s*\d/.test(m) || !m ? LIVE : m);
        }
      };
      $('#rsDl').onclick = function () {
        if (!brief) { say('#rsMsg', 'اعمل بحث الأول.'); return; }
        const md = '# ' + val('#rsTopic').trim() + '\n\n' + brief + '\n\n## المصادر\n' + sources.map(function (s, i) { return (i + 1) + '. ' + (s.title || '') + ' — ' + (s.url || ''); }).join('\n');
        dl('بحث.md', md); say('#rsMsg', 'نزل الموجز.');
      };
    }
  });

  // ── استوديو PDF ──────────────────────────────────────────────────────────
  reg('pdfstudio', 'استوديو PDF', '▤', {
    body: function () {
      return '<div class="hint">افتح PDF أو DOCX أو TXT، يطلعلك نصه كامل تقدر تبحث جواه وتنزّله، وتلخّصه. الملفات الكبيرة بيتقرا منها أول 60 ألف حرف (حد السيرفر).</div>' +
        '<div class="filerow"><input type="file" id="pdFile" accept=".pdf,.docx,.txt,.md,.csv" style="' + INP + ';padding:8px" /></div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="pdQ" style="' + INP + ';flex:1;min-width:0" placeholder="دوّر على كلمة جوه النص" /><button type="button" id="pdFind" class="ghost" style="flex:0 0 auto;width:auto">🔍</button></div>' +
        '<div class="pbox"><b>النص</b><div id="pdInfo" class="hint">لسه مفيش ملف.</div><div id="pdText" style="font-size:12.5px;line-height:1.9;max-height:260px;overflow:auto;white-space:pre-wrap;margin-top:6px"></div></div>' +
        '<div class="pbox"><b>الملخّص</b><div id="pdSum" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="pdAi" class="ghost">✨ لخّص بالمحرك</button><button type="button" id="pdDl" class="ghost">⬇ نزّل النص</button></div>' +
        '<div id="pdMsg" class="hint"></div>';
    },
    bind: function () {
      const f = $('#pdFile');
      if (!f) return;
      let text = '';
      const paint = function () {
        $('#pdText').textContent = text;
        say('#pdInfo', text ? text.length.toLocaleString('en-US') + ' حرف · ' + text.split(/\s+/).filter(Boolean).length.toLocaleString('en-US') + ' كلمة' : 'لسه مفيش ملف.');
      };
      const localRead = function (file) {
        return new Promise(function (res, rej) {
          const fr = new FileReader();
          fr.onload = function () { res(String(fr.result || '')); };
          fr.onerror = function () { rej(new Error('تعذر قراءة الملف')); };
          fr.readAsText(file);
        });
      };
      f.onchange = async function () {
        const file = f.files && f.files[0];
        if (!file) return;
        say('#pdMsg', 'بيقرا…');
        try {
          if (/\.(txt|md|csv)$/i.test(file.name)) {
            text = await localRead(file);
          } else {
            if (file.size > 3 * 1024 * 1024) throw new Error('الحد 3 ميجا');
            const b64 = await new Promise(function (res, rej) {
              const fr = new FileReader();
              fr.onload = function () { res(String(fr.result || '').split(',')[1] || ''); };
              fr.onerror = function () { rej(new Error('تعذر قراءة الملف')); };
              fr.readAsDataURL(file);
            });
            const j = await post('/api/extract', { name: file.name, data: b64 });
            text = String(j.text || '');
            if (j.truncated) say('#pdMsg', 'الملف طويل — اتقرا أول ' + Number(j.chars).toLocaleString('en-US') + ' حرف.');
          }
          paint();
          if (!text) say('#pdMsg', 'الملف مفيهوش نص واضح (يمكن يكون صور ممسوحة).');
          else say('#pdMsg', 'تم.');
        } catch (e) {
          say('#pdMsg', (/\.(pdf|docx)$/i.test(file.name) ? LIVE + ' ' : '') + window.arErr(e));
        }
      };
      $('#pdFind').onclick = function () {
        const q = val('#pdQ').trim();
        if (!q || !text) { say('#pdMsg', 'افتح ملف واكتب كلمة.'); return; }
        const low = text.toLowerCase(), k = q.toLowerCase();
        let i = 0, n = 0, first = -1;
        while ((i = low.indexOf(k, i)) >= 0) { if (first < 0) first = i; n++; i += k.length; }
        if (!n) { say('#pdMsg', 'مفيش «' + q + '» في النص.'); return; }
        const from = Math.max(0, first - 60);
        $('#pdText').textContent = text.slice(from, first + 220);
        say('#pdMsg', n + ' مرة — أول مرة عند حرف ' + first + '.');
      };
      $('#pdAi').onclick = async function () {
        if (!text) { say('#pdMsg', 'افتح ملف الأول.'); return; }
        say('#pdSum', 'بيلخّص…');
        // بث بدل طلب واحد طويل: الملخّص بيظهر وهو بيتكتب، ومفيش «بيلخّص…» عالقة لو السيرفر اتأخر.
        try {
          const q = 'لخّص المستند ده في نقاط قصيرة وواضحة بالعربي (٥ لـ٨ نقاط)، وبعدهم سطر واحد لأهم رقم أو استنتاج. المستند:\n<<<\n' + text.slice(0, 8000) + '\n>>>';
          let acc = '';
          const r = await askAI(q, false, function (t) {
            if (!t) return;
            acc = t;
            const el = $('#pdSum'); if (el) el.innerHTML = mdLite(t);
          });
          const out = String((r && r.reply) || acc || '').trim();
          const el = $('#pdSum');
          if (!out) { say('#pdSum', 'المحرك رجّع رد فاضي — جرّب تاني.'); return; }
          if (el) el.innerHTML = mdLite(out);
        } catch (e) {
          say('#pdSum', window.arErr(e) || LIVE);
        }
      };
      $('#pdDl').onclick = function () {
        if (!text) { say('#pdMsg', 'افتح ملف الأول.'); return; }
        dl('نص-الملف.txt', text);
      };
    }
  });

  // ── بحث ويب ──────────────────────────────────────────────────────────────
  reg('webresearch', 'بحث ويب', '▦', {
    body: function () {
      return '<div class="hint">سؤال واحد، وإجابة مختصرة بمصادرها مع اللينكات. الأسئلة اللي سألتها بتتحفظ عندك.</div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="wrQ" style="' + INP + ';flex:1;min-width:0" placeholder="اكتب سؤالك…" /><button type="button" id="wrGo" class="genbtn" style="flex:0 0 auto;width:auto">ابحث</button></div>' +
        '<div class="pbox"><b>الإجابة</b><div id="wrOut" class="hint">—</div></div>' +
        '<div class="pbox"><b>المصادر</b><div id="wrSrc" class="hint">—</div></div>' +
        '<div class="pbox"><b>آخر أسئلتك</b><div id="wrHist" class="hint">—</div></div>' +
        '<div id="wrMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#wrGo');
      if (!go) return;
      const KEY = 'webResearchHist';
      let hist = store.get(KEY, []);
      const paintHist = function () {
        const h = $('#wrHist');
        if (!h) return;
        if (!hist.length) { h.textContent = '—'; return; }
        h.innerHTML = hist.slice(0, 8).map(function (q, i) {
          return '<div style="margin:4px 0"><button type="button" class="ghost" data-wq="' + i + '" style="width:auto;max-width:100%;text-align:right;font-size:12px">' + esc(q.slice(0, 60)) + '</button></div>';
        }).join('');
        h.querySelectorAll('[data-wq]').forEach(function (b) {
          b.onclick = function () { $('#wrQ').value = hist[Number(b.getAttribute('data-wq'))]; };
        });
      };
      go.onclick = async function () {
        const q = val('#wrQ').trim();
        if (!q) { say('#wrMsg', 'اكتب سؤال الأول.'); return; }
        say('#wrMsg', 'بيدوّر…');
        say('#wrOut', '…');
        try {
          const r = await askAI(q + '\nجاوب باختصار (٥–٨ أسطر) واذكر رقم المصدر [1] [2] بعد كل معلومة.', true, function (t) {
            if (!t) return;
            $('#wrOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.8">' + mdLite(cleanCites(t, [])) + '</div>';
            say('#wrMsg', 'بيكتب…');
          });
          $('#wrOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.8">' + mdLite(cleanCites(r.reply, r.sources)) + '</div>';
          const msg = paintSources('#wrSrc', r);
          hist = [q].concat(hist.filter(function (x) { return x !== q; })).slice(0, 20);
          store.set(KEY, hist);
          paintHist();
          say('#wrMsg', msg);
        } catch (e) {
          say('#wrOut', '—');
          const m = String(window.arErr(e) || '');
          say('#wrMsg', /^HTTP\s*\d/.test(m) || !m ? LIVE : m);
        }
      };
      paintHist();
    }
  });

  // ── تحليل البيانات ───────────────────────────────────────────────────────
  reg('dataanalyzer', 'تحليل البيانات', '📊', {
    body: function () {
      return '<div class="hint">الصق CSV (أو ارفع ملف) وهو يطلعلك إحصاء كل عمود — المتوسط والأقل والأكتر والقيم المختلفة — ورسم بياني لأول عمود رقمي. كل الحساب جوه المتصفح.</div>' +
        '<textarea id="daText" rows="5" style="' + INP + '" placeholder="الاسم,المبيعات,الشهر\nأحمد,1200,يناير\nسارة,1800,يناير\nعلي,900,فبراير"></textarea>' +
        '<div class="filerow" style="margin-top:8px"><input type="file" id="daFile" accept=".csv,.txt" style="' + INP + ';padding:8px" /></div>' +
        '<label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="daHead" /> السطر الأول عنوان (مش بيانات)</label>' +
        '<button type="button" id="daGo" class="genbtn" style="margin-top:8px">↻ حلّل البيانات</button>' +
        '<div class="pbox"><b>ملخص</b><div id="daSum" class="hint">لسه مفيش تحليل.</div></div>' +
        '<div class="pbox"><b>الرسم</b><canvas id="daChart" width="640" height="220" style="width:100%;height:auto;border-radius:12px;background:rgba(255,255,255,.03)"></canvas></div>' +
        '<div class="pbox"><b>أول صفوف</b><div id="daTable" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="daDl" class="ghost">⬇ نزّل التحليل</button></div>' +
        '<div id="daMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#daGo');
      if (!go) return;
      let report = '';
      const parse = function (raw) {
        const lines = String(raw).split(/\r?\n/).filter(function (l) { return l.trim(); });
        if (!lines.length) return null;
        const d = [',', ';', '\t'].map(function (x) { return [x, lines[0].split(x).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
        const rows = lines.map(function (l) { return l.split(d).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }); });
        return { rows: rows, delim: d };
      };
      const isNumCell = function (v) { return v !== '' && isFinite(Number(String(v).replace(/[,\s]/g, ''))); };
      // عنوان ولا داتا؟ عنوان = كل خلايا السطر الأول نص، وفيه عمود تحته أرقام كلها، ومفيش خلية من
      // السطر الأول بتتكرر تحته في نفس العمود. غير كده بيفضل «مفيش عنوان» عشان ما نبلعش أول سطر بيانات.
      const looksHeader = function (rows) {
        if (!rows || rows.length < 2) return false;
        const first = rows[0];
        if (!first.length || first.some(function (v) { return v === '' || isNumCell(v); })) return false;
        const dup = first.some(function (v, i) { return rows.slice(1).some(function (r) { return (r[i] || '') === v; }); });
        if (dup) return false;
        return first.some(function (_, i) {
          const below = rows.slice(1).map(function (r) { return r[i] || ''; }).filter(Boolean);
          return below.length > 0 && below.every(isNumCell);
        });
      };
      const num = function (s) { const n = Number(String(s).replace(/[,\s]/g, '')); return isFinite(n) && String(s).trim() !== '' ? n : null; };
      const analyze = function () {
        const p = parse(val('#daText'));
        if (!p || !p.rows.length) { say('#daMsg', 'الصق بيانات فيها سطر واحد على الأقل.'); return; }
        const cb = $('#daHead');
        const hasHead = !!(cb && cb.checked);
        // أسماء الأعمدة تتبع الخيار: لو مفيش عنوان بنسمّيها «عمود 1، عمود 2» وكل سطر يبقى صف بيانات،
        // وعدد الصفوف في الملخص هو نفسه عدد الصفوف اللي بتتعرض تحت — مفيش تناقض في نفس الشاشة.
        p.head = hasHead ? p.rows[0] : p.rows[0].map(function (_, i) { return 'عمود ' + (i + 1); });
        p.body = hasHead ? p.rows.slice(1) : p.rows;
        if (!p.body.length) { say('#daMsg', 'محتاج سطر بيانات واحد على الأقل بعد سطر العنوان.'); return; }
        const cols = p.head.map(function (h, i) {
          const vals = p.body.map(function (r) { return r[i] == null ? '' : r[i]; });
          const nums = vals.map(num).filter(function (n) { return n !== null; });
          const isNum = nums.length >= Math.max(2, Math.floor(vals.length * 0.6));
          if (isNum) {
            const sum = nums.reduce(function (a, b) { return a + b; }, 0);
            return { name: h || ('عمود ' + (i + 1)), kind: 'num', n: nums.length, sum: sum, mean: sum / nums.length, min: Math.min.apply(null, nums), max: Math.max.apply(null, nums) };
          }
          const uniq = {};
          vals.forEach(function (v) { if (v) uniq[v] = (uniq[v] || 0) + 1; });
          const top = Object.keys(uniq).sort(function (a, b) { return uniq[b] - uniq[a]; })[0] || '';
          return { name: h || ('عمود ' + (i + 1)), kind: 'txt', n: vals.filter(Boolean).length, uniq: Object.keys(uniq).length, top: top, topCount: uniq[top] || 0 };
        });
        const f = function (n) { return Math.round(n * 100) / 100; };
        report = 'عدد الصفوف: ' + p.body.length + ' · الأعمدة: ' + p.head.length + '\n' +
          cols.map(function (c) {
            return c.kind === 'num'
              ? '• ' + c.name + ': متوسط ' + f(c.mean) + ' · أقل ' + f(c.min) + ' · أكتر ' + f(c.max) + ' · مجموع ' + f(c.sum) + ' (' + c.n + ' قيمة)'
              : '• ' + c.name + ': ' + c.uniq + ' قيمة مختلفة · الأكثر «' + c.top + '» (' + c.topCount + ' قيمة)';
          }).join('\n');
        $('#daSum').innerHTML = '<div style="white-space:pre-wrap;font-size:12.5px;line-height:1.9">' + esc(report) + '</div>';
        $('#daTable').innerHTML = '<div style="overflow:auto"><table style="border-collapse:collapse;font-size:12px;min-width:100%"><tr>' +
          p.head.map(function (h) { return '<th style="padding:6px;background:rgba(139,92,246,.16);white-space:nowrap;text-align:right">' + esc(h) + '</th>'; }).join('') + '</tr>' +
          p.body.slice(0, 8).map(function (r) {
            return '<tr>' + p.head.map(function (_, i) { return '<td style="padding:6px;border-top:1px solid rgba(255,255,255,.07);white-space:nowrap">' + esc(r[i] == null ? '' : r[i]) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</table></div>';
        // chart: first numeric column
        const ci = cols.findIndex(function (c) { return c.kind === 'num'; });
        const cv = $('#daChart');
        if (cv && cv.getContext) {
          const ctx = cv.getContext('2d');
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.direction = 'rtl';
          ctx.textAlign = 'right';
          if (ci < 0) {
            ctx.fillStyle = 'rgba(255,255,255,.5)';
            ctx.font = '16px system-ui';
            ctx.fillText('مفيش عمود أرقام ترسمه', cv.width - 20, 60);
          } else {
            const vals = p.body.slice(0, 24).map(function (r) { return num(r[ci]); }).filter(function (n) { return n !== null; });
            const max = Math.max.apply(null, vals) || 1;
            const w = Math.floor((cv.width - 20) / Math.max(1, vals.length));
            vals.forEach(function (v, i) {
              const h = Math.round((v / max) * (cv.height - 64));
              const g = ctx.createLinearGradient(0, cv.height - 24 - h, 0, cv.height - 24);
              g.addColorStop(0, '#a78bfa'); g.addColorStop(1, '#7c3aed');
              ctx.fillStyle = g;
              ctx.fillRect(10 + i * w, cv.height - 24 - h, Math.max(3, w - 4), h);
            });
            ctx.fillStyle = 'rgba(255,255,255,.65)';
            ctx.font = '13px system-ui';
            ctx.fillText(cols[ci].name + ' — أعلى قيمة ' + max, cv.width - 10, 20);
          }
        }
        say('#daMsg', 'خلص التحليل.' + (hasHead ? '' : ' (مفيش سطر عنوان — الأعمدة اتسمّت عمود 1، عمود 2… علّم الخيار لو السطر الأول عنوان.)'));
      };
      go.onclick = analyze;
      // الخيار بيتظبط لوحده على أي مدخل جديد، والمستخدم يقدر يغيّره ويشوف النتيجة على طول.
      const autoHead = function () {
        const p = parse(val('#daText'));
        const cb = $('#daHead');
        if (cb && p && p.rows.length) cb.checked = looksHeader(p.rows);
      };
      const ta = $('#daText');
      if (ta) ta.addEventListener('input', autoHead);
      const hcb = $('#daHead');
      if (hcb) hcb.addEventListener('change', function () { if (val('#daText').trim()) analyze(); });
      $('#daFile').onchange = function () {
        const file = this.files && this.files[0];
        if (!file) return;
        const fr = new FileReader();
        fr.onload = function () { $('#daText').value = String(fr.result || ''); autoHead(); analyze(); };
        fr.onerror = function () { say('#daMsg', 'تعذر قراءة الملف.'); };
        fr.readAsText(file);
      };
      $('#daDl').onclick = function () {
        if (!report) { say('#daMsg', 'حلّل بيانات الأول.'); return; }
        dl('تحليل-البيانات.txt', report);
      };
    }
  });

  // ── استوديو البرومبت ─────────────────────────────────────────────────────
  reg('promptstudio', 'استوديو برومبت', '✎', {
    body: function () {
      return '<div class="hint">املا الخانات وهو يبني برومبت مرتّب ويقيّم قوته، وتقدر تحفظه كقالب ترجعله.</div>' +
        '<input id="psRole" style="' + INP + ';margin-bottom:6px" placeholder="الدور (مثال: مدرّس رياضيات للمرحلة الثانوية)" />' +
        '<input id="psTask" style="' + INP + ';margin-bottom:6px" placeholder="المهمة (مثال: اشرح درس النهايات)" />' +
        '<textarea id="psCtx" rows="2" style="' + TA + ';margin-bottom:6px" placeholder="السياق (لمين؟ إيه الخلفية؟)"></textarea>' +
        '<input id="psCons" style="' + INP + ';margin-bottom:6px" placeholder="قيود (الطول · اللغة · اللي ممنوع)" />' +
        '<input id="psFmt" style="' + INP + '" placeholder="شكل المخرَج (جدول · نقاط · خطوات · كود)" />' +
        '<div class="filerow" style="gap:6px;margin-top:8px;align-items:center"><button type="button" id="psGo" class="genbtn" style="flex:1;min-width:0">✦ ابني البرومبت</button><button type="button" id="psSave" class="ghost" style="flex:0 0 auto;width:auto">احفظ</button></div>' +
        '<div class="pbox"><b>البرومبت</b><div id="psOut" class="hint">—</div></div>' +
        '<div class="pbox"><b>التقييم</b><div id="psScore" class="hint">—</div></div>' +
        '<div class="pbox"><b>قوالبي</b><div id="psList" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="psCopy" class="ghost">نسخ</button><button type="button" id="psDl" class="ghost">⬇ نزّل</button></div>' +
        '<div id="psMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#psGo');
      if (!go) return;
      const KEY = 'promptTemplates';
      let cur = '';
      const build = function () {
        const role = val('#psRole').trim(), task = val('#psTask').trim(), ctx = val('#psCtx').trim(), cons = val('#psCons').trim(), fmt = val('#psFmt').trim();
        const parts = [];
        if (role) parts.push('الدور: ' + role + '.');
        parts.push('المهمة: ' + (task || '[اكتب المهمة]') + '.');
        if (ctx) parts.push('السياق: ' + ctx + '.');
        if (cons) parts.push('القيود: ' + cons + '.');
        if (fmt) parts.push('شكل المخرَج: ' + fmt + '.');
        parts.push('اكتب بالعربي الفصيح المبسّط، ولو المعلومة مش متأكد منها قول كده.');
        cur = parts.join('\n');
        $('#psOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.9">' + mdLite(cur) + '</div>';
        const checks = [
          ['حدّدت الدور', !!role], ['حدّدت المهمة', !!task], ['فيه سياق', !!ctx],
          ['فيه قيود', !!cons], ['حدّدت شكل المخرَج', !!fmt],
          ['الطول مناسب (٤٠ حرف على الأقل)', cur.length >= 40],
          ['مفيش كلمات غامضة (حاجة · شوية · كذا)', !/حاجة|شوية|كذا|حاجات/.test(cur)]
        ];
        const ok = checks.filter(function (c) { return c[1]; }).length;
        const pct = Math.round(ok / checks.length * 100);
        $('#psScore').innerHTML = '<div style="font-size:12.5px;margin-bottom:6px"><b>' + pct + '%</b> (' + ok + ' من ' + checks.length + ')</div>' +
          checks.map(function (c) { return '<div style="font-size:12px;margin:3px 0">' + (c[1] ? '✅' : '⬜') + ' ' + c[0] + '</div>'; }).join('');
        say('#psMsg', 'تم.');
      };
      const paintList = function () {
        const l = $('#psList');
        if (!l) return;
        const list = store.get(KEY, []);
        if (!list.length) { l.textContent = '—'; return; }
        l.innerHTML = list.map(function (t, i) {
          return '<div style="margin:5px 0;display:flex;gap:6px;align-items:center"><button type="button" class="ghost" data-pl="' + i + '" style="width:auto;flex:1;min-width:0;text-align:right;font-size:12px">' + esc(t.title.slice(0, 40)) + '</button>' +
            '<button type="button" class="ghost" data-pd="' + i + '" style="width:auto">✕</button></div>';
        }).join('');
        l.querySelectorAll('[data-pl]').forEach(function (b) {
          b.onclick = function () { cur = store.get(KEY, [])[Number(b.getAttribute('data-pl'))].text; $('#psOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.9">' + mdLite(cur) + '</div>'; };
        });
        l.querySelectorAll('[data-pd]').forEach(function (b) {
          b.onclick = function () { const l2 = store.get(KEY, []); l2.splice(Number(b.getAttribute('data-pd')), 1); store.set(KEY, l2); paintList(); };
        });
      };
      go.onclick = build;
      $('#psSave').onclick = function () {
        if (!cur) { say('#psMsg', 'ابني البرومبت الأول.'); return; }
        const list = store.get(KEY, []);
        list.unshift({ title: val('#psTask').trim() || cur.slice(0, 30), text: cur });
        store.set(KEY, list.slice(0, 20));
        paintList();
        say('#psMsg', 'اتحفظ في قوالبي.');
      };
      $('#psCopy').onclick = async function () { if (cur && await copy(cur)) say('#psMsg', 'اتنسخ.'); };
      $('#psDl').onclick = function () { if (cur) dl('prompt.txt', cur); };
      paintList();
    }
  });

  // ── ملخّص الملفات ────────────────────────────────────────────────────────
  reg('filesummary', 'ملخّص الملفات', '🗒', {
    body: function () {
      return '<div class="hint">الصق نص أو افتح ملف (TXT · MD · PDF · DOCX) وهو يطلعلك أهم الجمل بترتيبها في النص، وبنسبة اختصار. التلخيص ده بيشتغل من غير إنترنت.</div>' +
        '<textarea id="fsText" rows="6" style="' + INP + '" placeholder="الصق النص هنا…"></textarea>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:8px"><input type="file" id="fsFile" accept=".txt,.md,.csv,.pdf,.docx" style="' + INP + ';padding:8px;flex:1;min-width:0" />' +
        '<input id="fsN" type="number" min="2" max="12" value="5" style="' + INP + ';max-width:70px" /><button type="button" id="fsGo" class="genbtn" style="flex:0 0 auto;width:auto">↻ لخّص</button></div>' +
        '<div class="pbox"><b>الملخّص</b><div id="fsOut" class="hint">—</div></div>' +
        '<div class="pbox"><b>الأرقام</b><div id="fsStat" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="fsDl" class="ghost">⬇ نزّل الملخّص</button></div>' +
        '<div id="fsMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#fsGo');
      if (!go) return;
      let out = '';
      const STOP = ('في من على عن إلى الى مع هذا هذه ذلك التي الذي اللي كان كانت يكون هو هي هم أنا أنت نحن كل بعض غير بين حتى أو او ثم لكن كما قد لقد ما لا لم لن إن ان أن قد و لكن أيضا أيضاً حيث عند منذ خلال بعد قبل فوق تحت أي اي هو وهي the of and to in a is are was were be for on with as by at it this that from or an not').split(/\s+/);
      const norm = function (w) { return String(w).replace(/[\u064b-\u0652]/g, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase(); };
      const summarize = function () {
        const text = val('#fsText').trim();
        if (text.length < 80) { say('#fsMsg', 'النص قصير — محتاج ٨٠ حرف على الأقل.'); return; }
        const sents = text.split(/(?<=[.!؟?])\s+|\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 25; });
        if (sents.length < 2) { say('#fsMsg', 'مقدرتش أقسّم النص لجمل كفاية.'); return; }
        const freq = {};
        text.split(/\s+/).forEach(function (w) {
          const n = norm(w);
          if (n.length < 3 || STOP.indexOf(n) >= 0) return;
          freq[n] = (freq[n] || 0) + 1;
        });
        const scored = sents.map(function (s, i) {
          const ws = s.split(/\s+/).map(norm).filter(function (n) { return n.length >= 3 && STOP.indexOf(n) < 0; });
          const sc = ws.reduce(function (a, n) { return a + (freq[n] || 0); }, 0) / Math.sqrt(ws.length || 1);
          return { i: i, s: s, sc: sc };
        });
        const n = Math.max(2, Math.min(12, Number(val('#fsN')) || 5));
        const picked = scored.slice().sort(function (a, b) { return b.sc - a.sc; }).slice(0, n).sort(function (a, b) { return a.i - b.i; });
        out = picked.map(function (p) { return '• ' + p.s; }).join('\n');
        $('#fsOut').innerHTML = '<div style="white-space:pre-wrap;font-size:13px;line-height:1.9">' + mdLite(out) + '</div>';
        const words = text.split(/\s+/).filter(Boolean).length;
        const kept = picked.reduce(function (a, p) { return a + p.s.split(/\s+/).length; }, 0);
        say('#fsStat', words.toLocaleString('en-US') + ' كلمة في الأصل · الملخّص ' + kept + ' كلمة · اختصار ' + Math.max(1, Math.round((1 - kept / words) * 100)) + '% · ' + sents.length + ' جملة');
        say('#fsMsg', 'خلص.');
      };
      go.onclick = summarize;
      $('#fsFile').onchange = async function () {
        const file = this.files && this.files[0];
        if (!file) return;
        say('#fsMsg', 'بيقرا…');
        try {
          if (/\.(txt|md|csv)$/i.test(file.name)) {
            const t = await new Promise(function (res, rej) {
              const fr = new FileReader();
              fr.onload = function () { res(String(fr.result || '')); };
              fr.onerror = function () { rej(new Error('تعذر القراءة')); };
              fr.readAsText(file);
            });
            $('#fsText').value = t;
            summarize();
          } else {
            const b64 = await new Promise(function (res, rej) {
              const fr = new FileReader();
              fr.onload = function () { res(String(fr.result || '').split(',')[1] || ''); };
              fr.onerror = function () { rej(new Error('تعذر القراءة')); };
              fr.readAsDataURL(file);
            });
            const j = await post('/api/extract', { name: file.name, data: b64 });
            $('#fsText').value = String(j.text || '');
            summarize();
          }
        } catch (e) {
          say('#fsMsg', (/\.(pdf|docx)$/i.test(file.name) ? LIVE + ' ' : '') + window.arErr(e));
        }
      };
      $('#fsDl').onclick = function () { if (out) dl('ملخص.txt', out); else say('#fsMsg', 'لخّص نص الأول.'); };
    }
  });

  // ── تنظيم المعرفة ────────────────────────────────────────────────────────
  reg('knowledgeorg', 'تنظيم المعرفة', '🗂', {
    body: function () {
      return '<div class="hint">ملاحظات بوسوم وروابط بينها، مع بحث سريع وتصدير Markdown. بتتحفظ عندك على الجهاز.</div>' +
        '<input id="koTitle" style="' + INP + ';margin-bottom:6px" placeholder="العنوان" />' +
        '<textarea id="koBody" rows="3" style="' + TA + ';margin-bottom:6px" placeholder="الملاحظة…"></textarea>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="koTags" style="' + INP + ';flex:1;min-width:0" placeholder="وسوم مفصولة بفاصلة" /><button type="button" id="koAdd" class="genbtn" style="flex:0 0 auto;width:auto">＋ ضيف</button></div>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:8px"><input id="koQ" style="' + INP + ';flex:1;min-width:0" placeholder="ابحث في ملاحظاتك" /><button type="button" id="koDl" class="ghost" style="flex:0 0 auto;width:auto">⬇ تصدير</button></div>' +
        '<div class="pbox"><b>ملاحظاتك</b><div id="koList" class="hint">لسه مفيش ملاحظات.</div></div>' +
        '<div id="koMsg" class="hint"></div>';
    },
    bind: function () {
      const add = $('#koAdd');
      if (!add) return;
      const KEY = 'koNotes';
      let notes = store.get(KEY, []);
      const paint = function () {
        const l = $('#koList');
        if (!l) return;
        const q = val('#koQ').trim().toLowerCase();
        const list = notes.filter(function (n) {
          return !q || (n.title + ' ' + n.body + ' ' + (n.tags || []).join(' ')).toLowerCase().indexOf(q) >= 0;
        });
        if (!list.length) { l.textContent = notes.length ? 'مفيش نتائج للبحث.' : 'لسه مفيش ملاحظات.'; return; }
        l.innerHTML = list.map(function (n) {
          const idx = notes.indexOf(n);
          const links = (n.links || []).map(function (k) { const t = notes[k]; return t ? esc(t.title) : ''; }).filter(Boolean).join(' · ');
          return '<div style="margin:8px 0;padding:8px;border-radius:12px;background:rgba(255,255,255,.04)">' +
            '<div style="font-size:13px"><b>' + esc(n.title) + '</b></div>' +
            ((n.tags || []).length ? '<div class="hint" style="margin-top:2px">' + n.tags.map(function (t) { return '#' + esc(t); }).join(' ') + '</div>' : '') +
            '<div style="font-size:12.5px;margin-top:4px;white-space:pre-wrap">' + esc(n.body.slice(0, 240)) + (n.body.length > 240 ? '…' : '') + '</div>' +
            (links ? '<div class="hint" style="margin-top:4px">🔗 مرتبط بـ: ' + links + '</div>' : '') +
            '<div class="filerow" style="gap:6px;margin-top:6px"><button type="button" class="ghost" data-kd="' + idx + '" style="width:auto">✕ امسح</button>' +
            '<select data-kl="' + idx + '" style="' + INP + ';max-width:150px"><option value="">🔗 اربط بـ…</option>' +
            notes.map(function (o, j) { return j === idx ? '' : '<option value="' + j + '">' + esc(o.title.slice(0, 26)) + '</option>'; }).join('') + '</select></div></div>';
        }).join('');
        l.querySelectorAll('[data-kd]').forEach(function (b) {
          b.onclick = function () { notes.splice(Number(b.getAttribute('data-kd')), 1); store.set(KEY, notes); paint(); };
        });
        l.querySelectorAll('[data-kl]').forEach(function (s) {
          s.onchange = function () {
            const i = Number(s.getAttribute('data-kl')), j = Number(s.value);
            if (s.value === '' || isNaN(j)) return;
            const a = notes[i], b = notes[j];
            a.links = a.links || []; b.links = b.links || [];
            if (a.links.indexOf(j) < 0) a.links.push(j);
            if (b.links.indexOf(i) < 0) b.links.push(i);
            store.set(KEY, notes); paint();
          };
        });
      };
      add.onclick = function () {
        const t = val('#koTitle').trim(), b = val('#koBody').trim();
        if (!t) { say('#koMsg', 'اكتب عنوان.'); return; }
        notes.unshift({
          title: t, body: b,
          tags: val('#koTags').split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean),
          links: [], at: Date.now()
        });
        store.set(KEY, notes);
        $('#koTitle').value = ''; $('#koBody').value = ''; $('#koTags').value = '';
        paint();
        say('#koMsg', 'اتحفظت.');
      };
      $('#koQ').oninput = paint;
      $('#koDl').onclick = function () {
        if (!notes.length) { say('#koMsg', 'مفيش ملاحظات تصدّرها.'); return; }
        const md = notes.map(function (n) {
          return '## ' + n.title + '\n' + ((n.tags || []).length ? '_' + n.tags.join(' · ') + '_\n' : '') + n.body + '\n';
        }).join('\n');
        dl('ملاحظات.md', md);
      };
      paint();
    }
  });
})();
