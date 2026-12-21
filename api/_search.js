// Library, not an endpoint: the leading underscore keeps Vercel from serving it as a function.
// Retrieval for the agent's search step.
// Measured problem: a full Arabic sentence retrieves junk from Wikipedia (the solar/wind goal
// returned "مقياس الإشعاع السماوي" and "عنفة رياح"), and a page about another country ranked
// first for an Egypt question. So: build short entity queries (country-qualified when the goal
// names a place), then score every page against the topic keywords, the named place, and
// other countries, and treat a place name alone as not relevant.

const STOP = /^(عن|في|من|على|و|أو|او|ثم|مع|إلى|الى|هو|هي|ما|ماذا|كيف|لماذا|أحدث|احدث|أفضل|افضل|معلومات|مميزات|عيوب|مزايا|وعيوب|بين|نقاط|ومميزاتها|وعيوبها|مميزاتها|عيوبها|ابحث|بحث|تقرير|ملخص|لخص|اكتب|اكتبلي|شرح|اشرح|اشرحلي|اشرحلى|فسر|احكيلي|عرفني|علمني|قولي|قولى|هات|اديني|إديني|عايز|عاوز|فولي|وريني|حول|خلال|كوكب|the|of|and|about|pros|cons|advantages|disadvantages|what|how|why)$/i;
// كلمات بتوصف نوع الطلب مش الموضوع: «فوائد» و«علاج» مش موضوع بحد ذاتها، فمطابقتها لوحدها
// مش دليل صلة (المقاس: «فوائد الصيام» طلّعت كتاب «مجمع الزوائد ومنبع الفوائد»).
// كلمات القالب: بتتكرر في عناوين كل الصفحات اللي من نفس النوع («رئيس وزراء X»، «ملك Y»).
// لو الصفحة طابقت القالب بس ومطابقتش أي كلمة بتحدد الموضوع، يبقى مش مصدر للسؤال:
// «رئيس وزراء إيطاليا» كانت بترجع مصادر «رئيس وزراء إسرائيل/ميانمار/العراق».
const TEMPLATE_WORD = new Set(['رئيس','رئيسه','رئاسه','زراء','وزراء','وزير','وزاره','عاصمه','ملك','ملكه','حاكم','امير','شيخ','سفير','مدينه','دوله','بلد','لاعب','فريق','منتخب','شركه','مؤسس','مؤسسه']);
const GENERIC_TOPIC = new Set(['فوائد','اهميه','معلومات','اسباب','علاج','طرق','انواع','تعريف','امثله','مميزات','عيوب']);
const JUNK = /^(العلم في|\d{4}|\d{4} في|.* في العلوم$)/;
const PLACES = {
  'مصر': ['مصر', 'egypt'], 'السعودية': ['السعودية', 'saudi'], 'الإمارات': ['الإمارات', 'uae', 'emirates'],
  'المغرب': ['المغرب', 'morocco'], 'الجزائر': ['الجزائر', 'algeria'], 'تونس': ['تونس', 'tunisia'],
  'الأردن': ['الأردن', 'jordan'], 'العراق': ['العراق', 'iraq'], 'الكويت': ['الكويت', 'kuwait'],
  'قطر': ['قطر', 'qatar'], 'لبنان': ['لبنان', 'lebanon'], 'ليبيا': ['ليبيا', 'libya'],
  'السودان': ['السودان', 'sudan'], 'اليمن': ['اليمن', 'yemen'], 'فلسطين': ['فلسطين', 'palestine'],
  'سوريا': ['سوريا', 'syria'], 'البحرين': ['البحرين', 'bahrain'], 'عمان': ['عُمان', 'oman'],
  'تركيا': ['تركيا', 'turkey'], 'أمريكا': ['أمريكا', 'united states', 'usa'], 'بريطانيا': ['بريطانيا', 'britain'],
  'فرنسا': ['فرنسا', 'france'], 'ألمانيا': ['ألمانيا', 'germany'], 'اليابان': ['اليابان', 'japan'], 'الصين': ['الصين', 'china'],
};
const clean = w => w.replace(/[^\p{L}\p{N}-]/gu, '');
// Arabic attaches "and" to the next word: "وطاقة الرياح" must search as "طاقة الرياح".
const deWaw = w => (w.length > 4 && w[0] === 'و' && /[\u0621-\u064A]/.test(w[1] || '')) ? w.slice(1) : w;

export function topicWords(goal, raw) {
  return (raw + ' ' + goal).split(/\s+/).map(w => deWaw(clean(w))).filter(w => w.length >= 3 && !STOP.test(w));
}

export function placesIn(goal) {
  return Object.keys(PLACES).filter(p => goal.includes(p));
}

