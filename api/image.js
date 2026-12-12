import { rateLimit, quota, refundQuota, disconnectSignal, ask, cors } from './_lib.js';
export const config = { maxDuration: 60 };
// Whole-request time budget, safely inside the 60s function limit (quota checks, translation,
// every provider attempt and the base64 response all share it). Each provider timeout is clamped
// to whatever is left, so the chain can never run past the platform ceiling into a 504.
const BUDGET_MS = 52000;
const sig = (signal, ms) => (typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, AbortSignal.timeout(Math.max(250, ms))]) : AbortSignal.timeout(Math.max(250, ms)));
const CF_ACCOUNT = process.env.CF_ACCOUNT_ID || '2580262a2e97430cf79e488dbb0d6f77';
const CF_TOKEN = process.env.CF_API_TOKEN || '';
// 1) Cloudflare Workers AI (FLUX schnell, free daily allowance) generated on the server.
// 2) Fallback: Pollinations URLs that the browser loads itself (the service refuses datacenter IPs).
// Real image editing on Cloudflare Workers AI. FLUX.2 [klein] is the one free model that takes the
// user's own picture plus an instruction ("remove the man", "make it snow", "same style as image 0")
// and returns the edited picture. The two models that used to be here are dead: SD1.5 img2img answers
// 403 (this account is not allowed to access it) and SDXL base answers 410 (deprecated).
// klein-4b is the default (about 90-120 images a day inside the free 10,000 neurons); klein-9b is the
// better-quality fallback at about 6 a day. Both cap every input image below 512x512, so the browser
// downscales before sending.
const CF_EDIT = (process.env.CF_EDIT_MODELS || '@cf/black-forest-labs/flux-2-klein-4b,@cf/black-forest-labs/flux-2-klein-9b').split(',');

