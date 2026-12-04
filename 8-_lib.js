export const LLM_URL = process.env.LLM_URL || 'https://text.pollinations.ai/openai';
export const LLM_KEY = process.env.LLM_KEY || '';
export const LLM_MODEL = process.env.LLM_MODEL || 'openai';

export async function search(q) {
  const out = [];
  for (const host of ['ar.wikipedia.org', 'en.wikipedia.org']) {
    try {
      const u = `https://${host}/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=` + encodeURIComponent(q);
      const j = await (await fetch(u, { signal: AbortSignal.timeout(8000) })).json();
      for (const s of j.query.search) out.push({ title: s.title, snippet: s.snippet.replace(/<[^>]+>/g, ''), url: `https://${host}/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}` });
    } catch {}
  }
  return out.slice(0, 6);
}
