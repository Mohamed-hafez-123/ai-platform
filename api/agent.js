import { ask, askTools, searchRich, rateLimit, quota, refundQuota, pickChunks, cors, disconnectSignal } from './_lib.js';
import { runSearch } from './_search.js';
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '4mb' } } };

// Tool registry. "llm" tools cost one model request. "external" tells the user what leaves the platform.
const TOOLS = {
  search: { label: 'بحث على الإنترنت (ويكيبيديا)', llm: true, external: 'نص البحث يُرسل إلى ويكيبيديا' },
  analyze_file: { label: 'قراءة وتحليل الملف المرفوع', llm: true, external: 'محتوى الملف يُرسل إلى نموذج الذكاء الاصطناعي' },
  analyze: { label: 'تحليل المعلومات وتلخيصها', llm: true, external: 'النصوص تُرسل إلى نموذج الذكاء الاصطناعي' },
  write_code: { label: 'كتابة كود وشرحه', llm: true, external: 'الطلب يُرسل إلى نموذج الذكاء الاصطناعي' },
  report: { label: 'كتابة التقرير النهائي', llm: true, external: 'النصوص تُرسل إلى نموذج الذكاء الاصطناعي' },
};
// Things the agent cannot do. Detected from the goal text so the approval screen never promises them,
// even when the model forgets to list them.
const CANNOT = [
  [/بريد|ايميل|إيميل|email/i, 'إرسال بريد إلكتروني أو قراءة صندوق البريد'],
  [/واتساب|whatsapp|تلجرام|telegram|رسالة نصية|\bsms\b/i, 'إرسال رسائل على واتساب أو أي تطبيق محادثة'],
  [/انشر|أنشر|نشر على|بوست|publish/i, 'النشر على مواقع التواصل أو أي موقع'],
  [/احذف|امسح|تعديل ملف|عدّل ملف|delete file/i, 'تعديل أو حذف ملفاتك'],
  [/احجز|حجز|booking|reservation/i, 'الحجز أو الدفع'],
  [/شغّل الكود|نفّذ الكود|run code|execute code|وشغّله|وشغله/i, 'تشغيل الكود فعليًا (الوكيل يكتب الكود فقط)'],
  [/أنشئ ملف|انشئ ملف|اعمل ملف|إنشاء ملف|create a file|(اعمل|أنشئ|انشئ|إنشاء)\s+مشروع\s+(بايثون|جافا|جافاسكريبت|كود|برمج|صغير)/i, 'إنشاء ملفات جوه مشاريعك (الوكيل بيكتب الكود في المحادثة فقط)'],
];
const cannotDo = (goal) => CANNOT.filter(([re]) => re.test(String(goal || ''))).map(([, msg]) => msg).slice(0, 3);
// عنوان الخطوة لازم يوصف الأداة، مش الهدف. «كتابة كود» بتكتب الكود كنص في المحادثة — مش بتنشئ
// ملف في مشروع ولا بتشغّله. الموديل كتب «أنشئ ملف main.py وشغّله» والخطوة اتعلّمت «مكتملة»،
// وده كان ادّعاء إن حاجة حصلت وهي ماحصلتش.
// التقرير النهائي كان بيفتح بـ«تم كتابة ملف main.py» ومفيش ملف في أي مشروع. الأداة بتكتب الكود
// كنص في المحادثة بس، فالصياغة دي ادّعاء. بنصلّحها في النص نفسه، مش في البرومبت لوحده.
const honestReport = (t) => String(t || '')
  .replace(/تم\s+(?:كتابة|إنشاء|انشاء|عمل|تكوين)\s+(?:ملف|مشروع)\s*([^\s،:؛\n]*)/g,
    (m, name) => 'اتكتب كود ' + String(name || '').replace(/[.,،:؛]+$/, '') + ' كنص في المحادثة (من غير ما يتعمل ملف في مشاريعك)')
  // الكلمة اللي بعد «تم تنفيذ» بقت إجبارية: «ما تم تنفيذه فعليًا» (العنوان اللي البرومبت نفسه
  // بيطلبه) و«تم تنفيذ الخطوات» كانوا بيتحوّلوا لكلام مشوّه عن الكود — شوفناه في تقرير حقيقي.
  .replace(/تم\s+(?:تشغيل|تنفيذ)\s*(الكود|الملف|البرنامج|السكربت)/g, (m, o) => 'مااتشغّلش ' + o + ' (الوكيل مابيشغّلش كود)')
  .replace(/[،,]?\s*(?:و|ثم)\s*(?:شغّلناه|شغلناه|شغّلته|شغلته|نفّذناه|نفذناه|شغّلناها)/g, ' وماتشغّلش')
  .replace(/تم\s+(?:حفظ|تعديل|حذف)\s+(الملف|ملف|الملفات|المشروع|مشروع)/g, (m, o) => 'مااتعمَلش ' + o)
  .replace(/[ \t]{2,}/g, ' ');
