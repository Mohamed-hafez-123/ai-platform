// Account deletion (Google Play requirement).
// Authenticated by the caller's own Supabase token: the server verifies who is asking before
// deleting anything. The service key exists only as a Vercel environment variable; it is never
// sent to a browser and never returned by this endpoint.
import { cors, rateLimit } from './_lib.js';

const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
const SERVICE = process.env.SUPABASE_SERVICE_KEY || '';

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 5, 600000)) return;
  // Capability probe: a client can ask whether in-app deletion is possible before showing a button.
  if (req.method === 'GET') return res.status(200).json({ ok: true, available: !!SERVICE });
  if (!SERVICE) return res.status(501).json({ ok: false, code: 'not_configured', available: false, error: 'الحذف من جوه التطبيق مش متاح دلوقتي. ابعت طلب حذف من البريد المسجل في صفحة الخصوصية (mohamed.hafez.2018@gmail.com) وبيتم حذف الحساب وكل بياناته.' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return res.status(401).json({ ok: false, error: 'لازم تسجل دخول الأول.' });

  // 1) Who is asking? Verified against Supabase, not trusted from the request body.
  let userId = '';
  try {
    const who = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(8000) });
    if (!who.ok) return res.status(401).json({ ok: false, error: 'الجلسة انتهت، سجل دخول تاني.' });
    userId = (await who.json())?.id || '';
  } catch { return res.status(503).json({ ok: false, error: 'تعذر التحقق من الحساب، جرب تاني.' }); }
  if (!userId) return res.status(401).json({ ok: false, error: 'تعذر التحقق من الحساب.' });

  const admin = { apikey: SERVICE, Authorization: 'Bearer ' + SERVICE, 'Content-Type': 'application/json' };
  // New Supabase secret keys (sb_secret_...) are not JWTs: apikey header only.
  if (/^sb_secret_/.test(SERVICE)) delete admin.Authorization;
  const steps = {};

  // 2) Application data (chats, memory) for this user only.
  try {
    const r = await fetch(SB_URL + '/rest/v1/user_data?user_id=eq.' + encodeURIComponent(userId), { method: 'DELETE', headers: admin, signal: AbortSignal.timeout(8000) });
    steps.user_data = r.status;
  } catch { steps.user_data = 'error'; }

  // 3) Usage counters, if the row exists (best effort, never blocks the deletion).
  try {
    const r = await fetch(SB_URL + '/rest/v1/usage_daily?k=eq.' + encodeURIComponent('u:' + userId), { method: 'DELETE', headers: admin, signal: AbortSignal.timeout(8000) });
    steps.usage = r.status;
  } catch { steps.usage = 'error'; }

  // 4) The auth user itself.
  try {
    const r = await fetch(SB_URL + '/auth/v1/admin/users/' + encodeURIComponent(userId), { method: 'DELETE', headers: admin, signal: AbortSignal.timeout(10000) });
    steps.auth_user = r.status;
    if (!r.ok) return res.status(502).json({ ok: false, error: 'اتحذفت البيانات بس الحساب نفسه لم يُحذف. جرب تاني أو كلمنا.', steps });
  } catch {
    return res.status(502).json({ ok: false, error: 'اتحذفت البيانات بس الحساب نفسه لم يُحذف. جرب تاني أو كلمنا.', steps });
  }

  return res.json({ ok: true, deleted: true, steps });
}
