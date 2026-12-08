// محرر الأكواد الجديد — تصميم مطابق للمرجع: هيدر كحلي #172C3F، تبويبات بخط أصفر، محرر أسود #040404،
// أرقام أسطر رمادية، تلوين (كلمات مفتاحية أزرق، نصوص وكومنت أخضر، أسماء أبيض)، زرار تشغيل أصفر دائري،
// شريط ملحقات سفلي (Tab : ; ' # ( ))، وكونسول أسود بهيدر كحلي.
// كل التلوين والتشغيل في المتصفح: مفيش دالة سيرفر جديدة ومفيش تنفيذ كود على السيرفر.
(function () {
  'use strict';

  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/';
  const MODES = {
    py: ['python/python', 'python'],
    js: ['javascript/javascript', 'javascript'],
    ts: ['javascript/javascript', 'text/typescript'],
    cpp: ['clike/clike', 'text/x-c++src'],
    java: ['clike/clike', 'text/x-java'],
    c: ['clike/clike', 'text/x-csrc'],
    cs: ['clike/clike', 'text/x-csharp'],
    php: ['php/php', 'application/x-httpd-php'],
    html: ['xml/xml', 'htmlmixed'],
    css: ['css/css', 'css'],
    sql: ['sql/sql', 'text/x-sql'],
  };
  const EXT = { py: '.py', js: '.js', ts: '.ts', cpp: '.cpp', java: '.java', c: '.c', cs: '.cs', php: '.php', html: '.html', css: '.css', sql: '.sql' };
  const NAMES = {
    py: 'Python', js: 'JavaScript', ts: 'TypeScript', cpp: 'C++', java: 'Java', c: 'C', cs: 'C#', php: 'PHP', html: 'HTML', css: 'CSS', sql: 'SQL · SQLite',
  };
  const TEMPLATE = {
    py: 'print("أهلاً! اكتب كودك هنا.")\n',
    js: 'const items = [1, 2, 3];\nconsole.log(items.map((n) => n * 2));\n',
    cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "hello" << endl;\n    return 0;\n}\n',
    java: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("hello");\n    }\n}\n',
    c: '#include <stdio.h>\n\nint main(void) {\n    printf("hello\\n");\n    return 0;\n}\n',
    cs: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("hello");\n    }\n}\n',
    php: '<?php\n$name = "world";\necho "hello $name";\n',
    html: '<!doctype html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>صفحة</title></head>\n<body>\n  <h1>مرحبا</h1>\n</body>\n</html>\n',
    css: ':root { --brand: #172C3F; }\nbody { background: #040404; color: #D4D4D4; }\n',
    sql: 'select id, name from users where id = 1;\n',
    ts: 'const nums: number[] = [1, 2, 3];\nconst doubled: number[] = nums.map((n: number) => n * 2);\nconsole.log(doubled);\n',
  };
  const langOf = (path) => {
    const p = String(path || '').toLowerCase();
    if (/\.py$/.test(p)) return 'py';
    if (/\.(ts|tsx)$/.test(p)) return 'ts';
    if (/\.(js|mjs|cjs|jsx)$/.test(p)) return 'js';
    if (/\.(cpp|cc|cxx|hpp)$/.test(p)) return 'cpp';
    if (/\.java$/.test(p)) return 'java';
    if (/\.(c|h)$/.test(p)) return 'c';
    if (/\.cs$/.test(p)) return 'cs';
    if (/\.php$/.test(p)) return 'php';
    if (/\.(html|htm)$/.test(p)) return 'html';
    if (/\.css$/.test(p)) return 'css';
    if (/\.sql$/.test(p)) return 'sql';
    return 'js';
  };

  // لوحة الرموز: مفاتيح سريعة على الشريط السفلي + رموز جاهزة لكل لغة.
  // دي إدخال كود مش «إكمال ذكي»: الإكمال الدلالي الحقيقي موجود لـJavaScript وTypeScript بس.
  const KEYS = {
    py: ['Tab', ':', '(', ')', '"', '#'],
    js: ['Tab', '(', ')', '{', '}', ';'],
    ts: ['Tab', '(', ')', '{', '}', ';'],
    c: ['Tab', '(', ')', '{', '}', ';'],
    cpp: ['Tab', '(', ')', '{', '}', ';'],
    java: ['Tab', '(', ')', '{', '}', ';'],
    cs: ['Tab', '(', ')', '{', '}', ';'],
    php: ['Tab', '$', '(', ')', ';', "'"],
    html: ['Tab', '<', '>', '/', '"', '='],
    css: ['Tab', '{', '}', ':', ';', '#'],
    sql: ['Tab', '(', ')', ';', "'", '*'],
  };
  const SYMBOLS = {
    py: [['def', 'def name():\n    '], ['class', 'class Name:\n    '], ['for', 'for i in range(10):\n    '], ['if', 'if cond:\n    '], ['print', 'print()'], ['input', 'input()'], ['import', 'import ']],
    js: [['const', 'const x = 0;'], ['function', 'function name() {\n  \n}'], ['=>', 'const f = (x) => x;'], ['if', 'if (cond) {\n  \n}'], ['for', 'for (let i = 0; i < 10; i++) {\n  \n}'], ['log', 'console.log()'], ['try', 'try {\n  \n} catch (e) {\n  \n}']],
    ts: [['const', 'const x: number = 0;'], ['function', 'function name(x: number): number {\n  \n}'], ['type', 'type Name = { id: number };'], ['interface', 'interface Name {\n  id: number;\n}'], ['=>', 'const f = (x: number): number => x;'], ['log', 'console.log()']],
    c: [['include', '#include <stdio.h>\n'], ['main', 'int main(void) {\n    \n    return 0;\n}'], ['printf', 'printf("%d\\n", 0);'], ['for', 'for (int i = 0; i < 10; i++) {\n    \n}'], ['if', 'if (cond) {\n    \n}']],
    cpp: [['include', '#include <iostream>\nusing namespace std;\n'], ['main', 'int main() {\n    \n    return 0;\n}'], ['cout', 'cout << "" << endl;'], ['for', 'for (int i = 0; i < 10; i++) {\n    \n}'], ['vector', 'vector<int> v;']],
    java: [['main', 'public static void main(String[] args) {\n    \n}'], ['print', 'System.out.println("");'], ['for', 'for (int i = 0; i < 10; i++) {\n    \n}'], ['if', 'if (cond) {\n    \n}'], ['class', 'class Name {\n    \n}']],
    cs: [['using', 'using System;\n'], ['main', 'static void Main() {\n    \n}'], ['print', 'Console.WriteLine("");'], ['for', 'for (int i = 0; i < 10; i++) {\n    \n}'], ['class', 'class Name {\n    \n}']],
    php: [['open', '<?php\n'], ['echo', 'echo "";'], ['function', 'function name() {\n    \n}'], ['foreach', 'foreach ($items as $item) {\n    \n}'], ['if', 'if (cond) {\n    \n}']],
    html: [['div', '<div></div>'], ['h1', '<h1></h1>'], ['p', '<p></p>'], ['a', '<a href="#"></a>'], ['img', '<img src="" alt="">'], ['script', '<script></script>']],
    css: [['class', '.name {\n  \n}'], ['flex', 'display: flex;\n  gap: 8px;'], ['grid', 'display: grid;\n  gap: 8px;'], ['media', '@media (max-width: 600px) {\n  \n}'], ['hover', ':hover {\n  \n}']],
    sql: [['select', 'select * from table_name;'], ['create', 'create table name (id integer primary key, name text);'], ['insert', "insert into name (name) values ('x');"], ['update', "update name set name = 'y' where id = 1;"], ['join', 'select * from a join b on a.id = b.a_id;']],
  };

  // ---- styles: الألوان مأخوذة بالبكسل من الصور المرجعية ----
  const CSS = `
  .ed-root{position:fixed;inset:0;z-index:60;background:#040404;display:flex;flex-direction:column;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#E9EDF2}
  .ed-top{display:flex;align-items:center;gap:12px;background:#172C3F;padding:8px 12px;min-height:58px;box-sizing:border-box}
  .ed-top .ed-ic{background:none;border:0;color:#E8EEF4;font-size:20px;line-height:1;padding:4px 6px;cursor:pointer}
  .ed-name{flex:1;font-weight:700;font-size:17px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:system-ui,sans-serif}
  .ed-tabs{display:flex;overflow-x:auto;background:#172C3F;border-top:1px solid rgba(255,255,255,.06);scrollbar-width:none}
  .ed-tabs::-webkit-scrollbar{display:none}
  .ed-tab{flex:0 0 auto;padding:2px 14px 1px;font-size:11px;color:#B7C1CB;background:none;border:0;border-bottom:1.5px solid transparent;white-space:nowrap;font-family:system-ui,sans-serif}
  .ed-tab.on{color:#fff;border-bottom-color:#FFDC68}
  .ed-body{flex:1;display:flex;min-height:0;position:relative;background:#040404}
  .ed-main{flex:1;min-width:0;display:flex;flex-direction:column}
  .ed-side{display:none;width:220px;border-left:1px solid #14181d;overflow:auto;background:#0a0a0a}
  .ed-root.wide .ed-side.on{display:block}
  .ed-root.wide .ed-main{width:50%}
  .ed-root.wide .ed-preview{display:flex;flex:1;min-width:0}
  .ed-preview{display:none;flex-direction:column;border-left:1px solid #14181d;background:#000}
  .ed-preview iframe{flex:1;border:0;background:#fff;width:100%}
  .ed-prev-h{background:#172C3F;color:#fff;font-size:12px;padding:6px 10px;font-family:system-ui,sans-serif}
  .ed-run{position:absolute;right:24.5px;bottom:0px;width:52px;height:52px;border-radius:50%;background:#FFDC68;border:0;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.5);z-index:5;cursor:pointer}
  .ed-run:active{transform:scale(.96)}
  .ed-run i{width:0;height:0;border-left:16px solid #10161d;border-top:10px solid transparent;border-bottom:10px solid transparent;margin-left:4px;display:block}
  .ed-tree-f,.ed-tree-i{font:12px system-ui,sans-serif;color:#cfd8e0;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ed-tree-f{color:#9fb0c0}
  .ed-tree-f:active,.ed-tree-i:active{background:rgba(255,255,255,.07)}
  .ed-side button{width:100%;text-align:right;background:none;border:0;color:#cfd8e0;font:12px system-ui,sans-serif;padding:6px 8px;cursor:pointer}
  .ed-side button.on{color:#FFDC68}
  .ed-keys{display:flex;background:#172C3F;border-top:1px solid rgba(255,255,255,.08)}
  .ed-keys button{flex:1;background:none;border:0;border-right:1px solid rgba(255,255,255,.14);color:#EAF1F7;font-size:13px;padding:8.75px 0;font-family:ui-monospace,monospace;cursor:pointer}
  .ed-keys button:last-child{border-right:0}
  .ed-console{position:absolute;inset:0;background:#000;display:none;flex-direction:column;z-index:6}
  .ed-console.on{display:flex}
  /* على الموبايل الكونسول كان بيغطي الكود كله ويفضل أسود فاضي. بقى تحت في نص الشاشة
     والكود باين فوقه، وشريط المفاتيح فضل مكانه. */
  @media (max-width:719px){
    /* الموبايل: الكود في صفحة والنتيجة في صفحة تانية، والتبديل بزرار «النتيجة» و«←». */
    .ed-console{inset:0;height:auto;border-top:0}
    .ed-root.wide .ed-body{flex-direction:column}
    .ed-root.wide .ed-main{width:auto;flex:1 1 55%}
    .ed-root.wide .ed-preview{flex:1 1 45%;border-left:0;border-top:1px solid #14181d}
    /* صفحة النتيجة مالها علاقة بشريط مفاتيح الكود ولا بتبويباته: كانوا بيفضلوا ظاهرين تحتها. */
    .ed-root:has(.ed-console.on) .ed-keys,
    .ed-root:has(.ed-console.on) .ed-tabs{display:none}
  }
  .ed-con-h{display:flex;align-items:center;gap:12px;background:#172C3F;padding:10px 12px;min-height:52px;box-sizing:border-box}
  .ed-con-h .ed-ic{background:none;border:0;color:#E8EEF4;font-size:18px;cursor:pointer}
  .ed-top .ed-ic svg,.ed-con-h .ed-ic svg{width:19px;height:19px;display:block;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  .ed-con-h b{margin-left:auto;color:#fff;font-size:13px;letter-spacing:.5px;font-family:system-ui,sans-serif}
  .ed-con-out{flex:1;overflow:auto;padding:10px 12px;color:#fff;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
  .ed-con-out .err{color:#ff8f8f}
  .ed-con-out .note{color:#FFDC68}
  /* رد عربي جواه أسماء وكود إنجليزي: كل سطر ياخد اتجاهه من أول حرف فيه، فالسطر العربي
     يتقرا صح من اليمين والكود يفضل من الشمال بدل ما الكلمتين يتلخبطوا في بعض. */
  .ed-con-out>div{unicode-bidi:plaintext;text-align:start}
  .ed-menu{position:absolute;right:10px;top:56px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:10px;padding:6px;z-index:9;display:none;min-width:190px}
  .ed-menu.on{display:block}
  .ed-menu button{display:block;width:100%;text-align:right;background:none;border:0;color:#EAF1F7;padding:9px 10px;border-radius:8px;font-size:13px;font-family:system-ui,sans-serif;cursor:pointer}
  .ed-menu button:hover{background:#263a4a}
  /* CodeMirror theme */
  .CodeMirror pre.CodeMirror-line,.CodeMirror pre.CodeMirror-line-like{white-space:pre-wrap;word-break:break-all;padding-right:23px}
  .CodeMirror{height:100%;background:#040404;color:#E9EDF2;font-family:Roboto,'Roboto Mono',system-ui,-apple-system,'Segoe UI',sans-serif;font-weight:400;font-size:15px;line-height:17.7px;letter-spacing:0}
  .CodeMirror-gutters{background:#040404;border-right:1px solid #171717;min-width:43px}
  .CodeMirror-linenumber{color:#9AA7B4;min-width:38px;padding:0 5px 0 3px;text-align:right;font-size:15px}
  .CodeMirror-cursor{border-left:2px solid #fff}
  .CodeMirror-selected{background:#264f78 !important}
  .ed-root .CodeMirror .cm-keyword,.ed-root .CodeMirror .cm-operator.cm-keyword{color:#6FB3F2}
  .ed-root .CodeMirror .cm-string,.ed-root .CodeMirror .cm-string-2{color:#A9D98C}
  .ed-root .CodeMirror .cm-comment,.ed-root .CodeMirror .cm-quote{color:#85B57A}
  .ed-root .CodeMirror .cm-number,.ed-root .CodeMirror .cm-atom{color:#C6DFB6}
  .ed-root .CodeMirror .cm-def{color:#E8DFA8}
  .ed-root .CodeMirror .cm-variable,.ed-root .CodeMirror .cm-variable-2,.ed-root .CodeMirror .cm-variable-3,.ed-root .CodeMirror .cm-property,.ed-root .CodeMirror .cm-attribute,.ed-root .CodeMirror .cm-builtin,.ed-root .CodeMirror .cm-tag,.ed-root .CodeMirror .cm-operator{color:#E9EDF2}
  .ed-root .CodeMirror .cm-meta{color:#6A9955}
  .ed-root .CodeMirror .cm-error{color:#ff8f8f;border-bottom:1px dotted #ff8f8f}
  .ed-root .CodeMirror .CodeMirror-activeline-background{background:rgba(255,255,255,.035)}
  .ed-root .CodeMirror .CodeMirror-linebackground{background:transparent}
  .ed-root .CodeMirror .cm-header,.ed-root .CodeMirror .cm-link{color:#FFDC68}
  .CodeMirror-matchingbracket{color:#FFDC68 !important;border-bottom:1px solid #FFDC68}
  .CodeMirror-hints{background:#1d2b36;border:1px solid #2b3d4d;color:#EAF1F7;font-family:ui-monospace,monospace}
  .CodeMirror-hint-active{background:#264f78}
  .ed-find{display:none;gap:6px;align-items:center;background:#1d2b36;border-top:1px solid #2b3d4d;padding:6px 8px}
  .ed-find input{flex:1;min-width:0;background:#0f1720;border:1px solid #2b3d4d;border-radius:7px;color:#EAF1F7;padding:6px 8px;font-family:ui-monospace,monospace;font-size:13px}
  .ed-find button{background:#264f78;border:0;color:#fff;border-radius:7px;padding:6px 9px;font-size:12px;font-family:system-ui,sans-serif;cursor:pointer}
  .ed-find button[data-f="x"]{background:#2b3d4d}
  .ed-resize{display:none;width:8px;background:#172C3F;cursor:col-resize}
  .ed-root.wide .ed-resize{display:block}
  .ed-side button{display:block;width:100%;text-align:right;background:none;border:0;color:#cfd8e0;padding:9px 10px;font-size:13px;font-family:system-ui,sans-serif;cursor:pointer;border-bottom:1px solid #14181d}
  .ed-side button.on{color:#FFDC68}
  `;

  let cmLoaded = null;
  window.__edLoad = function () { return loadCM(); };
  function loadCM() {
    if (cmLoaded) return cmLoaded;
    cmLoaded = new Promise(function (resolve) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = CDN + 'codemirror.min.css';
      document.head.appendChild(css);
      const s = document.createElement('script');
      s.src = CDN + 'codemirror.min.js';
      s.onload = function () {
        const addons = [
          'addon/edit/closebrackets.min.js', 'addon/edit/matchbrackets.min.js',
          'addon/hint/show-hint.min.js', 'addon/hint/javascript-hint.min.js', 'addon/search/searchcursor.min.js',
          'addon/dialog/dialog.min.js', 'addon/selection/active-line.min.js',
        ];
        const link2 = document.createElement('link');
        link2.rel = 'stylesheet';
        link2.href = CDN + 'addon/hint/show-hint.min.css';
        document.head.appendChild(link2);
        let left = addons.length;
        addons.forEach(function (a) {
          const sc = document.createElement('script');
          sc.src = CDN + a;
          sc.onload = sc.onerror = function () { if (--left === 0) resolve(true); };
          document.head.appendChild(sc);
        });
        if (!addons.length) resolve(true);
      };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    return cmLoaded;
  }
  const loadedModes = {};
  function loadMode(lang) {
    const m = MODES[lang] || MODES.js;
    if (loadedModes[lang] || !m) return Promise.resolve();
    loadedModes[lang] = true;
    return new Promise(function (res) {
      const sc = document.createElement('script');
      sc.src = CDN + 'mode/' + m[0] + '.min.js';
      sc.onload = sc.onerror = function () { res(); };
      document.head.appendChild(sc);
    });
  }

  // تشغيل JS في iframe معزول، والتقاط console عبر postMessage
  function runJs(code, out) {
    // ممنوع نفضّي الناتج هنا: اللي بينادي (زرار التشغيل أو runTs) بيفضّي قبلها،
    // والتفريغ هنا كان بيمسح سطر «اتترجم لـJavaScript» قبل ما المستخدم يشوفه.
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.style.display = 'none';
    document.body.appendChild(frame);
    const id = 'r' + Math.random().toString(36).slice(2);
    const safe = String(code).replace(/<\/script/gi, '<\\/script');
    const html = '<!doctype html><meta charset="utf-8"><script>' +
      'var send=function(k,a){try{parent.postMessage({ed:' + JSON.stringify(id) + ',k:k,t:Array.prototype.map.call(a,function(x){try{return (typeof x==="object"&&x!==null)?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ")}, "*")}catch(e){}};' +
      'console.log=function(){send("log",arguments)};console.error=function(){send("error",arguments)};console.warn=console.log;console.info=console.log;' +
      'window.onerror=function(m){send("error",[m])};' +
      'try{' + safe + '}catch(e){send("error",[e && e.message ? e.message : String(e)])}' +
      '<\/script>';
    frame.srcdoc = html;
    function onMsg(ev) {
      if (!ev.data || ev.data.ed !== id) return;
      const d = document.createElement('div');
      if (ev.data.k === 'error') d.className = 'err';
      d.textContent = (ev.data.k === 'error' ? '✖ ' : '') + ev.data.t;
      out.appendChild(d);
    }
    window.addEventListener('message', onMsg);
    setTimeout(function () { window.removeEventListener('message', onMsg); try { frame.remove(); } catch (e) {} }, 12000);
  }

  function jsSyntaxError(code) {
    try { new Function(code); return null; } catch (e) { return e && e.message ? e.message : String(e); }
  }
  function bracketHint(code) {
    const pairs = { ')': '(', ']': '[', '}': '{' };
    const st = [];
    for (let i = 0; i < code.length; i++) {
      const c = code[i];
      if (c === '(' || c === '[' || c === '{') st.push(c);
      else if (pairs[c]) { if (st.pop() !== pairs[c]) return 'في قوس قافل مش مفتوح: ' + c; }
    }
    return st.length ? ('في ' + st.length + ' قوس مفتوح مش مقفول') : null;
  }

  function runHtml(code, host) {
    host.innerHTML = '';
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.srcdoc = code;
    host.appendChild(frame);
  }

  // نفس /api/chat على مسار البث: بيرجّع النص كامل وبيبلّغ كل جزء بيوصل،
  // فمساعد الأكواد بيكتب قدام المستخدم بدل ما يقعد فاضي ١٥ ثانية.
  async function streamChat(body, onText) {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({}, body, { stream: true })) });
    const ct = String(r.headers.get('content-type') || '');
    if (ct.indexOf('ndjson') < 0) {
      const j = await r.json().catch(function () { return null; });
      if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
      if (onText) onText(String(j.reply || ''));
      return { reply: String(j.reply || '') };
    }
    const rd = r.body.getReader(), dec = new TextDecoder();
    let buf = '', full = '', err = '';
    for (;;) {
      const step = await rd.read();
      if (step.done) break;
      buf += dec.decode(step.value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let o = null; try { o = JSON.parse(line); } catch (e) { continue; }
        if (o.t === 'd') { full += o.v; if (onText) onText(full); }
        else if (o.t === 'r') { full = ''; if (onText) onText(''); }
        else if (o.t === 'err') err = o.v;
      }
    }
    if (!full.trim() && err) throw new Error(err);
    return { reply: full.trim() };
  }

  window.editorOpen = async function (opts) {
    opts = opts || {};
    // محرر واحد بس: لو فيه نسخة قديمة مفتوحة (المستخدم قفل الصفحة أو رجع بالقايمة من غير
    // «إغلاق المحرر») بتتشال الأول، وإلا تبويبات مشروع قديم تفضل معلقة فوق مشروع تاني.
    try { document.querySelectorAll('.ed-root').forEach(function (n) { n.remove(); }); } catch (e) {}
    const files = Array.isArray(opts.files) ? opts.files.slice(0) : [];
    const pid = opts.projectId || null;
    const save = typeof opts.onSave === 'function' ? opts.onSave : null;
    let tabs = [];
    let active = 0;

    const root = document.createElement('div');
    root.className = 'ed-root';
    root.setAttribute('dir', 'ltr'); // المحرر زي المرجع: الأسماء والأيقونات على نفس الجانب
    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="ed-top">' +
      '<button class="ed-ic" data-a="menu" aria-label="القائمة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
      '<div class="ed-name" id="edName">new*</div>' +
      '<button class="ed-ic" data-a="console" aria-label="النتيجة">▤</button>' +
      '<button class="ed-ic" data-a="files" aria-label="الملفات"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg></button>' +
      '<button class="ed-ic" data-a="hint" aria-label="مساعدة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-3.4 10.9c.5.4.9 1 .9 1.6v.5h5v-.5c0-.6.4-1.2.9-1.6A6 6 0 0 0 12 3z"/><path d="M9.5 19h5"/><path d="M10.5 21h3"/></svg></button>' +
      '<button class="ed-ic" data-a="more" aria-label="المزيد"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/></svg></button>' +
      '</div>' +
      '<div class="ed-tabs" id="edTabs"></div>' +
      '<div class="ed-body">' +
      '<div class="ed-side" id="edSide"></div>' +
      '<div class="ed-main"><div id="edHost" style="flex:1;min-height:0"></div></div>' +
      '<div class="ed-resize" id="edResize"></div>' +
      '<div class="ed-preview"><div class="ed-prev-h">معاينة</div><div id="edPrev" style="flex:1;display:flex"><div style="margin:auto;color:#8b96a1;font:13px system-ui;padding:20px;text-align:center">شغّل ملف HTML عشان تشوف المعاينة هنا</div></div></div>' +
      '<button class="ed-run" data-a="run" aria-label="تشغيل"><i></i></button>' +
      '<div class="ed-console" id="edConsole">' +
      '<div class="ed-con-h"><button class="ed-ic" data-a="conback" aria-label="رجوع للكود">←</button><b>TAB</b><button class="ed-ic" data-a="run" aria-label="تشغيل">▶</button><button class="ed-ic" data-a="conmore">⋮</button></div>' +
      '<div class="ed-con-out" id="edOut"></div></div>' +
      '</div>' +
      '<div class="ed-find" id="edFind">' +
      '<input id="edF1" placeholder="بحث"><input id="edF2" placeholder="استبدال">' +
      '<button data-f="next">التالي</button><button data-f="rep">استبدال</button><button data-f="all">الكل</button><button data-f="x">✕</button>' +
      '</div>' +
      '<div class="ed-keys" id="edKeys"></div>' +
      '<div class="ed-menu" id="edMenu">' +
      '<button data-m="new">ملف جديد</button>' +
      '<button data-m="open">فتح ملف</button>' +
      '<button data-m="langs">اللغات (11)</button>' +
      '<button data-m="save">حفظ في المشروع</button>' +
      '<button data-m="find">بحث واستبدال</button>' +
      '<button data-m="split">معاينة مقسومة</button>' +
      '<button data-m="prefs">إعدادات المحرر</button>' +
      '<button data-m="zip">تنزيل ZIP</button>' +
      '<button data-m="console">الكونسول</button>' +
      '<button data-m="clear">تفريغ الكونسول</button>' +
      '<button data-m="close">إغلاق المحرر</button>' +
      '</div>';
    document.body.appendChild(root);
    if (window.innerWidth >= 720) root.classList.add('wide');
    const $ = function (s) { return root.querySelector(s); };
    const nameEl = $('#edName'), tabsEl = $('#edTabs'), host = $('#edHost'), out = $('#edOut'), cons = $('#edConsole');
    const ok = await loadCM();

    if (!tabs.length) {
      const list = files.length ? files : [{ path: 'main.js', content: TEMPLATE.js }];
      list.forEach(function (f) {
        const p = f.path || f.name || ('file' + (tabs.length + 1) + EXT.js);
        const v = f.content != null ? f.content : (f.value != null ? f.value : '');
        tabs.push({ name: p, content: String(v), lang: langOf(p) });
      });
    }
    // استرجاع المسودة المحفوظة تلقائيًا لنفس الملفات
    const storeKey = 'ed.auto.' + (pid || 'local');
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(storeKey) || 'null'); } catch (e) { draft = null; }
    if (draft && Array.isArray(draft.tabs)) {
      draft.tabs.forEach(function (d) {
        if (!d || !d.name || typeof d.content !== 'string') return;
        const t = tabs.filter(function (x) { return x.name === d.name; })[0];
        if (t && t.content !== d.content) t.content = d.content;
      });
    }
    try { if (!document.getElementById('edMonoFont')) { const fl = document.createElement('link'); fl.id = 'edMonoFont'; fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Roboto+Mono:wght@400&display=swap'; document.head.appendChild(fl); } } catch (e) {}
    await loadMode(tabs[0].lang);

    const cm = window.CodeMirror ? window.CodeMirror(host, {
      value: tabs[0].content,
      mode: MODES[tabs[0].lang][1],
      lineNumbers: true,
      theme: 'default',
      indentUnit: 4,
      tabSize: 4,
      lineWrapping: true,
      autoCloseBrackets: true,
      matchBrackets: true,
      styleActiveLine: true,
      extraKeys: { 'Ctrl-Space': 'autocomplete', 'Cmd-Space': 'autocomplete' },
    }) : null;
    if (!cm) {
      host.innerHTML = '<div style="padding:16px;color:#ffb4b4;font-family:system-ui">مش قادر أحمّل المحرر دلوقتي (مكتبة التلوين مش وصلت). جرّب تحديث الصفحة.</div>';
    }
    let autoT = null;
    function autosave() {
      clearTimeout(autoT);
      autoT = setTimeout(function () {
        try {
          if (cm) tabs[active].content = cm.getValue();
          localStorage.setItem(storeKey, JSON.stringify({ ts: Date.now(), tabs: tabs.map(function (t) { return { name: t.name, content: t.content }; }) }));
        } catch (e) {}
      }, 700);
      // المشروع المفتوح بيتحفظ على السيرفر كمان، مش على الجهاز بس.
      if (pid) { clearTimeout(srvT); srvT = setTimeout(saveActiveToServer, 2500); }
    }
    if (cm) cm.on('change', autosave);

    // ---- إعدادات المحرر: بتتحفظ على جهاز المستخدم ----
    const prefStyle = document.createElement('style');
    prefStyle.id = 'edPrefCss';
    root.appendChild(prefStyle);
    const PREF_KEY = 'ed.prefs';
    const prefs = { fs: 15, tab: 4, wrap: true, nums: true, active: true };
    try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}); } catch (e) {}
    function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }
    function applyPrefs() {
      if (!cm) return;
      cm.setOption('tabSize', prefs.tab);
      cm.setOption('indentUnit', prefs.tab);
      cm.setOption('lineWrapping', !!prefs.wrap);
      cm.setOption('lineNumbers', !!prefs.nums);
      cm.setOption('styleActiveLine', !!prefs.active);
      const fs = Math.max(10, Math.min(22, Number(prefs.fs) || 15));
      prefStyle.textContent = '.ed-root .CodeMirror{font-size:' + fs + 'px;line-height:' + Math.round(fs * 1.18) + 'px}' +
        '.ed-root .CodeMirror-linenumber{font-size:' + fs + 'px}';
      try { cm.refresh(); } catch (e) {}
    }
    function openPrefs() {
      const old = $('#edPrefs');
      if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'edPrefs';
      box.style.cssText = 'position:absolute;inset:auto 8px 56px 8px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:10px;z-index:12;max-height:70%;overflow:auto;font:13px system-ui';
      const row = function (label, inner) {
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:9px 0"><span>' + label + '</span><span style="display:flex;gap:6px;align-items:center">' + inner + '</span></div>';
      };
      const btn = function (p, text, on) {
        return '<button type="button" class="ghost" data-p="' + p + '" style="width:auto;padding:4px 10px' +
          (on ? ';border-color:#FFDC68;color:#FFDC68;font-weight:700' : '') + '">' + text + '</button>';
      };
      box.innerHTML = '<div style="font-weight:700">إعدادات المحرر</div>' +
        row('حجم الخط', btn('fs-', '−') + '<b>' + prefs.fs + '</b>' + btn('fs+', '+')) +
        row('مسافة التبويب', btn('tab2', '2', prefs.tab === 2) + btn('tab4', '4', prefs.tab === 4)) +
        row('التفاف السطور', btn('wrap', prefs.wrap ? 'مفعّل' : 'مقفول')) +
        row('أرقام الأسطر', btn('nums', prefs.nums ? 'مفعّل' : 'مقفول')) +
        row('تمييز السطر', btn('active', prefs.active ? 'مفعّل' : 'مقفول')) +
        '<div style="font-size:11.5px;opacity:.7;margin-top:6px">بتتحفظ على جهازك.</div>';
      box.querySelectorAll('[data-p]').forEach(function (b) {
        b.onclick = function () {
          const k2 = b.getAttribute('data-p');
          if (k2 === 'fs-') prefs.fs = Math.max(10, prefs.fs - 1);
          else if (k2 === 'fs+') prefs.fs = Math.min(22, prefs.fs + 1);
          else if (k2 === 'tab2') prefs.tab = 2;
          else if (k2 === 'tab4') prefs.tab = 4;
          else if (k2 === 'wrap') prefs.wrap = !prefs.wrap;
          else if (k2 === 'nums') prefs.nums = !prefs.nums;
          else if (k2 === 'active') prefs.active = !prefs.active;
          savePrefs(); applyPrefs(); openPrefs();
        };
      });
      root.appendChild(box);
    }

    // ---- لوحة الرموز: الشريط السفلي بيتغيّر حسب لغة الملف المفتوح ----
    function renderKeys(lang) {
      const keysEl = $('#edKeys');
      if (!keysEl) return;
      const list = KEYS[lang] || KEYS.js;
      keysEl.innerHTML = list.map(function (k) { return '<button data-k="' + k + '">' + k + '</button>'; }).join('') +
        '<button data-a="syms" aria-label="الرموز">⌨</button>';
    }
    function symbolsSheet() {
      const old = $('#edSyms');
      if (old) { old.remove(); return; }
      const lang = (tabs[active] && tabs[active].lang) || 'js';
      const list = SYMBOLS[lang] || SYMBOLS.js;
      const box = document.createElement('div');
      box.id = 'edSyms';
      box.style.cssText = 'position:absolute;inset:auto 8px 56px 8px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:8px;z-index:12;max-height:55%;overflow:auto;display:flex;flex-wrap:wrap;gap:6px';
      box.innerHTML = list.map(function (x, i) { return '<button type="button" class="ghost" data-sym="' + i + '" style="width:auto;flex:0 0 auto;font-size:12px;padding:6px 10px">' + x[0] + '</button>'; }).join('');
      box.querySelectorAll('[data-sym]').forEach(function (b) {
        b.onclick = function () {
          const x = list[Number(b.getAttribute('data-sym'))];
          if (cm && x) { cm.replaceSelection(x[1]); cm.focus(); }
          box.remove();
        };
      });
      root.appendChild(box);
    }
    applyPrefs();
    renderKeys(tabs[active].lang);
    if (pid) { await refreshTree(); }

    function renderTabs() {
      tabsEl.innerHTML = '';
      tabs.forEach(function (t, i) {
        const b = document.createElement('button');
        b.className = 'ed-tab' + (i === active ? ' on' : '');
        b.textContent = t.name + '*';
        b.onclick = function () { switchTo(i); };
        tabsEl.appendChild(b);
      });
      const cur = tabs[active];
      if (cur) nameEl.textContent = cur.name + '*';
    }
    async function switchTo(i) {
      if (cm) tabs[active].content = cm.getValue();
      active = i;
      await loadMode(tabs[i].lang);
      renderKeys(tabs[i].lang);
      const syms = $('#edSyms'); if (syms) syms.remove();
      if (cm) {
        cm.setValue(tabs[i].content);
        cm.setOption('mode', MODES[tabs[i].lang][1]);
        cm.refresh();
      }
      renderTabs();
    }
    function addTab(lang, name, content) {
      if (cm) tabs[active].content = cm.getValue();
      const l = lang || 'js';
      tabs.push({ name: name || ('new' + (tabs.length + 1) + EXT[l]), content: (content != null ? String(content) : (TEMPLATE[l] || '')), lang: l });
      switchTo(tabs.length - 1);
    }
    // مساعد المنصة: بيستخدم نفس محرك المنصة المجاني (/api/chat) اللي بيشغّل باقي الأدوات.
    // قبل كده الزرار كان بيكتب رسالة بتقول إن المساعد محتاج خدمة بفلوس — كلام غلط وزرار ميت.
    async function aiAsk() {
      openConsole();
      if (!cm) { say('المحرر لسه بيحمّل — جرّب تاني بعد لحظة.', true); return; }
      const lang = (tabs[active] && tabs[active].lang) || 'js';
      const name = (tabs[active] && tabs[active].name) || 'main.js';
      const code = String(cm.getValue() || '').slice(0, 4000);
      if (!code.trim()) { say('الملف فاضي — اكتب كود الأول.', true); return; }
      say('بيسأل مساعد المنصة…');
      const ask = 'انت مساعد برمجة جوه محرر أكواد. اللغة: ' + (NAMES[lang] || lang) + '\nالملف: ' + name + '\n```\n' + code + '\n```\n' +
        'راجع الكود: أهم مشكلة فيه إيه وإزاي تتصلح؟ لو فيه خطأ اكتب التصحيح كامل جوه كتلة كود واحدة. اختصر ومتحطش مقدمات.';
      try {
        const line = document.createElement('div');
        out.appendChild(line);
        const paint = function (t) {
          line.textContent = String(t || '').replace(/```[a-zA-Z0-9+#-]*\n?/g, '');
          try { out.scrollTop = out.scrollHeight; } catch (e2) {}
        };
        const res = await streamChat({ tool: true, messages: [{ role: 'user', content: ask }] }, paint);
        const txt = String(res.reply || '').trim();
        if (!txt) { line.remove(); say('مساعد الأكواد مش متاح دلوقتي — جرّب تاني.', true); return; }
        paint(txt);
        // كتلة كود في الرد؟ نفتحها في تبويب جديد بدل ما نلمس الملف الحالي.
        const m = txt.match(/```[a-zA-Z0-9+#-]*\n([\s\S]*?)```/);
        if (m && m[1] && m[1].trim()) {
          const code2 = m[1];
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ghost';
          b.textContent = 'طبّق التعديل على الملف';
          b.style.margin = '8px 0 0 6px';
          // replaceRange مش setValue: بيسيب التراجع (Ctrl+Z) شغال لو التعديل مش عاجبه.
          b.onclick = function () {
            cm.replaceRange(code2, { line: 0, ch: 0 }, { line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length });
            say('اتطبّق التعديل على ' + name + '. لو مش عاجبك، Ctrl+Z بيرجّعه زي ما كان.');
          };
          out.appendChild(b);
          const b2 = document.createElement('button');
          b2.type = 'button';
          b2.className = 'ghost';
          b2.textContent = 'افتحه في تبويب جديد';
          b2.style.margin = '8px 0 0 6px';
          b2.onclick = function () { addTab(lang, 'اقتراح ' + name, code2); };
          out.appendChild(b2);
        }
      } catch (e) {
        say('مساعد الأكواد مش متاح دلوقتي — جرّب تاني بعد شوية.', true);
        try { console.warn('[editor ai]', e); } catch (e2) {}
      }
    }

    function openConsole() {
      cons.classList.add('on');
      try { if (!out.children.length) note('لسه ماتشغلش — دوس ▶ عشان تشوف الناتج هنا.'); } catch (e) {}
    }
    function say(text, isErr) {
      const d = document.createElement('div');
      if (isErr) d.className = 'err';
      d.textContent = text;
      out.appendChild(d);
    }
    function note(text) {
      const d = document.createElement('div');
      d.className = 'note';
      d.textContent = text;
      out.appendChild(d);
    }
    // ---- ملفات المشروع على السيرفر ------------------------------------------------------
    // نفس مسارات builder الموجودة أصلاً: مفيش تخزين جديد ولا وهمي. من غير مشروع مفتوح
    // بنقول الحقيقة: الملفات على الجهاز بس.
    const bapi = async function (body) {
      const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
      const r = await fetch('/api/builder', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ id: pid }, body)) });
      const j = await r.json().catch(function () { return null; });
      if (!r.ok || !j) throw new Error((j && j.error) || ('HTTP ' + r.status));
      return j;
    };
    let treePaths = [];
    let srvT = null;
    async function refreshTree() {
      if (!pid) { treePaths = []; return; }
      try {
        const j = await bapi({ action: 'get' });
        treePaths = (Array.isArray(j.files) ? j.files : []).map(function (f) { return String(f.path || ''); }).filter(Boolean);
      } catch (e) { treePaths = []; }
    }
    async function saveActiveToServer() {
      if (!pid || !cm) return;
      const t = tabs[active];
      if (!t) return;
      t.content = cm.getValue();
      try {
        const j = await bapi({ action: 'saveFiles', files: [{ path: t.name, content: t.content }] });
        if (j && j.ok) nameEl.textContent = t.name;
      } catch (e) {}
    }
    // المجلد في السيرفر = مسار بينتهي بـ«/». الشجرة بتتبني من المسارات الحقيقية دي.
    function buildTree(paths) {
      const root = [];
      const find = function (arr, name) { for (let i = 0; i < arr.length; i++) if (arr[i].name === name) return arr[i]; return null; };
      paths.forEach(function (p) {
        const isFolder = /\/$/.test(p);
        const parts = String(p).replace(/\/$/, '').split('/');
        let cur = root, acc = '';
        parts.forEach(function (seg, i) {
          acc += (i ? '/' : '') + seg;
          const last = i === parts.length - 1;
          let node = find(cur, seg);
          if (!node) { node = { name: seg, path: isFolder && last ? acc + '/' : acc, folder: last ? isFolder : true, children: [] }; cur.push(node); }
          cur = node.children;
        });
      });
      const sort = function (arr) {
        arr.sort(function (a, b) { return (a.folder === b.folder) ? a.name.localeCompare(b.name) : (a.folder ? -1 : 1); });
        arr.forEach(function (n) { if (n.children.length) sort(n.children); });
      };
      sort(root);
      return root;
    }
    const openPath = async function (path) {
      let ex = -1;
      tabs.forEach(function (t, i) { if (t.name === path) ex = i; });
      if (ex >= 0) { await switchTo(ex); showSide(); return; }
      let content = '';
      if (pid) {
        try { const j = await bapi({ action: 'readFile', path: path }); content = String(j.content || ''); } catch (e) { content = ''; }
      }
      if (cm) tabs[active].content = cm.getValue();
      tabs.push({ name: path, content: content, lang: langOf(path) });
      await switchTo(tabs.length - 1);
      showSide();
    };
    function treeHtml(nodes, depth) {
      return nodes.map(function (n) {
        const pad = 6 + depth * 12;
        if (n.folder) {
          return '<div class="ed-tree-f" data-fold="' + n.path + '" style="padding:5px 8px 5px ' + pad + 'px">▸ ' + n.name + '/</div>' +
            '<div data-kids="' + n.path + '" style="display:none">' + treeHtml(n.children, depth + 1) + '</div>';
        }
        return '<div class="ed-tree-i" data-file="' + n.path + '" style="padding:5px 8px 5px ' + pad + 'px">' + n.name + '</div>';
      }).join('');
    }

    function showSide() {
      const side = $('#edSide');
      root.classList.add('wide');
      side.classList.add('on');
      const treeNodes = buildTree(treePaths.filter(function (p) { return p.indexOf('.builder/') !== 0; }));
      side.innerHTML = '<div style="padding:6px 8px;color:#7c8794;font-size:11px;font-family:system-ui">مفتوح دلوقتي</div>' +
        tabs.map(function (t, i) {
          return '<button data-tab="' + i + '" class="' + (i === active ? 'on' : '') + '">' + t.name + '</button>';
        }).join('') +
        '<div style="padding:8px;display:flex;gap:6px;border-top:1px solid #14181d">' +
        '<button type="button" data-nf="1" style="flex:1;font-size:11px">＋ ملف</button>' +
        '<button type="button" data-nd="1" style="flex:1;font-size:11px">＋ مجلد</button>' +
        '<button type="button" data-rf="1" style="flex:0 0 auto;font-size:11px">⟳</button>' +
        '</div>' +
        (pid
          ? (treeNodes.length ? treeHtml(treeNodes, 0) : '<div style="padding:8px;color:#7c8794;font-size:11px;font-family:system-ui">المشروع فاضي — اعمل ملف.</div>')
          : '<div style="padding:8px;color:#7c8794;font-size:11px;font-family:system-ui;line-height:1.7">مفيش مشروع مفتوح — الملفات محفوظة على جهازك بس. افتح مشروع من «مشاريعي» عشان تتخزن على السيرفر.</div>');
      side.querySelectorAll('[data-tab]').forEach(function (b) {
        b.onclick = function () { switchTo(Number(b.dataset.tab)); showSide(); };
      });
      side.querySelectorAll('[data-fold]').forEach(function (d) {
        d.onclick = function () {
          const k = side.querySelector('[data-kids="' + d.getAttribute('data-fold') + '"]');
          if (!k) return;
          const open = k.style.display !== 'none';
          k.style.display = open ? 'none' : 'block';
          d.textContent = (open ? '▸ ' : '▾ ') + d.textContent.slice(2);
        };
      });
      side.querySelectorAll('[data-file]').forEach(function (d) {
        const path = d.getAttribute('data-file');
        d.onclick = function () { openPath(path); };
        // ضغطة طويلة = إعادة تسمية/حذف، وكلها على السيرفر.
        let hold = null;
        d.oncontextmenu = function (ev) { ev.preventDefault(); fileActions(path); };
        d.addEventListener('touchstart', function () { hold = setTimeout(function () { fileActions(path); }, 550); });
        d.addEventListener('touchend', function () { clearTimeout(hold); });
      });
      const nf = side.querySelector('[data-nf]'), nd = side.querySelector('[data-nd]'), rf = side.querySelector('[data-rf]');
      if (nf) nf.onclick = async function () {
        if (!pid) { note('افتح مشروع الأول عشان الملف يتخزن على السيرفر.'); return; }
        const path = String(prompt('اسم الملف (ممكن مجلد/اسم.ext)', 'main' + EXT[(tabs[active] || {}).lang || 'js']) || '').trim();
        if (!path) return;
        try {
          const j = await bapi({ action: 'newFile', path: path, content: TEMPLATE[langOf(path)] || '' });
          await refreshTree(); showSide(); await openPath(j.path || path);
        } catch (e) { note('مش قادر أعمل الملف: ' + e.message); }
      };
      if (nd) nd.onclick = async function () {
        if (!pid) { note('افتح مشروع الأول عشان المجلد يتخزن على السيرفر.'); return; }
        const path = String(prompt('اسم المجلد', 'src') || '').trim();
        if (!path) return;
        try { await bapi({ action: 'newFolder', path: path }); await refreshTree(); showSide(); } catch (e) { note('مش قادر أعمل المجلد: ' + e.message); }
      };
      if (rf) rf.onclick = async function () { await refreshTree(); showSide(); };
      side.querySelectorAll('[data-open]').forEach(function (b) {
        b.onclick = async function () {
          const f = files[Number(b.dataset.open)];
          if (!f) return;
          let ex = -1;
          tabs.forEach(function (t, i) { if (t.name === f.path) ex = i; });
          if (ex >= 0) { await switchTo(ex); showSide(); return; }
          if (cm) tabs[active].content = cm.getValue();
          tabs.push({ name: f.path, content: String(f.content == null ? (f.value || '') : f.content), lang: langOf(f.path) });
          await switchTo(tabs.length - 1);
          showSide();
        };
      });
      if (cm) setTimeout(function () { cm.refresh(); }, 60);
    }
    async function fileActions(path) {
      const what = String(prompt('الملف: ' + path + '\n\nاكتب الاسم الجديد، أو اكتب «حذف» للمسح، أو سيب فاضي للرجوع.', '') || '').trim();
      if (!what) return;
      try {
        if (what === 'حذف') {
          if (!confirm('أمسح ' + path + ' نهائيًا من المشروع؟')) return;
          await bapi({ action: 'remove', path: path });
          tabs = tabs.filter(function (t) { return t.name !== path; });
          if (!tabs.length) tabs.push({ name: 'main.js', content: '', lang: 'js' });
          if (active >= tabs.length) active = 0;
          if (cm) cm.setValue(tabs[active].content);
          await refreshTree(); showSide(); renderTabs();
          note('اتمسح ' + path + ' من المشروع.');
          return;
        }
        const j = await bapi({ action: 'rename', from: path, to: what });
        const t = tabs.filter(function (x) { return x.name === path; })[0];
        if (t) { t.name = j.path || what; t.lang = langOf(t.name); }
        await refreshTree(); showSide(); renderTabs();
        note('اتغيّر الاسم لـ ' + (j.path || what) + '.');
      } catch (e) { note('مش قادر: ' + e.message); }
    }
    function toggleFind(show) {
      const bar = $('#edFind');
      bar.style.display = show ? 'flex' : 'none';
      if (show) $('#edF1').focus();
    }

    root.addEventListener('click', async function (e) {
      const t = e.target.closest('[data-a],[data-k],[data-m]');
      if (!t) return;
      const a = t.getAttribute('data-a');
      const k = t.getAttribute('data-k');
      const m = t.getAttribute('data-m');
      if (k) {
        if (!cm) return;
        if (k === 'Tab') { cm.replaceSelection('    '); cm.focus(); return; }
        cm.replaceSelection(k);
        cm.focus();
        return;
      }
      if (m) {
        $('#edMenu').classList.remove('on');
        if (m === 'new') addTab('js');
        if (m === 'open') { showSide(); }
        if (m === 'langs') {
          const list = Object.keys(NAMES).map(function (l) { return '<button class="ed-tab" data-lang="' + l + '" style="display:block;width:100%;text-align:right">' + NAMES[l] + ' · ' + EXT[l] + '</button>'; }).join('');
          const box = document.createElement('div');
          box.style.cssText = 'position:absolute;inset:auto 10px 70px 10px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:8px;z-index:10;max-height:60%;overflow:auto';
          box.innerHTML = list;
          box.querySelectorAll('[data-lang]').forEach(function (b) {
            b.onclick = function () { box.remove(); addTab(b.dataset.lang); };
          });
          root.appendChild(box);
        }
        if (m === 'save') {
          if (!save) { openConsole(); say('افتح المشروع الأول من «مشاريعي» عشان أحفظ الملفات فيه.', true); return; }
          if (cm) tabs[active].content = cm.getValue();
          const r = await save(tabs.map(function (t) { return { path: t.name, content: t.content }; }));
          openConsole();
          say(r && r.ok ? 'اتحفظ ' + (r.saved || tabs.length) + ' ملف في المشروع.' : ((r && r.error) || 'مش قادر أحفظ دلوقتي.'), !(r && r.ok));
        }
        if (m === 'zip') {
          if (cm) tabs[active].content = cm.getValue();
          const blob = zipBlob(tabs.map(function (t) { return { name: t.name, content: t.content }; }));
          const a2 = document.createElement('a');
          a2.href = URL.createObjectURL(blob);
          a2.download = 'project.zip';
          document.body.appendChild(a2);
          a2.click();
          setTimeout(function () { URL.revokeObjectURL(a2.href); a2.remove(); }, 4000);
          openConsole();
          say('اتنزّل project.zip فيه ' + tabs.length + ' ملف.');
        }
        if (m === 'prefs') openPrefs();
        if (m === 'find') toggleFind(true);
        if (m === 'split') { root.classList.toggle('wide'); if (cm) setTimeout(function () { cm.refresh(); }, 60); }
        if (m === 'console') openConsole();
        if (m === 'clear') { out.innerHTML = ''; cons.classList.remove('on'); }
        if (m === 'close') root.remove();
        return;
      }
      if (a === 'menu') $('#edMenu').classList.toggle('on');
      if (a === 'files') { showSide(); }
      if (a === 'syms') { symbolsSheet(); return; }
      if (a === 'hint') { aiAsk(); }
      if (a === 'more') $('#edMenu').classList.toggle('on');
      if (a === 'console') { openConsole(); return; }
      if (a === 'conback') cons.classList.remove('on');
      // زرار ⋮ في شريط النتيجة كان بيفرّغ الناتج بدل ما يفتح القايمة، واللي بيقف قصاده
      // ما كانش بيوصل لـ«إغلاق المحرر». بقى بيفتح نفس القايمة.
      if (a === 'conmore') { $('#edMenu').classList.toggle('on'); return; }
      if (a === 'run') {
        if (!cm) return;
        const code = cm.getValue();
        const lang = tabs[active].lang;
        openConsole();
        out.innerHTML = '';
        if (lang === 'ts') { runTs(code); return; }
        if (lang === 'js') {
          const se = jsSyntaxError(code);
          if (se) { say('✖ خطأ في الصياغة (SyntaxError): ' + se, true); return; }
          say('▶ تشغيل ' + tabs[active].name + ' ...');
          runJs(code, out);
          return;
        }
        if (lang === 'css') {
          // CSS بتتعاين على طول: لو فيه ملف HTML مفتوح بنستخدمه، وإلا بنحط عناصر بسيطة
          // عشان المستخدم يشوف تأثير التنسيق بدل رسالة «مش متوصّل».
          const cssCode = code;
          const htmlTab = tabs.find(function (t) { return t.lang === 'html'; });
          const body = (htmlTab && htmlTab.content) || '<h1>عنوان تجريبي</h1><p>فقرة نصية عشان تشوف تأثير الـCSS.</p><button>زرار</button> <a href="#">رابط</a>';
          const box = document.createElement('div');
          box.style.cssText = 'min-height:0;display:flex;flex:1';
          const fr = document.createElement('iframe');
          fr.setAttribute('sandbox', 'allow-scripts');
          fr.style.cssText = 'width:100%;border:0;background:#fff;border-radius:8px';
          fr.style.height = Math.max(260, out.clientHeight - 8) + 'px';
          fr.srcdoc = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + cssCode + '</style></head><body>' + body + '</body></html>';
          box.appendChild(fr);
          out.appendChild(box);
          note('▶ معاينة CSS — ده شكل العناصر بعد التنسيق.');
          return;
        }
        if (lang === 'html') {
          say('▶ معاينة HTML في تبويب المعاينة.');
          const prev = $('#edPrev');
          root.classList.add('wide');
          runHtml(code, prev);
          return;
        }
        if (lang === 'py') { runPy(code); return; }
        if (lang === 'sql') { runSql(code); return; }
        if (lang === 'c' || lang === 'cpp' || lang === 'java' || lang === 'cs' || lang === 'php') { runRemote(lang, code); return; }
        const bh = bracketHint(code);
        // ممنوع أي كلام عن الفلوس: تشغيل اللغات التانية في المتصفح مجاني (Pyodide) ولسه مش موصّل.
        note('▶ ' + NAMES[lang] + ': الكود اتقرا' + (bh ? (' — ملاحظة: ' + bh) : '') + '. التشغيل الفعلي دلوقتي لـ JavaScript بس، و' + NAMES[lang] + ' لسه مش متوصّل.');
      }
    });

    // TypeScript: بنشيل الأنواع ونشغّل الناتج في نفس الـiframe المعزول بتاع JS.
    // المحرك (@babel/standalone من jsDelivr) بيتحمّل أول مرة بس (~2.8 ميجا).
    // ده ترجمة، مش فحص أنواع: مفيش رسائل عن نوع غلط — وده مكتوب للمستخدم في الرسالة.
    let babelLoader = null;
    function loadBabel() {
      if (babelLoader) return babelLoader;
      babelLoader = new Promise(function (resolve, reject) {
        if (window.Babel && window.Babel.transform) return resolve(window.Babel);
        const sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/@babel/standalone@7.24.7/babel.min.js';
        sc.onload = function () { (window.Babel && window.Babel.transform) ? resolve(window.Babel) : reject(new Error('محرك TypeScript مش اتعرّف')); };
        sc.onerror = function () { reject(new Error('مش قادر أحمّل محرك TypeScript من الشبكة')); };
        document.head.appendChild(sc);
      });
      return babelLoader;
    }
    async function runTs(code) {
      say('▶ TypeScript → JavaScript ...');
      try {
        note('بيحمّل محرك TypeScript أول مرة (~2.8 ميجا) — بعد كده بيفضل جاهز.');
        const B = await loadBabel();
        let js = '';
        try {
          js = String(B.transform(code, { presets: [['typescript', { allExtensions: true, isTSX: false }]], filename: 'main.ts', sourceType: 'script' }).code || '');
        } catch (e) {
          say('✖ خطأ في TypeScript: ' + window.arErr(e), true);
          return;
        }
        if (!js.trim()) { say('مفيش كود يتنفّذ.', true); return; }
        runJs(js, out);
        note('✓ اتشال منه الأنواع واتنفّذ. ملاحظة: ده تحويل مش فحص أنواع — مفيش تحذير لو النوع غلط.');
      } catch (e) { say('✖ ' + window.arErr(e), true); }
    }

    // C/C++/Java/C#/PHP: بتتنفّذ على Wandbox (مجاني، من غير مفتاح) عن طريق سيرفر المنصة،
    // لأن CSP بيمنع المتصفح يكلمه مباشرة. لو الخدمة وقعت بنقول الحقيقة مش «محتاج فلوس».
    async function runRemote(lang, code) {
      say('▶ ' + NAMES[lang] + ' ...');
      try {
        const h = { 'content-type': 'application/json' };
        try { if (window.authHdr) Object.assign(h, await window.authHdr()); } catch (e) {}
        const r = await fetch('/api/reply', { method: 'POST', headers: h, body: JSON.stringify({ action: 'run', lang: lang, code: code }) });
        const j = await r.json().catch(function () { return null; });
        if (!j || !j.ok) {
          say('✖ ' + String((j && j.error) || 'السيرفر المجاني مش راضي دلوقتي، جرّب تاني بعد شوية.'), true);
          return;
        }
        if (j.out) say(j.out);
        if (j.err) say(j.err, true);
        if (!j.out && !j.err) note('✓ خلص من غير ناتج.');
      } catch (e) {
        say('✖ السيرفر المجاني مش راضي دلوقتي، جرّب تاني بعد شوية.', true);
      }
    }

    // SQL حقيقي في المتصفح بـ sql.js (SQLite WebAssembly): مجاني، ~660 كيلو، مفيش سيرفر.
    const SQLJS_BASE = 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/';
    let sqlLoader = null;
    function loadSqlJs() {
      if (sqlLoader) return sqlLoader;
      sqlLoader = new Promise(function (resolve, reject) {
        if (window.initSqlJs) return resolve(window.initSqlJs);
        const sc = document.createElement('script');
        sc.src = SQLJS_BASE + 'sql-wasm.js';
        sc.onload = function () { resolve(window.initSqlJs); };
        sc.onerror = function () { reject(new Error('مش قادر أحمّل محرك SQL من الشبكة')); };
        document.head.appendChild(sc);
      });
      return sqlLoader;
    }
    async function runSql(code) {
      say('▶ SQL · SQLite ...');
      try {
        if (!window.__sqldb) {
          note('بيحمّل محرك SQLite (~660 كيلو) أول مرة… بعد كده بيفضل جاهز.');
          const init = await loadSqlJs();
          const SQL = await init({ locateFile: function (f) { return SQLJS_BASE + f; } });
          window.__sqldb = new SQL.Database();
        }
        const db = window.__sqldb;
        const stmts = code.split(/;\s*(?:\n|$)/).map(function (x) { return x.trim(); }).filter(Boolean);
        let rows = 0, shown = 0;
        for (const st of stmts) {
          const res = db.exec(st);
          if (!res.length) { note('✓ ' + st.replace(/\s+/g, ' ').slice(0, 48)); continue; }
          for (const r of res) {
            if (!shown) { say(r.columns.join(' | ')); shown = 1; }
            for (const row of r.values.slice(0, 50)) say(row.map(function (v) { return v === null ? 'NULL' : String(v); }).join(' | '));
            rows += r.values.length;
          }
        }
        note('✓ خلص — ' + rows + ' صف اتقرا.');
      } catch (e) {
        say('✖ ' + window.arErr(e), true);
      }
    }

    // بايثون حقيقي في المتصفح بـ Pyodide: مجاني، WebAssembly، مفيش سيرفر ولا مفاتيح ولا فلوس.
    // بيتحمّل أول مرة بس (~10 ميجا) وبعدها بيفضل جاهز في الصفحة.
    const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/';
    // سطح رسم للـturtle: canvas في صفحة النتيجة. Pyodide شايل turtle من التوزيعة، فبندّي الموديول
    // اللي في turtle.py السطح ده ويرسم عليه — كله في المتصفح، مجاني، من غير أي خدمة مدفوعة.
    function turtleSurface() {
      let wrap = document.getElementById('edTurtle');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'edTurtle';
        wrap.className = 'facts';
        const cv = document.createElement('canvas');
        cv.width = 520;
        cv.height = 380;
        cv.style.maxWidth = '100%';
        cv.style.background = '#000';
        cv.style.borderRadius = '10px';
        cv.style.display = 'block';
        wrap.appendChild(cv);
        const host = $('#edOut');
        if (host && host.parentNode) host.parentNode.insertBefore(wrap, host);
        else document.body.appendChild(wrap);
      }
      const canvas = wrap.querySelector('canvas');
      return { canvas: canvas, ctx: canvas.getContext('2d') };
    }
    window.__turtleSurface = turtleSurface;
    function clearTurtle() {
      const wrap = document.getElementById('edTurtle');
      const cv = wrap && wrap.querySelector('canvas');
      if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    }
    let turtleLoading = null;
    function ensureTurtle() {
      if (window.__turtleShimmed) return Promise.resolve();
      if (turtleLoading) return turtleLoading;
      turtleLoading = fetch('turtle.py?v=4').then(function (r) { return r.text(); }).then(function (src) {
        window.__pyodide.runPython(src);
        window.__turtleShimmed = true;
      }).catch(function (err) { turtleLoading = null; throw err; });
      return turtleLoading;
    }
    let pyLoader = null;
    function loadPyodideOnce() {
      if (pyLoader) return pyLoader;
      pyLoader = new Promise(function (resolve, reject) {
        if (window.loadPyodide) return resolve(window.loadPyodide);
        const s = document.createElement('script');
        s.src = PYODIDE_BASE + 'pyodide.js';
        s.onload = function () { resolve(window.loadPyodide); };
        s.onerror = function () { reject(new Error('مش قادر أحمّل Pyodide من الشبكة')); };
        document.head.appendChild(s);
      });
      return pyLoader;
    }
    async function runPy(code) {
      const nm = (tabs[active] && tabs[active].name) || 'main.py';
      say('▶ ' + nm + ' ...');
      try {
        if (!window.__pyodide) {
          note('بيحمّل بيئة بايثون (~10 ميجا) أول مرة… بعد كده بتفضل جاهزة.');
          const loader = await loadPyodideOnce();
          window.__pyodide = await loader({ indexURL: PYODIDE_BASE });
          try {
            window.__pyodide.setStdout({ batched: function (t) { if (String(t).trim()) say(t); } });
            window.__pyodide.setStderr({ batched: function (t) { if (String(t).trim()) say(t, true); } });
          } catch (e) {}
        }
        clearTurtle();
        // لازم تتندى في كل تشغيل: لو Pyodide كان سخن من تشغيل سابق، البلوك اللي فوق بيتخطّى والشيم
        // ما كانش بيتحمّل خالص، فـ«import turtle» بيفشل رغم إنه موجود.
        try { await ensureTurtle(); } catch (e) { note('مش قادر أحمّل موديول الرسم: ' + String((e && e.message) || e).slice(0, 140)); }
        await window.__pyodide.runPythonAsync(code);
        note('✓ خلص.');
      } catch (e) {
        const msg = String((e && e.message) || e);
        say('✖ ' + msg, true);
        // الرسمة الفاضية فوق الخطأ بتخلي الواحد يفتكر إن الرسم نفسه بايظ، فنكتب سبب التوقف جوه اللوحة.
        try {
          const wrap = document.getElementById('edTurtle');
          const cv = wrap && wrap.querySelector('canvas');
          if (cv) {
            const g = cv.getContext('2d');
            g.fillStyle = '#7f1d1d';
            g.fillRect(0, cv.height - 56, cv.width, 56);
            g.fillStyle = '#fee2e2';
            g.font = '13px system-ui, sans-serif';
            g.fillText('الكود وقف بخطأ: ' + String(msg).split('\n')[0].slice(0, 80), 12, cv.height - 24);
          }
        } catch (e2) {}
        // الرسالة بتقول اسم الموديول الناقص بالحرف، مش كلام عام ممكن يكون مضلّل.
        const miss = msg.match(/No module named '?([\w.]+)'?/);
        if (miss) {
          note('الموديول «' + miss[1] + '» مش موجود في بيئة المتصفح. الرسم بـturtle شغال، والموديولات الجاهزة (math, random, json, re) شغالة.');
        } else if (/turtle|tkinter/i.test(msg)) {
          note('الرسم بـturtle بيشتغل من غير أي تحميل زيادة؛ لو ظهر الخطأ ده تاني، جرّب تعيد تحميل الصفحة.');
        }
      }
    }

    (function wireFind() {
      const bar = $('#edFind'), f1 = $('#edF1'), f2 = $('#edF2');
      function findNext() {
        const q = f1.value;
        if (!q || !cm) return;
        const c1 = cm.getSearchCursor(q, cm.getCursor('to'));
        if (c1.find()) { cm.setSelection(c1.from(), c1.to()); cm.scrollIntoView({ from: c1.from(), to: c1.to() }, 80); return; }
        const c2 = cm.getSearchCursor(q, { line: 0, ch: 0 });
        if (c2.find()) { cm.setSelection(c2.from(), c2.to()); cm.scrollIntoView({ from: c2.from(), to: c2.to() }, 80); }
        else { openConsole(); say('مش لاقي "' + q + '".', true); }
      }
      bar.querySelector('[data-f="next"]').onclick = findNext;
      bar.querySelector('[data-f="rep"]').onclick = function () {
        if (!cm) return;
        if (cm.getSelection() === f1.value) { cm.replaceSelection(f2.value); autosave(); }
        findNext();
      };
      bar.querySelector('[data-f="all"]').onclick = function () {
        if (!cm || !f1.value) return;
        const n = cm.getValue().split(f1.value).length - 1;
        cm.setValue(cm.getValue().split(f1.value).join(f2.value));
        openConsole();
        say(n ? ('اتبدل ' + n + ' مرة.') : 'مفيش حاجة اتلاقت.', !n);
        autosave();
      };
      bar.querySelector('[data-f="x"]').onclick = function () { toggleFind(false); };
      if (cm) {
        const ek = cm.getOption('extraKeys') || {};
        ek['Ctrl-F'] = function () { toggleFind(true); };
        ek['Cmd-F'] = function () { toggleFind(true); };
        cm.setOption('extraKeys', ek);
      }
    })();
    (function wireResize() {
      const h = $('#edResize'), main = root.querySelector('.ed-main');
      let dragging = false;
      h.addEventListener('pointerdown', function (e) { dragging = true; try { h.setPointerCapture(e.pointerId); } catch (er) {} });
      h.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        const r = root.getBoundingClientRect();
        const w = Math.max(200, Math.min(r.width - 200, e.clientX - r.left));
        main.style.flex = '0 0 ' + w + 'px';
        if (cm) cm.refresh();
      });
      h.addEventListener('pointerup', function () { dragging = false; });
      h.addEventListener('pointercancel', function () { dragging = false; });
    })();
    renderTabs();
    if (cm) setTimeout(function () { cm.refresh(); }, 50);
    return { close: function () { root.remove(); }, addTab: addTab };
  };
})();

