// Actions on an answer the user already has: regenerate, simplify, more detail, an example, shorter,
// step by step, easier, continue, follow-up suggestions, a chat summary, tasks out of an answer,
// and memory candidates. A separate endpoint from /api/chat on purpose: this work is optional, so a
// failure here must never touch normal chat.
import { ask, askStream, BUSY_MSG, SYSTEM_PROMPT, rateLimit, quota, refundQuota, cors, compressHistory } from './_lib.js';
import { stylePrompt } from './_style.js';
import { cleanAnswer, EMPTY_ANSWER } from './_intent.js';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '2mb' } } };

const RULES = 'قواعد ثابتة: نفس لغة السؤال الأصلي (عربية عامية لو السؤال عامية). ممنوع اختراع حقائق أو مصادر أو أرقام. ممنوع تحيات ولا مقدمات ولا تكرار للسؤال. ابدأ بالمحتوى مباشرة. ممنوع أي كلام عن البحث أو المصادر أو الأدلة أو «استناداً إلى…» أو «(من معرفتي العامة)»: إحنا بنعيد صياغة إجابة موجودة، مش بنعمل بحث. الشغل هنا على النص اللي بين <<< و >>> فقط: أعد صياغته هو، وممنوع تطلب من المستخدم أي تفاصيل أو توضيح، وممنوع تسأله أي سؤال، وممنوع ترد على السؤال الأصلي من جديد — لو النص قصير أو ناقص، اشتغل على اللي فيه وبس.';

