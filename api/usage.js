// What a signed-in user has used today, straight from the per-user table (my_usage), so the line
// above the composer is the account's own number and not a device's.
const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
const LIMIT = Number(process.env.LIMIT_USER || process.env.LIMIT_CHAT || 40);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const raw = String(req.headers.authorization || '');
  const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
  if (!token) return res.json({ ok: true, signed: false });
  try {
    const r = await fetch(SB_URL + '/rest/v1/rpc/my_usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + token },
      body: '{}',
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return res.json({ ok: false, signed: true });
    const rows = await r.json().catch(() => null);
    if (!Array.isArray(rows)) return res.json({ ok: false, signed: true });
    const used = {};
    for (const row of rows) used[String(row.kind)] = Number(row.used) || 0;
    const n = used.chat || 0;
    return res.json({ ok: true, signed: true, limit: LIMIT, used, left: Math.max(0, LIMIT - n) });
  } catch {
    return res.json({ ok: false, signed: true });
  }
}
