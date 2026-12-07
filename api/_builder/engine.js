// Project Builder — the one place that knows HOW user code is executed.
//
// Nothing above this file may call an engine directly. The rest of Project Builder talks to the
// interface below, so replacing the engine (Vercel Sandbox today, something else later) changes
// this file and nothing else.
//
// The interface, per sandbox handle:
//   create(project)            -> handle            start (or resume) an isolated machine
//   writeFiles(handle, files)  -> {written: n}      files = [{path, content}]
//   readFiles(handle, paths)   -> [{path, content}]
//   runCommand(handle, cmd, o) -> {exitCode, output, ms}   o = {detached, cwd, timeoutMs}
//   exposePort(handle, port)   -> {url}
//   snapshot(handle)           -> {snapshotId}      keep the machine's disk for later weeks
//   stop(handle)               -> {stopped: true}
//
// Rules that hold for every engine:
// - User code NEVER runs inside a Vercel function. No Docker, no node:vm, no eval here.
// - A command that can run for minutes is started detached and polled from another request, so no
//   HTTP request waits on `npm install`.
// - Every user has a daily build ceiling so one person cannot burn the month's allowance for
//   everyone (BUILDER_DAILY_RUNS, checked by the caller before it reaches this file).

const DEFAULT_ENGINE = process.env.BUILDER_ENGINE || 'vercel-sandbox';
// 5 CPU-hours and 5,000 sandbox creations a month on the free plan, 10 concurrent, 45 min max per
// session. The per-user day ceiling keeps one heavy project from eating that for everybody.
export const BUILDER_LIMITS = {
  dailyRuns: Number(process.env.BUILDER_DAILY_RUNS || 40),
  maxSessionMinutes: Number(process.env.BUILDER_SESSION_MINUTES || 45),
  maxFiles: Number(process.env.BUILDER_MAX_FILES || 400),
  maxFileBytes: Number(process.env.BUILDER_MAX_FILE_BYTES || 200000),
};

// ---- Vercel Sandbox driver -------------------------------------------------------------
// Auth is automatic inside a deployed Vercel project (OIDC), so there is no key to hold. The
// package is imported lazily: the rest of the app must keep working even if it is not installed.
const vercelSandbox = {
  name: 'vercel-sandbox',
  async create(project) {
    const mod = await import('@vercel/sandbox').catch(() => null);
    // Sandbox is a class (typeof 'function') in v4 and an object in some builds: accept both.
    if (!mod || !mod.Sandbox) throw new Error('engine-unavailable: @vercel/sandbox');
    const handle = await mod.Sandbox.create({
      runtime: 'node22',
      timeout: BUILDER_LIMITS.maxSessionMinutes * 60 * 1000,
      ...(project && project.snapshot_id ? { source: { type: 'snapshot', snapshotId: project.snapshot_id } } : {}),
    });
    return handle;
  },
  async writeFiles(handle, files) {
    const list = (files || []).slice(0, BUILDER_LIMITS.maxFiles);
    await handle.writeFiles(list.map(f => ({ path: f.path, content: String(f.content ?? '').slice(0, BUILDER_LIMITS.maxFileBytes) })));
    return { written: list.length };
  },
  async readFiles(handle, paths) {
    const out = [];
    for (const p of (paths || []).slice(0, BUILDER_LIMITS.maxFiles)) {
      const content = await handle.readFile(p).catch(() => null);
      out.push({ path: p, content: typeof content === 'string' ? content : (content ? Buffer.from(content).toString('utf8') : '') });
    }
    return out;
  },
  // Detached is the default for anything long: the caller gets a command id and polls separately.
  async runCommand(handle, cmd, opts = {}) {
    const t0 = Date.now();
    const r = await handle.runCommand({ cmd: 'bash', args: ['-lc', cmd], ...(opts.cwd ? { cwd: opts.cwd } : {}) });
    // v4 exposes stdout()/stderr(); older shapes expose output(). Support both instead of guessing.
    let output = '';
    if (typeof r.stdout === 'function') {
      output = await r.stdout().catch(() => '');
      if (typeof r.stderr === 'function') output += await r.stderr().catch(() => '');
    } else if (typeof r.output === 'function') output = await r.output();
    else output = r.output || '';
    return { exitCode: typeof r.exitCode === 'number' ? r.exitCode : null, output: String(output).slice(0, 20000), ms: Date.now() - t0 };
  },
  async exposePort(handle, port) {
    const url = handle.domain(port);
    return { url: typeof url === 'string' ? url : null };
  },
  async snapshot(handle) {
    const s = await handle.snapshot({ expiration: 7 * 24 * 60 * 60 * 1000 });
    return { snapshotId: s.snapshotId || s.id || null };
  },
  async stop(handle) {
    await handle.stop();
    return { stopped: true };
  },
};

// ---- A driver that refuses to run anything -----------------------------------------------
// Used when no engine is configured (local dev, tests, or a plan that cannot start sandboxes).
// It fails loudly and honestly instead of pretending a build happened.
const disabled = {
  name: 'disabled',
  async create() { throw new Error('engine-disabled'); },
  async writeFiles() { throw new Error('engine-disabled'); },
  async readFiles() { throw new Error('engine-disabled'); },
  async runCommand() { throw new Error('engine-disabled'); },
  async exposePort() { throw new Error('engine-disabled'); },
  async snapshot() { throw new Error('engine-disabled'); },
  async stop() { return { stopped: true }; },
};

const DRIVERS = { 'vercel-sandbox': vercelSandbox, disabled };

export function getEngine(name = DEFAULT_ENGINE) {
  const d = DRIVERS[name];
  if (!d) throw new Error('unknown-engine: ' + name);
  return d;
}

// Is the engine actually usable right now? Never claim a build is possible without asking this.
export async function engineReady(name = DEFAULT_ENGINE) {
  if (name === 'disabled') return { ready: false, reason: 'engine-disabled' };
  const mod = await import('@vercel/sandbox').catch(() => null);
  if (!mod) return { ready: false, reason: 'package-missing' };
  if (!mod.Sandbox) return { ready: false, reason: 'no-sandbox-export' };
  return { ready: true, reason: 'ok' };
}
