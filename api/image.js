import { rateLimit, quota, refundQuota, disconnectSignal, ask, cors, bumpShared } from './_lib.js';
export const config = { maxDuration: 60 };
// Whole-request time budget, safely inside the 60s function limit (quota checks, translation,
// every provider attempt and the base64 response all share it). Each provider timeout is clamped
// to whatever is left, so the chain can never run past the platform ceiling into a 504.
const BUDGET_MS = 52000;
// سقف يومي عام للصور على مستوى التطبيق كله (مش على مستوى الشخص): حماية من أي خصم على حساب
// Cloudflare لو الحساب مربوط بكارت — التطبيق نفسه يقف قبل أي فلوس. العدّاد بيستخدم نفس عدّاد
// الاستخدام الموجود بمفتاح واحد بيقفل يوم UTC الجديد، من غير جدول جديد ولا تغيير في المخطط.
const IMG_DAY_CAP = Number(process.env.LIMIT_IMAGES) > 0 ? Math.floor(Number(process.env.LIMIT_IMAGES)) : 1; // TEMP cap for the live block test (restored in the next build)
const imgCapMsg = () => 'خلص حد الصور النهاردة (' + IMG_DAY_CAP + ' صورة على التطبيق كله)، وبكرة يرجع. بيتجدد الساعة ٢:٠٠ ص بتوقيت القاهرة.';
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

