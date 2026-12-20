// Cloudflare Pages bridge: runs the existing Node-style api/*.js handlers unchanged.
//
// Vercel hands every handler a Node (req, res) pair and parses the JSON body before it runs.
// Workers hands us a Request and expects a Response. This file is the whole bridge:
// it builds a small req/res shim (status, headers, json, send, write, end, on('close')) and
// turns res.write() into a streamed Response, so chat.js and reply.js keep streaming exactly
// as they do on Vercel today.
//
// Nothing in api/ changes. Only this file knows about Workers.

import agent from '../../api/agent.js';
import builder from '../../api/builder.js';
import chat from '../../api/chat.js';
import deleteAccount from '../../api/delete-account.js';
import extract from '../../api/extract.js';
import image from '../../api/image.js';
import kb from '../../api/kb.js';
import rates from '../../api/rates.js';
import reply from '../../api/reply.js';
import tts from '../../api/tts.js';
import usage from '../../api/usage.js';
import version from '../../api/version.js';

const ROUTES = {
  agent,
  builder,
  chat,
  'delete-account': deleteAccount,
  extract,
  image,
  kb,
  rates,
  reply,
  tts,
  usage,
  version,
};

// The Vercel functions declared a 4 MB body parser limit; keep the same ceiling here.
const MAX_BODY = 4 * 1024 * 1024;

// vercel.json applied these to every response. Pages' _headers file only covers static
// assets, so Function responses get them from here.
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
};

function finishHeaders(headers) {
  for (const [k, v] of Object.entries(SECURITY)) if (!headers.has(k)) headers.set(k, v);
  return headers;
}

function jsonResponse(status, payload) {
  const headers = finishHeaders(new Headers({ 'content-type': 'application/json; charset=utf-8' }));
  return new Response(JSON.stringify(payload), { status, headers });
}

const enc = new TextEncoder();
const toBytes = (chunk) => {
  if (typeof chunk === 'string') return enc.encode(chunk);
  if (chunk instanceof Uint8Array) return chunk;
  if (chunk instanceof ArrayBuffer) return new Uint8Array(chunk);
  if (ArrayBuffer.isView(chunk)) return new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  return enc.encode(String(chunk));
};

