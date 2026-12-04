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
const OR_TEXT = (process.env.OR_TEXT_MODELS || 'google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-super-vl:free,nvidia/nemotron-3.5-lightning:free,openrouter/free').split(',');
const OR_VISION = (process.env.OR_VISION_MODELS || 'google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-super-vl:free,openrouter/free').split(',');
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
      signal: AbortSignal.timeout(14000),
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
