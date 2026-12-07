// What a signed-in user has used today, straight from the per-user table (my_usage), so the line
// above the composer is the account's own number and not a device's. The limit comes from the same
// module the limiter uses, so the two can never disagree.
import { LIMITS } from './_lib.js';
const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
const LIMIT = LIMITS.account;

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
    // The three layers, stated separately and honestly: this account's own daily cap, the guest cap,
    // and the platform-wide ceiling the free providers can absorb in a day. Nothing here is shared
    // out of another person's allowance: the account counter is the caller's own row.
    return res.json({
      ok: true, signed: true, limit: LIMIT, used, left: Math.max(0, LIMIT - n),
      layers: { account: LIMIT, guest: LIMITS.guest, platform: LIMITS.platform, kb: LIMITS.kb },
    });
  } catch {
    return res.json({ ok: false, signed: true });
  }
}
