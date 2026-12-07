// One real, tiny run of user-style code inside the isolated machine: write a file, run it with node,
// read it back, stop. Signed-in only. This is the only thing that proves the engine works end to end;
// an import succeeding is not proof that a machine can start.
import { cors } from '../_lib.js';
import { getEngine } from '../_builder/engine.js';

const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
export const config = { maxDuration: 120 };

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const raw = String(req.headers.authorization || '');
  const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
  if (!token || token.split('.').length !== 3) return res.status(401).json({ ok: false, error: 'سجّل الدخول الأول' });
  let user = null;
  try {
    const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(4000) });
    if (r.ok) user = await r.json().catch(() => null);
  } catch {}
  if (!user || !user.id) return res.status(401).json({ ok: false, error: 'الجلسة انتهت' });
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