// __pure_helpers_start (extracted verbatim by local tests; no I/O, no secrets)
// The browser normally sends a ~500px JPEG, but a failed shrink falls back to the original file,
// so allow a few MB while still rejecting payloads no edit model could accept anyway.
const MAX_EDIT_BYTES = 4 * 1024 * 1024;
// Pixel size of the uploaded picture, read from its own header bytes (never from client claims),
// so the edit can keep the original aspect ratio instead of forcing a square. Returns
// { width, height } or null when the header does not carry readable dimensions (the caller then
// falls back to the old square rather than rejecting a picture round 2 would have accepted).
// JPEG EXIF orientation 5-8 means the stored pixels are sideways (an un-shrunk phone photo whose
// browser shrink failed), so width/height swap to the displayed ratio.
function imageSize(bytes, mime) {
  try {
    const b = bytes;
    const be16 = (o) => (b[o] << 8) | b[o + 1];
    const be32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
    const le16 = (o) => b[o] | (b[o + 1] << 8);
    const le24 = (o) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
    const ok = (w, h) => (w > 0 && h > 0 && w <= 100000 && h <= 100000 ? { width: w, height: h } : null);
    if (mime === 'image/png') return b.length >= 24 ? ok(be32(16), be32(20)) : null;
    if (mime === 'image/gif') return b.length >= 10 ? ok(le16(6), le16(8)) : null;
    if (mime === 'image/webp') {
      if (b.length < 30) return null;
      const chunk = b.subarray(12, 16).toString('latin1');
      if (chunk === 'VP8X') return ok(1 + le24(24), 1 + le24(27));
      if (chunk === 'VP8L') {
        if (b[20] !== 0x2f) return null;
        return ok(1 + (((b[22] & 0x3f) << 8) | b[21]),
                  1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)));
      }
      if (chunk === 'VP8 ') {
        if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
        return ok(le16(26) & 0x3fff, le16(28) & 0x3fff);
      }
      return null;
    }
    if (mime === 'image/jpeg') {
      let size = null, orientation = 1, o = 2;
      while (o + 4 <= b.length) {
        if (b[o] !== 0xff) break;
        let marker = b[o + 1];
        while (marker === 0xff && o + 2 < b.length) { o++; marker = b[o + 1]; } // padding bytes
        if (marker === 0xd9 || marker === 0xda) break; // EOI / start of scan: header is over
        if (marker >= 0xd0 && marker <= 0xd8) { o += 2; continue; } // standalone, no length
        const len = be16(o + 2);
        if (len < 2 || o + 2 + len > b.length) break;
        const seg = o + 4, segEnd = o + 2 + len;
        const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSof && seg + 5 <= segEnd) size = ok(be16(seg + 3), be16(seg + 1));
        if (marker === 0xe1 && seg + 6 <= segEnd && b.subarray(seg, seg + 6).toString('latin1') === 'Exif\0\0') {
          const t = seg + 6; // TIFF header: byte order, 42, offset of IFD0
          if (t + 8 <= segEnd) {
            const le = b[t] === 0x49 && b[t + 1] === 0x49;
            const u16 = (p) => (le ? le16(p) : be16(p));
            const u32 = (p) => (le ? (le16(p) | (le16(p + 2) << 16)) >>> 0 : be32(p));
            const ifd = t + u32(t + 4);
            if (u16(t + 2) === 42 && ifd + 2 <= segEnd) {
              const count = u16(ifd);
              for (let i = 0; i < count; i++) {
                const e = ifd + 2 + i * 12;
                if (e + 12 > segEnd) break;
                if (u16(e) === 0x0112) { orientation = u16(e + 8); break; }
              }
            }
          }
        }
        if (size && orientation !== 1) break;
        o += 2 + len;
      }
      if (size && orientation >= 5 && orientation <= 8) return { width: size.height, height: size.width };
      return size;
    }
  } catch (e) { return null; }
  return null;
}
// Output size for a FLUX.2 [klein] edit that keeps the input's aspect ratio. Cloudflare's schema
// for klein-4b (and the same-shaped klein-9b fallback) takes width/height as integers in
// 256..1920; FLUX rounds to multiples of 16, so we snap ourselves instead of letting the model
// distort the ratio. The long side targets 1024 (the old square's side, so the neuron cost never
// exceeds the old 1024x1024), the short side is lifted to the 256 floor for very wide/tall
// pictures, and the 1920 ceiling caps ratios beyond about 7.5:1 (those come back slightly less
// extreme than the original — the model's own limit, still far closer than a square).
const EDIT_MIN_SIDE = 256, EDIT_MAX_SIDE = 1920, EDIT_LONG_SIDE = 1024, EDIT_STEP = 16;
function editOutputSize(w, h) {
  if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return { width: 1024, height: 1024 };
  const k = EDIT_LONG_SIDE / Math.max(w, h);
  let ow = w * k, oh = h * k;
  const short = Math.min(ow, oh);
  if (short < EDIT_MIN_SIDE) { const s = EDIT_MIN_SIDE / short; ow *= s; oh *= s; }
  const snap = (v) => Math.min(EDIT_MAX_SIDE, Math.max(EDIT_MIN_SIDE, Math.round(v / EDIT_STEP) * EDIT_STEP));
  return { width: snap(ow), height: snap(oh) };
}
// Validate an uploaded edit image from its actual bytes, never from the declared data-URL type:
// a WebP or SVG used to be relabelled image/jpeg and sent on, which failed at the provider as a
// generic "مش متاح" after quota had been charged. Returns { bytes, mime, ext } or { error } with
// a clear Arabic reason. SVG is rejected outright: it is XML text, not a raster the model edits.
function parseEditImage(imageDataUrl) {
  const m = String(imageDataUrl || '').match(/^data:([^;,]+);base64,([\s\S]*)$/);
  if (!m) return { error: 'الصورة غير صالحة أو تالفة. جرّب صورة تانية.' };
  const b64 = m[2].replace(/\s+/g, '');
  // Reject oversize before scanning or decoding the whole payload.
  if (Math.floor(b64.length * 3 / 4) > MAX_EDIT_BYTES) return { error: 'الصورة كبيرة أوي للتعديل. جرّب صورة أصغر.' };
  // Buffer.from(..., 'base64') silently skips junk characters, so check the alphabet and padding
  // ourselves: corrupt base64 must be a validation error, not a provider failure.
  if (!b64 || b64.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || (b64.includes('=') && b64.length % 4 !== 0)) {
    return { error: 'الصورة غير صالحة أو تالفة. جرّب صورة تانية.' };
  }
  const bytes = Buffer.from(b64, 'base64');
  if (bytes.length < 32) return { error: 'الصورة غير صالحة أو تالفة. جرّب صورة تانية.' };
  if (bytes.length > MAX_EDIT_BYTES) return { error: 'الصورة كبيرة أوي للتعديل. جرّب صورة أصغر.' };
  const head = bytes.subarray(0, 16);
  const ascii = (a, b) => head.subarray(a, b).toString('latin1');
  const sized = (mime, ext) => ({ bytes, mime, ext, ...(imageSize(bytes, mime) || {}) });
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return sized('image/jpeg', 'jpg');
  if (head[0] === 0x89 && ascii(1, 4) === 'PNG' && ascii(12, 16) === 'IHDR') return sized('image/png', 'png');
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return sized('image/webp', 'webp');
  if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') return sized('image/gif', 'gif');
  // Recognisable but unsupported (SVG/XML text, BMP, AVIF, HEIC...): say so instead of mislabelling.
  const text = bytes.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  if (text.startsWith('<') || ascii(0, 2) === 'BM' || ascii(4, 8) === 'ftyp') {
    return { error: 'صيغة الصورة دي مش مدعومة للتعديل. جرّب صورة JPG أو PNG.' };
  }
  return { error: 'الصورة غير صالحة أو تالفة. جرّب صورة تانية.' };
}
// Whether a failed edit attempt earns a try on the next (much more expensive) model. Daily-quota
// exhaustion, auth and validation failures will fail identically on klein-9b while burning its
// tiny daily allowance, so they stop the chain. Timeouts, network errors, 5xx and empty/garbled
// 200s are model-side and may succeed on the fallback.
function classifyEditFailure(status, message) {
  const msg = String(message || '');
  if (/quota|neuron|daily|allocation|used up|exhaust|limit exceeded|rate.?limit.*(day|daily)/i.test(msg)) return 'stop';
  if (status === 400 || status === 401 || status === 402 || status === 403 || status === 404 ||
      status === 405 || status === 413 || status === 415 || status === 422) return 'stop';
  return 'retry'; // 408, transient 429, 5xx, and 200-without-an-image
}
// Shorter per-model ceilings than the old flat 32s: a hung first model used to leave the fallback
// starved inside the 52s budget. The fallback gets less because it only runs after a failure.
function editTimeoutMs(index, left) {
  return Math.min(index === 0 ? 22000 : 16000, left);
}
// __pure_helpers_end

