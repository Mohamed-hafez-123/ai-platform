// Live exchange rates for a price question — no key, no account, no cost.
// open.er-api.com publishes one free table a day; we cache it for 30 minutes per instance so a busy
// hour never hammers it, and we only ever answer with a number this file actually received.

const SOURCE_URL = 'https://open.er-api.com/v6/latest/USD';
const CACHE_MS = 30 * 60 * 1000;
let cache = { at: 0, data: null, failedAt: 0 };

// Arabic currency names → ISO code. Only the ones people actually ask about.
const CURRENCIES = [
  [/دولار أمريكي|دولار امريكي|الدولار الأمريكي|الدولار الامريكي|دولار|\bUSD\b/i, 'USD', 'الدولار الأمريكي'],
  // «جنيه» لوحدها متطابقش «جنيه إسترليني» (كانت بتخلي سعر الإسترليني يتحسب مصري).
  [/جنيه مصري|الجنيه المصري|جنيه(?!\s*ا?ل?[اإ]?سترليني)|\bEGP\b/i, 'EGP', 'الجنيه المصري'],
  [/ريال سعودي|الريال السعودي|ريال سعودي|\bSAR\b/i, 'SAR', 'الريال السعودي'],
  [/درهم إماراتي|درهم اماراتي|الدرهم الإماراتي|\bAED\b/i, 'AED', 'الدرهم الإماراتي'],
  [/يورو|اليورو|\bEUR\b/i, 'EUR', 'اليورو'],
  [/[اإ]سترليني|\bGBP\b/i, 'GBP', 'الجنيه الإسترليني'],
  [/دينار كويتي|الدينار الكويتي|\bKWD\b/i, 'KWD', 'الدينار الكويتي'],
  [/ريال قطري|الريال القطري|\bQAR\b/i, 'QAR', 'الريال القطري'],
  [/دينار عراقي|الدينار العراقي|\bIQD\b/i, 'IQD', 'الدينار العراقي'],
  [/ليرة تركية|الليرة التركية|\bTRY\b/i, 'TRY', 'الليرة التركية'],
  [/درهم مغربي|الدرهم المغربي|\bMAD\b/i, 'MAD', 'الدرهم المغربي'],
  [/دينار جزائري|الدينار الجزائري|\bDZD\b/i, 'DZD', 'الدينار الجزائري'],
  [/دينار تونسي|الدينار التونسي|\bTND\b/i, 'TND', 'الدينار التونسي'],
  [/دولار كندي|الدولار الكندي|\bCAD\b/i, 'CAD', 'الدولار الكندي'],
];

// Is this a question about an exchange rate at all?
export function rateQuestion(text) {
  const t = String(text || '');
  if (!/(سعر|أسعار|اسعار|بكام|كام|كم يساوي|صرف|تحويل|exchange|rate|price)/i.test(t)) return null;
  // الترتيب هنا بترتيب ظهور العملة في السؤال نفسه، مش بترتيب الجدول فوق. ولو اتنين بيبدأوا عند نفس
  // الحرف بناخد الأطول، عشان «جنيه إسترليني» تسبق «جنيه» المصري.
  const found = [];
  for (const c of CURRENCIES) {
    const m = t.match(c[0]);
    if (m) found.push({ c, i: m.index, len: m[0].length });
  }
  if (!found.length) return null;
  found.sort((a, b) => (a.i - b.i) || (b.len - a.len));
  const uniq = [];
  for (const f of found) if (!uniq.some(u => u.c[1] === f.c[1])) uniq.push(f);
  const usd = CURRENCIES.find(c => c[1] === 'USD');
  const egp = CURRENCIES.find(c => c[1] === 'EGP');
  const base = uniq[0].c;
  // عملة واحدة في السؤال معناها «بكام بالجنيه»: المستخدم في مصر، والجنيه هو المقابل الافتراضي.
  let target = uniq.length >= 2 ? uniq[uniq.length - 1].c : (base[1] === 'EGP' ? usd : egp);
  // ممنوع نرجّع زوج عملة/عملة نفسه: كان بيرد «1 دولار أمريكي» على «سعر الدولار النهاردة».
  if (!target || target[1] === base[1]) target = base[1] === 'EGP' ? usd : egp;
  return { base: base[1], baseName: base[2], target: target[1], targetName: target[2] };
}

async function table() {
  const now = Date.now();
  if (cache.data && now - cache.at < CACHE_MS) return cache.data;
  if (cache.failedAt && now - cache.failedAt < 60 * 1000) return null; // do not retry a dead endpoint every request
  try {
    const r = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(6000) });
    const j = await r.json();
    if (!r.ok || !j || j.result !== 'success' || !j.rates) { cache.failedAt = now; return null; }
    cache = { at: now, data: j, failedAt: 0 };
    return j;
  } catch (e) {
    cache.failedAt = now;
    return null;
  }
}

// The whole daily table, for the currency tool: one fetch, then the browser converts any pair.
export async function ratesTable() {
  const t = await table();
  if (!t || !t.rates) return { ok: false };
  return { ok: true, base: t.base_code || 'USD', rates: t.rates, updated: t.time_last_update_utc || '', next: t.time_next_update_utc || '', source: SOURCE_URL };
}

// Returns { ok, base, target, rate, updated, source } or { ok:false } — never a made-up number.
export async function exchangeRate(question) {
  const q = rateQuestion(question);
  if (!q) return { ok: false, reason: 'not-a-rate-question' };
  const t = await table();
  if (!t) return { ok: false, reason: 'source-down', ...q };
  const perUsd = (code) => (code === 'USD' ? 1 : Number(t.rates[code] || 0));
  const baseRate = perUsd(q.base), targetRate = perUsd(q.target);
  if (!baseRate || !targetRate) return { ok: false, reason: 'no-pair', ...q };
  return {
    ok: true, base: q.base, baseName: q.baseName, target: q.target, targetName: q.targetName,
    rate: targetRate / baseRate,
    updated: t.time_last_update_utc || '',
    source: SOURCE_URL,
  };
}
