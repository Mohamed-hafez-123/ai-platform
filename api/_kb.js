// Knowledge engine core: free/open sources -> chunks -> Cloudflare bge-m3 embeddings -> Supabase pgvector.
// Shared by /api/kb (explicit actions) and /api/chat (answers grounded in retrieved evidence).
const CF_ACC = process.env.CF_ACCOUNT_ID || '2580262a2e97430cf79e488dbb0d6f77';
const CF_KEY = process.env.CF_API_TOKEN || '';
const CF_EMB_URL = `https://api.cloudflare.com/client/v4/accounts/${CF_ACC}/ai/run/@cf/baai/bge-m3`;
const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
const DIMS = 1024;

// Reliability labels, kept in one place: 1 official/government, 2 peer-reviewed, 3 university/reference, 4 reputable press, 5 unverified.
export const RELIABILITY = { wikidata: 3, wikipedia: 3, wikibooks: 3, arxiv: 2, openalex: 2, crossref: 2, pubmed: 2, doaj: 2, nasa: 1, rss: 4 };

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
  // Word-by-word abstract search beats the loose "all:" field, which matches unrelated papers.
  const words = String(q).replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter(w => w.length > 2).slice(0, 4);
  const query = words.length ? words.map(w => 'abs:"' + w + '"').join(' AND ') : 'all:' + q;
  const u = 'https://export.arxiv.org/api/query?search_query=' + encodeURIComponent(query) + '&start=0&max_results=4&' + sort;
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

// ---- News: four public RSS feeds, no keys, no scraping. Cached for ten minutes so a burst of
// questions does not hammer the publishers, and a feed that is down is simply skipped. ----
const FEEDS = [
  { u: 'https://feeds.bbci.co.uk/arabic/rss.xml', lang: 'ar', name: 'BBC عربي' },
  { u: 'https://rss.dw.com/rdf/rss-ar-all', lang: 'ar', name: 'DW عربية' },
  { u: 'https://feeds.bbci.co.uk/news/world/rss.xml', lang: 'en', name: 'BBC News' },
  { u: 'https://www.theguardian.com/world/rss', lang: 'en', name: 'The Guardian' },
  // مصادر متخصصة: الفيدات العامة فوق عمرها ما كان فيها عنوان فيه «ذكاء اصطناعي»، فسؤال الأخبار
  // المتخصص كان بيرجع صفر لينكات. دول بحث جوجل نيوز (مجاني) + تيك كرانش.
  { u: 'https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%B0%D9%83%D8%A7%D8%A1+%D8%A7%D9%84%D8%A7%D8%B5%D8%B7%D9%86%D8%A7%D8%B9%D9%8A&hl=ar&gl=EG&ceid=EG:ar', lang: 'ar', name: 'جوجل نيوز — ذكاء اصطناعي' },
  { u: 'https://news.google.com/rss/search?q=artificial+intelligence&hl=en-US&gl=US&ceid=US:en', lang: 'en', name: 'Google News — AI' },
  { u: 'https://techcrunch.com/category/artificial-intelligence/feed/', lang: 'en', name: 'TechCrunch AI' },
];
const FEED_TTL = 600000;
const FEED_CACHE = new Map();
const plain = s => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

