import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { getDocumentProxy, extractText } from 'unpdf';
const mammoth = require('mammoth');
const PORT = process.env.PORT || 3000;
const LLM_URL = process.env.LLM_URL || 'https://text.pollinations.ai/openai';
const LLM_KEY = process.env.LLM_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'openai';
const pub = import.meta.dirname;
const allowed = new Set(['index.html','style.css','app.js']);
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css' };
const body = req => new Promise(r => { let d=''; req.on('data',c=>d+=c); req.on('end',()=>{ try{r(JSON.parse(d||'{}'))}catch{r({})} }); });
const json = (res, code, o) => { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(o)); };

async function search(q) {
  const u = 'https://ar.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=' + encodeURIComponent(q);
  const en = u.replace('ar.wikipedia','en.wikipedia');
  const out = [];
  for (const url of [u, en]) {
    try {
      const j = await (await fetch(url, {signal: AbortSignal.timeout(8000)})).json();
      const host = new URL(url).host;
      for (const s of j.query.search) out.push({ title: s.title, snippet: s.snippet.replace(/<[^>]+>/g,''), url: `https://${host}/wiki/${encodeURIComponent(s.title.replace(/ /g,'_'))}` });
    } catch {}
  }
  return out.slice(0, 6);
}

http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/chat') {
      const { messages = [], useSearch = false, fileText = '' } = await body(req);
      let sources = [];
      let msgs = messages.slice(-20);
      if (useSearch && msgs.length) {
        sources = await search(msgs[msgs.length-1].content);
        const ctx = sources.map((s,i)=>`[${i+1}] ${s.title}: ${s.snippet} (${s.url})`).join('\n');
        msgs = [{ role:'system', content:'Answer using these sources and cite them as [n]:\n'+ctx }, ...msgs];
      }
      if (fileText) msgs = [{ role:'system', content:'The user attached a document. Answer based on it:\n' + fileText }, ...msgs];
      const r = await fetch(LLM_URL, { method:'POST', headers:{'Content-Type':'application/json', ...(LLM_KEY?{Authorization:'Bearer '+LLM_KEY}:{})}, body: JSON.stringify({ model: LLM_MODEL, messages: msgs }), signal: AbortSignal.timeout(60000) });
      const j = await r.json();
      if (!j.choices) return json(res, 200, { reply: 'الخدمة المجانية مشغولة، جرب بعد دقيقة. (' + (j.error?.message || 'خطأ') + ')', sources });
      return json(res, 200, { reply: j.choices[0].message.content ?? '', sources });
    }
    if (req.method === 'POST' && req.url === '/api/extract') {
      const { name = '', data = '' } = await body(req);
      const buf = Buffer.from(data, 'base64');
      let text = '';
      if (/\.pdf$/i.test(name)) text = (await extractText(await getDocumentProxy(new Uint8Array(buf)), { mergePages: true })).text;
      else if (/\.docx$/i.test(name)) text = (await mammoth.extractRawText({ buffer: buf })).value;
      else if (/\.(txt|md|csv)$/i.test(name)) text = buf.toString('utf8');
      else return json(res, 400, { error: 'نوع الملف غير مدعوم (PDF, DOCX, TXT)' });
      return json(res, 200, { text: text.slice(0, 12000) });
    }
    if (req.method === 'POST' && req.url === '/api/image') {
      const { prompt = '' } = await body(req);
      const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=768&height=768&nologo=true&seed=' + Date.now();
      return json(res, 200, { url });
    }
    const f = path.join(pub, req.url === '/' ? 'index.html' : path.normalize(req.url).replace(/^(\.\.[/\\])+/, ''));
    if (allowed.has(path.basename(f)) && path.dirname(f) === pub && fs.existsSync(f) && fs.statSync(f).isFile()) {
      res.writeHead(200, {'Content-Type': types[path.extname(f)] || 'application/octet-stream'}); return fs.createReadStream(f).pipe(res);
    }
    res.writeHead(404); res.end('Not found');
  } catch (e) { json(res, 500, { error: String(e) }); }
}).listen(PORT, () => console.log('http://localhost:' + PORT));
