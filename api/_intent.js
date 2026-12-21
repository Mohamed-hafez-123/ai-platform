// Does this message really need a web search, and does the answer carry search boilerplate?
// Measured complaint (2026-12-06): every reply opened a search and ended with a "searched and found
// nothing" line, so a normal conversation read like a research report. Default is NO search; a
// search only runs when the message asks for live/current facts or explicitly asks for sources.

const LIVE = /(أخبار|اخبار|آخر\s+الأخبار|الجديد\s+في|آخر\s+التطورات|احدث|أحدث|آخر\s+إصدار|أحدث\s+إصدار|النهاردة|اليوم|دلوقتي|دلوقت|حاليا|حالياً|أسعار|اسعار|سعر|بكام|بكم|الطقس|الجو|درجة\s+الحرارة|نتيجة\s+المباراة|مين\s+فاز|من\s+فاز|ترتيب\s+الدوري|مباراة|ماتش|مين\s+بيلعب|الفايز|الفائز|إصدار|اصدار|نسخة|آخر\s+تحديث|اخر\s+تحديث|تحديث\s+جديد|سعر\s+الدولار|سعر\s+الذهب|latest|news|today|current\s+price|price|weather|score|released|release\s+date)/i;
const ASK_SOURCES = /((و|ثم)?\s*(لي|لى)?\s*(المصادر|مصادر|الروابط|روابط)\s*[؟?.!]*$)|(هات\s+(لي\s+)?(مصادر|روابط|مراجع|لينكات)|فولي\s+(لي\s+)?(المصادر|مصادر)|فولى\s+(المصادر|مصادر)|اديني\s+(المصادر|مصادر|روابط)|إديني\s+(المصادر|مصادر|روابط)|عطيني\s+(المصادر|مصادر)|وريني\s+(المصادر|مصادر|روابط)|ورينى\s+(المصادر|مصادر|روابط)|عايز\s+(مصادر|روابط)|عاوز\s+(مصادر|روابط)|مع\s+(المصادر|مصادر|روابط|بحث)|بالمصادر|بمصادر|ابحث|ابحثلي|ابحث\s+لي|دور\s+على|دوّر\s+على|فتش\s+لي|قولي\s+المصادر|ايه\s+المصادر|إيه\s+المصادر|sources?|cite|references?|search\s+for|look\s+up)/i;
const EXPLAIN = /(اشرح|اشرحي|فسر|فسري|يعني\s+إيه|يعني\s+ايه|إيه\s+معنى|ايه\s+معنى|الفرق\s+بين|احكيلي|احكلي|نكتة|نكته|رأيك|رايك|اكتب|اكتبلي|اكتب\s+لي|لخص|لخّص|حل\s+لي|احسب|برمج|كود|مثال|تدريب|سؤال|امتحان|ازاي|إزاي|كيف|علمني|علمّني|عرفني|عرّفني|قولي\s+ليه|طريقة|أحفظ|احفظ|اذاكر|أذاكر|انظم|أنظم|أفضل\s+حاجة|افضل\s+حاجة|^(?:ايه|إيه|ما|ماذا|يعني)\s+(?:هو|هي|هما)(?=\s|$)|^عايز\s+أفهم|^عاوز\s+افهم)/i;
const YEARS = /\b(20(2[4-9]|3\d))\b/;

const norm = t => String(t || '').replace(/[\u064b-\u0652]/g, '');


// --- Topic matching for shown sources -------------------------------------------------------
// A link under an answer has to be about the question, not just mention one word in passing:
// Arabic Wikipedia pages about AMD CPUs were being shown as "sources" for an AI-news question.
const STOP = new Set(['روايه','رواية','كتاب','فيلم','مسلسل','اغنيه','أغنية','مين','كام','امتى','إمتى','متى','فين','أين','اين','ماذا','ازاي','إزاي','ليه','عن','في','من','على','إلى','الى','ايه','إيه','هو','هي','اللي','ولا','او','أو','مع','بين','كل','بس','لو','عايز','ممكن','قولي','قولى','اشرحلي','اشرحلى','يعني','يعنى','اخبار','أخبار','اخر','آخر','النهاردة','النهارده','اليوم','دلوقتي','دلوقتى','الجديد','احدث','أحدث','حاجة','حاجه','the','and','for','about','latest','news','today','what','with','from','this','that','are','was','how','why']);