async function feedItems(f) {
  const c = FEED_CACHE.get(f.u);
  if (c && Date.now() - c.at < FEED_TTL) return c.items;
  try {
    const rr = await fetch(f.u, { headers: UA, signal: AbortSignal.timeout(9000) });
    const xml = await rr.text();
    try { globalThis.__feedDiag = (globalThis.__feedDiag ? globalThis.__feedDiag + '|' : '') + f.name + ':' + rr.status + ':' + xml.length; } catch (e0) {}
    const items = [];
    for (const b of xml.split(/<item[\s>]|<entry[\s>]/).slice(1)) {
      const g = t => plain((b.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')) || [])[1] || '');
      const title = g('title');
      let url = g('link');
      if (!/^https?:/.test(url)) { const m = b.match(/<link[^>]*href="([^"]+)"/); url = m ? m[1] : ''; }
      const desc = g('description') || g('summary') || g('content:encoded');
      const raw = g('pubDate') || g('published') || g('updated') || g('dc:date');
      const dt = raw ? new Date(raw) : null;
      if (!title || !/^https?:/.test(url)) continue;
      items.push({
        src: 'rss', ext_id: f.u + '|' + url, title, url,
        published: dt && !isNaN(dt) ? dt.toISOString().slice(0, 10) : null,
        reliability: RELIABILITY.rss, lang: f.lang, feed: f.name,
        text: (title + '. ' + desc).slice(0, 1200),
      });
    }
    FEED_CACHE.set(f.u, { at: Date.now(), items });
    return items;
  } catch { FEED_CACHE.set(f.u, { at: Date.now(), items: [] }); return []; }
}

// Headlines about the question, newest first. A dead feed contributes nothing and nothing else
// notices: the caller still gets whatever the other feeds returned.
export async function newsSearch(q, enQ = '') {
  const all = (await Promise.all(FEEDS.map(feedItems))).flat();
  if (!all.length) return [];
  // A headline counts as news about the question only when its TITLE carries at least two of the
  // question's terms: a story that merely mentions "intelligence" is not an AI story.
  const want = [q, enQ].filter(Boolean);
  // كلمات عامة مالهاش أي دلالة على الموضوع. من غير الإنجليزي هنا، عنوان زي «What a Year …
  // About the Art of Military Planning» كان بيعدّي على سؤال عن Node.js لمجرد إن فيه «what» و«the».
  const GEN = new Set(['اخبار', 'انباء', 'اخر', 'جديد', 'حديث', 'news', 'latest', 'newest', 'recent', 'today', 'headlines',
    'the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'with', 'is', 'are', 'was', 'were', 'be', 'been', 'what',
    'which', 'who', 'whom', 'whose', 'how', 'when', 'where', 'why', 'does', 'do', 'did', 'from', 'at', 'by', 'as', 'it', 'its',
    'this', 'that', 'these', 'those', 'about', 'into', 'than', 'then', 'there', 'their', 'you', 'your', 'can', 'could',
    'should', 'would', 'will', 'shall', 'may', 'might', 'must', 'not', 'no', 'yes', 'also', 'most', 'more', 'best', 'top',
    'good', 'great', 'any', 'all', 'some', 'just', 'only', 'very', 'much', 'many', 'one', 'two', 'get', 'got', 'use',
    'using', 'used', 'make', 'made', 'new', 'need', 'want', 'know', 'tell', 'me', 'my', 'we', 'our', 'us']);
  const score = d => Math.max(0, ...want.map(w => {
    const ts = terms(w).filter(t => !GEN.has(t)); if (!ts.length) return 0;
    const hay = norm(d.title);
    const hits = ts.filter(t => hay.includes(t)).length;
    return hits >= Math.min(2, ts.length) ? hits : 0;
  }));
  const pick = all.map(d => ({ d, s: score(d) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.d);
  pick.sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  return pick.slice(0, 6);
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
// كلمات مالهاش دلالة على الموضوع. لازم تتشال هنا، مش في مكان واحد بس: keepRelevant وnewsSearch
// وكل حاجة بتستخدم terms كانت بتعتبر «the» و«what» صلة، فأي خبر إنجليزي كان بيعدي على أي سؤال.
const STOPW = new Set(['اخبار', 'انباء', 'اخر', 'جديد', 'حديث', 'معلومات', 'اصدار', 'افضل',
  'news', 'latest', 'newest', 'recent', 'today', 'headlines', 'version', 'the', 'a', 'an', 'of', 'to', 'in', 'on',
  'for', 'and', 'or', 'with', 'is', 'are', 'was', 'were', 'be', 'been', 'what', 'which', 'who', 'whom', 'whose',
  'how', 'when', 'where', 'why', 'does', 'do', 'did', 'from', 'at', 'by', 'as', 'it', 'its', 'this', 'that',
  'these', 'those', 'about', 'into', 'than', 'then', 'there', 'their', 'you', 'your', 'can', 'could', 'should',
  'would', 'will', 'shall', 'may', 'might', 'must', 'not', 'no', 'yes', 'also', 'most', 'more', 'best', 'top',
  'good', 'great', 'any', 'all', 'some', 'just', 'only', 'very', 'much', 'many', 'one', 'two', 'get', 'got',
  'use', 'using', 'used', 'make', 'made', 'new', 'need', 'want', 'know', 'tell', 'me', 'my', 'we', 'our', 'us']);
const terms = q => String(q).replace(/[؟?!.,،:؛"'()]/g, ' ').split(/\s+/).filter(w => w.length >= 3).map(norm).filter(t => !STOPW.has(t));
// Drop results that share no word with the question: "المريخ" must not pull a football club
// unless it is the only thing found.
export function keepRelevant(q, docs, titleOnly = false) {
  const ts = terms(q); if (!ts.length) return docs;
  // Academic titles must contain every term; encyclopedic results only need one (they are long).
  const hit = d => { const hay = norm(d.title) + (titleOnly ? '' : ' ' + norm((d.text || d.body || '').slice(0, 400))); return titleOnly ? ts.every(t => hay.includes(t)) : ts.some(t => hay.includes(t)); };
  const good = docs.filter(hit);
  return good.length ? good : [];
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
const INGEST_CACHE = new Map(); // same source + same question within 15 min must not hit the API twice
export async function kbIngest(q, src = 'wikipedia', opts = {}) {
  const ck = src + '|' + norm(String(q)).trim() + (opts.fresh ? '|fresh' : '');
  const hit = INGEST_CACHE.get(ck);
  if (hit && Date.now() - hit.at < 900000) return { ...hit.out, cached: true };
  // arXiv is English-only, so an Arabic question is mapped to its English topic through
  // the Wikipedia interlanguage link instead of sending Arabic into an English index.
  let enQ = q;
  // Every source except Wikipedia is an English index, so an Arabic question is mapped to its
  // English topic name through Wikipedia's interlanguage link before searching.
  if (src !== 'wikipedia' && /[\u0600-\u06ff]/.test(q)) {
    try { enQ = (await englishTopic(q)) || q; } catch {}
  }
  let docs;
  if (src === 'arxiv') docs = await arxivSearch(enQ, !!opts.fresh);
  else if (src === 'news') docs = await newsSearch(q, enQ);
  else if (SOURCE_FN[src]) docs = await SOURCE_FN[src](enQ);
  else docs = [...await wikiSearch(q, 'ar'), ...await wikiSearch(q, 'en')];
  const keep = keepRelevant(src === 'arxiv' ? enQ : q, docs, src === 'arxiv');
  const saved = [];
  for (const d of keep.slice(0, 4)) {
    try { saved.push({ title: d.title, ...(await store(d)) }); } catch (e) { saved.push({ title: d.title, error: String(e.message).slice(0, 60) }); }
  }
  const out = { found: docs.length, kept: keep.length, saved };
  INGEST_CACHE.set(ck, { at: Date.now(), out });
  return out;
}

// The English name of an Arabic topic, taken from Wikipedia's interlanguage link. Used so an
// Arabic "latest research about X" question can search an English-only index like arXiv.
const EN_CACHE = new Map();
export async function englishTopic(q) {
  const key = norm(String(q)).trim();
  if (EN_CACHE.has(key)) return EN_CACHE.get(key);
  try {
    // اسم لاتيني جوه السؤال (Node.js، Python، ChatGPT) هو أدق اسم إنجليزي، ومش محتاجين
    // نسأل ويكيبيديا عنه أصلاً — السؤال اللي فيه اسم منتج مايتحولش لموضوع تاني.
    const lat = (String(q).match(/[A-Za-z][A-Za-z0-9.+#_-]{2,}/g) || [])
      .map(x => x.replace(/[.+#_-]+$/, ''))
      .filter(x => !/^(the|and|for|with|what|latest|news|new|how|why|version)$/i.test(x));
    if (lat.length) { const v = lat.sort((a, b) => b.length - a.length)[0]; EN_CACHE.set(key, v); return v; }
    const ar = await wikiSearch(q, 'ar');
    const want = norm(q).trim();
    const exact = ar.find(p => norm(p.title).trim() === want) || ar[0];
    if (!exact) { EN_CACHE.set(key, ''); return ''; }
    // نتيجة ويكيبيديا لازم تكون فعلاً عن نفس الموضوع. قبل كده كان بياخد أول نتيجة على طول:
    // «أحدث إصدار من Node.js» رجّع اسم موضوع تاني خالص، والبحث بعده جاب ورقة مالهاش علاقة،
    // و«عاصمة أستراليا إيه؟» رجّع «ألعاب نارية». مفيش كلمة مشتركة = مفيش اسم إنجليزي.
    const qt = terms(q), tt = terms(exact.title);
    const shared = tt.some(w => qt.includes(w));
    const v = shared ? (exact.en || exact.title || '') : '';
    EN_CACHE.set(key, v);
    return v;
  } catch { return ''; }
}

// ---- Wider free sources. Each one is keyless and public; none of them is trusted blindly:
// every result keeps its own URL, date and reliability rank. Only short excerpts are stored. ----
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

async function openalexSearch(q) {
  const u = 'https://api.openalex.org/works?per_page=4&search=' + encodeURIComponent(q) + '&mailto=school-project@example.com';
  const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) })).json();
  return (j?.results || []).map(w => {
    let text = '';
    const inv = w.abstract_inverted_index;
    if (inv) { const arr = []; for (const [word, pos] of Object.entries(inv)) for (const i of pos) arr[i] = word; text = arr.filter(Boolean).join(' '); }
    const authors = (w.authorships || []).slice(0, 3).map(a => a.author?.display_name).filter(Boolean).join('، ');
    return {
      src: 'openalex', ext_id: (w.id || '').split('/').pop() || String(w.title), title: strip(w.title) || 'بدون عنوان',
      url: w.doi ? 'https://doi.org/' + String(w.doi).replace(/^https?:\/\/doi.org\//, '') : (w.id || ''),
      published: w.publication_date || null, reliability: RELIABILITY.openalex, lang: 'en',
      text: (text ? text + ' ' : '') + (authors ? 'المؤلفون: ' + authors : ''),
    };
  }).filter(d => d.title && d.text);
}

async function crossrefSearch(q) {
  const u = 'https://api.crossref.org/works?rows=4&query=' + encodeURIComponent(q) + '&select=DOI,title,issued,abstract,author';
  const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) })).json();
  return (j?.message?.items || []).map(w => {
    const dp = w.issued?.['date-parts']?.[0] || [];
    const date = dp[0] ? [dp[0], String(dp[1] || 1).padStart(2, '0'), String(dp[2] || 1).padStart(2, '0')].join('-') : null;
    const authors = (w.author || []).slice(0, 3).map(a => [a.given, a.family].filter(Boolean).join(' ')).join('، ');
    const abs = strip(w.abstract || '');
    return {
      src: 'crossref', ext_id: w.DOI || strip(w.title?.[0]) || '', title: strip((w.title || [])[0]) || 'بدون عنوان',
      url: w.DOI ? 'https://doi.org/' + w.DOI : '', published: date, reliability: RELIABILITY.crossref, lang: 'en',
      text: (abs ? abs + ' ' : '') + (authors ? 'المؤلفون: ' + authors : ''),
    };
  }).filter(d => d.title && d.ext_id && d.text);
}

async function europePmcSearch(q) {
  const u = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=4&resultType=core&query=' + encodeURIComponent(q);
  const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) })).json();
  return (j?.resultList?.result || []).map(r => ({
    src: 'pubmed', ext_id: r.pmid || r.id || r.doi || '', title: strip(r.title) || 'بدون عنوان',
    url: r.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + r.pmid + '/' : (r.doi ? 'https://doi.org/' + r.doi : ''),
    published: (r.firstPublicationDate || '').slice(0, 10) || null, reliability: RELIABILITY.pubmed, lang: 'en',
    text: strip(r.abstractText || r.title || ''),
  })).filter(d => d.title && d.ext_id && d.text);
}

async function nasaSearch(q) {
  const u = 'https://images-api.nasa.gov/search?media_type=image&q=' + encodeURIComponent(q);
  const j = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) })).json();
  return ((j?.collection?.items) || []).slice(0, 4).map(it => {
    const d = it.data?.[0] || {};
    return {
      src: 'nasa', ext_id: d.nasa_id || d.title, title: strip(d.title) || 'بدون عنوان',
      url: d.nasa_id ? 'https://images.nasa.gov/details/' + d.nasa_id : '', published: (d.date_created || '').slice(0, 10) || null,
      reliability: RELIABILITY.nasa, lang: 'en', text: strip([d.title, d.description].filter(Boolean).join('. ')),
    };
  }).filter(d => d.title && d.text);
}

