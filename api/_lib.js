// Providers are tried in order. A provider with no key is skipped. (v3)
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const GEMINI_MODELS = (process.env.GEMINI_MODELS || 'gemini-3.8-flash,gemini-3.5-flash-lite').split(',');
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
const CF_TEXT = (process.env.CF_TEXT_MODELS || '@cf/google/gemma-4-26b-a4b-it,@cf/meta/llama-3.3-70b-instruct-fp8-fast,@cf/openai/gpt-oss-20b,@cf/meta/llama-3.1-8b-instruct-fp8').split(',');
const POLL_URL = process.env.LLM_URL || 'https://text.pollinations.ai/openai';
const POLL_KEY = process.env.LLM_KEY || '';

export const BUSY_MSG = 'الخدمة مشغولة دلوقتي بسبب ضغط الاستخدام. جرب تاني بعد دقيقة.';

async function call(url, key, model, messages, trace, maxTokens = 1500) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
      signal: AbortSignal.timeout(url === CF_URL ? 26000 : 14000),
    });
    const j = await r.json().catch(() => ({}));
    const text = j.choices?.[0]?.message?.content;
    const bad = !text || /api key|budget|rate limit|quota|insufficient|edit.*key|enter\.pollinations/i.test(text.slice(0, 300)) && text.length < 600;
    trace.push(`${model}:${r.status}${bad ? ':bad' : ':ok'}:${Date.now() - t0}ms${!r.ok ? ':' + String(j.error?.message || j.error || '').slice(0, 80) : ''}`);
    if (!r.ok || bad) throw new Error('provider failed');
    return text;
  } catch (e) {
    if (!trace.at(-1)?.startsWith(model)) trace.push(`${model}:err:${e.name}`);
    throw e;
  }
}

// hasImage: only some providers can read images.
export async function ask(messages, hasImage = false, trace = [], opts = {}) {
  const tries = []; const t0 = Date.now(); const mt = opts.maxTokens || 1500;
  if (GEMINI_KEY) for (const m of GEMINI_MODELS) tries.push(() => call(GEMINI_URL, GEMINI_KEY, m.trim(), messages, trace, mt));
  if (GROQ_KEY) for (const m of (hasImage ? GROQ_VISION : GROQ_TEXT)) tries.push(() => call(GROQ_URL, GROQ_KEY, m.trim(), messages, trace, mt));
  if (OR_KEY) for (const m of (hasImage ? OR_VISION : OR_TEXT)) tries.push(() => call(OR_URL, OR_KEY, m.trim(), messages, trace, mt));
  if (CF_KEY && !hasImage) for (const m of CF_TEXT) tries.push(() => call(CF_URL, CF_KEY, m.trim(), messages, trace, mt));
  if (process.env.USE_POLLINATIONS === '1' && POLL_KEY && !hasImage) tries.push(() => call(POLL_URL, POLL_KEY, 'openai', messages, trace, mt));
  for (const t of tries) { if (opts.budgetMs && Date.now() - t0 > opts.budgetMs) break; try { return await t(); } catch {} }
  return null;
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

const UA = { 'User-Agent': 'ai-platform-school-project/1.0 (student demo)' };
export async function searchRich(q) {
  const out = [];
  for (const host of ['ar.wikipedia.org', 'en.wikipedia.org']) {
    if (host.startsWith('en') && out.length >= 2 && !/[a-z]/i.test(q)) break;
    try {
      const u = `https://${host}/w/api.php?action=query&generator=search&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=1000&format=json&origin=*&gsrsearch=` + encodeURIComponent(q);
      const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) })).json();
      const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
      for (const p of pages) if (p.extract) out.push({ title: p.title, extract: p.extract.replace(/\s+/g, ' ').trim(), url: p.fullurl });
    } catch {}
  }
  return out.slice(0, 5);
}

// ---- Phase 1 additions ----
export const SYSTEM_PROMPT = 'أنت مساعد ذكاء اصطناعي ودود ودقيق. أجب بنفس لغة المستخدم (العربية بشكل افتراضي، ولهجته إن كتب بالعامية) بلغة نظيفة من غير كلمات بلغات أخرى لا داعي لها. كن مباشرًا ومنظمًا وابدأ بالجواب. اتبع تعليمات المستخدم بدقة وبالتفصيل المطلوب. لو سؤالك يحتاج معلومة لا تعرفها أو غير متأكد منها قل ذلك بصراحة ولا تخترع حقائق أو مصادر أو أرقامًا. في الأكواد: اكتب الكود كاملًا داخل كتل ``` مع اسم اللغة ثم اشرحه باختصار، ولا تدّعِ أنك شغّلته. في الحسابات والمنطق فكّر خطوة بخطوة قبل النتيجة.';

