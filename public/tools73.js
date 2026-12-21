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
  // الرسالة دي كانت بتتطبع مع أي خطأ حتى وإحنا على اللايف، فالمستخدم بيقرا «جرّبها بعد النشر» وهو على الموقع.
  const LIVE = 'السيرفر اتأخر في الرد — جرّب تاني بعد شوية.';
  // هيدر الجلسة لازم يتبعت، وإلا السيرفر بيحسب المستخدم المسجّل ضيف ويحسبله من حد ١٠ طلبات.
  const authHeaders = async () => ({ 'content-type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) });
  const post = async (url, body) => {
    // سقف زمني: ملف كبير على نت ضعيف كان بيسيب «جاري القراءة» شغالة للأبد.
    const ctl = new AbortController();
    const tm = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 120000);
    try {
      const r = await fetch(url, { method: 'POST', signal: ctl.signal, headers: await authHeaders(), body: JSON.stringify(body || {}) });
      const j = await r.json().catch(function () { return null; });
      if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
      return j;
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('الملف كبر على الاتصال — جرّب ملف أصغر أو نت أقوى.');
      throw e;
    } finally { clearTimeout(tm); }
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
        '<div class="filerow"><button type="button" id="rsPlanBtn" class="ghost">خطة البحث</button><button type="button" id="rsGo" class="genbtn" style="flex:1;min-width:0">ابحث</button></div>' +
        '<div class="pbox"><b>الموجز</b><div id="rsOut" class="hint">لسه مفيش نتيجة.</div></div>' +
        '<div class="pbox"><b>المصادر</b><div id="rsSrc" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="rsDl" class="ghost">نزّل الموجز</button></div>' +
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
      const clearResearch = function () {
        plan = []; brief = ''; sources = [];
        const pl = $('#rsPlan'); if (pl) pl.innerHTML = 'اكتب الموضوع واضغط «خطة البحث».';
        const o = $('#rsOut'); if (o) o.innerHTML = 'لسه مفيش نتيجة.';
        const sb = $('#rsSrc');
        if (sb) { sb.innerHTML = '—'; const sect = sb.closest ? sb.closest('.pbox') : null; if (sect) sect.style.display = ''; }
      };
      const buildPlan = function () {
        const t = val('#rsTopic').trim();
        if (!t) { clearResearch(); say('#rsMsg', 'اكتب الموضوع الأول.'); return; }
        plan = QUESTIONS.map(function (q, i) { return (i + 1) + '. ' + q.replace('الموضوع', '«' + t + '»'); });
        $('#rsPlan').innerHTML = plan.map(function (p) { return '<div style="margin:4px 0;font-size:12.5px">' + esc(p) + '</div>'; }).join('');
        say('#rsMsg', 'الخطة جاهزة (' + plan.length + ' أسئلة).');
      };
      $('#rsPlanBtn').onclick = buildPlan;
      let rsBusy = false;
      go.onclick = async function () {
        if (rsBusy) return;
        const t = val('#rsTopic').trim();
        if (!t) { clearResearch(); say('#rsMsg', 'اكتب الموضوع الأول.'); return; }
        if (!plan.length) buildPlan();
        rsBusy = true; go.disabled = true;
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
          // الموجز والمصادر القدام بيتمسحوا مع الخطأ بدل ما يفضلوا باينين كأنهم نتيجة البحث ده.
          brief = ''; sources = [];
          const o2 = $('#rsOut'); if (o2) o2.innerHTML = 'لسه مفيش نتيجة.';
          const sb2 = $('#rsSrc');
          if (sb2) { sb2.innerHTML = '—'; const sect2 = sb2.closest ? sb2.closest('.pbox') : null; if (sect2) sect2.style.display = 'none'; }
          // السبب الحقيقي (حد يومي/خدمة مشغولة) بيظهر زي ما هو بدل ما نقول «جرّب تاني».
          const m = String(window.arErr(e) || '');
          say('#rsMsg', /^HTTP\s*\d/.test(m) || !m ? LIVE : m);
        } finally { rsBusy = false; go.disabled = false; }
      };
      $('#rsDl').onclick = function () {
        if (!brief) { say('#rsMsg', 'اعمل بحث الأول.'); return; }
        const md = '# ' + val('#rsTopic').trim() + '\n\n' + brief + '\n\n## المصادر\n' + sources.map(function (s, i) { return (i + 1) + '. ' + (s.title || '') + ' — ' + (s.url || ''); }).join('\n');
        dl('بحث.md', md); say('#rsMsg', 'نزل الموجز.');
      };
    }
  });

  // ── استوديو PDF ──────────────────────────────────────────────────────────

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
      let wrBusy = false;
      go.onclick = async function () {
        if (wrBusy) return;
        const q = val('#wrQ').trim();
        if (!q) {
          say('#wrOut', '—');
          const sb0 = $('#wrSrc');
          if (sb0) { sb0.innerHTML = '—'; const sect0 = sb0.closest ? sb0.closest('.pbox') : null; if (sect0) sect0.style.display = 'none'; }
          say('#wrMsg', 'اكتب سؤال الأول.'); return;
        }
        wrBusy = true; go.disabled = true;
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
          const sb3 = $('#wrSrc');
          if (sb3) { sb3.innerHTML = '—'; const sect3 = sb3.closest ? sb3.closest('.pbox') : null; if (sect3) sect3.style.display = 'none'; }
          const m = String(window.arErr(e) || '');
          say('#wrMsg', /^HTTP\s*\d/.test(m) || !m ? LIVE : m);
        } finally { wrBusy = false; go.disabled = false; }
      };
      paintHist();
    }
  });

  // ── تحليل البيانات ───────────────────────────────────────────────────────
  reg('dataanalyzer', 'تحليل البيانات', '📊', {
    body: function () {
      // ترتيب المرجع: كروت المؤشرات فوق، وبعدها الرسم، وبعدها الجدول، وبعدها الزرارين —
      // وصندوق البيانات بقى تحت في قسم «بياناتك» بدل ما يكون أول حاجة في الشاشة.
      return '<div class="nx-sub">لوحة تحليلات — كل الحساب جوه المتصفح</div>' +
        '<div id="daSample" class="da-sample" hidden><span><b>عيّنة تجريبية</b> — الأرقام اللي تحت مثال جاهز، مش بياناتك.</span><button type="button" id="daSampleX" class="ghost">امسح العيّنة</button></div>' +
        '<div id="daSum"><div class="hint">لسه مفيش تحليل — حط بياناتك تحت، أو دوس «شوف مثال».</div></div>' +
        '<div class="nx-chart" style="margin-top:12px"><h4 id="daChartTitle">الرسم البياني</h4>' +
        '<div class="nx-bars" id="daBars"><div class="hint">—</div></div></div>' +
        '<div class="nx-panel" style="margin-top:12px"><h4 id="daTableTitle">الجدول</h4><div id="daTable" class="hint">—</div></div>' +
        '<div class="nx-row" style="margin-top:12px;gap:8px"><button type="button" id="daDl" class="nx-btn ghost" style="flex:1">تصدير تقرير</button>' +
        '<button type="button" id="daAsk" class="nx-btn" style="flex:1">اسأل عن البيانات</button></div>' +
        '<div class="da-sec">بياناتك</div>' +
        '<textarea id="daText" rows="5" style="' + INP + '" placeholder="الصق جدول CSV هنا…"></textarea>' +
        '<div class="hint" style="margin-top:4px">أول سطر ممكن يكون أسماء الأعمدة — علّم الخيار لو هو عنوان.</div>' +
        '<div class="nx-row" style="margin-top:10px;gap:8px"><button type="button" id="daUp" class="nx-btn ghost" style="flex:1">ارفع ملف CSV</button>' +
        '<button type="button" id="daDemo" class="nx-btn ghost" style="flex:1">شوف مثال</button></div>' +
        '<input type="file" id="daFile" accept=".csv,.txt" hidden />' +
        '<label style="display:flex;gap:10px;align-items:center;margin-top:10px;font-size:13px;cursor:pointer;min-height:44px;padding:4px 0"><input type="checkbox" id="daHead" style="width:22px;height:22px;flex:0 0 auto;margin:0" /> <span>السطر الأول عنوان (مش بيانات)</span></label>' +
        '<button type="button" id="daGo" class="nx-btn" style="margin-top:10px">↻ حلّل البيانات</button>' +
        '<div class="nx-panel" style="margin-top:12px"><h4>تفاصيل الأعمدة</h4><div id="daRep" class="hint">—</div></div>' +
        '<div id="daMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#daGo');
      if (!go) return;
      const upBtn = $('#daUp');
      if (upBtn) upBtn.onclick = function () { const f = $('#daFile'); if (f) f.click(); };
      let report = '';
      // محلّل CSV حقيقي: الحقل المقتبس ممكن يكون جواه فاصلة أو سطر جديد أو علامة تنصيص
      // مضاعفة ("")، فالتقسيم على السطور ثم الفواصل كان بيبوّظ أي ملف فيه اسم زي «أحمد, محمد».
      const parse = function (raw) {
        const text = String(raw == null ? '' : raw).replace(/^\uFEFF/, '');
        if (!text.trim()) return null;
        // الفاصل بيتحدد من أول سجل، والفواصل اللي جوه علامات تنصيص مش بتتحسب.
        const counts = { ',': 0, ';': 0, '\t': 0 };
        let q0 = false;
        for (let i = 0; i < text.length; i++) {
          const c = text[i];
          if (c === '"') { if (q0 && text[i + 1] === '"') i++; else q0 = !q0; continue; }
          if (q0) continue;
          if (c === '\n') break;
          if (c === ',' || c === ';' || c === '\t') counts[c]++;
        }
        const d = [',', ';', '\t'].sort(function (a, b) { return counts[b] - counts[a]; })[0];
        const rows = [];
        let row = [], cur = '', inQ = false, quoted = false, afterQ = false, touched = false;
        const pushField = function () { row.push(quoted ? cur : cur.trim()); cur = ''; quoted = false; afterQ = false; };
        const pushRow = function () { pushField(); rows.push(row); row = []; touched = false; };
        for (let i = 0; i < text.length; i++) {
          const c = text[i];
          if (inQ) {
            if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
            else if (c === '"') { inQ = false; afterQ = true; }
            else cur += c;
            continue;
          }
          if (c === '"' && !quoted && cur.trim() === '') { inQ = true; quoted = true; cur = ''; touched = true; continue; }
          if (c === d) { pushField(); touched = true; continue; }
          if (c === '\r' || c === '\n') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            pushRow();
            continue;
          }
          if (afterQ && (c === ' ' || c === '\t')) continue;
          cur += c; touched = true;
        }
        if (touched || cur !== '' || row.length || quoted) pushRow();
        const clean = rows.filter(function (r) { return !(r.length === 1 && r[0] === ''); });
        if (!clean.length) return null;
        return { rows: clean, delim: d, unclosed: inQ };
      };
      const ar2en = function (t) {
        return String(t).replace(/[\u0660-\u0669]/g, function (x) { return String(x.charCodeAt(0) - 0x660); })
          .replace(/[\u06F0-\u06F9]/g, function (x) { return String(x.charCodeAt(0) - 0x6f0); })
          .replace(/٫/g, '.').replace(/٬/g, '');
      };
      // Infinity وNaN مش أرقام للتحليل: بيتعاملوا كقيم غير رقمية وبيتعدّوا في «اتجاهل» بدل
      // ما يطلعوا كنتيجة. والفاصلة العشرية في ملفات ; بتتقرأ عشري مش آلاف.
      const num = function (v, delim) {
        let t = ar2en(v == null ? '' : v).trim().replace(/\s+/g, '');
        if (t === '') return null;
        if (delim !== ',' && /^[+-]?\d+,\d+$/.test(t)) t = t.replace(',', '.');
        else t = t.replace(/,/g, '');
        if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
        const n = Number(t);
        return isFinite(n) ? n : null;
      };
      const isNumCell = function (v, delim) { return num(v, delim) !== null; };
      // عنوان ولا داتا؟ عنوان = كل خلايا السطر الأول نص، وفيه عمود تحته أرقام كلها، ومفيش خلية من
      // السطر الأول بتتكرر تحته في نفس العمود. غير كده بيفضل «مفيش عنوان» عشان ما نبلعش أول سطر بيانات.
      const looksHeader = function (rows, delim) {
        if (!rows || rows.length < 2) return false;
        const first = rows[0];
        if (!first.length || first.some(function (v) { return v === '' || isNumCell(v, delim); })) return false;
        const dup = first.some(function (v, i) { return rows.slice(1).some(function (r) { return (r[i] || '') === v; }); });
        if (dup) return false;
        return first.some(function (_, i) {
          const below = rows.slice(1).map(function (r) { return r[i] || ''; }).filter(Boolean);
          return below.length > 0 && below.every(function (v) { return isNumCell(v, delim); });
        });
      };
      // أي خطأ بيمسح التحليل القديم (ملخص وجدول ورسم وملف التنزيل) بدل ما يفضل باين
      // كأنه نتيجة البيانات الجديدة.
      const clearAnalysis = function (msg) {
        report = '';
        const ct0 = $('#daChartTitle'); if (ct0) ct0.textContent = 'الرسم البياني';
        const tt0 = $('#daTableTitle'); if (tt0) tt0.textContent = 'الجدول';
        const sum = $('#daSum'); if (sum) sum.innerHTML = '<div class="hint">لسه مفيش تحليل.</div>';
        const rp = $('#daRep'); if (rp) rp.innerHTML = '—';
        const tb = $('#daTable'); if (tb) tb.innerHTML = '—';
        const cv = $('#daChart');
        if (cv && cv.getContext) { try { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); } catch (e) {} }
        say('#daMsg', msg);
      };
      // العيّنة التجريبية عمرها ما تدخل الصندوق: بتتحلّل من متغير لوحده، وأي كتابة أو ملف من
      // المستخدم بيمسحها، فمفيش خلط بين أرقام المثال وأرقامه.
      const SAMPLE = 'اليوم,المبيعات,الطلبات\nالخميس,9400,248\nالجمعة,7800,201\nالسبت,6100,164\nالأحد,5200,140\nالاثنين,6900,182\nالثلاثاء,7400,196\nالأربعاء,5400,153';
      let sampleOn = false;
      const markSample = function (on) {
        sampleOn = !!on;
        const s = $('#daSample');
        if (s) s.hidden = !sampleOn;
      };
      const analyze = function (raw, isSample) {
        const p = parse(raw != null ? raw : val('#daText'));
        markSample(!!isSample);
        if (!p || !p.rows.length) { clearAnalysis('الصق بيانات فيها سطر واحد على الأقل.'); return; }
        const cb = $('#daHead');
        const hasHead = !!(cb && cb.checked);
        // أسماء الأعمدة تتبع الخيار: لو مفيش عنوان بنسمّيها «عمود 1، عمود 2» وكل سطر يبقى صف بيانات،
        // وعدد الصفوف في الملخص هو نفسه عدد الصفوف اللي بتتعرض تحت — مفيش تناقض في نفس الشاشة.
        // عرض الجدول من أوسع سطر: أعمدة زيادة في سطور البيانات مكانتش بتتحسب ولا بتتعرض.
        const width = Math.max.apply(null, p.rows.map(function (r) { return r.length; }));
        p.head = [];
        for (let i = 0; i < width; i++) p.head.push(hasHead && p.rows[0][i] ? p.rows[0][i] : 'عمود ' + (i + 1));
        p.body = hasHead ? p.rows.slice(1) : p.rows;
        if (!p.body.length) { clearAnalysis('محتاج سطر بيانات واحد على الأقل بعد سطر العنوان.'); return; }
        const cols = p.head.map(function (h, i) {
          const vals = p.body.map(function (r) { return r[i] == null ? '' : r[i]; });
          const nums = vals.map(function (v) { return num(v, p.delim); }).filter(function (n) { return n !== null; });
          const ignored = vals.filter(function (v) { return String(v).trim() !== '' && num(v, p.delim) === null; }).length;
          const isNum = nums.length >= Math.max(2, Math.floor(vals.length * 0.6));
          if (isNum) {
            const sum = nums.reduce(function (a, b) { return a + b; }, 0);
            let mean = 0;
            nums.forEach(function (x, k) { mean += (x - mean) / (k + 1); });
            return { name: h || ('عمود ' + (i + 1)), kind: 'num', n: nums.length, ignored: ignored, sum: sum, mean: mean, min: Math.min.apply(null, nums), max: Math.max.apply(null, nums) };
          }
          const uniq = {};
          vals.forEach(function (v) { if (v) uniq[v] = (uniq[v] || 0) + 1; });
          const top = Object.keys(uniq).sort(function (a, b) { return uniq[b] - uniq[a]; })[0] || '';
          return { name: h || ('عمود ' + (i + 1)), kind: 'txt', n: vals.filter(Boolean).length, uniq: Object.keys(uniq).length, top: top, topCount: uniq[top] || 0 };
        });
        const f = function (n) { if (!isFinite(n)) return 'أكبر من نطاق الحساب'; return Math.abs(n) >= 1e300 ? String(n) : Math.round(n * 100) / 100; };
        report = (isSample ? 'عيّنة تجريبية — الأرقام دي مش بياناتك، دي مثال جاهز من الشاشة.\n\n' : '') + 'عدد الصفوف: ' + p.body.length + ' · الأعمدة: ' + p.head.length + '\n' +
          cols.map(function (c) {
            return c.kind === 'num'
              ? '• ' + c.name + ': متوسط ' + f(c.mean) + ' · أقل ' + f(c.min) + ' · أكتر ' + f(c.max) + ' · مجموع ' + f(c.sum) + ' (' + c.n + ' قيمة' + (c.ignored ? ' · اتجاهل ' + c.ignored + ' قيمة غير رقمية' : '') + ')'
              : '• ' + c.name + ': ' + c.uniq + ' قيمة مختلفة · الأكثر «' + c.top + '» (' + c.topCount + ' قيمة)';
          }).join('\n');
        // كروت المؤشرات زي كارت «تحليل البيانات»: أرقام كبيرة في شبكة، والتفاصيل الكاملة تحتها.
        // لو الجدول فيه عمود مبيعات وعمود طلبات، الكروت بتطلع زي كارت المرجع بالظبط:
        // عدد الطلبات · إجمالي المبيعات · متوسط الطلب · أفعل يوم.
        const iSales = p.head.findIndex(function (h) { return /مبيع/.test(h); });
        const iOrd = p.head.findIndex(function (h) { return /طلب/.test(h); });
        const iDay = p.head.findIndex(function (h) { return /يوم|تاريخ/.test(h); });
        let kpis;
        if (iSales >= 0 && iOrd >= 0) {
          const sumOf = function (ci) {
            let t = 0;
            p.body.forEach(function (r) { const v = num(r[ci], p.delim); if (v !== null) t += v; });
            return t;
          };
          const sales = sumOf(iSales), orders = sumOf(iOrd);
          const avg = orders ? sales / orders : 0;
          let best = '', bestV = -Infinity;
          if (iDay >= 0) p.body.forEach(function (r) { const v = num(r[iSales], p.delim); if (v !== null && v > bestV) { bestV = v; best = r[iDay]; } });
          kpis = [
            ['عدد ' + (p.head[iOrd] || 'الطلبات'), orders.toLocaleString('en-US')],
            ['إجمالي ' + (p.head[iSales] || 'المبيعات'), sales >= 1000 ? (Math.round(sales / 100) / 10) + 'K' : String(Math.round(sales))],
            ['متوسط ' + (p.head[iOrd] || 'الطلب'), String(Math.round(avg * 10) / 10)],
            [best ? 'أفعل يوم' : 'أعلى ' + (p.head[iSales] || 'قيمة'), best || String(f(bestV))]
          ];
        } else {
          kpis = [['الصفوف', String(p.body.length)], ['الأعمدة', String(p.head.length)]];
          const firstNum = cols.find(function (c) { return c.kind === 'num'; });
          const firstTxt = cols.find(function (c) { return c.kind === 'txt'; });
          if (firstNum) {
            kpis.push(['متوسط ' + firstNum.name, String(f(firstNum.mean))]);
            kpis.push(['أعلى ' + firstNum.name, String(f(firstNum.max))]);
          } else if (firstTxt) {
            kpis.push(['قيم مختلفة', String(firstTxt.uniq)]);
            kpis.push(['الأكثر «' + firstTxt.top + '»', String(firstTxt.topCount)]);
          }
        }
        $('#daSum').innerHTML = '<div class="nx-kpis">' + kpis.map(function (k) {
          return '<div class="nx-kpi"><span>' + esc(k[0]) + '</span><b>' + esc(k[1]) + '</b></div>';
        }).join('') + '</div>';
        // العنوان بيتبع البيانات: اسم العمود الرقمي + وحدة عمود الوقت (أيام/شهور)،
        // فمش بيقول «المبيعات» على عمود اسمه المصروف.
        const iDayT = p.head.findIndex(function (h) { return /يوم|تاريخ/.test(h); });
        const iMonT = p.head.findIndex(function (h) { return /شهر|شهور/.test(h); });
        const unitMonths = iMonT >= 0 && (iDayT < 0 || iMonT < iDayT);
        const numName = (cols.filter(function (c) { return c.kind === 'num'; })[0] || {}).name || '';
        const nShown = Math.min(p.body.length, 12);
        const ct = $('#daChartTitle');
        if (ct) ct.textContent = numName ? (numName + ' آخر ' + nShown + ' ' + (unitMonths ? 'شهور' : 'أيام')) : 'الرسم البياني';
        const tt = $('#daTableTitle');
        if (tt) tt.textContent = unitMonths ? 'آخر الشهور' : 'آخر الأيام';
        const rep = $('#daRep');
        if (rep) rep.innerHTML = '<div style="white-space:pre-wrap;font-size:12.5px;line-height:1.9">' + esc(report) + '</div>';
        // جدول صفوف زي المرجع: صف عنوان بلون الميزة، وبعده أول ٨ صفوف.
        const gtc = p.head.map(function () { return '1fr'; }).join(' ');
        $('#daTable').innerHTML = '<div class="nx-dtable">' +
          '<div class="tr head" style="grid-template-columns:' + gtc + '">' + p.head.map(function (h) { return '<span>' + esc(h) + '</span>'; }).join('') + '</div>' +
          p.body.slice(0, 5).map(function (r) {
            return '<div class="tr" style="grid-template-columns:' + gtc + '">' + p.head.map(function (_, i) { return '<span>' + esc(r[i] == null ? '' : r[i]) + '</span>'; }).join('') + '</div>';
          }).join('') + '</div>';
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
            const vals = p.body.map(function (r) { return num(r[ci], p.delim); }).filter(function (n) { return n !== null; }).slice(0, 24);
            const hi = Math.max.apply(null, vals.concat([0]));
            const lo = Math.min.apply(null, vals.concat([0]));
            const span = (hi - lo) || 1;
            const top = 34, bottom = cv.height - 24;
            const yOf = function (v) { return bottom - ((v - lo) / span) * (bottom - top); };
            const w = Math.floor((cv.width - 20) / Math.max(1, vals.length));
            vals.forEach(function (v, i) {
              const y1 = yOf(Math.max(v, 0)), y2 = yOf(Math.min(v, 0));
              const g = ctx.createLinearGradient(0, y1, 0, y2);
              g.addColorStop(0, '#22d3ee'); g.addColorStop(1, '#0369a1');
              ctx.fillStyle = g;
              ctx.fillRect(10 + i * w, y1, Math.max(3, w - 4), Math.max(1, y2 - y1));
            });
            ctx.fillStyle = 'rgba(255,255,255,.65)';
            ctx.font = '13px system-ui';
            ctx.fillText(cols[ci].name + ' — أعلى قيمة ' + f(Math.max.apply(null, vals)), cv.width - 10, 20);
          }
        }
        // رسم الأعمدة زي كارت المرجع: عمود لكل قيمة، بارتفاع نسبي، واسم مختصر تحته.
        const barsEl = $('#daBars');
        if (barsEl) {
          const ci2 = cols.findIndex(function (c) { return c.kind === 'num'; });
          if (ci2 < 0) {
            barsEl.innerHTML = '<div class="hint">مفيش عمود أرقام ترسمه.</div>';
          } else {
            const vals = p.body.map(function (r) { return num(r[ci2], p.delim); }).filter(function (n) { return n !== null; }).slice(0, 12);
            const hi = Math.max.apply(null, vals.map(function (v) { return Math.abs(v); }).concat([1]));
            // أسماء تحت الأعمدة زي المرجع (اسم اليوم لو موجود)، وأعلى عمود بلون مختلف.
            const ciDay = p.head.findIndex(function (h) { return /يوم|تاريخ|شهر|شهور/.test(h); });
            const labels = p.body.slice(0, vals.length).map(function (r, i) {
              const t = ciDay >= 0 ? String(r[ciDay] || '') : String(i + 1);
              return t.length > 6 ? t.slice(0, 6) : t;
            });
            const maxIdx = vals.indexOf(Math.max.apply(null, vals));
            barsEl.innerHTML = vals.map(function (v, i) {
              const hPct = Math.max(6, Math.round((Math.abs(v) / hi) * 100));
              return '<div class="col"><i' + (i === maxIdx ? ' class="hi"' : '') + ' style="height:' + hPct + '%"></i><span>' + esc(labels[i] || String(i + 1)) + '</span></div>';
            }).join('');
          }
        }
        say('#daMsg', 'خلص التحليل.' + (p.unclosed ? ' تنبيه: فيه علامة تنصيص مش مقفولة في البيانات، فآخر حقل اتقرأ لحد آخر النص.' : '') + (hasHead ? '' : ' (مفيش سطر عنوان — الأعمدة اتسمّت عمود 1، عمود 2… علّم الخيار لو السطر الأول عنوان.)'));
      };
      // لازم غلاف: onclick بيمرّر الـMouseEvent كأول باراميتر، وanalyze بقى بياخد نص اختياري
      // فكان الحدث بيتحلّل كأنه بيانات (سطر واحد) بدل اللي في الصندوق.
      go.onclick = function () { analyze(); };
      // الخيار بيتظبط لوحده على أي مدخل جديد، والمستخدم يقدر يغيّره ويشوف النتيجة على طول.
      const autoHead = function () {
        const p = parse(val('#daText'));
        const cb = $('#daHead');
        if (cb && p && p.rows.length) cb.checked = looksHeader(p.rows, p.delim);
      };
      const ta = $('#daText');
      let daTimer = 0;
      if (ta) ta.addEventListener('input', function () {
        if (sampleOn) { markSample(false); clearAnalysis('العيّنة التجريبية اتشالت — اللي في الصندوق بياناتك انت.'); }
        // فحص العنوان بيحلّل النص كله؛ على ملف كبير ده كان بيعلّق الكتابة مع كل حرف.
        if (ta.value.length > 20000) { clearTimeout(daTimer); daTimer = setTimeout(autoHead, 300); }
        else autoHead();
      });
      const hcb = $('#daHead');
      if (hcb) hcb.addEventListener('change', function () { if (val('#daText').trim()) analyze(); });
      $('#daFile').onchange = function () {
        const file = this.files && this.files[0];
        if (!file) return;
        const fr = new FileReader();
        fr.onload = function () { $('#daText').value = String(fr.result || ''); autoHead(); analyze(); };
        fr.onerror = function () { clearAnalysis('تعذر قراءة الملف.'); };
        fr.readAsText(file);
      };
      $('#daDl').onclick = function () {
        if (!report) { say('#daMsg', 'حلّل بيانات الأول.'); return; }
        dl(sampleOn ? 'تحليل-عيّنة-تجريبية.txt' : 'تحليل-البيانات.txt', report);
      };
      const askBtn = $('#daAsk');
      if (askBtn) askBtn.onclick = function () {
        const t = $('#daText');
        if (t) { t.focus(); try { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
        say('#daMsg', 'اكتب سؤالك عن البيانات في الصندوق ده — التحليل كله بيحصل على جهازك.');
      };
      // الشاشة بتفتح فاضية بحالة واضحة، والمثال بيتبعت بالزرار بس — مش بيتكتب في صندوقه.
      const demoBtn = $('#daDemo');
      if (demoBtn) demoBtn.onclick = function () {
        if (val('#daText').trim()) { say('#daMsg', 'عندك بيانات في الصندوق — العيّنة مبتشتغلش فوق بياناتك. امسح الصندوق لو عايز تشوف المثال.'); return; }
        const hd = $('#daHead'); if (hd) hd.checked = true;
        analyze(SAMPLE, true);
      };
      const sampleX = $('#daSampleX');
      if (sampleX) sampleX.onclick = function () { markSample(false); clearAnalysis('العيّنة التجريبية اتشالت.'); };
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
        '<div class="filerow" style="gap:6px;margin-top:8px;align-items:center"><button type="button" id="psGo" class="genbtn" style="flex:1;min-width:0">ابني البرومبت</button><button type="button" id="psSave" class="ghost" style="flex:0 0 auto;width:auto">احفظ</button></div>' +
        '<div class="pbox"><b>البرومبت</b><div id="psOut" class="hint">—</div></div>' +
        '<div class="pbox"><b>التقييم</b><div id="psScore" class="hint">—</div></div>' +
        '<div class="pbox"><b>قوالبي</b><div id="psList" class="hint">—</div></div>' +
        '<div class="filerow"><button type="button" id="psCopy" class="ghost">نسخ</button><button type="button" id="psDl" class="ghost">نزّل</button></div>' +
        '<div id="psMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#psGo');
      if (!go) return;
      const KEY = 'promptTemplates';
      let cur = '';
      const build = function () {
        const role = val('#psRole').trim(), task = val('#psTask').trim(), ctx = val('#psCtx').trim(), cons = val('#psCons').trim(), fmt = val('#psFmt').trim();
        // المهمة هي الخانة الوحيدة المطلوبة. قبل كده لو الطالب سابها فاضية كان البرومبت يتطبع
        // وفيه «[اكتب المهمة]» كأنه جاهز — الأداة كانت بتقول إنها عملت الشغل وهي ما عملتهوش.
        if (!task) {
          cur = '';
          const po = $('#psOut'); if (po) po.innerHTML = '—';
          const psc = $('#psScore'); if (psc) psc.innerHTML = '—';
          say('#psMsg', 'المهمة فاضية — اكتب المهمة الأول. الباقي اختياري بس بيقوّي البرومبت.');
          try { const t = $('#psTask'); t.style.borderColor = '#f87171'; t.focus(); } catch (e) {}
          return;
        }
        try { $('#psTask').style.borderColor = ''; } catch (e) {}
        const parts = [];
        if (role) parts.push('الدور: ' + role + '.');
        parts.push('المهمة: ' + task + '.');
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
      $('#psCopy').onclick = async function () { if (!cur) { say('#psMsg', 'ابني البرومبت الأول.'); return; } say('#psMsg', (await copy(cur)) ? 'اتنسخ.' : 'مش قادر أنسخ.'); };
      $('#psDl').onclick = function () { if (cur) dl('prompt.txt', cur); else say('#psMsg', 'ابني البرومبت الأول.'); };
      paintList();
    }
  });

  // ── ملخّص الملفات ────────────────────────────────────────────────────────
  reg('filesummary', 'تحليل ملف', '🗒', {
    body: function () {
      // الهيكل من كارت «تحليل ملف» في المرجع: منطقة رفع بإطار متقطع، كارت الملف بشريط تقدّم،
      // تقرير بعنوان ونقط، وشريحة عدد النقاط. كل الوظائف القديمة زي ما هي.
      const upSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:27px;height:27px"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 17v-6M9.5 13.5 12 11l2.5 2.5"/></svg>';
      return '<div class="nx-sub">مختبر المستندات</div>' +
        '<label class="nx-upload" for="fsFile" id="fsDrop"><span class="uic">' + upSvg + '</span>' +
        '<b>اسحب ملفك هنا أو اضغط للرفع</b>' +
        '<p>TXT · MD · CSV · PDF · DOCX</p></label>' +
        '<input type="file" id="fsFile" aria-label="اختار ملف للتلخيص" accept=".txt,.md,.csv,.pdf,.docx" hidden />' +
        '<div class="nx-filecard" id="fsCard" hidden><div class="fic" id="fsExt">PDF</div>' +
        '<div class="nx-grow"><div class="nx-row" style="justify-content:space-between"><b style="font-size:13.5px" id="fsName">ملف</b>' +
        '<span class="nx-mut nx-small" id="fsSize"></span></div>' +
        '<div class="nx-bar" style="margin:8px 0 6px"><i id="fsBar" style="width:12%"></i></div>' +
        '<span class="nx-small" id="fsState" style="color:#c4b5fd;font-weight:700">بيقرا…</span></div></div>' +
        '<div class="nx-panel" style="margin-top:12px"><h4>أو الصق النص</h4>' +
        '<div style="position:relative"><textarea id="fsText" rows="7" style="' + INP + ';display:block;background:var(--panel2);height:auto;min-height:110px;line-height:22px;resize:none;overflow-y:auto" placeholder="الصق النص هنا…"></textarea>' +
        '<div id="fsFade" aria-hidden="true" style="position:absolute;left:1px;right:1px;bottom:1px;height:28px;border-radius:0 0 12px 12px;background:linear-gradient(to top,var(--panel2) 35%,rgba(0,0,0,0));pointer-events:none;opacity:0;transition:opacity .12s"></div></div></div>' +
        // رسالة التحقق جنب الحقل نفسه مش آخر الصفحة (تقرير QA الجولة ٢، R2-13).
        '<div id="fsMsg" class="hint" style="margin:8px 2px 0"></div>' +
        '<div class="nx-chips" style="margin:12px 0 10px" id="fsChips">' +
        '<button type="button" class="nx-chip on" data-n="5">٥ نقاط</button>' +
        '<button type="button" class="nx-chip" data-n="8">٨ نقاط</button>' +
        '<button type="button" class="nx-chip" data-n="3">٣ نقاط</button></div>' +
        '<input id="fsN" type="number" min="2" max="12" value="5" aria-label="عدد النقاط" hidden />' +
        '<button type="button" id="fsGo" class="nx-btn">✦ لخّص</button>' +
        '<div class="nx-report" style="margin-top:12px"><h4>✦ ملخص الملف</h4><div id="fsOut" class="hint">—</div>' +
        '<div id="fsStat" class="nx-mut nx-small" style="margin-top:8px">—</div></div>' +
        '<div class="nx-row" style="margin-top:12px;gap:8px"><button type="button" id="fsDl" class="nx-btn ghost" style="flex:1" disabled>نزّل الملخّص</button></div>';
    },
    bind: function () {
      const go = $('#fsGo');
      if (!go) return;
      let out = '';
      // ارتفاع الصندوق دايمًا على قد سطور كاملة: مفيش سطر بيتقطع نصّه عند الحد، والزيادة بتعمل سكرول.
      const fitBox = function () {
        const t = $('#fsText'); if (!t) return;
        const lh = 22, pad = 22;
        t.style.height = 'auto';
        const lines = Math.max(5, Math.min(14, Math.ceil((t.scrollHeight - 20) / lh)));
        t.style.height = (lines * lh + pad) + 'px';
        // لو فيه كلام تحت السكرول، الحد السفلي بيتلاشى بدل ما سطر يتقطع نصّه.
        const fd = $('#fsFade');
        if (fd) fd.style.opacity = (t.scrollHeight - t.clientHeight > 4) ? '1' : '0';
      };
      const STOP = ('في من على عن إلى الى مع هذا هذه ذلك التي الذي اللي كان كانت يكون هو هي هم أنا أنت نحن كل بعض غير بين حتى أو او ثم لكن كما قد لقد ما لا لم لن إن ان أن قد و لكن أيضا أيضاً حيث عند منذ خلال بعد قبل فوق تحت أي اي هو وهي the of and to in a is are was were be for on with as by at it this that from or an not').split(/\s+/);
      const norm = function (w) { return String(w).replace(/[\u064b-\u0652]/g, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase(); };
      const dlBtn = function (on) { const b = $('#fsDl'); if (b) { b.disabled = !on; b.style.opacity = on ? '' : '.55'; } };
      const clearSummary = function (msg) {
        out = '';
        const fo = $('#fsOut'); if (fo) fo.innerHTML = '—';
        say('#fsStat', '—');
        say('#fsMsg', msg);
        dlBtn(false);
      };
      const summarize = function () {
        const text = val('#fsText').trim();
        if (text.length < 80) { clearSummary('النص قصير — محتاج ٨٠ حرف على الأقل.'); return; }
        const sents = text.split(/(?<=[.!؟?])\s+|\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 25; });
        if (sents.length < 2) { clearSummary('مقدرتش أقسّم النص لجمل كفاية.'); return; }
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
        // شكل التقرير: أهم جملة كفقرة، والباقي نقط — زي كارت المرجع.
        const head = picked.length ? picked[0].s : '';
        const rest = picked.slice(1).map(function (p) { return '<li>' + esc(p.s) + '</li>'; }).join('');
        $('#fsOut').innerHTML = (head ? '<p>' + esc(head) + '</p>' : '') + (rest ? '<ul>' + rest + '</ul>' : '');
        const words = text.split(/\s+/).filter(Boolean).length;
        const kept = picked.reduce(function (a, p) { return a + p.s.split(/\s+/).length; }, 0);
        say('#fsStat', words.toLocaleString('en-US') + ' كلمة في الأصل · الملخّص ' + kept + ' كلمة · اختصار ' + Math.max(1, Math.round((1 - kept / words) * 100)) + '% · ' + sents.length + ' جمل');
        doneCard(true);
        say('#fsMsg', 'خلص.');
        dlBtn(true);
      };
      go.onclick = summarize;
      document.querySelectorAll('#fsChips [data-n]').forEach(function (b) {
        b.onclick = function () {
          document.querySelectorAll('#fsChips .nx-chip').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          const n = $('#fsN'); if (n) n.value = b.getAttribute('data-n');
        };
      });
      const showCard = function (file) {
        const c = $('#fsCard'); if (!c || !file) return;
        c.hidden = false;
        const ext = (String(file.name).split('.').pop() || 'FILE').toUpperCase().slice(0, 4);
        say('#fsExt', ext);
        say('#fsName', file.name);
        const kb = Math.max(1, Math.round((file.size || 0) / 1024));
        say('#fsSize', kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB');
        const bar = $('#fsBar'); if (bar) bar.style.width = '18%';
        say('#fsState', 'بيقرا الملف…');
      };
      const doneCard = function (ok) {
        const bar = $('#fsBar'); if (bar) bar.style.width = ok ? '100%' : '18%';
        say('#fsState', ok ? 'خلص — الملخص جاهز تحت' : 'مش قادر أقرا الملف ده');
      };
      const ta = $('#fsText');
      if (ta) { ta.addEventListener('input', fitBox); ta.addEventListener('scroll', fitBox); fitBox(); }
      const handleFile = async function (file) {
        if (!file) return;
        // حد السيرفر ٣ ميجا. من غير الفحص هنا المتصفح بيقرا الملف كله base64 الأول (ملف كبير
        // على الموبايل بيهنّج التاب) وبعدين يرجع برسالة خطأ بعد ما يخلص.
        // ملف فاضي: السيرفر بيرفضه برسالة «ارفع ملف الأول»، والعميل كان بيترجم أي رفض لرسالة
        // «السيرفر اتأخر» — رسالة غلط. بنقولها هنا صح قبل ما نرفع حاجة أصلًا.
        if (!(file.size || 0)) {
          showCard(file);
          doneCard(false);
          say('#fsMsg', 'الملف فاضي — اختار ملف فيه محتوى.');
          clearSummary('الملف اللي اخترته فاضي.');
          return;
        }
        if ((file.size || 0) > 3 * 1024 * 1024) {
          showCard(file);
          doneCard(false);
          say('#fsMsg', 'الملف كبير (' + (file.size / 1048576).toFixed(1) + ' ميجا). الحد الأقصى ٣ ميجا — قسّمه أو ارفع جزء منه.');
          clearSummary('الملف أكبر من الحد المسموح (٣ ميجا).');
          return;
        }
        showCard(file);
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
            fitBox();
            summarize();
          } else {
            const b64 = await new Promise(function (res, rej) {
              const fr = new FileReader();
              fr.onload = function () { res(String(fr.result || '').split(',')[1] || ''); };
              fr.onerror = function () { rej(new Error('تعذر القراءة')); };
              fr.readAsDataURL(file);
            });
            const j = await post('/api/extract', { name: file.name, data: b64 });
            // لو الاستخراج رجع فاضي، لازم نقول كده بصراحة بدل ما نقول «النص قصير» ونلبّس الغلط للمستخدم.
            const ex = String((j && j.text) || '');
            if (ex.trim().length < 20) { doneCard(false); clearSummary('مش قادر أطلع نص من الملف ده دلوقتي. جرّب TXT أو MD، أو الصق النص بنفسك.'); return; }
            $('#fsText').value = ex;
            fitBox();
            // الشريط كان بيفضل «بيقرا الملف…» بعد ما القراءة تخلص، وده اللي كان بيخلي المستخدم
            // فاكر إن فيه حاجة لسه شغالة.
            doneCard(true);
            summarize();
          }
        } catch (e) {
          doneCard(false);
          clearSummary((/\.(pdf|docx)$/i.test(file.name) ? LIVE + ' ' : '') + window.arErr(e));
        }
      };
      $('#fsFile').onchange = function () {
        const f = this.files && this.files[0];
        if (f) handleFile(f);
      };
      // «اسحب ملفك هنا» بقى حقيقي: السحب والإفلات بيشتغل زي اختيار الملف بالظبط.
      const drop = $('#fsDrop');
      if (drop) {
        ['dragenter', 'dragover'].forEach(function (ev) {
          drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
        });
        ['dragleave', 'drop'].forEach(function (ev) {
          drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
        });
        drop.addEventListener('drop', function (e) {
          const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (f) handleFile(f);
        });
      }
      dlBtn(false);
      $('#fsDl').onclick = function () { if (out) dl('ملخص.txt', out); else say('#fsMsg', 'لخّص نص الأول.'); };
    }
  });

  // ── تنظيم المعرفة ────────────────────────────────────────────────────────
})();