const TASKS = {
  regen: 'اكتب إجابة جديدة على السؤال ده من الصفر، مختلفة فعلًا عن الإجابة القديمة: ترتيب مختلف، أمثلة مختلفة، وصياغة مختلفة. لو الإجابة القديمة فيها كود، اكتب حلًا مختلفًا أو أوضح. ممنوع نسخ جمل الإجابة القديمة.',
  rephrase: 'أعد صياغة نفس الإجابة بكلمات وترتيب مختلف تمامًا، نفس المعنى ونفس الحقائق بالظبط، من غير أي زيادة أو نقصان. لو الإجابة فيها كود سيب الكود زي ما هو.',
  translate: 'ترجم الإجابة دي للإنجليزية بشكل طبيعي ومفهوم، وحافظ على المصطلحات التقنية زي ما هي. لو الإجابة أصلًا إنجليزي، ترجمها لعربية فصحى بسيطة. اكتب الترجمة بس من غير أي تعليق.',
  // اتجاه الترجمة بيتحدد من النص نفسه، مش من الموديل: النص اللاتيني يروح عربي والعربي يروح إنجليزي.
  translateToAr: 'ترجم النص ده لعربية فصحى بسيطة وطبيعية، وحافظ على المصطلحات التقنية زي ما هي. اكتب الترجمة العربية بس من غير أي تعليق. ممنوع تسيب النص إنجليزي أو تعيد صياغته بالإنجليزي — لازم المخرَج يكون عربي.',
  translateToEn: 'ترجم النص ده لإنجليزية طبيعية ومفهومة، وحافظ على المصطلحات التقنية زي ما هي. اكتب الترجمة الإنجليزية بس من غير أي تعليق. ممنوع تسيب النص عربي — لازم المخرَج يكون إنجليزي.',
  simplify: 'بسّط نفس الإجابة: جمل أقصر، كلمات أسهل، وشيّل أي تفصيل مش ضروري. نفس المعنى بالظبط، لكن أسهل في القراءة.',
  detail: 'اشرح نفس الموضوع بتفصيل أكبر: أسباب، خطوات، تفاصيل ناقصة، وحالات خاصة. ضيف اللي الإجابة القديمة ما قالتهوش، وممنوع تعيد نفس الكلام.',
  example: 'ادّي مثال عملي واحد أو اتنين يوضحوا نفس الفكرة. المثال يكون ملموس وقريب من حياة طالب، مع توضيح ليه المثال ينطبق.',
  shorten: 'اختصر نفس الإجابة لأقل عدد كلمات ممكن مع الحفاظ على كل المعلومات الأساسية. النقط المهمة فقط، بدون مقدمات.',
  steps: 'حوّل الشرح لخطوات مرقّمة واضحة، كل خطوة سطر أو سطرين، وبعدها سطر واحد يقول إزاي يتأكد إن الخطوة نجحت.',
  easier: 'اشرح نفس الموضوع كأنك بتشرح لطالب أصغر سنًا: تشبيهات من الحياة اليومية، بدون مصطلحات غير مشروحة، ولو اضطررت لمصطلح اشرحه في نفس السطر.',
  continue: 'كمّل الإجابة القديمة من النقطة اللي وقفت عندها بالظبط. ممنوع تعيد أي جزء من الكلام السابق، وممنوع تلخصه. ابدأ من التكملة مباشرة.',
  story: 'كمّل القصة من آخر جملة بالظبط. ابدأ بأول جملة سردية على طول، من غير أي كلام عن نفسك أو عن الطلب. ممنوع تعيد أي جملة موجودة أو تعيد صياغتها، وممنوع تكتب مقدمة أو تعليق أو عنوان. اكتب من 120 لـ180 كلمة بنفس الصوت والزمن، وخلّي الأحداث تتقدّم فعلًا.',
  suggest: 'اقترح 3 أسئلة متابعة مفيدة ومناسبة للسياق، مختلفة عن السؤال الحالي وعن أي سؤال بديهي. اكتب كل سؤال في سطر لوحده، من غير ترقيم ومن غير شرطات ومن غير أي كلام تاني، وكل سؤال أقل من 12 كلمة.',
  summarize: 'لخّص المحادثة دي في نقاط قصيرة: الموضوع الأساسي، أهم 3 لـ6 نتائج أو قرارات، وأي حاجة لسه مفتوحة. اكتب كل نقطة في سطر يبدأ بـ«- ».',
  recap: 'اكتب استكمال قصير من 3 لـ4 سطور يقول فين وقفنا وإيه الخطوة الجاية، بصيغة «إحنا كنا بنعمل كذا، ووقفنا عند كذا، ونقدر نكمل بكذا».',
  tasks: 'استخرج من الإجابة دي المهام العملية اللي المستخدم المفروض يعملها. اكتب كل مهمة في سطر لوحده، صيغة أمر قصيرة (٦ كلمات أو أقل)، من غير ترقيم ولا شرطات ولا مقدمات. لو مفيش مهام حقيقية اكتب سطر واحد: لا يوجد.',
  memory: 'استخرج من كلام المستخدم ده المعلومات اللي تستحق الحفظ في الذاكرة (اسم، تفضيلات، مشروع، طريقة شرح مفضلة، مواعيد). كل معلومة في سطر واحد قصير يبدأ بضمير المتكلم كأن المستخدم قاله بنفسه. ممنوع أي معلومة حساسة (كلمات مرور، أرقام بطاقات، عنوان سكن دقيق، بيانات صحية). لو مفيش حاجة تستحق الحفظ اكتب سطر واحد: لا يوجد.',
};

const MAX_IN = 6000;
const clip = v => String(v == null ? '' : v).slice(0, MAX_IN);

