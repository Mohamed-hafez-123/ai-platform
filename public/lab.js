// Nexora Lab — الهيكل والصفحات اللي فوق محرر الأكواد (المرجع: ملف محمد nexora_lab.html).
// الألوان كلها مأخوذة بالقياس من :root بتاع المرجع، مش بالعين.
// المحرر نفسه هو محررنا الحقيقي: الصفحات دي بتفتحه، ومفيش حاجة من اللي كانت موجودة اتشالت.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  const CSS = `
  /* الدكن: درجتين أغمق من المرجع بأرقام محمد، والنص مرفوع لـ#f2f4ff عشان التباين يفضل عالي. */
  .lx{--bg:#03040a;--bg2:#06070d;--panel:#0a0b14;--panel2:#0d0f1a;--line:#1a1e33;--line2:#232842;
      --txt:#f2f4ff;--mut:#a7aecd;--mut2:#6b7291;--acc:#ffd343;--acc2:#4b8bbe;--user:#5F17F4;
      background:var(--bg);color:var(--txt);border-radius:16px;overflow:hidden;
      font-family:system-ui,-apple-system,'Segoe UI',sans-serif;min-height:100%}
  .lx *{box-sizing:border-box}
  .lxNav{display:flex;gap:6px;overflow-x:auto;padding:8px 10px;background:var(--bg2);border-bottom:1px solid var(--line);scrollbar-width:none}
  .lxNav::-webkit-scrollbar{display:none}
  .lxNav button{flex:0 0 auto;display:flex;align-items:center;gap:6px;background:none;border:1px solid transparent;color:var(--mut);
      font:600 12.5px system-ui;padding:8px 11px;border-radius:11px;cursor:pointer;white-space:nowrap}
  .lxNav button.on{color:var(--txt);background:var(--panel2);border-color:var(--line2)}
  .lxNav .ni{font-size:13px;color:var(--acc)}
  .lxBody{padding:14px 13px 26px}
  .lxHero{background:linear-gradient(180deg,var(--panel),var(--bg2));border:1px solid var(--line);border-radius:18px;padding:16px 15px}
  .lxHero h1{margin:0 0 10px;font-size:23px;line-height:1.35;font-weight:800}
  .lxHero h1 span{color:var(--user)}
  .lxHero p{margin:0;color:var(--mut);font-size:13.5px;line-height:1.95}
  .lxHero b{color:var(--txt)}
  .lxHero .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
  .lxHero .acts .lxBtn{flex:1 1 0;min-width:0;padding:10px 6px;font-size:12.5px;white-space:nowrap}
  .lxBtn{border:0;border-radius:13px;padding:11px 15px;font:700 13px system-ui;cursor:pointer;background:var(--user);color:#fff}
  .lxBtn.ghost{background:var(--panel2);color:var(--txt);border:1px solid var(--line2)}
  .lxBtn.acc{background:var(--acc);color:#0b0d1f}
  .lxStats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}
  .lxStat{background:var(--panel);border:1px solid var(--line);border-radius:15px;padding:12px 10px;text-align:center}
  .lxStat b{display:block;font:800 20px ui-monospace,monospace;color:var(--acc);line-height:1.3}
  .lxStat small{color:var(--mut2);font-size:11.5px}
  .lxSec{display:flex;align-items:center;justify-content:space-between;margin:16px 2px 8px}
  .lxSec h2{margin:0;font-size:15px;font-weight:800}
  .lxSec p{margin:2px 0 0;font-size:11.5px;color:var(--mut2)}
  .lxSec .more{background:none;border:0;color:var(--acc);font:600 12px system-ui;cursor:pointer}
  .lxGrid{display:grid;grid-template-columns:1fr 1fr;gap:9px}
  .lxList{display:flex;flex-direction:column;gap:10px}
  .lxLang .top{margin-bottom:4px}
  .lxLang h3{font-size:15px}
  .lxLang .lacts{display:flex;gap:8px;margin-top:10px}
  .lxLang .lacts .lxBtn{flex:1}
  .lxLang .lacts .lplus{flex:0 0 46px;font-size:16px;padding:8px 0}
  .lxBnav{display:flex;gap:2px;background:var(--bg2);border-top:1px solid var(--line);padding:6px 4px 8px}
  .lxBnav button{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;background:none;border:0;color:var(--mut2);
      font:600 10.5px system-ui;padding:5px 2px;border-radius:10px;cursor:pointer}
  .lxBnav button .ni{font-size:15px}
  .lxBnav button.on{color:var(--acc)}
  .lxCard{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:12px;text-align:start;cursor:pointer;color:var(--txt);font-family:inherit}
  .lxCard:active{border-color:var(--line2)}
  .lxCard .top{display:flex;align-items:center;gap:9px;margin-bottom:7px}
  .lxBadge{width:34px;height:34px;flex:0 0 34px;border-radius:11px;display:grid;place-items:center;font:800 12px ui-monospace,monospace;color:#0b0d1f;background:var(--c,#ffd343)}
  .lxCard h3{margin:0;font-size:13.5px;font-weight:800}
  .lxCard .sub{color:var(--mut2);font-size:11px;margin-top:1px}
  .lxCard .desc{color:var(--mut);font-size:12px;line-height:1.8;margin:6px 0 0}
  .lxCard .meta{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
  .lxChip{font:600 10.5px ui-monospace,monospace;color:var(--mut);border:1px solid var(--line2);border-radius:8px;padding:3px 7px;background:var(--bg2)}
  .lxRow{display:flex;align-items:center;gap:9px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:11px 12px;margin-top:8px}
  .lxRow .ic{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:var(--panel2);color:var(--acc);font-size:14px;flex:0 0 30px}
  .lxRow b{font-size:13px;display:block}
  .lxRow small{color:var(--mut2);font-size:11.5px}
  .lxRow .sp{flex:1}
  .lxRow button{background:var(--panel2);border:1px solid var(--line2);color:var(--txt);border-radius:10px;padding:7px 11px;font:600 11.5px system-ui;cursor:pointer}
  .lxCode{margin:9px 0 0;background:#03040a;border:1px solid var(--line);border-radius:12px;padding:10px;font:11.5px/1.7 ui-monospace,monospace;
      color:#eef0ff;white-space:pre-wrap;word-break:break-word;max-height:150px;overflow:auto;direction:ltr;text-align:left}
  .lxRoad{background:linear-gradient(180deg,#0d0f1a,#0a0b14);border:1px solid #232842;border-radius:16px;padding:12px;margin-top:12px}
  .lxRoad .rh{display:flex;align-items:center;gap:10px}
  .lxRoad .ri{width:32px;height:32px;border-radius:11px;display:grid;place-items:center;background:rgba(255,211,67,.14);font-size:16px}
  .lxRoad .rh b{font-size:13.5px;display:block}
  .lxRoad .rh small{color:var(--mut2);font-size:11.5px}
  .lxRoad .rp{margin-inline-start:auto;font:800 17px ui-monospace,monospace;color:var(--acc)}
  .lxRoad .rbar{height:7px;border-radius:99px;background:#03040a;margin:10px 0 10px;overflow:hidden}
  .lxRoad .rbar i{display:block;height:100%;background:linear-gradient(90deg,#ffd343,#f59e0b);border-radius:99px}
  .lxRoad .lxBtn{width:100%}
  .lxSw{display:flex;gap:9px;margin-top:8px}
  .lxSw button{width:38px;height:38px;border-radius:12px;border:2px solid transparent;cursor:pointer;background:var(--c)}
  .lxSw button.on{border-color:var(--txt)}
  .lxNote{color:var(--mut2);font-size:11.5px;line-height:1.8;margin-top:8px}
  .lxToast{position:sticky;bottom:8px;margin-top:12px;background:var(--panel2);border:1px solid var(--line2);color:var(--txt);
      border-radius:12px;padding:9px 12px;font-size:12px;text-align:center;display:none}
  @media(min-width:760px){.lxGrid{grid-template-columns:repeat(3,1fr)}.lxStats{grid-template-columns:repeat(4,1fr)}}
  `;

  // ألوان اللغات: نفس ألوان المرجع للغات اللي عنده (بايثون/JS/TS/Java/C++)،
  // والباقي بلون اللغة الرسمي — مفيش اسم أو لغة مخترعة.
  const LANGS = [
    { id: 'py', name: 'Python', ar: 'بايثون — ذكاء اصطناعي', badge: 'Py', c: '#ffd343', run: 'python' },
    { id: 'js', name: 'JavaScript', ar: 'جافا سكريبت — ويب', badge: 'JS', c: '#f7df1e', run: 'node' },
    { id: 'ts', name: 'TypeScript', ar: 'تايب سكريبت — أنواع', badge: 'TS', c: '#3178c6', run: 'tsc' },
    { id: 'java', name: 'Java', ar: 'جافا — تطبيقات كبيرة', badge: 'Ja', c: '#f89820', run: 'javac' },
    { id: 'cpp', name: 'C++', ar: 'سي بلس بلس — أداء', badge: 'C+', c: '#659ad2', run: 'g++' },
    { id: 'c', name: 'C', ar: 'سي — أساس الأنظمة', badge: 'C', c: '#a8b9cc', run: 'gcc' },
    { id: 'cs', name: 'C#', ar: 'سي شارب — .NET', badge: 'C#', c: '#9b4f96', run: 'dotnet' },
    { id: 'php', name: 'PHP', ar: 'بي إتش بي — ويب', badge: 'Ph', c: '#777bb4', run: 'php' },
    { id: 'html', name: 'HTML', ar: 'هيكل الصفحة', badge: '<>', c: '#e34f26', run: 'browser' },
    { id: 'css', name: 'CSS', ar: 'تنسيق الصفحة', badge: '{}', c: '#264de4', run: 'browser' },
    { id: 'sql', name: 'SQL', ar: 'استعلامات SQLite', badge: 'SQ', c: '#e38c00', run: 'sqlite' }
  ];

  const EXT_OF = { py: '.py', js: '.js', ts: '.ts', java: '.java', cpp: '.cpp', c: '.c', cs: '.cs', php: '.php', html: '.html', css: '.css', sql: '.sql' };

  const TPLS = [
    { t: 'تحليل أرقام سريع', lang: 'py', d: 'قائمة أرقام ومتوسطها في سطور', code: 'nums = [12, 7, 30, 18]\nprint("المتوسط:", sum(nums) / len(nums))' },
    { t: 'دالة تحويل', lang: 'js', d: 'map وفلترة على مصفوفة', code: 'const items = [1, 2, 3, 4];\nconsole.log(items.map((n) => n * 2).filter((n) => n > 4));' },
    { t: 'صفحة جاهزة', lang: 'html', d: 'صفحة HTML بالعربي RTL', code: '<!doctype html>\n<html lang="ar" dir="rtl">\n<body>\n  <h1>مرحبا</h1>\n</body>\n</html>' },
    { t: 'كارت بتنسيق', lang: 'css', d: 'كارت بحدود وظل', code: '.card {\n  border-radius: 16px;\n  padding: 14px;\n  background: #101228;\n}' },
    { t: 'استعلام جدول', lang: 'sql', d: 'CTE وجمع بسيط', code: "with items(name, qty) as (values ('tea', 2), ('coffee', 3))\nselect name, qty, qty * 10 as total from items;" },
    { t: 'نموذج بأنواع', lang: 'ts', d: 'type وواجهة بيانات', code: 'type User = { id: number; name: string };\nconst u: User = { id: 1, name: "محمد" };\nconsole.log(u);' }
  ];

  // أرقام حقيقية من مخزن المحرر نفسه (مفيش رقم مخترع): المشاريع اللي ليها مسودة محفوظة،
  // ومجموع سطور اللي اتكتب فيها.
  function edStats() {
    let projects = 0, lines = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        if (k.indexOf('ed.auto.') !== 0 || k === 'ed.auto.last') continue;
        projects++;
        let v = null;
        try { v = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { v = null; }
        const tabs = (v && v.tabs) || [];
        tabs.forEach(function (t) {
          const c = String((t && t.content) || '');
          if (c) lines += c.split('\n').length;
        });
      }
    } catch (e) {}
    return { projects: projects, lines: lines };
  }

  // مسار محمد زي ما هو في خطته هو (مش مراحل مخترعة): بايثون ← رياضيات ← ML/DL ← إنجليزي ومشاريع
  // ← منحة. النسبة بتتحسب من علاماته هو، فبتبدأ من اللي هو عليه فعلاً.
  const ROAD = [
    { id: 'py', t: 'خلّص بايثون', d: 'الأساس: المتغيرات، الدوال، الملفات، المشاريع الصغيرة.' },
    { id: 'math', t: 'رياضيات الذكاء الاصطناعي', d: 'جبر خطي، تفاضل، احتمالات وإحصاء.' },
    { id: 'ml', t: 'تعلّم الآلة ← تعلّم عميق', d: 'ML ثم DL ثم NLP/LLMs ورؤية حاسوبية وMLOps.' },
    { id: 'en', t: 'إنجليزي + حل مسائل + مشاريع', d: 'إنجليزي ومشاريع عملية على GitHub وقراءة أوراق بحثية.' },
    { id: 'ms', t: 'منحة ماجستير بره', d: 'الطريق اللي سميته العقبة الحقيقية.' }
  ];
  const roadDone = () => { const v = store.get('lab.road', []); return Array.isArray(v) ? v : []; };
  const roadPct = () => Math.round(roadDone().length / ROAD.length * 100);

  const ACCENTS = [['#5F17F4', 'بنفسجي'], ['#ffd343', 'أصفر'], ['#22c55e', 'أخضر'], ['#38bdf8', 'أزرق'], ['#f472b6', 'وردي']];
  const PAGES = [['home', 'الرئيسية', '⌂'], ['languages', 'اللغات', '</>'], ['projects', 'مشاريعي', '▦'], ['templates', 'القوالب', '✦'], ['settings', 'إعداداتي', '⚙'], ['road', 'مساري', '🐍']];

  let page = 'home';

  const openEditor = () => { if (window.openCodeEditor) window.openCodeEditor(); };

  function greet() {
    const h = new Date().getHours();
    if (h < 12) return 'صباح الخير';
    if (h < 18) return 'مساء الخير';
    return 'مساء الخير';
  }

  function roadCard() {
    const done = roadDone();
    const pct = roadPct();
    const next = ROAD.filter((r) => done.indexOf(r.id) < 0)[0];
    return '<div class="lxRoad"><div class="rh"><span class="ri">🐍</span><div><b>مسار البشمهندس</b>' +
      '<small>' + (next ? 'المرحلة اللي بعدها: ' + esc(next.t) : 'خلّصت المراحل كلها') + '</small></div>' +
      '<span class="rp">' + pct + '%</span></div>' +
      '<div class="rbar"><i style="width:' + pct + '%"></i></div>' +
      '<button class="lxBtn ghost" data-go="road">افتح مسار البشمهندس</button></div>';
  }

  function homeHTML() {
    const st = edStats();
    return '<div class="lxHero"><h1>' + greet() + ' <span>محمد</span> 👋</h1>' +
      '<p>دي <b>Nexora Lab الخاصة بيك انت بس</b> — مساحتك الشخصية للبرمجة والذكاء الاصطناعي. ' +
      'كل مشروع هنا مشروعك، وكل سطر كود بيقربك خطوة من هدفك: <b>مهندس وباحث ذكاء اصطناعي</b>. ' +
      'اختر لغتك، افتح مشروعك، واضغط تشغيل… وخلّي النتيجة تتكلم.</p>' +
      '<div class="acts"><button class="lxBtn acc" data-act="editor">＋ مشروع</button>' +
      '<button class="lxBtn ghost" data-go="languages">&lt;/&gt; لغات</button>' +
      '<button class="lxBtn ghost" data-go="projects">▦ مشاريعي</button></div></div>' +
      roadCard() +
      '<div class="lxStats">' +
      '<div class="lxStat"><b>' + st.projects + '</b><small>مشروع بتاعك</small></div>' +
      '<div class="lxStat"><b>' + st.lines + '</b><small>سطر كود كتبته</small></div>' +
      '<div class="lxStat"><b>' + LANGS.length + '</b><small>لغة في مساحتك</small></div>' +
      '<div class="lxStat"><b>' + roadDone().length + '/' + ROAD.length + '</b><small>مرحلة في مسارك</small></div></div>' +
      '<div class="lxSec"><div><h2>ابدأ بسرعة</h2><p>أقصر طريق لشغلك</p></div></div>' +
      '<div class="lxGrid">' +
      '<button class="lxCard" data-act="editor"><div class="top"><span class="lxBadge" style="--c:#5F17F4">＋</span><div><h3>مشروع جديد</h3><div class="sub">افتح المحرر على ملف فاضي</div></div></div></button>' +
      '<button class="lxCard" data-go="languages"><div class="top"><span class="lxBadge" style="--c:#ffd343">&lt;/&gt;</span><div><h3>اللغات</h3><div class="sub">' + LANGS.length + ' لغة متاحة</div></div></div></button>' +
      '<button class="lxCard" data-go="templates"><div class="top"><span class="lxBadge" style="--c:#22c55e">✦</span><div><h3>قوالب جاهزة</h3><div class="sub">ابدأ من مثال</div></div></div></button>' +
      '</div>' +
      '<div class="lxSec"><div><h2>قوالب مقترحة ليك</h2><p>اختيارية — لو عايز تبدأ من مثال بدل الصفحة الفاضية</p></div><button class="more" data-go="templates">كل القوالب ←</button></div>' +
      '<div class="lxGrid">' + TPLS.slice(0, 3).map(tplCard).join('') + '</div>';
  }

  function tplCard(t) {
    const L = LANGS.filter((x) => x.id === t.lang)[0] || { c: '#ffd343', badge: '?' };
    return '<div class="lxCard" style="cursor:default"><div class="top"><span class="lxBadge" style="--c:' + L.c + '">' + esc(L.badge) + '</span>' +
      '<div><h3>' + esc(t.t) + '</h3><div class="sub">' + esc(t.d) + '</div></div></div>' +
      '<pre class="lxCode">' + esc(t.code) + '</pre>' +
      '<div class="meta"><button class="lxBtn ghost" data-copy="' + esc(t.code) + '" style="padding:7px 11px;font-size:11.5px">انسخ الكود</button>' +
      '<button class="lxBtn ghost" data-act="editor" style="padding:7px 11px;font-size:11.5px">افتح المحرر</button></div></div>';
  }

  function languagesHTML() {
    return '<div class="lxHero" style="padding:14px"><h1 style="font-size:19px">اختر لغتك</h1>' +
      '<p>' + LANGS.length + ' لغة جوه محررنا، كل واحدة بلونها. اضغط على أي لغة تفتح المحرر وتكتب بيها على طول.</p></div>' +
      '<div class="lxList" style="margin-top:12px">' + LANGS.map((L) =>
        '<article class="lxCard lxLang" style="--c:' + L.c + '">' +
        '<div class="top"><span class="lxBadge" style="--c:' + L.c + '">' + esc(L.badge) + '</span>' +
        '<div><h3>' + esc(L.name) + '</h3><div class="sub">' + esc(L.ar) + ' · <span dir="ltr">' + esc(L.run) + '</span></div></div></div>' +
        '<div class="meta"><span class="lxChip" dir="ltr">' + esc(EXT_OF[L.id] || '') + '</span></div>' +
        '<div class="lacts"><button class="lxBtn ghost" data-act="editor" data-lang="' + L.id + '">اكتب بـ ' + esc(L.name) + '</button>' +
        '<button class="lxBtn ghost lplus" data-act="editor" data-lang="' + L.id + '" aria-label="مشروع جديد بـ ' + esc(L.name) + '">＋</button></div></article>').join('') + '</div>';
  }

  function projectsHTML() {
    return '<div class="lxHero" style="padding:14px"><h1 style="font-size:19px">مشاريعي</h1>' +
      '<p>مشاريعك المحفوظة (بالملفات والإصدارات والمهام) بتفتح من شاشة مشاريعي في التطبيق — نفس المخزن، مفيش نسخة تانية.</p>' +
      '<div class="acts"><button class="lxBtn acc" data-act="projrow">افتح مشاريعي</button>' +
      '<button class="lxBtn ghost" data-act="editor">افتح المحرر</button></div></div>' +
      '<div class="lxNote">المحرر بيفتح آخر مشروع كنت شغال عليه، وملفات كل مشروع بتتحفظ لوحدها.</div>';
  }

  function templatesHTML() {
    return '<div class="lxHero" style="padding:14px"><h1 style="font-size:19px">القوالب</h1>' +
      '<p>ستة قوالب صغيرة تنقلك من صفحة فاضية لكود شغال. انسخ الكود أو افتح المحرر وابدأ منه.</p></div>' +
      '<div class="lxList" style="margin-top:12px">' + TPLS.map(tplCard).join('') + '</div>';
  }

  function roadHTML() {
    const done = roadDone();
    const pct = roadPct();
    return '<div class="lxHero" style="padding:14px"><h1 style="font-size:19px">مسار البشمهندس</h1>' +
      '<p>مراحلك زي ما إنت كتبتها: بايثون ← رياضيات ← تعلّم الآلة والتعلّم العميق ← إنجليزي ومشاريع ← منحة ماجستير. ' +
      'علّم على أي مرحلة خلّصتها والنسبة بتتحسب منها على طول.</p></div>' +
      '<div class="lxRoad" style="margin-top:12px"><div class="rh"><span class="ri">🐍</span><div><b>التقدّم</b>' +
      '<small>' + done.length + ' من ' + ROAD.length + ' مراحل</small></div><span class="rp">' + pct + '%</span></div>' +
      '<div class="rbar"><i style="width:' + pct + '%"></i></div></div>' +
      '<div class="lxList" style="margin-top:12px">' + ROAD.map((r, i) => {
        const on = done.indexOf(r.id) >= 0;
        return '<div class="lxCard" style="cursor:default"><div class="top"><span class="lxBadge" style="--c:' + (on ? '#22c55e' : '#ffd343') + '">' + (i + 1) + '</span>' +
          '<div><h3>' + esc(r.t) + '</h3><div class="sub">' + esc(r.d) + '</div></div></div>' +
          '<div class="lacts"><button class="lxBtn ' + (on ? 'acc' : 'ghost') + '" data-road="' + r.id + '">' + (on ? '✓ خلّصتها' : 'علّم إنها خلصت') + '</button></div></div>';
      }).join('') + '</div>';
  }

  function settingsHTML() {
    const cur = store.get('lab.accent', '#5F17F4');
    return '<div class="lxHero" style="padding:14px"><h1 style="font-size:19px">إعداداتي</h1>' +
      '<p>لون مساحتك بيغيّر أزرار المختبر وعلامته على طول، وبيتحفظ لجهازك.</p></div>' +
      '<div class="lxSec"><div><h2>لون مساحتك</h2><p>البنفسجي هو الافتراضي</p></div></div>' +
      '<div class="lxSw">' + ACCENTS.map((a) => '<button data-accent="' + a[0] + '" class="' + (a[0] === cur ? 'on' : '') + '" style="--c:' + a[0] + '" aria-label="' + a[1] + '"></button>').join('') + '</div>' +
      '<div class="lxSec"><div><h2>المحرر</h2><p>إعدادات المحرر نفسه</p></div></div>' +
      '<div class="lxRow"><span class="ic">⌨</span><span><b>حجم الخط والأرقام والالتفاف</b><small>بتتظبط من جوه المحرر، في زرار الإعدادات في شريطه</small></span><span class="sp"></span>' +
      '<button data-act="editor">افتح المحرر</button></div>' +
      '<div class="lxNote">مفيش إعداد هنا بيعمل حاجة وهمية: كل زرار في الصفحة دي بينفّذ حاجة فعلية.</div>';
  }

  const RENDER = { home: homeHTML, languages: languagesHTML, projects: projectsHTML, templates: templatesHTML, settings: settingsHTML, road: roadHTML };

  function body() {
    return '<style>' + CSS + '</style><div class="lx" id="lxRoot">' +
      '<div class="lxNav" id="lxNav">' + PAGES.map((p) => '<button data-go="' + p[0] + '" class="' + (p[0] === 'home' ? 'on' : '') + '"><span class="ni">' + p[2] + '</span>' + p[1] + '</button>').join('') + '</div>' +
      '<div class="lxBody" id="lxBody">' + homeHTML() + '</div>' +
      '<div class="lxToast" id="lxToast"></div>' +
      '<div class="lxBnav" id="lxBnav">' + PAGES.map((p) => '<button data-go="' + p[0] + '" class="' + (p[0] === 'home' ? 'on' : '') + '"><span class="ni">' + p[2] + '</span>' + p[1] + '</button>').join('') + '</div></div>';
  }

  function bind() {
    const root = $('#lxRoot');
    if (!root) return;
    const accent = store.get('lab.accent', '#5F17F4');
    root.style.setProperty('--user', accent);
    const toast = (m) => {
      const t = $('#lxToast'); if (!t) return;
      t.textContent = m; t.style.display = 'block';
      clearTimeout(toast._t); toast._t = setTimeout(() => { t.style.display = 'none'; }, 2200);
    };
    const show = (id) => {
      page = id;
      const b = $('#lxBody'); if (b) b.innerHTML = (RENDER[id] || homeHTML)();
      $$('#lxNav button, #lxBnav button').forEach((x) => x.classList.toggle('on', x.getAttribute('data-go') === id));
      if (b) b.scrollIntoView({ block: 'start' });
    };
    root.addEventListener('click', function (e) {
      const t = e.target.closest ? e.target.closest('[data-go],[data-act],[data-copy],[data-accent]') : null;
      if (!t || !root.contains(t)) return;
      const go = t.getAttribute('data-go');
      if (go) { show(go); return; }
      const act = t.getAttribute('data-act');
      if (act === 'editor') { openEditor(); return; }
      if (act === 'projrow') {
        const row = document.getElementById('drProj');
        if (row) { row.click(); return; }
        if (window.openProjects) { window.openProjects(); return; }
        toast('مشاريعي موجودة في الدُرج — افتحها من هناك.');
        return;
      }
      const cp = t.getAttribute('data-copy');
      if (cp) {
        const done = () => toast('الكود اتنسخ.');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cp).then(done, () => toast('مش قادر أنسخ — حدّد الكود وانسخه بإيدك.'));
        else toast('مش قادر أنسخ — حدّد الكود وانسخه بإيدك.');
        return;
      }
      const rd = t.getAttribute('data-road');
      if (rd) {
        let done = roadDone().slice();
        const i = done.indexOf(rd);
        if (i >= 0) done.splice(i, 1); else done.push(rd);
        store.set('lab.road', done);
        show(page);
        return;
      }
      const ac = t.getAttribute('data-accent');
      if (ac) {
        store.set('lab.accent', ac);
        root.style.setProperty('--user', ac);
        $$('#lxRoot [data-accent]').forEach((x) => x.classList.toggle('on', x.getAttribute('data-accent') === ac));
        toast('لون مساحتك بقى ' + ac);
      }
    });
  }

  if (window.registerTool) window.registerTool('lab', 'Nexora Lab', 'code', { body: body, bind: bind });
  window.openLab = function () { if (window.openToolSafe) window.openToolSafe('lab'); };
})();
