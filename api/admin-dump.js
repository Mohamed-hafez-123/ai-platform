// TEMPORARY operator backup endpoint. Exists only to produce a real dump of the tables a database
// change would touch, before that change runs. Protected by KB_ADMIN_KEY and fails closed when the
// key is unset. REMOVE THIS FILE in the deploy after the backup is taken.
//
// Why it exists: the counters and user_data are behind RLS, so the public anon key reads nothing,
// and the operator has no database connection string. This is the only read path that can produce
// a backup without handing anyone the service key.
import crypto from 'node:crypto';
import { rateLimit, cors } from './_lib.js';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '1mb' } } };

const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SERVICE = process.env.SUPABASE_SERVICE_KEY || '';
const CAP = 2000;

const sha = obj => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'POST only' });
  const want = process.env.KB_ADMIN_KEY || '';
  if (!want || String(req.headers['x-kb-key'] || '') !== want) {
    return res.status(403).json({ ok: false, error: 'غير مصرح' });
  }
  if (!rateLimit(req, res, 3, 600000)) return;
  if (!SERVICE) return res.status(501).json({ ok: false, error: 'SUPABASE_SERVICE_KEY غير مضبوط' });

  const admin = { apikey: SERVICE, ...(/^sb_secret_/.test(SERVICE) ? {} : { Authorization: 'Bearer ' + SERVICE }) };
  const pull = async (table, order) => {
    try {
      const r = await fetch(`${SB_URL}/rest/v1/${table}?select=*&limit=${CAP}&order=${order}`, { headers: admin, signal: AbortSignal.timeout(15000) });
      if (!r.ok) return { error: 'http ' + r.status };
      const rows = await r.json().catch(() => null);
      if (!Array.isArray(rows)) return { error: 'unexpected body' };
      return { rows: rows.length, truncated: rows.length >= CAP, sha256: sha(rows), data: rows };
    } catch (e) { return { error: String(e.message || e).slice(0, 120) }; }
  };

  const [user_data, usage_daily] = await Promise.all([pull('user_data', 'user_id'), pull('usage_daily', 'k')]);
  const out = {
    ok: true,
    taken_at: new Date().toISOString(),
    cap: CAP,
    user_data,
    usage_daily,
  };
  res.setHeader('Cache-Control', 'no-store');
  res.json(out);
}
