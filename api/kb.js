// Knowledge engine: free/open sources -> chunks -> Cloudflare bge-m3 embeddings -> Supabase pgvector.
// Everything here is retrieval plumbing. Answer generation stays in /api/chat.
import { rateLimit, quota } from './_lib.js';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '2mb' } } };

const CF_ACC = process.env.CF_ACCOUNT_ID || '2580262a2e97430cf79e488dbb0d6f77';
const CF_KEY = process.env.CF_API_TOKEN || '';
const CF_EMB_URL = `https://api.cloudflare.com/client/v4/accounts/${CF_ACC}/ai/run/@cf/baai/bge-m3`;
const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
const DIMS = 1024;

// Reliability labels, kept in one place: 1 official/government, 2 peer-reviewed, 3 university/reference, 4 reputable press, 5 unverified.
export const RELIABILITY = { wikidata: 3, wikipedia: 3, arxiv: 2, openalex: 2, crossref: 2, pubmed: 2, nasa: 1 };

async function embed(texts) {
  if (!CF_KEY) throw new Error('no-cf-key');
  const r = await fetch(CF_EMB_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + CF_KEY },
    body: JSON.stringify({ text: texts }),
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json().catch(() => ({}));
  const data = j?.result?.data;
  if (!r.ok || !Array.isArray(data) || !data.length) throw new Error('embed-failed:' + r.status + ':' + String(j?.errors?.[0]?.message || '').slice(0, 80));
  return data.map(v => (v.length === DIMS ? v : v.slice(0, DIMS)));
}

function chunk(text, size = 900) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = [];
  let buf = '';
  for (const sent of clean.split(/(?<=[.!?؟。])\s+/)) {
    if ((buf + ' ' + sent).length > size && buf) { parts.push(buf.trim()); buf = sent; }
    else buf += ' ' + sent;
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts.slice(0, 24);
}

const rpc = (fn, body, headers = {}) => fetch(SB_URL + '/rest/v1/rpc/' + fn, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON, ...headers },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(15000),
}).then(async r => ({ ok: r.ok, v: await r.json().catch(() => null), s: r.status }));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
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
      const src = String(b.src || '').slice(0, 20), ext = String(b.ext_id || '').slice(0, 120);
      const title = String(b.title || '').slice(0, 300);
      if (!src || !ext || !title) return res.status(400).json({ error: 'src, ext_id, title مطلوبة' });
      const parts = chunk(b.text);
      if (!parts.length) return res.status(400).json({ error: 'النص فاضي' });
      const embs = await embed(parts);
      const r = await rpc('kb_add', {
        p_src: src, p_ext: ext, p_title: title, p_url: String(b.url || '').slice(0, 500),
        p_published: b.published || null, p_rel: Number(b.reliability || RELIABILITY[src] || 3),
        p_lang: String(b.lang || '').slice(0, 8), p_chunks: parts, p_embs: embs.map(e => '[' + e.join(',') + ']'),
      });
      if (!r.ok) return res.status(500).json({ error: 'تعذر الحفظ', detail: String(JSON.stringify(r.v)).slice(0, 200) });
      return res.json({ ok: true, doc_id: r.v, chunks: parts.length });
    }
    if (action === 'search') {
      const q = String(b.q || '').trim().slice(0, 500);
      if (!q) return res.status(400).json({ error: 'اكتب سؤال البحث' });
      const [e] = await embed([q]);
      const r = await rpc('kb_search', { p_emb: '[' + e.join(',') + ']', p_q: q, p_k: Math.min(Number(b.k) || 8, 20) });
      if (!r.ok) return res.status(500).json({ error: 'تعذر البحث', detail: String(JSON.stringify(r.v)).slice(0, 200) });
      return res.json({ ok: true, count: (r.v || []).length, hits: r.v || [] });
    }
    return res.status(400).json({ error: 'action غير معروف' });
  } catch (e) {
    return res.status(503).json({ ok: false, error: String(e.message || e).slice(0, 160) });
  }
}
