import { rateLimit, quota, ask, cors } from './_lib.js';
export const config = { maxDuration: 60 };
const CF_ACCOUNT = process.env.CF_ACCOUNT_ID || '2580262a2e97430cf79e488dbb0d6f77';
const CF_TOKEN = process.env.CF_API_TOKEN || '';
// 1) Cloudflare Workers AI (FLUX schnell, free daily allowance) generated on the server.
// 2) Fallback: Pollinations URLs that the browser loads itself (the service refuses datacenter IPs).
export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 15, 600000)) return;
  if (!(await quota(req, res, 'image'))) return;
  const prompt = String((req.body || {}).prompt || '').trim().slice(0, 400);
  if (!prompt) return res.status(400).json({ error: 'اكتب وصف الصورة' });
  const trace = []; let en = prompt;
  if (/[\u0600-\u06FF]/.test(prompt)) {
    for (let k = 0; k < 2 && en === prompt; k++) {
      const t = await ask([{ role: 'system', content: 'Translate the user text into a short, vivid English image-generation prompt. Output only the English prompt, nothing else.' }, { role: 'user', content: prompt }], false, trace, { budgetMs: 12000, maxTokens: 120 });
      if (t && t.length < 500 && !/[\u0600-\u06FF]/.test(t)) en = t.trim();
    }
  }
  if (CF_TOKEN) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/@cf/black-forest-labs/flux-1-schnell`, { method: 'POST', headers: { Authorization: 'Bearer ' + CF_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: en, steps: 4 }), signal: AbortSignal.timeout(40000) });
      const j = await r.json().catch(() => ({}));
      trace.push('cf:' + r.status + (j.errors?.[0]?.message ? ':' + String(j.errors[0].message).slice(0, 80) : ''));
      if (r.ok && j.result?.image) return res.json({ data: 'data:image/jpeg;base64,' + j.result.image, provider: 'cloudflare', prompt: en });
    } catch (e) { trace.push('cf:err:' + e.name); }
  }
  console.log(JSON.stringify({ action: 'image', cf: false, trace }));
  const seed = Date.now(); const base = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(en) + '?width=768&height=768&nologo=true&seed=' + seed;
  res.json({ urls: [base, base + '&model=turbo', base + '&model=flux'], url: base, provider: 'pollinations', ...(req.body?.debug ? { trace } : {}) });
}
