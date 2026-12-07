// Project Builder — one route, because Vercel Hobby allows only 12 serverless functions per
// deployment and this project already uses 10 for the assistant itself. Everything the builder
// needs on the server lives behind ?action=/body.action, so a new feature never costs a function.
//
//   GET  /api/builder                      -> engine readiness + limits (signed-in)
//   POST /api/builder  {action:'plan'}     -> a plan object for an idea (pure logic, no model call)
//   POST /api/builder  {action:'selftest'} -> one real tiny run inside the isolated machine
import { cors } from './_lib.js';
import { getEngine, engineReady, BUILDER_LIMITS } from './_builder/engine.js';
import { plan, canBuildToday } from './_builder/plan.js';

const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
export const config = { maxDuration: 120 };

// The token is verified against the auth server; its shape alone proves nothing.
async function signedIn(req) {
  const raw = String(req.headers.authorization || '');
  const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
  if (!token || token.split('.').length !== 3) return null;
  try {
    const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const u = await r.json().catch(() => null);
    return u && u.id ? u : null;
  } catch { return null; }
}

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  const user = await signedIn(req);
  if (!user) return res.status(401).json({ ok: false, error: 'سجّل الدخول الأول' });

  if (req.method === 'GET') {
    const ready = await engineReady();
    return res.json({ ok: true, engine: getEngine().name, ready: ready.ready, reason: ready.reason, limits: BUILDER_LIMITS, today: canBuildToday(0, BUILDER_LIMITS.dailyRuns) });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST only' });
  const body = req.body || {};
  const action = String(body.action || '');

  if (action === 'plan') {
    const p = plan(body.idea, { name: body.name });
    return res.status(p.ok ? 200 : 400).json(p);
  }

  if (action === 'selftest') {
    const engine = getEngine();
    let handle = null;
    try {
      handle = await engine.create({});
      const w = await engine.writeFiles(handle, [{ path: 'hello.js', content: 'console.log("sandbox-ok", 2+2)\n' }]);
      const run = await engine.runCommand(handle, 'node hello.js');
      const files = await engine.readFiles(handle, ['hello.js']);
      return res.json({ ok: true, engine: engine.name, written: w.written, run, readBack: files.length, firstLine: (files[0] && files[0].content || '').slice(0, 60) });
    } catch (e) {
      return res.status(503).json({ ok: false, engine: engine.name, error: String((e && e.message) || e).slice(0, 300) });
    } finally {
      if (handle) { try { await engine.stop(handle); } catch {} }
    }
  }

  return res.status(400).json({ ok: false, error: 'action غير معروف' });
}