// تشغيل الأكواد على Wandbox: مجاني، من غير مفتاح ولا حساب. المتصفح ممنوع يكلمه (CSP + CORS)
// فبينده من السيرفر هنا. أي فشل بيرجع رسالة صريحة — ممنوع ندّعي إن الكود اتنفّذ وهو ما اتنفذش.
const WANDBOX = 'https://wandbox.org/api/compile.json';
const RUN_COMPILERS = { java: 'openjdk-jdk-22+36', cs: 'mono-6.12.0.199', c: 'gcc-13.2.0-c', cpp: 'gcc-13.2.0', php: 'php-8.3.12', sql: 'sqlite-3.46.1' };
async function runCode(lang, code, stdin) {
  const compiler = RUN_COMPILERS[String(lang || '')];
  if (!compiler) return { ok: false, error: 'لغة غير مدعومة للتشغيل' };
  let src = String(code || '').slice(0, 20000);
  if (lang === 'java') {
    // رسالة واضحة بدل خطأ المترجم الخام: الملف لازم يكون فيه class اسمه Main.
    const cls = src.match(/\b(?:public\s+|final\s+|abstract\s+)*class\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
    if (cls && cls[1] !== 'Main') {
      return { ok: false, error: 'اسم الكلاس لازم يبقى Main — غيّر «' + cls[1] + '» لـ«Main» وشغّل تاني.' };
    }
    src = src.replace(/\bpublic\s+(final\s+)?class\s+Main\b/, 'class Main');
  }
  try {
    const r = await fetch(WANDBOX, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ compiler: compiler, code: src, stdin: String(stdin || '') }),
      signal: AbortSignal.timeout(25000),
    });
    const j = await r.json().catch(() => null);
    if (!j) throw new Error('bad-json');
    // Wandbox بيرجّع نص البرنامج على stderr في program_error لوحده، وكنا بنرميه. النتيجة إن
    // segfault (status 139) وJava exception وC# unhandled exception كانوا بيرجعوا من غير أي نص
    // خالص. بنضمّه لمكان الخطأ، وبرنامج ناجح عنده تحذيرات بيرجع err مع status صفر (العميل بيعرضه
    // كتحذير مش كفشل). program_message مش بنضمّه لأنه بيجمع stdout وstderr مع بعض فيتكرر الناتج.
    return { ok: true, status: String(j.status == null ? '' : j.status), out: String(j.program_output || ''), err: String(j.compiler_error || j.compiler_message || j.program_error || '') };
  } catch (e) {
    return { ok: false, error: 'السيرفر المجاني مش راضي دلوقتي، جرّب تاني بعد شوية.' };
  }
}

