// Unified chat: when a message looks like a multi-step task, the assistant proposes a plan inline in the chat.
// The user approves, steps run with live status, and the report appears in the same conversation.
// Uses the same /api/agent endpoint as the separate Agent mode. If planning fails, the chat answers normally.
(() => {
  const LIM = { maxMs: 4 * 60 * 1000, maxLlm: 8 };
  const ST = { pending: 'قيد الانتظار', running: 'جارٍ التنفيذ', completed: 'مكتملة', failed: 'فشلت', skipped: 'تم تخطيها' };
  const TL = { search: 'بحث على الإنترنت', analyze_file: 'تحليل الملف', analyze: 'تحليل وتلخيص', write_code: 'كتابة كود', report: 'تقرير' };
  const LLM = ['search', 'analyze_file', 'analyze', 'write_code', 'report'];
  const files = {}; const ctls = {}; const running = {};
  const E = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const U = s => (window.safeUrl ? window.safeUrl(s) : (/^https?:\/\//i.test(String(s ?? '')) ? String(s) : ''));
  const A = async (b, signal) => (await fetch(window.apiUrl ? window.apiUrl('/api/agent') : '/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) }, body: JSON.stringify(b), signal })).json();

  // cheap rule, no model call: a search/analysis verb together with a report/summary/comparison noun, or a file plus a summarise verb
  window.taskDetect = t => {
    // An explicit "وكيل:" always means the agent, even for a short request.
    if (/^(وكيل|agent)\s*[:：]/i.test(t)) return true;
    if (t.length < 15) return false;
    const a = /(ابحث|دور على|اجمع|جمّع|حلل|حلّل|قارن|search|research|analy[sz]e|compare)/i.test(t);
    const b = /(تقرير|ملخص|مقارنة|جدول|خطة|report|summary)/i.test(t) && /(اكتب|لخص|لخّص|اعمل|جهز|جهّز|اعد|أعد|write|make|prepare)/i.test(t);
    if (a && b) return true;
    if (/تقرير\s+(عن|حول|شامل)/.test(t)) return true;
    // A file plus "summarise" is a normal question, not a multi-step task. Live test: uploading a
    // txt and writing "لخصلي الملف ده" produced an approval plan card instead of a summary.
    if (typeof fileText === 'string' && fileText && /(تقرير|مقارنة|خطة)/.test(t) && /(اكتب|اعمل|جهز|جهّز|قارن|حلل|حلّل)/.test(t)) return true;
    return false;
  };

  window.taskStart = async t => {
    const goal = t.replace(/^(وكيل|agent)\s*[:：]\s*/i, '');
    const id = Date.now();
    try {
      const r = await A({ action: 'plan', goal, hasFile: !!fileText, fileName: fileName || '' }, abortCtl && abortCtl.signal);
      if (!r.ok) return false;
      if (fileText) files[id] = fileText;
      cur.msgs.push({ role: 'assistant', content: '', task: { id, goal, phase: 'approve', plan: { summary: r.summary || '', external: r.external || [], unsupported: r.unsupported || [], fallback: !!r.fallback, native: !!r.native }, steps: r.steps.map(s => ({ ...s, status: '', output: '', sources: [], error: '' })), llm: 1, usedMs: 0, report: '', sources: [], error: '', hasFile: !!fileText } });
      return true;
    } catch (e) { return false; }
  };

  function stepsHTML(k) {
    return '<ol class="ag-steps">' + k.steps.map((s, i) => `<li class="ag-step ${s.status || ''}"><span class="n">${i + 1}</span><div class="b"><div class="t">${E(s.title)}</div><div class="tl">الأداة: ${E(TL[s.tool] || s.tool)}</div>${s.error ? `<div class="err">${E(s.error)}</div>` : ''}${s.status === 'failed' && !running[k.id] ? `<div class="ag-row"><button class="ag-btn" data-ta="retry" data-i="${i}">إعادة المحاولة</button><button class="ag-btn" data-ta="skip" data-i="${i}">تخطي</button></div>` : ''}</div>${s.status ? `<span class="st">${ST[s.status] || ''}</span>` : ''}</li>`).join('') + '</ol>';
  }
  window.taskHTML = m => {
    const k = m.task, ph = k.phase; const mi = cur.msgs.indexOf(m);
    let h = `<div class="ag-card tk" data-mi="${mi}"><h3>🤖 ${ph === 'done' ? 'اكتملت المهمة' : ph === 'approve' ? 'خطة تنفيذ' : ph === 'cancelled' ? 'تم إلغاء المهمة' : ph === 'stopped' ? 'المهمة متوقفة' : 'جارٍ التنفيذ'}</h3>`;
    if (k.plan.summary && ph === 'approve') h += `<div class="ag-note" style="margin:0 0 6px">${E(k.plan.summary)}</div>`;
    if (ph === 'approve') {
      const un = (k.plan.unsupported || []).filter(u => !/التقرير النهائي/.test(String(u)));
      if (un.length) h += `<div class="ag-warn"><b>حاجات مش متاحة للوكيل (مش ضمن الخطة):</b><br>${un.map(E).join('<br>')}</div>`;
    }
    h += stepsHTML(k);
    if (ph === 'approve') {
      h += `<div class="ag-warn"><b>طلب موافقة:</b> التنفيذ سيرسل بيانات إلى خدمات خارجية:<br>${k.plan.external.map(x => '• ' + E(x)).join('<br>')}<br>كل مهمة تستهلك عدة طلبات من الحد اليومي.</div><div class="ag-row"><button class="ag-btn pri" data-ta="start">موافقة وبدء التنفيذ</button><button class="ag-btn" data-ta="direct">إجابة مباشرة بدل الخطة</button><button class="ag-btn dng" data-ta="cancel">إلغاء</button></div>`;
    } else if (ph === 'running') {
      h += `<div class="ag-row"><button class="ag-btn dng" data-ta="stop">⏹ إيقاف</button></div>`;
    } else if (ph === 'done' || ph === 'stopped') {
      const bad = k.steps.map((s, i) => s.status === 'failed' ? `• الخطوة ${i + 1}: ${E(s.title)} — ${E(s.error || 'فشلت')}` : '').filter(Boolean);
      if (bad.length && !running[k.id]) h += `<div class="ag-warn"><b>خطوات لم تكتمل:</b><br>${bad.join('<br>')}</div>`;
    }
    if (ph === 'stopped') {
      h += `${k.error ? `<div class="ag-warn">${E(k.error)}</div>` : ''}${!running[k.id] && !k.steps.some(s => s.status === 'failed') && (files[k.id] || !k.hasFile) ? '<div class="ag-row"><button class="ag-btn pri" data-ta="resume">متابعة</button></div>' : ''}`;
    }
    h += '</div>';
    if (ph === 'done' && k.report) {
      h += `<div class="md">${md(k.report)}</div>${k.sources.length ? '<div class="sources">' + k.sources.map((s, i) => `<a class="src" target="_blank" rel="noopener" href="${E(U(s.url))}">[${i + 1}] ${E(s.title)}</a>`).join('') + '</div>' : ''}`;
    }
    return h;
  };

  async function run(m) {
    const k = m.task; if (running[k.id]) return;
    running[k.id] = true; k.phase = 'running'; k.error = '';
    // أي خطأ بره حلقة الخطوات (رسم/حفظ) كان بيعلّق running=true للأبد: أزرار إعادة
    // المحاولة والمتابعة تختفي وrun() بترجع فورًا، فالمهمة ميتة لحد إعادة الدخول.
    try { return await runSteps(m, k); }
    finally { running[k.id] = false; delete ctls[k.id]; }
  }
  async function runSteps(m, k) {
    k.steps.forEach(s => { if (s.status === '' || s.status === 'running') s.status = 'pending'; });
    render(); const t0 = Date.now(), base = k.usedMs; let stop = false;
    for (let i = 0; i < k.steps.length; i++) {
      const s = k.steps[i];
      if (s.status === 'completed' || s.status === 'skipped') continue;
      if (k.stopFlag) break;
      k.usedMs = base + Date.now() - t0;
      if (k.usedMs > LIM.maxMs) { k.error = 'تم الوصول لأقصى وقت للمهمة.'; break; }
      const isL = LLM.includes(s.tool);
      if (isL && k.llm >= LIM.maxLlm + (s.tool === 'report' ? 2 : 0)) { k.error = 'تم الوصول لأقصى عدد طلبات للنموذج في هذه المهمة.'; break; }
      s.status = 'running'; s.error = ''; render();
      ctls[k.id] = new AbortController();
      const results = k.steps.slice(0, i).map(x => ({ title: x.title, tool: x.tool, status: x.status, output: x.output, sources: x.sources }));
      try {
        if (isL) k.llm++;
        const r = await A({ action: 'step', goal: k.goal, step: { title: s.title, tool: s.tool, input: s.input }, results, fileText: files[k.id] || '' }, ctls[k.id].signal);
        if (r.ok) { s.status = 'completed'; s.output = r.output; s.sources = r.sources || []; if (s.tool === 'report') { k.report = r.output; k.sources = r.sources || []; } }
        else { s.status = 'failed'; s.error = r.error || 'فشلت الخطوة'; }
      } catch (e) { if (e.name === 'AbortError') s.status = 'pending'; else { s.status = 'failed'; s.error = 'تعذر الاتصال بالخادم.'; } k.stopFlag = true; }
      render();
    }
    k.usedMs = base + Date.now() - t0; running[k.id] = false; delete ctls[k.id];
    const last = k.steps[k.steps.length - 1];
    k.phase = last.status === 'completed' ? 'done' : 'stopped'; k.stopFlag = false;
    save(); render();
  }

  document.getElementById('msgs').addEventListener('click', async e => {
    const b = e.target.closest('[data-ta]'); if (!b) return;
    const card = b.closest('.tk'); const m = cur.msgs[+card.dataset.mi]; if (!m || !m.task) return;
    const k = m.task, a = b.dataset.ta, i = +b.dataset.i;
    if (a === 'start' || a === 'resume') return run(m);
    if (a === 'stop') { k.stopFlag = true; ctls[k.id]?.abort(); return; }
    if (a === 'retry') { k.steps[i].status = 'pending'; k.steps[i].error = ''; return run(m); }
    if (a === 'skip') { k.steps[i].status = 'skipped'; k.steps[i].error = ''; return run(m); }
    if (a === 'cancel') { k.phase = 'cancelled'; save(); return render(); }
    if (a === 'direct') {
      // drop the plan and answer the same question as a normal chat message
      cur.msgs.splice(cur.msgs.indexOf(m), 1);
      const lastUser = [...cur.msgs].reverse().find(x => x.role === 'user');
      if (lastUser) { cur.msgs.splice(cur.msgs.lastIndexOf(lastUser), 1); $('#q').value = k.goal; render(); send({ noTask: true }); }
    }
  });
  // a task that was waiting or running when the page closed cannot continue silently
  chats.forEach(c => c.msgs.forEach(m => { if (m.task && (m.task.phase === 'running' || m.task.phase === 'approve')) { m.task.phase = 'stopped'; m.task.steps.forEach(s => { if (s.status === 'running') s.status = 'pending'; }); } }));
  try { render(); } catch {}
})();
