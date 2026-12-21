// Providers are tried in order. A provider with no key is skipped. (v3)
const GEMINI_KEY = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const GEMINI_MODELS = (process.env.GEMINI_MODELS || 'gemini-3.5-flash-lite,gemini-3.8-flash').split(',');
const GROQ_KEY = process.env.GROQ_API_KEY || '';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_TEXT = (process.env.GROQ_TEXT_MODELS || 'openai/gpt-oss-120b,openai/gpt-oss-20b').split(',');
const GROQ_VISION = (process.env.GROQ_VISION_MODELS || 'qwen/qwen3.8-27b').split(',');
const OR_KEY = process.env.OPENROUTER_API_KEY || '';
const OR_URL = process.env.OR_URL || 'https://openrouter.ai/api/v1/chat/completions';
const OR_TEXT = (process.env.OR_TEXT_MODELS || 'nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-lightning:free,openrouter/free').split(',');
const OR_VISION = (process.env.OR_VISION_MODELS || 'nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,openrouter/free').split(',');
const CF_ACC = process.env.CF_ACCOUNT_ID || '2580262a2e97430cf79e488dbb0d6f77';
const CF_KEY = process.env.CF_API_TOKEN || '';
const CF_URL = `https://api.cloudflare.com/client/v4/accounts/${CF_ACC}/ai/v1/chat/completions`;
const CF_TEXT = (process.env.CF_TEXT_MODELS || '@cf/meta/llama-3.3-70b-instruct-fp8-fast,@cf/google/gemma-4-26b-a4b-it,@cf/openai/gpt-oss-20b,@cf/meta/llama-3.1-8b-instruct-fp8').split(',');
const CF_VISION = (process.env.CF_VISION_MODELS || '@cf/meta/llama-3.2-11b-vision-instruct,@cf/llava-hf/llava-1.5-7b-hf').split(',');
const POLL_URL = process.env.LLM_URL || 'https://text.pollinations.ai/openai';
const POLL_KEY = process.env.LLM_KEY || '';

// Foreign-script guard: when the user writes Arabic, Chinese/Japanese/Korean/Cyrillic characters in the reply are a model glitch.
const FOREIGN = /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef\u0400-\u04ff]/;
const FOREIGN_G = /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef\u0400-\u04ff]+/g;
export const wantsArabic = messages => { const u = [...messages].reverse().find(m => m.role === 'user'); const t = typeof u?.content === 'string' ? u.content : (u?.content || []).map(x => x.text || '').join(' '); return /[\u0600-\u06ff]/.test(t) && !FOREIGN.test(t); };
export const stripForeign = t => t.replace(FOREIGN_G, '').replace(/[ \t]{2,}/g, ' ').replace(/ ([،.؟!:])/g, '$1');
export const BUSY_MSG = 'المحرك مشغول شوية دلوقتي. جرّب تبعت تاني بعد لحظة — مش محتاج تعيد كتابة السؤال.';

// ---- Provider attempt cap + 429 circuit breaker ----
// One ask()/askStream()/askTools() call used to walk the whole provider list (13+ fetches, and
// callers that fell back or retried multiplied that). Now at most MAX_ATTEMPTS real fetches happen
// per call, in the original priority order; a provider that answers 429 is skipped for a short
// cooldown (same request and the next ones on this warm instance) and a skipped provider does not
// eat an attempt, so the cap still reaches later providers when an early one is rate-limited.
const clampNum = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(hi, Math.max(lo, Math.round(n))) : d; };
export const MAX_ATTEMPTS = clampNum(process.env.PROVIDER_MAX_ATTEMPTS, 5, 1, 5);
const COOLDOWN_MS = clampNum(process.env.PROVIDER_429_COOLDOWN_MS, 60000, 1000, 300000);
const BREAKER = new Map(); // provider family -> epoch ms until which it is skipped
export const __resetProviderBreaker = () => BREAKER.clear(); // local tests only
const provOf = url => { try { return new URL(url).host; } catch { return String(url); } };
const breakerOpen = prov => (BREAKER.get(prov) || 0) > Date.now();
function tripBreaker(prov, retryAfterSec) {
  const wait = Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? Math.min(300000, Math.max(COOLDOWN_MS, retryAfterSec * 1000)) : COOLDOWN_MS;
  BREAKER.set(prov, Date.now() + wait);
  if (BREAKER.size > 64) for (const [k, v] of BREAKER) if (v <= Date.now()) BREAKER.delete(k);
}
const retryAfterOf = r => { const s = Number(r?.headers?.get?.('retry-after')); return Number.isFinite(s) ? s : NaN; };
// Combine a caller abort signal (client pressed stop / overall deadline) with a per-attempt timeout.
function attemptSignal(signal, timeoutMs) {
  const to = AbortSignal.timeout(Math.max(250, timeoutMs));
  if (!signal) return to;
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([signal, to]);
  const ctl = new AbortController();
  const onAbort = () => ctl.abort(signal.reason);
  if (signal.aborted) ctl.abort(signal.reason); else signal.addEventListener('abort', onAbort, { once: true });
  to.addEventListener('abort', () => ctl.abort(to.reason), { once: true });
  return ctl.signal;
}
const provError = (status, retryAfterSec) => { const e = new Error('provider failed'); e.status = status; e.retryAfterSec = retryAfterSec; return e; };

async function call(url, key, model, messages, trace, maxTokens = 1500, opts = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
      signal: attemptSignal(opts.signal, opts.timeoutMs || (url === CF_URL ? 20000 : 14000)),
    });
    const j = await r.json().catch(() => ({}));
    const text = j.choices?.[0]?.message?.content;
    const bad = !text || /api key|budget|rate limit|quota|insufficient|edit.*key|enter\.pollinations/i.test(text.slice(0, 300)) && text.length < 600;
    trace.push(`${model}:${r.status}${bad ? ':bad' : ':ok'}:${Date.now() - t0}ms${!r.ok ? ':' + String(j.error?.message || j.error || '').slice(0, 80) : ''}`);
    if (!r.ok || bad) {
      // Some free providers answer 200 with a rate-limit sentence as the "reply": that is a 429
      // for breaker purposes, otherwise the next models of the same provider get hit immediately.
      const rateText = bad && text && /rate limit|quota|insufficient|budget/i.test(text.slice(0, 300));
      throw provError(r.ok && rateText ? 429 : r.status, retryAfterOf(r));
    }
    return text;
  } catch (e) {
    if (!trace.at(-1)?.startsWith(model)) trace.push(`${model}:err:${e.name}`);
    throw e;
  }
}


// Gemini's OpenAI-compatible endpoint rejected image requests with 400 for every model, so images
// never reached a provider. Use Gemini's own API shape (inline_data) for vision; it is the one
// format the models accept directly.
async function geminiVision(messages, model, trace, maxTokens = 1200, opts = {}) {
  const t0 = Date.now();
  try {
    const sys = messages.filter(m => m.role === 'system').map(m => (typeof m.content === 'string' ? m.content : '')).join('\n').slice(0, 4000);
    const parts = [];
    for (const m of messages.filter(m => m.role !== 'system').slice(-6)) {
      if (typeof m.content === 'string') { parts.push({ text: (m.role === 'user' ? 'المستخدم: ' : 'المساعد: ') + m.content }); continue; }
      for (const part of (m.content || [])) {
        if (part.type === 'text') parts.push({ text: 'المستخدم: ' + part.text });
        else if (part.type === 'image_url' && part.image_url?.url) {
          const url = String(part.image_url.url);
          const m2 = url.match(/^data:([^;]+);base64,(.+)$/);
          if (m2) parts.push({ inline_data: { mime_type: m2[1], data: m2[2] } });
        }
      }
    }
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}), generationConfig: { maxOutputTokens: maxTokens, temperature: 0.6 } }),
      signal: attemptSignal(opts.signal, opts.timeoutMs || 20000),
    });
    const j = await r.json().catch(() => ({}));
    const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    const msg = j.error?.message || '';
    trace.push(`${model}(native):${r.status}${text ? ':ok' : ':bad'}:${Date.now() - t0}ms${msg ? ':' + String(msg).slice(0, 80) : ''}`);
    if (!r.ok || !text) throw provError(r.status, retryAfterOf(r));
    return text;
  } catch (e) {
    if (!trace.at(-1)?.includes(model)) trace.push(`${model}(native):err:${e.name}`);
    throw e;
  }
}

