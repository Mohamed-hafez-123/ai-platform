// Usage: node tests/run.mjs [baseUrl]   (Node 18+)
// Sends fixed Arabic prompts to /api/chat and scores each reply. Uses real requests, so keep the list short.
import fs from 'node:fs';
const base = process.argv[2] || 'https://ai-platform-ivory-psi.vercel.app';
const cases = JSON.parse(fs.readFileSync(new URL('./cases.json', import.meta.url)));
const rows = []; let pass = 0;
for (const c of cases) {
  const t0 = Date.now(); let reply = '', err = '', via = '';
  try {
    const r = await fetch(base + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: c.prompt }], useSearch: !!c.search, debug: true, stream: false }), signal: AbortSignal.timeout(70000) });
    const j = await r.json(); reply = j.reply || ''; via = (j.trace || []).filter(x => x.includes(':ok:')).map(x => x.split(':ok')[0]).pop() || '';
    if (j.busy) err = 'busy';
  } catch (e) { err = String(e.name || e); }
  const fails = [];
  if (err) fails.push(err);
  for (const e of c.expect || []) if (!reply.includes(e)) fails.push('missing ' + e);
  for (const f of c.forbid || []) if (new RegExp(f).test(reply)) fails.push('forbidden ' + f);
  const ok = fails.length === 0; if (ok) pass++;
  rows.push({ id: c.id, ok, ms: Date.now() - t0, via, fails: fails.join('; '), reply: reply.replace(/\s+/g, ' ').slice(0, 80) });
  await new Promise(r => setTimeout(r, 1500));
}
console.log('| case | result | ms | model | notes |\n|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.id} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.ms} | ${r.via} | ${r.fails || r.reply} |`);
console.log(`\nScore: ${pass}/${rows.length}`);