// Real image editing: send the user's own photo to FLUX.2 [klein] and return the edited picture.
// Every model here is tried for real; if none returns bytes we say so instead of faking it.
async function editImage(imageDataUrl, promptEn, trace, signal, leftMs) {
  const m = String(imageDataUrl).match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (!m || !CF_TOKEN) return null;
  const mime = m[1] === 'image/png' ? 'image/png' : 'image/jpeg';
  const bytes = Buffer.from(m[2], 'base64');
  if (!bytes.length) return null;
  for (const model of CF_EDIT) {
    if (signal.aborted || leftMs() < 2000) { trace.push('edit:skipped:no-time-or-aborted'); break; }
    const t0 = Date.now();
    const short = model.split('/').pop();
    try {
      // klein wants multipart: the instruction in `prompt`, the picture in `input_image_0`.
      const fd = new FormData();
      fd.append('prompt', promptEn);
      fd.append('input_image_0', new Blob([bytes], { type: mime }), mime === 'image/png' ? 'input.png' : 'input.jpg');
      fd.append('width', '1024');
      fd.append('height', '1024');
      fd.append('guidance', '4');
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/${model}`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + CF_TOKEN },
        body: fd,
        signal: sig(signal, Math.min(32000, leftMs())),
      });
      const ct = r.headers.get('content-type') || '';
      if (r.ok && ct.startsWith('image/')) {
        const buf = Buffer.from(await r.arrayBuffer());
        trace.push('edit:' + short + ':ok:' + (Date.now() - t0) + 'ms:' + buf.length);
        return { data: 'data:' + ct.split(';')[0] + ';base64,' + buf.toString('base64'), provider: model };
      }
      const j = await r.json().catch(() => null);
      const img = j && j.result && (j.result.image || j.result);
      if (r.ok && typeof img === 'string' && img.length > 2000) {
        trace.push('edit:' + short + ':ok:' + (Date.now() - t0) + 'ms:' + img.length);
        return { data: 'data:image/jpeg;base64,' + img, provider: model };
      }
      const msg = String((j && j.errors && j.errors[0] && j.errors[0].message) || (j && j.error) || '').slice(0, 90);
      trace.push('edit:' + short + ':' + r.status + (msg ? ':' + msg : ''));
    } catch (e) { trace.push('edit:' + short + ':err:' + e.name); }
  }
  return null;
}

export default async function handler(req, res) {
  const t00 = Date.now();
  const leftMs = () => BUDGET_MS - (Date.now() - t00);
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const prompt = String((req.body || {}).prompt || '').trim().slice(0, 400);
  // Validate BEFORE charging quota: an empty description used to cost a daily unit.
  if (!req.body?.probe && !prompt) return res.status(400).json({ error: 'اكتب وصف الصورة' });
  // Probe auth also before quota/translation: an unauthorized probe must not charge or spend a
  // model call. An authorized probe still charges (it hits many providers) and skips translation.
  if (req.body?.probe && (!process.env.PROBE_KEY || String(req.headers['x-probe-key'] || '') !== process.env.PROBE_KEY)) {
    return res.status(403).json({ ok: false, error: 'غير متاح' });
  }
  if (!rateLimit(req, res, 15, 600000)) return;
  const signal = disconnectSignal(req, res); // stop button / closed tab cancels provider fetches
  if (!(await quota(req, res, 'image'))) return;
  if (signal.aborted) { refundQuota(req, res); return; } // stopped while quota was being checked
  const trace = []; let en = prompt;
  const imgIn = String((req.body || {}).image || '');
  const wantEdit = /^data:image\//.test(imgIn);
  if (!req.body?.probe && /[\u0600-\u06FF]/.test(prompt)) {
    // One capped ask() (was two full provider walks): translation is auxiliary, 3 attempts / 8s.
    const t = await ask([{ role: 'system', content: 'Translate the user text into a short, vivid English image-generation prompt. Output only the English prompt, nothing else.' }, { role: 'user', content: prompt }], false, trace, { budgetMs: Math.min(8000, Math.max(1000, leftMs() - 20000)), maxTokens: 120, maxAttempts: 3, signal });
    if (t && t.length < 500 && !/[\u0600-\u06FF]/.test(t)) en = t.trim();
  }
  if (req.body?.probe) {
    const out = [];
    const b64 = String((req.body || {}).image || '').split(',')[1] || '';
    const bytes = b64 ? Array.from(Buffer.from(b64, 'base64')) : null;
    const models = ['@cf/black-forest-labs/flux-2-klein','@cf/leonardo/phoenix-1.0','@cf/leonardo/lucid-origin','@cf/runwayml/stable-diffusion-v1-5-inpainting','@cf/bytedance/stable-diffusion-xl-lightning','@cf/black-forest-labs/flux-1-schnell'];
    for (const m of models) {
      const t0 = Date.now();
      try {
        const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/${m}`, { method: 'POST', headers: { Authorization: 'Bearer ' + CF_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: 'professional photo, shot on iPhone, natural light', ...(bytes ? { image: bytes, strength: 0.7 } : {}) }), signal: sig(signal, Math.min(15000, leftMs())) });
        const ct = r.headers.get('content-type') || '';
        let note = '';
        if (!ct.startsWith('image/')) { try { const j = await r.json(); note = (j.errors?.[0]?.message || '').slice(0, 70); } catch {} }
        out.push({ m, status: r.status, ct: ct.split(';')[0], ms: Date.now() - t0, note });
      } catch (e) { out.push({ m, err: e.name }); }
    }
    const src = 'https://ai-platform-ivory-psi.vercel.app/icon-512.png';
    for (const model of ['kontext', 'nanobanana', 'gptimage']) {
      const t0 = Date.now();
      try {
        const u = `https://image.pollinations.ai/prompt/${encodeURIComponent('professional photo, shot on iPhone, natural light')}?model=${model}&image=${encodeURIComponent(src)}&nologo=true&width=512&height=512`;
        const r = await fetch(u, { signal: sig(signal, Math.min(15000, leftMs())) });
        const ct = r.headers.get('content-type') || '';
        const buf = Buffer.from(await r.arrayBuffer());
        out.push({ m: 'pollinations:' + model, status: r.status, ct: ct.split(';')[0], bytes: buf.length, ms: Date.now() - t0, head: buf.slice(0, 40).toString('utf8').replace(/\s+/g, ' ').slice(0, 60) });
      } catch (e) { out.push({ m: 'pollinations:' + model, err: e.name }); }
    }
    return res.json({ ok: true, probe: out, cfToken: !!CF_TOKEN });
  }
  if (wantEdit) {
    const edited = await editImage(imgIn, en, trace, signal, leftMs);
    if (edited && !signal.aborted) return res.json({ data: edited.data, provider: edited.provider, prompt: en, edited: true, ...(req.body?.debug ? { trace } : {}) });
    // Total failure (or the user stopped it): bank a refund credit so this does not cost a unit.
    const refunded = refundQuota(req, res);
    if (signal.aborted) return; // client already gone; nothing to send
    return res.status(503).json({ ok: false, edited: false, refunded, error: 'تعديل الصور مش متاح دلوقتي' + (refunded ? '، وماتخصمش من حدك اليومي' : '') + '. جرب تاني بعد شوية.', ...(req.body?.debug ? { trace } : {}) });
  }
  if (CF_TOKEN && !signal.aborted && leftMs() > 2000) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/@cf/black-forest-labs/flux-1-schnell`, { method: 'POST', headers: { Authorization: 'Bearer ' + CF_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: en, steps: 4 }), signal: sig(signal, Math.min(25000, leftMs())) });
      const j = await r.json().catch(() => ({}));
      trace.push('cf:' + r.status + (j.errors?.[0]?.message ? ':' + String(j.errors[0].message).slice(0, 80) : ''));
      if (r.ok && j.result?.image && !signal.aborted) return res.json({ data: 'data:image/jpeg;base64,' + j.result.image, provider: 'cloudflare', prompt: en });
    } catch (e) { trace.push('cf:err:' + e.name); }
  }
  console.log(JSON.stringify({ action: 'image', cf: false, trace }));
  const seed = Date.now(); const base = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(en) + '?width=768&height=768&nologo=true&seed=' + seed;
  // Pollinations answers a refused or rate-limited request with HTTP 200 and a picture that has the
  // English error text drawn on it, so the browser saw a "successful" image. Fetch it here and keep
  // the bytes only when the response really is an image; otherwise say so in Arabic.
  const cands = [base, base + '&model=turbo', base + '&model=flux'];
  for (const u of cands) {
    if (signal.aborted || leftMs() < 2000) { trace.push('poll:skipped:no-time-or-aborted'); break; }
    const t0 = Date.now();
    try {
      const r = await fetch(u, { signal: sig(signal, Math.min(12000, leftMs())) });
      const ct = (r.headers.get('content-type') || '').split(';')[0].trim();
      const buf = Buffer.from(await r.arrayBuffer());
      trace.push('poll:' + r.status + ':' + ct + ':' + buf.length + ':' + (Date.now() - t0) + 'ms');
      const isImage = ct.startsWith('image/') && buf.length > 2500;
      if (r.ok && isImage && !signal.aborted) return res.json({ data: 'data:' + ct + ';base64,' + buf.toString('base64'), provider: 'pollinations', prompt: en, ...(req.body?.debug ? { trace } : {}) });
    } catch (e) { trace.push('poll:err:' + e.name); }
  }
  // Second keyless provider: a0.dev's image endpoint returns a real image and needs no key or card.
  // Every candidate is checked for image bytes before it is shown, so a refusal can never look like
  // a picture with English text in it.
  const q = encodeURIComponent(en);
  const alt = [
    `https://api.a0.dev/assets/image?text=${q}&aspect=1:1`,
    `https://api.a0.dev/assets/image?text=${q}&aspect=16:9`,
    `https://api.a0.dev/assets/image?text=${q}&aspect=4:3`,
  ];
  for (const u of alt) {
    if (signal.aborted || leftMs() < 2000) { trace.push('a0:skipped:no-time-or-aborted'); break; }
    const t0 = Date.now();
    try {
      const r = await fetch(u, { signal: sig(signal, Math.min(10000, leftMs())), redirect: 'follow' });
      const ct = (r.headers.get('content-type') || '').split(';')[0].trim();
      const buf = Buffer.from(await r.arrayBuffer());
      trace.push('a0:' + r.status + ':' + ct + ':' + buf.length + ':' + (Date.now() - t0) + 'ms');
      if (r.ok && ct.startsWith('image/') && buf.length > 2500 && !signal.aborted) {
        return res.json({ data: 'data:' + ct + ';base64,' + buf.toString('base64'), provider: 'a0', prompt: en, ...(req.body?.debug ? { trace } : {}) });
      }
    } catch (e) { trace.push('a0:err:' + e.name); }
  }
  console.log(JSON.stringify({ action: 'image', cf: false, pollinations: 'no-image', a0: 'no-image', ms: Date.now() - t00, trace }));
  // Every provider failed (or the user stopped it): the charge is refunded as a credit (see
  // refundQuota in _lib.js) instead of costing a daily unit for no picture.
  const refunded = refundQuota(req, res);
  if (signal.aborted) return; // client already gone; nothing to send
  return res.status(503).json({ ok: false, refunded, error: 'مولّد الصور مش متاح دلوقتي (كل المزوّدين المجانيين رفضوا الطلب)' + (refunded ? '، وماتخصمش من حدك اليومي' : '') + '. جرّب تاني بعد دقيقة.', retry: true, ...(req.body?.debug ? { trace } : {}) });
}