// Real image editing: send the user's own photo to FLUX.2 [klein] and return the edited picture.
// `parsed` comes from parseEditImage (already validated, true mime/ext from the bytes).
async function editImage(parsed, promptEn, trace, signal, leftMs) {
  if (!parsed || !parsed.bytes || !CF_TOKEN) return null;
  const { bytes, mime, ext } = parsed;
  // Keep the picture's own aspect ratio (portrait stays portrait) within klein's 256..1920 sides.
  const outSize = editOutputSize(parsed.width, parsed.height);
  trace.push('edit:size:' + outSize.width + 'x' + outSize.height);
  for (let i = 0; i < CF_EDIT.length; i++) {
    const model = CF_EDIT[i];
    if (signal.aborted || leftMs() < 2000) { trace.push('edit:skipped:no-time-or-aborted'); break; }
    const t0 = Date.now();
    const short = model.split('/').pop();
    try {
      // klein wants multipart: the instruction in `prompt`, the picture in `input_image_0`.
      const fd = new FormData();
      fd.append('prompt', promptEn);
      fd.append('input_image_0', new Blob([bytes], { type: mime }), 'input.' + ext);
      fd.append('width', String(outSize.width));
      fd.append('height', String(outSize.height));
      fd.append('guidance', '4');
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/${model}`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + CF_TOKEN },
        body: fd,
        signal: sig(signal, editTimeoutMs(i, leftMs())),
      });
      const ct = r.headers.get('content-type') || '';
      if (r.ok && ct.startsWith('image/')) {
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 1000) {
          trace.push('edit:' + short + ':ok:' + (Date.now() - t0) + 'ms:' + buf.length);
          return { data: 'data:' + ct.split(';')[0] + ';base64,' + buf.toString('base64'), provider: model, width: outSize.width, height: outSize.height };
        }
        trace.push('edit:' + short + ':empty-image:' + buf.length);
        continue; // garbled 200: the fallback may still produce a real picture
      }
      const j = await r.json().catch(() => null);
      const img = j && j.result && (j.result.image || j.result);
      if (r.ok && typeof img === 'string' && img.length > 2000) {
        trace.push('edit:' + short + ':ok:' + (Date.now() - t0) + 'ms:' + img.length);
        return { data: 'data:image/jpeg;base64,' + img, provider: model, width: outSize.width, height: outSize.height };
      }
      const msg = String((j && j.errors && j.errors[0] && j.errors[0].message) || (j && j.error) || '').slice(0, 90);
      trace.push('edit:' + short + ':' + r.status + (msg ? ':' + msg : ''));
      if (classifyEditFailure(r.status, msg) === 'stop') { trace.push('edit:no-fallback:' + r.status); break; }
    } catch (e) {
      trace.push('edit:' + short + ':err:' + e.name);
      if (signal.aborted) break; // user stopped: never start the expensive model
      // Timeout / network error: retryable on the fallback.
    }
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
  // Validate the uploaded edit image BEFORE rate limit, quota and translation: a corrupt or
  // unsupported picture is the user's input error, so it must cost no daily unit and no model call.
  const imgIn = String((req.body || {}).image || '');
  const wantEdit = /^data:image\//.test(imgIn);
  let parsedEdit = null;
  if (wantEdit && !req.body?.probe) {
    parsedEdit = parseEditImage(imgIn);
    if (parsedEdit.error) return res.status(400).json({ ok: false, edited: false, invalidImage: true, error: parsedEdit.error });
  }
  if (!rateLimit(req, res, 15, 600000)) return;
  const signal = disconnectSignal(req, res); // stop button / closed tab cancels provider fetches
  // السقف العام قبل حد الشخص: لو التطبيق كله وصل 80 صورة في اليوم، منسحبش من رصيد الشخص أصلًا.
  const imgN = await bumpShared('img:global:' + new Date().toISOString().slice(0, 10));
  if (typeof imgN === 'number' && imgN > IMG_DAY_CAP) return res.status(429).json({ ok: false, quota: true, limit: 'image', error: imgCapMsg(), reply: imgCapMsg() });
  if (!(await quota(req, res, 'image'))) return;
  if (signal.aborted) { refundQuota(req, res); return; } // stopped while quota was being checked
  const trace = []; let en = prompt;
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
    const edited = await editImage(parsedEdit, en, trace, signal, leftMs);
    if (edited && !signal.aborted) return res.json({ data: edited.data, provider: edited.provider, prompt: en, edited: true, width: edited.width, height: edited.height, ...(req.body?.debug ? { trace } : {}) });
    // Total failure (or the user stopped it): bank a refund credit so this does not cost a unit.
    const refunded = refundQuota(req, res);
    if (signal.aborted) return; // client already gone; nothing to send
    return res.status(503).json({ ok: false, edited: false, refunded, error: 'تعديل الصور مش متاح دلوقتي' + (refunded ? '، وماتخصمش من حدك اليومي' : '') + '. جرب تاني بعد شوية.', ...(req.body?.debug ? { trace } : {}) });
  }
  if (CF_TOKEN && !signal.aborted && leftMs() > 2000) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/@cf/black-forest-labs/flux-1-schnell`, { method: 'POST', headers: { Authorization: 'Bearer ' + CF_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: en, steps: 4 }), signal: sig(signal, Math.min(18000, leftMs())) });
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
      const r = await fetch(u, { signal: sig(signal, Math.min(10000, leftMs())) });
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
      const r = await fetch(u, { signal: sig(signal, Math.min(8000, leftMs())), redirect: 'follow' });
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
