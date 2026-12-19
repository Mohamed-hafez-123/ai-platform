// AI Agent mode. Plan -> user approval -> run step by step (one server call per step) -> report.
(() => {
  const LIMITS = { steps: 5, maxMs: 4 * 60 * 1000, maxLlm: 8 };
  const STATUS = { pending: 'قيد الانتظار', running: 'جارٍ التنفيذ', completed: 'مكتملة', failed: 'فشلت', skipped: 'تم تخطيها' };
  // الشارة بتقول اللي الأداة عملته بالحرف. «مكتملة» جنب خطوة «كتابة كود» كانت بتقرأ كأن ملف
  // اتعمل واتشغّل، والأداة بتكتب كود كنص في المحادثة بس.
  const DONE_LABEL = { search: 'اتعمل بحث', analyze: 'اتحلّل النص', analyze_file: 'اتقرأ الملف', write_code: 'اتكتب كنص', report: 'اتكتب التقرير' };
  const TOOL_LABEL = { search: 'بحث على الإنترنت', analyze_file: 'تحليل الملف', analyze: 'تحليل وتلخيص', write_code: 'كتابة كود', report: 'تقرير' };
  // search costs one model request too (it asks the model for short queries), so the counter must see it.
  const LLM_TOOLS = ['search', 'analyze_file', 'analyze', 'write_code', 'report'];
  let hist = (() => { try { const v = JSON.parse(localStorage.agentTasks || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } })();
  let S = fresh();
  let ctl = null, stopFlag = false, running = false;

  function fresh() { return { phase: 'input', goal: '', fileName: '', fileText: '', plan: null, steps: [], error: '', usedMs: 0, llm: 0, report: '', sources: [], id: 0, quotaHit: false }; }
  const saveHist = () => { try { localStorage.agentTasks = JSON.stringify(hist.slice(0, 15)); } catch {} };
  // A different account on the same device must not see the previous person's agent tasks.
  window.addEventListener('instinct:wipe', () => { hist = []; try { localStorage.removeItem('agentTasks'); } catch (e) {} try { render(); } catch (e) {} });
  const root = () => document.getElementById('agMain');
  // حفظ/استرجاع حالة الوكيل (R2-03): تحديث الصفحة كان بيضيّع الخطة والخطوات من غير أي كلمة.
  // بنحفظ في sessionStorage (نفس التاب) عشان مايتسرّبش بين حسابات على نفس الجهاز، وبنرجّع
  // الحالة «متوقفة» مش «شغالة» — التنفيذ نفسه مش بيستأنف لوحده، والمستخدم هو اللي يقرر.
  const AGKEY = 'agentPending';
  const agPersist = () => {
    try {
      if (['approve', 'running', 'stopped'].indexOf(S.phase) < 0) { sessionStorage.removeItem(AGKEY); return; }
      sessionStorage.setItem(AGKEY, JSON.stringify({ phase: S.phase, goal: S.goal, plan: S.plan, steps: S.steps, usedMs: S.usedMs, llm: S.llm, report: S.report, sources: S.sources, at: Date.now() }));
    } catch (e) {}
  };
  const agRestore = () => {
    try {
      const raw = sessionStorage.getItem(AGKEY); if (!raw) return false;
      const j = JSON.parse(raw); if (!j || !j.goal) return false;
      if (Date.now() - Number(j.at || 0) > 6 * 3600 * 1000) { sessionStorage.removeItem(AGKEY); return false; }
      const ph = j.phase === 'running' ? 'stopped' : (j.phase || 'approve');
      S = Object.assign(fresh(), {
        phase: ph, goal: String(j.goal), plan: j.plan || null,
        steps: Array.isArray(j.steps) ? j.steps : [], usedMs: Number(j.usedMs) || 0,
        llm: Number(j.llm) || 0, report: j.report || '', sources: j.sources || [],
      });
      if (ph === 'stopped' && !S.error) S.error = 'التنفيذ اتقطع (تحديث الصفحة أو قفل التاب). الخطة والخطوات محفوظة — تقدر تكمّل من «متابعة» أو تعيد الخطوة الناقصة.';
      return true;
    } catch (e) { return false; }
  };
  // Send the signed-in user's token: without it the server bills every agent call as a guest
  // (10/day) and tells a signed-in user to create an account he already has.
  // window.apiUrl so the Android app shell (which sets window.API_BASE) reaches the server too.
  // Keep the HTTP status and the server's quota flag: a 429 { quota: true } must stop the whole
  // task at once, not fail one step and then hit the same limit on every following step.
  const A = async (u, b, signal) => { const r = await fetch(window.apiUrl ? window.apiUrl(u) : u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) }, body: JSON.stringify(b), signal }); const j = await r.json().catch(() => ({})); j.__status = r.status; return j; };

  // ---- mode switch ----
  function setMode(agent) {
    document.getElementById('agent').hidden = !agent;
    document.getElementById('scroll').style.display = agent ? 'none' : '';
    document.querySelector('.composer-wrap').style.display = agent ? 'none' : '';
    const mC = document.getElementById('mChat'); if (mC) mC.classList.toggle('on', !agent);
    const mA = document.getElementById('mAgent'); if (mA) mA.classList.toggle('on', agent);
    if (agent) render();
  }
  const mC0 = document.getElementById('mChat'); if (mC0) mC0.onclick = () => setMode(false);
  const mA0 = document.getElementById('mAgent'); if (mA0) mA0.onclick = () => setMode(true);
  function wrapShowView() {
    if (window.__agWrapped || typeof window.showView !== 'function') return;
    window.__agWrapped = 1;
    const sv = window.showView;
    window.showView = function (v) { if (v !== 'agent') setMode(false); return sv.apply(this, arguments); };
  }
  window.__agentClose = () => setMode(false);
  window.__agentOpen = () => { try { if (window.showView) window.showView('chat'); } catch (e) {} wrapShowView(); if (S.phase === 'input') { try { agRestore(); } catch (e) {} } setMode(true); };

  // ---- rendering ----
  const E = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const AT = s => { const u = (window.safeUrl ? window.safeUrl(s) : (/^https?:\/\//i.test(String(s ?? '')) ? String(s) : '')); return E(u).replace(/"/g, '&quot;'); };
  // التقرير بيترسم بـmd() اللي جاية من app.js. لو app.js ما اشتغلتش (تحميل بطيء، فشل مؤقت، أو
  // نسخة قديمة في الكاش) الدالة مش موجودة، وrender() كانت بترمي استثناء يوقف المهمة على
  // «جارٍ التنفيذ» للأبد مع زرار إيقاف ميّت. شوفناها بتحصل فعلاً على اللايف.
  const mdSafe = t => { try { return (typeof md === 'function') ? md(t) : '<pre>' + E(t) + '</pre>'; } catch (e) { return '<pre>' + E(t) + '</pre>'; } };
  function stepsHTML(showOut) {
    const dn = S.steps.filter(x => x.status === 'completed').length;
    const lp = S.steps.length ? Math.round(dn / S.steps.length * 100) : 0;
    return `<ol class="ag-steps" style="--ag-line:${lp}%">` + S.steps.map((s, i) => `<li class="ag-step ${s.status || ''}"><span class="n">${s.status === 'completed' ? '✓' : (i + 1)}</span><div class="b"><div class="t">${E(s.title)}</div>${s.input && s.tool !== 'report' ? `<div class="td">${E(s.input)}</div>` : ''}<div class="tl">${E(TOOL_LABEL[s.tool] || s.tool)}</div>${s.error ? `<div class="err">${E(s.error)}</div>` : ''}${showOut && s.output && s.tool !== 'report' ? `<details><summary>عرض نتيجة الخطوة</summary><pre>${E(s.output)}</pre></details>` : ''}${s.status === 'failed' && !running && !S.quotaHit ? `<div class="ag-row"><button class="ag-btn" data-a="retry" data-i="${i}">إعادة المحاولة</button>${s.tool !== 'report' ? `<button class="ag-btn" data-a="skip" data-i="${i}">تخطي الخطوة</button>` : ''}</div>` : ''}</div>${s.status ? `<span class="st">${s.status === 'completed' ? (DONE_LABEL[s.tool] || 'اتعمل') : (STATUS[s.status] || '')}</span>` : ''}</li>`).join('') + '</ol>';
  }
  function histHTML() {
    if (!hist.length) return '';
    const d = t => { try { return new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); } catch { return ''; } };
    return `<div class="ag-card"><h3>المهام السابقة</h3><div class="ag-hist">${hist.map((h, i) => `<button data-a="open" data-i="${i}"><span>${E(h.goal.slice(0, 60))}</span><span>${h.status === 'done' ? '✅ مكتملة' : '⚠️ غير مكتملة'} · ${d(h.at)}</span></button>`).join('')}</div><div class="ag-row"><button class="ag-btn dng" data-a="clearhist">مسح السجل</button></div></div>`;
  }
  function render() {
    const m = root(); if (!m) return;
    const p = S.phase;
    let h = '<div class="ag-top" style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><button class="ag-btn" type="button" data-a="backchat">→ المحادثة</button><span style="color:var(--mute);font-size:14px">الوكيل الذكي</span></div>';

    if (p === 'input' || p === 'planning') {
      h += '<div class="ag-hero"><div class="hero">🤖</div><h1>وكيل الذكاء الاصطناعي</h1><p>اكتب هدفًا أو مهمة كبيرة، والوكيل يخطط وينفذ خطوة بخطوة بعد موافقتك.</p></div>';
      h += `<div class="ag-card"><h3>الهدف</h3><textarea id="agGoal" placeholder="مثال: ابحث عن الطاقة الشمسية واكتب تقريرًا قصيرًا عن مميزاتها وعيوبها" ${p === 'planning' ? 'disabled' : ''}>${E(S.goal)}</textarea>
      <div class="ag-row"><button type="button" class="ag-btn" data-a="pickfile">📎 إرفاق ملف (PDF / Word / TXT)</button><input type="file" id="agFile" accept=".pdf,.docx,.txt" hidden data-fancy="1">${S.fileName ? `<span class="filechip">📄 ${E(S.fileName)} <button type="button" data-a="rmfile">✕</button></span>` : ''}</div>
      ${S.error ? `<div class="ag-warn">${E(S.error)}</div>` : ''}
      <div class="ag-row">${['ابحث عن أحدث اكتشافات المريخ ولخصها في 5 نقاط', 'قارن الطاقة الشمسية وطاقة الرياح: التكلفة والأثر', 'اشرح النسبية بمثال بسيط مع مصدر'].map(x => `<button class="ag-btn" type="button" data-a="ex" data-v="${E(x)}">${E(x)}</button>`).join('')}</div>
      <div class="ag-row"><button class="ag-btn pri" data-a="plan" ${p === 'planning' ? 'disabled' : ''}>${p === 'planning' ? 'جارٍ إعداد الخطة...' : 'إنشاء الخطة'}</button></div>
      <div class="ag-note">حدود الأمان: حتى ${LIMITS.steps} خطوات، حتى ${LIMITS.maxLlm} طلبات للنموذج في المهمة، وأقصى وقت ${LIMITS.maxMs / 60000} دقائق. الخدمة المجانية محدودة (حوالي 50 طلبًا في اليوم لكل الموقع)، فكل مهمة تستهلك عدة طلبات.</div></div>`;
      h += histHTML();
    } else if (p === 'approve') {
      const pl = S.plan;
      const un = (pl.unsupported || []).filter(u => !/التقرير النهائي/.test(String(u)));
      h += `<div class="ag-card"><h3>خطة التنفيذ</h3>${pl.summary ? `<div class="ag-note" style="margin:0 0 6px">${E(pl.summary)}</div>` : ''}
      ${un.length ? `<div class="ag-warn"><b>حاجات مش متاحة للوكيل (مش ضمن الخطة):</b><br>${un.map(E).join('<br>')}</div>` : ''}
      ${pl.fallback ? '<div class="ag-warn">هذه خطة افتراضية لأن النموذج لم يرجّع خطة مفهومة.</div>' : ''}${stepsHTML(false)}
      <div class="ag-note" style="margin:4px 0 0">كل خطوة فوق ليها أداة فعلية، والتقرير النهائي بيتكتب بأداة التقرير.</div>
      <div class="ag-warn"><b>طلب موافقة:</b> التنفيذ سيرسل بيانات إلى خدمات خارجية:<br>${pl.external.map(x => '• ' + E(x)).join('<br>')}<br>الوكيل لا يرسل بريدًا ولا ينشر ولا يعدّل أو يحذف ملفاتك. ملف التقرير لا يُحمَّل إلا لما تضغط تحميل. يستهلك حتى ${pl.llmRequests} طلبات للنموذج.</div>
      <div class="ag-row ag-acts"><button class="ag-btn pri" data-a="start">✓ موافقة ووكّل</button><button class="ag-btn dng" data-a="cancel">إلغاء</button></div><div class="ag-row"><button class="ag-btn" data-a="back">تعديل الهدف</button></div></div>`;
    } else {
      const done = p === 'done';
      h += `<div class="ag-card"><h3>${done ? 'اكتملت المهمة' : p === 'stopped' ? 'المهمة متوقفة' : 'جارٍ التنفيذ'}${p === 'running' ? ` · الخطوة ${Math.min(S.steps.filter(s => s.status === 'completed').length + 1, S.steps.length)} من ${S.steps.length}` : ''}</h3><div class="ag-note" style="margin:0 0 6px">الهدف: ${E(S.goal)}</div>${!running && (p === 'done' || p === 'stopped') ? `<div class="ag-note" style="margin:0 0 8px">${p === 'done' ? 'تم في' : 'توقفت بعد'} ${Math.max(1, Math.round(S.usedMs / 1000))} ثانية · ${S.llm} طلب للنموذج · ${S.doneCount || S.steps.filter(x => x.status === 'completed').length} من ${S.realCount || S.steps.length} خطوة اتكملت${p === 'stopped' && S.steps.some(s => s.status === 'failed') ? ' · خطوة فشلت، تقدر تعيدها أو تتخطاها' : ''}</div>` : ''}${(() => { const tt = S.steps.length, dd = S.steps.filter(x => x.status === 'completed').length, pc = tt ? Math.round(dd / tt * 100) : 0; return `<div class="ag-prog"><i style="width:${pc}%"></i></div><div class="ag-prog-lbl"><span>${dd} من ${tt} خلصت</span><b>${pc}%</b></div>`; })()}
      ${stepsHTML(true)}
      ${S.error ? `<div class="ag-warn">${E(S.error)}</div>` : ''}
      ${!running && S.steps.some(s => s.status === 'failed') ? `<div class="ag-warn"><b>خطوات لم تكتمل:</b><br>${S.steps.map((s, i) => s.status === 'failed' ? `• الخطوة ${i + 1}: ${E(s.title)} — ${E(s.error || 'فشلت')}` : '').filter(Boolean).join('<br>')}<br>${S.report ? 'التقرير اتعمل من اللي اتوفر، والخطوات دي مذكورة فيه كغير مكتملة.' : 'المهمة توقفت قبل ما التقرير يتكتب.'}</div>` : ''}
      <div class="ag-row ag-acts">${running ? '<button class="ag-btn dng" data-a="stop">⏹ إيقاف</button>' : ''}${p === 'stopped' && !running && !S.quotaHit && !S.steps.some(s => s.status === 'failed') ? '<button class="ag-btn pri" data-a="resume">متابعة</button>' : ''}${!running ? '<button class="ag-btn" data-a="new">مهمة جديدة</button>' : ''}</div></div>`;
      if (S.report) {
        h += `<div class="ag-card"><h3>النتيجة النهائية</h3><div class="md">${mdSafe(S.report)}</div>${S.sources.length ? '<div class="sources">' + S.sources.map((s, i) => `<a class="src" target="_blank" rel="noopener" href="${AT(s.url)}">[${i + 1}] ${E(s.title)}</a>`).join('') + '</div>' : '<div class="ag-note">لم تُستخدم مصادر إنترنت في هذه المهمة.</div>'}
        <div class="ag-row"><button class="ag-btn" data-a="copy">نسخ</button><button class="ag-btn" data-a="dlmd">تحميل .md</button><button class="ag-btn" data-a="dlhtml">تحميل .html</button></div></div>`;
      }
    }
    m.innerHTML = h;
    try { agPersist(); } catch (e) {}
    const sc = document.getElementById('agent');
    if (p === 'running') sc.scrollTop = sc.scrollHeight;
  }

  // ---- actions ----
  async function makePlan() {
    const g = document.getElementById('agGoal')?.value.trim() ?? S.goal;
    if (g.length < 5) { S.error = 'اكتب الهدف بتفصيل أكتر (5 حروف على الأقل).'; render(); return; }
    S.goal = g; S.error = ''; S.phase = 'planning'; render();
    try {
      const pc = new AbortController(); const pt = setTimeout(() => pc.abort(), 45000); // server plan budget is 38s
      let r;
      try { r = await A('/api/agent', { action: 'plan', goal: g, hasFile: !!S.fileText, fileName: S.fileName }, pc.signal); }
      catch (e) { clearTimeout(pt); S.phase = 'input'; S.error = e.name === 'AbortError' ? 'التحليل خد وقت طويل. جرب تاني أو اكتب الهدف أقصر.' : 'تعذر الاتصال بالخادم، جرب تاني.'; render(); return; }
      clearTimeout(pt);
      if (!r.ok) { S.phase = 'input'; S.quotaHit = !!r.quota; S.error = r.quota ? ('خلصت الحصة اليومية، فمفيش خطة هتتعمل دلوقتي. ' + (r.error || '')) : (r.error || 'تعذر إنشاء الخطة.'); render(); return; }
      S.plan = r; S.steps = r.steps.map(s => ({ ...s, status: '', output: '', sources: [], error: '' })); S.llm = 1; S.phase = 'approve';
    } catch { S.phase = 'input'; S.error = 'تعذر الاتصال بالخادم، جرب تاني.'; }
    render();
  }
  async function run() {
    if (running) return;
    running = true; stopFlag = false; S.phase = 'running'; S.error = '';
    try {
    S.steps.forEach(s => { if (s.status === '' || s.status === 'running') s.status = 'pending'; });
    render();
    const t0 = Date.now(), base = S.usedMs;
    for (let i = 0; i < S.steps.length; i++) {
      const s = S.steps[i];
      if (s.status === 'completed' || s.status === 'skipped') continue;
      if (stopFlag) break;
      S.usedMs = base + Date.now() - t0;
      if (S.usedMs > LIMITS.maxMs) { S.error = 'تم الوصول لأقصى وقت للمهمة. تم الإيقاف.'; stopFlag = true; break; }
      const isLlm = LLM_TOOLS.includes(s.tool);
      if (isLlm && S.llm >= LIMITS.maxLlm + (s.tool === 'report' ? 2 : 0)) { S.error = 'تم الوصول لأقصى عدد طلبات للنموذج في هذه المهمة.'; stopFlag = true; break; }
      s.status = 'running'; s.error = ''; render();
      ctl = new AbortController();
      let stepTimedOut = false;
      const stepTimer = setTimeout(() => { stepTimedOut = true; try { ctl.abort(); } catch (e) {} }, 50000); // server step budget is 45s
      // The server clips step outputs to 2400 chars and only reads the file in the
      // analyze_file step, so sending full outputs + the whole file on every step
      // was pure upload weight.
      const results = S.steps.slice(0, i).map(x => ({ title: x.title, tool: x.tool, status: x.status, output: String(x.output || '').slice(0, 2400), sources: (x.sources || []).slice(0, 6) }));
      try {
        if (isLlm) S.llm++;
        const r = await A('/api/agent', { action: 'step', goal: S.goal, step: { title: s.title, tool: s.tool, input: s.input }, results, fileText: s.tool === 'analyze_file' ? S.fileText : '' }, ctl.signal);
        if (r.quota || r.__status === 429 && r.quota) {
          // Daily quota ended mid-task: stop everything now. The step goes back to pending (not
          // "failed", so no retry/skip buttons), and no further step is sent to hit the limit again.
          s.status = 'pending'; s.error = ''; S.quotaHit = true; stopFlag = true;
          if (isLlm && S.llm > 0) S.llm--; // blocked by quota: no model request actually ran
          S.error = '⏹ وقفت المهمة فورًا عشان الحصة اليومية خلصت. ' + (r.error || r.reply || 'استنى لما الحد يتجدد وابدأ مهمة جديدة.');
        }
        else if (r.ok) { s.status = 'completed'; s.output = r.output; s.sources = r.sources || []; if (s.tool === 'report') { S.report = r.output; S.sources = r.sources || []; } }
        // The server answered with a step error (a tool found nothing, a source was down).
        // The step is shown as failed, and the task still continues to the report from what it has.
        else { s.status = 'failed'; s.error = r.error || 'فشلت الخطوة'; }
      } catch (e) {
        if (stepTimedOut) { s.status = 'failed'; s.error = 'الخطوة خدت أكتر من 50 ثانية. جرب تعيدها، ولو بتتكرر اختصر الهدف أو قسّمه لخطوات أقل.'; stopFlag = true; }
        else if (e.name === 'AbortError') { s.status = 'pending'; stopFlag = true; }
        else { s.status = 'failed'; s.error = 'تعذر الاتصال بالخادم. جرب تاني.'; stopFlag = true; }
      } finally { clearTimeout(stepTimer); }
      render();
    }
    S.usedMs = base + Date.now() - t0;
    const last = S.steps[S.steps.length - 1];
    // خطة رجعت من غير خطوات كانت بتوقع TypeError وتسييب الشاشة على «جارٍ التنفيذ» للأبد.
    if (!last) { S.phase = 'stopped'; S.error = 'الخطة رجعت من غير خطوات. جرب تكتب الهدف تاني.'; record(); render(); return; }
    // «تم بنجاح» كانت بتطلع حتى لو ولا خطوة حقيقية اتنفذت (خطوة التقرير بس اللي بتخلص).
    // المهمة متبقاش «مكتملة» غير لما خطوة واحدة على الأقل غير التقرير تكون اتكملت.
    const _real = S.steps.filter(s => s.tool !== 'report');
    // العداد كان بيعدي خطوة التقرير فبيقول «1 من 1» وفيه خطوتين معروضين. بقى بيعد الخطوات
    // المعروضة كلها، وقرار «خلصت ولا لأ» لسه بيعتمد على خطوة حقيقية غير التقرير.
    S.doneCount = S.steps.filter(s => s.status === 'completed').length;
    S.realCount = S.steps.length;
    S.phase = (last.status === 'completed' || last.status === 'skipped') ? (_real.some(s => s.status === 'completed') ? 'done' : 'stopped') : 'stopped';
    } catch (e) {
      // أي استثناء جوه الحلقة أو جوه الرسم مايسيبش المهمة معلّقة على «جارٍ التنفيذ».
      S.error = 'حصل خطأ غير متوقع والمهمة اتوقفت. جرّب تعيدها من «مهمة جديدة».';
      S.phase = 'stopped';
    } finally {
      running = false; ctl = null;
      try { record(); } catch (e) {}
      try { render(); } catch (e) {}
    }
  }
  function record() {
    if (!S.id) S.id = Date.now();
    const rec = { id: S.id, goal: S.goal, status: S.phase === 'done' ? 'done' : 'partial', steps: S.steps, report: S.report, sources: S.sources, at: Date.now(), ms: S.usedMs, llm: S.llm };
    hist = hist.filter(h => h.id !== S.id); hist.unshift(rec); saveHist();
  }
  const dl = (name, type, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 5000); };
  const htmlDoc = () => `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${E(S.goal.slice(0, 60))}</title><body style="font-family:Tahoma,sans-serif;max-width:800px;margin:30px auto;line-height:1.8;padding:0 16px">${mdSafe(S.report)}${S.sources.length ? '<hr><h3>المصادر</h3><ol>' + S.sources.map(s => `<li><a href="${AT(s.url)}">${E(s.title)}</a></li>`).join('') + '</ol>' : ''}</body></html>`;

  root().addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, i = +b.dataset.i;
    if (a === 'backchat') return setMode(false);
    if (a === 'plan') return makePlan();
    if (a === 'start') return run();
    if (a === 'stop') {
      stopFlag = true; try { ctl && ctl.abort(); } catch (e) {}
      // لو الحلقة كانت ماتت قبل كده، الإيقاف لازم يرجّع الشاشة لحالة مفهومة بدل ما يفضل ميّت.
      setTimeout(() => { if (running) { running = false; S.phase = 'stopped'; S.error = 'المهمة اتوقفت.'; try { render(); } catch (e) {} } }, 1200);
      return;
    }
    if (a === 'resume') return run();
    if (a === 'retry') { S.steps[i].status = 'pending'; S.steps[i].error = ''; return run(); }
    if (a === 'skip') { S.steps[i].status = 'skipped'; S.steps[i].error = ''; return run(); }
    if (a === 'ex') { S.goal = b.dataset.v || ''; S.error = ''; return render(); }
    if (a === 'back') { S.phase = 'input'; return render(); }
    if (a === 'cancel' || a === 'new') { S = fresh(); return render(); }
    if (a === 'rmfile') { S.fileName = ''; S.fileText = ''; return render(); }
    if (a === 'clearhist') {
      // confirm() بيتجاهله بعض المتصفحات وبيتحاصر في التصفح الآلي، فالزرار كان بيبقى ميت تمامًا.
      // خطوتين على الزرار نفسه بدل نافذة.
      if (b.dataset.armed !== '1') {
        b.dataset.armed = '1'; b.textContent = 'متأكد؟ دوس تاني عشان يتمسح';
        setTimeout(() => { try { if (b.isConnected) { b.dataset.armed = ''; b.textContent = 'مسح السجل'; } } catch (e) {} }, 5000);
        return;
      }
      hist = []; try { localStorage.removeItem('agentTasks'); } catch {} return render();
    }
    if (a === 'copy') {
      // الزرار كان بيكتب «تم» على طول من غير ما يستنى نتيجة النسخ: على webview أو صفحة مش https
      // كان بيقول «تم» وهو ناسخ صفر حاجة.
      const t = S.report || '';
      let ok = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
      if (!ok) {
        try {
          const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
          document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
          ok = document.execCommand('copy'); ta.remove();
        } catch (e) { ok = false; }
      }
      if (ok) { b.textContent = 'تم ✓'; return; }
      const card = document.querySelector('.ag-card .md');
      if (card) { const rg = document.createRange(); rg.selectNodeContents(card); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); b.textContent = 'اتحدد — انسخه'; }
      else b.textContent = 'مقدرتش أنسخ';
      return;
    }
    if (a === 'pickfile') { const f = document.getElementById('agFile'); if (f) f.click(); return; }
    if (a === 'dlmd') return dl('report.md', 'text/markdown;charset=utf-8', S.report + (S.sources.length ? '\n\n## المصادر\n' + S.sources.map((s, n) => `${n + 1}. [${s.title}](${s.url})`).join('\n') : ''));
    if (a === 'dlhtml') return dl('report.html', 'text/html;charset=utf-8', htmlDoc());
    if (a === 'open') {
      // إعادة فتح مهمة من السجل كانت بتصفّر العدادات: «تم في 1 ثانية · 0 طلب للنموذج · 0 من 0 خطوة».
      const h = hist[i]; const hs = Array.isArray(h.steps) ? h.steps : [];
      S = { ...fresh(), id: h.id, goal: h.goal, steps: hs, report: h.report, sources: h.sources || [], usedMs: h.ms || 0, llm: h.llm || 0, doneCount: hs.filter(s => s.status === 'completed').length, realCount: hs.length, phase: h.status === 'done' ? 'done' : 'stopped' };
      return render();
    }
  });
  root().addEventListener('input', e => { if (e.target.id === 'agGoal') S.goal = e.target.value; });
  root().addEventListener('change', async e => {
    if (e.target.id !== 'agFile') return;
    const f = e.target.files[0]; if (!f) return;
    S.goal = document.getElementById('agGoal')?.value ?? S.goal;
    if (f.size > 2.8 * 1024 * 1024) { S.error = 'الملف كبير. الحد الأقصى حوالي 2.8 ميجا.'; e.target.value = ''; render(); return; }
    const b64 = await new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result.split(',')[1]); x.readAsDataURL(f); });
    try {
      const r = await A('/api/extract', { name: f.name, data: b64 });
      // A failed or empty extract used to leave the previous file attached, so the plan ran on
      // the wrong document. Clear the attachment whenever the new one did not produce text.
      if (r.error) { S.error = r.error; S.fileText = ''; S.fileName = ''; }
      else if (r.empty || !String(r.text || '').trim()) { S.error = r.warning || 'مفيش نص يتقرى في الملف ده.'; S.fileText = ''; S.fileName = ''; }
      else { S.fileText = r.text; S.fileName = f.name; S.error = ''; }
    }
    catch { S.error = 'تعذر رفع الملف.'; S.fileText = ''; S.fileName = ''; }
    try { e.target.value = ''; } catch {}
    render();
  });
  window.addEventListener('beforeunload', e => { if (running) { e.preventDefault(); e.returnValue = ''; } });
})();