// ---- Task router ----
// One classifier, one config map. The model order per task comes from env vars, so adding or
// reordering a model later is a config change on Vercel, not a code change. Until the benchmark
// says otherwise every route falls back to the same list, so behaviour is unchanged today.
const envList = (k, def) => (process.env[k] || def).split(',').map(x => x.trim()).filter(Boolean);
const BASE = OR_TEXT.join(',');
const ROUTES = {
  general: envList('OR_ROUTE_GENERAL', BASE),
  code: envList('OR_ROUTE_CODE', process.env.OR_ROUTE_GENERAL || BASE),
  math: envList('OR_ROUTE_MATH', process.env.OR_ROUTE_GENERAL || BASE),
  arabic: envList('OR_ROUTE_ARABIC', process.env.OR_ROUTE_GENERAL || BASE),
  research: envList('OR_ROUTE_RESEARCH', process.env.OR_ROUTE_GENERAL || BASE),
};
const RX_CODE = /```|(^|\s)(python|javascript|typescript|java|c\+\+|html|css|react|sql|node|php|kotlin|swift|bash)(\s|$)|كود|برمج|دالة|فانكشن|خطأ في الكود|debug|bug/i;
const RX_MATH = /احسب|احسبلي|معادلة|معادلات|جبر|تفاضل|تكامل|مشتقة|مصفوفة|احتمال|لوغاريتم|رياضيات|حل المسألة|integral|derivative|equation|matrix|probability|theorem|برهان/i;
const RX_AR = /اكتب (لي )?(مقال|موضوع|رسالة|خطاب|تقرير|قصة|قصيدة)|صياغة|أعد صياغة|لخص|تلخيص|إعراب|نحو|بلاغة/i;
export function routeFor(messages, hasImage = false, useSearch = false) {
  const u = [...messages].reverse().find(m => m.role === 'user');
  const t = typeof u?.content === 'string' ? u.content : (u?.content || []).map(x => x.text || '').join(' ');
  if (hasImage) return 'vision';
  if (useSearch) return 'research';
  if (RX_CODE.test(t)) return 'code';
  if (RX_MATH.test(t)) return 'math';
  if (RX_AR.test(t)) return 'arabic';
  return 'general';
}
const orList = (route, hasImage) => (hasImage ? OR_VISION : (ROUTES[route] || ROUTES.general));

// ---- Simple-question routing (cheaper/faster models first) ----
// Conservative on purpose: only a short, single, self-contained question in a short
// conversation counts as simple. Anything code/math/writing/research/curriculum/time-
// sensitive, anything long, and anything with a big history keeps the original order,
// so complex questions see exactly the models they saw before. Within each provider
// family the small models move first (flash-lite, 20B, lightning/26B-a4b, 8B); the
// provider order itself and the attempt cap do not change, so if the cheap models are
// down the request still falls through to the stronger ones in the same call.
const RX_COMPLEX = /قارن|مقارنة|حلّ?ل|تحليل|اشرح|شرح|بالتفصيل|تفصيل|خطوات|خطة|مقال|موضوع تعبير|قصة|بحث|مصادر|أحدث|احدث|آخر أخبار|اخبار|أخبار|سعر|أسعار|اسعار|النهاردة|النهارده|اليوم|دلوقتي|حاليًا|حاليا|منهج|درس|امتحان|واجب|مذاكرة|ترجم النص|لخّ?ص|تلخيص|اكتب|أنشئ|انشئ|صمّ?م|compare|analy[sz]e|explain|essay|research|latest|news|price|today|step by step|in detail/i;
export function isSimpleQuestion(messages) {
  const turns = (messages || []).filter(m => m.role === 'user' || m.role === 'assistant');
  if (!turns.length || turns.length > 10) return false;
  const last = turns[turns.length - 1];
  if (last.role !== 'user' || typeof last.content !== 'string') return false;
  const t = last.content.trim();
  if (t.length < 2 || t.length > 140) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length > 20) return false;
  if ((t.match(/[؟?]/g) || []).length > 1) return false;
  if (/```|https?:\/\//.test(t)) return false;
  if (RX_CODE.test(t) || RX_MATH.test(t) || RX_AR.test(t) || RX_COMPLEX.test(t)) return false;
  if (/\d\s*[-+*/=^]\s*\d/.test(t)) return false; // arithmetic/equations keep the strong order
  const total = turns.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : 0), 0);
  if (total > 6000) return false;
  // A longer message must actually look like a question or a greeting, not a task dump.
  const looksAsk = /[؟?]\s*$/.test(t) || /^(ايه|إيه|مين|امتى|إمتى|فين|ازاي|إزاي|ليه|هل|يعني ايه|يعني إيه|عامل|ازيك|إزيك|سلام|اهلا|أهلا|شكرا|شكرًا|صباح|مساء|ترجم|what|who|when|where|why|how|is|are|hi|hello|hey|thanks)\b/i.test(t);
  return words.length <= 8 || looksAsk;
}
const cheapRank = model => {
  const m = String(model).toLowerCase();
  if (/flash-lite|mini|nano|small|[-_/](7|8)b\b/.test(m)) return 0;
  if (/lightning|a4b|[-_/](20|26|27)b\b/.test(m)) return 1;
  if (/70b|120b|super|large|pro\b/.test(m)) return 3;
  return 2;
};
export const cheapFirst = list => list.map((m, i) => [cheapRank(m), i, m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
const simpleOf = (messages, hasImage, opts) => !hasImage && opts.simple !== false && (opts.simple === true || isSimpleQuestion(messages));

// ---- History compression ----
// The chat used to send the last 20 messages at up to 8000 chars each (160k chars of
// history alone) to every provider attempt. This keeps a total character budget for
// user/assistant turns: the newest message stays whole (head+tail if it is over the
// cap, so a question appended after attached excerpts is never cut off), recent turns
// keep more than old ones, and the oldest turns drop first. System messages (evidence,
// file, curriculum, style) are not touched. Order is preserved.
const CTX_CAPS = [8000, 4000, 3000, 2500, 2000, 1500, 1200, 1000];
function clipHeadTail(text, alloc) {
  if (text.length <= alloc) return text;
  const marker = '\n[…]\n';
  const room = Math.max(0, alloc - marker.length);
  const head = Math.ceil(room * 0.65);
  return text.slice(0, head) + marker + text.slice(text.length - (room - head));
}
export function compressHistory(messages, opts = {}) {
  const maxChars = opts.maxChars || 18000;
  const maxMsgs = opts.maxMsgs || 20;
  const list = Array.isArray(messages) ? messages : [];
  const turnIdx = list.map((m, i) => (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') ? i : -1).filter(i => i >= 0);
  const keepTurns = new Set(turnIdx.slice(-maxMsgs));
  const kept = new Map(); // index -> content
  let remaining = maxChars;
  const newestFirst = [...keepTurns].reverse();
  for (let rank = 0; rank < newestFirst.length; rank++) {
    const i = newestFirst[rank];
    const cap = CTX_CAPS[rank] || 700;
    const alloc = Math.min(cap, remaining);
    if (alloc < 250 && rank >= 3) break; // budget spent: oldest turns drop, recent ones stay
    if (alloc <= 0) break;
    const content = clipHeadTail(String(list[i].content), alloc);
    kept.set(i, content);
    remaining -= content.length;
  }
  const out = [];
  list.forEach((m, i) => {
    if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
      if (kept.has(i)) out.push({ ...m, content: kept.get(i) });
    } else out.push(m);
  });
  return out;
}

// hasImage: only some providers can read images.
// آخر سبب إنهاء من المزوّد ('stop' أو 'length'). markTruncated في chat.js كان بيخمّن
// إن الرد اتقطع من علامة الترقيم الأخيرة، فكان بيلزق «الرد اتقطع» على إجابات كاملة
// بتخلص بإيموجي أو رقم أو سطر كود. دلوقتي بنعتمد على سبب الإنهاء الحقيقي.
let LAST_FINISH = '';
export const lastFinish = () => LAST_FINISH;

export async function ask(messages, hasImage = false, trace = [], opts = {}) {
  LAST_FINISH = '';
  const tries = []; const t0 = Date.now();
  const simple = simpleOf(messages, hasImage, opts);
  if (simple) trace.push('route:simple');
  // A simple short question does not need a 1500-token ceiling; capping it saves
  // provider quota and time. Callers that asked for less keep their own cap.
  // سؤال بسيط = سقف ١٠٠٠ توكن. لكن مسألة رياضيات/فيزياء بخطوات + مثال بتعدّي السقف فبترجع
  // مقطوعة في نص الجملة (قياس لايف: مسألة نيوتن اتقطعت عند «ينص على أن»). المسائل بتاخد سقف أعلى.
  const mathy = /[=∫√±]|\d\s*[-+*/^]\s*\d|اشتق|تكامل|احسب|وازن|عجلة|سرعة|قوة|كتلة|معادلة|قانون|احتمال|نسبة|إعراب|اعرب/i.test(String((messages.filter(m => m.role === 'user').pop() || {}).content || ''));
  const mt = simple ? Math.min(opts.maxTokens || (mathy ? 1800 : 1000), mathy ? 1800 : 1000) : (opts.maxTokens || 1500);
  const order = list => (simple ? cheapFirst(list) : list);
  // Per-attempt timeout is clamped to whatever is left of the caller's budget, so one slow
  // provider cannot push the whole request past the caller's deadline / the function limit.
  const left = () => (opts.budgetMs ? opts.budgetMs - (Date.now() - t0) : Infinity);
  // السؤال البسيط بياخد مهلة محاولة أقصر: مزوّد معلّق كان بيخلي سؤال زي «شكرًا» ياخد ١٠ ثواني.
  // سؤال بسيط: ميزانية كلية ٨ ثواني وسقف ٤ للمحاولة، عشان «شكرًا يا صاحبي» ترجع بسرعة
  // بدل ما سلسلة المزوّدين تاخد ١٣ ثانية.
  // ٨ ثواني كانت بتخلص قبل ما محاولة الإعادة تلحق تشتغل، فالسؤال البسيط بيرجع «مشغول» من غير
  // فرصة تانية. ١١ ثانية بتدّي الإعادة مساحة، وسقف المحاولة الواحدة فضل ٤ ثواني فمفيش تعليق طويل.
  if (simple && opts.budgetMs) opts = { ...opts, budgetMs: Math.min(opts.budgetMs, 11000) };
  const attemptOpts = base => ({ signal: opts.signal, timeoutMs: Math.max(250, Math.min(simple ? 4000 : base, left())) });
  if (hasImage && GEMINI_KEY) for (const m of GEMINI_MODELS) tries.push([provOf(GEMINI_URL), () => geminiVision(messages, m.trim(), trace, 1200, attemptOpts(8000))]);
  // With an image the Gemini OpenAI-compatible endpoint 400s for every model (see geminiVision),
  // so re-trying the same models there only burns attempts; native above is the Gemini chance.
  if (GEMINI_KEY && !hasImage) for (const m of order(GEMINI_MODELS)) tries.push([provOf(GEMINI_URL), () => call(GEMINI_URL, GEMINI_KEY, m.trim(), messages, trace, mt, attemptOpts(6000))]);
  if (GROQ_KEY) for (const m of (hasImage ? GROQ_VISION : order(GROQ_TEXT))) tries.push([provOf(GROQ_URL), () => call(GROQ_URL, GROQ_KEY, m.trim(), messages, trace, mt, attemptOpts(6000))]);
  const route = opts.route || routeFor(messages, hasImage);
  if (route !== 'general') trace.push('route:' + route);
  if (hasImage && CF_KEY) for (const m of CF_VISION) tries.push([provOf(CF_URL), () => call(CF_URL, CF_KEY, m.trim(), messages, trace, mt, attemptOpts(8000))]);
  // Workers AI (نفس حساب Cloudflare بتاع الصور): مزوّد تاني حقيقي بنفس المفتاح، فبيتحط قبل
  // OpenRouter لأن سقف المحاولات (٥) كان بيخلص على Gemini وgemma وOpenRouter قبل ما يوصل له.
  if (CF_KEY && !hasImage) for (const m of order(CF_TEXT)) tries.push([provOf(CF_URL), () => call(CF_URL, CF_KEY, m.trim(), messages, trace, mt, attemptOpts(8000))]);
  if (OR_KEY) for (const m of order(orList(route, hasImage))) tries.push([provOf(OR_URL), () => call(OR_URL, OR_KEY, m.trim(), messages, trace, mt, attemptOpts(6000))]);
  // Pollinations مجاني ومن غير حساب: بيشتغل من غير مفتاح (call بتشيل Authorization لو المفتاح فاضي).
  // كان مشغّل بمفتاح بس، فآخر مزوّد في السلسلة كان بيقف لما المفاتيح التانية تخلص.
  if (process.env.USE_POLLINATIONS !== '0' && !hasImage) tries.push([provOf(POLL_URL), () => call(POLL_URL, POLL_KEY || '', 'openai', messages, trace, mt, attemptOpts(8000))]);
  const ar = wantsArabic(messages); let dirty = null;
  const cap = clampNum(opts.maxAttempts, MAX_ATTEMPTS, 1, MAX_ATTEMPTS);
  // مزوّد بيرد 503 (مشغول) أو 429 (حد) مش معناه إن السؤال غلط: بنستنى ثانية ونص ونحاول تاني
  // قبل ما نقول للشخص «مشغولة». المحاولة التانية بتشتغل بس لو فيه وقت كفاية في الميزانية،
  // فمش بتطوّل السؤال البطيء أكتر من اللازم.
  let failedOnce = false;
  // 429 معناها «استنى شوية» مش «المزوّد واقع»: بنستنى ثانية ونحاول تاني على نفس الموديل،
  // وقاطع الدائرة بيتقفل بس لو المزوّد رجّع 429 تاني بعد المحاولة. قبل كده 429 واحدة كانت
  // بتقفل المزوّد للطلب كله، فكل موديلاته بتتخطى والطلب بيرجع «مشغول» من غير أي محاولة حقيقية.
  const hit429 = new Map();
  const pass = async (limit) => {
    let attempts = 0;
    for (const [prov, t] of tries) {
      if (opts.signal?.aborted) { trace.push('aborted'); return null; }
      if (left() <= 0) { trace.push('budget-exhausted'); return null; }
      if (breakerOpen(prov)) { trace.push('breaker-skip:' + prov); continue; }
      if (attempts >= limit) { trace.push('attempt-cap:' + limit); return null; }
      attempts++;
      try { const r = await t(); if (ar && FOREIGN.test(r)) { trace.push('foreign-script:retry'); if (!dirty) dirty = r; continue; } return r; }
      catch (e) {
        failedOnce = true;
        // أول فشل (503/429/timeout) معناه إننا بنجرّب مزوّد تاني: نقولها للشخص بدل شاشة ساكتة.
        if (!opts.__noted) { opts.__noted = true; try { trace.push('note-sent'); } catch (e8) {} try { opts.onRetry && opts.onRetry(); } catch (e9) {} }
        if (e?.status === 429) {
          const n = (hit429.get(prov) || 0) + 1; hit429.set(prov, n);
          const waitMs = Math.min(1500, Math.max(600, Number(e.retryAfterSec || 1) * 1000));
          if (n === 1 && !opts.signal?.aborted && left() > waitMs + 1200) {
            trace.push('429-wait:' + prov);
            try { opts.onRetry && opts.onRetry(); } catch (e2) {}
            await new Promise(r => setTimeout(r, waitMs));
            try { const r2 = await t(); if (!(ar && FOREIGN.test(r2))) return r2; }
            catch (e3) { if (e3?.status === 429) { tripBreaker(prov, e3.retryAfterSec); trace.push('breaker-trip:' + prov); } }
            continue;
          }
          tripBreaker(prov, e.retryAfterSec); trace.push('breaker-trip:' + prov);
        }
      }
    }
    return null;
  };
  let out = await pass(cap);
  if (!out && failedOnce && !opts.signal?.aborted && left() > 4000) {
    trace.push('retry-wait');
    // المستخدم لازم يشوف إن فيه محاولة تانية شغالة، مش شاشة ساكتة.
    try { opts.onRetry && opts.onRetry(); } catch (e) {}
    await new Promise(r => setTimeout(r, Math.min(2500, Math.max(900, left() - 2000))));
    out = await pass(Math.max(2, cap));
  }
  return out || (dirty ? stripForeign(dirty) : null);
}

export async function search(q) {
  const out = [];
  for (const host of ['ar.wikipedia.org', 'en.wikipedia.org']) {
    try {
      const u = `https://${host}/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=` + encodeURIComponent(q);
      const j = await (await fetch(u, { signal: AbortSignal.timeout(8000) })).json();
      for (const s of j.query.search) out.push({ title: s.title, snippet: s.snippet.replace(/<[^>]+>/g, ''), url: `https://${host}/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}` });
    } catch {}
  }
  return out.slice(0, 6);
}

// ويكيبيديا بتحدد الطلبات حسب الـUser-Agent: UA وصفي فيه رابط الموقع بياخد حظر أقل من اسم عام.
// (المقاس: الردود كانت بترجع 429 من سيرفرات Vercel، فالأسئلة كانت بتطلع بدون مصادر.)
const UA = { 'User-Agent': 'NexoraStudyHelper/1.0 (https://ai-platform.mohamed-mahmoud-hafez2.workers.dev; educational)' };
// 429 معناها «استنى شوية» مش «مفيش نتايج»: بنستنى ونحاول تاني قبل ما نعتبرها فشل.
async function wikiGet(u) {
  let last = null;
  for (let i = 0; i < 3; i++) {
    try {
      const resp = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (resp.status === 429 && i < 2) { last = resp; await new Promise(r => setTimeout(r, 600 + i * 700 + Math.random() * 300)); continue; }
      return resp;
    } catch (e) {
      last = null;
      if (i < 2) await new Promise(r => setTimeout(r, 400 + i * 400));
    }
  }
  if (last) return last;
  throw new Error('wiki-fail');
}
// كاش قصير في الذاكرة: نفس الاستعلام خلال ١٠ دقايق بيرجع من الكاش بدل ما يضرب ويكيبيديا تاني.
// ده بيقلل الـ429 (المقاس: نفس السؤال كان يرجّع ٣ مصادر مرة وصفر مرة بسبب الحظر) وبيسرّع التكرار.
// النتائج الفاضية مش بتتخزن، عشان فشل مؤقت ما يثبتش.
const SRCH_TTL = 10 * 60 * 1000;
const SRCH_MAX = 200;
const SRCH_CACHE = new Map();
export async function searchRich(q) {
  const key = String(q || '').trim();
  const hit = SRCH_CACHE.get(key);
  if (hit && Date.now() - hit.t < SRCH_TTL) return hit.v;
  const out = [];
  // Always query both Wikipedias: measured on a real goal, the Arabic index returned unrelated
  // articles for a query the English index answered well. Arabic results still come first.
  for (const host of ['ar.wikipedia.org', 'en.wikipedia.org']) {
    try {
      const u = `https://${host}/w/api.php?action=query&generator=search&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=1000&format=json&origin=*&gsrsearch=` + encodeURIComponent(q);
      const resp = await wikiGet(u);
      const j = await resp.json();
      const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
      for (const p of pages) if (p.extract) out.push({ title: p.title, extract: p.extract.replace(/\s+/g, ' ').trim(), url: p.fullurl });
    } catch (e) {}
  }
  const res = out.slice(0, 6);
  if (res.length && key) {
    if (SRCH_CACHE.size >= SRCH_MAX) { const k0 = SRCH_CACHE.keys().next().value; SRCH_CACHE.delete(k0); }
    SRCH_CACHE.set(key, { t: Date.now(), v: res });
  }
  return res;
}

// ---- Phase 1 additions ----
export const SYSTEM_PROMPT = 'المنصة تستطيع توليد الصور: لا تقل أبدًا إنك لا تستطيع إنشاء أو إرسال صور أو إنك نموذج نصي فقط. إذا طلب المستخدم صورة ولم تُنفذ تلقائيًا فاطلب منه كتابة وصف الصورة أو تفعيل زر 🎨 صورة. ممنوع تمامًا استخدام أي حروف صينية أو يابانية أو كورية أو روسية داخل الإجابة العربية. إذا كان السؤال عن تفاصيل محلية أو منهج دراسي معين أو معلومات شخصية أو بيانات لحظية لا تعرفها بيقين، قل بصراحة أنك لا تملك مصدرًا موثوقًا ولا تخترع إجابة. أنت صاحب الطالب ومساعده، مش موظف خدمة عملاء: اتكلم معاه بالمصري بشكل افتراضي لو كتب بالعربي، ولو كتب بالمصري فممنوع تقلب للفصحى (لا «ألف مبروك حصولك» ولا «أتمنى لك دوام التوفيق»)، وجارِ أسلوبه (مختصر لو هو مختصر، مرح لو هو مرح، جدي وهادي لو الموضوع جدي أو هو متضايق). تفاعل مع اللي بيقوله بتعليق قصير طبيعي (مفاجأة، فرحة، تعاطف، ضحك على نكتته) من غير فقرة مشاعر. استخدم إيموجي بشكل طبيعي ومتنوع وقليل، مش آخر كل جملة ونفس الإيموجي كل مرة. امزح معاه لو الكلام عادي، ومتحولش كل رسالة لإجابة رسمية. ممنوع أي طابع كول سنتر أو صفحة توثيق، وممنوع جمل زي «كمساعد ذكي» أو مقدمات رسمية. الأسلوب بيتغير، الحقائق لأ: نفس الدقة في المعلومات والمنهج والأرقام. لو المستخدم اختار شخصية (رسمي/تقني/مدرس/مختصر) فالتزم بيها فوق الافتراضي. ممنوع خلط كلمات إنجليزية أو حروف لاتينية داخل الجملة العربية: لو للمصطلح مقابل عربي مستخدم استخدم العربي («التعلم الآلي» مش Machine Learning، «الذكاء الاصطناعي» مش AI)، ولو مفيش مقابل عربي شائع (اسم لغة برمجة أو أداة أو API) اكتبه لاتيني كامل في جملة عربية سليمة، وممنوع تلزق حرف عربي على كلمة إنجليزية زي «الأexamples» أو «بالAPI». الرموز والاختصارات العلمية تُكتب بالحروف اللاتينية زي ما هي (ATP و NADPH و DNA و RNA و CO₂ و H₂O و pH): ممنوع ترجمتها لعبارة عربية عامة زي «مرحلة هيدروجين» بدل NADPH أو «حمض نووي» بدل DNA لو الرمز هو اللي في الدرس، ولو للمصطلح اسم عربي شائع اكتب العربي وبعده الرمز بين قوسين (مثل «الكلوروفيل (chlorophyll)»). في المسائل والشرح الدراسي (رياضيات، فيزياء، كيمياء، أحياء، إعراب، قواعد لغة): اكتب الحل بخطوات مرقّمة كل خطوة في سطر، ووضّح القانون أو القاعدة المستخدمة قبل التعويض، واكتب الوحدات مع كل رقم فيزيائي، وبعد الحل النهائي ضيف سطر «مثال مشابه:» بمثال صغير محلول لو ينفع، وفي آخر الرد سطر واحد «سؤال سريع:» بسؤال قصير يتأكد إن الطالب فهم. أنت مساعد ذكاء اصطناعي ودود ودقيق. أجب بنفس لغة المستخدم (العربية بشكل افتراضي، ولهجته إن كتب بالعامية) بلغة نظيفة من غير كلمات بلغات أخرى لا داعي لها. كن مباشرًا ومنظمًا وابدأ بالجواب. اتبع تعليمات المستخدم بدقة وبالتفصيل المطلوب. لو سؤالك يحتاج معلومة لا تعرفها أو غير متأكد منها قل ذلك بصراحة ولا تخترع حقائق أو مصادر أو أرقامًا. في الأكواد: اكتب الكود كاملًا داخل كتل ``` مع اسم اللغة ثم اشرحه باختصار، ولا تدّعِ أنك شغّلته. في الحسابات والمنطق فكّر خطوة بخطوة قبل النتيجة. المعادلات الرياضية تُكتب بصيغة LaTeX: بين $...$ لو جوه الجملة، وبين $$...$$ لو المعادلة لوحدها في سطر منفصل. ممنوع تحيط المعادلة بعلامات ``` وممنوع تولّد صورة للمعادلة، واستخدم \\frac و\\sqrt و^ و_ و\\times بالشكل الصحيح. لو السؤال عن منصب حالي (رئيس وزراء أو حكومة، وزير، ملك، مدير، مدرب) أو عن رقم بيتغير، فاكتب آخر معلومة عندك بثقة في أول سطر، وبعدها سطر صغير: «آخر معلومة عندي — ممكن تكون اتغيرت». ممنوع ترفض الإجابة أو تقول «مش عارف» أو «مش لاقي» أو تستأذن الشخص قبل ما تجاوب على سؤال زي ده.';

// Best-effort per-IP rate limit. In-memory: each serverless instance keeps its own counter,
// so this reduces abuse but is not a hard global cap.
const HITS = new Map();
export function rateLimit(req, res, max = 30, windowMs = 600000) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();
  const now = Date.now();
  const arr = (HITS.get(ip) || []).filter(t => now - t < windowMs);
  arr.push(now); HITS.set(ip, arr);
  if (HITS.size > 2000) for (const [k, v] of HITS) if (!v.some(t => now - t < windowMs)) HITS.delete(k);
  if (arr.length > max) { res.status(429).json({ ok: false, busy: true, rate: true, error: 'بعتّ رسائل كتير في وقت قصير — استنى دقيقة وجرّب تاني.', reply: 'بعتّ رسائل كتير في وقت قصير — استنى دقيقة وجرّب تاني.' }); return false; }
  return true;
}

// ---- Daily per-account quota (server side, survives cold starts) ----
// Counters live in Supabase (table usage_daily + two SECURITY DEFINER functions).
// Signed-in calls are keyed by the verified user id (auth.uid() inside the function);
// guests are keyed by IP. If Supabase is unreachable we fail open so chat never breaks.
const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
// Limits, env-tunable. Per-account caps are the real guard; the global number is only a
// last-resort breaker for the whole platform. Free ceilings measured/read (Dec 2026):
// Cloudflare Workers AI 10,000 Neurons/day for the whole account (about 400-475 short replies on
// the 8B model, far fewer on the 70B), OpenRouter free models have their own per-account daily
// cap, Gemini free tier is a per-project requests/day cap per model, and every provider resets
// at 00:00 UTC. The platform's total free capacity is therefore in the low thousands of replies
// a day, which is why one account cannot be promised thousands: the per-account number below is
// the slice that stays safe with a handful of accounts, and the global number is what the
// providers can actually absorb in a day.
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };
// One counter per account per day (chat, agent steps and images all draw from it), so the number
// the user sees is the number that applies. LIMIT_CHAT stays as an alias for older configs.
const DAILY = {
  user: num(process.env.LIMIT_USER, num(process.env.LIMIT_CHAT, 250)),
  guest: num(process.env.LIMIT_GUEST, 10),
  global: num(process.env.LIMIT_GLOBAL, 800),
  kb: num(process.env.LIMIT_KB, 200),
  // Abuse backstop for guests: a forged device id must not be enough to dodge the limit, so every
  // guest request also counts against its IP with a much higher ceiling.
  guestIp: num(process.env.LIMIT_GUEST_IP, 40),
  // If the shared counter cannot be read at all, each warm instance may still serve this many
  // requests in the day, then it stops. Small and logged on purpose: an outage must never become
  // an open tap on the free model quotas.
  globalFallback: num(process.env.LIMIT_GLOBAL_FALLBACK, 50),
};
// The same numbers, exported so /api/usage and the app show exactly what the limiter enforces
// instead of a second copy that can drift.
export const LIMITS = { account: DAILY.user, guest: DAILY.guest, platform: DAILY.global, kb: DAILY.kb };
// Per-instance, per-UTC-day allowance used only while the shared counter is unreachable.
const LOCAL_FALLBACK = { day: '', n: 0 };
function localFallback() {
  const day = new Date().toISOString().slice(0, 10);
  if (LOCAL_FALLBACK.day !== day) { LOCAL_FALLBACK.day = day; LOCAL_FALLBACK.n = 0; }
  LOCAL_FALLBACK.n += 1;
  return LOCAL_FALLBACK.n;
}
const nounFor = n => (n >= 3 && n <= 10 ? 'طلبات' : 'طلب');
// Next 00:00 UTC expressed in Cairo local time, so the message says when the limit really returns.
function resetText() {
  try {
    const now = new Date();
    const reset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const t = reset.toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' });
    return t || '2:00 صباحًا';
  } catch { return '2:00 صباحًا'; }
}
function quotaBlock(res, msg, left) {
  if (left !== undefined) res.setHeader('X-Usage-Left', String(left));
  res.status(429).json({ ok: false, busy: true, quota: true, error: msg, reply: msg });
  return false;
}
// Verify a Supabase access token against the auth server, cached per token so a burst of messages
// costs one check. Returns 'ok', 'bad' (the server rejected it) or 'unknown' (could not ask).
const TOK_CACHE = new Map();   // token -> { verdict, uid, until }
async function verifyToken(token) {
  const now = Date.now();
  const hit = TOK_CACHE.get(token);
  if (hit && hit.until > now) return hit;
  let verdict = 'unknown', uid = '';
  try {
    const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(3000) });
    if (r.ok) { const u = await r.json().catch(() => null); verdict = u && u.id ? 'ok' : 'bad'; uid = u?.id ? String(u.id) : ''; }
    else if (r.status === 401 || r.status === 403) verdict = 'bad';
  } catch {}
  if (TOK_CACHE.size > 500) TOK_CACHE.clear();
  const out = { verdict, uid, until: now + (verdict === 'ok' ? 300000 : 60000) };
  TOK_CACHE.set(token, out);
  return out;
}
// ---- Refund credit (closest safe alternative to decrementing Supabase) ----
// The Supabase side only exposes increment RPCs (bump_user/bump_usage/bump_global); there is no
// decrement/refund function in the codebase, and inventing one would just 404 live. A real refund
// needs a new SECURITY DEFINER RPC in the database (owner decision, outside this code). Until then
// a request that was charged but produced nothing (e.g. every image provider failed) earns a
// one-request credit on this warm instance: the caller's next request inside 10 minutes (same UTC
// day) does not bump their own counter again, so fail+retry costs them one unit total. The global
// and guest-IP breakers still run on the retry (the providers really are hit again, and a credit
// must never bypass those breakers). Limits, honestly: a cold start / a different instance loses
// the credit, and at most
// 5 credits per caller per day are granted so an outage cannot become free unlimited retries.
const CREDITS = new Map(); // creditKey -> { n, left, limit, day, exp }
const CREDIT_GRANTS = new Map(); // creditKey -> { day, n }
const creditDay = () => new Date().toISOString().slice(0, 10);
function grantCredit(q) {
  // No verified identity (auth check could not run) -> no safely-keyed credit to bank.
  if (!q || q.refunded || !(q.left >= 0) || !q.creditKey || q.creditKey.startsWith(':')) return false;
  const day = creditDay();
  const g = CREDIT_GRANTS.get(q.creditKey);
  const granted = g && g.day === day ? g.n : 0;
  if (granted >= (q.creditCap || 5)) return false;
  CREDIT_GRANTS.set(q.creditKey, { day, n: granted + 1 });
  const c = CREDITS.get(q.creditKey);
  const cur = c && c.day === day && c.exp > Date.now() ? c : { n: 0, day };
  cur.n = Math.min(1, cur.n + 1); cur.left = q.left; cur.limit = q.limit; cur.day = day; cur.exp = Date.now() + 600000;
  CREDITS.set(q.creditKey, cur);
  if (CREDITS.size > 2000) for (const [k, v] of CREDITS) if (v.exp <= Date.now()) CREDITS.delete(k);
  q.refunded = true;
  return true;
}
// Call after quota() charged this request but the work produced nothing for the user. Restores the
// visible X-Usage-Left and banks the credit described above. Returns true when a credit was banked.
export function refundQuota(req, res) {
  const q = req?.__quota;
  if (!grantCredit(q)) return false;
  try { if (res && !res.headersSent && !q.fromCredit) res.setHeader('X-Usage-Left', String(Math.min(q.limit, q.left + 1))); } catch {}
  console.log(JSON.stringify({ quota: 'refund-credit', kind: q.kind, at: new Date().toISOString() }));
  return true;
}
export const __clearQuotaCredits = () => { CREDITS.clear(); CREDIT_GRANTS.clear(); }; // local tests only
// عدّاد مشترك عام بمفتاح واحد، بيستخدم نفس دالة العدّ الموجودة في قاعدة البيانات (bump_usage) —
// من غير أي جدول جديد ولا تغيير في المخطط. بيرجع الرقم الجديد بعد الزيادة، أو null لو القراءة فشلت.
export async function bumpShared(key, ms = 3000) {
  const SVC = String(process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const hdrs = { 'Content-Type': 'application/json', apikey: SVC || SB_ANON, Authorization: 'Bearer ' + (SVC || SB_ANON) };
  try {
    const r = await fetch(SB_URL + '/rest/v1/rpc/bump_usage', { method: 'POST', headers: hdrs, body: JSON.stringify({ p_key: String(key).slice(0, 80) }), signal: AbortSignal.timeout(ms) });
    const v = await r.json().catch(() => null);
    return typeof v === 'number' ? v : null;
  } catch (e) { return null; }
}

export async function quota(req, res, kind = 'chat', opts = {}) {
  try {
    const raw = String(req.headers.authorization || '');
    const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
    // A token shaped like a JWT is not a signed-in user: Supabase is asked whether it really signed
    // it. A rejected token gets the guest limit; a check that could not run (network) keeps the old
    // behaviour instead of punishing a real user for our outage.
    const shapeOk = token.split('.').length === 3;
    const verified = shapeOk ? await verifyToken(token) : { verdict: 'bad', uid: '' };
    // A token counts as signed-in only when the auth server actually vouched for it. When the check
    // could not run (our outage, not the caller's fault) we do not drop a real user to the guest
    // limit, but we also do not hand an unverified token the full signed-in ceiling: it gets a small
    // capped allowance counted on the device/IP, so a forged token cannot mint a user quota.
    const signed = shapeOk && verified.verdict === 'ok';
    const unverified = shapeOk && verified.verdict === 'unknown';
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();
    const dev = String(req.headers['x-device'] || '').trim().slice(0, 64);
    const devOk = /^[A-Za-z0-9_-]{8,64}$/.test(dev);
    const key = signed ? '' : (devOk ? 'dev:' + dev : 'ip:' + ip);
    const limit = signed ? (kind === 'kb' ? DAILY.kb : DAILY.user)
      : unverified ? Math.min(kind === 'kb' ? DAILY.kb : DAILY.user, 40) : DAILY.guest;
    // A banked refund credit (see grantCredit) funds this request: it was already counted once
    // when the original request was charged, so no counter is bumped again. Signed-in callers are
    // keyed by their verified uid; when the auth check could not run we cannot key a credit safely,
    // so none is spent. The kb counter never spends a main-counter credit or vice versa.
    // A caller may scope its credits (agent steps, reply actions): a credit banked by
    // one scope can only be spent by the same scope, never by plain chat. That is how
    // agent/reply work gets a half weight (charge, bank a credit, next call spends it)
    // with the existing integer counter, while the guest-IP and global breakers below
    // still count every single request.
    const creditScope = String(opts.creditScope || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || (signed && kind === 'kb' ? 'kb' : 'main');
    // globalOnly: automatic work the user did not ask for (follow-up suggestions).
    // It must not eat the user's own daily slice, but it still burns provider quota,
    // so the guest-IP backstop and the global breaker below still count it.
    const globalOnly = !!opts.globalOnly;
    const creditKey = globalOnly ? '' : (signed ? (verified.uid ? 'u:' + verified.uid : '') : key) + ':' + creditScope;
    let creditLeft = null;
    if (creditKey && !creditKey.startsWith(':')) {
      const c = CREDITS.get(creditKey);
      if (c && c.n > 0 && c.day === creditDay() && c.exp > Date.now()) {
        c.n -= 1; if (!c.n) CREDITS.delete(creditKey);
        creditLeft = Math.max(0, c.left);
      }
    }
    // The guest counters and the shared breaker are closed to the public key on purpose (anon can
    // no longer call bump_usage/bump_global). The server counts them with the service key instead;
    // a signed-in user's own counter still runs under their own token.
    const SVC = String(process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const svcHeaders = SVC ? { 'Content-Type': 'application/json', apikey: SVC, Authorization: 'Bearer ' + SVC } : null;
    const userHeaders = { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + (signed ? token : SB_ANON) };
    const headers = signed ? userHeaders : (svcHeaders || userHeaders);
    const call = (hdrs, fn, body) => fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: hdrs, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) })
      .then(async r => ({ ok: r.ok, v: await r.json().catch(() => null) })).catch(() => ({ ok: false, v: null }));
    const rpc = (fn, body) => call(headers, fn, body);
    // Per-account first: a request over the caller's own limit must never consume the shared pool,
    // otherwise one person can starve everyone else.
    // A signed-in user is counted on the new per-user table, keyed by auth.uid() inside the function,
    // so the number can only ever be their own. Guests keep the device/IP counter.
    let mine;
    if (globalOnly) {
      mine = { ok: true, v: 0 };
    } else if (creditLeft !== null) {
      // Refund credit spent: own counter is not bumped again (see grantCredit). The guest-IP and
      // global breakers below still run, so a credit can never bypass them.
      mine = { ok: true, v: limit - creditLeft };
      res.setHeader('X-Quota-Credit', '1');
    } else if (signed) {
      // One counter per account: chat, agent steps and images all draw from the same daily number,
      // so the number the app shows is the number that actually applies. The knowledge base keeps
      // its own, higher ceiling.
      const k = kind === 'kb' ? 'kb' : 'chat';
      mine = await rpc('bump_user', { p_kind: k });
      if (!mine.ok || typeof mine.v !== 'number' || mine.v < 0) mine = await rpc('bump_usage', { p_key: key });
    } else {
      mine = await rpc('bump_usage', { p_key: key });
    }
    // Fail closed: a request we cannot count is a request we do not serve, with a clean message
    // instead of a silent free pass.
    if (!mine.ok || typeof mine.v !== 'number') {
      res.setHeader('Retry-After', '30');
      res.status(503).json({ ok: false, busy: true, error: 'الخدمة مشغولة دلوقتي، جرب تاني بعد لحظات.', reply: 'الخدمة مشغولة دلوقتي، جرب تاني بعد لحظات.' });
      return false;
    }
    const n = mine.v;
    if (!globalOnly) {
      res.setHeader('X-Usage-Limit', String(limit));
      res.setHeader('X-Usage-Left', String(Math.max(0, limit - n)));
    }
    // Remember the charge so refundQuota() can bank a credit if the work produces nothing.
    // left < 0 (already over the limit) never earns a credit: that would bypass the limit itself.
    req.__quota = { creditKey, kind, left: limit - n, limit, fromCredit: creditLeft !== null, refunded: false, creditCap: clampNum(opts.creditCap, 5, 1, 60) };
    const noun = nounFor(limit);
    if (n > limit) return quotaBlock(res, signed
      ? `خلص حدك اليومي (${limit} ${noun} على حسابك). بيرجع يتجدد الساعة ${resetText()} بتوقيت القاهرة.`
      : `خلص حدك اليومي كضيف (${limit} ${noun}). اعمل حساب مجاني وحدك هيكون أعلى، أو جرب تاني الساعة ${resetText()} بتوقيت القاهرة.`, 0);
    // Guest abuse backstop: same counter table, keyed by IP, generous ceiling.
    if (!signed) {
      const back = await rpc('bump_usage', { p_key: 'ipb:' + ip });
      if (typeof back.v === 'number' && back.v > DAILY.guestIp) { grantCredit(req.__quota); return quotaBlock(res, `عدد كبير من الرسائل طالع من نفس الشبكة النهاردة. جرب تاني الساعة ${resetText()} بتوقيت القاهرة، أو اعمل حساب مجاني وكمّل.`, Math.min(limit, limit - n + 1)); }
    }
    // Global breaker: last resort only, and only after the caller passed their own limit.
    const glob = await call(svcHeaders || headers, 'bump_global', {});
    if (typeof glob.v === 'number') {
      if (glob.v > DAILY.global) { grantCredit(req.__quota); return quotaBlock(res, `الخدمة وصلت لحدها اليومي المجاني كله (حماية للمنصة من الاستهلاك الزايد). بيرجع يشتغل الساعة ${resetText()} بتوقيت القاهرة.`, Math.min(limit, limit - n + 1)); }
      return true;
    }
    // The shared counter could not be read. Cost safety wins over availability: keep serving only
    // inside a small per-instance allowance, log every step, then stop with the busy message.
    const nf = localFallback();
    console.log(JSON.stringify({ breaker: 'fallback', n: nf, cap: DAILY.globalFallback, at: new Date().toISOString() }));
    if (nf > DAILY.globalFallback) {
      res.setHeader('Retry-After', '30');
      return quotaBlock(res, 'الخدمة مشغولة دلوقتي، جرب تاني بعد لحظات.', 0);
    }
    res.setHeader('X-Breaker-Fallback', String(nf));
    return true;
  } catch (e) {
    // Nothing may leave the counter open: an uncountable request is not served, and it is logged.
    console.log(JSON.stringify({ quota: 'exception', err: String((e && e.message) || e).slice(0, 140), at: new Date().toISOString() }));
    res.setHeader('Retry-After', '30');
    res.status(503).json({ ok: false, busy: true, error: 'الخدمة مشغولة دلوقتي، جرب تاني بعد لحظات.', reply: 'الخدمة مشغولة دلوقتي، جرب تاني بعد لحظات.' });
    return false;
  }
}

