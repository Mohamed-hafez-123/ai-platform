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
  return parts.slice(0, 40);
}

const rpc = (fn, body, headers = {}) => fetch(SB_URL + '/rest/v1/rpc/' + fn, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON, ...headers },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(15000),
}).then(async r => ({ ok: r.ok, v: await r.json().catch(() => null), s: r.status }));

// ---- Free sources. Every one of these is keyless and open; none of their text is stored beyond
// short excerpts used for retrieval, and every result keeps its source URL and date. ----
const UA = { 'User-Agent': 'ai-platform-school-project/1.0 (student demo)' };

// Intros for the first results, then the full article body for the best one: depth questions
// ("water on Mars") need sections the intro never mentions.
async function wikiFull(pageid, lang) {
  try {
    const u = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&origin=*&pageids=` + pageid;
    const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) })).json();
    const pg = Object.values(j?.query?.pages || {})[0];
    return pg?.extract ? pg.extract.slice(0, 14000) : '';
  } catch { return ''; }
}
async function wikiSearch(q, lang = 'ar') {
  const u = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=3000&format=json&origin=*&gsrsearch=` + encodeURIComponent(q);
  const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(9000) })).json();
  const pages = Object.values(j?.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => p.extract);
  if (pages[0]) { const full = await wikiFull(pages[0].pageid, lang); if (full.length > pages[0].extract.length) pages[0].extract = full; }
  return pages.map(p => ({
    src: 'wikipedia', ext_id: `${lang}:${p.pageid}`, title: p.title, url: p.fullurl,
    published: null, reliability: RELIABILITY.wikipedia, lang, text: p.extract,
  }));
}

async function arxivSearch(q) {
  const u = 'https://export.arxiv.org/api/query?search_query=' + encodeURIComponent('all:' + q) + '&start=0&max_results=4&sortBy=relevance';
  const xml = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) })).text();
  const out = [];
  for (const block of xml.split('<entry>').slice(1)) {
    const g = tag => (block.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>')) || [])[1] || '';
    const id = g('id').trim();
    const title = g('title').replace(/\s+/g, ' ').trim();
    const summary = g('summary').replace(/\s+/g, ' ').trim();
    const pub = (g('published') || '').slice(0, 10) || null;
    if (!id || !title || !summary) continue;
    out.push({ src: 'arxiv', ext_id: id.split('/abs/').pop(), title, url: id, published: pub, reliability: RELIABILITY.arxiv, lang: 'en', text: summary });
  }
  return out;
}

async function store(doc) {
  const parts = chunk(doc.text);
  if (!parts.length) return { skipped: true };
  const embs = await embed(parts);
  const r = await rpc('kb_add', {
    p_src: doc.src, p_ext: doc.ext_id, p_title: doc.title.slice(0, 300), p_url: doc.url || '',
    p_published: doc.published || null, p_rel: doc.reliability || RELIABILITY[doc.src] || 3,
    p_lang: doc.lang || '', p_chunks: parts, p_embs: embs.map(e => '[' + e.join(',') + ']'),
  });
  if (!r.ok) throw new Error('store-failed:' + r.s);
  return { doc_id: r.v, chunks: parts.length };
}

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
    if (action === 'ingest') {
      const q = String(b.q || '').trim().slice(0, 200);
      const src = String(b.src || 'wikipedia');
      if (!q) return res.status(400).json({ error: 'اكتب موضوع الإدخال' });
      let docs = [];
      if (src === 'wikipedia') docs = [...await wikiSearch(q, 'ar'), ...await wikiSearch(q, 'en')];
      else if (src === 'arxiv') docs = await arxivSearch(q);
      else return res.status(400).json({ error: 'مصدر غير مدعوم' });
      const saved = [];
      for (const d of docs.slice(0, 5)) {
        try { const r = await store(d); saved.push({ title: d.title, src: d.src, url: d.url, ...r }); }
        catch (e) { saved.push({ title: d.title, error: String(e.message).slice(0, 80) }); }
      }
      return res.json({ ok: true, found: docs.length, saved });
    }
    return res.status(400).json({ error: 'action غير معروف' });
  } catch (e) {
    return res.status(503).json({ ok: false, error: String(e.message || e).slice(0, 160) });
  }
}