// Short queries only: entity pairs first, each one qualified with the place the goal names.
export function buildQueries(words, places, gen, latin) {
  const pairs = [];
  for (let i = 0; i < Math.min(words.length - 1, 4); i++) pairs.push(words[i] + ' ' + words[i + 1]);
  const det = [];
  for (const p of places) for (const pr of pairs.slice(0, 3)) det.push(pr + ' في ' + p);
  det.push(...pairs.slice(0, 2));
  for (const p of places) for (const w of words.slice(0, 2)) det.push(w + ' في ' + p);
  det.push(words.slice(0, 3).join(' '));
  const out = [];
  for (const cand of [...gen, latin, ...det, words.slice(0, 4).join(' '), words.slice(0, 2).join(' ')]) {
    const c = String(cand || '').trim();
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

// مطابقة عربية: الصفحة مكتوبة «أينشتاين» والسؤال «اينشتاين»، و«طاقة شمسية» مقابل «الطاقة الشمسية».
// من غير التطبيع ده الصفحة الصح بتتحسب صفر وتتشال. التطبيع للمطابقة بس — الاستعلام نفسه بيتبعت زي ما هو.
const normAr = (t) => String(t || '')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
  .replace(/\u0649/g, '\u064A')
  .replace(/\u0629/g, '\u0647')
  .toLowerCase();
// «ال» في أول الكلمة: بنقارن الجذر من غيرها عشان «الطاقة» تلاقي «طاقة».
const normKey = (k) => { const n = normAr(k); return (n.length > 4 && n.startsWith('\u0627\u0644')) ? n.slice(2) : n; };

// جذر خفيف: «فيثاغورث» في السؤال و«فيثاغورس» في عنوان الصفحة — اختلاف حرف أخير في النقل الحرفي.
// للمطابقة بس: كلمة ٦ حروف أو أكتر بتطابق كمان من غير حرفها الأخير.
const stemOf = (w) => (String(w || '').length >= 6 ? String(w).slice(0, -1) : '');
const hasWord = (hay, w) => { const s = stemOf(w); return hay.includes(w) || (!!s && hay.includes(s)); };
// قاموس مترادفات عربي صغير ومُدار (مش تخمين): كلمتين بنفس المعنى، والبحث بيرجّع الصفحة
// بالصيغة التانية. المقاس: «فوائد الصيام» بتوصل لصفحة «صوم» والكلمة جواها «صوم» مش «صيام».
// المفاتيح والبدائل مكتوبة بعد التطبيع (همزات/ة->ه/بدون «ال»). بيتوسّع بس بمراجعة، ومحدود
// عشان مايحوّلش المطابقة لتخمين.
const SYN = {
  'صيام': ['صوم'],
  'صوم': ['صيام'],
  'حاسوب': ['كمبيوتر'],
  'كمبيوتر': ['حاسوب'],
  'وباء': ['جائحه'],
  'جائحه': ['وباء'],
  'زكام': ['نزله برد'],
};
const altsOf = (w) => SYN[w] || [];
// نفس القاموس بيتستخدم في فلترة المصادر جوه chat.js، وإلا الصفحة بتوصل وبتتشال هناك.
export const synOf = (w) => {
  const n = normAr(String(w || ''));
  const bare = (n.length > 4 && n.startsWith('\u0627\u0644')) ? n.slice(2) : n;
  return altsOf(bare);
};
const hasWordSyn = (hay, w) => hasWord(hay, w) || altsOf(w).some(a => hay.includes(a));

export function scorePages(usable, queries, words, places) {
  const kw = [...new Set([...queries.join(' ').split(/\s+/).map(clean), ...words])].filter(w => w.length >= 3 && !STOP.test(w)).map(normKey).filter(Boolean).slice(0, 16);
  const mine = places.flatMap(p => PLACES[p].map(a => a.toLowerCase()));
  const others = places.length ? Object.keys(PLACES).filter(p => !places.includes(p)).flatMap(p => PLACES[p].map(a => a.toLowerCase())) : [];
  const topic = kw.filter(k => !mine.includes(k.toLowerCase()));
  return usable.map(r => {
    const hay = normAr(r.title + ' ' + r.extract);
    const title = normAr(r.title);
    const th = topic.reduce((a, k) => a + (hasWordSyn(hay, k.toLowerCase()) ? 1 : 0), 0);
    let s = th;
    if (topic.some(k => hasWordSyn(title, k.toLowerCase()))) s += 1;
    if (mine.length && mine.some(a => hay.includes(a))) s += 2;
    if (others.some(a => hay.includes(a))) s -= 3;
    if (th === 0) s -= 10; // the place name on its own is not relevance
    // لو الصفحة ماطابقتش غير كلمة عامة («فوائد»/«علاج»)، مش مصدر: بننزلها تحت حد الاختيار.
    if (th >= 1) {
      const matched = topic.filter(k => hasWordSyn(hay, k.toLowerCase()));
      if (matched.length && matched.every(k => GENERIC_TOPIC.has(k))) s -= 3;
      else if (matched.length && matched.every(k => TEMPLATE_WORD.has(k))) s -= 10;
    }
    return { ...r, s };
  }).sort((a, b) => b.s - a.s);
}

// مصادر الشات بتيجي من نتيجة البحث الخام على طول، مش من scorePages. القاعدة دي بترمي
// الصفحات اللي طابقت كلمة قالب بس («رئيس وزراء») والسؤال كان بيسمّي حاجة تانية:
// «رئيس وزراء إيطاليا» كانت بتعرض «رئيس وزراء إسرائيل/ميانمار/العراق» كمصادر.
export function dropTemplateOnly(question, hits) {
  try {
    const words = topicWords(question, question).map(normKey).filter(w => w.length >= 3 && !STOP.test(w));
    const topic = words.filter(w => !GENERIC_TOPIC.has(w));
    // كلمات السؤال («مين»، «إيه»، «دلوقتي») مش بتحدد موضوع، وأي كلمة قصيرة ممكن تتطابق جوه كلمة
    // تانية («مين» جوه «العالمين») — فبنشترط طول ٥ حروف على الأقل عشان تبقى كلمة بتحدد الموضوع.
    const QWORD = new Set(['مين','ايه','ازاي','فين','امتى','ليه','كام','هل','ماذا','دلوقتي','حاليا','النهارده','بتاع','عايز','ممكن']);
    const spec = topic.filter(w => !TEMPLATE_WORD.has(w) && !QWORD.has(w) && w.length >= 5);
    if (!spec.length || !Array.isArray(hits)) return hits;
    return hits.filter(h => {
      const hay = normAr(String(h.title || '') + ' ' + String(h.body || '').slice(0, 1500));
      if (spec.some(w => hasWordSyn(hay, w))) return true;
      return !topic.some(w => hasWordSyn(hay, w));
    });
  } catch (e) { return hits; }
}

export function pickTop(scored) {
  // صفحات مرتبطة فعلًا بس: الدرجة 2 أو أكتر. أي حاجة أضعف من كده مبتتحولش لمصدر ولا بيتحطلها رقم.
  return scored.filter(r => r.s >= 2).slice(0, 4);
}

// ---- الأخبار والمعلومات الحديثة -------------------------------------------------------------
// ويكيبيديا موسوعة مش وكالة أنباء: هدف زي «أحدث أخبار الذكاء الاصطناعي» بيرجع صفر صفحات،
// فالوكيل كان بيقول إنه بحث ويطلع تقرير من غير مصدر واحد. Google News RSS مجاني ومن غير مفتاح
// وبيرجّع عنوان + لينك + تاريخ النشر + المصدر، وده اللي بيتحول لمصادر حقيقية في التقرير.
const NEWS_RE = /(أخبار|اخبار|news|آخر الأخبار|احدث الاخبار|أحدث الأخبار|آخر التطورات|مستجدات|سعر|أسعار|اسعار|بورصة|بورصه)/i;
export const isNewsGoal = (goal, raw) => NEWS_RE.test(String(goal || '') + ' ' + String(raw || ''));
const xmlTag = (block, tag) => {
  const m = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>').exec(block);
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim() : '';
};
export async function newsSearch(q) {
  const query = String(q || '').trim();
  if (!query) return [];
  for (const url of [
    'https://news.google.com/rss/search?q=' + encodeURIComponent(query) + '&hl=ar&gl=EG&ceid=EG:ar',
    'https://news.google.com/rss/search?q=' + encodeURIComponent(query) + '&hl=en-US&gl=US&ceid=US:en',
  ]) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NexoraBot/1.0)' }, signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined });
      if (!r.ok) continue;
      const xml = await r.text();
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8).map(m => ({
        title: xmlTag(m[1], 'title'),
        url: xmlTag(m[1], 'link'),
        date: xmlTag(m[1], 'pubDate'),
        src: xmlTag(m[1], 'source'),
        extract: xmlTag(m[1], 'description'),
      })).filter(x => x.title && /^https?:\/\//.test(x.url));
      if (items.length) return items;
    } catch (e) {}
  }
  return [];
}