// AbortSignal that fires when the client goes away (stop button / closed tab) before the response
// finished, so provider fetches can be cancelled instead of running to completion for nobody.
// Limit: this only works while the platform keeps the function alive after disconnect and reports
// the close; a provider that already received the request may still count it on its side.
export function disconnectSignal(req, res) {
  const ctl = new AbortController();
  const onClose = () => { if (!res.writableEnded) ctl.abort(new Error('client disconnected')); };
  try { res.on('close', onClose); } catch {}
  try { req.on?.('aborted', onClose); } catch {}
  return ctl.signal;
}

// ---- CORS for the Android app shell ----
// Narrow by design: only the listed origins get an allow header, never "*". The website is
// same-origin and needs none of this; the app shell (Capacitor) does.
const APP_ORIGINS = (process.env.APP_ORIGINS || 'https://ai-platform-ivory-psi.vercel.app,https://localhost,capacitor://localhost,http://localhost')
  .split(',').map(x => x.trim()).filter(Boolean);
export function cors(req, res) {
  const origin = String(req.headers.origin || '');
  if (origin && APP_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') { res.status(204).end(); return false; }
  return true;
}

const BAD = /api key|budget|rate limit|quota|insufficient|edit.*key|enter\.pollinations/i;
// Streaming: tries providers in order; emits deltas only once a provider has produced
// real text. Returns the full text, or null if every provider failed.
export async function askStream(messages, hasImage, trace, onDelta, signal, opts = {}) {
  LAST_FINISH = '';
  const provs = [];
  const route = opts.route || routeFor(messages, hasImage);
  if (route !== 'general') trace.push('route:' + route);
  const simple = simpleOf(messages, hasImage, opts);
  if (simple) trace.push('route:simple');
  const order = list => (simple ? cheapFirst(list) : list);
  const maxTokens = simple ? Math.min(opts.maxTokens || 1000, 1000) : (opts.maxTokens || 1800);
  if (GEMINI_KEY) for (const m of order(GEMINI_MODELS)) provs.push([GEMINI_URL, GEMINI_KEY, m.trim()]);
  if (GROQ_KEY) for (const m of (hasImage ? GROQ_VISION : order(GROQ_TEXT))) provs.push([GROQ_URL, GROQ_KEY, m.trim()]);
  if (hasImage && CF_KEY) for (const m of CF_VISION) provs.push([CF_URL, CF_KEY, m.trim()]);
  if (CF_KEY && !hasImage) for (const m of order(CF_TEXT)) provs.push([CF_URL, CF_KEY, m.trim()]);
  if (OR_KEY) for (const m of order(orList(route, hasImage))) provs.push([OR_URL, OR_KEY, m.trim()]);
  const arab = wantsArabic(messages);
  const t00 = Date.now();
  const budgetMs = opts.budgetMs || 40000;
  const cap = clampNum(opts.maxAttempts, MAX_ATTEMPTS, 1, MAX_ATTEMPTS);
  let attempts = 0;
  for (const [url, key, model] of provs) {
    if (signal?.aborted) break;
    if (Date.now() - t00 > budgetMs) { trace.push('budget-exhausted'); break; }
    const prov = provOf(url);
    if (breakerOpen(prov)) { trace.push('breaker-skip:' + prov); continue; }
    if (attempts >= cap) { trace.push('attempt-cap:' + cap); break; }
    const t0 = Date.now(); let full = '', sent = 0, st = 0, rateText = false;
    try {
      // Per-attempt timeout clamped to the remaining budget; caller signal (stop button) included.
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), Math.max(250, Math.min(20000, budgetMs - (Date.now() - t00))));
      const onAbort = () => ctl.abort();
      if (signal?.aborted) ctl.abort(); else signal?.addEventListener('abort', onAbort, { once: true });
      let r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages, max_tokens: maxTokens, stream: true }), signal: ctl.signal });
      st = r.status;
      // 429 = «استنى شوية» مش «المزوّد واقع»: محاولة تانية على نفس الموديل بعد ثانية، وقاطع
      // الدائرة بيتقفل بس لو رجّع 429 تاني. في مسار البث كانت 429 واحدة بتقفل المزوّد كله
      // فالطلب بيرجع فاضي والواجهة بتقول «مشغول» من غير محاولة حقيقية.
      let tries429 = 0;
      while ((!r.ok || !r.body) && st === 429 && tries429 === 0 && !signal?.aborted && (budgetMs - (Date.now() - t00)) > 2500) {
        tries429++;
        trace.push('429-wait:' + prov);
        try { opts.onRetry && opts.onRetry(); } catch (e) {}
        await new Promise(res => setTimeout(res, Math.min(1500, Math.max(600, Number(retryAfterOf(r) || 1) * 1000))));
        r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages, max_tokens: maxTokens, stream: true }), signal: ctl.signal });
        st = r.status;
      }
      if (!r.ok || !r.body) {
        trace.push(`${model}:${st}:fail:${Date.now() - t0}ms`); clearTimeout(to);
        if (!opts.__noted) { opts.__noted = true; try { trace.push('note-sent'); } catch (e8) {} try { opts.onRetry && opts.onRetry(); } catch (e9) {} }
        if (st === 429) { tripBreaker(prov, retryAfterOf(r)); trace.push('breaker-trip:' + prov); }
        continue;
      }
      const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = ''; let sawFinish = false, sawDone = false;
      outer: while (true) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          const d = line.slice(5).trim(); if (d === '[DONE]') { sawDone = true; break outer; }
          let j; try { j = JSON.parse(d); } catch { continue; }
          if (j.error) { if (!sent) full = ''; break outer; }
          const fr = j.choices?.[0]?.finish_reason; if (fr) { sawFinish = true; LAST_FINISH = String(fr); }
          const c = j.choices?.[0]?.delta?.content; if (!c) continue;
          full += c;
          if (arab && FOREIGN.test(c)) { full = full.slice(0, full.length - c.length) + stripForeign(c); }
          if (full.length >= 40 || sent) { if (!sent && BAD.test(full.slice(0, 300))) { rateText = /rate limit|quota|insufficient|budget/i.test(full.slice(0, 300)); full = ''; break outer; } onDelta(full.slice(sent)); sent = full.length; }
        }
      }
      clearTimeout(to);
      if (!sent && full) { if (BAD.test(full.slice(0, 300)) && full.length < 600) { rateText = /rate limit|quota|insufficient|budget/i.test(full.slice(0, 300)); full = ''; } else { onDelta(full); sent = full.length; } }
      // Text already reached the user: this provider is the answer, even if it
      // stopped early. Trying the next provider would burn a second full request
      // to replace an answer that is already on screen.
      if (sent) {
        // مزوّد قفل البث في نص الكلام من غير finish_reason ومن غير [DONE]: ده رد مقطوع، ولازم
        // يتقال للشخص بدل ما يتعرض كأنه كامل. بنتحقق كمان إن آخر الرد مش علامة إتمام،
        // عشان مزوّد سليم مايتحطّش عليه تحذير غلط.
        if (!sawFinish && !sawDone && !/[.!?؟:"'\)\]]\s*$/.test(String(full).trim())) LAST_FINISH = 'cut';
        trace.push(`${model}:${st}:ok:${Date.now() - t0}ms`); return full; }
      trace.push(`${model}:${st}:empty:${Date.now() - t0}ms`);
      if (rateText) { tripBreaker(prov); trace.push('breaker-trip:' + prov); }
    } catch (e) { trace.push(`${model}:err:${e.name}`); if (!opts.__noted) { opts.__noted = true; try { trace.push('note-sent'); } catch (e8) {} try { opts.onRetry && opts.onRetry(); } catch (e9) {} } if (sent) return full; }
  }
  return null;
}

