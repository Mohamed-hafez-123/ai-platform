import { ask, askStream, searchBetter, BUSY_MSG, SYSTEM_PROMPT, rateLimit, quota, pickChunks } from './_lib.js';
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '4mb' } } };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 30, 600000)) return;
  if (!(await quota(req, res, 'chat'))) return;
  const { messages = [], useSearch = false, fileText = '', image = '', debug = false, stream = false, memory = [] } = req.body || {};
  const trace = [];
  let msgs = messages.slice(-20).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 8000) }));
  let sources = [];
  if (useSearch && msgs.length) {
    sources = await searchBetter(msgs[msgs.length - 1].content);
    const ctx = sources.map((s, i) => `[${i + 1}] ${s.title}: ${(s.extract || s.snippet).slice(0, 2500)} (${s.url})`).join('\n');
    if (!sources.length) msgs = [{ role: 'system', content: 'بحثت في ويكيبيديا ولم أجد مصدرًا مناسبًا لهذا السؤال. ابدأ إجابتك بالجملة: «لم أجد مصدرًا موثوقًا لهذا السؤال.» ثم قدّم فقط معلومات عامة مؤكدة إن وُجدت، ولا تخمّن تفاصيل محلية أو دراسية. إن كان السؤال عن بيانات لحظية (أسعار، أخبار، طقس، نتائج) فاذكر أنك لا تملك بيانات لحظية ولا تخترع أرقامًا. وإلا يمكنك الإجابة من معرفتك العامة مع التنبيه أنها بدون مصدر.' }, ...msgs];
    else msgs = [{ role: 'system', content: 'استخدم هذه المصادر في الإجابة واستشهد بها كأرقام [n]. لو المصادر لا تحتوي الجواب قل ذلك:\n' + ctx }, ...msgs];
  }
  if (fileText) msgs = [{ role: 'system', content: 'أرفق المستخدم مستندًا. أجب اعتمادًا عليه ولا تخترع ما ليس فيه (قد يكون مقتطفات من مستند طويل مفصولة بـ [...]):\n' + pickChunks(fileText, msgs.length ? msgs[msgs.length - 1].content : '') }, ...msgs];
  const mem = (Array.isArray(memory) ? memory : []).slice(0, 20).map(x => String(x).slice(0, 300)).filter(Boolean);
  if (mem.length) msgs = [{ role: 'system', content: 'معلومات كتبها المستخدم بنفسه عن نفسه وعن تفضيلاته (يمكنه حذفها في أي وقت). استخدمها عند الصلة فقط ولا تذكرها بدون داعٍ:\n- ' + mem.join('\n- ') }, ...msgs];
  msgs = [{ role: 'system', content: SYSTEM_PROMPT }, ...msgs];
  const hasImage = !!image && /^data:image\//.test(image);
  if (hasImage && msgs.length) {
    const last = msgs[msgs.length - 1];
    msgs[msgs.length - 1] = { role: 'user', content: [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: image } }] };
  }
  if (stream) {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache, no-transform');
    const w = o => res.write(JSON.stringify(o) + '\n');
    const ac = new AbortController(); res.on('close', () => ac.abort());
    const full = await askStream(msgs, hasImage, trace, v => w({ t: 'd', v }), ac.signal, { route: useSearch ? 'research' : '' });
    if (!full) w({ t: 'err', v: hasImage ? 'تحليل الصور مش متاح دلوقتي. جرب بعد دقيقة.' : BUSY_MSG });
    else w({ t: 'end', sources: sources.map(({ extract, ...r }) => r) });
    if (debug) w({ t: 'trace', v: trace });
    return res.end();
  }
  const reply = await ask(msgs, hasImage, trace, { route: useSearch ? 'research' : '' });
  if (!reply) return res.json({ reply: hasImage ? 'تحليل الصور مش متاح دلوقتي. جرب بعد دقيقة.' : BUSY_MSG, sources: sources.map(({ extract, ...r }) => r), busy: true, ...(debug ? { trace } : {}) });
  res.json({ reply, sources: sources.map(({ extract, ...r }) => r), ...(debug ? { trace } : {}) });
}
