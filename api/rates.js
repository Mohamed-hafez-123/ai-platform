// One free daily table of exchange rates, cached in the shared helper. The browser does the math.
import { cors, rateLimit } from './_lib.js';
import { ratesTable } from './_fx.js';

export const config = { maxDuration: 20 };

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!rateLimit(req, res, 60, 60000)) return;
  try {
    const t = await ratesTable();
    if (!t.ok) return res.status(502).json({ ok: false, error: 'مصدر الأسعار مش متاح دلوقتي' });
    res.setHeader('Cache-Control', 'public, max-age=900');
    return res.status(200).json(t);
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'مصدر الأسعار مش متاح دلوقتي' });
  }
}
