// Keyword search over the ministry book pages we extracted (no embeddings, no external quota).
// Arabic is normalized hard: diacritics, alef/ya/ta variants and the lam-alef ligature order that
// pdftotext produces ("األول" instead of "الأول") are all folded before matching.
import { BOOK_META, BOOK_PAGES } from './_bookdata.js';

const FIX = [['األ', 'الأ'], ['اإل', 'الإ'], ['اآل', 'الآ']];
export function normAr(s) {
  let t = String(s || '');
  for (const [a, b] of FIX) t = t.split(a).join(b);
  // Arabic-Indic and Persian digits appear in the printed books and in OCR, so 1919 and ١٩١٩ must
  // land on the same token before matching.
  t = t.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
       .replace(/[\u06f0-\u06f9]/g, d => String(d.charCodeAt(0) - 0x06f0));
  return t
    .replace(/[\u064b-\u0652\u0640\u200b-\u200f\u202a-\u202e]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .toLowerCase();
}
const STOP = new Set(('من في علي على عن الي إلى ان أن كان كانت هذا هذه ذلك التي الذي اللي هو هي ما ماذا كيف ايه إيه ليه ليش عايز عاوز محتاج ممكن ازاي إزاي يعني بقى لسه كمان كده اوي أوي جدا جداا كل بعض غير بين عند بعد قبل حول اي أي ولا لكن او أو ثم قد لو انا أنا انت أنت هو هي احنا إحنا هم فين اشرح شرح درس الدرس صفحه صفحة كام عدد').split(/\s+/));
const tokens = s => normAr(s).split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3 && !STOP.has(w));

const PAGES = BOOK_PAGES.map(([b, p, text]) => ({ b, p, text, toks: new Set(tokens(text)), flat: normAr(text).replace(/[^\p{L}\p{N}]+/gu, '') }));
// Document frequency once at load: cheap (a few hundred pages) and makes rare words win.
const DF = new Map();
for (const pg of PAGES) for (const w of pg.toks) DF.set(w, (DF.get(w) || 0) + 1);
const idf = w => Math.log(1 + PAGES.length / (1 + (DF.get(w) || 0)));

export function searchBookPages(q, { subject = '', limit = 3 } = {}) {
  // «من كتاب الكيمياء» is the subject, not the topic: leaving those words in made the book's own
  // title pages outrank the page that actually explains the lesson.
  const subjToks = subject ? new Set(tokens(subject)) : null;
  const qs = [...new Set(tokens(q))].filter(w => !subjToks || !subjToks.has(w));
  if (!qs.length) return [];
  const want = subject ? BOOK_META.map((m, i) => (m.subject === subject ? i : -1)).filter(i => i >= 0) : null;
  const scored = [];
  for (const pg of PAGES) {
    if (want && !want.includes(pg.b)) continue;
    let score = 0, hit = 0;
    for (const w of qs) {
      if (pg.toks.has(w)) { score += idf(w); hit++; }
      else if (w.length >= 5 && [...pg.toks].some(t => t.includes(w))) { score += idf(w) * 0.5; hit += 0.5; }
    }
    // A two-word question ("ثورة 1919") must not need both words on the same page: the OCR often
    // splits a date or a name across a line. One strong hit is enough to be a candidate; scoring
    // still puts the pages with more matches first.
    // A page that carries the whole phrase ("الثورة العرابية") beats one that only has the words apart.
    const phrase = normAr(qs.join(' ')).replace(/[^\p{L}\p{N}]+/gu, '');
    if (phrase.length >= 6 && pg.flat.includes(phrase)) score += 2.5;
    if (hit >= Math.min(2, Math.ceil(qs.length / 2)) && score > 0) scored.push({ pg, score: score / Math.sqrt(pg.text.length / 500 + 1) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ pg, score }) => {
    const m = BOOK_META[pg.b];
    return { book: m.id, subject: m.subject, part: m.part, page: pg.p, text: excerpt(pg.text, qs), score: Math.round(score * 100) / 100 };
  });
}

// Short window around the first matching word, so the model sees the sentence and the page number
// without the whole page being dumped into the prompt.
function excerpt(text, qs, width = 760) {
  const flat = normAr(text);
  let at = -1;
  for (const w of qs) { const i = flat.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
  if (at < 0) at = 0;
  const start = Math.max(0, at - Math.floor(width / 3));
  const cut = text.slice(start, start + width);
  return (start > 0 ? '…' : '') + cut.trim() + (start + width < text.length ? '…' : '');
}

export const bookStats = () => BOOK_META.map(m => `${m.subject} ${m.part}: ${m.indexed} صفحة`);
