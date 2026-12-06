// Does this message really need a web search, and does the answer carry search boilerplate?
// Measured complaint (2026-12-06): every reply opened a search and ended with a "searched and found
// nothing" line, so a normal conversation read like a research report. Default is NO search; a
// search only runs when the message asks for live/current facts or explicitly asks for sources.

const LIVE = /(أخبار|اخبار|آخر\s+الأخبار|الجديد\s+في|آخر\s+التطورات|احدث|أحدث|آخر\s+إصدار|أحدث\s+إصدار|النهاردة|اليوم|دلوقتي|دلوقت|حاليا|حالياً|أسعار|اسعار|سعر|بكام|بكم|الطقس|الجو|درجة\s+الحرارة|نتيجة\s+المباراة|مين\s+فاز|من\s+فاز|ترتيب\s+الدوري|سعر\s+الدولار|سعر\s+الذهب|latest|news|today|current\s+price|price|weather|score|released|release\s+date)/i;
const ASK_SOURCES = /(هات\s+(لي\s+)?(مصادر|روابط|مراجع|لينكات)|عايز\s+(مصادر|روابط)|مع\s+(المصادر|مصادر|روابط|بحث)|بالمصادر|بمصادر|ابحث|ابحثلي|ابحث\s+لي|دور\s+على|دوّر\s+على|فتش\s+لي|قولي\s+المصادر|ايه\s+المصادر|إيه\s+المصادر|sources?|cite|references?|search\s+for|look\s+up)/i;
const EXPLAIN = /(اشرح|اشرحي|فسر|فسري|يعني\s+إيه|يعني\s+ايه|إيه\s+معنى|ايه\s+معنى|الفرق\s+بين|احكيلي|احكلي|نكتة|نكته|رأيك|رايك|اكتب|اكتبلي|اكتب\s+لي|لخص|لخّص|حل\s+لي|احسب|برمج|كود|مثال|تدريب|سؤال|امتحان|ازاي|إزاي|كيف|علمني|علمّني|عرفني|عرّفني|قولي\s+ليه)/i;
const YEARS = /\b(20(2[4-9]|3\d))\b/;

const norm = t => String(t || '').replace(/[\u064b-\u0652]/g, '');

export function needsSearch(text) {
  const t = norm(text).trim();
  if (!t) return false;
  if (t.length > 400) return false;               // a long document/question is not a news query
  if (ASK_SOURCES.test(t)) return true;           // the user asked for sources outright
  if (EXPLAIN.test(t) && !LIVE.test(t)) return false; // explain / write / solve: the model's own knowledge
  if (LIVE.test(t)) return true;
  if (YEARS.test(t) && /(في|عن|حول|أثناء|خلال)/.test(t)) return true;
  return false;
}

// Remove the research-report wrapping a model adds even when nobody asked for a source list.
export function cleanAnswer(text) {
  let t = String(text == null ? '' : text);
  t = t.replace(/^\s*(?:استناد(?:اً|ا)?\s+إلى\s+(?:الأدلة|المعلومات|المصادر)\s+(?:المتاحة|المذكورة|الموجودة)\s*[،,:]?\s*)/u, '');
  t = t.replace(/^\s*(?:بناء(?:ً|ا)?\s+على\s+(?:الأدلة|المصادر|المعلومات)\s+(?:المتاحة|المذكورة|الموجودة)\s*[،,:]?\s*)/u, '');
  t = t.replace(/^\s*(?:وفق(?:اً|ا)?\s+ل(?:ل)?(?:أدلة|مصادر|معلومات)\s+(?:المتاحة|المذكورة)\s*[،,:]?\s*)/u, '');
  t = t.replace(/^\s*(?:بحثت\s+(?:في|على)\s+[^.؟\n]{0,60}?(?:ولم|وما|ولا)\s*(?:أجد|لقيت|وجدت)[^.؟\n]{0,40}[.؟]\s*)/u, '');
  t = t.replace(/[ \t]*\(?\s*من\s+معرفتي\s+العامة\s*\)?/gu, '');
  t = t.replace(/^\s*(?:وفقًا\s+للمصادر|حسب\s+المصادر)\s*[،,:]\s*/u, '');
  return t.replace(/[ \t]{2,}/g, ' ').replace(/^\s+/, '');
}
