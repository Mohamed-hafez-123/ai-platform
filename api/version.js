// Proof of what is actually on the air. Not a feature: this exists so anyone can show that the
// deployed build is the reviewed commit, without trusting a dashboard screenshot.
// Vercel sets VERCEL_GIT_COMMIT_SHA / VERCEL_GIT_COMMIT_REF at build time; the constants below are
// the fallback so the answer is still useful if those are ever missing.
export const config = { maxDuration: 10 };

const BATCH = 'security-batch-2026-12-05'; // the reviewed batch this file shipped with
// The reviewed batch started at this commit; the deploy commit sits on top of it, so the deployed
// sha must be this one or a descendant of it.
const BATCH_BASE = 'e90eaf3';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    batch: BATCH,
    batch_base: BATCH_BASE,
    sha: process.env.VERCEL_GIT_COMMIT_SHA || '',
    ref: process.env.VERCEL_GIT_COMMIT_REF || '',
    message: (process.env.VERCEL_GIT_COMMIT_MESSAGE || '').split('\n')[0],
    deployment_id: process.env.VERCEL_DEPLOYMENT_ID || '',
    env: process.env.VERCEL_ENV || '',
    region: process.env.VERCEL_REGION || '',
    now: new Date().toISOString(),
  });
}
