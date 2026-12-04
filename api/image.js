import { rateLimit } from './_lib.js';
export const config = { maxDuration: 60 };
// Builds a Pollinations image URL and checks that it really returns an image before handing it to the browser.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 15, 600000)) return;
  const prompt = String((req.body || {}).prompt || '').trim().slice(0, 400);
  if (!prompt) return res.status(400).json({ error: 'اكتب وصف الصورة' });
  const seed = Date.now(); const trace = [];
  for (const model of ['turbo', 'flux', '']) {
    const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=768&height=768&nologo=true&seed=' + seed + (model ? '&model=' + model : '');
    const t0 = Date.now();
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ai-platform-school-project/1.0)' }, signal: AbortSignal.timeout(17000) });
      const ct = r.headers.get('content-type') || '';
      trace.push(`${model || 'default'}:${r.status}:${ct.slice(0, 20)}:${Date.now() - t0}ms`);
      if (r.ok && /^image\//.test(ct)) { await r.arrayBuffer(); return res.json({ url, model: model || 'default' }); }
    } catch (e) { trace.push(`${model || 'default'}:err:${e.name}:${Date.now() - t0}ms`); }
  }
  console.log(JSON.stringify({ action: 'image', ok: false, trace }));
  res.status(502).json({ error: 'تعذر توليد الصورة دلوقتي. جرب تاني بعد شوية.', trace });
}