// Wraps one Node-style handler into a Workers fetch function.
export function adapt(handler) {
  return async function handle(request) {
    const url = new URL(request.url);

    const headers = {};
    for (const [k, v] of request.headers) headers[k.toLowerCase()] = v;
    // rateLimit() reads x-forwarded-for; Vercel set it, Cloudflare gives us CF-Connecting-IP.
    if (!headers['x-forwarded-for'] && headers['cf-connecting-ip']) {
      headers['x-forwarded-for'] = headers['cf-connecting-ip'];
    }

    let body = {};
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const raw = await request.text();
      if (raw) {
        if (raw.length > MAX_BODY) return jsonResponse(413, { error: 'body too large' });
        try {
          body = JSON.parse(raw);
        } catch {
          body = {};
        }
      }
    }

    const req = {
      method: request.method,
      url: url.pathname + url.search,
      headers,
      body,
      query: Object.fromEntries(url.searchParams),
      socket: { remoteAddress: headers['cf-connecting-ip'] || headers['x-forwarded-for'] || '' },
    };

    // ---- res shim -------------------------------------------------------------
    let statusCode = 200;
    const outHeaders = new Headers();
    const pending = []; // bytes written before the Response exists
    let controller = null;
    let ended = false;
    let headReady = false;
    let releaseHead;
    const head = new Promise((r) => (releaseHead = r));
    const closeHandlers = [];
    let closeFired = false;
    const fireClose = () => {
      if (closeFired) return;
      closeFired = true;
      for (const cb of closeHandlers) {
        try {
          cb();
        } catch {}
      }
    };
    const release = () => {
      if (headReady) return;
      headReady = true;
      releaseHead();
    };
    const push = (chunk) => {
      const bytes = toBytes(chunk);
      if (controller) {
        try {
          controller.enqueue(bytes);
        } catch {
          ended = true;
        }
      } else {
        pending.push(bytes);
      }
    };

    // Vercel killed a function at its maxDuration (120s for chat.js and builder.js). Workers has no
    // such limit, so without a watchdog a handler that never answers would hang the browser forever.
    const WATCHDOG_MS = 130000;
    let watchdog = setTimeout(() => {
      if (!headReady) {
        statusCode = 504;
        outHeaders.set('content-type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'timeout' }));
        return;
      }
      if (!ended) {
        ended = true;
        if (controller) {
          try {
            controller.close();
          } catch {}
        }
        fireClose();
      }
    }, WATCHDOG_MS);

    const res = {
      get statusCode() {
        return statusCode;
      },
      set statusCode(v) {
        statusCode = Number(v) || 200;
      },
      status(code) {
        statusCode = Number(code) || 200;
        return res;
      },
      setHeader(k, v) {
        outHeaders.set(String(k), String(v));
        return res;
      },
      getHeader(k) {
        return outHeaders.get(String(k));
      },
      hasHeader(k) {
        return outHeaders.has(String(k));
      },
      removeHeader(k) {
        outHeaders.delete(String(k));
      },
      writeHead(code, hdrs) {
        if (code) statusCode = Number(code) || statusCode;
        if (hdrs && typeof hdrs === 'object') {
          for (const [k, v] of Object.entries(hdrs)) outHeaders.set(String(k), String(v));
        }
        return res;
      },
      flushHeaders() {
        release();
        return res;
      },
      write(chunk) {
        if (ended) return false;
        push(chunk);
        release();
        return true;
      },
      end(chunk) {
        if (chunk !== undefined && chunk !== null && chunk !== '') push(chunk);
        ended = true;
        clearTimeout(watchdog);
        release();
        if (controller) {
          try {
            controller.close();
          } catch {}
          fireClose();
        }
        return res;
      },
      json(payload) {
        if (!outHeaders.has('content-type')) outHeaders.set('content-type', 'application/json; charset=utf-8');
        return res.end(JSON.stringify(payload));
      },
      send(payload) {
        if (payload && typeof payload === 'object' && !(payload instanceof Uint8Array)) return res.json(payload);
        if (!outHeaders.has('content-type')) outHeaders.set('content-type', 'text/html; charset=utf-8');
        return res.end(payload);
      },
      on(event, cb) {
        if (event === 'close' && typeof cb === 'function') closeHandlers.push(cb);
        return res;
      },
      once(event, cb) {
        return res.on(event, cb);
      },
      removeListener() {
        return res;
      },
      emit() {
        return true;
      },
    };

    const run = (async () => {
      try {
        await handler(req, res);
      } catch (e) {
        if (!headReady) {
          outHeaders.set('content-type', 'application/json; charset=utf-8');
          statusCode = 500;
          res.end(JSON.stringify({ error: 'server', detail: String((e && e.message) || e) }));
        } else {
          ended = true;
          if (controller) {
            try {
              controller.close();
            } catch {}
          }
          fireClose();
        }
      }
    })();

    // Status and headers are only known once the handler starts writing, so wait for the
    // first byte (or the end) before building the Response. Streaming handlers resolve this
    // on their first chunk, which is exactly when headers should go out.
    await Promise.race([head, run]);
    if (!headReady) {
      ended = true;
      release();
    }
    if (ended) clearTimeout(watchdog);
    finishHeaders(outHeaders);

    if (!controller && ended) {
      const total = pending.reduce((n, b) => n + b.length, 0);
      if (!total) return new Response(null, { status: statusCode, headers: outHeaders });
      const buf = new Uint8Array(total);
      let off = 0;
      for (const b of pending) {
        buf.set(b, off);
        off += b.length;
      }
      return new Response(buf, { status: statusCode, headers: outHeaders });
    }

    const stream = new ReadableStream({
      start(c) {
        controller = c;
        for (const b of pending) c.enqueue(b);
        pending.length = 0;
        if (ended) {
          try {
            c.close();
          } catch {}
        }
      },
      cancel() {
        ended = true;
        clearTimeout(watchdog);
        fireClose();
      },
    });

    return new Response(stream, { status: statusCode, headers: outHeaders });
  };
}