// ---- توافق مع الشاشة القديمة + نقطة دخول واحدة ----
// الشاشة القديمة بتستخدم mkCodeEditor/codeLangOf، فبنخليها تشتغل على نفس المحرك الجديد.
(function () {
  'use strict';
  window.openEditor = window.editorOpen;
  // تبديل المشروع لازم يقفل المحرر: الـoverlay بكامل الشاشة كان بيفضل مفتوح فوق لوحة
  // المشروع الجديد وتبويبات المشروع القديم ظاهرة كأنها بتاعته.
  window.editorClose = function () {
    try { document.querySelectorAll('.ed-root').forEach(function (n) { n.remove(); }); } catch (e) {}
  };
  window.codeLangOf = function (path) {
    const p = String(path || '').toLowerCase();
    if (/\.py$/.test(p)) return 'py';
    if (/\.(ts|tsx)$/.test(p)) return 'ts';
    if (/\.(js|mjs|cjs|jsx)$/.test(p)) return 'js';
    if (/\.(cpp|cc|cxx|hpp)$/.test(p)) return 'cpp';
    if (/\.java$/.test(p)) return 'java';
    if (/\.c$/.test(p)) return 'c';
    if (/\.cs$/.test(p)) return 'cs';
    if (/\.php$/.test(p)) return 'php';
    if (/\.(html|htm)$/.test(p)) return 'html';
    if (/\.css$/.test(p)) return 'css';
    if (/\.sql$/.test(p)) return 'sql';
    return 'text';
  };
  window.codeHighlight = function (code) {
    return String(code == null ? '' : code).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };
  window.mkCodeEditor = function (host, o) {
    o = o || {};
    const state = { path: o.path || 'main.js', value: String(o.value || ''), cm: null };
    host.innerHTML = '<div style="padding:10px;color:#889;font-family:system-ui;font-size:13px">بحمّل المحرر...</div>';
    (window.__edLoad || function () { return Promise.resolve(false); })().then(function () {
      if (!window.CodeMirror) { host.innerHTML = '<textarea style="width:100%;height:40vh;background:#040404;color:#D4D4D4;border:0;padding:8px;font-family:monospace"></textarea>'; const ta = host.querySelector('textarea'); ta.value = state.value; ta.oninput = function () { state.value = ta.value; }; state.el = { textarea: ta }; state.getValue = function () { return ta.value; }; state.setFile = function (f) { state.path = (f && f.path) || state.path; state.value = (f && f.value) || ''; ta.value = state.value; }; return; }
      host.innerHTML = '';
      state.cm = window.CodeMirror(host, { value: state.value, mode: 'javascript', lineNumbers: true, theme: 'default', indentUnit: 4, tabSize: 4, lineWrapping: true });
      state.cm.on('change', function () { state.value = state.cm.getValue(); });
    });
    return {
      setFile: function (f) {
        state.path = (f && f.path) || state.path;
        state.value = String((f && f.value) || '');
        if (state.cm) { state.cm.setValue(state.value); state.cm.refresh(); }
        else if (state.el && state.el.textarea) state.el.textarea.value = state.value;
      },
      getValue: function () { return state.cm ? state.cm.getValue() : state.value; },
      focus: function () { if (state.cm) state.cm.focus(); },
      el: state.el,
    };
  };
})();
