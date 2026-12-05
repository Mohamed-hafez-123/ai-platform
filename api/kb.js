// Knowledge engine endpoint: explicit add / search / ingest actions.
// The retrieval core lives in _kb.js and is shared with /api/chat.
import { rateLimit, quota, cors } from './_lib.js';
import { RELIABILITY, SOURCE_NAMES, embed, chunk, store, rpc, kbSearch, kbIngest } from './_kb.js';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '2mb' } } };

// add/delete change what every answer can cite: admin-only, fails closed when the key is unset.
const isAdmin = req => { const want = process.env.KB_ADMIN_KEY || ''; return !!want && String(req.headers['x-kb-key'] || '') === want; };

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  // The whole endpoint is an operator tool: no page calls it, and every action either writes to
  // the library, spends an embedding, or lists what every answer can cite. Measured 2026-12-05:
  // add/delete were open on the deployed build, so anyone could write or wipe documents. Fail
  // closed when the key is unset.
  if (!isAdmin(req)) return res.status(403).json({ ok: false, error: 'غير مصرح: /api/kb يحتاج مفتاح إدارة.' });
  // The library runs on the service role; without it the endpoint cannot act safely at all.
  if (!process.env.SUPABASE_SERVICE_KEY) return res.status(503).json({ ok: false, error: 'الخدمة مش متاحة دلوقتي.' });
  if (!rateLimit(req, res, 60, 600000)) return;
  if (!(await quota(req, res, 'kb'))) return;
  const b = req.body || {};
  const action = String(b.action || '');
  try {
    if (action === 'ping') {
      const v = await embed(['اختبار']);
      return res.json({ ok: true, dims: v[0].length, model: '@cf/baai/bge-m3' });
    }
    if (action === 'add') {
      if (!isAdmin(req)) return res.status(403).json({ ok: false, error: 'غير مصرح: إضافة مستندات للمكتبة تحتاج مفتاح إدارة.' });
      const src = String(b.src || '').slice(0, 20), ext = String(b.ext_id || '').slice(0, 120);
      const title = String(b.title || '').slice(0, 300);
      if (!src || !ext || !title) return res.status(400).json({ error: 'src, ext_id, title مطلوبة' });
      const parts = chunk(b.text);
      if (!parts.length) return res.status(400).json({ error: 'النص فاضي' });
      const r = await store({ src, ext_id: ext, title, url: b.url, published: b.published || null, reliability: Number(b.reliability || RELIABILITY[src] || 3), lang: b.lang, text: b.text });
      return res.json({ ok: true, ...r });
    }
    if (action === 'search') {
      const q = String(b.q || '').trim().slice(0, 500);
      if (!q) return res.status(400).json({ error: 'اكتب سؤال البحث' });
      const hits = await kbSearch(q, Math.min(Number(b.k) || 8, 20));
      return res.json({ ok: true, count: hits.length, hits });
    }
    if (action === 'ingest') {
      const q = String(b.q || '').trim().slice(0, 200);
      const src = String(b.src || 'wikipedia');
      if (!q) return res.status(400).json({ error: 'اكتب موضوع الإدخال' });
      if (!SOURCE_NAMES.includes(src)) return res.status(400).json({ error: 'مصدر غير مدعوم', allowed: SOURCE_NAMES });
      const out = await kbIngest(q, src);
      return res.json({ ok: true, ...out });
    }
    if (action === 'stats') {
      const r = await rpc('kb_stats', {});
      if (!r.ok) return res.status(503).json({ ok: false, error: 'الخدمة مشغولة دلوقتي، جرب بعد شوية.' });
      return res.json({ ok: true, stats: r.v });
    }
    if (action === 'list') {
      const r = await rpc('kb_list', { p_limit: Math.min(Number(b.limit) || 80, 200) });
      if (!r.ok) return res.status(503).json({ ok: false, error: 'الخدمة مشغولة دلوقتي، جرب بعد شوية.' });
      return res.json({ ok: true, docs: r.v || [] });
    }
    if (action === 'delete') {
      if (!isAdmin(req)) return res.status(403).json({ ok: false, error: 'غير مصرح: حذف مستندات المكتبة يحتاج مفتاح إدارة.' });
      const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(n => n > 0).slice(0, 200);
      if (!ids.length) return res.status(400).json({ error: 'محتاج ids' });
      const r = await rpc('kb_del', { p_ids: ids });
      // A failed delete must never look like a successful one.
      if (!r.ok) return res.status(503).json({ ok: false, error: 'الخدمة مشغولة دلوقتي، جرب بعد شوية.' });
      return res.json({ ok: true, deleted: r.v });
    }
    if (action === 'probe') {
      // Access test for every source: one real query each, no storage. Used to prove a source works.
      const q = String(b.q || 'Mars water').slice(0, 80);
      const out = {};
      for (const src of SOURCE_NAMES) {
        try {
          const r = await kbIngest(q, src, { fresh: true });
          out[src] = { found: r.found, kept: r.kept, sample: (r.saved || []).slice(0, 2).map(x => x.title) };
        } catch (e) { out[src] = { error: String(e.message || e).slice(0, 90) }; }
      }
      return res.json({ ok: true, q, out });
    }
    return res.status(400).json({ error: 'action غير معروف' });
  } catch (e) {
    return res.status(503).json({ ok: false, error: String(e.message || e).slice(0, 160) });
  }
}