const sanitizeTitle = (tool, title) => {
  let t = String(title || '').trim();
  t = t.replace(/(أنشئ|انشئ|أنشيء|إنشاء|اعمل|أعمل)\s+(ملف|مشروع|فولدر|مجلد)/g, 'اكتب')
       .replace(/(^|[،,]?\s*و)\s*(شغّله|شغله|تشغيله|نفّذه|نفذه|نفّذها|شغّلها|شغلها|شغل الكود)(?![\u0621-\u064A])/g, '')
       .replace(/[\s،,]+$/, '')
       .replace(/\s{2,}/g, ' ').trim();
  if (t && tool === 'write_code' && !/^(اكتب|كتابة)/.test(t)) t = 'اكتب كود: ' + t;
  return clip(t || TOOLS[tool].label, 80);
};
const mergeUnsupported = (goal, list) => [...new Set([...(Array.isArray(list) ? list : []), ...cannotDo(goal)])].slice(0, 5);

const MAX_STEPS = 5; // including the final report
// Server budgets, matched on the client (public/agent.js): plan <= 38s (client waits 45s),
// one step <= 45s (client waits 50s), both inside the 60s function limit including quota checks.
const PLAN_BUDGET_MS = 38000;
const BUDGET_MS = 45000;

const log = o => console.log(JSON.stringify({ agent: true, ...o }));
const clip = (s, n) => String(s || '').slice(0, n);
function parseJSON(t) {
  try { const a = t.indexOf('{'), b = t.lastIndexOf('}'); return JSON.parse(t.slice(a, b + 1)); } catch { return null; }
}
// Citations must point at sources that actually exist. A model that writes "[1, 3, 4]" when one
// source came back is claiming evidence it does not have, so every number is checked here and
// dropped when it has no matching source.
export function keepCitations(text, max) {
  return String(text == null ? '' : text).replace(/\[(\d+(?:\s*[,،]\s*\d+)*)\]/g, (m, inner) => {
    const keep = inner.split(/\s*[,،]\s*/).map(Number).filter(n => n >= 1 && n <= max);
    return keep.length ? '[' + keep.join(', ') + ']' : '';
  });
}

function numberedSources(results) {
  const seen = new Set(), out = [];
  for (const r of results) if (r.status === 'completed') for (const s of r.sources || []) if (s.url && !seen.has(s.url)) { seen.add(s.url); out.push({ title: s.title, url: s.url }); }
  return out;
}
function context(results, sources) {
  let c = '';
  for (const [i, r] of results.entries()) {
    if (r.status === 'completed') c += `\n### الخطوة ${i + 1}: ${r.title} (${r.tool}) - نُفذت\n${clip(r.output, 2200)}\n`;
    else c += `\n### الخطوة ${i + 1}: ${r.title} (${r.tool}) - ${r.status === 'skipped' ? 'تم تخطيها' : 'لم تكتمل'}، لا توجد نتيجة\n`;
  }
  if (sources.length) c += '\nالمصادر المتاحة:\n' + sources.map((s, i) => `[${i + 1}] ${s.title} - ${s.url}`).join('\n');
  return clip(c, 9000);
}

