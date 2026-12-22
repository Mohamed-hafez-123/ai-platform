// deploy retry marker
import { ask, askStream, searchBetter, searchRich, BUSY_MSG, SYSTEM_PROMPT, rateLimit, quota, refundQuota, pickChunks, cors, lastFinish, compressHistory } from './_lib.js';
import { searchPages, synOf, dropTemplateOnly } from './_search.js';
import { stylePrompt } from './_style.js';
import { exchangeRate } from './_fx.js';
import { needsSearch, wantsSources, cleanAnswer, EMPTY_ANSWER, topicTerms, topicKey } from './_intent.js';
import { isCurriculumQuestion } from './_currhint.js';
import { kbSearch, kbIngest, englishTopic, newsSearch } from './_kb.js';

// The relevance check lives in this file so the API never depends on an export that might not be
// deployed yet. An item counts as evidence only if it shares a real term with the question.
const normW = w => String(w).replace(/[\u064b-\u0652]/g, '').replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064a').toLowerCase();
const LATIN_STOP = new Set(['latest','version','versions','release','releases','current','newest','update','updates','download','downloads','official','guide','about','using','based','report','reports','news','paper','papers','study','article','documentation','docs','what','which','best','top','price','prices','rate','rates','info','information','how','when','where','more','most','free','online','site','website']);
// الكلمات اللاتينية العامة دي مش بتحدد موضوع، وكانت بتخلي أي ورقة فيها كلمة version تتحسب مصدر
// لسؤال عن أحدث إصدار من Node.js.
const AR_STOP = new Set(['أحدث','احدث','إصدار','اصدار','إصداره','اصداره','نسخه','نسخة','جديد','جديده','جديدة','حديث','حديثه','آخر','اخر','أفضل','افضل','معلومات','معلومه','تفاصيل','طريقة','طريقه','شرح','معنى','يعني','ايه','إيه','ليه','ازاي','إزاي','امتى','إمتى','ممكن','عايز','محتاج','فيه','فيها','على','عن','من','الى','إلى','اللي','التي','الذي','دلوقتي','النهاردة','النهارده','اليوم','رقم','ارقام','أرقام','قيمة','قيمه','سعر','أسعار','اسعار','كام','هل','ولا','بس','كمان','جدا','أوي','اوي','ده','دي','هو','هي','انا','أنا']);
// كلمات عامة (عربي ولاتيني) مش بتحدد موضوع: «أحدث/إصدار/version/latest» كانت بتخلي خبر جيتكس
// مالوش علاقة بـ Node.js يتحسب مصدر. بعد شيلها السؤال «أحدث إصدار من Node.js» فاضل منه «node.js» بس.
// نقطة جوّه اسم تقني (Node.js، Vue.js، socket.io) كانت بتتقري كمسافة، فالسؤال «أحدث إصدار من Node.js»
// بيبقى فيه كلمة واحدة هي «node» — وهي اللي طابقت «Node (disambiguation)» و«Lymph node».
// بنحوّل النقطة الداخلية لعلامة مؤقتة قبل شيل الترقيم وبنرجّعها بعدين، فالكلمة تفضل «node.js».
const relTerms = q => String(q)
  .replace(/([A-Za-z0-9])\.([A-Za-z0-9])/g, '$1\u0001$2')
  .replace(/[?!.,:;\"'()\u060c\u061b]/g, ' ')
  .replace(/\u0001/g, '.')
  .split(/\s+/).filter(w => w.length >= 3).map(normW).filter(t => !LATIN_STOP.has(t) && !AR_STOP.has(t));
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// كلمة لاتينية لازم تتطابق ككلمة كاملة وب٤ حروف على الأقل: «node» كانت بتطابق «nodes» في ورقة
// بحثية عن حاجة تانية خالص، فكانت بتتحسب مصدر لسؤال عن Node.js.
const hasTerm = (hay, t) => /^[a-z0-9][a-z0-9.+#_-]*$/.test(t)
  ? (t.length >= 4 && new RegExp('(^|[^a-z0-9])' + escRe(t) + '([^a-z0-9]|$)').test(hay))
  : hay.indexOf(t) >= 0;
// استشهاد على جملة المصدر مش بيقولها = استشهاد ملفّق. بنشيل أي [n] جملته مالهاش ولا كلمة محتوى
// مشتركة مع عنوان المصدر أو مقتطفه، بدل ما نسيب رقم بيوهم القارئ إن الجملة موثّقة.
const cw = s => String(s || '').toLowerCase().match(/[\u0600-\u06ff]{3,}|[a-z][a-z0-9.+#-]{2,}/g) || [];
const COMMON_WORDS = new Set(['هي', 'هو', 'في', 'من', 'على', 'عن', 'إلى', 'الى', 'مع', 'بين', 'التي', 'الذي',
  'مدينة', 'مدينه', 'دولة', 'دوله', 'عاصمة', 'عاصمه', 'رسمية', 'رسميه', 'واحدة', 'واحده', 'كبيرة', 'كبيره',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'was', 'are', 'its', 'his', 'her', 'their', 'city',
  'capital', 'official', 'country', 'according', 'also', 'have', 'has', 'been', 'which', 'about']);
const bare = (w) => String(w || '').replace(/^و/, '').replace(/^ال/, '').replace(/^لل/, '');
function dropSourceBlock(text) {
  const lines = String(text || '').split('\n');
  const bare = (ln) => ln.replace(/[*_#\s:：]/g, '');
  const looksSrc = (ln) => /^\s*([-*•\d]|\.)/.test(ln) || /\.(gov|com|org|net|edu|info)\b/i.test(ln) || /\|/.test(ln);
  const isHead = (ln) => {
    const t = bare(ln);
    return /^(ال)?(مصادر|مراجع)/.test(t) && t.length <= 40;
  };
  // «المصادر: • موقع الحكومة الأسترالية الرسمي. • الموسوعة البريطانية (Britannica).» — العنوان
  // واللستة في سطر واحد، وده اللي عدّى من الفلتر الأول لأنه أطول من 40 حرف. أي سطر يبدأ بكلمة
  // مصادر/مراجع/Sources وبعدها نقطتين بيتشال هو وكل سطر شبه مصدر بعده.
  const inlineHead = (ln) => /^\s*[*_#>\s]*((ال)?مصادر|(ال)?مراجع|sources?)(\s+(الرسمية|الرسمي|المعتمدة|المعتمد|الرئيسية|الأساسية|الموثوقة|المستخدمة))?\s*[*_]*\s*[:：]/i.test(ln);
  // بنشيل بلوك المصادر بس لو العنوان فعلًا متبوع بسطور شبه مصادر. جملة عادية بتبدأ بكلمة
  // «المصادر» (زي «المصادر اللي عندي مش كفاية») لازم تفضل زي ما هي.
  const dropFrom = new Array(lines.length).fill(false);
  for (let i = 0; i < lines.length; i++) {
    if (inlineHead(lines[i])) { dropFrom[i] = true; continue; }
    if (!isHead(lines[i])) continue;
    let k = i + 1;
    while (k < lines.length && !lines[k].trim()) k++;
    if (k < lines.length && looksSrc(lines[k])) dropFrom[i] = true;
  }
  const out = [];
  let skipping = false;
  for (let i = 0; i < lines.length; i++) {
    if (dropFrom[i]) { skipping = true; continue; }
    if (skipping) {
      if (!lines[i].trim() || looksSrc(lines[i])) continue;
      skipping = false;
    }
    out.push(lines[i]);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// \W في JavaScript معناها «مش حرف لاتيني أو رقم»: كل حرف عربي بيتشال، فالرد العربي كان
// دايماً بيتحسب «من غير جوهر» — طلب تاني بيتعمل كل مرة، ولما التاني يفشل بيظهر «مش عارف أجاوب»
// بدل رد سليم كان موجود. العدّ بقى على الحروف والأرقام بأي لغة (\p{L} و \p{N}).
const letters = (t) => String(t == null ? '' : t).replace(/[^\p{L}\p{N}]/gu, '').length;
function pruneWeakCites(text, srcs, qText) {
  // كلمات السؤال نفسها مش دليل على إن المصدر بيدعم الجملة: مقال عن «سفارة أستراليا» بيتشارك
  // «أستراليا» مع أي سؤال عن أستراليا. الدعم لازم يجي بكلمة من برّه السؤال.
  const qWords = new Set(cw(qText || '').map(bare));
  if (!srcs || !srcs.length) return String(text || '');
  // التقسيم على «نقطة + مسافة»: النقطة اللي جوّه Node.js مش نهاية جملة.
  return String(text).split(/(?<=[.!?\u061f])\s+/).map(function (sent) {
    if (sent.indexOf('[') < 0) return sent;
    return sent.replace(/\[(\d+(?:\s*[,\u060c]\s*\d+)*)\]/g, function (all, nums) {
      const sw = cw(sent);
      // كلمة واحدة مشتركة مش دليل: «عاصمة أستراليا هي مدينة كانبيرا» ومقال عن «سفارة أستراليا في
      // واشنطن» بيتشاركوا كلمة «أستراليا» بس، والاستشهاد كان بيعدّي فيبان مصدرًا للإجابة وهو مش
      // عنها. الجملة الطويلة بقت محتاجة كلمتين مميزتين على الأقل، والكلمات العامة مش محسوبة.
      // عدد الكلمات بيتحسب من كلمات المعنى بس: «هي» و«في» مش دليل على حاجة.
      const swContent = sw.map(bare).filter(function (w) { return w.length >= 3 && !COMMON_WORDS.has(w); });
      const NEED = swContent.length >= 3 ? 2 : 1;
      const keep = String(nums).split(/[,\u060c]/).map(function (n) { return parseInt(n.trim(), 10); }).filter(function (n) {
        const src = srcs[n - 1];
        if (!src) return false;
        // «وكانبيرا» و«العاصمة» مش نفس «كانبيرا» و«عاصمة» لو قارنّا الحروف زي ما هي، فالتطبيع
        // (شيل و/ال من الأول) شرط لأي مقارنة كلمات عربية.
        const set = new Set(cw((src.title || '') + ' ' + (src.snippet || '')).map(bare));
        const shared = sw.map(bare).filter(function (w) { return w.length >= 3 && set.has(w) && !COMMON_WORDS.has(w); });
        if (shared.length < NEED) return false;
        // لازم كلمة دعم واحدة على الأقل من برّه كلمات السؤال، وإلا المصدر مالوش إضافة على السؤال.
        if (qWords.size && !shared.some(function (w) { return !qWords.has(w); })) return false;
        return true;
      });
      return keep.length ? '[' + keep.join(', ') + ']' : '';
    });
  }).join(' ');
}
// رد اتقطع في نص جملة لازم يقول كده. السكوت بيخلي القارئ يفكر إن ده كل اللي عندنا.
function markTruncated(text, cut) {
  const t = String(text || '').trim();
  // cut = المزوّد قال إنه وقف عشان المساحة خلصت. لو مش عارفين، مندّعيش إن الرد اتقطع:
  // «الرد اتقطع قبل الآخر» على إجابة كاملة أسوأ من السكوت.
  if (!cut || t.length < 60) return t;
  // المزوّد قال إنه وقف عشان المساحة خلصت: ده رد مقطوع مهما كانت آخر علامة فيه.
  return t + '\n\n…(الرد اتقطع قبل الآخر — اسأل تاني لو محتاج الباقي)';
}
// سؤال «أحدث إصدار» لازم ياخد الرقم من المصدر الرسمي للمنتج، مش من مقال فيه جدول إصدارات:
// المقال بيرجّع صف قديم والرد يقول «22» وهو بقى 26. فهرس nodejs.org/dist/index.json صفحة رسمية
// مجانية بلا مفتاح، وأول عنصر فيها هو أحدث إصدار مستقر فعلًا.
const RELEASE_FEEDS = [
  { re: /node(?:\.js|js)?\b/i, url: 'https://nodejs.org/dist/index.json', name: 'Node.js' },
];
// التاريخ اللي في nodejs.org/dist/index.json هو تاريخ مسجّل في الفهرس نفسه، ومش دايمًا نفس
// تاريخ صفحة الإصدار: v26.15.0 الفهرس بيقول 2026-12-07 والصفحة بتقول 2026-12-09. فالسطر بينسب
// التاريخ للفهرس بالاسم بدل ما يدّعي إنه «تاريخ الإصدار» المطلق، والرقم واسم الـLTS زي ما هما.
export function releaseLine(rel) {
  if (!rel || !rel.latest) return '';
  const d = rel.date ? ' (الفهرس الرسمي مسجّل تاريخ ' + rel.date + ')' : '';
  const l = rel.lts
    ? '، وأحدث إصدار LTS هو v' + rel.lts.v + ' (اسمه ' + rel.lts.name + (rel.lts.date ? '، والفهرس مسجّل تاريخ ' + rel.lts.date : '') + ')'
    : '';
  return 'أحدث إصدار مستقر من ' + rel.name + ' هو v' + rel.latest + d + l;
}
async function releaseFact(q, capped) {
  const t = String(q || '');
  // «اخر اصدار» من غير همزات ماكانتش بتتطابق، فالسؤال نفسه كان بياخد طريق تاني تمامًا ويرجع
  // إجابة مبهمة من غير رقم — نفس السؤال بصيغة تانية كان بيجيب الرقم الصح. الصيغ بقت كلها متغطية.
  if (!/(?:أحدث|احدث|آخر|اخر|أخر|اخير|أخير)\s*(?:إصدار|اصدار|نسخة|نسخه)|latest\s+(?:version|release|stable)|\bLTS\b|(?:version|إصدار|اصدار|نسخة)\s+(?:of|من)?\s*(?:node|python|php|npm)/i.test(t)) return null;
  const feed = RELEASE_FEEDS.filter(f => f.re.test(t))[0];
  if (!feed) return null;
  try {
    const r = await capped(fetch(feed.url, { headers: { 'user-agent': 'mansati-platform/1.0' } }), 4000);
    if (!r || !r.ok) return null;
    const list = await r.json();
    if (!Array.isArray(list) || !list.length) return null;
    const clean = (v) => String(v || '').replace(/^v/, '');
    const stable = list.filter(x => x && x.version && !/-/.test(x.version))[0];
    const lts = list.filter(x => x && x.version && x.lts && !/-/.test(x.version))[0];
    if (!stable) return null;
    return {
      name: feed.name, url: feed.url,
      latest: clean(stable.version), date: stable.date || null,
      lts: lts ? { v: clean(lts.version), name: String(lts.lts), date: lts.date || null } : null,
    };
  } catch (e) { return null; }
}
// سؤال «أحدث إصدار»: الموديل كان بياخد أول رقم في جدول المصدر ويسمّيه الأحدث، والجدول فيه صفوف
// أحدث منه — رقم قديم متزيّن باستشهاد، وده أسوأ من إنه يقول مش عارف. لو الرقم اللي في الجملة أقل من
// أعلى رقم ظاهر في نفس المصادر، الجملة بتتبدّل بسطر صادق بيقول الحقيقة عن الجدول بدل التخمين.
const LATEST_CLAIM = /(?:أحدث|آخر|احدث)\s+(?:إصدار|نسخة|اصدار|نسخه)/;
// أرقام النسخ بس: رقم بعد اسم منتج أو كلمة «إصدار/نسخة/v». أي رقم في الصفحة (تاريخ، 64-bit، سعر)
// مش نسخة، ولو اتعدّ كان هيولّد تحذير غلط.
const verNums = (s) => (String(s || '').match(/(?:node\.js|nodejs|npm|python|php|\bv|الإصدار|إصدار|نسخة|version)\s*(\d{1,2})(?:\.\d{1,3})*/gi) || []).map(v => Number(String(v).match(/(\d{1,2})(?:\.\d{1,3})*/)[1]));
function guardLatest(text, hits) {
  const t = String(text || '');
  if (!t || !LATEST_CLAIM.test(t)) return t;
  const ev = (hits || []).map(h => String(h.body || h.text || '')).join('\n');
  const evNums = verNums(ev);
  if (!evNums.length) return t;
  const evMax = Math.max.apply(null, evNums);
  let changed = false;
  const out = t.split('\n').map(function (line) {
    if (!LATEST_CLAIM.test(line)) return line;
    const nums = verNums(line);
    if (!nums.length) return line;
    if (Math.max.apply(null, nums) >= evMax) return line;
    changed = true;
    const cite = (line.match(/\[\d+(?:\s*[,،]\s*\d+)*\]/) || [])[0] || '';
    return 'المصدر فيه أكتر من إصدار، وأعلى إصدار ظاهر فيه ' + evMax + '.x. مش هأكد إن رقم معيّن هو الأحدث إلا لو المصدر قالها بنفسه' + (cite ? ' ' + cite : '') + '.';
  });
  return changed ? out.join('\n') : t;
}
// سطر تعليمات اتكتب للموديل وظهر في الرد: «مش لاقي حاجة حديثة أوثِق فيها، جرّب تسأل بطريقة تانية»
// كان تعليمة حرفية زمان، ولحد دلوقتي الموديل بيرميها جوّه الإجابة. أي سطر زي ده بيتشال،
// طالما الرد فيه كلام تاني — الرد مش بيتساب فاضي.
const META_LINE = /(?:^|\n)[^\n]*(?:مش\s+لاقي\s+حاجة\s+حديثة|جرّب\s+تسأل\s+بطريقة\s+تانية|قول\s+بالحرف|ممنوع\s+تمامًا)[^\n]*(?=\n|$)/g;
function stripMeta(text) {
  const t = String(text || '');
  const out = t.replace(META_LINE, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return out || t;
}
// صفحة توضيح، أو صفحة عنوانها مش حامل الاسم التقني نفسه، مش مصدر لسؤال عنه: «Node.js» لازم يسيب
// صفحة Node.js ويسيب «Node (disambiguation)» و«Lymph node» برّه.
function preferTech(q, docs) {
  let list = (docs || []).filter(d => !/disambiguation|توضيح|التوضيح/i.test(String(d.title || '')));
  const tech = (String(q).match(/[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)+/g) || []).map(t => t.toLowerCase());
  if (!tech.length) return list;
  const titled = list.filter(d => { const t2 = String(d.title || '').toLowerCase(); return tech.some(t => t2.includes(t)); });
  return titled.length ? titled : list;
}
const relevantOnly = (q, docs) => { const ts = relTerms(q); if (!ts.length) return docs || []; return (docs || []).filter(d => { const hay = normW(d.title || '') + ' ' + normW(String(d.text || d.body || '').slice(0, 400)); return ts.some(t => hasTerm(hay, t)); }); };
// ٦٠ ثانية كانت أقل من زمن التوليد الفعلي للأدوات الطويلة (الـQA استنى ٦٥ وشاف 504).\n// builder.js شغال بـ١٢٠ على نفس الباقة، فبنرفعها لنفس الرقم.\nexport const config = { maxDuration: 120, api: { bodyParser: { sizeLimit: '4mb' } } };
export default async function handler(req, res) {
  const T0 = Date.now();
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  // جسم الطلب المكسور كان بيرجع 400 من غير أي كلام، فالشاشة تفضل ساكتة. بقى ليها رسالة زي أي خطأ تاني.
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ ok: false, error: 'الطلب مش مفهوم', reply: 'مش قادر أقرا الطلب ده — جرّب تبعت رسالتك تاني.' });
  }
  const { messages = [], useSearch = false, allSources = false, fileText = '', image = '', debug = false, stream = false, memory = [], persona = '', style = '', mode = '', focus = false, feedback = [], tool = false, projects = [] } = req.body || {};
  // An empty request used to buy a full model call and a counter tick. Nothing to answer means
  // nothing to spend: answer it here, before the limiter and before the model.
  const hasText = Array.isArray(messages) && messages.some(m => String((m && m.content) || '').trim());
  if (!hasText && !String(fileText || '').trim() && !String(image || '').trim()) {
    return res.status(400).json({ ok: false, error: 'مفيش رسالة', reply: 'اكتب رسالتك الأول وأنا هرد عليك.' });
  }
  // حد المعدل ده على مستوى الـIP، وكان بيحسب المستخدم المسجّل زي الزائر: ٣٠ طلب في ١٠ دقايق
  // لمحمد معناها «طلبات كثيرة» وهو مش غلطان — ولو على شبكة مشتركة (موبايل/جامعة) الأسوأ.
  // المسجّل بياخد سقف أعلى (٩٠) وحدّه الحقيقي هو حد حسابه اليومي (٢٥٠) اللي بيتحقق من التوكن.
  const ipMax = String(req.headers.authorization || '').startsWith('Bearer ') ? 90 : 30;
  if (!rateLimit(req, res, ipMax, 600000)) return;
  if (!(await quota(req, res, 'chat'))) return;
  const trace = [];
  // نتايج البحث: متعرّفة هنا (مش جوه بلوك البحث) لأن مسار الرد العادي بيستخدمها بعد البلوك،
  // وكانت undefined برّه البلوك → ReferenceError و500 على كل طلب من غير stream.
  let hits = [];
  let msgs = messages.slice(-20).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 8000) }));
  let sources = [];
  let searched = false;
  // A link the answer never cites is not a source for it, and a wrong link is worse than none: the
  // reply's own [n] markers decide which sources are shown. A live rate is the answer itself, so it
  // always stays. Nothing cited means no sources block at all.
  // المصادر اللي بتتعرض للمستخدم = كل اللي البحث رجّعه فعلًا، وبنفس ترتيب الأرقام اللي الموديل
  // شافها في الأدلة. كده أي [n] في الرد بيقابل لينك موجود في القايمة، وعدد «المصادر (N)» بيساوي
  // عدد اللينكات بالظبط. قبل كده كانت القايمة بتتفلتر بالاستشهادات، فـ[n] كان بيشاور على لينك
  // تاني أو على ولا حاجة، والعدد ما كانش بيطابق.
  // الشريحة بتظهر بس لمصدر استشهاده فضل في النص. المصدر اللي اتشال استشهاده لأنه مش بيدعم الجملة
  // ماينفعش يفضل معروضًا تحتها كأنه بيدعمها.
  let citedNow = null;
  const citedIdx = (t) => {
    const set = new Set();
    String(t || '').replace(/\[(\d+(?:\s*[,،]\s*\d+)*)\]/g, (m, g) => {
      String(g).split(/[,،]/).forEach(n => { const v = parseInt(n.trim(), 10); if (v > 0) set.add(v); });
      return m;
    });
    return set;
  };
  const panelSources = () => {
    if (citedNow && citedNow.size) return sources.slice(0, 8).filter((s, i) => citedNow.has(i + 1));
    return sources.slice(0, 8);
  };
  // تنظيف الاستشهادات: أي رقم برّه نطاق المصادر الحقيقية بيتشال. صفر مصادر = مفيش أي [n] خالص.
  // تنضيف خفيف جدًا: ممنوع نلمس المسافات المتكررة، لأنها هي مسافات تنسيق الكود (بايثون)
  // في ردود الشات. بنشيل بس المسافة اللي فضلت مكان الاستشهاد والمسافة اللي قبل علامة الترقيم.
  const tidy = (t) => String(t || '')
    .replace(/[ \t]+([.،,؛:!؟])/g, '$1')
    .replace(/([.،,؛])[ \t]*و[ \t]*([.،])/g, '$2')
    .replace(/[ \t]+و[ \t]*([.،])/g, '$1');
  const stripCites = (text, max) => tidy(String(text || '').replace(/([ \t]?)\[(\d{1,2}(?:\s*[,،]\s*\d{1,2})*)\]/g, (m, sp, inner) => {
    const keep = inner.split(/\s*[,،]\s*/).map(Number).filter(n => max > 0 && n >= 1 && n <= max);
    // الاستشهاد الصحيح بيرجع بمسافته زي ما كانت، والمتشال بياخد المسافة اللي قبله معاه.
    return keep.length ? sp + '[' + keep.join(', ') + ']' : '';
  }));
  // عبارات «بحسب المصدر الرسمي» من غير أي مصدر: بتتشال، لأنها بتوحي بمصدر مش موجود.
  const stripClaims = (text) => String(text || '')
    .replace(/(بحسب|حسب|وفقًا ل|وفقا ل|طبقًا ل|طبقا ل|وفق|طبق)\s+(المصدر|المصادر|الموقع|الجدول|جدول|التقرير|تقرير|الوثيقة|الصفحة|صفحة|المقال|مقال|البيانات|بيانات)(?:\s+\S+)?\s*(الرسمي|الرسمية|الرسميين)?\s*[،,:]?\s*/g, '')
    .replace(/\[\s*المصدر\s*\]/g, '')
    .replace(/[ \t]{2,}/g, ' ');
  // سطر صادق وثابت (مش من الموديل) لما البحث ميرجعش أي نتيجة موثوقة.
  const NO_SRC_LINE = 'البحث اشتغل على السؤال ده بس مجابش أي نتيجة موثوقة، فاللي جاي من معرفة المحرك وممكن يكون قديم.';
  const ownIds = new Set();
  const trackIngest = r => { try { for (const s of (r && r.saved) || []) if (s && s.doc_id) ownIds.add(s.doc_id); } catch {} };
  // «عامل إيه النهاردة؟» كانت بتعدّي على البحث لأن «النهاردة» مش في القايمة، فالسيرفر بيدوّر
  // ويرجّع مصدر مالوش علاقة (صفحة فيلم اسمه «هو النهاردة ايه»). القاعدة: التحية بترد من غير بحث،
  // وأي كلمة زيادة زي «النهاردة» مش سبب كافي ندور عشانها.
  const GREET = /(?:^|\s)(?:عامل|عاملة|عاملين|إزيك|ازيك|إيه\s*أخبارك|ايه\s*اخبارك|اخبارك|أخبارك|شخبارك|كيف\s*حالك|كيفك|صباح\s*الخير|مساء\s*الخير|الحمد\s*لله|تصبح\s*على\s*خير|وحشتني|نورت)(?=[\s؟?،!.]|$)/;
  // «النهاردة الجو عامل إيه» تحية في شكلها وسؤال طقس في معناه: الطقس والأخبار محتاجين بحث مهما كانت الصيغة ودّية.
  const NEEDS_OUTSIDE = /(?:الجو|الطقس|درجة\s*الحرارة|الأخبار|اخبار|أسعار|اسعار|سعر|مباراة|نتيجة|نتائج)/;
  const smallTalk = q => { const t = String(q || '').trim(); if (!t || t.length > 60) return false; const words = t.replace(/[!.,؟?،]/g, ' ').split(/\s+/).filter(Boolean); if (!words.length) return false; if (words.length <= 5 && GREET.test(t) && !NEEDS_OUTSIDE.test(t)) return true; if (words.length > 4) return false; const G = new Set(['اهلا','أهلا','اهلين','السلام','عليكم','ورحمة','الله','وبركاته','سلام','هاي','هلا','صباح','مساء','الخير','شكرا','شكرًا','متشكر','تسلم','تمام','ازيك','إزيك','عامل','ايه','يا','استاذ','hi','hello','hey','thanks','thank','you','ok','okay','good','morning','evening','كيفك','كيف','حالك','اخبارك','أخبارك','بخير','الحمد','الحمدلله','عاملة','عاملين','يومك','ماشي','طيب','اكيد','أكيد','بالتوفيق','تصبح','وحشتني']); return words.every(w => G.has(w.toLowerCase())); };
  // A search runs only when the message really needs live facts or the user asked for sources.
  // The client's web switch is an explicit request, so it still forces a search when it is on.
  const lastQ = msgs.length ? String(msgs[msgs.length - 1].content || '') : '';
  // السويتش في الواجهة معناه «مسموح تبحث»، مش «ابحث على كل رسالة»: لو مفتوح السيرفر هو اللي يقرر
  // بـneedsSearch، ولو مقفول مفيش بحث خالص. العميل اللي مايبعتش العلامة خالص بيفضل على needsSearch.
  // useSearch: true = «خد قرارك أنت» (السيرفر يستخدم needsSearch)، false = «متبحثش خالص»،
  // ولو العميل ما بعتش العلامة خالص بنعتبر البحث مسموح.
  // صورة مرفقة = الدليل هو الصورة. البحث على الإنترنت كان بيشتغل على كلمة في السؤال
  // («الأشكال») ويطنّش الصورة خالص، فالرد يبقى مصادر مالهاش علاقة.
  const searchAllowed = (req.body && req.body.useSearch === false) ? false : !image;
  // أدوات الكتابة (بوست، إعادة صياغة، خطة، ترجمة) مش بتحتاج بحث، وكانت بتقع في رسالة «مش لاقي حاجة
  // حديثة» بدل ما تكتب. فلما الطلب أداة، مفيش بحث خالص.
  // «وفولي المصادر» لوحدها مش سؤال: البحث لازم يمشي على موضوع الرسالة اللي قبلها. قبل كده
  // needsSearch مكانش بيعرفها فماكانش في بحث خالص، والعميل كان بيحط «مفيش مصادر موثوقة» تحت
  // إجابة واثقة عن كانبيرا — ادّعاء عن الدنيا إنه مفيش مصادر وهي موجودة.
  const prevUserQ = (() => {
    for (let i = msgs.length - 2; i >= 0; i--) {
      const m0 = msgs[i];
      if (m0 && m0.role === 'user' && String(m0.content || '').trim()) return String(m0.content);
    }
    return '';
  })();
  const SRC_ONLY = /^\s*(?:و|ثم)?\s*(?:هات|قولي|قولى|فولي|فولى|عايز|عاوز|اديني|إديني|عطيني|وريني|ورينى|فين|ايه|إيه|اعرض|اظهر)?\s*(?:لي|لى)?\s*(?:المصادر|مصادر|الروابط|روابط|المراجع|مراجع|اللينكات|لينكات)\s*[؟?.!]*\s*$/;
  const srcOnly = !!prevUserQ && SRC_ONLY.test(lastQ);
  const searchAsk = srcOnly ? prevUserQ : lastQ;
  // allSources معناها «ابحث فعلاً»: وكيل البحث ومساعد البحث بيبعتها مع كل طلب. كانت بتتقرأ من
  // الـbody وتترمي، فكان الوكيل بيرجّع موجز من غير مصادر وهو مكتوب عليه «بمصادره». لما العميل
  // يطلب بحث صريح، البحث بيحصل بغض النظر عن تخمين needsSearch.
  // طلب التخطيط/الكتابة («اعمل جدول مذاكرة»، «اكتبلي رسالة») مش سؤال عن الدنيا: البحث فيه
  // بيرجع صفر مصادر فيتحط قبله سطر «البحث مجابش نتيجة موثوقة» على إجابة سليمة. لو الشخص طلب
  // مصادر بنفسه (srcOnly / allSources) بنحترم طلبه، غير كده التخطيط بيتجاوب من غير بحث.
  // طلب التخطيط/الكتابة: بيحدد إن البحث مالوش لازمة هنا (ومش محتاج أخبار).
  const planning = /جدول|خطة|خطط|روتين|نظام|اكتب|اكتبلي|رسالة|موضوع|تلخيص|لخص/i.test(String(lastQ || ''));
  const doSearch = !!(msgs.length && !smallTalk(searchAsk) && !tool && searchAllowed
    && (srcOnly || allSources || (needsSearch(lastQ) && !planning)));
  // One overall deadline for the whole request, inside the 120s function ceiling:
  // search, curriculum and every provider attempt draw from the same budget instead
  // of each starting a fresh clock (stream 40s + a second full chain used to stack).
  // Long work (tools, research, images) keeps a longer budget than plain chat.
  // سقف زمني للرد: مزوّد معلّق كان بياخد ٣٨ ثانية على سؤال واحد.
  // الأدوات والصور لسه بتاخد وقتها، والشات بقى ٢٢ ثانية مع بحث و١٦ من غيره.
  const TOTAL_MS = (tool || image) ? 100000 : (doSearch ? 22000 : 16000);
  const leftMs = () => TOTAL_MS - (Date.now() - T0);
  const modelBudget = () => Math.max(1000, leftMs() - 3000); // reserve for writing the reply out
  if (doSearch) {
    searched = true;
    // الأدوات بتحط تعليمة تنسيق في آخر السؤال («جاوب باختصار… واذكر رقم المصدر [1] [2]»)، وكانت
    // بتتحسب كلمات بحث مع السؤال نفسه، فسؤال «آخر إصدار من Node.js» بيتحوّل لخليط. بنشيل الأقواس
    // وطلب التنسيق قبل بناء استعلام البحث.
    const cleanAsk = t2 => String(t2 || '')
      .replace(/[\uff08(][^()\uff08\uff09]{0,240}[)\uff09]/g, ' ')
      .replace(/(جاوب|اذكر|اكتب|اختصر|لخّص|باختصار|رقم المصدر)[^\n]{0,140}$/i, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    const q = cleanAsk(searchAsk) || searchAsk;
    hits = []; let newsHits = [];
    // سقف زمني لخطوة البحث كلها: كل نداء شبكة جوه البحث بياخد وقت، والرد ماينفعش يفضل معلّق
    // على مصدر بطيء. ٧ ثواني للبحث كله، وكل خطوة بتاخد من الفاضي بس.
    // ⚠️ كان `leftMs() - 45000` — لما سقف الرد كله بقى ٢٢ ثانية، الطرح ده بقى سالب
    // فميزانية البحث بقت صفر، وكل نداء بحث بيرجع فورًا null، فالمصادر بقت صفر على كل سؤال.
    // الميزانية بقت من الوقت الفعلي المتبقي مع حجز ٨ ثواني للموديل يكتب الرد.
    const SEARCH_BUDGET = Math.max(0, Math.min(4500, leftMs() - 8000));
    const t0 = Date.now();
    const left = () => SEARCH_BUDGET - (Date.now() - t0);
    const capped = (p, ms) => Promise.race([p, new Promise(r => { const t = setTimeout(() => r(null), Math.max(0, Math.min(ms, left()))); if (t.unref) t.unref(); })]);
    // اسم الموضوع بالإنجليزي كان بيتحسب ٤ مرات في نفس الطلب. مرة واحدة وكفاية.
    let enTopic;
    const enOnce = async () => { if (enTopic === undefined) { try { enTopic = (await capped(englishTopic(q), 2500)) || ''; } catch { enTopic = ''; } } return enTopic; };
    // arXiv فهرس أبحاث إنجليزي، فبيتبعت له السؤال العلمي بس. «دراس» كانت بتخلي أي «دراسة» سؤال علمي،
    // وسؤال زي «أحدث إصدار من Node.js» كان بيروح لـarXiv ويرجع بورقة مالهاش علاقة.
    const sciQ = /arxiv|paper|ورق(ة|ه) بحث|بحث علمي|فيزياء|كيمياء|أحياء|احياء|فضاء|فلك|astro|quantum|نسبي|مريخ|جينات|DNA|RNA|خلية|ذرة|طب|علاج|مرض/i.test(q);
    try { hits = (await capped(kbSearch(q, 6), 2500)) || []; } catch (e) { if (debug) { try { trace.push('kb1-err:' + String(e.message || e).slice(0, 40)); } catch (e2) {} } }
    // Nothing useful in the index yet: ingest from the free sources first, then search again.
    // «أخبار» و«النهاردة» كانوا مش داخلين، فسؤال الأخبار ما كانش بيلمس الـRSS أصلاً ويرجع بدون لينكات.
    // كلمات السؤال اللي ليها دلالة (من غير كلمات عامة زي «the/what/latest/أحدث»). أي خبر — جديد
    // أو متخزّن في الـKB — لازم يشارك واحدة منها، وإلا مش مصدر.
    const keyTerms = (() => {
      const STOP = /^(معلومات|احدث|أحدث|افضل|أفضل|اصدار|إصدار|اخبار|أخبار|عن|على|في|من|ايه|إيه|هو|هي|اللي|التي|الذي|the|a|an|of|to|in|on|for|and|or|with|is|are|was|were|be|been|what|which|who|how|when|where|why|does|do|did|from|at|by|as|it|its|this|that|these|those|about|into|than|then|there|their|you|your|can|could|should|would|will|may|might|must|not|no|also|most|more|best|top|good|great|any|all|some|just|only|very|much|many|one|two|get|got|use|using|used|make|made|new|need|want|know|tell|me|my|we|our|us|latest|newest|recent|today|news|headlines|version)$/i;
      const latin = (q.match(/[A-Za-z][A-Za-z0-9.+#-]{1,}/g) || []).map(t => t.toLowerCase())
        .flatMap(t => [t, ...t.split(/[.+#-]+/)]).filter(t => t.length >= 2 && !STOP.test(t));
      const ar = (q.match(/[\u0600-\u06ff]{4,}/g) || []).filter(w => !STOP.test(w));
      return [...new Set([...latin, ...ar])];
    })();
    // «اليوم» في العربي معناها كتير «في اليوم» مش «النهاردة»: سؤال «جدول مذاكرة لـ٣ مواد في اليوم»
    // كان بيسحب أخبار وياخد ٢١ ثانية. الأخبار بقت للأسئلة الإخبارية والتخطيط/الكتابة مستثناة.
    const newsy = /أحدث|احدث|آخر أخبار|اخر اخبار|أخبار|اخبار|خبر|عاجل|latest|recent|newest|news|headlines/i.test(q);
    const recency = (newsy || /النهاردة|النهارده/i.test(q)) && !planning;
    // الاستعلام الكامل («مين كتب رواية مئة عام من العزلة؟») بيرجع صفحات عامة («رواية»، «أوبلوموف»).
    // بنجرب كمان استعلام بالاسم المحدد بس، والاسم بالإنجليزي لو الاسم علم.
    const entQ = (() => {
      const GEN = /^(روايه|رواية|كتاب|فيلم|اطول|أطول|اكبر|أكبر|اصغر|أصغر|العالم|عدد|سكان|مين|من|هو|هي|كتب|مؤلف|اكتشف|مكتشف|امتي|إمتى|متى|فين|أين|كام|إيه|ايه|ما|هي)$/;
      const w = q.replace(/[؟?]/g, ' ').split(/\s+/).filter(x => x.length >= 3 && !GEN.test(x));
      return [...new Set(w)].slice(0, 3).join(' ');
    })();
    if (hits.length < 3 && entQ && entQ !== q && left() > 1200) {
      try { const h2 = (await capped(kbSearch(entQ, 6), 1800)) || []; if (h2.length) hits = [...hits, ...h2]; } catch {}
    }
    // الاسم بالإنجليزي كمان: صفحات كتير في الفهرس عنوانها إنجليزي والاسم العلم ليه مقابل واحد.
    if (hits.length < 3 && left() > 1200) {
      try {
        const en = await enOnce();
        if (en && en !== q) { const h3 = (await capped(kbSearch(en, 4), 1500)) || []; if (h3.length) hits = [...hits, ...h3]; }
      } catch {}
    }
    if (hits.length < 3 && left() > 1500) {
      try { trackIngest(await capped(kbIngest(q, sciQ ? 'arxiv' : 'wikipedia'), 3500)); } catch {}
      try { hits = (await capped(kbSearch(q, 6), 2000)) || hits; } catch {}
    }
    // "Latest / newest" questions need today's headlines, not an encyclopedia snapshot. The RSS
    // feeds are keyless and cached for ten minutes; a dead feed just contributes nothing.
    if (recency && left() > 1000) {
      // Headlines are used straight from the feeds: they need no embeddings, so a news answer keeps
      // its links even when the embedding quota is used up for the day.
      try {
        let en = await enOnce();
        newsHits = ((await capped(newsSearch(q, en), 2500)) || []).map(d => ({ ...d, doc_id: 'news:' + d.url, score: 0.9 }));
        // نتايج الأخبار كانت بتتضاف بعد كل فلاتر الصلة، فأي خبر مالوش علاقة بالسؤال كان بيوصل
        // كمصدر رقم ١ (بلاغ محمد: «أحدث إصدار من Node.js» طلع معاه ورقة arxiv عن حاجة تانية).
        // الفلتر هنا قبل الضم، على السؤال أو عنوانه الإنجليزي.
        const newsFloor = en ? [q, en] : [q];
        // خبر إخباري لازم يشارك كلمة مميزة من السؤال نفسه (اسم أو إصدار أو رقم)، مش أي كلمة عابرة.
        // لو مفيش كلمة مميزة، مفيش خبر يتحسب مصدر. (كان بيكفي أي كلمة مشتركة، فخبر عن سوق العمل
        // عدّى كمصدر لسؤال عن إصدار Node.js.)
        const STOP_AR = /^(معلومات|احدث|أحدث|افضل|أفضل|اصدار|إصدار|اخبار|أخبار|عن|على|في|من|ايه|إيه|هو|هي|اللي|التي|الذي)$/;
        // نفس المشكلة هنا: «the» و«what» كانوا بيتحسبوا كلمة مميزة، فأي عنوان إنجليزي كان بيعدّي.
        const STOP_EN = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'with', 'is', 'are', 'was', 'were',
          'be', 'been', 'what', 'which', 'who', 'how', 'when', 'where', 'why', 'does', 'do', 'did', 'from', 'at', 'by', 'as',
          'it', 'its', 'this', 'that', 'these', 'those', 'about', 'into', 'than', 'then', 'there', 'their', 'you', 'your', 'can',
          'could', 'should', 'would', 'will', 'may', 'might', 'must', 'not', 'no', 'also', 'most', 'more', 'best', 'top', 'good',
          'great', 'any', 'all', 'some', 'just', 'only', 'very', 'much', 'many', 'one', 'two', 'get', 'got', 'use', 'using',
          'used', 'make', 'made', 'new', 'need', 'want', 'know', 'tell', 'me', 'my', 'we', 'our', 'us', 'latest', 'newest',
          'recent', 'today', 'news', 'headlines']);
        const okEn = t => t.length >= 3 && !STOP_EN.has(t);
        const distinct = [...new Set([
          ...(q.match(/[A-Za-z][A-Za-z0-9.+#-]{1,}/g) || []).map(t => t.toLowerCase()).flatMap(t => [t, ...t.split(/[.+#-]+/)]).filter(okEn),
          ...(q.match(/[\u0600-\u06ff]{4,}/g) || []).filter(w => !STOP_AR.test(w)),
          ...(String(en || '').match(/[A-Za-z][A-Za-z0-9.+#-]{2,}/g) || []).map(t => t.toLowerCase()).filter(okEn)
        ])];
        newsHits = distinct.length ? newsHits.filter(n => {
          const hay = ((n.title || '') + ' ' + (n.summary || n.text || n.body || '')).toLowerCase();
          return distinct.some(t => hay.includes(t));
        }) : [];
      try { if (debug) trace.push('news:' + newsHits.length + ':' + String(globalThis.__feedDiag || 'no-feed-log').slice(0, 160)); } catch (e0) {}
      } catch {}
      try { trackIngest(await capped(kbIngest(q, 'news'), 2000)); } catch {}
      try { hits = [...((await capped(kbSearch(q, 4), 1500)) || []), ...hits]; } catch {}
      // أوراق arXiv للسؤال العلمي بس، وبميزانية صغيرة. البحث الإنجليزي المكرر اتشال.
      if (sciQ && left() > 1200) {
        const en = await enOnce();
        if (en) {
          try { trackIngest(await capped(kbIngest(en, 'arxiv', { fresh: true }), 2500)); } catch {}
          try { hits = [...((await capped(kbSearch(en, 3), 1200)) || []), ...hits]; } catch {}
        } else {
          try { trackIngest(await capped(kbIngest(q, 'arxiv', { fresh: true }), 2500)); } catch {}
        }
      }
    }
    // Last resort: the same entity queries and country-aware scoring the agent uses, so a plain
    // sentence ("تقرير عن الطاقة الشمسية في مصر") still finds real Wikipedia pages.
    if (!hits.length && left() > 2000) {
      try {
        const pages = (await capped(searchPages({ goal: q, raw: q, searchRich }), 3000)).pages || [];
        hits = pages.map(o => ({ title: o.title, text: o.extract, body: o.extract, url: o.url, published: null, reliability: 3, score: 0.5, src: 'wikipedia' }));
      } catch {}
    }
    // Relevance floor: every item must share a real term with the question (or with its English
    // topic name). Anything else is dropped instead of being handed to the model as evidence.
    if (hits.length) {
      const floor = [q];
      if (/[\u0600-\u06ff]/.test(q)) { const enq = await enOnce(); if (enq) floor.push(enq); }
      // عنوان خبر إنجليزي عن نفس الموضوع مالوش كلمة عربية مشتركة مع السؤال، فكان بيتشال هنا
      // وده كان بيسيب المستخدم بمصادر صفر. فيد البحث نفسه اختار الخبر للسؤال، فبيفضل.
      // خبر RSS كان بيفلت من فلتر الصلة، فخبر مالوش علاقة بالسؤال كان بيوصل كأنه مصدر رقم ١
      // (بلاغ محمد عن «أحدث إصدار من Node.js»). الخبر لازم يشارك السؤال أو عنوانه الإنجليزي.
      let rssFloor = floor;
      if (/[\u0600-\u06ff]/.test(q)) { const enq2 = await enOnce(); if (enq2) rssFloor = floor.concat([enq2]); }
      // خبر RSS لازم يشارك كلمة مميزة من السؤال (اسم أو إصدار أو رقم)، مش أي كلمة عابرة.
      // لو السؤال مفيهوش كلمة مميزة أصلًا، مفيش خبر يتحسب مصدر.
      const STOP_AR = /^(معلومات|احدث|أحدث|افضل|أفضل|اصدار|إصدار|اخبار|أخبار|عن|على|في|من|ايه|إيه|هو|هي|اللي|التي|الذي)$/;
      const distinct = (() => {
        const latin = (q.match(/[A-Za-z][A-Za-z0-9.+#-]{1,}/g) || []).map(t => t.toLowerCase())
          .flatMap(t => [t, ...t.split(/[.+#-]+/)]).filter(t => t.length >= 2);
        const ar = (q.match(/[\u0600-\u06ff]{4,}/g) || []).filter(w => !STOP_AR.test(w));
        const en = (rssFloor.slice(1).join(' ').match(/[A-Za-z][A-Za-z0-9.+#-]{2,}/g) || []).map(t => t.toLowerCase());
        return [...new Set([...latin, ...ar, ...en])];
      })();
      hits = hits.filter(h => {
        if (h.src !== 'rss') return floor.some(f => relevantOnly(f, [h]).length);
        if (!distinct.length) return false;
        const hay = ((h.title || '') + ' ' + (h.text || h.body || '')).toLowerCase();
        return distinct.some(t => hay.includes(t));
      });
    }
    // Only documents ingested for this question, or genuinely similar hits, may be used as evidence.
    // `|| h.src === 'rss'` كان بيخلي أي خبر متخزّن في الـKB يعدّي بلا أي صلة، وأي دمج تاني لـkbSearch
    // بعد فلتر الصلة كان بيرجّعه. دلوقتي الخبر لازم يشارك كلمة مميزة من السؤال نفسه، متخزّن أو جديد.
    if (hits.length) hits = hits.filter(h => {
      if (h.src === 'rss' || h.src === 'news') {
        if (!keyTerms.length) return false;
        const hay = ((h.title || '') + ' ' + (h.text || h.body || '')).toLowerCase();
        return keyTerms.some(t => hay.includes(t));
      }
      return ownIds.has(h.doc_id) || (Number(h.score) || 0) >= 0.38;
    });
    // Measured: the KB can return hits that every filter then drops, leaving zero sources for a
    // question Wikipedia answers well. Retry with the entity-query retrieval AFTER the filters.
    if (!hits.length && left() > 1500) {
      try {
        const pages = (await capped(searchPages({ goal: q, raw: q, searchRich }), 2500)).pages || [];
        hits = pages.map(o => ({ title: o.title, text: o.extract, body: o.extract, url: o.url, published: null, reliability: 3, score: 0.5, src: 'wikipedia' }));
        hits = hits.filter(h => relevantOnly(q, [h]).length || relevantOnly(h.title, [h]).length);
      } catch (e) { try { trace.push('fallback-fail:' + String(e.message || e).slice(0, 60)); } catch {} }
    }
    if (newsHits.length) hits = [...newsHits, ...hits.filter(h => !newsHits.some(n => n.url === h.url))];
    // Ranking: relevance first, then source reliability and freshness, then drop weak tails so a
    // namesake (a club called المريخ) does not sit beside the planet.
    if (hits.length) {
      const rank = h => {
        const rel = Number(h.reliability) || 3;
        let r = (Number(h.score) || 0) * (1 + (5 - rel) * 0.06);
        if (h.published) { const age = (Date.now() - new Date(h.published).getTime()) / 86400000; if (age >= 0 && age < 500) r += 0.04; }
        return r;
      };
      hits = hits.slice().sort((a, b) => rank(b) - rank(a));
      const top = rank(hits[0]);
      hits = hits.filter(h => rank(h) >= top * 0.8).slice(0, 8);
    }
    // A shown source must be about the question. A page that only mentions a word in passing is not
    // a source: better to answer from knowledge with no links than to show a wrong link.
    if (hits.length) {
      // مصطلحات السؤال العربي ومصطلحات ترجمته الإنجليزي بيتحسبوا كبديلين، مش مجموع واحد:
      // «من هو اينشتاين» كانت بتدي ٣ مصطلحات (اينشتاين + albert + einstein) فالحد الأدنى يبقى ٢،
      // وصفحة «ألبرت أينشتاين» العربية بتطابق واحد بس فبتتشال — رغم إنها الصفحة الصح بالظبط.
      const arTerms = topicTerms(q);
      const enTerms = [];
      if (/[\u0600-\u06ff]/.test(q)) { const enq = await enOnce(); if (enq) enTerms.push(...topicTerms(enq)); }
      const terms = [...arTerms, ...enTerms];
      const needFor = (list) => (list.length >= 3 ? 2 : 1);
      if (terms.length) {
        // كلمة عامة زي «version» أو «إصدار» بتدعم المطابقة بس مابتعملهاش لوحدها: من غير كده
        // «Linux kernel version history» بيبقى مصدر لسؤال عن إصدار Node.js.
        const GENERIC = new Set(['version', 'versions', 'release', 'releases', 'update', 'updates', 'latest', 'newest',
          'history', 'news', 'اصدار', 'إصدار', 'نسخه', 'نسخة', 'تحديث', 'اخبار', 'أخبار', 'تاريخ']);
        // «فيثاغورث» في السؤال و«فيثاغورس» في العنوان: مطابقة من غير الحرف الأخير للكلمات الطويلة.
        const hasW = (key, w) => key.includes(w) || (w.length >= 6 && key.includes(w.slice(0, -1))) || synOf(w).some(a => key.includes(a));
        const matches = (key, list) => {
          if (!list.length) return false;
          const got = list.filter(w => hasW(key, w));
          return got.length >= needFor(list) && got.some(w => !GENERIC.has(w));
        };
        const strong = hits.filter(h => {
          // `if (h.src === 'rss') return true;` كان بيسيب أي خبر يعدّي بلا أي صلة — ده اللي كان
          // بيرجّع أخبار الذكاء الاصطناعي كمصدر لسؤال عن Node.js. الخبر بيتعامل زي أي مصدر تاني.
          // المقارنة على العنوان بس كانت بترمي مصادر صح: صفحات عنوانها لاتيني أو بصيغة تانية
          // غير صيغة السؤال («One Hundred Years of Solitude» مقابل «مئة عام من العزلة»).
          // بقينا نطابق على العنوان + اللينك + أول جزء من المقتطف.
          // العنوان + اللينك بس. المقتطف كان بيدخّل مصادر مالهاش علاقة («بائعة الكتب» كمصدر
          // لسؤال عن «مئة عام من العزلة») لأن أي صفحة بتحتوي كلمة من السؤال بتعدّي.
          const key = topicKey(String(h.title || '') + ' ' + String(h.url || '').replace(/[\/_-]+/g, ' '));
          return matches(key, arTerms) || matches(key, enTerms);
        });
        hits = strong;
        if (!hits.length) {
          trace.push('sources:dropped-irrelevant');
          // Measured: an Arabic question about an English product («ابحث عن أحدث إصدار Node.js»)
          // matches KB hits whose titles share no Arabic term, so every hit is dropped and the
          // reply ends up with no sources at all. Retry the encyclopaedia entity search and keep a
          // page whose title carries the question's own Latin name.
          try {
            const pages = ((await capped(searchPages({ goal: q, raw: q, searchRich }), 2500)) || {}).pages || [];
            // «Node.js» is two words to the index: split on dots so the title «Node.js» matches.
            const latin = [...new Set((q.match(/[A-Za-z][A-Za-z0-9.+#-]{1,}/g) || [])
              .flatMap(t => t.toLowerCase().split(/[.+#-]+/)).filter(t => t.length >= 2))];
            const rescued = pages.map(o => ({ title: o.title, text: o.extract, body: o.extract, url: o.url, published: null, reliability: 3, score: 0.5, src: 'wikipedia' }))
              .filter(h => { const key = topicKey(h.title); return latin.some(t => t.length >= 2 && key.includes(t)) || matches(key, arTerms) || matches(key, enTerms); });
            trace.push('rescue:pages=' + pages.length + ':latin=' + latin.join('+') + ':terms=' + terms.slice(0, 6).join('+') + ':kept=' + rescued.length);
            if (rescued.length) { hits = rescued; trace.push('sources:rescued-latin'); }
          } catch (e) { try { trace.push('rescue-fail:' + String(e.message || e).slice(0, 40)); } catch {} }
        }
      }
    }
    hits = preferTech(q, hits);
    hits = dropTemplateOnly(q, hits);
    // One entry per document for display (chunks of the same article collapse), full evidence in the prompt.
    const seen = new Set();
    sources = hits.filter(h => { const k = h.url || h.title; if (seen.has(k)) return false; seen.add(k); return true; })
      .map(h => ({ title: h.title, url: h.url, published: h.published || null, reliability: h.reliability || 3, snippet: String(h.body || '').slice(0, 240), score: h.score }));
    const REL = { 1: 'جهة رسمية', 2: 'بحث محكّم', 3: 'مرجع/جامعي', 4: 'صحافة', 5: 'غير موثّق' };
    // الرقم الرسمي بياخد الأولوية على أي مقال: مصدر واحد موثوق بدل جدول قديم.
    let releaseMsg = null;
    const rel = await releaseFact(lastQ, capped);
    if (rel) {
      const line = releaseLine(rel);
      sources = [{ title: rel.name + ' — فهرس الإصدارات الرسمي', url: rel.url, published: rel.date || null, reliability: 1, snippet: line, score: 1 }];
      hits = [{ title: rel.name + ' release index', src: 'nodejs.org', published: rel.date || null, reliability: 1, body: line, url: rel.url }];
      releaseMsg = { role: 'system', content: 'الرقم اللي فوق من المصدر الرسمي للمنتج نفسه، وهو الأدق: ' + line + '. استخدمه بالحرف، ومتكتبش أي رقم إصدار تاني، ومتستخدمش رقم من مقال. التاريخ اللي في السطر هو التاريخ المسجّل في فهرس الإصدارات الرسمي؛ لو ذكرته انسبه للفهرس نفسه، ومتقولش إنه تاريخ إعلان الموقع، ومتغيّرش الرقم ولا اسم الـLTS.' };
      try { trace.push('release:' + rel.name + ':' + rel.latest); } catch (e) {}
    }
    // A question that asks for a live figure (price, rate, "today") cannot be answered from an
    // encyclopaedia article. If the evidence carries no number at all, say so instead of dressing
    // the sources up as an answer.
    // «النهاردة» لوحدها مش طلب رقم: سؤال «ايه اخبار الذكاء الاصطناعي النهاردة؟» كان بيتعامل
    // كأنه سؤال سعر، وبعد ما سعر الصرف ميرجعش حاجة كانت كل المصادر بتتمسح (صفر مصادر).
    const wantsNumber = /(سعر|أسعار|اسعار|بكام|دولار|يورو|ريال|دينار|جنيه|عملة|price|rate)/i.test(lastQ);
    // Digits alone are not a live rate: an encyclopaedia article about the dollar contains plenty of
    // numbers and none of them is today's price. What matters is whether any source is a rate source.
    const liveRateSource = sources.some(s2 => /(xe\.com|investing\.com|tradingview|bloomberg|reuters|forex|exchange-?rate|currency|rates?|البنك المركزي|cbe\.org|investing)/i.test(String((s2.url || '') + ' ' + (s2.title || ''))));
    let evidenceNumbers = liveRateSource;
    // A live rate question gets a real rate from a free table, not an article about the dollar.
    let rateLine = '';
    if (wantsNumber) {
      const fx = await capped(exchangeRate(lastQ), 3000);
      if (fx && fx.ok) {
        const when = fx.updated ? ' (آخر تحديث للمصدر: ' + fx.updated + ')' : '';
        rateLine = 'سعر الصرف الحقيقي المتاح دلوقتي: 1 ' + fx.baseName + ' = ' + Number(fx.rate.toFixed(4)) + ' ' + fx.targetName + when + '. استخدم الرقم ده بالظبط واذكر وقت التحديث، ومتقربوش بطريقتك.';
        // The rate source answers the question on its own; the articles about the dollar that the
        // search happened to return are not sources for a price and must not ride along.
        sources = [{ title: 'أسعار صرف محدثة — ' + fx.base + '/' + fx.target, url: fx.source, published: fx.updated || null, reliability: 1, snippet: rateLine, score: 1 }];
        hits = [{ title: 'أسعار صرف محدثة', src: 'exchangerate-api', published: fx.updated || null, reliability: 1, body: rateLine, url: fx.source }];
        evidenceNumbers = true;
        try { if (debug) trace.push('fx:' + fx.base + fx.target + ':' + fx.rate.toFixed(3)); } catch {}
      } else if (fx && fx.reason === 'source-down') {
        rateLine = 'مصدر أسعار الصرف مش متاح دلوقتي. قول بصراحة إن السعر مش متاح الآن، من غير أي رقم ومن غير مصادر.';
      }
    }
    const rateMsg = rateLine ? { role: 'system', content: rateLine } : null;
    if (wantsNumber && !evidenceNumbers) {
      // No number anywhere: the reply is text only, with no side sources attached.
      sources = [];
      hits = [];
      msgs = [{ role: 'system', content: 'السؤال بيطلب رقم حالي (سعر أو قيمة النهاردة)، ومفيش أي رقم محدّث من مصدر حي. لازم تقول بصراحة في أول سطر إنك مش لاقي رقم محدّث دلوقتي، وتوجّه المستخدم لمصدر حي (بنك أو البنك المركزي). ممنوع تمامًا تخترع رقم، وممنوع تعتمد على ذاكرتك في سعر متغيّر، وممنوع تذكر أي مصادر أو روابط.' }, ...msgs];
    }
    // The model used to answer a search request with «مش قادر أوصل بالإنترنت», which is false and
    // embarrassing: the platform does search, the query just came back empty. Say that instead.
    if (!sources.length && !(wantsNumber && !evidenceNumbers)) {
      msgs = [{ role: 'system', content: 'البحث في المنصة اشتغل فعلًا على السؤال ده، بس مجابش نتايج موثوقة. ممنوع تمامًا تقول إنك مش بتوصل بالإنترنت أو إنك مش قادر تبحث أو إنك نموذج نصي مش متصل — الكلام ده غلط. القاعدة: جاوب من معرفتك العامة زي أي سؤال عادي، الإجابة في أول سطر مباشرة من غير أي مقدمة عن البحث أو المصادر. ممنوع تسأل الشخص «تحب أقولهالك؟» أو تستأذنه قبل ما تجاوب، وممنوع تقول «مش عارف» أو «مش لاقي» أو «معنديش مصدر» أو «مش متأكد» لحقيقة معروفة زي عاصمة بلد أو رئيس دولة أو حكومة أو مخترع أو مؤسس شركة. لو المعلومة ممكن تكون اتغيرت (منصب حالي، سعر، خبر) زوّد في الآخر سطر صغير: «من غير بحث لحظي — ممكن تكون اتغيرت». لو السؤال عن رقم متغيّر أو خبر أو سعر أو موعد، قول بصراحة إنك مش لاقي مصدر حديث تثق فيه. وممنوع أي لينكات أو مصادر مخترعة.' }, ...msgs];
    }
    // سؤال عن شخص في منصب حالي («مين رئيس وزراء إيطاليا دلوقتي») كان الموديل بيرفض يجاوب
    // ويقول «مش لاقي حاجة حديثة… تحب أقولهالك؟». القرار: آخر معلومة عنده + سطر إنها ممكن تكون اتغيرت.
    if (!sources.length && /(مين|من هو|من هي)/.test(lastQ) && /(رئيس|وزير|ملك|حاكم|مدير|محافظ|سفير)/.test(lastQ)) {
      msgs = [{ role: 'system', content: 'السؤال بيسأل عن شخص في منصب. اكتب الاسم اللي تعرفه في أول سطر بثقة، وبعدها سطر صغير: «آخر معلومة عندي — ممكن تكون اتغيرت». ممنوع ترفض الإجابة أو تقول «مش عارف» أو «مش لاقي» أو «مش متأكد»، وممنوع تسأل الشخص «تحب أقولهالك؟» قبل ما تجاوب.' }, ...msgs];
    }
    if (sources.length) {
      const ctx = hits.map((h, i) => `[${i + 1}] ${h.title} — ${h.src || 'مصدر'}${h.published ? '، ' + h.published : ''}، موثوقية: ${REL[h.reliability] || 'مرجع'}\n${String(h.body || '').slice(0, 1200)}\n${h.url || ''}`).join('\n\n');
      msgs = [{ role: 'system', content: `الأرقام المسموح بها للاستشهاد هي من [1] إلى [${sources.length}] فقط، وأي رقم خارجها ممنوع. استخدم الأدلة التالية لو كانت فعلًا بتجاوب على السؤال. دي نتايج بحث حديثة اتجابتلك دلوقتي: اعتمد عليها واستشهد بيها. ممنوع تقول إنك مش عارف أو مفيش معلومات أو مفيش اتصال بالإنترنت — عندك المصادر دي. لو مش فيها إجابة مباشرة للسؤال، قول «لقيت دي بس، ومش فيها إجابة مباشرة» واستشهد باللي عندك. استشهد برقم المصدر [n] بعد كل معلومة موجودة فعلًا في المصدر ده، واذكر تاريخ المصدر لو موجود. ممنوع تحط [n] على جملة المصدر مش بيقولها — لو مش متأكد إن الجملة من المصدر، اكتبها بلا أي استشهاد. ميّز بوضوح بين حقيقة ثابتة ونتيجة بحث وفرضية. لو الأدلة ضعيفة أو متعارضة قل ذلك بصراحة بدل التخمين، وممنوع تمامًا اختراع مصادر أو أرقام أو روابط. ابدأ بالإجابة نفسها مباشرة: ممنوع أي جملة افتتاحية عن الأدلة أو المصادر أو البحث. الأدلة المسموح بها هي المذكورة في هذه الرسالة فقط: لا تنقل معلومات ولا أرقام استشهاد من رسائل سابقة في المحادثة، ولو كان السؤال عن موضوع مختلف فتجاهل أي مادة قديمة تمامًا:\n\n${ctx}` }, ...msgs];
      // الموديل الصغير بيتجاهل قاعدة النظام الطويلة: قياس لايف ٢٢ ديسمبر على «إيه آخر أخبار
      // الذكاء الاصطناعي النهاردة؟» رجّع ٣ مصادر حقيقية وردّ «أنا لست متصلا بالإنترنت». وبعد ما
      // حطّينا التحذير لوحده في رسالة المستخدم، ردّ «مفيش نتايج مرفقة» — لأنه مش شايف الأدلة
      // (كانت في رسالة نظام). فالأدلة نفسها بقت جوّه رسالة المستخدم.
      {
        const li3 = msgs.length - 1;
        const lm = msgs[li3];
        if (lm && lm.role === 'user' && typeof lm.content === 'string') {
          msgs = msgs.slice(0, li3).concat([{ role: 'user', content: lm.content + '\n\n[دي نتايج بحث حقيقية اتجابتلك دلوقتي — دي اللي تجاوب منها:\n' + ctx.slice(0, 6000) + '\n\nاكتب الإجابة من النتايج دي، واستشهد بـ[n] بعد كل معلومة. ممنوع تقول إنك مش متصل بالإنترنت، أو إن مفيش مصادر/نتايج مرفقة، أو إنك مش عارف — النتايج دي فوق في الرسالة دي.]' }]);
        }
      }
      // Last line the model reads before answering: an uncited answer loses its sources panel.
      msgs = [...msgs, { role: 'system', content: 'قبل ما ترسل الرد: كل معلومة جاية من الأدلة لازم يتبعها رقم المصدر [n] في نفس الجملة. الرد اللي من غير أرقام استشهاد بيتعامل كأنه من غير مصادر.' }];
    }
    // سعر الصرف الحقيقي لازم يكون آخر حاجة الموديل يقراها: قواعد الأدلة العامة فوق بتقول له
    // «تجاهل الدليل لو مش بيجاوب»، وده اللي خلّاه يرمي سعر الدولار الحقيقي ويقول مفيش معلومات.
    if (rateMsg) msgs = [...msgs, rateMsg];
    if (releaseMsg) msgs = [...msgs, releaseMsg];
  }
  // Curriculum questions are answered from the official structure index, with the book-text caveat.
  // A tool screen sends its own full instruction: the school-book context is for a student's question
  // and hijacked the README generator, which came back with a page of a textbook.
  // _curr.js drags in the curriculum index and ~2.3MB of book pages; load it only when the
  // message is actually about the curriculum, not on every cold start.
  // سؤال قصير بالعامية: من غير سياق المنهج — «ازاي اذاكر بسرعة» كان بياخد سياق المذاكرة ويطلّع رد دراسي طويل.
  // المسائل والشرح والكود والمنهج مستثنيين، فمفيش خطر إن مسألة تتقطع.
  const casualQ = String(lastQ || '').trim().length <= 60
    && !/[=∫√±]|\d\s*[-+*/^]\s*\d|اشتق|تكامل|احسب|وازن|معادلة|إعراب|اعرب|صحّح|Newton|Derivative|Integral/i.test(String(lastQ || ''))
    && !/كود|code|خطأ|error|اشرح|بالخطوات|قارن|قائمة|لخّص|لخص|اكتب|مقال|بحث|مسألة|مسائل|درس|دروس|منهج|امتحان|فصل|باب|كتاب|الكيمياء|الفيزياء|الأحياء|رياضة|إنجليزي/i.test(String(lastQ || ''));
  const curr = (!tool && !casualQ && isCurriculumQuestion(lastQ))
    ? (await import('./_curr.js')).curriculumContext(lastQ)
    : null;
  try { if (debug) trace.push('curr:' + (curr ? (curr.hits || 0) + 'hits:' + ((String(curr.system || '').includes('مقتطفات') ? 'pages' : 'nopages')) : 'none')); } catch {}
  if (curr && curr.ask && !fileText) {
    refundQuota(req, res); // no model call happens on this path, so it must not cost a unit
    // Missing grade/subject/lesson: ask for it instead of guessing a curriculum.
    if (stream) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.write(JSON.stringify({ t: 'd', v: curr.ask }) + '\n');
      res.write(JSON.stringify({ t: 'end', sources: [] }) + '\n');
      return res.end();
    }
    return res.json({ reply: curr.ask, sources: [], curriculum: { needContext: true } });
  }
  if (curr && curr.system) msgs = [{ role: 'system', content: curr.system }, ...msgs];
  if (fileText) msgs = [{ role: 'system', content: 'أرفق المستخدم مستندًا. أجب اعتمادًا عليه ولا تخترع ما ليس فيه (قد يكون مقتطفات من مستند طويل مفصولة بـ [...]):\n' + pickChunks(fileText, msgs.length ? msgs[msgs.length - 1].content : '') }, ...msgs];
  const mem = (Array.isArray(memory) ? memory : []).slice(0, 20).map(x => String(x).slice(0, 300)).filter(Boolean);
  if (mem.length) msgs = [{ role: 'system', content: 'معلومات كتبها المستخدم بنفسه عن نفسه وعن تفضيلاته (يمكنه حذفها في أي وقت). استخدمها عند الصلة فقط ولا تذكرها بدون داعٍ:\n- ' + mem.join('\n- ') }, ...msgs];
  // مشاريع المستخدم على المنصة: الواجهة بتبعت اسم المشروع وحالته بعد ما تتأكد من الحساب، عشان
  // الشات يبقى عارف شغله بدل ما يرد إنه مش عارف مشاريعه.
  const projList = Array.isArray(projects) ? projects.slice(0, 12).map(x => ({ name: String((x && x.name) || '').slice(0, 80), status: String((x && x.status) || '').slice(0, 20) })).filter(x => x.name) : [];
  if (projList.length) msgs = [{ role: 'system', content: 'دي مشاريع المستخدم على المنصة (اسم المشروع وحالته):\n- ' + projList.map(x => x.name + (x.status ? ' (' + x.status + ')' : '')).join('\n- ') + '\nاستخدمها لو السؤال عن مشاريعه، ومتقولش إنك مش عارف مشاريعه. لو محتاج تفاصيل ملفات مش موجودة هنا، قوله يفتح المشروع.' }, ...msgs];
  // Persona / answer style / learning-focus mode / past dislikes. Empty when the user kept defaults.
  const EGY = /(ايه|إيه|عامل|ازاي|إزاي|دلوقتي|كده|مش|هو ده|عايز|محتاج|خالص|بتاع|النهاردة|جامد|حلو|يعني|بقى|لسه|كمان|أوي|اوي|معلش|يلا|بجد|دح)/;
  const egy = EGY.test(lastQ) || /(\b|^)(مصري|عامية)/.test(lastQ);
  // Default register for an Egyptian message is Egyptian: stylePrompt already carries a strong
  // "عامية مصرية" line, so an empty style falls back to it instead of leaving the model to choose.
  const effStyle = style || (egy ? 'egyptian' : '');
  const styleLine = stylePrompt({ persona, style: effStyle, mode, focus, feedback, userText: lastQ });
  // المصادر وظيفة الواجهة مش وظيفة الموديل: كل مرة الموديل كتب قسم مصادر من معرفته، طلعت أسماء
  // مواقع من غير لينكات — استشهاد شكله مقنع ومش بيفتح. فالقاعدة بقت على مستوى البرومبت نفسه.
  msgs = [{ role: 'system', content: 'المصادر مش شغلك: ممنوع تكتب قسم «المصادر» أو «Sources» أو «المراجع» في الرد، وممنوع تسمّي أي موقع أو جهة أو موسوعة كمصدر، وممنوع تكتب لينكات أو أسماء نطاقات. الواجهة هي اللي بتعرض المصادر كشرائح لما البحث يرجعها. لو معندكش مصدر من الأدلة اللي وصلتك، جاوب عادي من غير أي ذكر للمصادر، ولو المعلومة مش مؤكدة قول إنها مش مؤكدة. الاسم من غير لينك بيبان كأنه استشهاد ومش بيفتح، وده أسوأ من مفيش مصدر خالص.' }, ...msgs];
  if (styleLine) msgs = [{ role: 'system', content: styleLine }, ...msgs];
  msgs = [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'system', content: 'أجب بنفس لغة رسالة المستخدم الأخيرة: لو كتب بالعربية أجب بالعربية (وبالعامية المصرية لو كتب عامية)، ولو كتب بالإنجليزية أجب بالإنجليزية، ولو بلغة أخرى أجب بنفسها. لا تخلط لغتين في الرد الواحد، وممنوع تحط كلمة إنجليزية جوّه جملة عربية (زي «according to» أو «intended»): استخدم المقابل العربي، إلا لأسماء الأعلام والمصطلحات التقنية اللي ملهاش مقابل شائع.' }, ...msgs];
  // A guest writing Egyptian gets Egyptian back: the models drift to fusha on congratulations and
  // formal-sounding moments, so the register is stated per request, not only in the base prompt.
  // The model kept reading a far-away system block as "the book is not loaded" and asked for a
  // photo even when real page text was attached. The excerpts now travel with the question itself.
  if (curr && curr.pages && curr.pages.length) {
    const last = msgs[msgs.length - 1];
    if (last && last.role === 'user' && typeof last.content === 'string') {
      const block = curr.pages.map(p => `- ${p.subject} · ${p.part === 'part1' ? 'الجزء الأول' : 'الجزء الثاني'} · صفحة ${p.page}: ${p.text}`).join('\n');
      last.content = 'دي مقتطفات حقيقية من صفحات كتاب الوزارة الرسمي (نص موجود عندك، مش طلب صورة):\n' + block +
        '\n\nلازم تفصل في الإجابة: قسم «من الكتاب (صفحة X)» فيه اللي الصفحة قالته فعلًا وبس، وبعده قسم «شرح إضافي (مش من الكتاب)» لأي زيادة من عندك مع تنبيه إنها مش من الكتاب. لو المقتطف مش كفاية، قول ده صريح.\n\nسؤالي: ' + last.content;
      try { if (debug) trace.push('pages-in-question:' + curr.pages.length); } catch {}
    }
  }
  // الطول والشكل كانوا بيتقالوا في بلوك system بعيد، والموديل بيتجاهلهم: «مختصر» طلّع ١٥٥ كلمة
  // بدل ٤٠ على اللايف ١٠ ديسمبر. القيد بيتكرر في آخر رسالة المستخدم — آخر حاجة الموديل بيقراها.
  try {
    const caps = [];
    if (style === 'short') caps.push('أقصى ٤٠ كلمة');
    if (focus) caps.push('أقصى ٥٠ كلمة، بدون اقتراحات ولا أسئلة متابعة');
    if (mode === 'learn') caps.push('خطوات مرقّمة 1. 2. 3. (٦ كحد أقصى) وبعدها سطر أخير إلزامي بالحرف «تلميح: » + جملة واحدة. ممنوع تكتب «نصيحة» أو «ملاحظة» أو تنهي الرد قبل السطر ده — الرد من غيره يعتبر ناقص.');
    if (caps.length) {
      const last = msgs[msgs.length - 1];
      if (last && last.role === 'user' && typeof last.content === 'string') last.content += '\n\n[قيد إجباري على شكل الرد: ' + caps.join(' · ') + ']';
    }
  } catch {}
  // رسالة مفيهاش بحث: ممنوع الموديل يقول إنه بحث أو يذكر مصادر أو لينكات، عشان مفيش حاجة
  // تبان مصدر وهي مش موجودة.
  if (!doSearch && !sources.length) msgs = [{ role: 'system', content: 'مفيش بحث في الرسالة دي. ممنوع تقول إنك بحثت أو ذكرت مصادر أو لينكات أو أرقام استشهاد [n]، وممنوع جملة زي «بحسب المصدر الرسمي». لو محتاج معلومة حديثة قول إنك مش متأكد وممكن تكون قديمة.' }, ...msgs];
  if (egy) msgs = [{ role: 'system', content: 'المستخدم بيتكلم مصري. ارد بالعامية المصرية الطبيعية. ممنوع الفصحى: ممنوع «ألف مبروك حصولك»، ممنوع «أتمنى لك دوام التوفيق»، ممنوع «يعكس تعبك وجهدك». قولها زي ما صاحبك هيقولها: «مبروك يا بطل! جامد والله، استمر».' }, ...msgs];
  // Cap the history that actually reaches the providers (was up to 20 x 8000 chars
  // per attempt). System blocks (evidence/file/curriculum) stay untouched; the
  // newest message stays whole. The visible conversation is not changed.
  msgs = compressHistory(msgs, { maxChars: 18000, maxMsgs: 20 });
  try { if (debug) trace.push('ctx:' + msgs.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : 0), 0)); } catch {}
  // Simple-question routing is vetoed whenever extra context rides along: a short
  // question about an attached file / the curriculum / search evidence is not simple.
  // المسائل والشرح الدراسي: قاعدة النظام الطويلة الموديل الصغير بيتجاهلها (قياس لايف: مفيش مثال
  // ولا سؤال سريع في رد الموازنة). رسالة نظام قصيرة قبل السؤال بتتّبع أكتر، وبتتحط للمسائل بس.
  const studyAsk = /[=∫√±]|\d\s*[-+*/^]\s*\d|اشتق|تكامل|احسب|وازن|عجلة|السرعة|سرعته|سرعتها|سرعة الجسم|قوة|كتلة|معادلة|قانون|احتمال|نسبة|إعراب|اعرب|صحّح|تصحيح|Newton|Derivative|Integral/i.test(String(lastQ || ''));
  if (studyAsk && !tool && msgs.length) {
    // رسالة نظام إضافية الموديل الصغير بيتجاهلها (قياس لايف: مفيش مثال ولا سؤال سريع بعد v321)،
    // فالتعليمات بتتحط جوّه آخر رسالة للمستخدم — دي بيتبعها. الواجهة مش بتشوفها.
    const li = msgs.length - 1;
    if (msgs[li] && msgs[li].role === 'user' && typeof msgs[li].content === 'string') {
      msgs = msgs.slice(0, li).concat([{ role: 'user', content: msgs[li].content + '\n\n[شكل الرد المطلوب: خطوات مرقّمة، القانون قبل التعويض، الوحدات مع كل رقم، وبعد الحل سطر «مثال مشابه:» بمثال صغير محلول على نفس نوع المسألة بالظبط (مش نوع تاني)، وفي الآخر سطر واحد «سؤال سريع:» يتأكد إنه فهم. المستوى: طالب ثانوي — من غير رموز أكاديمية زيادة زي d/dx أو N(Fe)، سمّي القانون باسمه بصيغة بسيطة، ومتضيفش وحدات أو أوصاف مش في المسألة.]' }]);
    }
  }
  // سؤال قصير بالعامية (مش مسألة ومش كود): الرد بيطلع مقال بأربع عناوين و«الخلاصة» بتعيد المقدمة —
  // قياس لايف 21 ديسمبر: «عايز افهم يعني ايه تضخم» = 2309 حرف و15 نقطة، «عايز اروح الجيم بس مش فاضي» = 1634.
  // نفس الحيلة اللي نفعت في المسائل: الشرط جوّه آخر رسالة للمستخدم.
  const casualAsk = casualQ && !studyAsk && !tool && !planning
    && !/كود|code|خطأ|error|اشرح|بالخطوات|قارن|قائمة|لخّص|لخص|اكتب|مقال|بحث/i.test(String(lastQ || ''));
  if (casualAsk && msgs.length) {
    const li2 = msgs.length - 1;
    if (msgs[li2] && msgs[li2].role === 'user' && typeof msgs[li2].content === 'string') {
      msgs = msgs.slice(0, li2).concat([{ role: 'user', content: msgs[li2].content + '\n\n[شكل الرد المطلوب: السؤال ده قصير — فالرد قصير. جملتين لأربع جمل بالعامية المصرية، أقل من ٥٠٠ حرف، من غير عناوين ولا نقط ولا جدول ولا «الخلاصة». كل نقطة تتقال مرة واحدة بس ومتكرّرهاش بصيغة تانية. متختمش كل رد بنفس السؤال — لو حسيت إنه محتاج تفصيل اسأله بأسلوبك، ومن غير جملة ثابتة]' }]);
    }
  }
  const simpleOpt = (!tool && !fileText && !curr && !sources.length && !image) ? {} : { simple: false };
  // سقف حقيقي للردود القصيرة العامية: الشرط اللفظي لحاله مش كفاية («ازاي اذاكر بسرعة» طلع 873 حرف بعده).
  // السقف على المسار ده بس — أي مسألة أو شرح أو كود مبيوصلوش.
  if (casualAsk) simpleOpt.maxTokens = 350;
  const hasImage = !!image && /^data:image\//.test(image);
  if (hasImage && msgs.length) {
    const last = msgs[msgs.length - 1];
    msgs[msgs.length - 1] = { role: 'user', content: [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: image } }] };
  }
  if (stream) {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache, no-transform');
    const w = o => res.write(JSON.stringify(o) + '\n');
    const ac = new AbortController(); res.on('close', () => ac.abort());
    // Hold the first ~90 characters so a research-style opening line can be removed before it is
    // ever painted in the bubble; everything after that streams untouched.
    let head = '', sentHead = false, shown = '';
    const push = v => { if (!v) return; shown += v; w({ t: 'd', v }); };
    const emit = v => {
      if (sentHead) return push(v);
      head += v;
      if (head.length >= 90) { sentHead = true; push(cleanAnswer(head)); }
    };
    // لما البحث ميرجعش ولا مصدر، الموديل كان بيكتب أسماء مواقع كنص عادي («Australia.gov.au»،
    // «Encyclopædia Britannica») من غير أي لينك، وتحتها سطرنا «مفيش مصادر موثوقة» — فالمستخدم
    // يشوف مصدرين مكتوبين وسطر بيقول مفيش مصادر. اللي مش معاه لينك مش مصدر، فبيتشال.
    // البحث اشتغل ورجع صفر نتايج موثوقة: مفيش [n] خالص، والسطر اللي بيقول ده سطرنا إحنا مش
    // تخمين الموديل. بنستنى الرد كامل عشان نمسح أي استشهاد أو جملة «بحسب المصدر الرسمي» قبل
    // ما تترسم في الفقاعة، بدل ما نحاول نشيلها بعد ما المستخدم شافها.
    if (searched && !sources.length) {
      let alt = await ask(msgs, hasImage, trace, { route: 'research', budgetMs: modelBudget(), maxAttempts: 3, simple: false });
      let body = dropSourceBlock(stripClaims(stripCites(alt || '', 0))).trim();
      // أي فقرة أولى بتتكلم عن البحث/المصادر بدل الإجابة بتتشال، لأن سطرنا فوق بيقولها صح.
      const paras = body.split(/\n{2,}/);
      while (paras.length > 1 && /(مصادر|المصادر|بحث|البحث|استشهاد)/.test(paras[0])) paras.shift();
      body = paras.join('\n\n').trim();
      if (!body) { refundQuota(req, res); w({ t: 'err', v: hasImage ? 'تحليل الصور مش متاح دلوقتي. جرب بعد دقيقة.' : BUSY_MSG }); }
      else w({ t: 'd', v: NO_SRC_LINE + '\n\n' + body });
      w({ t: 'end', sources: [], sourcesAll: [] });
      if (debug) w({ t: 'trace', v: trace });
      return res.end();
    }
    // فلتر الاستشهادات أثناء البث: بيمسك آخر جزء ممكن يكون [n] لسه ما كملش، وبيشيل أي رقم
    // برّه المصادر الحقيقية قبل ما يوصل للشاشة.
    const maxCite = sources.length;
    let pend = '';
    // حارس بلوك المصادر في البث: الموديل بيكتب في آخر الرد «المصادر:» وبعده أسماء مواقع مش لينكات.
    // أول ما العنوان ده يظهر بنوقف الإرسال من عنده لآخر الرد. بنمسك آخر 48 حرف لحد ما نتأكد إن
    // العنوان مش مقسوم بين جزئين.
    const SRC_HEAD = /(^|\n)[ \t*_#>•-]*((ال)?مصادر|(ال)?مراجع|sources?)[ \t*_]*[:：]/i;
    let srcCut = false, hold = '';
    // بلوك تفكير الموديل (<thought>…</thought>) ممكن يتقسم على أكتر من chunk، فبنمسكه بحالة
    // مستمرة: بناخد نص الرد بس، وبنحتفظ بآخر ١٢ حرف لو التاج نفسه كان مقسوم. من غير كده كان
    // المستخدم بيشوف التفكير في البث قبل ما cleanAnswer يمسحه في الآخر.
    const TH_OPEN = /<(thought|thinking)>/i, TH_CLOSE = /<\/(thought|thinking)>/i;
    let thBuf = '', inThought = false;
    const thoughtFilter = (txt, last) => {
      thBuf += txt || '';
      let out = '';
      for (;;) {
        if (inThought) {
          const c = TH_CLOSE.exec(thBuf);
          if (!c) { thBuf = last ? '' : thBuf.slice(-12); return out; }
          thBuf = thBuf.slice(c.index + c[0].length); inThought = false;
          continue;
        }
        const o = TH_OPEN.exec(thBuf);
        if (!o) {
          const keep = last ? 0 : 12;
          if (!keep) { out += thBuf; thBuf = ''; }
          else if (thBuf.length > keep) { out += thBuf.slice(0, thBuf.length - keep); thBuf = thBuf.slice(-keep); }
          return out;
        }
        out += thBuf.slice(0, o.index);
        thBuf = thBuf.slice(o.index + o[0].length); inThought = true;
      }
    };
    const emitGuarded = (txt, last) => {
      if (srcCut) return;
      hold += thoughtFilter(txt, last);
      const mS = SRC_HEAD.exec(hold);
      if (mS) {
        const keep = hold.slice(0, mS.index).replace(/\s+$/, '');
        srcCut = true; hold = '';
        if (keep) emit(keep);
        return;
      }
      if (last) { if (hold) { emit(hold); hold = ''; } return; }
      if (hold.length > 48) { const c2 = hold.length - 48; emit(hold.slice(0, c2)); hold = hold.slice(c2); }
    };
    const flushCites = (chunk, last) => {
      pend += chunk || '';
      let cut = pend.length;
      if (!last) { const m = pend.match(/\[[\d\s,،]*$/); if (m) cut = m.index; }
      const out = stripCites(pend.slice(0, cut), maxCite);
      pend = pend.slice(cut);
      emitGuarded(out, !!last);
    };
    let streamEmitted = false;
    let full = await askStream(msgs, hasImage, trace, v => { streamEmitted = true; flushCites(v, false); }, ac.signal, { route: doSearch ? 'research' : '', maxAttempts: 3, budgetMs: modelBudget(), ...simpleOpt, onRetry: () => { try { w({ t: 'note', v: 'بحاول تاني…' }); } catch (e) {} } });
    if (full) flushCites('', true);
    if (!sentHead && head) { sentHead = true; push(cleanAnswer(head)); }
    // Some vision providers cannot stream: retry without streaming only when nothing
    // was emitted yet. Once text reached the bubble, a second provider chain would
    // burn a whole new request to replace an answer already on screen.
    if (!full && !streamEmitted && leftMs() > 8000) {
      const alt = await ask(msgs, hasImage, trace, { route: doSearch ? 'research' : '', maxAttempts: 2, budgetMs: modelBudget(), ...simpleOpt });
      // If part of the first answer already reached the bubble, tell the client to clear it: pushing
      // the retry on top of the half-written text showed the reply twice and cut mid-word.
      if (alt) { if (shown) { w({ t: 'r' }); shown = ''; } full = dropSourceBlock(stripCites(alt, maxCite)); push(sentHead ? full : cleanAnswer(full)); }
    }
    if (!full && shown.trim()) full = shown; // partial answer already on screen counts, no error on top of it
    if (!full) { refundQuota(req, res); w({ t: 'err', v: hasImage ? 'تحليل الصور مش متاح دلوقتي. جرب بعد دقيقة.' : BUSY_MSG }); }
    else if (!shown.trim()) w({ t: 'd', v: EMPTY_ANSWER });   // the whole answer was a search-status line
    // sources = what the answer cited; sourcesAll = what the search verified. A small model forgets
    // to cite often, and then a user who asked for sources saw an empty panel.
    if (full) {
      // وضع التعلّم لازم يقفل بسطر «تلميح:» — الموديل بيكتب «نصيحة إضافية:» أو «ملاحظة:» بدلها
      // (قياس لايف ١٠ ديسمبر: ٦ خطوات مرقّمة صح، والسطر الأخير «نصيحة إضافية:»). بنغيّر العنوان بس،
      // مش بنخترع سطر مش موجود.
      const hintFix = t => (style === 'learn') ? String(t).replace(/(^|\n)([ \t*#>_-]*)(?:نصيحة(?: إضافية| عامة)?|ملاحظة|تنبيه)[ \t]*:/, (m, nl, pre) => nl + pre + 'تلميح:') : t;
      const fixed = markTruncated(pruneWeakCites(hintFix(shown), sources, searchAsk), ['length', 'cut'].includes(lastFinish()));
      if (fixed && fixed !== shown) { w({ t: 'r' }); w({ t: 'd', v: fixed }); shown = fixed; }
      citedNow = citedIdx(shown);
      // webOffer معرّف في مسار JSON بس. ذكره هنا كان بيرمي ReferenceError فيقتل البث قبل
      // ما يتبعت end، فالمصادر ماكانتش توصل للواجهة خالص (من v275 لـv291).
      w({ t: 'end', sources: panelSources().map(({ extract, ...r }) => r), sourcesAll: sources.map(({ extract, ...r }) => r), wantsSources: wantsSources(lastQ) });
    }
    if (debug) w({ t: 'trace', v: trace });
    return res.end();
  }
  try {
  const reply = await ask(msgs, hasImage, trace, { route: doSearch ? 'research' : '', budgetMs: modelBudget(), ...simpleOpt });
  if (!reply) { refundQuota(req, res); return res.json({ reply: hasImage ? 'تحليل الصور مش متاح دلوقتي. جرب بعد دقيقة.' : BUSY_MSG, sources: sources.map(({ extract, ...r }) => r), busy: true, ...(debug ? { trace } : {}) }); }
  // Guard against invented citation numbers: a [7] with six sources is a wrong reference, so drop it.
  const maxCite = sources.length;
  // Handles grouped citations like [1, 3, 4] too: a single-number regex let those through unchecked.
  // let مش const: safe بيتعاد إسناده تحت في فرعي «مفيش إنترنت» والرد الاعتذاري — const كان بيرمي TypeError
  let safe = markTruncated(pruneWeakCites(dropSourceBlock(cleanAnswer(stripCites(String(reply), maxCite))), sources, searchAsk), ['length', 'cut'].includes(lastFinish()));
  // رقم قديم متزيّن باستشهاد = المصدر اللي جنبه بيقول عكسه. بيتشال قبل أي حاجة تانية.
  safe = guardLatest(safe, hits);
  // تعليمة مكتوبة للموديل مالهاش لازمة في وشّ الشخص.
  safe = stripMeta(safe);
  // بحث اشتغل ورجع صفر: نفس السطر الثابت ومن غير أي كلام عن مصادر.
  if (searched && !sources.length) {
    const paras = stripClaims(safe).split(/\n{2,}/);
    while (paras.length > 1 && /(مصادر|المصادر|بحث|البحث|استشهاد)/.test(paras[0])) paras.shift();
    safe = NO_SRC_LINE + '\n\n' + paras.join('\n\n').trim();
  }
  const shown = panelSources();
  // الموديل ساعات بيرد من غير أي استشهاد، وكانت اللينكات بتختفي خالص مع إن فيه 6 مصادر
  // اتلقّت. لو مفيش استشهاد واحد، بنعرض المصادر اللي اتلقّت بدل ما نرجّع فاضي.
  // ممنوع أي كلام عن «مفيش اتصال بالإنترنت»: ده مش صحيح والأداة شغالة. لو الرد فيه الجملة دي بنستبدله
  // برد صادق، والمصادر اللي رجعت بتفضل معروضة.
  const noNet = /(مش\s+(?:قادر|بقدر)\s+(?:أوصل|اوصل)\s+(?:لل|ال)إنترنت|مفيش\s+اتصال\s+بالإنترنت|لا\s+(?:أ|ا)ستطيع\s+(?:(?:الوصول|تصفح|أتصفح|البحث|الاطلاع)[^.]{0,12})?الإنترنت|معنديش\s+وصول\s+للإنترنت|لا\s+يمكنني\s+(?:الوصول\s+إلى\s+الإنترنت|تصفح\s+الإنترنت|البحث\s+في\s+الإنترنت)|مش\s+(?:قادر|بقدر)\s+(?:أبحث|أتصفح|ابحث|اتصفح)|don'?t\s+have\s+access\s+to\s+the\s+internet|can'?t\s+(?:browse|access)\s+the\s+internet|no\s+internet\s+access)/i;
  if (noNet.test(safe)) {
    safe = sources.length
      ? 'مش لاقي إجابة مؤكدة على السؤال ده من المصادر اللي وصلتني، بس دي لينكات حديثة ممكن تفيدك.'
      : 'مش لاقي حاجة حديثة أوثِق فيها عن ده دلوقتي. جرّب تسأل بطريقة تانية.';
  }
  const shownOut = panelSources();
  // الموديل بيعصى التعليمات أحيانًا، فلو فيه مصادر والرد اعتذار بنبني الرد من عناوين المصادر نفسها.
  const APOLOGY = /(عذرا|عذرًا|لا توجد لدي|لا أملك معلومات|لا أملك أي معلومات|لا يمكنني|لا أستطيع الوصول|مفيش معلومات|مش قادر|لا أستطيع تقديم)/;
  // القايمة لوحدها مش رد: الشخص كان بيشوف «دي أهم اللي وصلني دلوقتي:» وبعدها لينكات، بلا رقم وبلا
  // جملة. القايمة بقت معاها جملة بتقول الحقيقة، وبتتنفّذ بس لو الرد أصلًا مفيهوش معلومة.
  const hasSubstance = (t) => letters(String(t || '').replace(/\[[^\]]*\]/g, '')) >= 20;
  if (shownOut.length && APOLOGY.test(safe) && !hasSubstance(String(safe).replace(APOLOGY, ''))) {
    safe = 'مش لاقي إجابة مؤكدة في المصادر اللي وصلتني عن السؤال ده. دي أهم اللي وصلتني:\n' + shownOut.slice(0, 6).map((s, i) => (i + 1) + '. ' + String(s.title || 'مصدر')).join('\n');
  }
  // أرضية: إطار فاضي مش رد. محاولة إصلاح واحدة، وبعدها الحقيقة في سطرين مع المصادر.
  // بتشتغل بس لما فيه بحث أو مصادر: «قول تمام» رد قصير مش إطار فاضي، وكان بيتبدّل
  // برسالة «مش لاقي حاجة حديثة» على مسار الرد العادي.
  if ((searched || sources.length) && !hasSubstance(safe)) {
    try {
      const fix = leftMs() > 12000 ? await ask([...msgs, { role: 'system', content: 'الرد اللي فات طلع فاضي أو مجرد عناوين. اكتب دلوقتي إجابة كاملة من سطرين على الأقل من الأدلة اللي عندك، أو قول بصراحة إن البحث مجابش إجابة قابلة للاستخدام.' }], hasImage, trace, { route: 'research', budgetMs: modelBudget(), maxAttempts: 2, simple: false }) : null;
      const fixed = stripMeta(guardLatest(pruneWeakCites(dropSourceBlock(cleanAnswer(stripCites(String(fix || ''), maxCite))), sources, searchAsk), hits));
      if (hasSubstance(fixed)) { safe = fixed; try { trace.push('repaired'); } catch (e) {} }
    } catch (e) { try { trace.push('repair-fail'); } catch (e2) {} }
  }
  // الرد الخام من الموديل قبل التنظيف: لو التنظيف فرّغه، ده اللي بنرجّعه بدل السطر الثابت.
  const rawKept = String(reply || '')
    .replace(/<(thought|thinking)>[\s\S]*?<\/(thought|thinking)>/gi, '')
    .replace(/<(thought|thinking)>[\s\S]*$/i, '')
    .replace(/\[[0-9,\s]+\]/g, '')
    .trim();
  if ((searched || sources.length) && !hasSubstance(safe)) {
    // الرد القصير اللي فيه معلومة حقيقية («جورجا ميلوني») مكانش بيعدّي حد «الجوهر» فيتبدّل
    // بسطر ثابت بيقول «تحب أقولهالك؟». الأفضل نسيبه ونحط قبله سطر صادق إنه من غير بحث.
    const kept = String(safe || '').trim() || rawKept;
    if (letters(kept) >= 8) {
      safe = NO_SRC_LINE + '\n\n' + kept;
    } else {
      safe = sources.length
        ? 'البحث اشتغل بس مجابش إجابة أقدر أأكدها. المصادر اللي وصلتني تحت، ولو تحب جرّب تسأل بطريقة تانية أو حدد اللي محتاجه بالظبط.'
        : EMPTY_ANSWER;
    }
  }
  // حالة معروفة: المزوّد بيرجع رد فاضي على بعض الأسئلة («مين رئيس وزراء إيطاليا دلوقتي؟»).
  // محاولة أخيرة من غير سياق البحث خالص وبجملة بسيطة، ولو برضه فاضي بنقول الحقيقة + زرار بحث.
  let webOffer = false;
  if (!hasSubstance(safe) || String(safe).trim() === EMPTY_ANSWER) {
    let fresh = null;
    try {
      fresh = await ask([
        { role: 'system', content: 'أجب من معرفتك العامة في سطر أو سطرين، مباشرة من غير أي مقدمة. لو المعلومة ممكن تكون قديمة أو متغيرة، ضيف سطر قصير يقول كده. ممنوع تقول إنك مش عارف أو تسأل المستخدم قبل ما تجاوب.' },
        { role: 'user', content: lastQ }
      ], hasImage, trace, { simple: true, budgetMs: Math.min(20000, modelBudget()) });
    } catch (e) {}
    const freshClean = stripMeta(cleanAnswer(stripCites(String(fresh || ''), 0))).trim();
    if (letters(freshClean) >= 8) { safe = freshClean; }
    else if (sources.length) {
      // فيه مصادر فعلًا: منقولش «مش عارف». بنقول الحقيقة ونعرض أقرب عناوين وصلت.
      safe = 'مش لاقي إجابة مؤكدة على السؤال ده، بس دي أقرب مصادر وصلتني:\n' + sources.slice(0, 4).map((x, i) => (i + 1) + '. ' + String(x.title || 'مصدر')).join('\n');
    }
    // الفشل الكامل معناه إن المحرك ماوصلناش، مش إننا «مش عارفين»: الرسالة لازم تقول الحقيقة دي.
    else { safe = 'مش قادر أوصل للمحرك دلوقتي. جرّب تبعت السؤال تاني بعد لحظة.'; webOffer = true; }
  }
  citedNow = citedIdx(safe);
  if (debug) trace.push('src:' + sources.length + ':shown:' + shown.length + ':cited:' + citedNow.size);

  // لو التنظيف فرّغ الرد بالكامل (رد كله جمل افتتاحية عن المصادر أو جمل «لا توجد معلومات»)،
  // منرميش الرد الأصلي ونحط النص الثابت «تحب أقولهالك؟» — بنرجّع اللي الموديل قاله فعلًا.
  if (!String(safe || '').trim()) {
    const rawClean = String(reply || '')
      .replace(/<(thought|thinking)>[\s\S]*?<\/(thought|thinking)>/gi, '')
      .replace(/<(thought|thinking)>[\s\S]*$/i, '')
      .replace(/\[[0-9,\s]+\]/g, '')
      .trim();
    if (rawClean) safe = rawClean;
  }
  res.json({ webOffer: webOffer, reply: safe.trim() ? safe : EMPTY_ANSWER, sources: shownOut.map(({ extract, ...r }) => r), sourcesAll: sources.map(({ extract, ...r }) => r), wantsSources: wantsSources(lastQ), ...(debug ? { trace } : {}) });
  } catch (e) {
    // مسار الرد العادي (غير المتدفق) بيرمي خطأ برمجي؛ التشخيص بيتفتح بهيدر x-diag بس عشان
    // مايتسرّبش أي تفصيل داخلي لمستخدم عادي.
    try {
      if (String(req.headers['x-diag'] || '') === '1') return res.status(500).json({ ok: false, diag: String((e && e.stack) || e).slice(0, 700) });
      return res.status(500).json({ ok: false, reply: BUSY_MSG });
    } catch (e2) { throw e; }
  }
}