const wdJSON = async (url, ms = 9000) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(url, { headers: { ...UA, Accept: 'application/json' }, signal: AbortSignal.timeout(ms) });
    const t = await r.text();
    if (r.ok && t.trim().startsWith('{')) return JSON.parse(t);
    if (r.status === 429 && attempt === 0) { await new Promise(ok => setTimeout(ok, 800)); continue; }
    throw new Error('wikidata-' + r.status + ':' + t.slice(0, 40).replace(/\s+/g, ' '));
  }
  return {};
};
async function wikidataSearch(q) {
  const su = 'https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&limit=3&language=ar&uselang=ar&search=' + encodeURIComponent(q);
  const sj = await wdJSON(su);
  const ids = (sj?.search || []).map(x => x.id).slice(0, 2);
  if (!ids.length) return [];
  const eu = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|descriptions|claims|sitelinks&languages=ar|en&sitefilter=enwiki&ids=' + ids.join('|');
  const ej = await wdJSON(eu, 10000);
  const out = [];
  for (const [qid, e] of Object.entries(ej?.entities || {})) {
    const label = e.labels?.ar?.value || e.labels?.en?.value || qid;
    const desc = e.descriptions?.ar?.value || e.descriptions?.en?.value || '';
    const p31 = (e.claims?.P31 || []).map(c => c.mainsnak?.datavalue?.value?.id).filter(Boolean).slice(0, 3);
    let kinds = [];
    if (p31.length) {
      const ku = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=ar|en&ids=' + p31.join('|');
      const kj = await wdJSON(ku, 8000).catch(() => ({}));
      kinds = Object.values(kj?.entities || {}).map(x => x.labels?.ar?.value || x.labels?.en?.value).filter(Boolean);
    }
    const link = e.sitelinks?.enwiki?.title;
    out.push({
      src: 'wikidata', ext_id: qid, title: label, url: 'https://www.wikidata.org/wiki/' + qid,
      published: null, reliability: RELIABILITY.wikidata, lang: 'ar',
      text: [desc, kinds.length ? 'نوعه: ' + kinds.join('، ') : '', link ? 'مقالة ويكيبيديا الإنجليزية: ' + link : ''].filter(Boolean).join('. '),
    });
  }
  return out.filter(d => d.text);
}

