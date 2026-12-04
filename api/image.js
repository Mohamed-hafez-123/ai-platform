import { rateLimit } from './_lib.js';
// Returns candidate Pollinations image URLs. The BROWSER loads them (the service allows
// normal user connections but refuses requests from server/datacenter IPs), and the
// client tries the next candidate if one fails.
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 15, 600000)) return;
  const prompt = String((req.body || {}).prompt || '').trim().slice(0, 400);
  if (!prompt) return res.status(400).json({ error: 'اكتب وصف الصورة' });
  const seed = Date.now(); const base = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=768&height=768&nologo=true&seed=' + seed;
  const urls = [base, base + '&model=turbo', base + '&model=flux'];
  res.json({ url: urls[0], urls });
}
