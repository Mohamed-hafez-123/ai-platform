// Egyptian secondary curriculum layer: answers curriculum questions from the official structure
// dataset, and refuses to pretend. Structure only — no textbook text is stored here, so a question
// about the inside of a lesson must say so plainly instead of inventing "من الكتاب".
import { CURRICULUM } from './_currdata.js';
import { searchBookPages } from './_booktext.js';

const norm = s => String(s || '')
  .replace(/[\u064b-\u0652]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/^(وال|بال|كال|فال|لل|ال|و)(?=.{3,})/, '')
  .toLowerCase();

// "امتحان" on its own is a life sentence ("جبت الدرجة النهائية في امتحان الفيزيا"), not a
// curriculum question: it only counts with a real curriculum anchor next to it.
const CURRICULUM_HINT = /(منهج|مناهج|كتاب المدرسه|كتاب المدرسة|درس|دروس|وحده|وحدة|وحدات|الترم|ترم|الصف (الاول|الثاني|الثالث|التاني|التالت)|ثانيه ثانوي|تانيه ثانوي|بكالوريا|مراجعه|مراجعة|مقرر)/i;
// An exam word alone is not an anchor: "الامتحان كان صعب ومش عارف هجيب كام" is a chat message,
// and "كام" there means "how much", not "how many lessons". The curriculum noun must be present.
// «كتاب» و«جدول» و«مواصفات» و«محتوى» لوحدهم كانوا بيلقطوا أي سؤال فيهم الكلمة دي:
// «مين مؤلف كتاب الأيام؟» و«إيه مواصفات آيفون ١٧؟» كانوا بيرجعوا «تحب أساعدك في أنهي مادة؟»
// بدل الإجابة. الكلمة لازم تبقى معاها حاجة تخص المنهج فعلاً.
const CURRICULUM_ANCHOR = /(منهج|مناهج|درس|دروس|وحده|وحدة|وحدات|مقرر|فهرس|كتاب المدرسة|كتاب المدرسه|كتاب الوزارة|كتاب الوزاره|كتب الوزارة|كتب الوزاره|كتاب المنهج|كتاب الترم|كتاب الصف|جدول المواصفات|مواصفات المنهج)/i;
const ASK_WHAT = /(الدرس ده|الوحده دي|فين|كام درس|عدد الدروس|ابدا منين|ابدأ منين|محتوى|مكونات|فهرس)/i;

export const isCurriculumQuestion = text => {
  const t = String(text || '');
  return CURRICULUM_HINT.test(t) || CURRICULUM_ANCHOR.test(t);
};

const SUBJECTS = ['اللغة العربية', 'اللغة الأجنبية الأولى', 'التاريخ المصري', 'البرمجة والذكاء الاصطناعي', 'الكيمياء', 'الثقافة المالية', 'التربية الرياضية'];
const SUBJECT_ALIASES = [
  [/(عربي|عربيه|لغه عربيه|نحو|ادب|بلاغه)/i, 'اللغة العربية'],
  [/(انجليزي|انجليزيه|english|لغه اجنبيه|لغة اجنبية)/i, 'اللغة الأجنبية الأولى'],
  [/(تاريخ)/i, 'التاريخ المصري'],
  [/(برمجه|برمجة|ذكاء اصطناعي|حاسب|ict|programming)/i, 'البرمجة والذكاء الاصطناعي'],
  [/(كيمياء|كيميا)/i, 'الكيمياء'],
  // The plain phrase never matched: the ال sits between the two words in «الثقافة المالية».
  [/(ثقاف\S*\s+ال?مالي\S*)/i, 'الثقافة المالية'],
];
const GRADES = [
  [/(اولي ثانوي|اولى ثانوي|الصف الاول الثانوي|الاول الثانوي)/i, 'G1'],
  [/(تانيه ثانوي|ثانيه ثانوي|ثانية ثانوي|الصف الثاني الثانوي|التاني الثانوي)/i, 'G2'],
  [/(تالته ثانوي|ثالثه ثانوي|الصف الثالث الثانوي|التالت الثانوي)/i, 'G3'],
];

const records = (CURRICULUM.records || []);
const books = (CURRICULUM.books || []);

const SUBJECT_ALIASES_N = SUBJECT_ALIASES.map(([re, name]) => [new RegExp(re.source.replace(/ثقافه ماليه|ثقافة مالية/g, 'ثقاف\\S* ?مالي\\S*'), re.flags), name]);
function subjectOf(t) {
  // «الثقافة المالية» carries a leading ال, so the plain alias never matched and the question fell
  // back to an unfiltered search that found no pages. Normalizing the text fixes the whole family.
  const n = norm(t);
  for (const [re, name] of SUBJECT_ALIASES) if (re.test(t) || re.test(n)) return name;
  return '';
}
function gradeOf(t) {
  for (const [re, g] of GRADES) if (re.test(t)) return g;
  return '';
}
// Match a lesson or unit by the words the student actually types, including his own wording.
function matchRecords(t, subject, grade) {
  const words = norm(t).split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3);
  if (!words.length) return [];
  return records
    .filter(r => (!subject || r.subject === subject) && (!grade || r.grade === grade))
    .map(r => {
      const hay = norm([r.lesson, r.unit, r.subject, r.lesson_type].filter(Boolean).join(' '));
      let score = 0;
      for (const w of words) if (hay.includes(w)) score += w.length >= 5 ? 2 : 1;
      return { r, score };
    })
    .filter(x => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(x => x.r);
}

const termLabel = r => r.term_basis === 'inferred_from_part_number' ? ('الجزء ' + (r.term === 1 ? 'الأول' : 'الثاني')) : ('الترم ' + r.term);

