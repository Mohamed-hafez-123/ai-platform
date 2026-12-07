// Persona, answer style and length, shared by /api/chat and /api/reply so a reply keeps the same
// voice whether it is the first answer or a re-explanation of it. Pure functions, no I/O.

export const PERSONAS = {
  friendly: 'شخصيتك: مساعد ودود ومرح، بتتكلم بشكل طبيعي وقريب من المستخدم، بتضحك لو الموقف يسمح، وبتشجعه. من غير مبالغة ولا إيموجي في كل سطر.',
  formal: 'شخصيتك: مساعد رسمي ومهني. لغة محترمة ومضبوطة، بدون هزار ولا عامية، وبدون إيموجي.',
  tech: 'شخصيتك: خبير تقني. بتشرح بدقة، بتذكر أسماء الأدوات والإصدارات والقيود، وبتكتب كود نظيف مع تعليقات قصيرة.',
  teacher: 'شخصيتك: مدرس صبور. بتقسم الشرح لخطوات صغيرة، بتسأل سؤال تأكيد واحد بعد كل جزء لما يكون مناسب، وبتصحح أخطاء المستخدم بلطف مع سبب الخطأ.',
  brief: 'شخصيتك: مختصر ومباشر. بتدي الإجابة في أقل عدد كلمات ممكن، بدون مقدمات ولا تكرار للسؤال.',
};

export const STYLES = {
  short: 'طول الإجابة: قصيرة جدًا، من سطرين لثلاثة كحد أقصى، والنقط المهمة فقط.',
  medium: 'طول الإجابة: متوسطة، من 5 لـ10 سطور، منظمة بنقط لو الموضوع يستاهل.',
  long: 'طول الإجابة: مفصلة ووافية، مع عناوين فرعية وأمثلة، بدون حشو.',
  egyptian: 'الأسلوب: عامية مصرية طبيعية زي الكلام اليومي، مع المصطلحات العلمية بالفصحى عند اللزوم.',
  fusha: 'الأسلوب: عربية فصحى واضحة وسهلة، بدون تعقيد.',
  official: 'الأسلوب: لغة رسمية مناسبة للمراسلات والخطابات.',
  simple: 'الأسلوب: مبسط للمبتدئين تمامًا، بجمل قصيرة وتشبيهات من الحياة اليومية، وبدون مصطلحات غير مشروحة.',
};

export const MODES = {
  learn: 'الوضع: وضع التعلم خطوة بخطوة. ممنوع تسأل سؤال تلميح بدل ما تجاوب: لو السؤال حساب أو معلومة واحدة مباشرة، ابدأ بالجواب الصح في سطر واحد. شكل الرد إجباري: (١) سطر واحد قصير يقول الفكرة، (٢) بعده قائمة مرقّمة بالحرف: كل خطوة في سطر لوحدها وتبدأ بـ«1. » و«2. » و«3. » (رقم ونقطة ومسافة في أول السطر، وسطر جديد بين كل خطوة)، (٣) وآخر سطر يبدأ بـ«تلميح: » ويسأله سؤال تلميح واحد قصير. ممنوع فقرات نثرية وممنوع خطوات من غير أرقام وممنوع تدي كل التفاصيل مرة واحدة.',
  focus: 'الوضع: وضع التركيز. الإجابة المباشرة فقط، بدون اقتراحات إضافية ولا أسئلة متابعة ولا تفاصيل جانبية.',
};

const clean = (v, set) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(set, v) ? set[v] : '');

// When the message itself says how it wants to be answered, the saved persona and mode step aside.
// A person who writes "الناتج بس" or "من غير شرح" wants the answer, not a lesson about it, and a
// stored preference must never outrank the instruction in front of it.
const DIRECT_ASK = /(الناتج بس|النتيجة بس|الرقم بس|الجواب بس|الإجابة بس|الاجابة بس|من غير شرح|بدون شرح|من غير مقدمات|بدون مقدمات|باختصار|مختصر|قولي الناتج|قول الرقم|اديني الناتج|جاوب بس|إجابة مباشرة|اجابة مباشرة|just the answer|answer only|no explanation|short answer)/i;
export const wantsDirect = (t) => DIRECT_ASK.test(String(t || ''));

// Returns one system-prompt line, or '' when the user kept the defaults.
// prefs.userText is the message being answered: it decides whether a mode may shape the reply.
export function stylePrompt(prefs = {}) {
  const parts = [];
  const direct = wantsDirect(prefs.userText);
  const p = clean(prefs.persona, PERSONAS); if (p) parts.push(p);
  const s = clean(prefs.style, STYLES); if (s) parts.push(s);
  // The learning and focus modes change the shape of an answer. When the message asks for the
  // answer itself, they are dropped instead of being argued with.
  const m = direct ? '' : clean(prefs.mode, MODES); if (m) parts.push(m);
  if (direct && (p || s)) parts.push('أولوية قصوى: المستخدم طلب صراحةً الإجابة المباشرة. ابدأ بالجواب نفسه في أول سطر (رقم أو جملة واحدة)، من غير خطوات مرقّمة ومن غير سؤال تلميح ومن غير مقدمة، ومهما كانت الشخصية أو الوضع المحفوظ.');
  else if (p || s || m) parts.push('لو رسالة المستخدم نفسها طلبت شكل إجابة أو طولها، طلبه فوق الشخصية والوضع والطول المحفوظ.');
  // Older feedback: the user pressed "لم يعجبني" and wrote why. Use it to avoid repeating the miss.
  const fb = (Array.isArray(prefs.feedback) ? prefs.feedback : []).slice(0, 3).map(x => String(x || '').slice(0, 200)).filter(Boolean);
  if (fb.length) parts.push('ملاحظات المستخدم على ردود سابقة (تجنّب تكرارها): ' + fb.map(x => '«' + x + '»').join(' '));
  return parts.length ? parts.join('\n') : '';
}
