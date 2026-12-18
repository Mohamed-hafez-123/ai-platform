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
  // بلوك تفكير الموديل (<thought>…) مش جزء من الرد: ظهر لايف في رد بحث ١٨ ديسمبر واتصلح.
  if (/<\/?(thought|thinking)>/i.test(reply)) fails.push('leaked reasoning block');
  const ok = fails.length === 0; if (ok) pass++;
  rows.push({ id: c.id, ok, ms: Date.now() - t0, via, fails: fails.join('; '), reply: reply.replace(/\s+/g, ' ').slice(0, 80) });
  await new Promise(r => setTimeout(r, 1500));
}
// Agent plan check (used by the unified chat): a task goal must produce a plan that has a search step and a final report step.
{
  const t0 = Date.now(); let fails = [];
  try {
    const r = await fetch(base + '/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'plan', goal: 'ابحث عن الطاقة الشمسية واكتب تقريرا عن مميزاتها وعيوبها' }), signal: AbortSignal.timeout(70000) });
    const j = await r.json(); const tools = (j.steps || []).map(s => s.tool);
    if (!j.ok) fails.push('plan failed'); if (!tools.includes('search')) fails.push('no search step'); if (tools.at(-1) !== 'report') fails.push('no final report step');
    rows.push({ id: 'agent-plan', ok: !fails.length, ms: Date.now() - t0, via: j.native ? 'native tools' : 'json plan', fails: fails.join('; '), reply: tools.join(' > ') }); if (!fails.length) pass++;
  } catch (e) { rows.push({ id: 'agent-plan', ok: false, ms: Date.now() - t0, via: '', fails: String(e.name), reply: '' }); }
}
console.log('| case | result | ms | model | notes |\n|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.id} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.ms} | ${r.via} | ${r.fails || r.reply} |`);
console.log(`\nScore: ${pass}/${rows.length}`);
