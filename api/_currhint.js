// Cheap gate for curriculum questions, kept apart from _curr.js on purpose: _curr.js pulls the
// curriculum index (_currdata.js) and the book pages (_bookdata.js, ~2.3MB), and chat.js must not
// pay that parse cost on every cold start for messages that are not about the curriculum at all.
// chat.js imports only this predicate statically and loads _curr.js dynamically when it matches.
//
// Word boundaries: JS \b does not know Arabic letters, so plain substring matching caught
// «وحده من صحابي جت تزورنا» (وحدة) and «درست البرمجة امبارح» / «المدرسة» (درس) and «محترم» (ترم)
// as curriculum questions. Matching is therefore done on normalized text (diacritics/tatweel
// stripped, إأآ→ا, ة→ه, ى→ي) with explicit Arabic-letter lookarounds: a stem only counts as a
// whole word, allowing the usual clitic prefixes (و/ف + ال, بال, لل, كال) and a short list of
// noun suffixes — never verb endings, so درست/درسنا/يدرس stay out. Ambiguous nouns need context:
// وحدة/وحدات/مراجعة/مقرر/فهرس alone are everyday words (وحدة سكنية، مراجعة الطبيب، أنا مقرر أسافر),
// so they only count definite or next to an ordinal/subject/curriculum word. «امتحان» on its own
// is likewise a life sentence, not a curriculum question, and is not an anchor here. «كتاب» and
// «جدول» and «مواصفات» alone caught «مين مؤلف كتاب الأيام؟» / «إيه مواصفات آيفون؟», so they only
// count in the fixed phrases below.

const norm = s => String(s || '')
  .replace(/[ً-ٰٟـ]/g, '')
  .replace(/[إأآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي');

// Not preceded/followed by an Arabic letter = whole word (digits and punctuation are fine).
const L = 'ء-ي';
const PRE = `(?<![${L}])(?:[وف])?(?:ال|بال|لل|كال|ل)?`;     // الدرس، والدرس، بالمنهج، للدرس، لدرس (بدرس فعل فمش موجودة)
const PRE_DEF = `(?<![${L}])(?:[وف])?(?:ال|بال|لل|كال)`;     // definite only: الوحدة، المقرر
const END = `(?![${L}])`;

const ORD = '(?:الاولي|الاول|التانيه|الثانيه|التاني|الثاني|التالته|الثالثه|التالت|الثالث|الرابعه|الرابع|الخامسه|الخامس|السادسه|السادس)';
const SUBJ = '(?:العربي|عربي|اللغه العربيه|التاريخ|تاريخ|الجغرافيا|جغرافيا|الكيمياء|كيمياء|الكيميا|كيميا|الفيزياء|فيزياء|الفيزيا|فيزيا|الاحياء|احياء|الرياضيات|رياضيات|الرياضه|رياضه|الانجليزي|انجليزي|الفرنساوي|فرنساوي|الفلسفه|فلسفه|علم النفس|البرمجه|برمجه|الحاسب|حاسب|الدين|دين|الاحصاء|احصاء|الاقتصاد|اقتصاد)';

const PATTERNS = [
  // منهج/مناهج as a whole word (منهجي/المنهجية are a method, not the curriculum)
  `${PRE}(?:منهج|مناهج)(?:نا|كم|ا)?${END}`,
  // درس/دروس as a noun (درست/درسنا/مدرسة/دراسة blocked by the boundaries)
  `${PRE}(?:درس|دروس)(?:ي|ا)?${END}(?!\\s+(?:بيانو|سواقه|قياده|سباحه|جيتار|رقص|يوجا|قاسي|في الحياه))`,
  // وحدة needs an ordinal/subject/number, or definite without a non-school adjective:
  // «وحده من صحابي» and «وحدة سكنية/قياس/المعالجة» stay out, «وحدة الكيمياء»/«الوحدة الأولى» count
  `${PRE}وحده\\s+(?:${ORD}|${SUBJ}|رقم\\s*[0-9٠-٩]|[0-9٠-٩])`,
  `${PRE_DEF}وحده${END}(?!\\s+(?:سكنيه|معالجه|قياس|تحكم|تخزين|انتاج|صحيه|عسكريه|نقديه))`,
  `${PRE}وحدات\\s+(?:المنهج|الكتاب|الماده|${SUBJ})`,
  `${PRE_DEF}وحدات${END}`,
  // ترم as a whole word (محترم/احترم/ترمومتر blocked by the boundaries)
  `${PRE}ترم(?:ا)?${END}`,
  // مراجعة only with curriculum context, or definite (مراجعة الطبيب stays out)
  `${PRE}مراجعه\\s+(?:${SUBJ}|المنهج|منهج|الدرس|درس|الوحده|وحده|ليله الامتحان|نهائيه|شامله|عامه)`,
  `${PRE_DEF}مراجعه${END}(?!\\s+(?:الطبيب|الدكتور|المستشفي|الحسابات|البيانات))`,
  // مقرر: definite, or bare next to a curriculum word (أنا مقرر أسافر stays out)
  `${PRE_DEF}(?:مقرر|مقررات)${END}`,
  `${PRE}مقرر\\s+(?:${SUBJ}|الدرس|الوحده|الترم|الماده)`,
  `${PRE}بكالوريا${END}`,
  // الصف الأول/الثاني/الثالث and أولى/تانية/تالتة ثانوي (also ٢ ثانوي)
  `${PRE}صف\\s+${ORD}`,
  `(?<![${L}])(?:اولي|تانيه|ثانيه|تالته|ثالثه|[123١٢٣])\\s+ثانوي${END}`,
  // fixed phrases only for كتاب/جدول/مواصفات/فهرس
  `${PRE}(?:كتاب|كتب)\\s+(?:المدرسه|الوزاره|المنهج|الترم|الصف|الماده)`,
  `${PRE}جدول\\s+(?:ال)?مواصفات`,
  `${PRE}مواصفات\\s+(?:المنهج|الامتحان)`,
  `${PRE}فهرس\\s+(?:المنهج|الكتاب|الماده|الدروس|${SUBJ})`,
  `${PRE_DEF}فهرس${END}`,
];

const CURRICULUM = new RegExp(PATTERNS.join('|'));

export const isCurriculumQuestion = text => CURRICULUM.test(norm(text));