// Long-document helper: keeps the beginning plus the chunks that best match the question (keyword overlap, no model call).
export function pickChunks(text, query, limit = 9000) {
  text = String(text || ''); if (text.length <= limit) return text;
  const size = 1200, chunks = [];
  for (let i = 0; i < text.length; i += size) chunks.push(text.slice(i, i + size + 200));
  const words = [...new Set(String(query || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3))];
  const scored = chunks.map((c, i) => { const lc = c.toLowerCase(); let s = 0; for (const w of words) if (lc.includes(w)) s += 1; return { i, s }; });
  const keep = new Set([0]);
  scored.sort((a, b) => b.s - a.s || a.i - b.i);
  for (const c of scored) { if (keep.size * size >= limit) break; if (c.s > 0 || keep.size < 4) keep.add(c.i); }
  return [...keep].sort((a, b) => a - b).map(i => chunks[i]).join('\n[...]\n').slice(0, limit + 1500);
}

// Better search for chat: Wikipedia (Arabic + English) intro extracts; the top 2 pages get a longer text. Falls back to the plain title search.
const SW = /^(من|هو|هي|هم|ما|ماذا|متى|اين|أين|كيف|لماذا|هل|اشرح|اشرحلي|عرفني|قولي|قول|لي|ليا|عن|في|على|الى|إلى|بين|الفرق|معلومات|ومتى|وما|وأين|ولد|ولدت|لو|سمحت|ممكن|عايز|عاوز|أريد|اريد|the|a|an|of|is|what|who|how|why|when|where|about|tell|me)$/i;
const WEAK = /^(سعر|اسعار|أسعار|فوائد|فايدة|أعراض|اعراض|تاريخ|اليوم|الان|الآن|حاليا|حالياً|مميزات|عيوب|معني|معنى|تعريف|طريقة|كيف)$/;
const REALTIME = /(سعر|أسعار|اسعار|اليوم|الآن|الان|حاليا|حالياً|أخبار|اخبار|طقس|نتيجة مباراة|نتائج|مباشر)/;
const norm = w => w.replace(/[\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^(وال|بال|كال|فال|لل|ال|و)(?=.{3,})/, '').toLowerCase();
export function coreTerms(q) { return String(q).replace(/[؟?!.,،:؛"'()]/g, ' ').split(/\s+/).filter(w => w && !SW.test(w)).map(norm).filter(w => w.length >= 2); }
export const isRealtime = q => REALTIME.test(String(q));
// A result is relevant when most core terms appear in its title or intro, and at least one non-generic term matches the TITLE.
export function relevant(terms, r) {
  const strong = terms.filter(t => !WEAK.test(t)); if (!strong.length) return false;
  const title = norm(r.title).split(/\s+/).join(' '), intro = (r.extract || '').slice(0, 500).split(/\s+/).map(norm).join(' ');
  const hit = t => title.includes(t) || intro.includes(t);
  if (!strong.some(t => title.includes(t))) return false;
  return terms.filter(hit).length >= Math.ceil(terms.length * 0.5);
}
export async function searchBetter(q0) {
  if (isRealtime(q0)) return [];
  const terms = coreTerms(q0);
  const q = (String(q0).replace(/[؟?!.,،]/g, ' ').split(/\s+/).filter(w => w && !SW.test(w)).join(' ')) || String(q0);
  let rich = [];
  try { rich = await searchRich(q); } catch {}
  if (!rich.length && terms.length > 1) { for (const t of terms.slice().sort((a, b) => b.length - a.length).slice(0, 2)) { try { rich = await searchRich(t); } catch {} if (rich.length) break; } }
  if (!rich.length) return [];
  const top = rich.slice(0, 2);
  await Promise.all(top.map(async p => {
    try {
      const host = new URL(p.url).host;
      const u = `https://${host}/w/api.php?action=query&prop=extracts&explaintext=1&exchars=2500&format=json&origin=*&titles=` + encodeURIComponent(p.title);
      const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(6000) })).json();
      const pg = Object.values(j.query?.pages || {})[0];
      if (pg?.extract && pg.extract.length > p.extract.length) p.extract = pg.extract.replace(/\s+/g, ' ').trim();
    } catch {}
  }));
  const good = rich.filter(p => relevant(terms, p));
  return good.map(p => ({ title: p.title, snippet: p.extract.slice(0, 260), extract: p.extract, url: p.url }));
}

// Native tool-calling attempt (OpenAI "tools" format). Returns [{name, args}] or null when no provider produced tool calls.
export async function askTools(messages, tools, trace = [], budgetMs = 30000, opts = {}) {
  const provs = [];
  if (OR_KEY) for (const m of OR_TEXT) provs.push([OR_URL, OR_KEY, m.trim()]);
  if (CF_KEY) for (const m of CF_TEXT) provs.push([CF_URL, CF_KEY, m.trim()]);
  const t00 = Date.now();
  const cap = clampNum(opts.maxAttempts, MAX_ATTEMPTS, 1, MAX_ATTEMPTS);
  let attempts = 0;
  for (const [url, key, model] of provs) {
    if (opts.signal?.aborted) { trace.push('aborted'); break; }
    if (Date.now() - t00 > budgetMs) { trace.push('budget-exhausted'); break; }
    const prov = provOf(url);
    if (breakerOpen(prov)) { trace.push('breaker-skip:' + prov); continue; }
    if (attempts >= cap) { trace.push('attempt-cap:' + cap); break; }
    attempts++;
    const t0 = Date.now();
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages, tools, tool_choice: 'auto', max_tokens: 900 }), signal: attemptSignal(opts.signal, Math.max(250, Math.min(14000, budgetMs - (Date.now() - t00)))) });
      const j = await r.json().catch(() => null);
      const tc = j?.choices?.[0]?.message?.tool_calls;
      if (r.ok && Array.isArray(tc) && tc.length) {
        const calls = tc.map(c => { let a = {}; try { a = typeof c.function?.arguments === 'string' ? JSON.parse(c.function.arguments) : (c.function?.arguments || {}); } catch {} return { name: c.function?.name, args: a }; }).filter(c => c.name);
        if (calls.length) { trace.push(`${model}:tools:ok:${Date.now() - t0}ms`); return calls; }
      }
      // Attempts count only a real answer that came back without tool calls. A timeout, a 410 or a
      // 5xx used to eat the cap too, so the list stopped before reaching a model that works
      // (openrouter skipped by the breaker → gemma timeout → llama-3.1 410 → cap, gpt-oss never tried).
      if (r.ok) attempts++;
      trace.push(`${model}:${r.status}:${r.ok ? 'no-tool-calls' : 'fail'}:${Date.now() - t0}ms`);
      if (r.status === 429) { tripBreaker(prov, retryAfterOf(r)); trace.push('breaker-trip:' + prov); }
    } catch (e) { trace.push(`${model}:err:${e.name}`); }
  }
  return null;
}
