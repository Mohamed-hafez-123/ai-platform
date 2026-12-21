// Project Builder — one route, because Vercel Hobby allows only 12 serverless functions per
// deployment and this project already uses 10 for the assistant itself. Everything the builder
// needs on the server lives behind ?action=/body.action, so a new feature never costs a function.
//
//   GET  /api/builder                      -> engine readiness + limits (signed-in)
//   POST /api/builder  {action:'plan'}     -> a plan object for an idea (pure logic, no model call)
//   POST /api/builder  {action:'selftest'} -> one real tiny run inside the isolated machine
//   POST /api/builder  {action:'create'}   -> plan + a project row owned by the caller
//   POST /api/builder  {action:'list'}     -> the caller's projects (RLS does the isolation)
//   POST /api/builder  {action:'get'}      -> one project + its saved files
//   POST /api/builder  {action:'saveFiles'}-> write/overwrite files for a project
//   POST /api/builder  {action:'run'}      -> one real command inside the project's sandbox
//   POST /api/builder  {action:'scaffold'} -> real starter files for a project (written by code, no model)
//   POST /api/builder  {action:'preview'}  -> one self-contained document built from the saved files
//   POST /api/builder  {action:'readFile'} -> the saved text of one file, for editing in the app
//   POST /api/builder  {action:'newFile'}  -> a new empty file at a safe path
//   POST /api/builder  {action:'newFolder'}-> a new folder (a row whose path ends with '/')
//   POST /api/builder  {action:'rename'}   -> rename a file or a whole folder
//   POST /api/builder  {action:'remove'}   -> delete a file or a whole folder
//   POST /api/builder  {action:'board'}    -> tasks + activity + counts for the project board
//   POST /api/builder  {action:'tasksSave'}-> write the project's task list
//   POST /api/builder  {action:'control'}  -> pause / resume / stop a project's build steps
//   POST /api/builder  {action:'versionSave'}   -> a snapshot of the project's saved files
//   POST /api/builder  {action:'versionList'}   -> the snapshots kept for a project
//   POST /api/builder  {action:'versionRestore'}-> put a snapshot's files back
//   POST /api/builder  {action:'planSave'} -> the user's own edited plan steps
//   POST /api/builder  {action:'modeSave'} -> guided or standalone mode for a project
//   POST /api/builder  {action:'noteAdd'|'noteDel'|'noteToTask'} -> feedback notes on a project
//
// Every database call uses the CALLER'S token, so row level security decides what is visible.
// The service key is never used here: a bug in this file must not be able to read another user's
// project.
import { cors, rateLimit } from './_lib.js';
import dns from 'node:dns/promises';
import { getEngine, engineReady, BUILDER_LIMITS } from './_builder/engine.js';
import { plan, clarify, architecture, designKit, componentsKit, designReview, autofix, perf, security, canBuildToday } from './_builder/plan.js';
import { buildPreview, scaffold } from './_builder/preview.js';

const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
export const config = { maxDuration: 120 };

// فحص العنوان قبل أي طلب برّه: أسماء النطاقات ممكن تشاور على عنوان داخلي (SSRF)،
// فمش كفاية نفحص شكل الاسم. بنحلّل الاسم وبعدين نرفض أي عنوان خاص/محلي/سحابي-ميتاداتا.
const PRIVATE_V4 = [
  [/^0\./, 'zero'], [/^10\./, 'private'], [/^127\./, 'loopback'], [/^169\.254\./, 'link-local'],
  [/^192\.168\./, 'private'], [/^172\.(1[6-9]|2\d|3[01])\./, 'private'], [/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, 'cgnat'],
];
function ipIsPrivate(ip) {
  const v = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!v) return true;
  if (v === '::1' || v === '::' || v === '0.0.0.0') return true;
  if (v.startsWith('::ffff:')) return ipIsPrivate(v.slice(7));
  if (v.startsWith('fe80') || v.startsWith('fc') || v.startsWith('fd')) return true; // link-local + unique-local
  for (const [re] of PRIVATE_V4) if (re.test(v)) return true;
  return false;
}
async function hostIsBlocked(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === 'metadata.google.internal' || host === 'metadata') return true;
  // عنوان حرفي: نفحصه على طول
  if (/^[0-9.]+$/.test(host) || host.includes(':')) return ipIsPrivate(host);
  try {
    const addrs = await dns.lookup(host, { all: true, verbatim: true });
    if (!Array.isArray(addrs) || !addrs.length) return true;
    return addrs.some((a) => ipIsPrivate(a && a.address));
  } catch (e) {
    return true; // مش قادر أحلّل الاسم → مش مسموح
  }
}

// The token is verified against the auth server; its shape alone proves nothing.
async function signedIn(req) {
  const raw = String(req.headers.authorization || '');
  const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
  if (!token || token.split('.').length !== 3) return null;
  try {
    const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const u = await r.json().catch(() => null);
    return u && u.id ? u : null;
  } catch { return null; }
}