// Open textbooks (Wikibooks, CC BY-SA): search first, then pull the plain-text page body.
async function wikibooksSearch(q) {
  const one = async (lang) => {
    const su = `https://${lang}.wikibooks.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&format=json`;
    const sj = await (await fetch(su, { headers: { ...UA, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) })).json();
    const titles = (sj?.query?.search || []).map(x => x.title).slice(0, 2);
    if (!titles.length) return [];
    const eu = `https://${lang}.wikibooks.org/w/api.php?action=query&prop=extracts&explaintext=1&exlimit=2&format=json&titles=${encodeURIComponent(titles.join('|'))}`;
    const ej = await (await fetch(eu, { headers: { ...UA, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) })).json();
    return Object.values(ej?.query?.pages || {}).map(p => ({
      src: 'wikibooks', ext_id: lang + ':' + p.pageid, title: strip(p.title) || 'بدون عنوان',
      url: 'https://' + lang + '.wikibooks.org/wiki/' + encodeURIComponent(String(p.title || '').replace(/ /g, '_')),
      published: null, reliability: RELIABILITY.wikibooks, lang,
      text: strip(p.extract || '').slice(0, 6000),
    })).filter(d => d.title && d.text && d.text.length > 150);
  };
  const [ar, en] = await Promise.all([one('ar').catch(() => []), one('en').catch(() => [])]);
  return [...ar, ...en];
}