// The top pages for a goal, with their extracts: shared by the agent step and the chat fallback.
export async function searchPages({ goal, raw, gen = [], searchRich }) {
  const words = topicWords(goal, raw);
  const places = placesIn(goal);
  const latin = (raw.match(/[A-Za-z][A-Za-z0-9-]{2,}/g) || []).slice(0, 5).join(' ');
  const queries = buildQueries(words, places, gen, latin);
  const pool = [];
  for (const cand of queries) {
    if (pool.length >= 8) break;
    const found = await searchRich(cand);
    for (const f of found) if (!pool.some(r => r.url === f.url)) pool.push(f);
  }
  const usable = pool.filter(r => !JUNK.test(r.title.trim()));
  const scored = scorePages(usable, queries, words, places);
  // الفلتر الصارم كان بيرجع صفر صفحات لأسئلة عادية، فالمنصة تظهر من غير أي لينكات. لو الفلتر
  // رفض كل حاجة بنرجع أفضل نتيجتين من ويكيبيديا (الموديل بيتقاله يتجاهلها لو مش متعلقة).
  const top = pickTop(scored);
  // مفيش بديل: لو مفيش صفحة مرتبطة، بنرجع فاضي واللي بيستخدم النتيجة لازم يقول «مفيش مصادر».
  // (القديم كان بيرجع أفضل صفحتين حتى لو مش مرتبطين، فكانت بتتحول لمصادر ومراجع كاذبة.)
  return { pages: top, queries, places, pool: pool.length, matched: scored.filter(r => r.s >= 2).length };
}

