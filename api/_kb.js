// Knowledge engine core: free/open sources -> chunks -> Cloudflare bge-m3 embeddings -> Supabase pgvector.
// Shared by /api/kb (explicit actions) and /api/chat (answers grounded in retrieved evidence).
const CF_ACC = process.env.CF_ACCOUNT_ID || '2580262a2e97430cf79e488dbb0d6f77';
const CF_KEY = process.env.CF_API_TOKEN || '';
const CF_EMB_URL = `https://api.cloudflare.com/client/v4/accounts/${CF_ACC}/ai/run/@cf/baai/bge-m3`;
const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
const DIMS = 1024;

// Reliability labels, kept in one place: 1 official/government, 2 peer-reviewed, 3 university/reference, 4 reputable press, 5 unverified.
export const RELIABILITY = { wikidata: 3, wikipedia: 3, arxiv: 2, openalex: 2, crossref: 2, pubmed: 2, nasa: 1 };

export async function embed(texts) {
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

export function chunk(text, size = 900) {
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

export const rpc = (fn, body, headers = {}) => fetch(SB_URL + '/rest/v1/rpc/' + fn, {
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
  const u = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=3&prop=extracts|info|langlinks&lllang=en&lllimit=1&inprop=url&exintro=1&explaintext=1&format=json&origin=*&gsrsearch=` + encodeURIComponent(q);
  const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(9000) })).json();
  const pages = Object.values(j?.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => p.extract);
  if (pages[0]) { const full = await wikiFull(pages[0].pageid, lang); if (full.length > pages[0].extract.length) pages[0].extract = full; }
  // Last revision date, fetched per page (the API refuses rvlimit together with a generator).
  await Promise.all(pages.map(async p => {
    try {
      const ru = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=timestamp&rvlimit=1&format=json&origin=*&titles=` + encodeURIComponent(p.title);
      const rj = await (await fetch(ru, { headers: UA, signal: AbortSignal.timeout(6000) })).json();
      const pg = Object.values(rj?.query?.pages || {})[0];
      p.revdate = (pg?.revisions?.[0]?.timestamp || '').slice(0, 10) || null;
    } catch {}
  }));
  return pages.map(p => ({
    src: 'wikipedia', ext_id: `${lang}:${p.pageid}`, title: p.title, url: p.fullurl,
    // Wikipedia has no publish date; the last revision date is the honest "as of" marker.
    published: p.revdate || null,
    en: p.langlinks?.[0]?.['*'] || null,
    reliability: RELIABILITY.wikipedia, lang, text: p.extract,
  }));
}

async function arxivSearch(q, fresh = false) {
  const sort = fresh ? 'sortBy=submittedDate&sortOrder=descending' : 'sortBy=relevance';
  const u = 'https://export.arxiv.org/api/query?search_query=' + encodeURIComponent('all:' + q) + '&start=0&max_results=4&' + sort;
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

export async function store(doc) {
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


const norm = w => String(w).replace(/[\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^(وال|بال|كال|فال|لل|ال|و)(?=.{3,})/, '').toLowerCase();
const terms = q => String(q).replace(/[؟?!.,،:؛"'()]/g, ' ').split(/\s+/).filter(w => w.length >= 3).map(norm);
// Drop results that share no word with the question: "المريخ" must not pull a football club
// unless it is the only thing found.
function keepRelevant(q, docs, titleOnly = false) {
  const ts = terms(q); if (!ts.length || docs.length < 2) return docs;
  const hit = d => { const hay = norm(d.title) + (titleOnly ? '' : ' ' + norm((d.text || '').slice(0, 400))); return ts.some(t => hay.includes(t)); };
  const good = docs.filter(hit);
  return good.length ? good : docs.slice(0, 1);
}

export async function kbSearch(q, k = 8) {
  try {
    const [e] = await embed([q]);
    const r = await rpc('kb_search', { p_emb: '[' + e.join(',') + ']', p_q: q, p_k: Math.min(k, 20) });
    if (!r.ok) return [];
    return (r.v || []).map(h => ({ ...h, date: h.published }));
  } catch { return []; }
}

// Ingest on demand: Wikipedia (Arabic + English) first, arXiv for science-heavy questions.
export async function kbIngest(q, src = 'wikipedia', opts = {}) {
  // arXiv is English-only, so an Arabic question is mapped to its English topic through
  // the Wikipedia interlanguage link instead of sending Arabic into an English index.
  let enQ = q;
  if (src === 'arxiv') {
    try { const ar = await wikiSearch(q, 'ar'); enQ = ar[0]?.en || ar[0]?.title || q; } catch {}
  }
  const docs = src === 'arxiv' ? await arxivSearch(enQ, !!opts.fresh) : [...await wikiSearch(q, 'ar'), ...await wikiSearch(q, 'en')];
  const keep = keepRelevant(src === 'arxiv' ? enQ : q, docs, src === 'arxiv');
  const saved = [];
  for (const d of keep.slice(0, 4)) {
    try { saved.push({ title: d.title, ...(await store(d)) }); } catch (e) { saved.push({ title: d.title, error: String(e.message).slice(0, 60) }); }
  }
  return { found: docs.length, kept: keep.length, saved };
}

// The English name of an Arabic topic, taken from Wikipedia's interlanguage link. Used so an
// Arabic "latest research about X" question can search an English-only index like arXiv.
export async function englishTopic(q) {
  try { const ar = await wikiSearch(q, 'ar'); return ar[0]?.en || ar[0]?.title || ''; } catch { return ''; }
}