const SYS = 'أنت وكيل ذكاء اصطناعي داخل منصة. اكتب بالعربية الواضحة. اعتمد فقط على الهدف ونتائج الخطوات السابقة والملف المرفق. لا تخترع معلومات أو مصادر أو روابط، ولا تدّعي أنك نفذت شيئًا غير موجود في نتائج الخطوات. إذا كانت معلومة غير متوفرة قل ذلك صراحة. اكتب التقرير دائمًا من النتائج المتاحة. لو النتائج ناقصة أو مش مغطية جزء من الهدف، اكتب التقرير باللي موجود وحط في الآخر سطر واضح باللي المصادر مش مغطيته. ممنوع تسأل سؤال توضيحي بدل ما تكتب، وممنوع تخترع معلومة مش في المصادر. استثناء واحد: لو الهدف بيطلب حاجة تعملها بنفسك (خطة مذاكرة، مقارنة، شرح، خطوات، نص) ومفيش مصادر خارجية، اكتب المحتوى كامل من معرفتك العامة بجد وفايدة، وحط في الآخر سطر: «المعلومات دي من معرفة النموذج من غير مصادر خارجية». لكن لو الهدف بيطلب معلومة خارجية محددة (خبر، سعر، رقم، تاريخ، شخص) ومفيش مصادر، قول إن المصادر مش متاحة ومتألفش.';

// «محتاج بحث ويب؟» قرار واحد للسيرفر: أهداف شخصية زي خطة مذاكرة أو تلخيص مادة المستخدم
// مش محتاجة إنترنت، والبحث فيها كان بيرجّع صفحات مالها علاقة وبتتحط في التقرير كمصادر.
const NEEDS_WEB = /(أخبار|اخبار|سعر|أسعار|اسعار|نتيجة|مباراة|إحصائي|احصائي|عدد سكان|من هو|من هي|مين |أحدث|احدث|آخر إصدار|اصدار|تاريخ|متى|امتى|إمتى|ويكيبيديا|مصدر|بحث)/;
function dropSearchForPersonal(steps, goal) {
  if (NEEDS_WEB.test(String(goal || ''))) return { steps, dropped: false };
  const kept = (steps || []).filter(x => x.tool !== 'search');
  return { steps: kept, dropped: kept.length !== (steps || []).length };
}

