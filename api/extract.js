import { getDocumentProxy, extractText } from 'unpdf';
import mammoth from 'mammoth';
import { rateLimit, cors } from './_lib.js';
export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };
export default async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!rateLimit(req, res, 20, 600000)) return;
  const { name = '', data = '' } = req.body || {};
  const buf = Buffer.from(String(data), 'base64');
  if (!buf.length) return res.status(400).json({ error: 'ارفع ملف الأول' });
  if (buf.length > 3 * 1024 * 1024) return res.status(400).json({ error: 'حجم الملف لازم يكون أقل من 3 ميجا' });
  let text = '';
  try {
    if (/\.pdf$/i.test(name)) { if (buf.slice(0, 4).toString() !== '%PDF') throw 0; text = (await extractText(await getDocumentProxy(new Uint8Array(buf)), { mergePages: true })).text; }
    else if (/\.docx$/i.test(name)) { if (buf.slice(0, 2).toString() !== 'PK') throw 0; text = (await mammoth.extractRawText({ buffer: buf })).value; }
    else if (/\.(txt|md|csv)$/i.test(name)) text = buf.toString('utf8');
    else return res.status(400).json({ error: 'نوع الملف غير مدعوم (PDF, DOCX, TXT)' });
  } catch { return res.status(400).json({ error: 'تعذر قراءة الملف' }); }
  // Tell the client when a document was cut, so the card can say the file is long instead of
  // pretending the whole thing was read.
  const full = text.length;
  res.json({ text: text.slice(0, 60000), chars: full, truncated: full > 60000 });
}