export async function runSearch({ goal, raw, gen = [], searchRich, clip, log }) {
  // أهداف الأخبار والمستجدات: المصدر الحقيقي هو RSS الأخبار، مش ويكيبيديا.
  if (isNewsGoal(goal, raw)) {
    // الاستعلام بيتبني من الهدف نفسه مش من استعلامات الموديل: الموديل كتب
    // «latest artificial intelligence news 2024» فجاب أخبار ٢٠٢٤/٢٠٢٥، والتقرير قال
    // «مفيش أخبار جديدة». الهدف بالعربي + السنة الحالية بيرجّع أخبار النهاردة.
    const year = String(new Date().getFullYear());
    const base = String(goal || raw || '').replace(/[«»"“”]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
    const q = (/\d{4}/.test(base) ? base : (base + ' ' + year)).slice(0, 120);
    const items = await newsSearch(q);
    if (log) log({ action: 'news', q, found: items.length });
    if (items.length) {
      const use = items.slice(0, 4);
      return {
        ok: true,
        output: use.map(s => '- ' + s.title + (s.date ? ' (' + s.date + ')' : '') + (s.src ? ' — ' + s.src : '') + (s.extract ? ': ' + s.extract.slice(0, 300) : '')).join('\n'),
        sources: use.map(s => ({ title: s.title + (s.date ? ' — ' + s.date : ''), url: s.url })),
      };
    }
  }
  const { pages: use, queries, places, pool, matched } = await searchPages({ goal, raw, gen, searchRich });
  // مفيش صفحات ويكيبيديا: أسئلة زي «سعر الدولار النهاردة» مالها مقالة، بس ليها خبر منشور.
  // بنجرب RSS الأخبار بشرط إن عنوان الخبر فيه كلمة من موضوع السؤال — عشان مانحطش خبر مالوش علاقة كمصدر.
  if (!use.length) {
    const items = await newsSearch(String(raw || goal).slice(0, 120));
    const topic = topicWords(goal, raw).map(normKey).filter(w => w.length >= 4 && !GENERIC_TOPIC.has(w));
    const rel = items.filter(it => { const hay = normAr(it.title); return !topic.length || topic.some(w => hasWordSyn(hay, w)); });
    if (log) log({ action: 'news-fallback', found: items.length, kept: rel.length });
    if (rel.length) {
      const pick = rel.slice(0, 4);
      return {
        ok: true,
        output: pick.map(s => '- ' + s.title + (s.date ? ' (' + s.date + ')' : '') + (s.extract ? ': ' + s.extract.slice(0, 300) : '')).join('\n'),
        sources: pick.map(s => ({ title: s.title + (s.date ? ' — ' + s.date : ''), url: s.url })),
      };
    }
  }
  if (!pool) return { ok: false, error: 'لم أجد نتائج مناسبة على ويكيبيديا للبحث: ' + raw };
  if (log) log({ action: 'search', queries, gen, places, pool, matched, top: use.map(r => r.s) });
  if (!use.length) return { ok: false, error: 'النتائج التي وجدتها غير مرتبطة بالموضوع، فلم أستخدمها. جرّب صياغة أدق للهدف.' };
  const out = { ok: true, output: use.map(s => '- ' + s.title + ': ' + s.extract).join('\n'), sources: use.map(s => ({ title: s.title, url: s.url })) };
  if (process.env.SEARCH_DEBUG) Object.assign(out, { titles: use.map(s => s.title), queries, places });
  return out;
}