// DOAJ: open-access journal articles, metadata plus abstracts, no key needed.
async function doajSearch(q) {
  const u = 'https://doaj.org/api/search/articles/' + encodeURIComponent(q) + '?pageSize=4';
  const j = await (await fetch(u, { headers: { ...UA, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) })).json();
  return (j?.results || []).map(r => {
    const b = r.bibjson || {};
    const doi = (b.identifier || []).find(x => String(x.type).toLowerCase() === 'doi')?.id || '';
    const year = b.year ? String(b.year).slice(0, 4) : '';
    return {
      src: 'doaj', ext_id: doi || strip(b.title), title: strip(b.title) || 'بدون عنوان',
      url: doi ? 'https://doi.org/' + doi : '', published: year ? year + '-01-01' : null,
      reliability: RELIABILITY.doaj, lang: (b.language || []).some(x => /^ar/i.test(x)) ? 'ar' : 'en',
      text: strip([b.title, b.abstract, b.journal && b.journal.title].filter(Boolean).join('. ')),
    };
  }).filter(d => d.title && d.ext_id && d.text);
}

const SOURCE_FN = { openalex: openalexSearch, crossref: crossrefSearch, pubmed: europePmcSearch, nasa: nasaSearch, wikidata: wikidataSearch, wikibooks: wikibooksSearch, doaj: doajSearch };
export const SOURCE_NAMES = ['wikipedia', 'arxiv', 'news', 'wikidata', 'openalex', 'crossref', 'pubmed', 'nasa', 'wikibooks', 'doaj'];