export default async function handler(req, res) {
  const T0 = Date.now();
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 40, 600000)) return;
  // These actions consume real provider quota, so they are counted now — but at half
  // weight (a charged action banks a credit the next reply action spends; see quota()
  // in _lib.js), because the original reply was already paid for. The one exception is
  // 'suggest': it fires automatically after every answer, so charging it would double
  // the price of every message for something the user did not ask for. It stays
  // not charged to the user's slice, but counted by the global breaker and tightly
  // capped (small token ceiling, few attempts, short budget).
  const leftMs = () => 50000 - (Date.now() - T0); // inside the 60s function ceiling
  const modelBudget = () => Math.max(1000, leftMs() - 3000);

  const b = req.body || {};
  // مسار تشغيل الأكواد من المحرر — مستقل تمامًا عن أفعال الإجابة، وأي فشل فيه مش بيلمسها.
  if (String(b.action || '') === 'run') {
    const rr = await runCode(b.lang, b.code, b.stdin);
    return res.status(200).json(rr);
  }
  const mode = String(b.mode || '');
  let rule = TASKS[mode];
  if (!rule) return res.status(400).json({ ok: false, error: 'mode غير معروف' });
  if (mode === 'translate') {
    const src = String(b.answer || '') + ' ' + String(b.question || '');
    const latin = (src.match(/[A-Za-z]/g) || []).length;
    const arabic = (src.match(/[\u0600-\u06FF]/g) || []).length;
    rule = latin > arabic ? TASKS.translateToAr : TASKS.translateToEn;
  }

  const question = clip(b.question);
  const answer = clip(b.answer);
  // Nothing to rewrite is not a model request.
  if (!question && !answer && mode !== 'summarize' && mode !== 'recap' && mode !== 'suggest') {
    return res.status(400).json({ ok: false, error: 'مفيش نص' });
  }
  const history = compressHistory((Array.isArray(b.history) ? b.history : []).slice(-10)
    .map(m => ({ role: m && m.role === 'assistant' ? 'assistant' : 'user', content: clip(m && m.content) }))
    .filter(m => m.content), { maxChars: 12000, maxMsgs: 10 });

  const parts = [SYSTEM_PROMPT, rule, RULES];
  const style = stylePrompt({ persona: b.persona, style: b.style, mode: b.mode === 'learn' ? 'learn' : (b.focus ? 'focus' : ''), userText: String(b.question || '') });
  if (style) parts.push(style);

  let user;
  if (mode === 'summarize' || mode === 'recap') {
    const convo = history.length ? history.map(m => (m.role === 'user' ? 'المستخدم: ' : 'المساعد: ') + m.content).join('\n') : ('المستخدم: ' + question + '\nالمساعد: ' + answer);
    user = 'المحادثة:\n' + convo.slice(-12000);
  } else if (mode === 'suggest' || mode === 'tasks' || mode === 'memory') {
    user = (question ? 'سؤال المستخدم: ' + question + '\n\n' : '') + 'إجابة المساعد: ' + answer;
  } else if (mode === 'regen') {
    user = 'السؤال: ' + question + (history.length ? '\n\nسياق المحادثة:\n' + history.map(m => (m.role === 'user' ? 'المستخدم: ' : 'المساعد: ') + m.content).join('\n') : '');
  } else if (mode === 'story') {
    // «كمّل القصة» كان بياخد إطار «النص المطلوب إعادة صياغته» فالموديل كان بيعيد صياغة المدخل
    // ويقول «التكملة جاهزة». الإطار هنا بيقول صريح: كمّل من آخر جملة من غير تكرار.
    user = 'القصة لحد دلوقتي:\n<<<\n' + answer + '\n>>>\n\nكمّل من آخر جملة. متكتبش أي حاجة من اللي فوق تاني ولا تعيد صياغتها.';
  } else {
    // The old answer is the only thing to work on. Putting the question first made the model
    // answer the question again, and when the question was an image prompt it asked the user for
    // picture details instead of rewriting the text it was handed.
    // The question is deliberately not sent: even labelled "for context only", a question like
    // «عايز صورة قطة» made the model answer it and forget the text it was asked to rewrite.
    user = 'النص المطلوب إعادة صياغته:\n<<<\n' + answer + '\n>>>';
  }

  // نفس قاعدة الشات: القيد على شكل الرد بيتكرر في آخر رسالة (آخر حاجة الموديل بيقراها).
  const caps = [];
  if (b.style === 'short') caps.push('أقصى ٤٠ كلمة');
  if (b.focus) caps.push('أقصى ٥٠ كلمة، بدون اقتراحات ولا أسئلة متابعة');
  if (b.mode === 'learn') caps.push('خطوات مرقّمة 1. 2. 3. وآخر سطر يبدأ بـ«تلميح:»');
  const userWithCaps = caps.length ? user + '\n\n[قيد إجباري على شكل الرد: ' + caps.join(' · ') + ']' : user;
  const msgs = [{ role: 'system', content: parts.join('\n\n') }, { role: 'user', content: userWithCaps }];
  const trace = [];
  // Output ceilings per mode: suggestions/tasks/memory are short lists, a rewrite is
  // bounded by the text it rewrites. The old flat 1800-token stream ceiling paid for
  // room these actions never use.
  const LIGHT = { suggest: 220, tasks: 300, memory: 300, shorten: 700, recap: 500 };
  const maxTokens = LIGHT[mode] || 1500;
  const light = mode === 'suggest' || mode === 'tasks' || mode === 'memory';
  if (mode === 'suggest') {
    if (!(await quota(req, res, 'reply', { globalOnly: true }))) return;
  } else if (!(await quota(req, res, 'reply', { creditScope: 'reply', creditCap: 30 }))) return;
  const bankCredit = ok => { try { if (mode !== 'suggest' && (!req.__quota?.fromCredit || !ok)) refundQuota(req, res); } catch {} };

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  const w = o => { try { res.write(JSON.stringify(o) + '\n'); } catch {} };
  const ac = new AbortController();
  res.on('close', () => ac.abort());

  // Same guard as chat: hold the opening so a research-style preamble never reaches the bubble.
  let head = '', sentHead = false;
  let shown = '';
  const push = v => { if (!v) return; shown += v; w({ t: 'd', v }); };
  const emit = v => { if (sentHead) return push(v); head += v; if (head.length >= 60) { sentHead = true; push(cleanAnswer(head)); } };
  // «كمّل» على اللايف ١٠ ديسمبر رجّع نفس النقط اللي كانت في الإجابة (القلب، المزاج) بدل ما يكمّل.
  // البرومبت لوحده مش كفاية، فبنقيس: نسبة الكلمات المهمة المشتركة بين الرد الجديد والإجابة القديمة.
  // القياس على نصوص حقيقية من اللايف: رد «كمّل» المكرر طلع ٤١٪ كلمات مشتركة مع الإجابة القديمة،
  // والتكملة الحقيقية ٩٪ — فالعتبة ٢٥٪. لو التكرار فوقها، بنطلب مرة تانية بتعليمات أشد وبنستخدم الأقل. التكملة مش بتستريم
  // عشان نقدر نستبدل الرد قبل ما المستخدم يشوفه.
  const contWords = t => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 3));
  const contOverlap = (a, b) => { const A = contWords(a), B = contWords(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / A.size; };
  let full = '';
  if (mode === 'continue') {
    const strict = user + '\n\nمهم: الكلام اللي فوق اتقال خلاص. ممنوع تكرار أي فكرة أو مثال أو كلمة مفتاحية منه. اكتب معلومات جديدة بس. لو مفيش جديد فعلاً، اكتب سطر واحد: «الإجابة كده خلصت — تحب أضيف حاجة معينة؟»';
    const first = await ask(msgs, false, trace, { budgetMs: Math.max(1000, modelBudget() - 12000), maxAttempts: 3, maxTokens, simple: false }) || '';
    let best = first, score = contOverlap(first, answer);
    if (first && score > 0.25 && leftMs() > 10000) {
      const retry = await ask([{ role: 'system', content: parts.join('\n\n') }, { role: 'user', content: strict }], false, trace, { budgetMs: modelBudget(), maxAttempts: 2, maxTokens, simple: false }) || '';
      if (retry && contOverlap(retry, answer) < score) { best = retry; score = contOverlap(retry, answer); }
    }
    full = best;
    if (full) { sentHead = true; push(cleanAnswer(full)); }
    if (b.debug) w({ t: 'repeat', v: Math.round(score * 100) });
  } else {
    let streamEmitted = false;
    full = await askStream(msgs, false, trace, v => { streamEmitted = true; emit(v); }, ac.signal, { route: 'general', budgetMs: modelBudget(), maxAttempts: 3, maxTokens, ...(light ? { simple: true } : { simple: false }) });
    // No second provider chain once text was emitted (same rule as chat).
    if (!full && !streamEmitted && leftMs() > 8000) {
      const alt = await ask(msgs, false, trace, { budgetMs: modelBudget(), maxAttempts: 2, maxTokens, ...(light ? { simple: true } : { simple: false }) });
      if (alt) { full = alt; push(sentHead ? alt : cleanAnswer(alt)); sentHead = true; }
    }
    if (!full && shown.trim()) full = shown;
  }
  // البادئة المحتجزة (أقل من ٦٠ حرف) ما تندفعش غير لما نعرف إن الرد كمّل: قبل كده لو الستريم
  // اتقطع بعد كلمتين، المستخدم كان بيشوف «The user» في خانة النتيجة كأنها ترجمة كاملة.
  bankCredit(!!full);
  if (!full) { w({ t: 'err', v: BUSY_MSG }); return res.end(); }
  if (!sentHead && head) { sentHead = true; push(cleanAnswer(head)); }
  if (!shown.trim()) w({ t: 'd', v: EMPTY_ANSWER });
  w({ t: 'end', mode });
  if (b.debug) w({ t: 'trace', v: trace });
  return res.end();
}
