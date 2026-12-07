// Project Builder — is the engine actually usable from this deployment?
// Signed-in only, read-only, no cost: it answers "can this deployment run user code right now"
// without starting a sandbox. The app must never tell a user a build is possible without this.
import { cors } from '../_lib.js';
import { engineReady, BUILDER_LIMITS, getEngine } from '../_builder/engine.js';
import { canBuildToday } from '../_builder/plan.js';

const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const raw = String(req.headers.authorization || '');
  const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
  if (!token || token.split('.').length !== 3) return res.status(401).json({ ok: false, error: 'سجّل الدخول الأول' });
  // The token is checked against the auth server, never trusted for its shape alone.
  let user = null;
  try {
    const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(4000) });
    if (r.ok) user = await r.json().catch(() => null);
  } catch {}
  if (!user || !user.id) return res.status(401).json({ ok: false, error: 'الجلسة انتهت، سجّل الدخول تاني' });
  const ready = await engineReady();
  return res.json({
    ok: true,
    engine: getEngine().name,
    ready: ready.ready,
    reason: ready.reason,
    limits: BUILDER_LIMITS,
    // Today's ceiling is enforced by the caller; this is the same function it uses.
    today: canBuildToday(0, BUILDER_LIMITS.dailyRuns),
  });
}