async function plan(body, signal, leftMs) {
  const { goal = '', hasFile = false, fileName = '' } = body;
  const dbg = body.dbg ? {} : null;
  const allowed = Object.keys(TOOLS).filter(t => t !== 'report' && (t !== 'analyze_file' || hasFile));
  // 1) Try native tool-calling. If the model returns real tool calls, they become the plan steps; otherwise fall through to the JSON-plan flow below.
  try {
    const ntrace = [];
    const defs = allowed.map(t => ({ type: 'function', function: { name: t, description: TOOLS[t].label + (t === 'search' ? ' - input: short keyword query (2-5 words)' : ''), parameters: { type: 'object', properties: { title: { type: 'string', description: 'Arabic short title' }, input: { type: 'string', description: 'details or query' } }, required: ['title', 'input'] } } }));
    const calls = await askTools([{ role: 'system', content: 'You are the planning module of an AI agent. Call the tools needed for the user goal, in order (at most ' + (MAX_STEPS - 1) + '). Call search ONLY when the goal needs current or external facts (news, prices, statistics, a named entity, a date). For personal goals such as study plans, schedules, summaries of the user own material, writing or reasoning, do NOT call search at all - answer from knowledge. Do not call tools for things the agent cannot do (sending emails, running code, browsing arbitrary sites). The title must describe the TOOL, never the goal: write_code writes code as text in the chat, so never say "create a file" or "run it".' }, { role: 'user', content: clip(goal, 1500) }], defs, ntrace, Math.min(15000, Math.max(1000, leftMs() - 15000)), { maxAttempts: 2, signal });
    const nsteps = (calls || []).filter(c => allowed.includes(c.name)).slice(0, MAX_STEPS - 1).map(c => ({ title: sanitizeTitle(c.name, c.args?.title), tool: c.name, input: clip(c.args?.input, 200) }));
    log({ action: 'plan-native', ok: nsteps.length > 0, trace: ntrace });
    if (dbg) { dbg.native = ntrace; dbg.nativeCount = nsteps.length; }
    if (nsteps.length) {
      const d0 = dropSearchForPersonal(nsteps, goal);
      nsteps = [...d0.steps, { title: 'كتابة التقرير النهائي', tool: 'report', input: '' }];
      return { ok: true, summary: d0.dropped ? 'خطة من غير مصادر خارجية: الهدف شخصي ومش محتاج بحث على الإنترنت.' : 'خطة مبنية على اختيار النموذج للأدوات المناسبة للمهمة.', steps: nsteps, external: [...new Set(nsteps.map(s => TOOLS[s.tool].external))], unsupported: mergeUnsupported(goal, []), fallback: false, native: true, llmRequests: 1 + nsteps.filter(s => TOOLS[s.tool].llm).length };
    }
  } catch (e) { log({ action: 'plan-native', ok: false, err: String(e?.message || e).slice(0, 80) }); }
  const sys = `You are the planning module of an AI agent. Output ONLY one JSON object, no markdown.
Schema: {"summary":"one Arabic sentence: what you understood","steps":[{"title":"Arabic short title","tool":"<tool>","input":"details"}],"unsupported":["Arabic: things the user asked that the tools cannot do"]}
Available tools: ${allowed.map(t => `${t} (${TOOLS[t].label})`).join('; ')}.
Rules: at most ${MAX_STEPS - 1} steps (a final report step is added automatically, do not include it). Each title must start with the tool's own verb and must describe what the tool does: write_code writes code as TEXT in the chat, it never creates a project file and never runs anything, so a title like "create main.py and run it" is forbidden — write "write main.py code and explain how to run it" instead. For "search" the input must be a SHORT keyword query (2-5 words) for Wikipedia, in Arabic or English. Use "analyze" after searches to summarize. Use "write_code" only if code is requested. ${hasFile ? `The user attached a file named "${clip(fileName, 60)}": use analyze_file.` : 'No file is attached: never use analyze_file.'}
The agent CANNOT send emails/messages, publish, edit or delete the user's files, browse arbitrary websites, or run code. If the goal needs those, list them in "unsupported" and plan only what is possible.`;
  const trace = [];
  const t0 = Date.now();
  // ميزانية المحاولة الأولى بتسيب ٩ ثواني للاحتياطي: قياس ٢٢ ديسمبر — هدف «خطة مذاكرة رياضيات
  // لمدة أسبوع» خد الـ٣٨ ثانية كلها ورجع من غير خطة، والمحاولة التانية بعدها نجحت في ٢١.
  let text = signal.aborted ? null : await ask([{ role: 'system', content: sys }, { role: 'user', content: clip(goal, 1500) }], false, trace, { budgetMs: Math.max(1000, leftMs() - 9000), maxTokens: 900, maxAttempts: 3, signal });
  // مزوّد رجع مشغول: محاولة تانية واحدة قبل ما نستسلم.
  if (!text && !signal.aborted && leftMs() > 5000) {
    const t2 = [];
    text = await ask([{ role: 'system', content: sys }, { role: 'user', content: clip(goal, 1500) }], false, t2, { budgetMs: Math.max(1500, leftMs() - 800), maxTokens: 900, maxAttempts: 2, signal });
    trace.push(...t2);
  }
  const j = text ? parseJSON(text) : null;
  let steps = [];
  let fallback = false;
  if (j && Array.isArray(j.steps)) {
    steps = j.steps.filter(s => s && allowed.includes(s.tool)).slice(0, MAX_STEPS - 1).map(s => ({ title: sanitizeTitle(s.tool, s.title), tool: s.tool, input: clip(s.input, 200) }));
  }
  if (!steps.length) {
    // المزوّد فضل مشغول بعد المحاولتين: بنبني خطة افتراضية من الأدوات المتاحة بدل ما المستخدم
    // يشوف «الخدمة مشغولة» من غير أي خطة. الرد بيقول إنها خطة افتراضية (fallback).
    if (!text) log({ action: 'plan', ok: false, ms: Date.now() - t0, trace });
    fallback = true;
    steps = [];
    if (hasFile) steps.push({ title: 'قراءة وتحليل الملف', tool: 'analyze_file', input: clip(goal, 200) });
    // الخطة الاحتياطية كانت بتحط بحث على الإنترنت لكل هدف — فهدف شخصي زي «خطة مراجعة رياضيات»
    // كان بيروح ويكيبيديا ويرجع «الرياضيات المسلية» و«قبيلة غمارة». البحث بقى للأهداف اللي
    // فعلًا محتاجة معلومة خارجية بس.
    const needsWeb = /(أخبار|اخبار|سعر|أسعار|اسعار|نتيجة|مباراة|إحصائي|احصائي|عدد سكان|من هو|من هي|مين |أحدث|احدث|آخر إصدار|اصدار|تاريخ|متى|امتى|إمتى|ويكيبيديا|مصدر|بحث)/.test(goal);
    if (needsWeb) steps.push({ title: 'البحث عن معلومات', tool: 'search', input: clip(goal, 60) });
    steps.push({ title: 'تحليل وتلخيص النتائج', tool: 'analyze', input: clip(goal, 200) });
  }
  const dJ = dropSearchForPersonal(steps, goal);
  steps = [...dJ.steps, { title: 'كتابة التقرير النهائي', tool: 'report', input: '' }];
  const external = [...new Set(steps.map(s => TOOLS[s.tool].external))];
  const unsupported = mergeUnsupported(goal, Array.isArray(j?.unsupported) ? j.unsupported.map(u => clip(u, 120)) : []);
  log({ action: 'plan', ok: true, steps: steps.map(s => s.tool), fallback, ms: Date.now() - t0, trace });
  if (dbg) { dbg.json = trace; dbg.fallback = fallback; dbg.raw = clip(text, 1200); }
  return { ok: true, ...(dbg ? { dbg } : {}), summary: (dJ.dropped ? 'خطة من غير مصادر خارجية: الهدف شخصي ومش محتاج بحث. ' : '') + (clip(j?.summary, 200) || (fallback ? 'خطة افتراضية (لم أستطع تحليل رد النموذج بدقة).' : '')), steps, external, unsupported, fallback, llmRequests: 1 + steps.filter(s => TOOLS[s.tool].llm).length };
}