export function curriculumContext(text) {
  const t = String(text || '');
  if (!isCurriculumQuestion(t)) return null;
  const subject = subjectOf(t);
  const grade = gradeOf(t);
  const hits = matchRecords(t, subject, grade);
  const asksMeta = ASK_WHAT.test(t);

  // Missing context: ask instead of guessing. The structure is per grade, subject, term and unit,
  // so an answer without them would be a guess dressed up as the curriculum.
  if (!subject && !hits.length) {
    return {
      ask: 'تحب أساعدك في أنهي مادة بالظبط؟ عندك في الصف الثاني الثانوي (بكالوريا، مسار الهندسة وعلوم الحاسب): اللغة العربية، اللغة الأجنبية الأولى، التاريخ المصري، والبرمجة والذكاء الاصطناعي (أو الكيمياء). قولي المادة والوحدة أو اسم الدرس وأنا أقولك مكانه في المنهج.',
    };
  }

  const lines = [];
  if (hits.length) {
    lines.push('الدروس اللي طلعت من فهرس المنهج الرسمي:');
    for (const r of hits) {
      lines.push(`- ${r.grade_ar || r.grade} · ${r.subject} · ${termLabel(r)} · الوحدة ${r.unit_no}: ${r.unit} · الدرس ${r.lesson_no}: ${r.lesson}` +
        (r.confidence && r.confidence !== 'official_structure' ? ' (غير مؤكد)' : ''));
    }
  } else if (subject) {
    const rs = records.filter(r => r.subject === subject && (!grade || r.grade === grade));
    const units = [...new Map(rs.map(r => [r.unit_no, r])).values()];
    lines.push(`فهرس ${subject}${grade ? ' للصف ' + (rs[0]?.grade_ar || grade) : ''}:`);
    for (const u of units) {
      const lessons = rs.filter(r => r.unit_no === u.unit_no).map(r => r.lesson).filter(Boolean);
      lines.push(`- الوحدة ${u.unit_no}: ${u.unit}${lessons.length ? ' — ' + lessons.join(' / ') : ''}`);
    }
  }

  // Page text, from the books' own PDF text layer (Programming, Chemistry, Financial culture)
  // and History PDFs lose their glyph map in extraction, so for them the structure index is all we
  // have and the answer must say the book text is not loaded.
  const pages = searchBookPages(t, { subject: subject || (hits[0] && hits[0].subject) || '', limit: 3 });
  if (pages.length) {
    lines.push('', 'مقتطفات من صفحات الكتاب الرسمي (استخدمها للشرح، واذكر الصفحة، وممنوع تنقل أكتر من جملة أو جملتين بحرفهم):');
    for (const pg of pages) lines.push(`- ${pg.subject} · ${pg.part === 'part1' ? 'الجزء الأول' : 'الجزء الثاني'} · صفحة ${pg.page}: ${pg.text}`);
  }

  const bookFor = hits[0] ? books.find(b => b.subject === hits[0].subject && (b.term === hits[0].term || b.part === hits[0].term)) : null;
  const rules = [
    'أنت بتساعد طالب مصري في الثانوي، والطالب ده بيدرس من الكتاب الرسمي فعلًا. البيانات اللي تحت فيها فهرس المنهج الرسمي (عناوين وحدات ودروس)، وأحيانًا مقتطفات حقيقية من صفحات الكتاب الرسمي. لو فيه سطر «مقتطفات من صفحات الكتاب الرسمي» تحت، يبقى عندك نص من الكتاب فعلًا: اشرح منه فورًا واذكر رقم الصفحة والجزء، ومتقولش إن النص مش محمّل ومتطلبش صورة.',
    'فصل المصدر إجباري في أي إجابة فيها مقتطف كتاب: ابدأ بقسم عنوانه «من الكتاب (صفحة X)» وفيه اللي الصفحة قالته فعلًا، وممنوع تحط فيه أي حاجة مش في المقتطف. بعد كده، لو حبيت تضيف فهمك، افتح قسم تاني عنوانه «شرح إضافي (مش من الكتاب)» وحط فيه الإضافات، وقول صريح إن الجزء ده مش من الكتاب ويراجعه مع المدرس.',
    'لو المقتطف مش كفاية للشرح الكامل، قول ده صريح: «الصفحة اللي عندي فيها كذا وبس، والباقي محتاج الكتاب أو المدرس»، وممنوع تكمل من دماغك وتسيبه يفتكر إنه من الكتاب. ممنوع تمامًا أي جملة زي «التفاصيل من عندي» في آخر الإجابة من غير ما تكون الإضافة نفسها معزولة في قسم «شرح إضافي».',
    'ولو مفيش مقتطفات خالص، قول إن نص الكتاب مش محمّل عندك لسه واطلب منه يرفع صورة أو ملف الصفحة.',
    'ممنوع تنقل نصًا من كتب الوزارة (حقوق محفوظة). اشرح بأسلوبك.',
    'لو الترم مكتوب «الجزء الأول/الثاني» قول كده، ومتأكدش إنه ترم أول أو تاني.',
    'فرّق بين النظامين: البكالوريا مش الثانوي العام. متعرضش مواد الثانوي العام على طالب بكالوريا.',
    'لو السؤال ناقص مادة أو صف، اسأل بدل ما تخمن.',
  ];
  return {
    system: rules.join('\n') + '\n\n' + lines.join('\n') + (bookFor ? `\n\nالكتاب الرسمي للجزء ده: ${bookFor.url}` : ''),
    pages,
    ask: lines.length ? '' : '',
    hits: hits.length,
    subject, grade,
  };
}