export function topicKey(s) {
  return String(s || '')
    .replace(/[\u064b-\u0652]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .toLowerCase();
}

export function topicTerms(text) {
  return [...new Set(topicKey(text).split(/\s+/))]
    .map(w => w.replace(/^ال/, ''))
    .filter(w => w.length >= 3 && !STOP.has(w));
}

// «هل المستخدم طلب مصادر؟» قرار واحد للسيرفر. العميل كان عنده نسخة تانية (wantsSourcesAsk)
// واتفرّقوا على كلمة واحدة («فولي»)، فالسيرفر ما بحثش والعميل كتب «مفيش مصادر موثوقة».
// دلوقتي السيرفر بيقول القرار في الرد (`wantsSources`) والعميل بيقراه.
export function wantsSources(text) {
  return ASK_SOURCES.test(norm(text));
}

// أسئلة واقعية: صيغة سؤال + موضوع. بتستثني السؤال عن المساعد نفسه («مين انت») والرأي («إيه رأيك»).
const FACTUAL = /(^|\s)(مين|من هو|من هي|من هم|إيه|ايه|ما هو|ما هي|كام|كم عدد|امتى|إمتى|فين|أين|اين)(\s|$|\؟|\?)/;
const SELFQ = /(مين انت|مين إنت|انت مين|إنت مين|اسمك ايه|اسمك إيه|مين عملك|مين صنعك|مين بناك|عرفني بنفسك)/;
const OPINION = /(رأيك|رايك|بتشوف|شايف|تتوقع|تخيل|لو كنت|ايه الحل|إيه الحل)/;
// كلام صغير فيه «إيه» بس مش سؤال معلومات: «عامل إيه»، «إيه الأخبار».
const SMALLQ = /^(عامل ايه|عامل إيه|اخبارك|أخبارك|ازيك|إزيك|انت عامل|إيه الاخبار|ايه الاخبار|إيه الأخبار|اخبار ايه|إيه ده|ايه ده)/;
export function needsSearch(text) {
  const t = norm(text).trim();
  if (!t) return false;
  if (t.length > 400) return false;               // a long document/question is not a news query
  if (ASK_SOURCES.test(t)) return true;           // the user asked for sources outright
  if (EXPLAIN.test(t) && !LIVE.test(t)) return false; // explain / write / solve: the model's own knowledge
  // التحية والكلام الصغير («عامل إيه النهاردة») مش بحث، حتى لو فيه كلمة زي «النهاردة» بتعدّي LIVE.
  if (SMALLQ.test(t)) return false;
  // سؤال واقعي بصيغة «مين/إيه/كام/امتى/فين» كان بيمشي من غير بحث خالص، فمصادره تطلع صفر
  // مش لأن الفلتر شالها لكن لأن البحث ما اشتغلش. الأسئلة الصغيرة والتحيات مستثناة.
  if (FACTUAL.test(t) && !SELFQ.test(t) && !OPINION.test(t) && !SMALLQ.test(t) && t.split(/\s+/).filter(Boolean).length >= 2) return true;
  if (LIVE.test(t)) return true;
  // سنة لوحدها مش دليل على إن السؤال محتاج نت: «اكتب بوست عن 2026» كتابة مش بحث.
  if (YEARS.test(t) && /(أخبار|اخبار|سعر|أسعار|نتيجة|مباراة|إصدار|اصدار|نسخة|تحديث|حاليا|دلوقتي|الجو|الطقس|مين)/.test(t)) return true;
  return false;
}

// Remove the research-report wrapping a model adds even when nobody asked for a source list.
export const EMPTY_ANSWER = 'مش لاقي حاجة حديثة أوثِق فيها عن ده دلوقتي. تحب أقولهالك من اللي أنا عارفه؟';

export function cleanAnswer(text) {
  // Tashkeel breaks the opening-line matches ("وفقًا" vs "وفقا"), so drop it before matching.
  let t = String(text == null ? '' : text).replace(/[\u064b-\u0652]/g, '');
  // حروف فارسية/أردية بتتسرب جوّه كلمة عربية: «بكتیر» و«ک». بتتحول للحرف العربي الصح.
  t = t.replace(/[\u06CC\u06D2]/g, '\u064A').replace(/\u06A9/g, '\u0643').replace(/\u06C1/g, '\u0647').replace(/\u06BE/g, '\u0647');
  // رقم مخلوط بين أرقام عربية ولاتينية («١٠0» يعني ١٠٠): بيوحّد على الشكل العربي اللي حواليه.
  t = t.replace(/[0-9\u0660-\u0669]+(?:[.,][0-9\u0660-\u0669]+)*/g, function (m) {
    return (/[\u0660-\u0669]/.test(m) && /[0-9]/.test(m)) ? m.replace(/[0-9]/g, function (d) { return String.fromCharCode(0x0660 + Number(d)); }) : m;
  });
  // بلوك تفكير الموديل (<thought>…</thought> زي gemma) مش جزء من الرد: المستخدم شافه في رد
  // بحث لايف ١٨ ديسمبر («<thought>* Question: …»). بيتشال سواء اتقفل أو الرد اتقطع وهو مفتوح.
  t = t.replace(/<(thought|thinking)>[\s\S]*?<\/(thought|thinking)>/gi, '');
  t = t.replace(/<(thought|thinking)>[\s\S]*$/i, '');
  t = t.replace(/^\s*(?:استناد(?:اً|ا)?\s+إلى\s+(?:الأدلة|المعلومات|المصادر)\s+(?:المتاحة|المذكورة|الموجودة)\s*[،,:]?\s*)/u, '');
  t = t.replace(/^\s*(?:بناء(?:ً|ا)?\s+على\s+(?:الأدلة|المصادر|المعلومات)\s+(?:المتاحة|المذكورة|الموجودة)\s*[،,:]?\s*)/u, '');
  t = t.replace(/^\s*(?:وفق(?:اً|ا)?\s+ل(?:ل)?(?:أدلة|مصادر|معلومات)\s+(?:المتاحة|المذكورة)\s*[،,:]?\s*)/u, '');
  // "the evidence does not contain…" openings: the user wants an answer, not a status report.
  t = t.replace(/^\s*(?:ال)?(?:أدلة|ادلة|مصادر|معلومات|نتائج)\s+(?:المتاحة|المذكورة|الموجودة|الحالية)?\s*(?:لا|لم|ما)\s*(?:تحتوي|تحتوى|تتضمن|تحوي|توجد|أجد|اجد|تذكر)[^.؟\n]{0,140}[.؟]\s*/u, '');
  t = t.replace(/^\s*(?:لم|ما)\s*(?:أجد|اجد|أعثر|اعثر|ألقى|الاقي|ألاقي)[^.؟\n]{0,120}[.؟]\s*/u, '');
  t = t.replace(/^\s*(?:لا|ما)\s*(?:توجد|يوجد|تتوفر|يتوفر)\s+(?:معلومات|مصادر|أدلة|ادلة|بيانات)[^.؟\n]{0,120}[.؟]\s*/u, '');
  t = t.replace(/^\s*(?:للأسف|للاسف)\s*[،,]\s*/u, '');
  t = t.replace(/^\s*بحثت\s+[^.؟\n]{0,70}?[.؟]\s*/u, '');
  t = t.replace(/[ \t]*\(?\s*من\s+معرفتي\s+العامة\s*\)?/gu, '');
  t = t.replace(/^\s*(?:وفقًا\s+للمصادر|حسب\s+المصادر)\s*[،,:]\s*/u, '');
  return t.replace(/[ \t]{2,}/g, ' ').replace(/^\s+/, '');
}