// ---- Zero-config fallback: forward to the deployment that has the secrets -----------------
// The Workers deployment carries no secrets: no Supabase service key, no model keys. Without them
// quota() cannot count a request, so every AI route answers 503 «الخدمة مشغولة» before a model is
// ever tried. When this environment has none of that configuration, /api/* is forwarded to the
// Vercel deployment, which does have it. Nothing changes on Vercel: this file is not used there.
// If the secrets are ever added to the Worker, the check below turns itself off and the local
// handlers run again exactly as before.
const UPSTREAM = process.env.UPSTREAM_API || 'https://ai-platform-ivory-psi.vercel.app';
const CONFIG_KEYS = ['OPENROUTER_API_KEY', 'GOOGLE_API_KEY', 'GEMINI_API_KEY', 'GROQ_API_KEY', 'CF_API_TOKEN', 'SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];

function hasOwnConfig(env) {
  const e = env || {};
  for (const k of CONFIG_KEYS) {
    if (e[k]) return true;
    try { if (typeof process !== 'undefined' && process.env && process.env[k]) return true; } catch {}
  }
  return false;
}

async function forward(request, key, url) {
  const target = UPSTREAM.replace(/\/+$/, '') + '/api/' + key + (url.search || '');
  const headers = new Headers(request.headers);
  // Hop-by-hop and edge headers must not travel: they describe this request, not the upstream one.
  for (const h of ['host', 'content-length', 'cf-connecting-ip', 'cf-ray', 'cf-visitor', 'cf-ipcountry', 'x-real-ip', 'x-forwarded-proto', 'x-forwarded-for']) headers.delete(h);
  // duplex is required by undici when a stream body is sent; Workers ignores the extra key.
  const init = { method: request.method, headers, redirect: 'manual', duplex: 'half' };
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;
  let r;
  try {
    r = await fetch(target, init);
  } catch (e) {
    return jsonResponse(502, { ok: false, error: 'upstream', detail: String((e && e.message) || e) });
  }
  const out = new Headers(r.headers);
  out.set('x-api-proxy', 'vercel');
  // The upstream response is passed through as a stream, so NDJSON chat keeps streaming.
  return new Response(r.body, { status: r.status, headers: out });
}

export async function onRequest(context) {
  const { request, params } = context;
  const raw = params && params.path;
  const key = (Array.isArray(raw) ? raw.join('/') : String(raw || ''))
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
  const handler = ROUTES[key];
  if (!handler) return jsonResponse(404, { error: 'not found', path: key });
  if (!hasOwnConfig(context && context.env)) return forward(request, key, new URL(request.url));
  return adapt(handler)(request);
}

// ---- Workers entry -------------------------------------------------------------------
// نفس الملف، نفس onRequest. Pages بينده onRequest(context) بنفسه؛ Workers بينده
// fetch(request) على الـmain. المقاطع اللي بعد /api/ بتتحوّل params.path زي ما Pages بيعمل
// بالظبط، فمفيش أي تغيير في الجسر ولا في api/*.js.
// ---- Same-origin proxy for the two embedded apps -------------------------------------
// الدروس والروتين بيتخدموا من نفس أصل Nexora بدل مشروعي Pages. السبب: كروم بيعزل تخزين أي
// إطار من أصل تاني (third-party storage partitioning)، فالجلسة اللي في تبويب pages.dev
// مش بتوصل للإطار، والتطبيق كان بيفضل في وضع الضيف. لما يبقى نفس الأصل، الإطار بيشوف جلسة
// Nexora نفسها (نفس مشروع Supabase) من غير أي تسجيل دخول جديد.
// الملفات نفسها ما بتتغيرش: بنمرر الطلب لـPages ونرجّع الرد زي ما هو بالحرف.
const APP_ORIGINS = {
  lessons: 'https://nexora-lessons.pages.dev',
  routine: 'https://nexora-routine.pages.dev',
};

const APP_DROP = new Set([
  'set-cookie',
  'x-frame-options',
  'content-security-policy',
  'content-security-policy-report-only',
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
]);

const APP_KEEP = ['accept', 'accept-language', 'user-agent', 'if-none-match', 'if-modified-since', 'range'];

async function proxyApp(request, key, rest) {
  const origin = APP_ORIGINS[key];
  const inUrl = new URL(request.url);
  const target = origin + (rest || '/') + (inUrl.search || '');
  const headers = new Headers();
  for (const h of APP_KEEP) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  let r;
  try {
    r = await fetch(target, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers, redirect: 'follow' });
  } catch (e) {
    return new Response('upstream error', { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  const out = new Headers();
  for (const [k, v] of r.headers) {
    if (APP_DROP.has(k.toLowerCase())) continue;
    out.set(k, v);
  }
  out.set('x-app-proxy', key);
  return new Response(r.body, { status: r.status, headers: out });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const app = /^\/(lessons|routine)(\/.*)?$/.exec(url.pathname);
    if (app) return proxyApp(request, app[1], app[2] || '');
    const rest = url.pathname.replace(/^\/api\/?/, '');
    const parts = rest ? rest.split('/').filter(Boolean) : [];
    return onRequest({
      request,
      env: env || {},
      params: { path: parts },
      data: {},
      functionPath: url.pathname,
      next: async () => new Response('Not found', { status: 404 }),
      waitUntil: function (promise) { try { if (ctx && ctx.waitUntil) ctx.waitUntil(promise); } catch (e) {} return promise; },
      passThroughOnException: function () { try { if (ctx && ctx.passThroughOnException) ctx.passThroughOnException(); } catch (e) {} },
    });
  },
};
