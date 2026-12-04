import { LLM_URL, LLM_KEY, LLM_MODEL, search } from './_lib.js';
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { messages = [], useSearch = false, fileText = '' } = req.body || {};
  let msgs = messages.slice(-20);
  let sources = [];
  if (useSearch && msgs.length) {
    sources = await search(msgs[msgs.length - 1].content);
    const ctx = sources.map((s, i) => `[${i + 1}] ${s.title}: ${s.snippet} (${s.url})`).join('\n');
    msgs = [{ role: 'system', content: 'Answer using these sources and cite them as [n]:\n' + ctx }, ...msgs];
  }
  if (fileText) msgs = [{ role: 'system', content: 'The user attached a document. Answer based on it:\n' + fileText }, ...msgs];
  try {
    const r = await fetch(LLM_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(LLM_KEY ? { Authorization: 'Bearer ' + LLM_KEY } : {}) }, body: JSON.stringify({ model: LLM_MODEL, messages: msgs }), signal: AbortSignal.timeout(55000) });
    const j = await r.json();
    if (!j.choices) return res.json({ reply: 'الخدمة المجانية مشغولة، جرب بعد دقيقة. (' + (j.error?.message || 'خطأ') + ')', sources });
    res.json({ reply: j.choices[0].message.content ?? '', sources });
  } catch (e) { res.json({ reply: 'حصل خطأ في الاتصال بالنموذج، جرب تاني.', sources }); }
}
