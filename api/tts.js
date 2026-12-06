// Server voice: the browser's own speech engine has no Arabic voice on many Android phones, and
// Chrome refuses to speak at all in that case. This endpoint turns one sentence into an MP3 on our
// own domain (no key, no quota account) so «استمع» still works where the device engine can't.
import { cors, rateLimit } from './_lib.js';

export const config = { maxDuration: 30 };

const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36';

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (!rateLimit(req, res, 90, 60000)) return;
  let u;
  try { u = new URL(req.url, 'http://x'); } catch { return res.status(400).json({ error: 'bad request' }); }
  const text = String(u.searchParams.get('t') || '').trim().slice(0, 220);
  const langRaw = String(u.searchParams.get('lang') || 'ar');
  const lang = /^[a-z]{2}(-[A-Za-z]{2})?$/.test(langRaw) ? langRaw : 'ar';
  if (!text) return res.status(400).json({ error: 'نص فاضي' });
  const src = 'https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=' + encodeURIComponent(lang) +
    '&q=' + encodeURIComponent(text);
  try {
    const r = await fetch(src, { headers: { 'user-agent': UA, referer: 'https://translate.google.com/' } });
    if (!r.ok) return res.status(502).json({ error: 'تعذر توليد الصوت' });
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length) return res.status(502).json({ error: 'تعذر توليد الصوت' });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(502).json({ error: 'تعذر توليد الصوت' });
  }
}