// ---- تقطيع كود لشرائح للمعرفة (RAG) ----
// التقطيع على حدود الدوال/الكلاسات: كل شريحة تبقى قطعة مفهومة، مش نص مقطوع في نص سطر.
// السقف ٩٠٠ حرف بتداخل ١٢٠، وكل شريحة معاها اسم الملف والرمز عشان الاقتباس يبقى «main.js › run()».
export function chunkCode(text, path, size = 900, overlap = 120) {
  const src = String(text || '');
  if (!src.trim()) return [];
  const ext = (String(path || '').split('.').pop() || '').toLowerCase();
  const lines = src.split('\n');
  const blocks = [];
  // التقطيع بالدالة/الكلاس للغات اللي فيها أقواس بس. HTML/CSS/نصوص: الملف كله نافذة واحدة،
  // وإلا كل سطر يطلع شريحة لوحده (ملف نصي ١٨٠٠ حرف طلع ٣٠٠ شريحة في الاختبار).
  const BRACED = ['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'java', 'c', 'h', 'cpp', 'cc', 'hpp', 'cs', 'go', 'rs', 'php', 'kt', 'swift'];
  if (BRACED.indexOf(ext) < 0 && ext !== 'py') {
    blocks.push({ lines: lines, symbol: '' });
  } else if (ext === 'py') {
    let cur = [], sym = '';
    for (const ln of lines) {
      const m = ln.match(/^(?:async\s+)?(?:def|class)\s+([A-Za-z_]\w*)/);
      if (m && cur.some(l => l.trim())) { blocks.push({ lines: cur, symbol: sym }); cur = []; sym = ''; }
      if (m && !sym) sym = m[1];
      cur.push(ln);
    }
    if (cur.some(l => l.trim())) blocks.push({ lines: cur, symbol: sym });
  } else {
    let depth = 0, cur = [], sym = '';
    for (const ln of lines) {
      if (!cur.length) {
        const m = ln.match(/(?:function\s+|class\s+|const\s+|let\s+|var\s+|interface\s+|type\s+)([A-Za-z_$][\w$]*)/);
        if (m) sym = m[1];
      }
      cur.push(ln);
      for (const ch of ln) { if (ch === '{') depth++; else if (ch === '}') depth--; }
      if (depth <= 0 && ln.trim() !== '') { blocks.push({ lines: cur, symbol: sym }); cur = []; sym = ''; depth = 0; }
    }
    if (cur.some(l => l.trim())) blocks.push({ lines: cur, symbol: sym });
  }
  const out = [];
  blocks.forEach(function (b) {
    const body = b.lines.join('\n');
    if (!body.trim()) return;
    if (body.length <= size) { out.push({ text: body, symbol: b.symbol || '' }); return; }
    let i = 0;
    while (i < body.length) {
      let end = Math.min(body.length, i + size);
      if (end < body.length) {
        const nl = body.lastIndexOf('\n', end);
        if (nl > i + Math.floor(size / 2)) end = nl;
      }
      out.push({ text: body.slice(i, end), symbol: b.symbol || '' });
      if (end >= body.length) break;
      i = Math.max(i + 1, end - overlap);
    }
  });
  return out.map(function (c, i) { return { text: c.text, symbol: c.symbol, ix: i, path: String(path || '') }; });
}