export default async function handler(req, res) {
  if (!cors(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  const user = await signedIn(req);
  if (!user) return res.status(401).json({ ok: false, error: 'سجّل الدخول الأول' });
  // حد بسيط لكل IP: البناء بيكتب ملفات ويشغّل أوامر، وكان بلا أي حد (تقرير الجولة ٢، أمان).
  // 120 طلب في 10 دقايق أوسع من أي استخدام طبيعي، وبيقطع الحلقات الآلية.
  if (!rateLimit(req, res, 120, 600000)) return;

  if (req.method === 'GET') {
    const ready = await engineReady();
    return res.json({ ok: true, engine: getEngine().name, ready: ready.ready, reason: ready.reason, limits: BUILDER_LIMITS, today: canBuildToday(0, BUILDER_LIMITS.dailyRuns) });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST only' });
  const body = req.body || {};
  const action = String(body.action || '');

  // أسئلة توضيح قبل البناء: بترجع سؤالين/تلاتة وإجاباتها بتتضاف للفكرة وقت الإنشاء.
  if (action === 'clarify') {
    const c = clarify(body.idea);
    return res.status(c.ok ? 200 : 400).json(c);
  }

  if (action === 'plan') {
    const p = plan(body.idea, { name: body.name });
    return res.status(p.ok ? 200 : 400).json(p);
  }

  if (action === 'selftest') {
    const engine = getEngine();
    let handle = null;
    try {
      handle = await engine.create({});
      const w = await engine.writeFiles(handle, [{ path: 'hello.js', content: 'console.log("sandbox-ok", 2+2)\n' }]);
      const run = await engine.runCommand(handle, 'node hello.js');
      const files = await engine.readFiles(handle, ['hello.js']);
      return res.json({ ok: true, engine: engine.name, written: w.written, run, readBack: files.length, firstLine: (files[0] && files[0].content || '').slice(0, 60) });
    } catch (e) {
      return res.status(503).json({ ok: false, engine: engine.name, error: String((e && e.message) || e).slice(0, 300) });
    } finally {
      if (handle) { try { await engine.stop(handle); } catch {} }
    }
  }

  // ---- safe paths for file management ------------------------------------------------------
  // The project's files are the user's, but the path is not free text: it goes to the database and
  // later into a sandbox, so '..', absolute paths and the reserved '.builder/' bookkeeping folder
  // are refused here, in one place, for every action that writes a path.
  const cleanPath = (raw) => {
    let p = String(raw == null ? '' : raw).trim().replace(/\\/g, '/');
    p = p.replace(/^\/+/, '').replace(/\/+$/, '');
    if (!p) return { ok: false, error: 'اكتب المسار الأول' };
    if (p.length > 300) return { ok: false, error: 'المسار طويل أوي' };
    const parts = p.split('/');
    for (const seg of parts) {
      if (!seg) return { ok: false, error: 'فيه / زيادة في المسار' };
      if (seg === '.' || seg === '..') return { ok: false, error: 'المسار ده مش مسموح' };
      if (seg === '.builder') return { ok: false, error: 'المسار ده محجوز للنظام' };
      if (/[<>:"|?*\\\x00-\x1f]/.test(seg)) return { ok: false, error: 'المسار فيه حروف مش مسموحة' };
      if (seg.length > 80) return { ok: false, error: 'الاسم طويل أوي (80 حرف كتير)' };
    }
    return { ok: true, path: parts.join('/') };
  };
  const isFolderPath = (p) => String(p || '').endsWith('/');
  // Every path the project has, in one read: used for collision checks and folder renames.
  const allPaths = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&select=path&order=path');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return null;
    return rows.map(x => String(x.path));
  };
  const touchProject = (id) => rest('builder_projects?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ updated_at: new Date().toISOString() }) });

  // ---- pause / resume / stop ------------------------------------------------------------------
  // A "build step" is a real server call: writing the starter files, or running one command inside
  // the isolated machine. The control state lives in the project's reserved '.builder/' folder, so
  // it needs no new table and no schema change, and the refusal below comes from the saved state
  // rather than from the page: a paused project cannot be built even by calling the API directly.
  const STATE_PATH = '.builder/state.json';
  const readState = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(STATE_PATH) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return { build: 'active', at: null, prev: null };
    try {
      const j = JSON.parse(rows[0].content || '{}');
      return { build: ['active', 'paused', 'stopped'].includes(j.build) ? j.build : 'active', at: j.at || null, prev: j.prev || null };
    } catch { return { build: 'active', at: null, prev: null }; }
  };
  const writeState = (id, state) => rest('builder_files?on_conflict=project_id,path', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ project_id: id, path: STATE_PATH, content: JSON.stringify(state), bytes: Buffer.byteLength(JSON.stringify(state), 'utf8') }]),
  });
  const blockBuild = async (id) => {
    const st = await readState(id);
    if (st.build === 'paused') return { status: 409, body: { ok: false, control: 'paused', error: 'المشروع متوقف مؤقتًا. اضغط «استكمال» وبعدها جرّب تاني.' } };
    if (st.build === 'stopped') return { status: 409, body: { ok: false, control: 'stopped', error: 'المشروع متوقف نهائيًا. ابدأ مشروع جديد لو عايز تكمل.' } };
    return null;
  };

  // ---- versions -------------------------------------------------------------------------------
  // A version is a snapshot of the project's real saved files, stored in the reserved '.builder/'
  // folder: the newest ten are kept. Restoring writes those files back and removes the ones that
  // were added after the snapshot, and a snapshot is taken first, so a restore can be undone.
  const VER_INDEX = '.builder/versions.json';
  const VER_DIR = '.builder/versions/';
  const MAX_VERSIONS = 10;
  const readVerIndex = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(VER_INDEX) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return [];
    try { const j = JSON.parse(rows[0].content || '{}'); return Array.isArray(j.items) ? j.items : []; } catch { return []; }
  };
  const writeVerIndex = (id, items) => rest('builder_files?on_conflict=project_id,path', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ project_id: id, path: VER_INDEX, content: JSON.stringify({ items: items.slice(0, MAX_VERSIONS) }), bytes: 0 }]),
  });
  const codeFiles = async (id) => {
    const f = await rest('builder_files?project_id=eq.' + id + '&select=path,content&order=path&limit=' + BUILDER_LIMITS.maxFiles);
    const rows = await f.json().catch(() => null);
    if (!f.ok || !Array.isArray(rows)) return null;
    return rows.filter(x => !String(x.path).startsWith('.builder/') && !isFolderPath(x.path));
  };
  const snapshot = async (id, note) => {
    const files = await codeFiles(id);
    if (!files) return { ok: false, error: 'مش قادر أقرا ملفات المشروع' };
    const map = {};
    files.forEach(f => { map[f.path] = String(f.content ?? ''); });
    const at = new Date().toISOString();
    const body = JSON.stringify({ at, note: String(note || '').slice(0, 120), files: map });
    const bytes = Buffer.byteLength(body, 'utf8');
    if (bytes > 900000) return { ok: false, error: 'المشروع كبير أوي على نسخة محفوظة (أكبر من 900 كيلوبايت).' };
    const v = 'v' + Date.now();
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path: VER_DIR + v + '.json', content: body, bytes }]),
    });
    if (!w.ok) return { ok: false, error: 'مش قادر أحفظ النسخة دلوقتي' };
    const items = await readVerIndex(id);
    const entry = { v, at, note: String(note || '').slice(0, 120), files: files.length, bytes };
    const next = [entry, ...items.filter(x => x && x.v !== v)].slice(0, MAX_VERSIONS);
    // Only the newest ten are kept: the ones that fall off are deleted, not just hidden.
    for (const d of [entry, ...items].slice(MAX_VERSIONS)) {
      if (d && d.v && d.v !== v) await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(VER_DIR + d.v + '.json'), { method: 'DELETE' });
    }
    await writeVerIndex(id, next);
    return { ok: true, version: entry };
  };

  // ---- the plan the user can edit -------------------------------------------------------------
  // The plan starts as the one generated from the idea, but the user's edits are the truth once they
  // save them: they live in the project's reserved folder and the board builds its tasks from them.
  const PLAN_PATH = '.builder/plan.json';
  const readPlan = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(PLAN_PATH) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return null;
    try {
      const j = JSON.parse(rows[0].content || '{}');
      if (!Array.isArray(j.steps) || !j.steps.length) return null;
      return j.steps.filter(x => x && String(x.title || '').trim()).map(x => ({ title: String(x.title).slice(0, 200), doneWhen: String(x.doneWhen || '').slice(0, 200) }));
    } catch { return null; }
  };
  const writePlan = (id, steps) => rest('builder_files?on_conflict=project_id,path', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ project_id: id, path: PLAN_PATH, content: JSON.stringify({ steps: steps.slice(0, 40), at: new Date().toISOString() }), bytes: 0 }]),
  });

  // ---- feedback notes ---------------------------------------------------------------------
  // A note is a remark the user writes about their own project. It lives in the reserved folder
  // until they turn it into a task, which writes it into the project's real task list.
  const NOTES_PATH = '.builder/notes.json';
  const readNotes = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(NOTES_PATH) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return [];
    try { const j = JSON.parse(rows[0].content || '{}'); return Array.isArray(j.notes) ? j.notes : []; } catch { return []; }
  };
  const writeNotes = (id, notes) => rest('builder_files?on_conflict=project_id,path', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ project_id: id, path: NOTES_PATH, content: JSON.stringify({ notes: notes.slice(0, 50) }), bytes: 0 }]),
  });

  // ---- guided or standalone ---------------------------------------------------------------
  // Guided: the plan, the steps and the board walk the user through. Standalone: the files, the
  // machine and the preview only, for someone who already knows what they are doing. The choice is
  // stored with the project, so it is the same on every device.
  const MODE_PATH = '.builder/mode.json';
  const readMode = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(MODE_PATH) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return 'guided';
    try { const j = JSON.parse(rows[0].content || '{}'); return j.mode === 'standalone' ? 'standalone' : 'guided'; } catch { return 'guided'; }
  };
  const writeMode = (id, mode) => rest('builder_files?on_conflict=project_id,path', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ project_id: id, path: MODE_PATH, content: JSON.stringify({ mode, at: new Date().toISOString() }), bytes: 0 }]),
  });

  // ---- projects: every call runs as the caller, so RLS is the isolation, not our code ----
  const raw = String(req.headers.authorization || '');
  const token = raw.slice(7).trim();
  const rest = (path, init = {}) => fetch(SB_URL + '/rest/v1/' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + token, ...(init.headers || {}) },
    signal: AbortSignal.timeout(8000),
  });

  // معمارية المشروع: الطبقات والقرارات من ملفات المشروع الحقيقية.
  if (action === 'arch') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const pr = await rest('builder_projects?id=eq.' + id + '&select=id,idea,engine&limit=1');
    const prows = await pr.json().catch(() => null);
    if (!pr.ok || !Array.isArray(prows) || !prows[0]) return res.status(404).json({ ok: false, error: 'مش لاقي المشروع ده' });
    const fr = await rest('builder_files?project_id=eq.' + id + '&select=path&order=path');
    const frows = await fr.json().catch(() => null);
    if (!fr.ok || !Array.isArray(frows)) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    return res.json(architecture(prows[0].idea, frows));
  }

  // مكوّنات تفاعلية: بيكتب components/ui.js و components/demo.html جوه المشروع.
  if (action === 'components') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const own = await rest('builder_projects?id=eq.' + id + '&select=id&limit=1');
    const orows = await own.json().catch(() => null);
    if (!own.ok || !Array.isArray(orows) || !orows[0]) return res.status(404).json({ ok: false, error: 'مش لاقي المشروع ده' });
    const kit = componentsKit();
    const rowsW = kit.files.map(function (f) {
      return { project_id: id, path: f.path, content: f.content, bytes: Buffer.byteLength(f.content, 'utf8') };
    });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب ملفات المكوّنات دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, components: kit.components, written: rowsW.map(function (r) { return r.path; }), honest: kit.honest });
  }

  // Tasks helpers live here because the autonomous run below reads and writes the task list.
  const TASKS_PATH = '.builder/tasks.json';
  const readTasks = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(TASKS_PATH) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return null;
    try { const j = JSON.parse(rows[0].content || '{}'); return Array.isArray(j.tasks) ? j.tasks : null; } catch { return null; }
  };
  const writeTasks = async (id, tasks) => rest('builder_files?on_conflict=project_id,path', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ project_id: id, path: TASKS_PATH, content: JSON.stringify({ tasks: tasks.slice(0, 200), at: new Date().toISOString() }), bytes: JSON.stringify({ tasks }).length }]),
  });

  // مركز النشاط: سجل حقيقي لكل حاجة بتتعمل في المشروع. قبل كده كان مستنتج من الملفات
  // والتشغيلات بس، فمشروع اتعمل واتحفظت مقتطفات واتولّد ملخص كان بيفضل «مفيش نشاط».
  const ACT_PATH = '.builder/activity.json';
  const readActivity = async (id) => {
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(ACT_PATH) + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return [];
    try { const j = JSON.parse(rows[0].content || '{}'); return Array.isArray(j.items) ? j.items : []; } catch { return []; }
  };
  const logActivity = async (id, kind, text) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return false;
    try {
      const items = await readActivity(id);
      const line = { at: new Date().toISOString(), kind: String(kind || 'note').slice(0, 20), text: String(text || '').slice(0, 200) };
      if (!line.text) return false;
      // A repeated click on the same thing within a minute is the same event, not new activity.
      const dup = items[0] && items[0].text === line.text && (Date.now() - Date.parse(items[0].at || 0) < 60000);
      const next = (dup ? items : [line].concat(items)).slice(0, 80);
      const payload = JSON.stringify({ items: next });
      const w = await rest('builder_files?on_conflict=project_id,path', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ project_id: id, path: ACT_PATH, content: payload, bytes: Buffer.byteLength(payload, 'utf8') }]),
      });
      return w.ok;
    } catch { return false; }
  };

  // لوحة المهام بتعرض مهام الخطة حتى لو مفيش ملف مهام محفوظ. أي كاتب على قايمة المهام
  // لازم يبدأ من نفس القايمة دي، وإلا أول كتابة بتمسح المهام اللي المستخدم شايفها.
  const planTasks = async (id, project) => {
    const custom = await readPlan(id);
    const p = plan(project.idea, { name: project.name });
    const src = custom && custom.length ? custom : (p.steps || []);
    return src.map((st, i) => ({ id: 's' + i, title: String(st.title || '').slice(0, 200), status: 'new' }));
  };
  const tasksSeed = async (id, project) => {
    const saved = await readTasks(id);
    if (saved && saved.length) return saved;
    return planTasks(id, project);
  };

  // التنفيذ الذاتي: بيمشي على خطوات الخطة واحدة واحدة من غير ما تسأله، بيكتب ملفات كل خطوة
  // اللي ليها ملف بداية، ويعلّم مهمتها خلصت — وبيقف فورًا لو المشروع متوقف مؤقتًا أو نهائيًا.
  // ربط الملف بالخطوة بالمعنى مش بالترتيب: «الواجهة» بتاخد HTML/CSS، «المنطق» بياخد app.js،
  // «الاختبار» بياخد test.mjs، وهكذا. الأولوية للكلمات المفتاحية، ولو مفيش تطابق بناخد الفاضي.
  const STEP_FILES = [
    [/(واجه|تصميم|شكل|ستايل)/, ['index.html', 'styles.css']],
    [/(منطق|وظيف|استخدام|تفاعل|سلة|محادث|لعب|رسوم)/, ['app.js']],
    [/(اختبار|تجريب|test)/, ['test.mjs']],
    [/(تشغيل|شرح|توثيق|readme|دليل)/, ['README.md', 'package.json']],
    [/(هيكل|إعداد|قاعدة|بيانات|سيرفر|خادم|مصادقة|دخول)/, ['package.json', 'server.js', 'db/db.js']]
  ];
  function pickByStep(title, scafMap, have) {
    const t = String(title || '');
    for (const [re, files] of STEP_FILES) {
      if (re.test(t)) {
        const hit = files.filter(fp => scafMap.has(fp) && !have.has(fp));
        if (hit.length) return hit;
      }
    }
    return [...scafMap.keys()].filter(fp => !have.has(fp)).slice(0, 2);
  }

  if (action === 'autoRun') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const blockedA = await blockBuild(id);
    if (blockedA) return res.status(blockedA.status).json(blockedA.body);
    const pj = await rest('builder_projects?id=eq.' + id + '&select=*');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = pjRows[0];
    const p = plan(project.idea, { name: project.name });
    const custom = await readPlan(id);
    const steps = custom && custom.length ? custom : (p.steps || []);
    if (!steps.length) return res.status(400).json({ ok: false, error: 'مفيش خطة في المشروع ده' });
    const beforeA = await codeFiles(id);
    if (beforeA && beforeA.length) await snapshot(id, 'قبل التنفيذ الذاتي');
    const scaf = scaffold(project, p);
    const scafMap = new Map(scaf.map(f => [String(f.path), String(f.content)]));
    const tasks = await tasksSeed(id, project);
    const results = [];
    let stopped = null;
    for (const step of steps) {
      const st = await readState(id);
      if (st.build === 'paused' || st.build === 'stopped') { stopped = st.build; break; }
      const have = new Set(((await codeFiles(id)) || []).map(f => String(f.path)));
      // الخطة اللي المستخدم بيحرّرها بنفسه (سطور نصية) ملهاش ملفات مربوطة، فكانت كل خطوة
      // بتتخطّى والمشروع بيفضل فاضي. لو الخطوة ملهاش ملفات، بنكتب اللي فاضل من ملفات البداية.
      const want = (step.files && step.files.length)
        ? step.files.filter(fp => scafMap.has(fp) && !have.has(fp))
        : pickByStep(step.title, scafMap, have);
      if (want.length) {
        const rowsW = want.map(fp => ({ project_id: id, path: fp, content: scafMap.get(fp).slice(0, BUILDER_LIMITS.maxFileBytes), bytes: Buffer.byteLength(scafMap.get(fp), 'utf8') }));
        const w = await rest('builder_files?on_conflict=project_id,path', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(rowsW),
        });
        if (!w.ok) { results.push({ title: step.title, status: 'failed', files: [], why: 'الكتابة على قاعدة البيانات فشلت' }); break; }
      }
      const idx = tasks.findIndex(t => String(t.title || '').trim() === String(step.title || '').trim());
      // A step with nothing left to write is skipped, not finished. Marking it done told the board the
      // work happened when nothing ran, so «اتخطّى 1» and a full ✅ row contradicted each other.
      const stepStatus = want.length ? 'done' : 'skipped';
      if (idx > -1 && tasks[idx].status !== 'done') {
        tasks[idx].status = stepStatus;
        if (stepStatus === 'done') tasks[idx].doneAt = new Date().toISOString();
        else { tasks[idx].skippedAt = new Date().toISOString(); delete tasks[idx].doneAt; }
      }
      results.push({ title: step.title, status: stepStatus, files: want });
      await touchProject(id);
    }
    if (tasks.length) await writeTasks(id, tasks);
    return res.json({
      ok: true,
      ran: results.filter(r => r.status === 'done').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      steps: results,
      stopped: stopped,
      honest: stopped === 'paused' ? 'الوقوف بسبب «إيقاف مؤقت»: الخطوات اللي بعدها ما اشتغلتش.'
        : stopped === 'stopped' ? 'الوقوف بسبب «إيقاف نهائي»: الخطوات اللي بعدها ما اشتغلتش.'
        : (results.filter(r => r.status === 'done').length === 0
          // ⚠️ كان بيقول «الخطوات اتنفذت» حتى لما كل الخطوات اتخطّت — ادعاء إن شغل حصل وهو ماحصلش.
          ? 'مفيش خطوة اتكتب فيها ملف في الجولة دي: خطوات الخطة مش مطابقة لملفات البداية اللي المولّد بيعرف يكتبها. المشروع زي ما هو، ومفيش حاجة اتلفّقت.'
          : 'الخطوات اتنفذت بملفات البداية الحقيقية، والمهام اتعلّمت خلصت. ده تنفيذ للخطة، مش ضمان إن المشروع جاهز للنشر.'),
    });
  }

  // استكمال المشروع: بيكمّل من أول خطوة لسه ما خلصتش، وبيفكّ الوقوف لو المستخدم طلب يكمّل.
  if (action === 'resumeBuild') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const pj = await rest('builder_projects?id=eq.' + id + '&select=*');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = pjRows[0];
    const p = plan(project.idea, { name: project.name });
    const custom = await readPlan(id);
    const steps = custom && custom.length ? custom : (p.steps || []);
    if (!steps.length) return res.status(400).json({ ok: false, error: 'مفيش خطة في المشروع ده' });
    const tasks = await tasksSeed(id, project);
    const have = new Set(((await codeFiles(id)) || []).map(f => String(f.path)));
    const scaf = scaffold(project, p);
    const scafMap = new Map(scaf.map(f => [String(f.path), String(f.content)]));
    const doneTitles = new Set(tasks.filter(t => t.status === 'done').map(t => String(t.title || '').trim()));
    const remaining = steps.filter(function (step) {
      // الخطة اللي المستخدم بيحرّرها بنفسه (سطور نصية) ملهاش ملفات مربوطة، فكانت كل خطوة
      // بتتخطّى والمشروع بيفضل فاضي. لو الخطوة ملهاش ملفات، بنكتب اللي فاضل من ملفات البداية.
      const want = (step.files && step.files.length)
        ? step.files.filter(fp => scafMap.has(fp) && !have.has(fp))
        : pickByStep(step.title, scafMap, have);
      return want.length > 0 || !doneTitles.has(String(step.title || '').trim());
    });
    const st0 = await readState(id);
    const nowIso = new Date().toISOString();
    await writeState(id, { build: 'active', at: nowIso, prev: st0.build || 'active', continuedAt: nowIso });
    if (!remaining.length) return res.json({ ok: true, from: '', ran: 0, skipped: 0, steps: [], honest: 'المشروع مكمّل خلاص: كل خطوات الخطة ملفاتها موجودة ومهامها خلصت — مفيش حاجة تتكمّل.' });
    const results = [];
    for (const step of remaining) {
      // الخطة اللي المستخدم بيحرّرها بنفسه (سطور نصية) ملهاش ملفات مربوطة، فكانت كل خطوة
      // بتتخطّى والمشروع بيفضل فاضي. لو الخطوة ملهاش ملفات، بنكتب اللي فاضل من ملفات البداية.
      const want = (step.files && step.files.length)
        ? step.files.filter(fp => scafMap.has(fp) && !have.has(fp))
        : pickByStep(step.title, scafMap, have);
      if (want.length) {
        const rowsW = want.map(fp => ({ project_id: id, path: fp, content: scafMap.get(fp).slice(0, BUILDER_LIMITS.maxFileBytes), bytes: Buffer.byteLength(scafMap.get(fp), 'utf8') }));
        const w = await rest('builder_files?on_conflict=project_id,path', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(rowsW),
        });
        if (!w.ok) { results.push({ title: step.title, status: 'failed', files: [] }); break; }
        want.forEach(fp => have.add(fp));
      }
      const idx = tasks.findIndex(t => String(t.title || '').trim() === String(step.title || '').trim());
      const stepStatus = want.length ? 'done' : 'skipped';
      if (idx > -1 && tasks[idx].status !== 'done') {
        tasks[idx].status = stepStatus;
        if (stepStatus === 'done') tasks[idx].doneAt = nowIso;
        else { tasks[idx].skippedAt = nowIso; delete tasks[idx].doneAt; }
      }
      results.push({ title: step.title, status: stepStatus, files: want });
      await touchProject(id);
    }
    if (tasks.length) await writeTasks(id, tasks);
    const from = String((remaining[0] || {}).title || '');
    const wrote = results.filter(r => r.status === 'done').length;
    return res.json({
      ok: true, from: from, ran: wrote, skipped: results.filter(r => r.status === 'skipped').length, steps: results,
      honest: 'كمّلت من «' + from + '»: ' + results.length + ' خطوة، منهم ' + wrote + ' اتكتب فيهم ملفات. الباقي كان جاهز فاتخطى.',
    });
  }




  // اختبار الأمان: فحص ثابت لملفات المشروع.
  if (action === 'security') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const own = await rest('builder_projects?id=eq.' + id + '&select=id&limit=1');
    const orows = await own.json().catch(() => null);
    if (!own.ok || !Array.isArray(orows) || !orows[0]) return res.status(404).json({ ok: false, error: 'مش لاقي المشروع ده' });
    const files = await codeFiles(id);
    if (!files) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    return res.json(security(files));
  }

  // اختبار الأداء: قياسات من ملفات المشروع.
  if (action === 'perf') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const own = await rest('builder_projects?id=eq.' + id + '&select=id&limit=1');
    const orows = await own.json().catch(() => null);
    if (!own.ok || !Array.isArray(orows) || !orows[0]) return res.status(404).json({ ok: false, error: 'مش لاقي المشروع ده' });
    const files = await codeFiles(id);
    if (!files) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    return res.json(perf(files));
  }

  // إصلاح الأخطاء تلقائيًا: بيصلّح الحاجات اللي ليها حل واحد صحيح ويكتبها في المشروع.
  if (action === 'autofix') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const own = await rest('builder_projects?id=eq.' + id + '&select=id&limit=1');
    const orows = await own.json().catch(() => null);
    if (!own.ok || !Array.isArray(orows) || !orows[0]) return res.status(404).json({ ok: false, error: 'مش لاقي المشروع ده' });
    const files = await codeFiles(id);
    if (!files) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    const fix = autofix(files);
    if (!fix.files.length) return res.json({ ok: true, applied: [], written: [], honest: fix.honest });
    const rowsW = fix.files.map(function (f) {
      return { project_id: id, path: f.path, content: f.content, bytes: Buffer.byteLength(f.content, 'utf8') };
    });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب الإصلاحات دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, applied: fix.applied, written: rowsW.map(function (r) { return r.path; }), honest: fix.honest });
  }

  // مراجعة التصميم: تباين حقيقي + إصلاح اللون الأساسي لو مش مقروء.
  if (action === 'designReview') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const tk = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent('design/tokens.json') + '&select=content&limit=1');
    const trows = await tk.json().catch(() => null);
    if (!tk.ok || !Array.isArray(trows) || !trows[0]) return res.status(404).json({ ok: false, error: 'مفيش تصميم في المشروع لسه: اضغط «ولّد التصميم» الأول' });
    let tokens = null;
    try { tokens = JSON.parse(trows[0].content || '{}'); } catch { tokens = null; }
    const rev = designReview(tokens);
    if (!rev.ok) return res.status(400).json(rev);
    if (!body.apply || !rev.fixed) return res.json(rev);
    const kit = designKit(rev.fixed.style, rev.fixed.accent);
    const rowsW = kit.files.map(function (f) {
      return { project_id: id, path: f.path, content: f.content, bytes: Buffer.byteLength(f.content, 'utf8') };
    });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب التصميم المعدّل دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, applied: true, checks: rev.checks, issues: rev.issues, fixed: rev.fixed, written: rowsW.map(function (r) { return r.path; }), honest: rev.honest });
  }

  // مصمم الواجهات: بيكتب ملفات تصميم حقيقية جوه المشروع (tokens + css + صفحة مكوّنات).
  if (action === 'design') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const own = await rest('builder_projects?id=eq.' + id + '&select=id&limit=1');
    const orows = await own.json().catch(() => null);
    if (!own.ok || !Array.isArray(orows) || !orows[0]) return res.status(404).json({ ok: false, error: 'مش لاقي المشروع ده' });
    const kit = designKit(body.style, body.accent);
    const rowsW = kit.files.map(function (f) {
      return { project_id: id, path: f.path, content: f.content, bytes: Buffer.byteLength(f.content, 'utf8') };
    });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب ملفات التصميم دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, tokens: kit.tokens, components: kit.components, written: rowsW.map(function (r) { return r.path; }), honest: kit.honest });
  }

  if (action === 'create') {
    const p = plan(body.idea, { name: body.name });
    if (!p.ok) return res.status(400).json(p);
    const r = await rest('builder_projects', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ user_id: user.id, name: p.title, idea: p.idea, status: 'planned' }),
    });
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows[0]) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ المشروع دلوقتي' });
    await logActivity(rows[0].id, 'project', 'اتعمل مشروع جديد: ' + p.title);
    return res.json({ ok: true, project: rows[0], plan: p });
  }

  // مشروع من محرر الأكواد: بيتسجل كمشروع حقيقي للمستخدم بنفس الجدول والملفات، وبيميزه
  // عمود engine='code' عشان صفحة Home تعرض مشاريع الكود بس من غير ما تلمس مشاريع البيلدر.
  if (action === 'createCode') {
    const lang = String(body.lang || 'python').toLowerCase().replace(/[^a-z+]/g, '').slice(0, 12) || 'python';
    const name = String(body.name || 'Code Project').slice(0, 80);
    const file = String(body.file || 'main.py').slice(0, 200).replace(/^\/+/, '');
    const content = String(body.content == null ? '' : body.content).slice(0, BUILDER_LIMITS.maxFileBytes);
    const r = await rest('builder_projects', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ user_id: user.id, name: name, idea: 'code:' + lang, status: 'planned', engine: 'code' }),
    });
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows[0]) return res.status(502).json({ ok: false, error: 'مش قادر أعمل المشروع دلوقتي' });
    const id = rows[0].id;
    if (file) {
      await rest('builder_files?on_conflict=project_id,path', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ project_id: id, path: file, content: content, bytes: Buffer.byteLength(content, 'utf8') }]),
      });
    }
    await logActivity(id, 'project', 'اتعمل مشروع كود: ' + name);
    return res.json({ ok: true, project: rows[0], lang: lang, file: file });
  }

  if (action === 'list') {
    const r = await rest('builder_projects?status=neq.library&status=neq.archived&select=id,name,status,engine,updated_at&order=updated_at.desc&limit=50');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return res.status(502).json({ ok: false, error: 'مش قادر أجيب مشاريعك دلوقتي' });
    // عدّاد مهام كل مشروع لشريط التقدم في «مشاريعي». قراءة بس: المهام محفوظة كصف واحد
    // في builder_files على مسار .builder/tasks.json — مفيش أي كتابة ولا تغيير في الجداول هنا.
    // لو القراءة فشلت لأي سبب، المشاريع بترجع زي الأول من غير عدّاد بدل ما الصفحة تقع.
    const counts = {};
    try {
      const ids = rows.map((p) => String(p && p.id || '')).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      if (ids.length) {
        const t = await rest('builder_files?path=eq.' + encodeURIComponent('.builder/tasks.json') + '&project_id=in.(' + ids.join(',') + ')&select=project_id,content');
        const trs = await t.json().catch(() => null);
        (Array.isArray(trs) ? trs : []).forEach(function (row) {
          try {
            const j = JSON.parse(row.content || '{}');
            const list = Array.isArray(j.tasks) ? j.tasks : [];
            counts[row.project_id] = { total: list.length, done: list.filter((x) => x && x.status === 'done').length };
          } catch (e) {}
        });
      }
    } catch (e) {}
    const withCounts = rows.map((p) => Object.assign({}, p, counts[p.id] || { total: 0, done: 0 }, { tasks_total: (counts[p.id] || {}).total || 0, tasks_done: (counts[p.id] || {}).done || 0 }));
    return res.json({ ok: true, projects: withCounts, count: withCounts.length });
  }

  if (action === 'get') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const r = await rest('builder_projects?id=eq.' + id + '&select=*');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return res.status(502).json({ ok: false, error: 'مش قادر أقرا المشروع' });
    if (!rows.length) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const f = await rest('builder_files?project_id=eq.' + id + '&select=path,bytes,updated_at&order=path');
    const files = await f.json().catch(() => []);
    // The builder's own bookkeeping (.builder/) is never part of the user's file list.
    const mine = (Array.isArray(files) ? files : []).filter(x => !String(x.path).startsWith('.builder/'));
    const ctl = await readState(id);
    const custom = await readPlan(id);
    const gen = plan(rows[0].idea, { name: rows[0].name });
    const steps = custom || (gen.steps || []).map(x => ({ title: String(x.title || '').slice(0, 200), doneWhen: String(x.doneWhen || '').slice(0, 200), days: Number(x.days) || 1 }));
    const mode = await readMode(id);
    const notes = await readNotes(id);
    return res.json({ ok: true, project: rows[0], files: mine, control: ctl.build, controlAt: ctl.at, plan: { steps, custom: !!custom }, mode, notes });
  }

  const ARCHIVE_MARK = '.builder/archived.json';
  // أرشفة مشروع: بيختفي من القايمة، وملفاته بتفضل في قاعدة البيانات. مفيش حذف نهائي من هنا
  // لأن الشغل ده شغل محمد، وضغطة بالغلط متضيّعش مشروع. الرجوع من «archiveList» + «restoreProject».
  if (action === 'archiveProject') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    if (String(body.confirm || '') !== '1') return res.status(400).json({ ok: false, error: 'الأرشفة محتاجة تأكيد' });
    const r0 = await rest('builder_projects?id=eq.' + id + '&select=id,status');
    const rows0 = await r0.json().catch(() => null);
    if (!r0.ok || !Array.isArray(rows0)) return res.status(502).json({ ok: false, error: 'مش قادر أوصل للمشروع دلوقتي' });
    if (!rows0.length) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    if (String(rows0[0].status) === 'library') return res.status(400).json({ ok: false, error: 'مكتبة الأكواد مش بتتأرشف من هنا' });
    if (String(rows0[0].status) === 'archived') return res.json({ ok: true, archived: id, already: true });
    // بنحفظ الحالة اللي كان عليها جوه ملفات المشروع نفسها، عشان الرجوع يرجّعه لحالته مش لحالة عامة.
    try {
      const prevJson = JSON.stringify({ prev: String(rows0[0].status || 'planned'), at: new Date().toISOString() });
      await rest('builder_files?on_conflict=project_id,path', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ project_id: id, path: ARCHIVE_MARK, content: prevJson, bytes: Buffer.byteLength(prevJson, 'utf8') }]),
      });
    } catch {}
    const p1 = await rest('builder_projects?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'archived', updated_at: new Date().toISOString() }) });
    if (!p1.ok) return res.status(502).json({ ok: false, error: 'مش قادر أرشف المشروع دلوقتي' });
    return res.json({ ok: true, archived: id });
  }

  if (action === 'archiveList') {
    const r = await rest('builder_projects?status=eq.archived&select=id,name,updated_at&order=updated_at.desc&limit=50');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return res.status(502).json({ ok: false, error: 'مش قادر أجيب الأرشيف دلوقتي' });
    return res.json({ ok: true, projects: rows, count: rows.length });
  }

  if (action === 'restoreProject') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const r0 = await rest('builder_projects?id=eq.' + id + '&select=id,status');
    const rows0 = await r0.json().catch(() => null);
    if (!r0.ok || !Array.isArray(rows0)) return res.status(502).json({ ok: false, error: 'مش قادر أوصل للمشروع دلوقتي' });
    if (!rows0.length) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    if (String(rows0[0].status) !== 'archived') return res.status(400).json({ ok: false, error: 'المشروع ده مش في الأرشيف' });
    // الرجوع بيرجّع الحالة الأصلية لو محفوظة، وإلا «مخطط».
    let back = 'planned';
    try {
      const a = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(ARCHIVE_MARK) + '&select=content');
      const arows = await a.json().catch(() => null);
      const j = arows && arows[0] ? JSON.parse(arows[0].content || '{}') : null;
      const cand = String((j && j.prev) || '');
      if (['planned', 'active', 'building', 'paused', 'done', 'completed'].includes(cand)) back = cand;
    } catch {}
    const p1 = await rest('builder_projects?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: back, updated_at: new Date().toISOString() }) });
    if (!p1.ok) return res.status(502).json({ ok: false, error: 'مش قادر أرجّع المشروع دلوقتي' });
    return res.json({ ok: true, restored: id });
  }

  // إعادة تسمية مشروع: الاسم بس، مفيش أي لمس للملفات ولا للمهام. الحذف النهائي مش موجود بالتصميم.
  if (action === 'renameProject') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const name = String(body.name || '').trim().replace(/\s+/g, ' ');
    if (name.length < 2) return res.status(400).json({ ok: false, error: 'الاسم قصير أوي' });
    if (name.length > 80) return res.status(400).json({ ok: false, error: 'الاسم طويل أوي — ٨٠ حرف بحد أقصى' });
    const r0 = await rest('builder_projects?id=eq.' + id + '&select=id,status');
    const rows0 = await r0.json().catch(() => null);
    if (!r0.ok || !Array.isArray(rows0)) return res.status(502).json({ ok: false, error: 'مش قادر أوصل للمشروع دلوقتي' });
    if (!rows0.length) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    if (String(rows0[0].status) === 'library') return res.status(400).json({ ok: false, error: 'مكتبة الأكواد مش بتتسمّى من هنا' });
    const p1 = await rest('builder_projects?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name: name, updated_at: new Date().toISOString() }) });
    if (!p1.ok) return res.status(502).json({ ok: false, error: 'مش قادر أغيّر الاسم دلوقتي' });
    return res.json({ ok: true, id: id, name: name });
  }

  // مكتبة الأكواد: بتتحفظ على حساب المستخدم، مش على الجهاز. التخزين في مشروع مخفي حالته
  // 'library' (ملف .builder/snippets.json) فبياخد نفس عزل RLS بتاع المشاريع، ومش بيظهر في «مشاريعي».
  const SNIPS_PATH = '.builder/snippets.json';
  const libraryProject = async (create) => {
    const r = await rest('builder_projects?status=eq.library&select=id&order=created_at.asc&limit=5');
    const rows = await r.json().catch(() => null);
    if (!r.ok) return { err: 'مش قادر أوصل للمكتبة دلوقتي' };
    const list = Array.isArray(rows) ? rows : [];
    if (list.length) return { id: list[0].id, all: list.map(x => x.id) };
    if (!create) return { none: true };
    const c = await rest('builder_projects', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ user_id: user.id, name: 'مكتبة الأكواد', idea: 'مقتطفات أكواد محفوظة على الحساب', status: 'library' }),
    });
    const crows = await c.json().catch(() => null);
    if (!c.ok || !Array.isArray(crows) || !crows[0]) return { err: 'مش قادر أعمل مكتبة على حسابك' };
    return { id: crows[0].id, all: [crows[0].id] };
  };

  if (action === 'snipsGet') {
    // بنقرا الملف نفسه على طول (RLS بتحدد صفوف المستخدم)، من غير ما ندور على مشروع المكتبة الأول.
    const r = await rest('builder_files?path=eq.' + encodeURIComponent(SNIPS_PATH) + '&select=content,project_id');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return res.status(502).json({ ok: false, error: 'مش قادر أقرا المكتبة' });
    for (const row of rows) {
      let list = [];
      try { const j2 = JSON.parse(row.content || '[]'); list = Array.isArray(j2) ? j2 : (Array.isArray(j2 && j2.snippets) ? j2.snippets : []); } catch { list = []; }
      if (list.length) return res.json({ ok: true, snippets: list.slice(0, 300) });
    }
    return res.json({ ok: true, snippets: [] });
  }

  if (action === 'snipsSave') {
    const raw = Array.isArray(body.snippets) ? body.snippets : [];
    const clean = raw.slice(0, 300).map(function (x, i) {
      return {
        id: String(x.id || ('s' + i)).slice(0, 40),
        title: String(x.title || '').slice(0, 120),
        lang: String(x.lang || 'js').slice(0, 10),
        code: String(x.code || '').slice(0, 8000),
        at: Number(x.at) || Date.now(),
      };
    }).filter(x => x.title);
    const lib = await libraryProject(true);
    if (lib.err) return res.status(502).json({ ok: false, error: lib.err });
    const payload = JSON.stringify({ snippets: clean });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: lib.id, path: SNIPS_PATH, content: payload, bytes: Buffer.byteLength(payload, 'utf8') }]),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ المكتبة على حسابك' });
    await logActivity(lib.id, 'snip', 'اتحفظ مقتطف: ' + (clean[0] ? clean[0].title : '') + (clean.length > 1 ? ' (+' + (clean.length - 1) + ')' : ''));
    return res.json({ ok: true, count: clean.length });
  }

  if (action === 'saveFiles') {
    const id = String(body.id || '');
    const files = Array.isArray(body.files) ? body.files.slice(0, BUILDER_LIMITS.maxFiles) : [];
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    if (!files.length) return res.status(400).json({ ok: false, error: 'مفيش ملفات' });
    const rows = files.map(f => ({
      project_id: id,
      path: String(f.path || '').slice(0, 300),
      content: String(f.content ?? '').slice(0, BUILDER_LIMITS.maxFileBytes),
      bytes: Buffer.byteLength(String(f.content ?? ''), 'utf8'),
    })).filter(f => f.path && !String(f.path).startsWith('.builder/') && !isFolderPath(f.path));
    const r = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
    if (!r.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ الملفات دلوقتي' });
    await rest('builder_projects?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ updated_at: new Date().toISOString() }) });
    await logActivity(id, 'file', 'اتحفظ ' + rows.length + ' ملف في المشروع');
    return res.json({ ok: true, saved: rows.length });
  }

  // ---- project board: tasks, activity, counts ------------------------------------------------
  // The board's own data lives in the project's reserved '.builder/' folder inside builder_files,
  // so it inherits the same per-user isolation and needs no new table.

  if (action === 'tasksSave') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const tasks = Array.isArray(body.tasks) ? body.tasks : [];
    const clean = tasks.map((t, i) => ({
      id: String(t.id || ('t' + i)).slice(0, 40),
      title: String(t.title || '').slice(0, 200),
      status: ['new', 'doing', 'done', 'skipped'].includes(t.status) ? t.status : 'new',
      ...(t.doneAt ? { doneAt: String(t.doneAt).slice(0, 40) } : {}),
      ...(t.skippedAt ? { skippedAt: String(t.skippedAt).slice(0, 40) } : {}),
    })).filter(t => t.title);
    const w = await writeTasks(id, clean);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ المهام' });
    await logActivity(id, 'task', 'اتحدّثت المهام (' + clean.length + ' مهمة)');
    return res.json({ ok: true, tasks: clean });
  }

  // استرجاع مهام الخطة الناقصة: بيزوّد بس، ومش بيلمس ولا بيحذف ولا بيغيّر حالة أي مهمة موجودة.
  if (action === 'tasksMissing' || action === 'tasksRestore') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const pj = await rest('builder_projects?id=eq.' + id + '&select=id,name,idea');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = pjRows[0];
    const saved = (await readTasks(id)) || [];
    const want = await planTasks(id, project);
    const have = new Set(saved.map(t => String(t.title || '').trim()));
    const missing = want.filter(t => !have.has(String(t.title || '').trim()));
    if (action === 'tasksMissing') {
      return res.json({ ok: true, missing: missing.map(t => String(t.title || '')), saved: saved.length, plan: want.length });
    }
    if (!missing.length) return res.json({ ok: true, added: 0, tasks: saved, honest: 'مفيش مهام ناقصة — القايمة فيها كل خطوات الخطة.' });
    const stamp = Date.now().toString(36);
    const next = [...saved, ...missing.map((t, i) => ({ id: 'r' + stamp + i, title: String(t.title || '').slice(0, 200), status: 'new' }))];
    const w = await writeTasks(id, next);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ المهام دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, added: missing.length, tasks: next, honest: 'اتضافت ' + missing.length + ' مهمة. الموجود مكانه زي ما هو.' });
  }

  if (action === 'board') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const pj = await rest('builder_projects?id=eq.' + id + '&select=id,name,idea,status,updated_at');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = pjRows[0];
    // Tasks start as the plan's own steps, so the board is never an empty shell.
    let tasks = await readTasks(id);
    // An empty list is treated like a missing one: the board always starts from the project's own plan.
    const seeded = !tasks || !tasks.length;
    if (seeded) {
      // The user's edited plan wins over the generated one, so the board matches what they wrote.
      const custom = await readPlan(id);
      const p = plan(project.idea, { name: project.name });
      const src = custom && custom.length ? custom : (p.steps || []);
      tasks = src.map((st, i) => ({ id: 's' + i, title: String(st.title || '').slice(0, 200), status: 'new' }));
    }
    const f = await rest('builder_files?project_id=eq.' + id + '&select=path,bytes,updated_at&order=updated_at.desc&limit=200');
    const files = (await f.json().catch(() => [])) || [];
    const runsRes = await rest('builder_runs?project_id=eq.' + id + '&select=command,status,exit_code,output,started_at,ended_at&order=started_at.desc&limit=20');
    const runs = (await runsRes.json().catch(() => [])) || [];
    const codeFiles = (Array.isArray(files) ? files : []).filter(x => !String(x.path).startsWith('.builder/') && !isFolderPath(x.path));
    const logged = await readActivity(id);
    const activity = [
      ...logged.map(x => ({ at: x.at, kind: x.kind || 'log', text: String(x.text || '') })),
      ...codeFiles.slice(0, 8).map(x => ({ at: x.updated_at, kind: 'file', text: 'ملف: ' + x.path })),
      ...(Array.isArray(runs) ? runs : []).map(r => ({ at: r.ended_at || r.started_at, kind: 'run', text: (r.status === 'ok' ? '✅ ' : r.status === 'failed' ? '❌ ' : '⏳ ') + r.command + (r.exit_code !== null && r.exit_code !== undefined ? ' · خروج ' + r.exit_code : '') })),
    ].filter(a => a.at && a.text).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 30);
    const done = tasks.filter(t => t.status === 'done').length;
    const skippedN = tasks.filter(t => t.status === 'skipped').length;
    return res.json({
      ok: true, seeded,
      project: { id: project.id, name: project.name, status: project.status },
      tasks,
      counts: { files: codeFiles.length, bytes: codeFiles.reduce((n, x) => n + (x.bytes || 0), 0), runs: Array.isArray(runs) ? runs.length : 0, tasks: tasks.length, done, skipped: skippedN, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 },
      lastRun: Array.isArray(runs) && runs[0] ? { status: runs[0].status, command: runs[0].command, exit: runs[0].exit_code, at: runs[0].ended_at || runs[0].started_at } : null,
      activity,
      hasHtml: codeFiles.some(x => /\.html?$/i.test(String(x.path))),
    });
  }

  // One file's saved text, so the app can show it in an editor and write it back with saveFiles.
  if (action === 'readFile') {
    const id = String(body.id || '');
    const path = String(body.path || '').slice(0, 300);
    if (!/^[0-9a-f-]{36}$/i.test(id) || !path) return res.status(400).json({ ok: false, error: 'محتاج المشروع ومسار الملف' });
    const f = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(path) + '&select=path,content,bytes');
    const rows = await f.json().catch(() => null);
    if (!f.ok || !Array.isArray(rows)) return res.status(502).json({ ok: false, error: 'مش قادر أقرا الملف' });
    if (!rows.length) return res.status(404).json({ ok: false, error: 'الملف مش موجود' });
    return res.json({ ok: true, path: rows[0].path, content: rows[0].content || '', bytes: rows[0].bytes || 0 });
  }

  // ---- file management: create, folder, rename, delete --------------------------------------
  // All four live in builder_files like every other project file, so the same RLS isolation covers
  // them and no new table is needed. A folder is a row whose path ends with '/'.
  if (action === 'newFile') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const cp = cleanPath(body.path);
    if (!cp.ok) return res.status(400).json({ ok: false, error: cp.error });
    if (isFolderPath(cp.path)) return res.status(400).json({ ok: false, error: 'المسار ده اسم مجلد' });
    const paths = await allPaths(id);
    if (!paths) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    if (paths.indexOf(cp.path) >= 0) return res.status(409).json({ ok: false, error: 'فيه ملف بنفس الاسم ده' });
    const real = paths.filter(p => !isFolderPath(p));
    if (real.length >= BUILDER_LIMITS.maxFiles) return res.status(429).json({ ok: false, error: 'وصلت لحد ' + BUILDER_LIMITS.maxFiles + ' ملف في المشروع' });
    const content = String(body.content == null ? '' : body.content).slice(0, BUILDER_LIMITS.maxFileBytes);
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path: cp.path, content, bytes: Buffer.byteLength(content, 'utf8') }]),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أعمل الملف دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, path: cp.path, bytes: Buffer.byteLength(content, 'utf8') });
  }

  if (action === 'newFolder') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const cp = cleanPath(body.path);
    if (!cp.ok) return res.status(400).json({ ok: false, error: cp.error });
    const folder = cp.path + '/';
    const paths = await allPaths(id);
    if (!paths) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    if (paths.indexOf(folder) >= 0) return res.status(409).json({ ok: false, error: 'فيه مجلد بنفس الاسم ده' });
    if (paths.some(p => p === cp.path)) return res.status(409).json({ ok: false, error: 'فيه ملف بنفس الاسم ده' });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path: folder, content: '', bytes: 0 }]),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أعمل المجلد دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, path: folder });
  }

  if (action === 'rename') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const fromRaw = String(body.from || '').trim().replace(/\\/g, '/');
    const cp = cleanPath(body.to);
    if (!cp.ok) return res.status(400).json({ ok: false, error: cp.error });
    if (!fromRaw) return res.status(400).json({ ok: false, error: 'محتاج المسار القديم' });
    const from = isFolderPath(fromRaw) ? fromRaw : fromRaw.replace(/\/+$/, '');
    const paths = await allPaths(id);
    if (!paths) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    const folder = isFolderPath(from);
    const source = folder ? paths.filter(p => p === from || p.startsWith(from)) : paths.filter(p => p === from);
    if (!source.length) return res.status(404).json({ ok: false, error: 'مش لاقي الملف أو المجلد ده' });
    const target = folder ? cp.path + '/' : cp.path;
    // The whole subtree moves: each old path maps to the new root plus its own tail.
    const plan = source.map(p => ({ from: p, to: folder ? target + p.slice(from.length) : target }));
    const taken = new Set(paths);
    for (const m of plan) {
      if (m.from === m.to) continue;
      if (taken.has(m.to) && source.indexOf(m.to) < 0) return res.status(409).json({ ok: false, error: 'الاسم الجديد مستخدم بالفعل: ' + m.to });
    }
    if (!plan.some(m => m.from !== m.to)) return res.json({ ok: true, path: target, moved: 0 });
    const read = await rest('builder_files?project_id=eq.' + id + '&select=path,content,bytes');
    const rows = await read.json().catch(() => null);
    if (!read.ok || !Array.isArray(rows)) return res.status(502).json({ ok: false, error: 'مش قادر أقرا الملفات' });
    const byPath = new Map(rows.map(r => [String(r.path), r]));
    const next = plan.filter(m => m.from !== m.to).map(m => {
      const r = byPath.get(m.from) || { content: '', bytes: 0 };
      return { project_id: id, path: m.to, content: String(r.content || ''), bytes: Number(r.bytes || 0) };
    });
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(next),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أغيّر الاسم دلوقتي' });
    // Only after the new rows are safely written do the old ones go.
    for (const m of plan) {
      if (m.from === m.to) continue;
      await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(m.from), { method: 'DELETE' });
    }
    await touchProject(id);
    return res.json({ ok: true, from, path: target, moved: next.length });
  }

  if (action === 'remove') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const raw = String(body.path || '').trim().replace(/\\/g, '/');
    if (!raw) return res.status(400).json({ ok: false, error: 'محتاج مسار الملف' });
    const folder = isFolderPath(raw);
    const path = folder ? raw : raw.replace(/\/+$/, '');
    // The bookkeeping folder is never deletable, whatever the client sends.
    if (path === '.builder' || path.startsWith('.builder/')) return res.status(403).json({ ok: false, error: 'المسار ده محجوز للنظام ومينفعش يتمسح' });
    const paths = await allPaths(id);
    if (!paths) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    const source = folder ? paths.filter(p => p === path || p.startsWith(path)) : paths.filter(p => p === path);
    if (!source.length) return res.status(404).json({ ok: false, error: 'مش لاقي الملف ده' });
    for (const p of source) {
      const d = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(p), { method: 'DELETE' });
      if (!d.ok) return res.status(502).json({ ok: false, error: 'مش قادر أمسح دلوقتي' });
    }
    await touchProject(id);
    return res.json({ ok: true, path, removed: source.length });
  }

  if (action === 'noteAdd') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const text = String(body.text || '').trim().slice(0, 500);
    if (!text) return res.status(400).json({ ok: false, error: 'اكتب الملاحظة الأول' });
    const notes = await readNotes(id);
    const note = { id: 'n' + Date.now(), text, at: new Date().toISOString(), done: false };
    const next = [note, ...notes].slice(0, 50);
    const w = await writeNotes(id, next);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ الملاحظة دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, note, notes: next });
  }

  if (action === 'noteDel') {
    const id = String(body.id || '');
    const nid = String(body.note || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const notes = await readNotes(id);
    const next = notes.filter(n => n && n.id !== nid);
    if (next.length === notes.length) return res.status(404).json({ ok: false, error: 'الملاحظة دي مش موجودة' });
    const w = await writeNotes(id, next);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أمسح الملاحظة دلوقتي' });
    return res.json({ ok: true, notes: next });
  }

  // Turning a note into a task is a real write to the same task list the board reads.
  if (action === 'noteToTask') {
    const id = String(body.id || '');
    const nid = String(body.note || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const notes = await readNotes(id);
    const note = notes.find(n => n && n.id === nid);
    if (!note) return res.status(404).json({ ok: false, error: 'الملاحظة دي مش موجودة' });
    const pjN = await rest('builder_projects?id=eq.' + id + '&select=id,name,idea');
    const pjNRows = await pjN.json().catch(() => null);
    const projN = (pjN.ok && Array.isArray(pjNRows) && pjNRows[0]) ? pjNRows[0] : { name: 'مشروع', idea: '' };
    const tasks = await tasksSeed(id, projN);
    const task = { id: 't' + Date.now(), title: String(note.text || '').slice(0, 200), status: 'new' };
    const w = await writeTasks(id, [...tasks, task]);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أضيف المهمة دلوقتي' });
    const nextNotes = notes.map(n => (n && n.id === nid ? { ...n, done: true } : n));
    await writeNotes(id, nextNotes);
    await touchProject(id);
    await logActivity(id, 'task', 'ملاحظة اتحولت لمهمة: ' + task.title);
    return res.json({ ok: true, task, tasks: tasks.length + 1, notes: nextNotes });
  }

  if (action === 'modeSave') {
    const id = String(body.id || '');
    const mode = String(body.mode || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    if (!['guided', 'standalone'].includes(mode)) return res.status(400).json({ ok: false, error: 'وضع غير معروف' });
    const w = await writeMode(id, mode);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ الوضع دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, mode, message: mode === 'guided' ? 'الوضع الموجّه: الخطة والخطوات واللوحة بتمشي معاك.' : 'الوضع المستقل: الملفات والماكينة والمعاينة بس، من غير خطوات موجّهة.' });
  }

  if (action === 'planSave') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const raw = Array.isArray(body.steps) ? body.steps.slice(0, 40) : [];
    const steps = raw.map(x => ({ title: String((x && x.title) || '').trim().slice(0, 200), doneWhen: String((x && x.doneWhen) || '').trim().slice(0, 200) })).filter(x => x.title);
    if (!steps.length) return res.status(400).json({ ok: false, error: 'الخطة محتاجة خطوة واحدة على الأقل' });
    const w = await writePlan(id, steps);
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ الخطة دلوقتي' });
    await touchProject(id);
    await logActivity(id, 'plan', 'اتحفظت خطة من ' + steps.length + ' خطوة');
    return res.json({ ok: true, steps, count: steps.length });
  }

  if (action === 'versionSave') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const s2 = await snapshot(id, body.note || 'نسخة يدوية');
    if (!s2.ok) return res.status(400).json({ ok: false, error: s2.error });
    await touchProject(id);
    await logActivity(id, 'version', 'اتحفظت نسخة: ' + String(body.note || 'نسخة يدوية').slice(0, 60));
    return res.json({ ok: true, version: s2.version, count: (await readVerIndex(id)).length });
  }

  if (action === 'versionList') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const items = await readVerIndex(id);
    return res.json({ ok: true, versions: items, max: MAX_VERSIONS });
  }

  if (action === 'versionRestore') {
    const id = String(body.id || '');
    const v = String(body.version || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    if (!/^v[0-9]{6,}$/.test(v)) return res.status(400).json({ ok: false, error: 'النسخة غلط' });
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(VER_DIR + v + '.json') + '&select=content');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) return res.status(404).json({ ok: false, error: 'النسخة دي مش موجودة' });
    let snap;
    try { snap = JSON.parse(rows[0].content || '{}'); } catch { return res.status(400).json({ ok: false, error: 'النسخة دي تالفة' }); }
    const map = snap && snap.files && typeof snap.files === 'object' ? snap.files : {};
    const paths = Object.keys(map);
    if (!paths.length) return res.status(400).json({ ok: false, error: 'النسخة دي مفيهاش ملفات' });
    // What is there now is snapshotted first, so this restore can itself be undone.
    await snapshot(id, 'قبل الاسترجاع');
    const rowsW = paths.map(p2 => ({
      project_id: id,
      path: String(p2).slice(0, 300),
      content: String(map[p2] ?? '').slice(0, BUILDER_LIMITS.maxFileBytes),
      bytes: Buffer.byteLength(String(map[p2] ?? ''), 'utf8'),
    }));
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أرجع الملفات دلوقتي' });
    const now = await codeFiles(id);
    const extra = (now || []).filter(x => !(String(x.path) in map)).map(x => String(x.path));
    for (const p2 of extra) await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent(p2), { method: 'DELETE' });
    await touchProject(id);
    return res.json({ ok: true, restored: rowsW.length, removed: extra.length, at: snap.at || null, note: snap.note || '' });
  }

  // Pause, resume, stop. Nothing here touches the saved files  // Pause, resume, stop. Nothing here touches the saved files: it only decides whether build steps
  // are allowed to run, and the answer is stored with the project.
  if (action === 'control') {
    const id = String(body.id || '');
    const want = String(body.control || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    if (!['pause', 'resume', 'stop'].includes(want)) return res.status(400).json({ ok: false, error: 'أمر غير معروف' });
    const pj = await rest('builder_projects?id=eq.' + id + '&select=id');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const st = await readState(id);
    if (want === 'resume' && st.build === 'stopped') return res.status(409).json({ ok: false, control: 'stopped', error: 'المشروع متوقف نهائيًا، مينفعش يرجع يشتغل. ابدأ مشروع جديد.' });
    const next = want === 'pause' ? 'paused' : want === 'stop' ? 'stopped' : 'active';
    const at = new Date().toISOString();
    const w = await writeState(id, { build: next, at, prev: next === 'active' ? null : (st.build || 'active') });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ حالة المشروع دلوقتي' });
    await touchProject(id);
    const message = next === 'paused' ? 'المشروع متوقف مؤقتًا: خطوات البناء مقفولة لحد ما تدوس «استكمال».'
      : next === 'stopped' ? 'المشروع اتوقف نهائيًا: خطوات البناء مقفولة خلاص.'
      : 'المشروع رجع يشتغل.';
    return res.json({ ok: true, control: next, at, message });
  }

  // Real starter files, so a project has something to show and run the moment it exists.
  if (action === 'scaffold') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const blockedS = await blockBuild(id);
    if (blockedS) return res.status(blockedS.status).json(blockedS.body);
    const beforeS = await codeFiles(id);
    if (beforeS && beforeS.length) await snapshot(id, 'قبل ملفات البداية');
    const pj = await rest('builder_projects?id=eq.' + id + '&select=*');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const p = plan(pjRows[0].idea, { name: pjRows[0].name });
    const files = scaffold(pjRows[0], p).slice(0, BUILDER_LIMITS.maxFiles)
      .map(f => ({ project_id: id, path: f.path, content: f.content.slice(0, BUILDER_LIMITS.maxFileBytes), bytes: Buffer.byteLength(f.content, 'utf8') }));
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(files),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب ملفات المشروع دلوقتي' });
    await rest('builder_projects?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ status: 'scaffolded', updated_at: new Date().toISOString() }) });
    return res.json({ ok: true, written: files.length, paths: files.map(f => f.path) });
  }

  // The live preview: the saved files, inlined into one document the page renders in a sandboxed
  // iframe. Nothing is generated here — if the file is not saved, it is not in the preview.
  if (action === 'preview') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const f = await rest('builder_files?project_id=eq.' + id + '&select=path,content&order=path&limit=' + BUILDER_LIMITS.maxFiles);
    const files = await f.json().catch(() => null);
    if (!f.ok || !Array.isArray(files)) return res.status(502).json({ ok: false, error: 'مش قادر أقرا ملفات المشروع' });
    const out = buildPreview(files.filter(x => !String(x.path).startsWith('.builder/') && !isFolderPath(x.path)), { entry: body.entry });
    if (!out.ok) return res.status(400).json(out);
    return res.json({ ok: true, entry: out.entry, files: out.files, warnings: out.warnings, html: out.html, bytes: Buffer.byteLength(out.html, 'utf8') });
  }

  if (action === 'run') {
    const id = String(body.id || '');
    const cmd = String(body.command || '').slice(0, 2000);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const blockedR = await blockBuild(id);
    if (blockedR) return res.status(blockedR.status).json(blockedR.body);
    if (!cmd) return res.status(400).json({ ok: false, error: 'اكتب الأمر اللي عايز تشغله' });
    // Per-user daily ceiling, counted from the caller's own runs today (UTC, same reset as models).
    const dayStart = new Date().toISOString().slice(0, 10) + 'T00:00:00Z';
    const c = await rest('builder_runs?user_id=eq.' + user.id + '&started_at=gte.' + dayStart + '&select=id', { headers: { Prefer: 'count=exact', Range: '0-0' } });
    const total = Number(String(c.headers.get('content-range') || '').split('/')[1] || 0);
    const gate = canBuildToday(total, BUILDER_LIMITS.dailyRuns);
    if (!gate.allowed) return res.status(429).json({ ok: false, quota: true, error: 'وصلت لحد التشغيل النهاردة (' + gate.cap + ' أمر). بيرجع بكرة.', ...gate });
    const ins = await rest('builder_runs', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ project_id: id, user_id: user.id, command: cmd, status: 'running' }) });
    const insRows = await ins.json().catch(() => null);
    const runId = Array.isArray(insRows) && insRows[0] ? insRows[0].id : null;
    const engine = getEngine();
    let handle = null;
    try {
      handle = await engine.create({});
      const f = await rest('builder_files?project_id=eq.' + id + '&select=path,content');
      const all = await f.json().catch(() => []);
      const files = (Array.isArray(all) ? all : []).filter(x => !String(x.path).startsWith('.builder/') && !isFolderPath(x.path));
      if (files.length) await engine.writeFiles(handle, files);
      const run = await engine.runCommand(handle, cmd);
      if (runId) await rest('builder_runs?id=eq.' + runId, { method: 'PATCH', body: JSON.stringify({ status: run.exitCode === 0 ? 'ok' : 'failed', exit_code: run.exitCode, output: run.output.slice(0, 8000), ended_at: new Date().toISOString() }) });
      return res.json({ ok: true, run, files: Array.isArray(files) ? files.length : 0, left: gate.left - 1 });
    } catch (e) {
      const msg = String((e && e.message) || e).slice(0, 300);
      if (runId) await rest('builder_runs?id=eq.' + runId, { method: 'PATCH', body: JSON.stringify({ status: 'failed', output: msg, ended_at: new Date().toISOString() }) });
      return res.status(503).json({ ok: false, error: 'التشغيل فشل: ' + msg });
    } finally {
      if (handle) { try { await engine.stop(handle); } catch {} }
    }
  }

  // مختبر الـAPI: بيبعت طلب واحد لعنوان برّه ويرجّع الرد زي ما رجع.
  // نفس حماية فاحص المواقع: http/https بس، ممنوع الداخلي، حد 200 كيلوبايت و8 ثواني.
  if (action === 'apiTest') {
    const rawUrl = String(body.url || '').trim();
    if (!rawUrl) return res.status(400).json({ ok: false, error: 'اكتب عنوان الـAPI' });
    const withProto = /^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl;
    let target;
    try { target = new URL(withProto); } catch (e) { return res.status(400).json({ ok: false, error: 'العنوان مش صح' }); }
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return res.status(400).json({ ok: false, error: 'لازم يكون http أو https' });
    if (await hostIsBlocked(target.hostname)) return res.status(400).json({ ok: false, error: 'العنوان ده داخلي ومش مسموح' });
    const method = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'].indexOf(String(body.method || 'GET').toUpperCase()) > -1 ? String(body.method || 'GET').toUpperCase() : 'GET';
    const headers = { 'User-Agent': 'mansati-api-test' };
    String(body.headers || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 12).forEach(function (line) {
      const i = line.indexOf(':');
      if (i < 1) return;
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      if (!/^[A-Za-z0-9-]{1,40}$/.test(k)) return;
      if (/^(authorization|cookie)$/i.test(k)) return; // مفيش أسرار بتتبعت من هنا
      headers[k] = v.slice(0, 300);
    });
    const bodyText = method === 'GET' || method === 'HEAD' ? undefined : String(body.payload || '').slice(0, 4000);
    if (bodyText) headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    const ctrl2 = new AbortController();
    const timer2 = setTimeout(() => ctrl2.abort(), 8000);
    const t1 = Date.now();
    let r3;
    try {
      r3 = await fetch(target.toString(), { method, headers, body: bodyText, redirect: 'manual', signal: ctrl2.signal });
    } catch (e) {
      clearTimeout(timer2);
      return res.status(400).json({ ok: false, error: 'الطلب مردّش في الوقت المسموح' });
    }
    clearTimeout(timer2);
    const ms2 = Date.now() - t1;
    let preview = '';
    let bytes = 0;
    try {
      const buf2 = await r3.arrayBuffer();
      const sl2 = buf2.byteLength > 200000 ? buf2.slice(0, 200000) : buf2;
      bytes = buf2.byteLength;
      preview = Buffer.from(sl2).toString('utf8').slice(0, 1200);
    } catch (e) { preview = ''; }
    let jsonOk = null;
    try { JSON.parse(preview); jsonOk = true; } catch (e) { jsonOk = false; }
    return res.json({
      ok: true, method, url: target.toString(), status: r3.status, ms: ms2, bytes,
      contentType: String(r3.headers.get('content-type') || ''), json: jsonOk, preview,
      honest: 'ده طلب واحد حقيقي من السيرفر. مش اختبار كامل للـAPI، ومفيش توكنات بتتبعت من هنا.',
    });
  }

  // فاحص المواقع: بيجيب صفحة واحدة من برّه ويرجّع أرقام حقيقية عنها.
  // حماية: http/https بس، ومنع العناوين الداخلية، وحد أقصى للحجم والوقت.
  if (action === 'siteCheck') {
    const rawUrl = String(body.url || '').trim();
    if (!rawUrl) return res.status(400).json({ ok: false, error: 'اكتب عنوان الموقع' });
    const withProto = /^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl;
    let target;
    try { target = new URL(withProto); } catch (e) { return res.status(400).json({ ok: false, error: 'العنوان مش صح' }); }
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return res.status(400).json({ ok: false, error: 'لازم يكون http أو https' });
    if (await hostIsBlocked(target.hostname)) return res.status(400).json({ ok: false, error: 'العنوان ده داخلي ومش مسموح فحصه' });
    const t0 = Date.now();
    let res2 = null;
    let hops = 0;
    let cur = target.toString();
    while (hops < 4) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      try {
        res2 = await fetch(cur, { redirect: 'manual', signal: ctrl.signal, headers: { 'User-Agent': 'mansati-site-check' } });
      } catch (e) {
        clearTimeout(timer);
        return res.status(400).json({ ok: false, error: 'الموقع مردّش في الوقت المسموح' });
      }
      clearTimeout(timer);
      const loc = res2.headers.get('location');
      if (res2.status >= 300 && res2.status < 400 && loc && hops < 3) {
        let next;
        try { next = new URL(loc, cur); } catch (e) { break; }
        if (next.protocol !== 'http:' && next.protocol !== 'https:') break;
        if (await hostIsBlocked(next.hostname)) break;
        cur = next.toString();
        hops += 1;
        continue;
      }
      break;
    }
    const ms = Date.now() - t0;
    let text = '';
    try {
      const buf = await res2.arrayBuffer();
      const sliced = buf.byteLength > 200000 ? buf.slice(0, 200000) : buf;
      text = Buffer.from(sliced).toString('utf8');
    } catch (e) { text = ''; }
    const titleM = text.match(/<title[^>]*>([\s\S]{0,200}?)<\/title>/i);
    const imgs = text.match(/<img\b[^>]*>/gi) || [];
    const noAlt = imgs.filter(t2 => !/\balt\s*=/.test(t2)).length;
    const h1 = (text.match(/<h1\b/gi) || []).length;
    return res.json({
      ok: true,
      url: cur,
      status: res2.status,
      ms,
      bytes: Buffer.byteLength(text, 'utf8'),
      https: cur.indexOf('https:') === 0,
      title: titleM ? String(titleM[1]).replace(/\s+/g, ' ').trim().slice(0, 120) : '',
      viewport: /name=["']viewport["']/i.test(text),
      h1, images: imgs.length, noAlt,
      honest: 'ده فحص لصفحة واحدة زي ما السيرفر شافها — مش فحص كامل للموقع ولا للمتصفح.',
    });
  }

  // استوديو العروض: عنوان + سطور، وبيتكتب عرض حقيقي (HTML) بيتنقل بالكيبورد واللمس.
  if (action === 'slidesGen') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const title = String(body.title || '').trim().slice(0, 80) || 'عرض بدون عنوان';
    const raw = String(body.lines || '').slice(0, 2000);
    const lines = raw.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 20);
    if (!lines.length) return res.status(400).json({ ok: false, error: 'اكتب سطر واحد على الأقل للعرض' });
    const slides = [{ h: title, items: [] }];
    lines.forEach(function (l) {
      if (l.slice(-1) === ':' || l.slice(-1) === '：') slides.push({ h: l.replace(/[:：]$/, ''), items: [] });
      else slides[slides.length - 1].items.push(l);
    });
    const sections = slides.map(function (sl, i) {
      const head = '<h2>' + sl.h.replace(/[<>&]/g, '') + '</h2>';
      const list = sl.items.length ? '<ul>' + sl.items.map(function (it) { return '<li>' + it.replace(/[<>&]/g, '') + '</li>'; }).join('') + '</ul>' : '';
      return '<section class="slide' + (i === 0 ? ' on' : '') + '">' + head + list + '</section>';
    }).join('\n');
    const html = '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title.replace(/[<>&]/g, '') + '</title>\n<style>\n*{box-sizing:border-box}\nbody{margin:0;background:#0d0b1c;color:#f2f3ff;font-family:system-ui,sans-serif}\n.slide{display:none;min-height:100vh;padding:32px 22px;align-items:center;justify-content:center;flex-direction:column;gap:16px;text-align:center}\n.slide.on{display:flex}\nh2{font-size:26px;margin:0}\nul{margin:0;padding-inline-start:22px;text-align:start;color:#c9cdf0;font-size:18px;line-height:2}\n.bar{position:fixed;inset-inline:0;bottom:0;display:flex;justify-content:space-between;padding:12px 18px;background:#151230;font-size:14px}\nbutton{background:#7c5cff;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-size:15px}\n</style>\n</head>\n<body>\n' + sections + '\n<div class="bar"><button id="prev">السابق</button><span id="pos">1 / ' + slides.length + '</span><button id="next">التالي</button></div>\n<script>\nvar all = [].slice.call(document.querySelectorAll(".slide")), i = 0;\nfunction show(n) { i = Math.max(0, Math.min(all.length - 1, n)); all.forEach(function (s, k) { s.className = "slide" + (k === i ? " on" : ""); }); document.getElementById("pos").textContent = (i + 1) + " / " + all.length; }\ndocument.getElementById("next").onclick = function () { show(i + 1); };\ndocument.getElementById("prev").onclick = function () { show(i - 1); };\ndocument.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") show(i + 1); if (e.key === "ArrowRight") show(i - 1); });\ndocument.addEventListener("click", function (e) { if (e.target.closest(".bar")) return; show(i + 1); });\n</script>\n</body>\n</html>\n';
    const path = 'slides/deck.html';
    const w6 = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path, content: html, bytes: Buffer.byteLength(html, 'utf8') }]),
    });
    if (!w6.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب العرض دلوقتي' });
    await touchProject(id);
    return res.json({
      ok: true, slides: slides.length, path, bytes: Buffer.byteLength(html, 'utf8'),
      honest: 'العرض صفحة HTML واحدة بتتنقل بالسهم أو باللمس — مش ملف PowerPoint.',
    });
  }

  // استوديو الهوية: اسم + لون + خط، ويتكتب ملف هوية حقيقي (CSS variables) في المشروع.
  if (action === 'brandGen') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const name = String(body.name || '').trim().slice(0, 40) || 'مشروعي';
    let color = String(body.color || '').trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(color)) color = '#7c5cff';
    const fonts = {
      modern: { label: 'حديث', stack: 'system-ui, "Segoe UI", Tahoma, sans-serif', weight: 400 },
      classic: { label: 'كلاسيك', stack: '"Times New Roman", "Amiri", serif', weight: 400 },
      bold: { label: 'عريض', stack: 'system-ui, "Segoe UI", Tahoma, sans-serif', weight: 800 },
    };
    const fk = fonts[String(body.font || 'modern')] ? String(body.font) : 'modern';
    const f = fonts[fk];
    const css = ':root {\n  --brand: ' + color + ';\n  --brand-ink: #ffffff;\n  --font-brand: ' + f.stack + ';\n  --font-weight-brand: ' + f.weight + ';\n}\nbody {\n  font-family: var(--font-brand);\n  font-weight: var(--font-weight-brand);\n  margin: 0;\n}\nbutton, .btn {\n  background: var(--brand);\n  color: var(--brand-ink);\n  border: 0;\n  border-radius: 10px;\n  padding: 12px 18px;\n  font-family: inherit;\n  font-size: 16px;\n}\na { color: var(--brand); }\n';
    const md = '# هوية ' + name + '\n\n- اللون الأساسي: `' + color + '`\n- الخط: ' + f.label + '\n\n## الاستخدام\nاربط الملف في صفحاتك:\n\n```html\n<link rel="stylesheet" href="../theme/brand.css">\n```\n\nاللون والخط متغيرات CSS، فتغييرهم مرة واحدة بيغيّر كل الصفحات.\n';
    const rows5 = [
      { project_id: id, path: '.builder/brand.json', content: JSON.stringify({ name, color, font: fk, at: new Date().toISOString() }), bytes: 0 },
      { project_id: id, path: 'theme/brand.css', content: css, bytes: Buffer.byteLength(css, 'utf8') },
      { project_id: id, path: 'theme/brand.md', content: md, bytes: Buffer.byteLength(md, 'utf8') },
    ];
    const w5 = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows5),
    });
    if (!w5.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب هوية المشروع دلوقتي' });
    await touchProject(id);
    return res.json({
      ok: true, name, color, font: fk, label: f.label,
      files: ['theme/brand.css', 'theme/brand.md'],
      honest: 'الهوية اتكتبت كمتغيرات CSS في المشروع — مش صورة شعار ولا تصميم جاهز.',
    });
  }

  // مصمم الواجهات: بيكتب صفحة كاملة حقيقية (HTML/CSS) في المشروع حسب نوعها.
  if (action === 'uiGen') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const kinds = {
      home: 'الصفحة الرئيسية',
      list: 'صفحة قائمة',
      dashboard: 'لوحة تحكم',
      details: 'صفحة تفاصيل',
    };
    const kind = kinds[String(body.kind || '')] ? String(body.kind) : 'home';
    const title = kinds[kind];
    const head = '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title + '</title>\n<style>\n:root{--bg:#0f1020;--card:#1b1c33;--line:#2c2d4d;--txt:#eef0ff;--mut:#a9adcf;--acc:#7c5cff}\n*{box-sizing:border-box}\nbody{margin:0;background:var(--bg);color:var(--txt);font-family:system-ui,sans-serif;line-height:1.7}\nheader{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid var(--line)}\nheader b{font-size:18px}\nnav a{color:var(--mut);text-decoration:none;margin-inline-start:14px;font-size:14px}\nmain{padding:18px;display:grid;gap:14px}\nh1{font-size:22px;margin:0}\np{color:var(--mut);margin:0}\n.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px}\n.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}\n.btn{display:inline-block;background:var(--acc);color:#fff;border:0;border-radius:10px;padding:12px 18px;font-size:16px;text-decoration:none}\ninput,select{width:100%;padding:12px;border-radius:10px;border:1px solid var(--line);background:#0f1020;color:var(--txt);margin:6px 0}\ntable{width:100%;border-collapse:collapse;font-size:14px}\nth,td{text-align:start;padding:10px;border-bottom:1px solid var(--line)}\nfooter{padding:18px;color:var(--mut);font-size:13px;text-align:center}\n</style>\n</head>\n<body>\n<header><b>اسم المشروع</b><nav><a href="./home.html">الرئيسية</a><a href="./list.html">القائمة</a><a href="./dashboard.html">لوحة التحكم</a></nav></header>\n<main>\n';
    let bodyHtml = '';
    if (kind === 'home') {
      bodyHtml = '<section class="card"><h1>ابدأ من هنا</h1><p>سطر واحد يقول للناس إيه اللي بيعمله مشروعك.</p><a class="btn" href="./list.html">ابدأ</a></section>\n'
        + '<section class="grid"><div class="card"><b>سهل</b><p>خطوتين وتوصل.</p></div><div class="card"><b>سريع</b><p>بيشتغل على الموبايل.</p></div><div class="card"><b>واضح</b><p>مفيش زحمة.</p></div></section>\n';
    } else if (kind === 'list') {
      bodyHtml = '<h1>القائمة</h1>\n<div class="card"><input id="q" placeholder="ابحث..."></div>\n<div class="grid">'
        + ['العنصر الأول', 'العنصر التاني', 'العنصر التالت', 'العنصر الرابع'].map(function (t) {
          return '<div class="card"><b>' + t + '</b><p>وصف قصير للعنصر.</p><a class="btn" href="./details.html">شوف</a></div>';
        }).join('') + '</div>\n';
    } else if (kind === 'dashboard') {
      bodyHtml = '<h1>لوحة التحكم</h1>\n<section class="grid"><div class="card"><b>12</b><p>عنصر</p></div><div class="card"><b>3</b><p>مهام</p></div><div class="card"><b>87%</b><p>إنجاز</p></div></section>\n'
        + '<section class="card"><b>آخر الحركة</b><table><thead><tr><th>العنصر</th><th>الحالة</th></tr></thead><tbody><tr><td>العنصر الأول</td><td>خلص</td></tr><tr><td>العنصر التاني</td><td>شغال</td></tr></tbody></table></section>\n';
    } else {
      bodyHtml = '<h1>تفاصيل العنصر</h1>\n<section class="card"><p>الوصف الكامل للعنصر هنا.</p><table><tbody><tr><td>الحالة</td><td>متاح</td></tr><tr><td>التاريخ</td><td>—</td></tr></tbody></table><a class="btn" href="./list.html">رجوع للقائمة</a></section>\n';
    }
    const page = head + bodyHtml + '</main>\n<footer>اتعمل بـNexora</footer>\n</body>\n</html>\n';
    const path = 'pages/' + kind + '.html';
    const w3 = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path, content: page, bytes: Buffer.byteLength(page, 'utf8') }]),
    });
    if (!w3.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب الصفحة دلوقتي' });
    await touchProject(id);
    return res.json({
      ok: true, kind, label: title, path, bytes: Buffer.byteLength(page, 'utf8'),
      honest: 'الصفحة كاملة وشغالة كـHTML، والمحتوى نص مؤقت تغيّره من محرر الكود.',
    });
  }

  // تقييم الجودة: بنود بتتقاس على ملفات المشروع نفسه (نفس الدالة بتستخدمها أداة الجودة ووكيل المراجع).
  const qualityScore = (files) => {
    const list = Array.isArray(files) ? files : [];
    if (!list.length) return { ok: false, error: 'مفيش ملفات في المشروع ده' };
    const html = list.filter(f => /\.html?$/i.test(f.path));
    const js = list.filter(f => /\.(js|mjs)$/i.test(f.path));
    const css = list.filter(f => /\.css$/i.test(f.path));
    const all = list.map(f => String(f.content == null ? '' : f.content));
    const joined = all.join('\n');
    const bytes = all.reduce((n, c) => n + Buffer.byteLength(c, 'utf8'), 0);
    const checks = [];
    const add = (ok, label, detail) => checks.push({ ok: !!ok, label, detail: detail || '' });
    add(html.length > 0, 'فيه صفحات HTML', html.length + ' صفحة');
    const vp = html.filter(f => /name=["']viewport["']/i.test(String(f.content || '')));
    add(html.length > 0 && vp.length === html.length, 'كل الصفحات فيها viewport للموبايل', vp.length + ' من ' + html.length);
    add(/lang=["']ar["']/i.test(joined), 'اللغة محددة في الصفحة (lang)', '');
    add(/<title[^>]*>\s*\S/i.test(joined), 'الصفحة ليها عنوان', '');
    const imgs = joined.match(/<img\b[^>]*>/gi) || [];
    const noAlt = imgs.filter(t2 => !/\balt\s*=/.test(t2)).length;
    add(noAlt === 0, 'كل الصور فيها alt', imgs.length ? (noAlt + ' من ' + imgs.length + ' من غير alt') : 'مفيش صور');
    add(js.length > 0, 'فيه كود JavaScript', js.length + ' ملف');
    add(css.length > 0, 'فيه ملف تنسيق CSS', css.length + ' ملف');
    add(!/TODO|FIXME/.test(joined), 'مفيش TODO أو FIXME سايبة في الكود', '');
    add(!/console\.log\(/.test(joined), 'مفيش console.log سايبة', '');
    add(!/(api[_-]?key|secret|password)\s*[:=]\s*['"][^'"]{8,}/i.test(joined), 'مفيش مفاتيح أو كلمات سر مكتوبة في الكود', '');
    add(list.length >= 3, 'المشروع فيه 3 ملفات أو أكتر', list.length + ' ملف');
    add(bytes > 0 && bytes < 400000, 'حجم المشروع معقول', Math.round(bytes / 1024) + ' كيلوبايت');
    const passed = checks.filter(c => c.ok).length;
    return {
      ok: true, score: Math.round((passed / checks.length) * 100), passed, total: checks.length, checks,
      honest: 'كل بند هنا اتقاس على ملفات المشروع نفسها. مش تقييم لموديل ولا رأي في التصميم.',
    };
  };

  if (action === 'quality') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const files = (await codeFiles(id)) || [];
    const q = qualityScore(files);
    if (!q.ok) return res.status(400).json(q);
    return res.json(q);
  }

  // الصفوف الحقيقية: بتتقرا وتتكتب في builder_db_rows، والحماية بتاعة RLS هي اللي بتعزل المستخدمين.
  const DB_NEED = 'قاعدة بيانات المشروع لسه محتاجة تنفيذ الـSQL الأول.';
  const dbTableId = async (id, name) => {
    const r = await rest('builder_db_tables?project_id=eq.' + id + '&name=eq.' + encodeURIComponent(String(name)) + '&select=id,name,columns');
    const rows = await r.json().catch(() => null);
    if (!r.ok) return { err: DB_NEED };
    if (!Array.isArray(rows) || !rows[0]) return { err: 'مفيش جدول بالاسم ده في المشروع' };
    return { table: rows[0] };
  };
  const dbCleanData = (columns, data) => {
    const out = {};
    const cols = Array.isArray(columns) ? columns : [];
    cols.forEach(function (c) {
      const k = String(c && c.name || '');
      if (!k) return;
      if (!Object.prototype.hasOwnProperty.call(data || {}, k)) return;
      let v = data[k];
      const ty = String(c.type || 'text');
      if (/^(int|integer|bigint)$/.test(ty)) { const n = parseInt(v, 10); out[k] = isNaN(n) ? null : n; return; }
      if (/^(numeric|decimal|float|real|number)$/.test(ty)) { const n = parseFloat(v); out[k] = isNaN(n) ? null : n; return; }
      if (/^(bool|boolean)$/.test(ty)) { out[k] = (v === true || v === 'true' || v === 1 || v === '1'); return; }
      out[k] = String(v == null ? '' : v).slice(0, 2000);
    });
    return out;
  };

  if (action === 'dbTables') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const r = await rest('builder_db_tables?project_id=eq.' + id + '&select=id,name,columns&order=name');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return res.status(503).json({ ok: false, needSql: true, error: DB_NEED });
    const out = [];
    for (const t2 of rows) {
      const c = await rest('builder_db_rows?table_id=eq.' + t2.id + '&select=id', { headers: { Prefer: 'count=exact', Range: '0-0' } });
      const total = Number(String(c.headers.get('content-range') || '').split('/')[1] || 0);
      out.push({ id: t2.id, name: t2.name, columns: t2.columns || [], rows: isNaN(total) ? 0 : total });
    }
    return res.json({ ok: true, tables: out });
  }

  if (action === 'dbRows') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const found = await dbTableId(id, body.table);
    if (found.err) return res.status(400).json({ ok: false, error: found.err });
    const r = await rest('builder_db_rows?table_id=eq.' + found.table.id + '&select=id,data,created_at&order=created_at.desc&limit=100');
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows)) return res.status(503).json({ ok: false, needSql: true, error: DB_NEED });
    return res.json({ ok: true, table: found.table.name, columns: found.table.columns || [], rows });
  }

  if (action === 'dbRowAdd') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const found = await dbTableId(id, body.table);
    if (found.err) return res.status(400).json({ ok: false, error: found.err });
    const data = dbCleanData(found.table.columns, body.data);
    if (!Object.keys(data).length) return res.status(400).json({ ok: false, error: 'مفيش بيانات تتخزن' });
    const r = await rest('builder_db_rows', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify([{ project_id: id, table_id: found.table.id, user_id: user.id, data }]),
    });
    const rows = await r.json().catch(() => null);
    if (!r.ok) return res.status(503).json({ ok: false, needSql: true, error: 'مش قادر أخزّن الصف: ' + String((rows && rows.message) || r.status) });
    return res.json({ ok: true, row: Array.isArray(rows) ? rows[0] : null });
  }

  if (action === 'dbRowUpdate') {
    const id = String(body.id || '');
    const rowId = String(body.rowId || '');
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(rowId)) return res.status(400).json({ ok: false, error: 'معرّف غلط' });
    const found = await dbTableId(id, body.table);
    if (found.err) return res.status(400).json({ ok: false, error: found.err });
    const data = dbCleanData(found.table.columns, body.data);
    const r = await rest('builder_db_rows?id=eq.' + rowId + '&table_id=eq.' + found.table.id, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ data }),
    });
    const rows = await r.json().catch(() => null);
    if (!r.ok) return res.status(503).json({ ok: false, needSql: true, error: 'مش قادر أعدّل الصف' });
    return res.json({ ok: true, row: Array.isArray(rows) ? rows[0] : null });
  }

  if (action === 'dbRowDelete') {
    const id = String(body.id || '');
    const rowId = String(body.rowId || '');
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(rowId)) return res.status(400).json({ ok: false, error: 'معرّف غلط' });
    const found = await dbTableId(id, body.table);
    if (found.err) return res.status(400).json({ ok: false, error: found.err });
    const r = await rest('builder_db_rows?id=eq.' + rowId + '&table_id=eq.' + found.table.id, { method: 'DELETE' });
    if (!r.ok) return res.status(503).json({ ok: false, needSql: true, error: 'مش قادر أمسح الصف' });
    return res.json({ ok: true, deleted: 1 });
  }

  // مصمم تسجيل الدخول: بيكتب ملفات دخول جاهزة (صفحة + كود + شرح) بنفس اختيار المستخدم.
  // ده كود بداية حقيقي في المشروع — مش سيرفر مصادقة شغال، والشرح بيقول كده بصراحة.
  // ---- الوكلاء المتخصصون: كل وكيل بيشغّل أداة حقيقية على ملفات المشروع ويسجّل نتيجته في اللوحة ----
  // مفيش موديل ولا مفتاح في المسار ده: كل وكيل بيشتغل على الملفات المحفوظة فعلًا وبس.
  const AGENT_NAMES = {
    pm: 'مدير المشروع', research: 'وكيل البحث', arch: 'المعماري', design: 'المصمم', dev: 'المطوّر',
    db: 'قاعدة البيانات', tester: 'المختبر', security: 'الأمان', perf: 'الأداء', reviewer: 'المراجع',
  };
  // فحص الملفات: نفس الحاجات اللي بتتقاس في تبويب الاختبارات، بس على السيرفر.
  const fileChecks = (files) => {
    const out = [];
    const paths = new Set(files.map(f => String(f.path)));
    files.forEach(function (f) {
      const code = String(f.content == null ? '' : f.content);
      const name = String(f.path);
      if (!code.trim()) { out.push({ ok: false, file: name, what: 'الملف فاضي' }); return; }
      if (/\.json$/i.test(name)) {
        try { JSON.parse(code); out.push({ ok: true, file: name, what: 'JSON سليم' }); }
        catch (e) { out.push({ ok: false, file: name, what: 'JSON فيه خطأ: ' + String((e && e.message) || e).slice(0, 80) }); }
      }
      if (/\.(js|mjs)$/i.test(name)) {
        try { new Function(code); out.push({ ok: true, file: name, what: 'الجافاسكريبت بيتقرا صح' }); }
        catch (e) { out.push({ ok: false, file: name, what: 'خطأ في الجافاسكريبت: ' + String((e && e.message) || e).slice(0, 80) }); }
      }
      if (/\.css$/i.test(name)) {
        const open = (code.match(/{/g) || []).length, close = (code.match(/}/g) || []).length;
        out.push(open === close ? { ok: true, file: name, what: 'الأقواس متوازنة' } : { ok: false, file: name, what: 'أقواس مش متوازنة (' + open + ' فتح، ' + close + ' قفل)' });
      }
      if (/\.html?$/i.test(name)) {
        const refs = (code.match(/(?:src|href)=["'](?!https?:|mailto:|tel:|#|data:)([^"']+)["']/gi) || [])
          .map(x => x.replace(/^(?:src|href)=["']/i, '').replace(/["']$/, '').replace(/^\.\//, '').split('?')[0].split('#')[0]);
        const missing = refs.filter(r => r && !paths.has(r) && !r.endsWith('/'));
        if (missing.length) out.push({ ok: false, file: name, what: 'بيشاور على ملفات مش موجودة: ' + missing.slice(0, 4).join(', ') });
        else out.push({ ok: true, file: name, what: refs.length ? 'كل الملفات اللي بيشاور عليها موجودة' : 'مفيش ملفات محلية بيشاور عليها' });
      }
    });
    return out;
  };

  // تطبيق لون على المشروع: بيكتب theme/brand.css حقيقي وبيوصّله بكل صفحة HTML ناقصها.
  if (action === 'colorApply') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const hex = String(body.hex || '').trim().toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(hex)) return res.status(400).json({ ok: false, error: 'اللون لازم يكون بالشكل #7C3AED' });
    const files = (await codeFiles(id)) || [];
    if (!files.length) return res.status(400).json({ ok: false, error: 'المشروع مفيهوش ملفات لسه' });
    const css = '/* لون المشروع الأساسي — بيتغير من «استوديو الألوان» */\n'
      + ':root{--brand:' + hex + ';--brand-ink:#ffffff}\n'
      + 'a{color:var(--brand)}\n'
      + 'button,.btn,.genbtn{background:var(--brand);color:var(--brand-ink);border-color:var(--brand)}\n'
      + '.brand-text{color:var(--brand)}\n';
    const rowsW = [{ project_id: id, path: 'theme/brand.css', content: css, bytes: Buffer.byteLength(css, 'utf8') }];
    let linked = 0;
    const TAG = '<link rel="stylesheet" href="theme/brand.css">';
    for (const f of files) {
      if (!/\.html?$/i.test(String(f.path))) continue;
      const code = String(f.content || '');
      if (code.indexOf('theme/brand.css') > -1) continue;
      if (!/<\/head>/i.test(code)) continue;
      const next = code.replace(/<\/head>/i, '  ' + TAG + '\n</head>');
      rowsW.push({ project_id: id, path: String(f.path), content: next, bytes: Buffer.byteLength(next, 'utf8') });
      linked++;
    }
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب اللون في المشروع دلوقتي' });
    await touchProject(id);
    return res.json({
      ok: true, hex, file: 'theme/brand.css', pages: linked,
      honest: linked
        ? 'اللون اتكتب في theme/brand.css واتوصل بـ' + linked + ' صفحة. أي حاجة في الصفحات بتستخدم اللون الأساسي هتتغير.'
        : 'اللون اتكتب في theme/brand.css، بس مفيش صفحة HTML ناقصها اللينك (يا إما كلها متوصلة، يا إما مفيش صفحة فيها </head>).',
    });
  }

  // تصميم متجاوب: بيكتب theme/responsive.css فيه مقاسات حقيقية للموبايل والتابلت، وبيوصّله بالصفحات.
  if (action === 'responsiveApply') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const files = (await codeFiles(id)) || [];
    if (!files.length) return res.status(400).json({ ok: false, error: 'المشروع مفيهوش ملفات لسه' });
    const css = [
      '/* مقاسات الشاشات — بيتحط من «تصميم متجاوب» */',
      'html{-webkit-text-size-adjust:100%}',
      '*,*::before,*::after{box-sizing:border-box}',
      'img,video,table{max-width:100%;height:auto}',
      'body{margin:0;overflow-x:hidden}',
      '@media (max-width:768px){',
      '  h1{font-size:clamp(20px,6vw,32px)}',
      '  h2{font-size:clamp(18px,5vw,26px)}',
      '  .row,.filerow,.filters{flex-wrap:wrap}',
      '  .card,.panel,.box{padding:14px}',
      '  nav,.nav{flex-wrap:wrap;gap:8px}',
      '  button,.btn,.genbtn{width:100%;min-height:44px}',
      '}',
      '@media (max-width:480px){',
      '  body{font-size:15px}',
      '  .hide-sm{display:none}',
      '  input,select,textarea{font-size:16px}',
      '}',
      '@media (min-width:1024px){',
      '  .container,.wrap{max-width:1080px;margin-inline:auto}',
      '}',
    ].join('\n');
    const TAG = '<link rel="stylesheet" href="theme/responsive.css">';
    const rowsW = [{ project_id: id, path: 'theme/responsive.css', content: css, bytes: Buffer.byteLength(css, 'utf8') }];
    let linked = 0;
    for (const f of files) {
      if (!/\.html?$/i.test(String(f.path))) continue;
      const code = String(f.content || '');
      if (code.indexOf('theme/responsive.css') > -1) continue;
      if (!/<\/head>/i.test(code)) continue;
      const next = code.replace(/<\/head>/i, '  ' + TAG + '\n</head>');
      rowsW.push({ project_id: id, path: String(f.path), content: next, bytes: Buffer.byteLength(next, 'utf8') });
      linked++;
    }
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rowsW),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب ملف المقاسات دلوقتي' });
    await touchProject(id);
    return res.json({
      ok: true, file: 'theme/responsive.css', pages: linked,
      honest: linked
        ? 'المقاسات اتكتبت في theme/responsive.css واتوصلت بـ' + linked + ' صفحة: الصور والجداول بتصغر، والأزرار بتكبر على الموبايل، والكلام بيتظبط على العرض.'
        : 'الملف اتكتب، بس مفيش صفحة HTML محتاجة اللينك (يا كلها متوصلة يا مفيش صفحة فيها </head>).',
    });
  }

  // تقرير التسليم: بيتولّد من حالة المشروع نفسها (ملفات، مهام، جودة، أمان، أداء) — مش مكتوب بإيد.
  if (action === 'deliveryReport') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const pj = await rest('builder_projects?id=eq.' + id + '&select=id,name,status,idea,updated_at&limit=1');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = pjRows[0];
    const files = (await codeFiles(id)) || [];
    // قرار محمد (21 ديسمبر): مشروع أقل من ١ كيلوبايت كود فعلي مايتقيّمش. الوكلاء كانوا بيدّوا
    // «تقييم 100» على ملف صغير أو فاضي، وده بيوهم إن المشروع سليم. بنقولها صريحة بدل الدرجة.
    // بنستثني الوكيلين اللي بيكتبوا (المطوّر ومدير المشروع): دول بالعكس محتاجين يشتغلوا على
    // مشروع لسه فاضي. الحساب بعد trim عشان ملف فيه سطر فاضي مايتحسبش كود.
    const realCode = files.reduce(function (a, f) { return a + String((f && f.content) || '').trim().length; }, 0);
    const SCORING_ROLES = ['security', 'perf', 'reviewer', 'arch', 'design', 'db', 'tester'];
    if (SCORING_ROLES.indexOf(role) >= 0 && realCode < 1024) {
      try {
        const t0 = await tasksSeed(id, project);
        t0.push({ id: 'run-' + role + '-' + Date.now().toString(36), title: (AGENT_NAMES[role] || role) + ': مفيش كود كفاية للتقييم', status: 'done' });
        await writeTasks(id, t0);
      } catch (e) {}
      return res.json({
        ok: false, role, name, thin: true, codeBytes: realCode,
        why: 'مفيش كود كفاية للتقييم: المشروع فيه ' + realCode + ' بايت كود فعلي (الحد الأدنى ١ كيلوبايت). اكتب أو ولّد ملفات الأول وبعدها شغّل الوكيل.',
      });
    }
    if (!files.length) return res.status(400).json({ ok: false, error: 'المشروع مفيهوش ملفات لسه — مفيش حاجة أتقرير عنها' });
    const tasks = await tasksSeed(id, project);
    const q = qualityScore(files);
    const sec = security(files);
    const pf = perf(files);
    const bytes = files.reduce((n, f) => n + Buffer.byteLength(String(f.content || ''), 'utf8'), 0);
    const done = tasks.filter(t => t.status === 'done').length;
    const md = [
      '# تقرير التسليم — ' + String(project.name || 'مشروع'),
      '',
      'اتولّد من حالة المشروع نفسها في ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + '.',
      '',
      '## الفكرة',
      String(project.idea || '').slice(0, 600),
      '',
      '## الأرقام',
      '- الملفات: ' + files.length + ' (' + Math.round(bytes / 1024) + ' كيلوبايت)',
      '- المهام: ' + done + ' خلصت من ' + tasks.length,
      '- تقييم الجودة: ' + q.score + ' (' + q.passed + ' من ' + q.total + ' بند)',
      '- فحص الأمان: ' + sec.counts.danger + ' خطر، ' + sec.counts.warn + ' تحذير',
      '- الأداء: ' + pf.counts.kb + ' كيلوبايت، تقييم ' + pf.score,
      '',
      '## الملفات',
      files.map(f => '- ' + f.path).join('\n'),
      '',
      '## بنود الجودة اللي فشلت',
      (q.checks.filter(c => !c.ok).map(c => '- ' + c.label + (c.detail ? ' — ' + c.detail : '')).join('\n') || '- مفيش'),
      '',
      '## اللي لسه محتاج شغل',
      (tasks.filter(t => t.status !== 'done').map(t => '- ' + t.title).slice(0, 20).join('\n') || '- مفيش مهام مفتوحة'),
      '',
      '> التقرير ده اتولّد من ملفات المشروع وسجلاته. مش تقييم لموديل ولا وعد بنتيجة.',
    ].join('\n');
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path: 'تقرير-التسليم.md', content: md, bytes: Buffer.byteLength(md, 'utf8') }]),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب التقرير دلوقتي' });
    await touchProject(id);
    return res.json({ ok: true, path: 'تقرير-التسليم.md', md: md.slice(0, 6000), honest: 'التقرير اتكتب في ملف المشروع من أرقام المشروع الحقيقية.' });
  }

  if (action === 'agentRun') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const role = String(body.role || '');
    if (!AGENT_NAMES[role]) return res.status(400).json({ ok: false, error: 'وكيل مش معروف' });
    const name = AGENT_NAMES[role];
    if (role === 'research') {
      return res.json({
        ok: false, unsupported: true, role, name,
        why: 'الوكيل ده محتاج بحث خارجي أو موديل، والخطة من غير موديل ومفتاح. مش هيطلع حاجة حقيقية من ملفات المشروع لوحده، فسايبه بدل ما يطلع كلام عام.',
      });
    }
    const pj = await rest('builder_projects?id=eq.' + id + '&select=id,name,idea&limit=1');
    const pjRows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(pjRows) || !pjRows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = pjRows[0];
    const files = (await codeFiles(id)) || [];
    // قرار محمد (21 ديسمبر): مشروع أقل من ١ كيلوبايت كود فعلي مايتقيّمش. الوكلاء كانوا بيدّوا
    // «تقييم 100» على ملف صغير أو فاضي، وده بيوهم إن المشروع سليم. بنقولها صريحة بدل الدرجة.
    // بنستثني الوكيلين اللي بيكتبوا (المطوّر ومدير المشروع): دول بالعكس محتاجين يشتغلوا على
    // مشروع لسه فاضي. الحساب بعد trim عشان ملف فيه سطر فاضي مايتحسبش كود.
    const realCode = files.reduce(function (a, f) { return a + String((f && f.content) || '').trim().length; }, 0);
    const SCORING_ROLES = ['security', 'perf', 'reviewer', 'arch', 'design', 'db', 'tester'];
    if (SCORING_ROLES.indexOf(role) >= 0 && realCode < 1024) {
      try {
        const t0 = await tasksSeed(id, project);
        t0.push({ id: 'run-' + role + '-' + Date.now().toString(36), title: (AGENT_NAMES[role] || role) + ': مفيش كود كفاية للتقييم', status: 'done' });
        await writeTasks(id, t0);
      } catch (e) {}
      return res.json({
        ok: false, role, name, thin: true, codeBytes: realCode,
        why: 'مفيش كود كفاية للتقييم: المشروع فيه ' + realCode + ' بايت كود فعلي (الحد الأدنى ١ كيلوبايت). اكتب أو ولّد ملفات الأول وبعدها شغّل الوكيل.',
      });
    }
    const lines = [];
    let title = '';
    let added = 0;


    // اقتراح موحّد: نفس محرك الإصلاح اللي بينفّذ، بس من غير كتابة — عشان شاشة الموافقة
    // تعرض بالظبط اللي هيتكتب، مش وعد بكلام.
    const proposeOf = function () {
      const fx = autofix(files);
      return {
        applied: fx.applied || [],
        propose: (fx.files || []).map(function (f) {
          const before = (files || []).filter(function (x) { return x.path === f.path; })[0];
          return {
            path: f.path,
            isNew: !before,
            linesBefore: before ? String(before.content || '').split('\n').length : 0,
            linesAfter: String(f.content || '').split('\n').length,
            bytes: Buffer.byteLength(String(f.content || ''), 'utf8'),
          };
        }),
        honest: fx.honest || '',
      };
    };
    if (role === 'arch') {
      const a = architecture(project.idea, files);
      a.layers.forEach(l => lines.push('طبقة «' + l.name + '»: ' + l.files.length + ' ملف — ' + l.files.slice(0, 4).join(', ')));
      (a.gaps || []).forEach(g => lines.push('فجوة: ' + g));
      title = 'وكيل المعماري: ' + a.layers.length + ' طبقات، ' + (a.gaps || []).length + ' فجوة';
    } else if (role === 'design') {
      const tk = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent('design/tokens.json') + '&select=content&limit=1');
      const trows = await tk.json().catch(() => null);
      if (!tk.ok || !Array.isArray(trows) || !trows[0]) {
        return res.json({ ok: false, role, name, why: 'مفيش ملف تصميم في المشروع (design/tokens.json). اضغط «ولّد التصميم» الأول، وبعدها شغّل الوكيل.' });
      }
      let tokens = null;
      try { tokens = JSON.parse(trows[0].content || '{}'); } catch { tokens = null; }
      const rev = designReview(tokens);
      if (!rev.ok) return res.json({ ok: false, role, name, why: rev.error || 'مش قادر أقرا ملف التصميم' });
      rev.checks.forEach(c => lines.push(c.name + ': تباين ' + c.ratio.toFixed(2) + ' (الحد ' + c.min + ') ' + (c.ratio >= c.min ? '✅' : '❌')));
      (rev.issues || []).forEach(x => lines.push('ملاحظة: ' + (x.name || '') + ' — ' + (x.why || '')));
      title = 'وكيل المصمم: ' + rev.checks.filter(c => c.ratio >= c.min).length + ' من ' + rev.checks.length + ' فحص تباين سليم';
    } else if (role === 'dev') {
      const fix = autofix(files);
      // وضع «اقتراح»: بيحسب نفس الإصلاحات من غير ما يكتب حاجة — عشان المستخدم يوافق الأول.
      if (body.dry) {
        const propose = (fix.files || []).map(function (f) {
          const before = (files || []).filter(function (x) { return x.path === f.path; })[0];
          return {
            path: f.path,
            isNew: !before,
            linesBefore: before ? String(before.content || '').split('\n').length : 0,
            linesAfter: String(f.content || '').split('\n').length,
            bytes: Buffer.byteLength(String(f.content || ''), 'utf8'),
          };
        });
        return res.json({
          ok: true, dry: true, role, name,
          applied: fix.applied || [],
          propose,
          honest: fix.honest || '',
          title: 'فحص المطوّر: ' + (fix.applied || []).length + ' مشكلة ليها إصلاح واحد صح',
        });
      }
      (fix.applied || []).forEach(x => lines.push('اتصلّح: ' + (typeof x === 'string' ? x : ((x.file || x.path || '') + ' — ' + (x.fix || x.what || '')))));
      if (!fix.files || !fix.files.length) lines.push(fix.honest || 'مفيش حاجة ليها إصلاح واحد صح في الملفات دي.');
      else {
        const rowsW = fix.files.map(f => ({ project_id: id, path: f.path, content: f.content, bytes: Buffer.byteLength(f.content, 'utf8') }));
        const w = await rest('builder_files?on_conflict=project_id,path', {
          method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rowsW),
        });
        if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب الإصلاحات دلوقتي' });
        await touchProject(id);
        lines.push('اتكتبوا في المشروع: ' + rowsW.map(r => r.path).join(', '));
      }
      title = 'وكيل المطوّر: ' + ((fix.applied || []).length) + ' إصلاح اتطبّق';
    } else if (role === 'db') {
      const sc = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent('db/schema.sql') + '&select=content&limit=1');
      const srows = await sc.json().catch(() => null);
      const schema = (sc.ok && Array.isArray(srows) && srows[0]) ? String(srows[0].content || '') : '';
      const created = (schema.match(/create\s+table[^\(]*\(/gi) || []).length;
      lines.push(schema ? 'ملف db/schema.sql فيه ' + created + ' جدول مكتوب.' : 'مفيش ملف db/schema.sql في المشروع لسه.');
      const tb = await rest('builder_db_tables?project_id=eq.' + id + '&select=id,name,columns&limit=20');
      const trows2 = await tb.json().catch(() => null);
      if (!tb.ok) lines.push(DB_NEED);
      else if (!Array.isArray(trows2) || !trows2.length) lines.push('مفيش جداول مربوطة بقاعدة البيانات. اكتب الجداول في «قاعدة البيانات» واحفظ.');
      else {
        for (const t2 of trows2) {
          const cnt = await rest('builder_db_rows?table_id=eq.' + t2.id + '&select=id&limit=1000');
          const crows = await cnt.json().catch(() => null);
          const n = Array.isArray(crows) ? crows.length : 0;
          lines.push('جدول ' + t2.name + ': ' + (Array.isArray(t2.columns) ? t2.columns.length : 0) + ' عمود، ' + n + ' صف في القاعدة');
        }
      }
      title = 'وكيل قاعدة البيانات: ' + ((Array.isArray(trows2) ? trows2.length : 0)) + ' جدول مربوط';
    } else if (role === 'tester') {
      const res2 = fileChecks(files);
      if (!res2.length) return res.json({ ok: false, role, name, why: 'المشروع مفيهوش ملفات تتفحص.' });
      res2.forEach(r => lines.push((r.ok ? '✅ ' : '❌ ') + r.file + ' — ' + r.what));
      const bad = res2.filter(r => !r.ok).length;
      title = 'وكيل المختبر: ' + (res2.length - bad) + ' فحص نجح، ' + bad + ' فشل';
      if (body.dry) {
        const pr = proposeOf();
        return res.json({ ok: true, dry: true, role, name, title, lines, applied: pr.applied, propose: pr.propose, honest: pr.honest, bad });
      }
    } else if (role === 'security') {
      const s = security(files);
      if (!s.ok) return res.json({ ok: false, role, name, why: s.error || 'مش قادر أفحص' });
      (s.findings || []).forEach(f => lines.push(f.level + ' — ' + f.file + ':' + f.line + ' — ' + f.what));
      if (!(s.findings || []).length) lines.push('مفيش أي نمط خطر معروف في الملفات دي.');
      title = 'وكيل الأمان: ' + s.counts.danger + ' خطر، ' + s.counts.warn + ' تحذير (تقييم ' + s.score + ')';
    } else if (role === 'perf') {
      const p = perf(files);
      if (!p.ok) return res.json({ ok: false, role, name, why: p.error || 'مش قادر أقيس' });
      lines.push('الحجم الكلي: ' + p.counts.kb + ' كيلوبايت في ' + p.counts.files + ' ملف');
      if (p.counts.biggest) lines.push('أكبر ملف: ' + p.counts.biggest.path + ' (' + Math.round(p.counts.biggest.bytes / 1024) + ' كيلوبايت)');
      lines.push('صور من غير alt: ' + p.counts.imgNoAlt + ' · ملفات خارجية: ' + p.counts.external + ' · ستايل مباشر: ' + p.counts.inlineStyles);
      (p.findings || []).forEach(x => lines.push('ملاحظة: ' + x));
      title = 'وكيل الأداء: تقييم ' + p.score + ' (' + p.counts.kb + ' كيلوبايت)';
    } else if (role === 'reviewer') {
      const q = qualityScore(files);
      if (!q.ok) return res.json({ ok: false, role, name, why: q.error || 'مش قادر أراجع' });
      q.checks.forEach(c => lines.push((c.ok ? '✅ ' : '❌ ') + c.label + (c.detail ? ' — ' + c.detail : '')));
      title = 'وكيل المراجع: ' + q.passed + ' من ' + q.total + ' (تقييم ' + q.score + ')';
      if (body.dry) {
        const pr = proposeOf();
        return res.json({ ok: true, dry: true, role, name, title, lines, applied: pr.applied, propose: pr.propose, honest: pr.honest, score: q.score, passed: q.passed, total: q.total });
      }
    } else if (role === 'pm') {
      const gaps = [];
      files.forEach(function (f) {
        const code = String(f.content || '');
        const todos = (code.match(/\b(TODO|FIXME)\b[^\n]{0,80}/g) || []);
        todos.slice(0, 6).forEach(t => gaps.push({ title: String(f.path) + ': ' + t.replace(/\s+/g, ' ').slice(0, 120) }));
      });
      fileChecks(files).filter(r => !r.ok).forEach(r => gaps.push({ title: 'إصلاح ' + r.file + ': ' + r.what }));
      if (!gaps.length) return res.json({ ok: true, role, name, title: 'وكيل مدير المشروع: مفيش فجوات', lines: ['مفيش TODO/FIXME ولا فحص فاشل في الملفات دي — مفيش مهام جديدة تتحط.'], added: 0 });
      const tasks = await tasksSeed(id, project);
      const have = new Set(tasks.map(t => String(t.title || '')));
      const fresh = gaps.filter(g => !have.has(g.title)).slice(0, 20);
      fresh.forEach(function (g, i) { tasks.push({ id: 'ag' + Date.now().toString(36) + i, title: g.title.slice(0, 200), status: 'new' }); });
      const w = await writeTasks(id, tasks);
      if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ المهام' });
      added = fresh.length;
      fresh.forEach(g => lines.push('مهمة جديدة: ' + g.title));
      title = 'وكيل مدير المشروع: ' + added + ' مهمة جديدة في اللوحة';
    }

    // النتيجة بتتسجّل في لوحة المشروع كصف مكتمل، فتبقى موجودة بعد ما تقفل الصفحة.
    const tasks = await tasksSeed(id, project);
    tasks.push({ id: 'run-' + role + '-' + Date.now().toString(36), title: title.slice(0, 200), status: 'done' });
    await writeTasks(id, tasks);
    return res.json({ ok: true, role, name, title, lines: lines.slice(0, 40), added, tasks: tasks.length });
  }

  if (action === 'authGen') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const method = ['password', 'magic', 'google'].indexOf(String(body.method || 'password')) > -1 ? String(body.method) : 'password';
    const labels = { password: 'بريد وكلمة سر', magic: 'رابط سحري بالإيميل', google: 'الدخول بجوجل' };
    const SB_URL = process.env.SUPABASE_URL || 'https://giulbepopzghtzvqaudt.supabase.co';
    const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
    const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
    const CSS = 'body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#0e0b1f;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px;box-sizing:border-box}'
      + '.card{background:#1a1533;padding:22px;border-radius:16px;width:min(100%,360px);box-sizing:border-box;box-shadow:0 10px 30px rgba(0,0,0,.35)}'
      + 'h1{font-size:20px;margin:0 0 12px}input{width:100%;padding:12px;margin:8px 0;border-radius:10px;border:1px solid #3a3160;background:#0e0b1f;color:#fff;box-sizing:border-box;font-size:16px}'
      + 'button{width:100%;padding:12px;border:0;border-radius:10px;background:#7c5cff;color:#fff;font-size:16px;margin-top:8px;cursor:pointer}'
      + 'button.alt{background:#2a2347;border:1px solid #3a3160}button.link{background:transparent;color:#b9a9ff;font-size:14px}'
      + '.msg{min-height:20px;font-size:14px;color:#ffb4b4;margin:4px 0}.note{font-size:12px;color:#8c84b8;margin:14px 0 0;line-height:1.6}'
      + 'a{color:#b9a9ff}';
    const passField = method === 'password' ? '<input id="password" type="password" placeholder="كلمة السر" autocomplete="current-password" required>' : '';
    const formBlock = method === 'google' ? '' :
      '<form id="loginForm"><input id="email" type="email" placeholder="الإيميل" autocomplete="email" required>' + passField +
      '<button type="submit">' + (method === 'password' ? 'دخول' : 'ابعتلي رابط الدخول') + '</button></form>';
    const extraBlock = method === 'password'
      ? '<button id="signup" type="button" class="link">مستخدم جديد؟ اعمل حساب</button>'
      : (method === 'google' ? '<button id="google" type="button">الدخول بجوجل</button>' : '');
    const html = '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
      + '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>تسجيل الدخول</title>\n'
      + '<style>' + CSS + '</style>\n</head>\n<body>\n<main class="card">\n<h1>تسجيل الدخول</h1>\n'
      + '<div id="msg" class="msg"></div>\n' + formBlock + extraBlock + '\n'
      + '<p class="note">الدخول على نفس قاعدة Nexora — الحساب واحد على المنصة وكل التطبيقات.</p>\n'
      + '</main>\n<script src="' + LIB + '"></script>\n<script src="./auth.js"></script>\n</body>\n</html>\n';
    const js = '// دخول حقيقي على قاعدة Nexora (Supabase Auth) — نفس المشروع، بدون أي مفتاح سري.\n'
      + '// المفتاح اللي تحت عام بالتصميم وبيتحط في الواجهة؛ الحماية الفعلية بتيجي من RLS على جداولك.\n'
      + 'const SB_URL = "' + SB_URL + '";\n'
      + 'const SB_KEY = "' + SB_KEY + '";\n'
      + 'const METHOD = "' + method + '";\n'
      + 'const ACCOUNT = "/auth/account.html";\n'
      + 'const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });\n'
      + 'const $ = function (s) { return document.querySelector(s); };\n'
      + 'const msg = $("#msg");\n'
      + 'function say(t) { if (msg) msg.textContent = t || ""; }\n'
      + 'function go() { location.href = ACCOUNT; }\n'
      + 'function backTo() { return location.origin + ACCOUNT; }\n'
      + 'sb.auth.getSession().then(function (r) { if (r && r.data && r.data.session) go(); });\n'
      + 'const form = $("#loginForm");\n'
      + 'if (form) form.addEventListener("submit", async function (e) {\n'
      + '  e.preventDefault();\n'
      + '  const email = ($("#email").value || "").trim();\n'
      + '  if (!email) { say("اكتب الإيميل."); return; }\n'
      + '  say("بندخل...");\n'
      + '  if (METHOD === "password") {\n'
      + '    const r = await sb.auth.signInWithPassword({ email: email, password: $("#password").value || "" });\n'
      + '    if (r.error) { say("الدخول فشل: " + r.error.message); return; }\n'
      + '    go(); return;\n'
      + '  }\n'
      + '  const r2 = await sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: backTo() } });\n'
      + '  if (r2.error) { say("مش قادر أبعت الرابط: " + r2.error.message); return; }\n'
      + '  say("بعتنا رابط دخول على إيميلك. افتحه من نفس الجهاز.");\n'
      + '});\n'
      + 'const signup = $("#signup");\n'
      + 'if (signup) signup.addEventListener("click", async function () {\n'
      + '  const email = ($("#email").value || "").trim();\n'
      + '  const password = $("#password").value || "";\n'
      + '  if (!email || !password) { say("اكتب الإيميل وكلمة السر الأول."); return; }\n'
      + '  say("بنعمل الحساب...");\n'
      + '  const r = await sb.auth.signUp({ email: email, password: password, options: { emailRedirectTo: backTo() } });\n'
      + '  if (r.error) { say("مش قادر أعمل الحساب: " + r.error.message); return; }\n'
      + '  if (r.data && r.data.session) { go(); return; }\n'
      + '  say("اتعمل الحساب. لو التفعيل بالإيميل شغال، افتح رسالة التأكيد الأول وبعدها ادخل.");\n'
      + '});\n'
      + 'const google = $("#google");\n'
      + 'if (google) google.addEventListener("click", async function () {\n'
      + '  const r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: backTo() } });\n'
      + '  if (r.error) say("مش قادر أفتح جوجل: " + r.error.message);\n'
      + '});\n';
    const account = '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
      + '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>حسابي</title>\n'
      + '<style>' + CSS + '</style>\n</head>\n<body>\n<main class="card">\n<h1>حسابي</h1>\n'
      + '<div class="msg" id="msg">بنتأكد من الدخول...</div>\n'
      + '<p class="note" id="who"></p>\n'
      + '<button id="out" type="button" class="alt">تسجيل الخروج</button>\n'
      + '<p class="note"><a href="../">رجوع للموقع</a></p>\n'
      + '</main>\n<script src="' + LIB + '"></script>\n<script>\n'
      + 'const SB_URL = "' + SB_URL + '";\nconst SB_KEY = "' + SB_KEY + '";\n'
      + 'const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });\n'
      + 'const msg = document.getElementById("msg");\n'
      + 'sb.auth.getSession().then(function (r) {\n'
      + '  const s = r && r.data ? r.data.session : null;\n'
      + '  if (!s) { msg.textContent = "مش داخل. بنوديك لصفحة الدخول..."; location.href = "./login.html"; return; }\n'
      + '  msg.textContent = "انت داخل فعلًا على قاعدة المنصة.";\n'
      + '  document.getElementById("who").textContent = "الإيميل: " + (s.user && s.user.email ? s.user.email : "—");\n'
      + '});\n'
      + 'document.getElementById("out").addEventListener("click", async function () {\n'
      + '  await sb.auth.signOut();\n'
      + '  location.href = "./login.html";\n'
      + '});\n'
      + '</script>\n</body>\n</html>\n';
    const readme = '# تسجيل الدخول\n\nالطريقة المختارة: **' + labels[method] + '**\n\n'
      + '## الملفات\n- `auth/login.html` — صفحة الدخول.\n- `auth/auth.js` — كود الدخول (Supabase Auth حقيقي).\n'
      + '- `auth/account.html` — صفحة بتتأكد إن فيه جلسة دخول، وبتعرض الإيميل وفيها خروج.\n\n'
      + '## إيه اللي شغال فعلًا\n'
      + '- الدخول بيروح على نفس مشروع قاعدة Nexora (Supabase)، بنفس الحسابات. مفيش مشروع ولا مفتاح جديد.\n'
      + '- الجلسة بتتخزن في المتصفح، و`account.html` بتقراها من القاعدة.\n\n'
      + '## حاجات لازم تعرفها\n'
      + '1. **الحسابات مشتركة**: أي حد بيدخل هنا بيبقى مستخدم في نفس المشروع اللي عليه المنصة. مفيش عزل بين التطبيقات على مستوى الحساب.\n'
      + '2. **الحماية بالـRLS**: المفتاح اللي في `auth.js` عام بالتصميم (بيتحط في الواجهة). أي جدول بتقرا/تكتب منه لازم تكون عليه سياسة RLS على `auth.uid()` وإلا البيانات مكشوفة.\n'
      + '3. **الإيميلات**: التأكيد والرابط السحري بيتبعتوا من Supabase، وعليهم حد على الخطة المجانية. لو محتاج كميات كبيرة اربط SMTP.\n'
      + '4. **جوجل**: لازم تضيف دومين التطبيق في Redirect URLs في إعدادات Supabase، وإلا جوجل هيرجّع خطأ.\n'
      + '5. أي حد بيعمل حساب بيبقى مستخدم حقيقي في المشروع — تقدر تحذفه من لوحة Supabase.\n';
    const rows4 = [
      { project_id: id, path: '.builder/auth.json', content: JSON.stringify({ method, at: new Date().toISOString(), provider: 'supabase-same-project' }), bytes: 0 },
      { project_id: id, path: 'auth/login.html', content: html, bytes: Buffer.byteLength(html, 'utf8') },
      { project_id: id, path: 'auth/auth.js', content: js, bytes: Buffer.byteLength(js, 'utf8') },
      { project_id: id, path: 'auth/account.html', content: account, bytes: Buffer.byteLength(account, 'utf8') },
      { project_id: id, path: 'auth/README.md', content: readme, bytes: Buffer.byteLength(readme, 'utf8') },
    ];
    const w2 = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows4),
    });
    if (!w2.ok) return res.status(502).json({ ok: false, error: 'مش قادر أكتب ملفات الدخول دلوقتي' });
    await touchProject(id);
    return res.json({
      ok: true, method, label: labels[method],
      files: ['auth/login.html', 'auth/auth.js', 'auth/account.html', 'auth/README.md'],
      provider: 'supabase-same-project',
      honest: 'دخول حقيقي على نفس قاعدة المنصة (Supabase Auth) — مفيش مشروع ولا مفتاح جديد. الحسابات مشتركة مع المنصة، والحماية بالـRLS على جداولك.',
    });
  }

  // ربط قواعد البيانات: المستخدم بيكتب جداوله، والتطبيق بيكتب له SQL حقيقي في ملف المشروع.
  // التطبيق مش بينفّذ أي SQL على قاعدة بيانات — الملف للمراجعة والتشغيل عند المستخدم.
  if (action === 'dbSave') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const raw = String(body.schema || '').slice(0, 4000);
    const tables = [];
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (!t || t.charAt(0) === '#') continue;
      const m = t.match(/^([A-Za-z_][A-Za-z0-9_]{0,40})\s*:\s*(.+)$/);
      if (!m) continue;
      const cols = m[2].split(',').map(x => x.trim()).filter(Boolean).slice(0, 24).map(x => {
        const parts = x.split(/\s+/);
        const name = String(parts[0] || '').replace(/[^A-Za-z0-9_]/g, '');
        const type = String(parts[1] || 'text').toLowerCase().replace(/[^a-z]/g, '');
        const pk = parts.indexOf('pk') > -1 || /primary/i.test(x);
        const notnull = parts.indexOf('notnull') > -1 || /not\s*null/i.test(x);
        return { name, type, pk, notnull };
      }).filter(c => c.name);
      if (cols.length) tables.push({ name: m[1], columns: cols });
    }
    if (!tables.length) return res.status(400).json({ ok: false, error: 'اكتب جدول واحد على الأقل بالشكل: notes: id uuid pk, title text' });
    const capped = tables.slice(0, 12);
    const TYPES = { text: 'text', varchar: 'text', string: 'text', int: 'integer', integer: 'integer', bigint: 'bigint', number: 'numeric', numeric: 'numeric', decimal: 'numeric', bool: 'boolean', boolean: 'boolean', date: 'timestamptz', datetime: 'timestamptz', timestamptz: 'timestamptz', uuid: 'uuid', json: 'jsonb', jsonb: 'jsonb', float: 'numeric', real: 'numeric' };
    const sql = capped.map(tb => {
      const cols = tb.columns.map(c => {
        const ty = TYPES[c.type] || 'text';
        const bits = ['  ' + c.name + ' ' + ty];
        if (c.pk) bits.push('primary key');
        if (c.notnull && !c.pk) bits.push('not null');
        if (c.pk && ty === 'uuid') bits.push('default gen_random_uuid()');
        if (ty === 'timestamptz') bits.push('default now()');
        return bits.join(' ');
      });
      return 'create table if not exists ' + tb.name + ' (\n' + cols.join(',\n') + '\n);';
    }).join('\n\n') + '\n';
    const rows2 = [
      { project_id: id, path: '.builder/db.json', content: JSON.stringify({ tables: capped, at: new Date().toISOString() }), bytes: 0 },
      { project_id: id, path: 'db/schema.sql', content: sql, bytes: Buffer.byteLength(sql, 'utf8') },
    ];
    const w = await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows2),
    });
    if (!w.ok) return res.status(502).json({ ok: false, error: 'مش قادر أحفظ الجداول دلوقتي' });
    await touchProject(id);
    // لو جدول القاعدة اتنفّذ، بنظبّط تعريفات الجداول الحقيقية على اللي المستخدم كتبه.
    let dbReady = false;
    const ups = await rest('builder_db_tables?on_conflict=project_id,name', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(capped.map(tb => ({ project_id: id, user_id: user.id, name: tb.name, columns: tb.columns }))),
    });
    if (ups.ok) {
      dbReady = true;
      const cur = await rest('builder_db_tables?project_id=eq.' + id + '&select=id,name');
      const curRows = await cur.json().catch(() => []);
      const keep = new Set(capped.map(tb => tb.name));
      for (const t2 of (Array.isArray(curRows) ? curRows : [])) {
        if (!keep.has(String(t2.name))) await rest('builder_db_tables?id=eq.' + t2.id, { method: 'DELETE' });
      }
    }
    return res.json({
      ok: true, tables: capped.length, file: 'db/schema.sql', sql, dbReady,
      honest: dbReady
        ? 'الـSQL اتكتب في ملف المشروع، والجداول بقت مربوطة بقاعدة البيانات: الصفوف هتتخزن فعلًا.'
        : 'الـSQL اتكتب في ملف المشروع للمراجعة. قاعدة البيانات لسه محتاجة تنفيذ الـSQL قبل ما الصفوف تتخزن.',
    });
  }

  if (action === 'dbGet') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const r = await rest('builder_files?project_id=eq.' + id + '&path=eq.' + encodeURIComponent('.builder/db.json') + '&select=content');
    const rows3 = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows3) || !rows3.length) return res.json({ ok: true, tables: 0, schema: '' });
    let j = {};
    try { j = JSON.parse(rows3[0].content || '{}'); } catch { j = {}; }
    const tables = Array.isArray(j.tables) ? j.tables : [];
    const schema = tables.map(tb => tb.name + ': ' + (tb.columns || []).map(c => c.name + ' ' + c.type + (c.pk ? ' pk' : '')).join(', ')).join('\n');
    return res.json({ ok: true, tables: tables.length, schema });
  }

  // تقدير الحجم: أرقام من الخطة والملفات الحقيقية — مش وعد بوقت.
  if (action === 'estimate') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const pj = await rest('builder_projects?id=eq.' + id + '&select=*');
    const rows = await pj.json().catch(() => null);
    if (!pj.ok || !Array.isArray(rows) || !rows[0]) return res.status(404).json({ ok: false, error: 'المشروع مش موجود' });
    const project = rows[0];
    const p = plan(project.idea, { name: project.name });
    const custom = await readPlan(id);
    const steps = custom && custom.length ? custom : (p.steps || []);
    const have = (await codeFiles(id)) || [];
    const scaf = scaffold(project, p);
    const lines = have.reduce((n, f) => n + String(f.content == null ? '' : f.content).split('\n').length, 0);
    const bytes = have.reduce((n, f) => n + Buffer.byteLength(String(f.content == null ? '' : f.content), 'utf8'), 0);
    const files = Math.max(scaf.length, have.length);
    const hours = Math.max(1, Math.round((steps.length * 0.4 + files * 0.25) * 10) / 10);
    const size = files <= 6 && steps.length <= 6 ? 'صغير' : (files <= 14 && steps.length <= 10 ? 'متوسط' : 'كبير');
    return res.json({
      ok: true, size, steps: steps.length, files, saved: have.length, lines,
      kb: Math.round(bytes / 102.4) / 10, hours,
      honest: 'ده تقدير من عدد خطوات الخطة والملفات، مش وعد بوقت التنفيذ.',
    });
  }

  // الربط بـGitHub: بيرفع ملفات المشروع في كوميت واحد على ريبو المستخدم.
  // التوكن بيتطلب في كل مرة ومش بيتخزن في أي مكان — عشان مفيش أسرار تتخزن في التطبيق.
  if (action === 'githubPush') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    let repo = String(body.repo || '').trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    const token = String(body.token || '').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return res.status(400).json({ ok: false, error: 'اسم الريبو لازم يكون بالشكل owner/repo' });
    if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return res.status(400).json({ ok: false, error: 'شكل التوكن مش صح' });
    const allFiles = await codeFiles(id);
    if (!allFiles || !allFiles.length) return res.status(400).json({ ok: false, error: 'مفيش ملفات في المشروع تترفع' });
    // أسرار مالهاش لازمة على GitHub: .env وملفات المفاتيح والشهادات بتتشال من الرفع
    // وبنقول للمستخدم بالاسم إيه اللي اتشال — بدل ما تتسرب وهي ساكتة.
    const SECRET_RE = /(^|\/)(\.env(\.[\w.-]+)?|\.npmrc|\.netrc|\.git-credentials|id_rsa|id_dsa|id_ecdsa|id_ed25519|secrets?\.(json|ya?ml|txt)|credentials(\.json)?|[\w.-]+\.(pem|key|p12|pfx|keystore))$/i;
    const skippedSecrets = allFiles.map((f) => String(f.path)).filter((pth) => SECRET_RE.test(pth));
    const files = allFiles.filter((f) => !SECRET_RE.test(String(f.path)));
    if (!files.length) return res.status(400).json({ ok: false, error: 'كل ملفات المشروع أسرار أو مفاتيح، فمفيش حاجة تترفع.' });
    const gh = async (path, init = {}) => fetch('https://api.github.com' + path, {
      method: init.method || 'GET',
      headers: Object.assign({
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'mansati-ai',
        'X-GitHub-Api-Version': '2022-11-28',
      }, init.body ? { 'Content-Type': 'application/json' } : {}),
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    let createdRepo = false;
    let r = await gh('/repos/' + repo);
    if (r.status === 401) return res.status(400).json({ ok: false, error: 'GitHub رفض التوكن. اتأكد إنه صح وإن عنده صلاحية repo' });
    if (r.status === 404) {
      const who = await gh('/user');
      const wj = await who.json().catch(() => null);
      if (!who.ok || !wj || !wj.login) return res.status(400).json({ ok: false, error: 'مش قادر أوصل لحساب GitHub بالتوكن ده' });
      const cr = await gh('/user/repos', { method: 'POST', body: { name: repo.split('/')[1], private: true, auto_init: true } });
      const cj = await cr.json().catch(() => null);
      if (!cr.ok) return res.status(400).json({ ok: false, error: 'مش قادر أعمل الريبو: ' + String((cj && cj.message) || cr.status) });
      repo = String(cj.full_name || repo);
      createdRepo = true;
      await new Promise(s2 => setTimeout(s2, 1500));
      r = await gh('/repos/' + repo);
    }
    if (!r.ok) {
      const ej = await r.json().catch(() => null);
      return res.status(400).json({ ok: false, error: 'مش قادر أوصل للريبو: ' + String((ej && ej.message) || r.status) });
    }
    const rj = await r.json();
    const branch = String(rj.default_branch || 'main');
    let parentSha = null;
    let baseTree = null;
    const rf = await gh('/repos/' + repo + '/git/ref/heads/' + branch);
    if (rf.ok) {
      const rfj = await rf.json().catch(() => null);
      parentSha = rfj && rfj.object ? String(rfj.object.sha || '') : '';
      if (parentSha) {
        const cm = await gh('/repos/' + repo + '/git/commits/' + parentSha);
        const cmj = await cm.json().catch(() => null);
        baseTree = cmj && cmj.tree ? String(cmj.tree.sha || '') : null;
      }
    }
    const take = files.slice(0, 60);
    const tree = [];
    for (const f of take) {
      const b = await gh('/repos/' + repo + '/git/blobs', { method: 'POST', body: { content: String(f.content == null ? '' : f.content).slice(0, 900000), encoding: 'utf-8' } });
      const bj = await b.json().catch(() => null);
      if (!b.ok || !bj || !bj.sha) return res.status(400).json({ ok: false, error: 'مش قادر أرفع الملف ' + f.path });
      tree.push({ path: String(f.path), mode: '100644', type: 'blob', sha: bj.sha });
    }
    const tr = await gh('/repos/' + repo + '/git/trees', { method: 'POST', body: baseTree ? { base_tree: baseTree, tree } : { tree } });
    const tj = await tr.json().catch(() => null);
    if (!tr.ok || !tj || !tj.sha) return res.status(400).json({ ok: false, error: 'مش قادر أبني شجرة الملفات على GitHub' });
    const commitBody = { message: String(body.message || 'Nexora: تحديث ملفات المشروع').slice(0, 200), tree: tj.sha };
    if (parentSha) commitBody.parents = [parentSha];
    const cc = await gh('/repos/' + repo + '/git/commits', { method: 'POST', body: commitBody });
    const ccj = await cc.json().catch(() => null);
    if (!cc.ok || !ccj || !ccj.sha) return res.status(400).json({ ok: false, error: 'مش قادر أعمل الكوميت' });
    if (parentSha) {
      const up = await gh('/repos/' + repo + '/git/refs/heads/' + branch, { method: 'PATCH', body: { sha: ccj.sha, force: false } });
      if (!up.ok) return res.status(400).json({ ok: false, error: 'مش قادر أحدّث الفرع ' + branch });
    } else {
      const mk = await gh('/repos/' + repo + '/git/refs', { method: 'POST', body: { ref: 'refs/heads/' + branch, sha: ccj.sha } });
      if (!mk.ok) return res.status(400).json({ ok: false, error: 'مش قادر أعمل الفرع ' + branch });
    }
    // بنحفظ اسم الريبو بس (مش التوكن) عشان يفضل مكتوب في الشاشة المرة الجاية.
    await rest('builder_files?on_conflict=project_id,path', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ project_id: id, path: '.builder/github.json', content: JSON.stringify({ repo, branch, at: new Date().toISOString() }), bytes: 0 }]),
    });
    await touchProject(id);
    await logActivity(id, 'github', 'اترفع على GitHub: ' + repo + ' · ' + tree.length + ' ملف');
    return res.json({
      ok: true, repo, branch, files: tree.length, commit: ccj.sha, created: createdRepo,
      skipped: skippedSecrets,
      url: 'https://github.com/' + repo + '/commit/' + ccj.sha,
      honest: (createdRepo ? 'الريبو كان مش موجود فعملته خاص ورفعت عليه الملفات.' : 'الملفات اترفعت على الريبو الموجود.')
        + (skippedSecrets.length ? ' اتشال من الرفع ' + skippedSecrets.length + ' ملف أسرار (' + skippedSecrets.slice(0, 4).join(' · ') + ').' : ''),
    });
  }

  // أي حاجة بتحصل في المتصفح (زي توليد ملخص أو تشغيل اختبار من الشاشة) بتسجّل هنا.
  if (action === 'logEvent') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: 'معرّف المشروع غلط' });
    const ok = await logActivity(id, body.kind || 'note', body.text);
    return res.json({ ok: ok });
  }

  return res.status(400).json({ ok: false, error: 'action غير معروف' });
}
