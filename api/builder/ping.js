// Temporary diagnostic: prove whether @vercel/sandbox can actually be loaded in this deployment.
import { cors } from '../_lib.js';
export const config = { maxDuration: 30 };
export default async function handler(req, res) {
  if (!cors(req, res)) return;
  const out = {};
  try {
    const m = await import('@vercel/sandbox');
    out.imported = true;
    out.keys = Object.keys(m).slice(0, 8);
  } catch (e) {
    out.imported = false;
    out.err = String((e && e.message) || e).slice(0, 300);
    out.code = e && e.code;
  }
  return res.json(out);
}