// Best-effort per-IP rate limit. In-memory: each serverless instance keeps its own counter,
// so this reduces abuse but is not a hard global cap.
const HITS = new Map();
export function rateLimit(req, res, max = 30, windowMs = 600000) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();
  const now = Date.now();
  const arr = (HITS.get(ip) || []).filter(t => now - t < windowMs);
  arr.push(now); HITS.set(ip, arr);
  if (HITS.size > 2000) for (const [k, v] of HITS) if (!v.some(t => now - t < windowMs)) HITS.delete(k);
  if (arr.length > max) { res.status(429).json({ ok: false, busy: true, error: 'طلبات كثيرة في وقت قصير. استنى شوية وجرب تاني.', reply: 'طلبات كثيرة في وقت قصير. استنى شوية وجرب تاني.' }); return false; }
  return true;
}

const BAD = /api key|budget|rate limit|quota|insufficient|edit.*key|enter\.pollinations/i;
// Streaming: tries providers in order; emits deltas only once a provider has produced
// real text. Returns the full text, or null if every provider failed.
export async function askStream(messages, hasImage, trace, onDelta, signal) {
  const provs = [];
  if (GEMINI_KEY) for (const m of GEMINI_MODELS) provs.push([GEMINI_URL, GEMINI_KEY, m.trim()]);
  if (GROQ_KEY) for (const m of (hasImage ? GROQ_VISION : GROQ_TEXT)) provs.push([GROQ_URL, GROQ_KEY, m.trim()]);
  if (OR_KEY) for (const m of (hasImage ? OR_VISION : OR_TEXT)) provs.push([OR_URL, OR_KEY, m.trim()]);
  if (CF_KEY && !hasImage) for (const m of CF_TEXT) provs.push([CF_URL, CF_KEY, m.trim()]);
  const t00 = Date.now();
  for (const [url, key, model] of provs) {
    if (signal?.aborted || Date.now() - t00 > 40000) break;
    const t0 = Date.now(); let full = '', sent = 0, st = 0;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
      signal?.addEventListener('abort', () => ctl.abort());
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages, max_tokens: 1800, stream: true }), signal: ctl.signal });
      st = r.status;
      if (!r.ok || !r.body) { trace.push(`${model}:${st}:fail:${Date.now() - t0}ms`); clearTimeout(to); continue; }
      const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      outer: while (true) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          const d = line.slice(5).trim(); if (d === '[DONE]') break outer;
          let j; try { j = JSON.parse(d); } catch { continue; }
          if (j.error) { full = ''; break outer; }
          const c = j.choices?.[0]?.delta?.content; if (!c) continue;
          full += c;
          if (full.length >= 40 || sent) { if (!sent && BAD.test(full.slice(0, 300))) { full = ''; break outer; } onDelta(full.slice(sent)); sent = full.length; }
        }
      }
      clearTimeout(to);
      if (!sent && full) { if (BAD.test(full.slice(0, 300)) && full.length < 600) full = ''; else { onDelta(full); sent = full.length; } }
      if (full && sent) { trace.push(`${model}:${st}:ok:${Date.now() - t0}ms`); return full; }
      trace.push(`${model}:${st}:empty:${Date.now() - t0}ms`);
    } catch (e) { trace.push(`${model}:err:${e.name}`); if (sent) return full; }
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
export async function searchBetter(q0) {
  const q = String(q0).replace(/[؟?!.,،]/g, ' ').replace(/(^|\s)(من هو|من هي|من هم|ما هو|ما هي|ما هى|ما|ماذا|متى|اين|أين|كيف|لماذا|هل|اشرح|عرفني|قولي|قول لي|ومتى|وما|وأين|ولد|ولدت)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim() || String(q0);
  let rich = [];
  try { rich = await searchRich(q); } catch {}
  if (!rich.length) return (await search(q)).map(s => ({ ...s, extract: s.snippet }));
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
  return rich.map(p => ({ title: p.title, snippet: p.extract.slice(0, 260), extract: p.extract, url: p.url }));
}

// Native tool-calling attempt (OpenAI "tools" format). Returns [{name, args}] or null when no provider produced tool calls.
export async function askTools(messages, tools, trace = [], budgetMs = 30000) {
  const provs = [];
  if (OR_KEY) for (const m of OR_TEXT) provs.push([OR_URL, OR_KEY, m.trim()]);
  if (CF_KEY) for (const m of CF_TEXT) provs.push([CF_URL, CF_KEY, m.trim()]);
  const t00 = Date.now();
  for (const [url, key, model] of provs) {
    if (Date.now() - t00 > budgetMs) break;
    const t0 = Date.now();
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages, tools, tool_choice: 'auto', max_tokens: 900 }), signal: AbortSignal.timeout(14000) });
      const j = await r.json().catch(() => null);
      const tc = j?.choices?.[0]?.message?.tool_calls;
      if (r.ok && Array.isArray(tc) && tc.length) {
        const calls = tc.map(c => { let a = {}; try { a = typeof c.function?.arguments === 'string' ? JSON.parse(c.function.arguments) : (c.function?.arguments || {}); } catch {} return { name: c.function?.name, args: a }; }).filter(c => c.name);
        if (calls.length) { trace.push(`${model}:tools:ok:${Date.now() - t0}ms`); return calls; }
      }
      trace.push(`${model}:${r.status}:${r.ok ? 'no-tool-calls' : 'fail'}:${Date.now() - t0}ms`);
    } catch (e) { trace.push(`${model}:err:${e.name}`); }
  }
  return null;
}
