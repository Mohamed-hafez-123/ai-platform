/* Code Editor studio: صفحة Home وصفحة اختيار اللغة كصفحتين منفصلتين، مربوطين بالمحرر الحالي.
   كل البيانات حقيقية من /api/builder: مفيش مشاريع وهمية ولا أزرار شكلية. */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };

  // ---------------- اللغات العشرة ----------------
  var PY = '<path fill="#3776AB" d="M11.9 2.2c-1.9 0-3.3.3-3.3 2.3v1.9h5v.9H6.5C4.5 7.3 3.8 8.9 3.8 10.8s.7 3.4 2.7 3.4h1.5v-2.2c0-1.9 1.2-3 3.1-3h3.2c1.6 0 2.7-1 2.7-2.7V4.5c0-1.4-1.7-2.3-3.6-2.3z"/><path fill="#FFD43B" d="M12.1 21.8c1.9 0 3.3-.3 3.3-2.3v-1.9h-5v-.9h7.1c2 0 2.7-1.6 2.7-3.5s-.7-3.4-2.7-3.4h-1.5v2.2c0 1.9-1.2 3-3.1 3H9.7c-1.6 0-2.7 1-2.7 2.7v1.8c0 1.4 1.7 2.3 3.6 2.3z"/>';
  var L = [
    { id: 'python', name: 'Python', file: 'main.py', start: 'print("Hello, World!")\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true">' + PY + '</svg>' },
    { id: 'javascript', name: 'JavaScript', file: 'main.js', start: 'console.log("Hello, World!");\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="3" fill="#F7DF1E"/><text x="12" y="17" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="700" fill="#111">JS</text></svg>' },
    { id: 'typescript', name: 'TypeScript', file: 'main.ts', start: 'const msg: string = "Hello, World!";\nconsole.log(msg);\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="3" fill="#3178C6"/><text x="12" y="17" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="700" fill="#fff">TS</text></svg>' },
    { id: 'c', name: 'C', file: 'main.c', start: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, World!\\n");\n    return 0;\n}\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4 20.3 7v10L12 21.6 3.7 17V7z" fill="#5C6BC0"/><text x="12" y="16.4" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" font-weight="700" fill="#fff">C</text></svg>' },
    { id: 'cpp', name: 'C++', file: 'main.cpp', start: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!" << std::endl;\n    return 0;\n}\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4 20.3 7v10L12 21.6 3.7 17V7z" fill="#3949AB"/><text x="12" y="15.4" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7" font-weight="700" fill="#fff">C++</text></svg>' },
    { id: 'java', name: 'Java', file: 'Main.java', start: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15h11a4 4 0 0 1-4 4H9a4 4 0 0 1-3-4z" fill="#EA2D2E"/><path d="M12 3c2 2-1 3-1 5s2 2 2 4" stroke="#F89820" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>' },
    { id: 'html', name: 'HTML', file: 'index.html', start: '<!DOCTYPE html>\n<html lang="ar">\n<head>\n  <meta charset="utf-8">\n  <title>Hello</title>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16l-1.5 16.5L12 21.5 5.5 19.5z" fill="#E44D26"/><text x="12" y="15" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8" font-weight="700" fill="#fff">5</text></svg>' },
    { id: 'css', name: 'CSS', file: 'style.css', start: 'body {\n  background: #0A0C19;\n  color: #fff;\n}\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16l-1.5 16.5L12 21.5 5.5 19.5z" fill="#2965F1"/><text x="12" y="15" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8" font-weight="700" fill="#fff">3</text></svg>' },
    { id: 'php', name: 'PHP', file: 'main.php', start: '<?php\necho "Hello, World!";\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="10.5" ry="6.2" fill="#8892BF"/><text x="12" y="14.6" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.4" font-weight="700" fill="#fff">php</text></svg>' },
    { id: 'sql', name: 'SQL', file: 'queries.sql', start: 'SELECT 1;\n', logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="7.5" ry="3" fill="#4A90D9"/><path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" fill="#4A90D9"/><ellipse cx="12" cy="12" rx="7.5" ry="3" fill="#7FB3E8"/></svg>' }
  ];
  var byId = {};
  L.forEach(function (x) { byId[x.id] = x; });
  var EXT = { py: 'python', js: 'javascript', ts: 'typescript', c: 'c', cpp: 'cpp', h: 'c', java: 'java', html: 'html', css: 'css', php: 'php', sql: 'sql' };

  var CSS = [
    '.st-root{direction:ltr;position:fixed;inset:0;z-index:59;background:#070812;display:flex;align-items:stretch;justify-content:center;overflow:auto;padding:16px;box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#E9EDF2}',
    '.st-card{width:100%;max-width:1080px;margin:auto;background:#101228;border:1px solid #262a52;border-radius:20px;overflow:hidden;display:flex;flex-direction:column;min-height:0}',
    '.st-head{display:flex;align-items:center;gap:9px;padding:14px 16px;border-bottom:1px solid #262a52}',
    '.st-head svg{width:22px;height:22px;color:#ffd343}',
    '.st-head b{font:700 15px system-ui,sans-serif;color:#FBFAFF}',
    '.st-head .sp{margin-inline-start:auto}',
    '.st-body{display:flex;min-height:0;flex:1}',
    '.st-rail{display:flex;flex-direction:column;gap:6px;padding:14px 8px;border-inline-end:1px solid #262a52;background:#0b0d1f;flex:0 0 74px}',
    '.st-rail button{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:0;color:#9AA3BF;font:11px system-ui,sans-serif;padding:9px 0;border-radius:12px;cursor:pointer}',
    '.st-rail button svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}',
    '.st-rail button:hover{background:rgba(255,255,255,.05);color:#D7D3E4}',
    '.st-rail button.on{background:linear-gradient(160deg,rgba(255,211,67,.26),#151736);color:#ffd343;box-shadow:inset 0 0 0 1px rgba(255,211,67,.55)}',
    '.st-main{flex:1;min-width:0;padding:20px 18px 24px;display:flex;flex-direction:column;gap:16px}',
    '.st-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:10px 0 4px}',
    '.st-hero .big{width:58px;height:58px;color:#ffd343}',
    '.st-hero h1{margin:0;font:800 22px system-ui,sans-serif;color:#fff}',
    '.st-hero p{margin:0;color:#9AA3BF;font:14px system-ui,sans-serif;letter-spacing:.5px}',
    '.st-new{margin-top:6px;background:linear-gradient(135deg,#4ade80,#16a34a);border:0;color:#04150a;box-shadow:0 4px 24px rgba(34,197,94,.45),inset 0 1px 0 rgba(255,255,255,.5);font:700 15px system-ui,sans-serif;border-radius:12px;padding:13px 30px;cursor:pointer;display:flex;align-items:center;gap:8px}',
    '.st-new:active{transform:scale(.98)}',
    '.st-sec{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.st-sec h2{margin:0;font:700 14px system-ui,sans-serif;color:#E9EDF2}',
    '.st-sec button{background:none;border:0;color:#ffd343;font:600 13px system-ui,sans-serif;cursor:pointer;padding:6px 2px}',
    '.st-list{display:flex;flex-direction:column;gap:8px}',
    '.st-item{display:flex;align-items:center;gap:11px;background:#151736;border:1px solid #262a52;border-radius:12px;padding:11px 12px;cursor:pointer;text-align:start;width:100%;color:inherit}',
    '.st-item:hover{border-color:#ffd343}',
    '.st-item .ic{width:26px;height:26px;flex:0 0 26px;display:flex;align-items:center;justify-content:center}',
    '.st-item .ic svg{width:26px;height:26px;display:block}',
    '.st-item .tx{min-width:0;display:flex;flex-direction:column;gap:3px}',
    '.st-item .tx b{font:600 13.5px system-ui,sans-serif;color:#FBFAFF;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.st-item .tx i{font:11.5px system-ui,sans-serif;color:#8E8B9C;font-style:normal;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.st-empty{background:#0b0d1f;border:1px dashed #33386b;border-radius:14px;padding:22px 16px;text-align:center;color:#9AA3BF;font:13px system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.st-empty svg{width:34px;height:34px;color:#ffd343}',
    '.st-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;direction:ltr}',
    '.st-lang{background:#151736;border:1px solid #262a52;border-radius:14px;padding:16px 10px;display:flex;flex-direction:column;align-items:center;gap:9px;cursor:pointer;color:#E9EDF2;font:600 13px system-ui,sans-serif}',
    '.st-lang svg{width:34px;height:34px;display:block}',
    '.st-lang span{direction:ltr;unicode-bidi:isolate;font-family:system-ui,sans-serif}',
    '.st-lang:hover{border-color:#ffd343;background:#1a1d40}',
    '.st-lang.on{border-color:#ffd343;box-shadow:0 0 0 2px rgba(255,211,67,.45) inset}',
    '.st-foot{display:flex;justify-content:center;padding:4px 0 2px}',
    '.st-foot button{background:linear-gradient(135deg,#4ade80,#16a34a);border:0;color:#04150a;box-shadow:0 4px 20px rgba(34,197,94,.4);font:700 14px system-ui,sans-serif;border-radius:12px;padding:12px 26px;cursor:pointer;display:flex;align-items:center;gap:8px}',
    '.st-ttl{display:flex;align-items:center;justify-content:center;gap:9px;background:#151736;border:1px solid #33386b;border-radius:12px;padding:11px 14px;font:700 14px system-ui,sans-serif;color:#FBFAFF}',
    '.st-ttl .sp{margin-inline-start:auto}',
    '.st-ttl button{background:none;border:0;color:#ffd343;font:600 12.5px system-ui,sans-serif;cursor:pointer}',
    '.st-lhead{display:flex;align-items:center;gap:10px}',
    '.st-lhead svg{width:30px;height:30px}',
    '.st-lhead h2{margin:0;font:800 18px system-ui,sans-serif;color:#fff}',
    '.st-burger{display:none;background:none;border:0;color:#C9C6D6;padding:6px;cursor:pointer}',
    '.st-burger svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round}',
    '.st-hero,.st-sec h2,.st-ttl span,.st-lhead h2,.st-empty span,.st-item .tx{direction:rtl}',
    '.st-item .tx{text-align:right;align-items:flex-end}',
    '.st-sec{direction:rtl}',
    '.st-empty{direction:rtl}',
    '.st-ttl{direction:rtl}',
    '.st-head b{direction:rtl}',
    '.st-hero p{direction:rtl}',
    '@media (min-width:700px){.st-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.st-hero h1{font-size:26px}.st-grid .st-lang:last-child{grid-column:1/-1;justify-self:center;width:min(100%,300px)}}',
    '@media (max-width:699px){',
    '  .st-root{padding:0}',
    '  .st-card{border-radius:0;border:0;max-width:none;margin:0;min-height:100%}',
    '  .st-root{align-items:flex-start}',
    '  .st-burger{display:block}',
    '  .st-rail{position:absolute;top:56px;inset-inline-start:0;z-index:5;width:150px;flex:0 0 150px;padding:10px 8px;border-radius:0 14px 14px 0;box-shadow:0 18px 40px rgba(0,0,0,.6);display:none}',
    '  .st-rail.open{display:flex}',
    '  .st-rail button{flex-direction:row;gap:10px;padding:11px 12px;font-size:13px;justify-content:flex-start}',
    '  .st-main{padding:16px 14px 20px}',
    '  .st-body{position:relative}',
    '}'
  ].join('\n');

  var root = null, view = 'home', curLang = null, busy = false;
  var projects = null, lastErr = '';

  function authHdr() { return (window.authHdr ? window.authHdr() : Promise.resolve({})); }
  // الرسائل كانت alert بتاع المتصفح: بيقفل الصفحة، وشكله زي خطأ من النظام مش من التطبيق،
  // وأغلب أدوات المنصة بتستعمل window.toast. نفس الأسلوب هنا.
  function say(msg) {
    var m = String(msg || '');
    try { if (window.toast) { window.toast(m); return; } } catch (e) {}
    try { alert(m); } catch (e) {}
  }
  async function signedInNow() {
    try {
      var h = await authHdr();
      return !!(h && (h.Authorization || h.authorization));
    } catch (e) { return false; }
  }
  // ---- مشاريع الضيف على الجهاز ---------------------------------------------------------
  // المشاريع كانت بتيجي من السيرفر بس، فالضيف كان ممنوع يعمل مشروع أصلًا. بقت بتتحفظ محليًا
  // زي المحادثات، وأول ما يسجّل دخول بتترفع على حسابه (نفس منطق الدمج).
  var LOCAL_KEY = 'stProj';
  function localAll() { try { var a = JSON.parse(localStorage[LOCAL_KEY] || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function localSet(a) { try { localStorage[LOCAL_KEY] = JSON.stringify((a || []).slice(0, 40)); } catch (e) {} }
  function isLocalId(id) { return String(id).indexOf('local-') === 0; }
  function localId() { return 'local-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  async function pushLocal() {
    var loc = localAll();
    if (!loc.length) return;
    var left = [];
    for (var i = 0; i < loc.length; i++) {
      var p = loc[i], first = (p.files && p.files[0]) || {};
      try {
        var r = await api({ action: 'createCode', lang: p.lang || langOf(p), name: p.name || 'مشروع', file: first.path || byId.python.file, content: first.value || '' });
        if (!r || !r.ok || !r.project || !r.project.id) { left.push(p); continue; }
        if ((p.files || []).length > 1) await api({ action: 'saveFiles', id: r.project.id, files: p.files });
      } catch (e) { left.push(p); }
    }
    localSet(left);
  }

  async function api(payload) {
    try {
      var h = { 'Content-Type': 'application/json' };
      var extra = await authHdr();
      for (var k in extra) h[k] = extra[k];
      var url = window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder';
      var r = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify(payload) });
      var j = await r.json().catch(function () { return {}; });
      return j || {};
    } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }

  function langOf(p) {
    var m = /^code:([a-z]+)/.exec(String((p && p.idea) || ''));
    if (m && byId[m[1]]) return m[1];
    var f = String((p && (p.file || p.main_file)) || '');
    var ext = (f.split('.').pop() || '').toLowerCase();
    return EXT[ext] || 'python';
  }

  function ago(iso) {
    var t = Date.parse(iso || '');
    if (!t) return '';
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'منذ لحظات';
    if (s < 3600) return 'منذ ' + Math.round(s / 60) + ' دقيقة';
    if (s < 86400) return 'منذ ' + Math.round(s / 3600) + ' ساعة';
    return 'منذ ' + Math.round(s / 86400) + ' يوم';
  }

  async function loadProjects(force) {
    if (projects && !force) return projects;
    if (!(await signedInNow())) {
      lastErr = '';
      projects = localAll().filter(function (p) { return String(p.engine) === 'code'; });
      return projects;
    }
    try { await pushLocal(); } catch (e) {}
    var r = await api({ action: 'list' });
    // «مفيش مشاريع» و«مش قادر أجيب المشاريع» حاجتين مختلفين: ما نقولش للمستخدم إنه فاضي
    // وهو أصلاً الطلب فشل (توكن/سيرفر). الحالة الفاضية تظهر بس لما الطلب ينجح فعلاً.
    lastErr = (r && r.ok) ? '' : String((r && (r.error || r.message)) || 'مش قادر أجيب مشاريعك دلوقتي.');
    var rows = (r && r.ok && Array.isArray(r.projects)) ? r.projects : [];
    projects = rows.filter(function (p) { return String(p.engine) === 'code'; });
    return projects;
  }

  function projCard(p) {
    var lang = langOf(p);
    var lg = byId[lang] || byId.python;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-item';
    b.innerHTML = '<span class="ic">' + lg.logo + '</span><span class="tx"><b>' + esc(p.name || lg.name + ' Project') + '</b><i>' + esc(lg.file) + ' · ' + esc(ago(p.updated_at)) + '</i></span>';
    b.onclick = function () { openProject(p.id); };
    return b;
  }

  function emptyBox(msg) {
    var d = document.createElement('div');
    d.className = 'st-empty';
    d.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg><span>' + esc(msg) + '</span>';
    return d;
  }

  function railHTML(active) {
    var items = [
      ['home', 'الرئيسية', '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/>'],
      ['files', 'الملفات', '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/>'],
      ['search', 'بحث', '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>'],
      ['ai', 'مساعد', '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>'],
      ['settings', 'الإعدادات', '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.6v2.3M12 19.1v2.3M4.3 7.6l2 1.2M17.7 15.2l2 1.2M4.3 16.4l2-1.2M17.7 8.8l2-1.2"/>']
    ];
    return items.map(function (it) {
      return '<button type="button" data-nav="' + it[0] + '"' + (it[0] === active ? ' class="on"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + it[2] + '</svg><span>' + it[1] + '</span></button>';
    }).join('');
  }

  function shell(inner, active) {
    return '<div class="st-card">' +
      '<div class="st-head"><button type="button" class="st-burger" data-nav="toggle" aria-label="القائمة"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4.5 12 9 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 7l4.5 5-4.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.6 5.5 10.4 18.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><b>محرر الأكواد</b><span class="sp"></span>' +
      '<button type="button" class="st-burger" data-nav="close" aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="st-body"><div class="st-rail" id="stRail">' + railHTML(active) + '</div><div class="st-main">' + inner + '</div></div></div>';
  }

  async function renderHome() {
    view = 'home';
    root.innerHTML = '<style>' + CSS + '</style>' + shell(
      '<div class="st-hero"><svg class="big" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4.5 12 9 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 7l4.5 5-4.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.6 5.5 10.4 18.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<h1>محرر الأكواد الاحترافي</h1><p>اكتب . شغّل . طوّر</p>' +
      '<button type="button" class="st-new" data-act="new">+ مشروع جديد</button></div>' +
      '<div class="st-sec"><h2>مشاريعك الأخيرة</h2><button type="button" data-act="all">عرض الكل</button></div>' +
      '<div class="st-list" id="stList"></div>', 'home');
    bind();
    var list = $('#stList');
    var rows = await loadProjects(true);
    if (lastErr && !rows.length) { list.appendChild(emptyBox(lastErr)); return; }
    if (!rows.length) { list.appendChild(emptyBox('لسه مفيش مشاريع. ابدأ بمشروع جديد من فوق.')); return; }
    rows.slice(0, 3).forEach(function (p) { list.appendChild(projCard(p)); });
  }

  async function renderFiles() {
    view = 'files';
    root.innerHTML = '<style>' + CSS + '</style>' + shell(
      '<div class="st-ttl"><span>كل المشاريع</span><span class="sp"></span><button type="button" data-act="home">رجوع</button></div>' +
      '<div class="st-list" id="stList"></div>', 'files');
    bind();
    var list = $('#stList');
    var rows = await loadProjects(true);
    if (lastErr && !rows.length) { list.appendChild(emptyBox(lastErr)); return; }
    if (!rows.length) { list.appendChild(emptyBox('مفيش مشاريع محفوظة لسه.')); return; }
    rows.forEach(function (p) { list.appendChild(projCard(p)); });
  }

  async function renderSearch() {
    view = 'search';
    root.innerHTML = '<style>' + CSS + '</style>' + shell(
      '<div class="st-ttl"><span>ابحث في مشاريعك</span><span class="sp"></span><button type="button" data-act="home">رجوع</button></div>' +
      '<input id="stQ" type="search" placeholder="اكتب اسم المشروع…" style="width:100%;box-sizing:border-box;background:#101226;border:1px solid rgba(124,58,237,.25);border-radius:12px;color:#E9EDF2;font:14px system-ui,sans-serif;padding:12px 14px;outline:none">' +
      '<div class="st-list" id="stList"></div>', 'search');
    bind();
    var rows = await loadProjects(true);
    var list = $('#stList'), q = $('#stQ');
    function draw() {
      var t = String(q.value || '').trim().toLowerCase();
      list.innerHTML = '';
      var hits = rows.filter(function (p) { return !t || String(p.name || '').toLowerCase().indexOf(t) >= 0; });
      if (!hits.length) { list.appendChild(emptyBox(t ? 'مفيش مشروع بالاسم ده.' : 'مفيش مشاريع محفوظة لسه.')); return; }
      hits.forEach(function (p) { list.appendChild(projCard(p)); });
    }
    q.oninput = draw;
    draw();
  }

  function renderLangs() {
    view = 'langs';
    root.innerHTML = '<style>' + CSS + '</style>' + shell(
      '<div class="st-ttl"><span>دعم 10 لغات برمجية</span></div>' +
      '<div class="st-grid" id="stGrid">' + L.map(function (l) {
        return '<button type="button" class="st-lang" data-lang="' + l.id + '">' + l.logo + '<span>' + esc(l.name) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="st-foot"><button type="button" id="stPick" data-act="pick" disabled style="opacity:.55">⚙ اختيار اللغة</button></div>', 'home');
    bind();
  }

  async function renderLang(id) {
    var lg = byId[id];
    if (!lg) return renderLangs();
    view = 'lang'; curLang = id;
    root.innerHTML = '<style>' + CSS + '</style>' + shell(
      '<div class="st-ttl"><span>مساحة ' + esc(lg.name) + '</span><span class="sp"></span><button type="button" data-act="langs">تغيير اللغة</button></div>' +
      '<div class="st-lhead">' + lg.logo + '<h2>' + esc(lg.name) + '</h2></div>' +
      '<button type="button" class="st-new" data-act="create" style="align-self:flex-start">+ مشروع جديد في ' + esc(lg.name) + '</button>' +
      '<div class="st-sec"><h2>مشاريع ' + esc(lg.name) + '</h2></div><div class="st-list" id="stList"></div>', 'home');
    bind();
    // الزرار كان بيدّي alert «سجّل الدخول الأول» بعد الضغط، من غير ما الشاشة تقولها قبل كده،
    // و«مفيش مشاريع» كانت بتوحي إن عنده صفر مشاريع مش إن الحفظ محتاج حساب.
    if (!(await signedInNow())) {
      var nb = root.querySelector('[data-act="create"]');
      if (nb) {
        // الضيف بقى يقدر يعمل مشروع محلي، فمفيش داعي نعطّل الزرار — بس نقول له فين بيتحفظ.
        var note = document.createElement('div');
        note.className = 'st-note';
        note.style.cssText = 'margin:8px 0 4px;font-size:13px;line-height:1.7;color:#8E8B9C';
        note.textContent = 'مشاريعك محفوظة على الجهاز — سجّل دخول عشان تفضل معاك.';
        nb.parentNode.insertBefore(note, nb.nextSibling);
        // مدخل الزائر: يفتح المحرر بمسودة محلية على جهازه. الحفظ في الحساب والمساعد بيفضلوا
        // محتاجين دخول، والشريط جوه المحرر بيقول كده بالنص.
        var gb = document.createElement('button');
        gb.type = 'button';
        gb.className = 'st-new';
        gb.setAttribute('data-act', 'guest');
        gb.style.cssText = 'align-self:flex-start;margin-top:10px;background:linear-gradient(135deg,#ffd343,#f0b429);color:#241a00;box-shadow:0 4px 24px rgba(255,211,67,.28)';
        gb.textContent = 'جرّب المحرر من غير حساب';
        // bind() كان اشتغل قبل ما الزرار ده يتولد، فمستنيهوش: الهاندلر بيتعلق هنا مباشرة.
        gb.onclick = function () { openGuestEditor(id); };
        note.parentNode.insertBefore(gb, note.nextSibling);
      }
    }
    var rows = (await loadProjects(true)).filter(function (p) { return langOf(p) === id; });
    var list = $('#stList');
    if (!rows.length) { list.appendChild(emptyBox('مفيش مشاريع ' + lg.name + ' لسه.')); return; }
    rows.forEach(function (p) { list.appendChild(projCard(p)); });
  }

  function bind() {
    root.querySelectorAll('[data-nav]').forEach(function (b) {
      b.onclick = function () {
        var n = b.getAttribute('data-nav');
        if (n === 'toggle') { var r = $('#stRail'); if (r) r.classList.toggle('open'); return; }
        if (n === 'close') return studioClose();
        if (n === 'home') return renderHome();
        if (n === 'files') return renderFiles();
        if (n === 'search') return renderSearch();
        if (n === 'ai') { studioClose(); try { window.showView && window.showView('chat'); } catch (e) {} return; }
        if (n === 'settings') { studioClose(); try { window.showView && window.showView('hub'); } catch (e) {} return; }
      };
    });
    root.querySelectorAll('[data-lang]').forEach(function (b) {
      b.onclick = function () {
        // اختيار مش تنقّل: البطاقة بتتحدد، وزر «اختيار اللغة» هو اللي بيدخل مساحة العمل.
        root.querySelectorAll('.st-lang').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var pick = document.getElementById('stPick');
        if (pick) { pick.disabled = false; pick.style.opacity = '1'; }
      };
    });
    root.querySelectorAll('[data-act]').forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-act');
        if (a === 'new') return renderLangs();
        if (a === 'all') return renderFiles();
        if (a === 'home') return renderHome();
        if (a === 'langs') return renderLangs();
        if (a === 'create') return createProject(curLang || 'python');
        if (a === 'guest') return openGuestEditor(curLang || 'python');
        if (a === 'pick') {
          var sel = root.querySelector('.st-lang.on');
          if (!sel) return;
          return renderLang(sel.getAttribute('data-lang'));
        }
      };
    });
  }

  // وضع الزائر: نفس المحرر الحقيقي، بملف بداية للغة، ومن غير أي حفظ على حساب (مفيش onSave
  // فالمحرر بيحتفظ بمسودة في المتصفح بس). مفيش رفع للسيرفر ولا خلط مع بيانات حساب.
  async function openGuestEditor(langId) {
    var lg = byId[langId] || byId.python;
    // المحرر بيتحمّل عند الطلب؛ لو التحميل لسه شغال بنستنى لحد 4 ثواني بدل ما نقول «جرّب تاني».
    for (var t = 0; t < 20 && !window.editorOpen; t++) {
      if (window.loadEditor) { try { await window.loadEditor(); } catch (e) {} }
      if (window.editorOpen) break;
      await new Promise(function (r) { setTimeout(r, 200); });
    }
    if (!window.editorOpen) { say('المحرر لسه بيحمّل — جرّب تاني بعد لحظة.'); return; }
    try { if (window.editorClose) window.editorClose(); } catch (e) {}
    studioHide();
    try {
      if (!window.__stCloseWrapped && window.editorClose) {
        var orig = window.editorClose;
        window.editorClose = function () {
          var r = orig.apply(this, arguments);
          var el = document.getElementById('stRoot');
          if (el && el.style.display === 'none') el.style.display = 'flex';
          return r;
        };
        window.__stCloseWrapped = 1;
      }
    } catch (e) {}
    await window.editorOpen({
      files: [{ name: lg.file, path: lg.file, value: lg.start }],
      projectName: 'مسودة زائر',
      starter: lg.start,
      guest: true
    });
  }

  async function createProject(langId) {
    if (busy) return;
    busy = true;
    try {
      var lg = byId[langId] || byId.python;
      if (!(await signedInNow())) {
        var rec = { id: localId(), name: lg.name + ' Project', engine: 'code', idea: 'code:' + lg.id, file: lg.file, lang: lg.id, updated_at: new Date().toISOString(), files: [{ path: lg.file, value: lg.start }] };
        var arr = localAll(); arr.unshift(rec); localSet(arr);
        projects = null;
        await openProject(rec.id);
        return;
      }
      var r = await api({ action: 'createCode', lang: lg.id, name: lg.name + ' Project', file: lg.file, content: lg.start });
      if (!r || !r.ok || !r.project || !r.project.id) { say((r && r.error) || 'مش قادر أعمل مشروع دلوقتي'); return; }
      projects = null;
      await openProject(r.project.id);
    } finally { busy = false; }
  }

  async function openProject(id) {
    var lrec = isLocalId(id) ? localAll().filter(function (x) { return x.id === id; })[0] : null;
    var g = lrec ? { ok: true, project: lrec, files: (lrec.files || []).map(function (f) { return { path: f.path }; }) } : await api({ action: 'get', id: id });
    if (!g || !g.ok || !g.project) { say((g && g.error) || 'مش قادر أفتح المشروع'); return; }
    var files = [];
    if (lrec) {
      files = (lrec.files || []).map(function (f) { return { path: f.path, value: f.value || '' }; });
    } else {
      var paths = (g.files || []).filter(function (f) { return !String(f.path).endsWith('/'); }).map(function (f) { return f.path; });
      for (var i = 0; i < paths.length; i++) {
        var c = '';
        try { var rf = await api({ action: 'readFile', id: id, path: paths[i] }); if (rf && rf.ok) c = rf.content || ''; } catch (e) {}
        files.push({ path: paths[i], value: c });
      }
    }
    if (!files.length) files.push({ path: (byId[langOf(g.project)] || byId.python).file, value: '' });
    if (!window.editorOpen && window.loadEditor) { try { await window.loadEditor(); } catch (e) {} }
    if (!window.editorOpen) { say('المحرر مش متحمّل. حدّث الصفحة وجرب.'); return; }
    // محرر قديم مفتوح لازم يتقفل الأول: نسختين في نفس الصفحة بيخلوا #edOut يشاور على واحدة
    // مخفية والنتيجة تروح لها، والمستخدم يشوف «Execution stopped» أو نتيجة فاضية.
    try { if (window.editorClose) window.editorClose(); } catch (e) {}
    studioHide();
    // رجوع من المحرر يرجّع الاستوديو بدل ما يرمي المستخدم على الشاشة الرئيسية.
    try {
      if (!window.__stCloseWrapped && window.editorClose) {
        var orig = window.editorClose;
        window.editorClose = function () {
          var r = orig.apply(this, arguments);
          var el = document.getElementById('stRoot');
          if (el && el.style.display === 'none') el.style.display = 'flex';
          return r;
        };
        window.__stCloseWrapped = 1;
      }
    } catch (e) {}
    window.editorOpen({
      files: files, projectId: String(id), projectName: String(g.project.name || ''),
      onSave: async function (rows) {
        if (isLocalId(id)) {
          var all = localAll(), k = -1;
          for (var z = 0; z < all.length; z++) if (all[z].id === id) k = z;
          // المحرر بيبعت الصفوف بشكل {name|path, content} مش {path, value} — التطبيع ده هو اللي
          // كان بيخلي المحتوى يتحفظ فاضي (undefined) في أول نسخة.
          var norm = (rows || []).map(function (r) { return { path: r.path || r.name || 'main.py', value: (r.content != null ? r.content : r.value) || '' }; });
          if (k >= 0) { all[k].files = norm; all[k].updated_at = new Date().toISOString(); localSet(all); return { ok: true, saved: norm.length }; }
          return { ok: false, error: 'المشروع مش موجود' };
        }
        var r = await api({ action: 'saveFiles', id: id, files: rows });
        if (r && r.ok) return { ok: true, saved: r.saved || rows.length };
        return { ok: false, error: (r && (r.error || r.message)) || 'مش قادر أحفظ' };
      },
      // نفس حماية المحرر الرئيسي من الكتابة فوق تعديل أحدث.
      onRead: async function (path) {
        if (isLocalId(id)) {
          var all2 = localAll().filter(function (x) { return x.id === id; })[0];
          var f2 = all2 && (all2.files || []).filter(function (f) { return f.path === path; })[0];
          return f2 ? String(f2.value || '') : null;
        }
        const r = await api({ action: 'readFile', id: id, path: path });
        return (r && r.ok) ? String(r.content == null ? '' : r.content) : null;
      }
    });
  }

  function studioHide() { if (root) root.style.display = 'none'; }
  function studioClose() { if (root) { root.style.display = 'none'; root.innerHTML = ''; } projects = null; }
  function studioOpen(v) {
    if (!root) {
      root = document.createElement('div');
      root.className = 'st-root';
      root.id = 'stRoot';
      document.body.appendChild(root);
    }
    root.style.display = 'flex';
    if (v === 'langs') return renderLangs();
    return renderHome();
  }
  window.studioOpen = studioOpen;
  window.studioClose = studioClose;
})();
