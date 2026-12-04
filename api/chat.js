import { ask, search, BUSY_MSG } from './_lib.js';
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '4mb' } } };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { messages = [], useSearch = false, fileText = '', image = '', debug = false } = req.body || {};
  const trace = [];
  let msgs = messages.slice(-20).map(m => ({ role: m.role, content: String(m.content || '') }));
  let sources = [];
  if (useSearch && msgs.length) {
    sources = await search(msgs[msgs.length - 1].content);
    const ctx = sources.map((s, i) => `[${i + 1}] ${s.title}: ${s.snippet} (${s.url})`).join('\n');
    msgs = [{ role: 'system', content: 'Answer using these sources and cite them as [n]:\n' + ctx }, ...msgs];
  }
  if (fileText) msgs = [{ role: 'system', content: 'The user attached a document. Answer based on it:\n' + fileText }, ...msgs];
  const hasImage = !!image && /^data:image\//.test(image);
  if (hasImage && msgs.length) {
    const last = msgs[msgs.length - 1];
    msgs[msgs.length - 1] = { role: 'user', content: [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: image } }] };
  }
  const reply = await ask(msgs, hasImage, trace);
  if (!reply) return res.json({ reply: hasImage ? 'تحليل الصور مش متاح دلوقتي. جرب بعد دقيقة.' : BUSY_MSG, sources, busy: true, ...(debug ? { trace } : {}) });
  res.json({ reply, sources, ...(debug ? { trace } : {}) });
}