async function runStep(body, signal, leftMs) {
  const { goal = '', step = {}, results = [], fileText = '' } = body;
  const tool = TOOLS[step.tool] ? step.tool : null;
  if (!tool) return { ok: false, error: 'أداة غير معروفة', status: 400 };
  const t0 = Date.now();
  const trace = [];
  const done = (o) => { log({ action: 'step', tool, ok: o.ok, ms: Date.now() - t0, trace }); return o; };
  const prior = results.slice(0, MAX_STEPS).map(r => ({ title: clip(r.title, 80), tool: clip(r.tool, 20), status: r.status, output: clip(r.output, 2400), sources: Array.isArray(r.sources) ? r.sources.slice(0, 6) : [] }));

  if (tool === 'search') {
    // An empty search used to come back as a real answer about whatever Wikipedia ranked first
    // (measured 2026-12-07: no input at all returned Bloom's taxonomy). Refuse it instead.
    if (!String(step.input || goal || '').trim()) return { ok: false, error: 'اكتب اللي عايز تبحث عنه الأول', status: 400 };
    const raw = clip(step.input || goal, 200);
    const STOP = /^(عن|في|من|على|و|أو|او|ثم|مع|إلى|الى|هو|هي|ما|ماذا|كيف|لماذا|أحدث|احدث|أفضل|افضل|معلومات|مميزات|عيوب|ومميزاتها|وعيوبها|مميزاتها|عيوبها|ابحث|بحث|تقرير|ملخص|لخص|اكتب|شرح|اشرح|حول|خلال|كوكب|the|of|and|about|pros|cons|advantages|disadvantages|what|how|why)$/i;
    const clean = w => w.replace(/[^\p{L}\p{N}-]/gu, '');
    const words = (raw + ' ' + goal).split(/\s+/).map(clean).filter(w => w.length >= 3 && !STOP.test(w));
    // A full Arabic sentence retrieves junk on Wikipedia. Ask the model for a few short,
    // entity-focused queries instead, and fall back to keyword queries if it is unavailable.
    let gen = [];
    try {
      const q = await ask([
        { role: 'system', content: 'أنت مساعد بحث. حوّل الهدف إلى استعلامات بحث قصيرة وفعّالة على ويكيبيديا. أعد 3 إلى 4 استعلامات فقط، كل استعلام في سطر، بدون ترقيم وبدون شرح. غطِّ كل جزء مطلوب في الهدف باستعلام منفصل: لو الهدف بيطلب «مميزات وعيوب» اعمل استعلام للمميزات واستعلام للعيوب؛ ولو «مقارنة» اعمل استعلام لكل طرف؛ ولو «خطوات» اعمل استعلام للمنهجية. استخدم اللغة الأنسب للمصادر: الإنجليزية للمواضيع العلمية والتقنية، والعربية للمواضيع المحلية.' },
        { role: 'user', content: 'الهدف: ' + clip(goal, 400) + '\nالمطلوب في هذه الخطوة: ' + raw }
      ], false, trace, { budgetMs: Math.min(12000, Math.max(1000, leftMs() - 10000)), maxTokens: 160, maxAttempts: 3, signal, simple: true });
      gen = String(q || '').split('\n').map(l => l.replace(/^[\s\-*\d.)#]+/, '').trim()).filter(l => l.length >= 3 && l.length <= 80).slice(0, 4);
    } catch (e) {}
    if (signal.aborted) return done({ ok: false, error: 'المهمة اتوقفت.', stopped: true });
    const r = await runSearch({ goal, raw, gen, searchRich, clip, log });
    // فلتر أخير على الهدف نفسه: صفحات زي «الرياضيات المسلية» بتطابق كلمة «رياضيات» بس وملهاش
    // علاقة بالخطة، وكانت بتتحط في التقرير كمصدر [1]. لو مفيش ولا صفحة بتشترك مع الهدف في كلمة
    // محددة، بنرميهم كلهم ونقولها بصراحة.
    if (r && r.ok && Array.isArray(r.sources) && r.sources.length) {
      // كلمات عربية ٤ حروف أو أكتر + الكلمات اللاتينية. قبل كده كان بيبص على العربي بس:
      // هدف زي «إيه هو WebAssembly» مالوش ولا كلمة عربية ٤ حروف، فـ terms تبقى فاضية وكل
      // المصادر الصح بتترمي ويطلع «مفيش نتايج مرتبطة بالهدف».
      const terms = [
        ...(String(goal).match(/[\u0600-\u06ff]{4,}/g) || []).map(w => w.replace(/^ال/, '')),
        ...(String(goal).match(/[A-Za-z][A-Za-z0-9+#.-]{2,}/g) || []).map(w => w.toLowerCase()),
      ];
      const rel = !terms.length ? r.sources : r.sources.filter(s2 => {
        const hay = (String(s2.title || '') + ' ' + String(s2.snippet || s2.extract || '')).toLowerCase();
        return terms.some(w => hay.includes(w));
      });
      if (!rel.length) return done({ ok: true, output: 'مفيش نتايج مرتبطة بالهدف، فمفيش مصادر هتتستخدم في التقرير.', sources: [] });
      r.sources = rel;
    }
    return done(r);
  }

  const srcs = numberedSources(prior);
  let user;
  if (tool === 'analyze_file') {
    if (!fileText) return done({ ok: false, error: 'لا يوجد ملف مرفق' });
    user = `الهدف العام: ${clip(goal, 800)}\nالمطلوب في هذه الخطوة: ${clip(step.title, 80)} - ${clip(step.input, 200)}\n\nمحتوى الملف:\n${pickChunks(fileText, (step.title || '') + ' ' + (step.input || '') + ' ' + goal, 9000)}`;
  } else if (tool === 'report') {
    // لو الهدف شخصي/إنشائي (خطة، مقارنة، شرح) ومفيش مصادر، التقرير لازم يتبني على معرفة النموذج
    // مش يقول «مفيش معلومات» — ده اللي كان بيحصل مع «اعمللي خطة مذاكرة فيزياء».
    const hasSrc = Array.isArray(srcs) && srcs.length > 0;
    const needsSrc = NEEDS_WEB.test(String(goal || ''));
    // فقرة «الكود اتكتب كنص ومفيش ملفات» كانت مطلوبة في كل تقرير، فظهرت في تقرير عن المريخ
    // مفيهوش كود. بقت مطلوبة بس لو فيه خطوة كود فعلاً.
    const didCode = prior.some(r => r.tool === 'write_code');
    user = `الهدف العام: ${clip(goal, 800)}\n\nاكتب التقرير النهائي بصيغة Markdown (عنوان، ملخص، التفاصيل، خاتمة). لو الهدف بيطلب حاجة محددة زي «مميزات وعيوب» أو «مقارنة» أو «خطوات»، اعمل أقسام بالشكل المطلوب بالحرف (مثال: قسم «المميزات» وقسم «العيوب») بدل السرد العام عن الموضوع. ${hasSrc ? 'استخدم المعلومات الواردة في نتائج الخطوات أدناه، واذكر المصادر بالأرقام مثل [1] عند الاستشهاد' : (needsSrc ? 'مفيش مصادر خارجية متاحة في المهمة دي: قول بصراحة إنك مش لاقي المصدر/الرقم، ومتألفش أرقام أو وقائع، واكتب اللي تقدر عليه من الهدف نفسه، واقفل التقرير بسطر واحد تسأل فيه المستخدم: تحب أدور بطريقة تانية؟ اكتب كلمة مفتاحية أدق أو مصدر تعرفه' : 'مفيش مصادر خارجية في المهمة دي: اكتب التقرير كامل من معرفتك العامة — محتوى حقيقي ومفيد (خطة/مقارنة/شرح/خطوات فعلية) — وممنوع تكتب «مفيش معلومات» أو تسيب قسم فاضي، وحط في الآخر سطر: «المعلومات دي من معرفة النموذج من غير مصادر خارجية»')}, ${didCode ? 'وأضف في النهاية فقرة "ما تم تنفيذه فعليًا" واكتب فيها الحقيقة: الكود اتكتب كنص في المحادثة، ومفيش ملفات اتعملت في مشاريع المستخدم ومفيش كود اتشغّل.' : 'وأضف في النهاية فقرة قصيرة "ما تم تنفيذه فعليًا" تلخص الخطوات اللي اتنفذت فعلاً ونتيجتها، ومن غير أي كلام عن الكود أو الملفات (مفيش كود في المهمة دي).'} ممنوع تبدأ التقرير أو أي سطر بـ«تم كتابة ملف» أو «تم إنشاء ملف» أو «تم تشغيل» — الأداة مش بتعمل ملفات ومش بتشغّل كود. مهم: لا تسأل أسئلة توضيحية ولا تطلب مصدرًا بديلًا؛ اكتب تقريرًا كاملًا من المتاح، واذكر في سطر واحد ما لا تغطيه المصادر. تذكر فيها الخطوات المكتملة والخطوات التي لم تكتمل أو تم تخطيها بصدق. لا تذكر أي خطوة لم تُنفذ.\n\nنتائج الخطوات:\n${context(prior, srcs)}${fileText ? '\n\n(ملاحظة: الملف المرفق متاح فقط في خطوة تحليل الملف.)' : ''}`;
  } else if (tool === 'write_code') {
    user = `الهدف العام: ${clip(goal, 800)}\nالمطلوب: ${clip(step.title, 80)} - ${clip(step.input, 300)}\n\nاكتب الكود داخل كتل \`\`\` ثم اشرحه بإيجاز بالعربية. لا تدّعي أنك شغّلت الكود.\n\nسياق:\n${context(prior, srcs)}`;
  } else {
    user = `الهدف العام: ${clip(goal, 800)}\nالمطلوب في هذه الخطوة: ${clip(step.title, 80)} - ${clip(step.input, 300)}\n\nنتائج الخطوات السابقة:\n${context(prior, srcs)}`;
  }
  // One capped ask() per step (at most 5 provider attempts, 429 breaker inside). This used to
  // retry the whole provider walk 3 times, so one step could hit providers ~39 times.
  const text = signal.aborted ? '' : await ask([{ role: 'system', content: SYS }, { role: 'user', content: user }], false, trace, { budgetMs: Math.max(1000, leftMs()), maxTokens: tool === 'report' ? 2200 : 1400, maxAttempts: 5, signal });
  if (signal.aborted) return done({ ok: false, error: 'المهمة اتوقفت.', stopped: true });
  if (!text) return done({ ok: false, error: 'الخدمة مشغولة دلوقتي. جرب إعادة المحاولة بعد دقيقة.' });
  // A report must not cite a source number that does not exist: keep only citations with a real source.
  const out = tool === 'report' ? honestReport(keepCitations(text, srcs.length)) : text;
  return done({ ok: true, output: out, sources: tool === 'report' ? srcs : [] });
}

export default async function handler(req, res) {
  const t00 = Date.now();
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = req.body || {};
  // Validate BEFORE charging quota: an empty goal, an unknown tool or a bad action used to cost a
  // daily unit (quota ran first, the 400 came after).
  const action = String(body.action || '');
  if (action === 'plan' && !String(body.goal || '').trim()) return res.status(400).json({ ok: false, error: 'اكتب المهمة الأول' });
  if (action === 'step' && !TOOLS[String((body.step && body.step.tool) || '')]) return res.status(400).json({ ok: false, error: 'bad action' });
  if (action !== 'plan' && action !== 'step') return res.status(400).json({ ok: false, error: 'bad action' });
  if (!rateLimit(req, res, 40, 600000)) return;
  // Quota exhaustion answers 429 { quota: true, error: <Arabic> } from quota(); the client stops
  // the whole task on that flag instead of failing one step and hitting the limit again.
  const signal = disconnectSignal(req, res); // stop button cancels provider fetches server-side
  // Half weight for agent work: the counter is integer-only, so a charged plan/step
  // banks a credit that the next agent call spends (see quota() in _lib.js). A task
  // of plan + 5 steps costs about 3 daily units instead of 6, the credit can only be
  // spent on agent calls, and the global breaker still counts every request. The
  // approval screen's "model requests" number stays exactly as it was.
  if (!(await quota(req, res, 'agent', { creditScope: 'agent', creditCap: 30 }))) return;
  if (signal.aborted) return; // stopped while quota was being checked: no provider work starts
  const budget = action === 'plan' ? PLAN_BUDGET_MS : BUDGET_MS;
  const leftMs = () => budget - (Date.now() - t00);
  // Bank the half-weight credit: after a charged call (success = discount for the
  // next step, failure = refund), and re-bank after a credit-funded call that failed.
  const bankCredit = r => { try { if (!req.__quota?.fromCredit || !r?.ok) refundQuota(req, res); } catch {} };
  try {
    if (action === 'plan') { const r = await plan(body, signal, leftMs); bankCredit(r); if (signal.aborted) return; return res.json(r); }
    const r = await runStep(body, signal, leftMs);
    bankCredit(r);
    if (signal.aborted) return;
    return res.status(r.status || 200).json(r);
  } catch (e) {
    log({ action: body.action, ok: false, err: String(e?.message || e).slice(0, 100) });
    return res.json({ ok: false, error: 'حصل خطأ غير متوقع في الخادم.' });
  }
}
