import { getDocumentProxy, extractText } from 'unpdf';
import mammoth from 'mammoth';
export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };
export default async function handler(req, res) {
  const { name = '', data = '' } = req.body || {};
  const buf = Buffer.from(data, 'base64');
  let text = '';
  try {
    if (/\.pdf$/i.test(name)) text = (await extractText(await getDocumentProxy(new Uint8Array(buf)), { mergePages: true })).text;
    else if (/\.docx$/i.test(name)) text = (await mammoth.extractRawText({ buffer: buf })).value;
    else if (/\.(txt|md|csv)$/i.test(name)) text = buf.toString('utf8');
    else return res.status(400).json({ error: 'نوع الملف غير مدعوم (PDF, DOCX, TXT)' });
  } catch { return res.status(400).json({ error: 'تعذر قراءة الملف' }); }
  res.json({ text: text.slice(0, 12000) });
}
