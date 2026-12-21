// محرر الأكواد الجديد — تصميم مطابق للمرجع: هيدر كحلي #172C3F، تبويبات بخط أصفر، محرر أسود #040404،
// أرقام أسطر رمادية، تلوين (كلمات مفتاحية أزرق، نصوص وكومنت أخضر، أسماء أبيض)، زرار تشغيل أصفر دائري،
// شريط ملحقات سفلي (Tab : ; ' # ( ))، وكونسول أسود بهيدر كحلي.
// كل التلوين والتشغيل في المتصفح: مفيش دالة سيرفر جديدة ومفيش تنفيذ كود على السيرفر.
(function () {
  'use strict';

  // «فيه تغييرات مش محفوظة» على مستوى الصفحة: المستمع بيتسجل مرة واحدة بس، عشان فتح المحرر
  // وقفله كذا مرة ما يكدّسش مستمعين على window. الريفريش/الخروج بيتحذّر، والمسودة بتتكتب فورًا.
  let ED_DIRTY = false;
  let ED_FLUSH = null;
  window.addEventListener('beforeunload', function (e) {
    if (!ED_DIRTY) return;
    try { if (ED_FLUSH) ED_FLUSH(); } catch (er) {}
    e.preventDefault();
    e.returnValue = '';
    return '';
  });
  window.addEventListener('pagehide', function () { try { if (ED_FLUSH) ED_FLUSH(); } catch (e) {} });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { try { if (ED_FLUSH) ED_FLUSH(); } catch (e) {} }
  });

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
  // خمس ثيمات — نفس ثيمات المرجع الخمسة بالحرف (Nexora Neon / Midnight / Dracula / Monokai / Aurora).
  // ألوان الأسطح والخطوط والرموز كلها قيم المرجع: bg/bg2/panel/panel2/line/line2/code-bg + kw/str/num/fn/type/com.
  // الاستثناء الوحيد: خلفية المحرر نفسها #03040a في الثيم الافتراضي — درجة الدكن اللي محمد وافق عليها.
  const ED_THEMES = {
    nexora:   { name: 'Nexora Neon', bg:'#03040a', panel:'#101228', panel2:'#151736', line:'#262a52', line2:'#33386b', code:'#03040a', txt:'#eef0ff', mut:'#9aa1c7', gut:'#6d74a3', sel:'#2b3160', act:'rgba(255,211,67,.07)', kw:'#c792ea', str:'#a5e075', com:'#5f6a9a', num:'#f78c6c', def:'#82aaff', varc:'#eef0ff', typ:'#ffcb6b', prop:'#7fdbca', pun:'#8b93c4', err:'#ff8f8f', hint:'#151736', hintOn:'#262a52', quick:'#151736', quickB:'#33386b' },
    midnight: { name: 'Midnight',    bg:'#05070d', panel:'#0b0f1c', panel2:'#0f1526', line:'#1c2742', line2:'#26344f', code:'#070a13', txt:'#eef0ff', mut:'#9aa1c7', gut:'#6d74a3', sel:'#1b2740', act:'rgba(125,211,252,.08)', kw:'#7dd3fc', str:'#86efac', com:'#5f6a9a', num:'#f78c6c', def:'#f0abfc', varc:'#eef0ff', typ:'#fde68a', prop:'#7fdbca', pun:'#8b93c4', err:'#ff8f8f', hint:'#0f1526', hintOn:'#1c2742', quick:'#0f1526', quickB:'#26344f' },
    dracula:  { name: 'Dracula',     bg:'#16121f', panel:'#241c33', panel2:'#2c2240', line:'#3d2f57', line2:'#4b3a6b', code:'#1a1426', txt:'#eef0ff', mut:'#9aa1c7', gut:'#7c6f96', sel:'#3d2f57', act:'rgba(255,121,198,.09)', kw:'#ff79c6', str:'#f1fa8c', com:'#6272a4', num:'#bd93f9', def:'#50fa7b', varc:'#f8f8f2', typ:'#8be9fd', prop:'#7fdbca', pun:'#8b93c4', err:'#ff8f8f', hint:'#2c2240', hintOn:'#3d2f57', quick:'#2c2240', quickB:'#4b3a6b' },
    monokai:  { name: 'Monokai',     bg:'#171812', panel:'#26271f', panel2:'#2f3026', line:'#414233', line2:'#52543f', code:'#1c1d17', txt:'#eef0ff', mut:'#9aa1c7', gut:'#8a8b70', sel:'#414233', act:'rgba(249,38,114,.08)', kw:'#f92672', str:'#e6db74', com:'#75715e', num:'#ae81ff', def:'#a6e22e', varc:'#f8f8f2', typ:'#66d9ef', prop:'#7fdbca', pun:'#8b93c4', err:'#ff8f8f', hint:'#2f3026', hintOn:'#414233', quick:'#2f3026', quickB:'#52543f' },
    aurora:   { name: 'Aurora',      bg:'#04141a', panel:'#082a36', panel2:'#0a3544', line:'#11495c', line2:'#186379', code:'#05202a', txt:'#eef0ff', mut:'#9aa1c7', gut:'#6f93a3', sel:'#11495c', act:'rgba(94,234,212,.09)', kw:'#5eead4', str:'#bef264', com:'#4b7a8a', num:'#fda4af', def:'#7dd3fc', varc:'#eef0ff', typ:'#fde68a', prop:'#7fdbca', pun:'#8b93c4', err:'#ff8f8f', hint:'#0a3544', hintOn:'#11495c', quick:'#0a3544', quickB:'#186379' }
  };
  function edThemeCss() {
    return Object.keys(ED_THEMES).map(function (id) {
      const t = ED_THEMES[id], sel = '.ed-root[data-theme="' + id + '"]';
      return sel + '{--ed-bg:' + t.bg + ';--ed-panel:' + t.panel + ';--ed-panel2:' + t.panel2 + ';--ed-line:' + t.line + ';--ed-line2:' + t.line2 + ';--ed-code:' + t.code + ';--ed-mute:' + t.mut + ';background:' + t.bg + ';color:' + t.txt + '}' +
        sel + ' .CodeMirror{background:' + t.code + ';color:' + t.txt + '}' +
        sel + ' .CodeMirror-gutters{background:' + t.code + ';border-right-color:' + t.line + '}' +
        sel + ' .CodeMirror-linenumber{color:' + t.gut + '}' +
        sel + ' .CodeMirror-cursor{border-left-color:' + t.txt + '}' +
        sel + ' .CodeMirror-selected{background:' + t.sel + ' !important}' +
        sel + ' .CodeMirror-activeline-background{background:' + t.act + '}' +
        sel + ' .CodeMirror-matchingbracket{color:' + t.kw + ' !important;border-bottom-color:' + t.kw + '}' +
        sel + ' .CodeMirror .cm-keyword,' + sel + ' .CodeMirror .cm-operator.cm-keyword{color:' + t.kw + '}' +
        sel + ' .CodeMirror .cm-string,' + sel + ' .CodeMirror .cm-string-2{color:' + t.str + '}' +
        sel + ' .CodeMirror .cm-comment,' + sel + ' .CodeMirror .cm-quote{color:' + t.com + '}' +
        sel + ' .CodeMirror .cm-number,' + sel + ' .CodeMirror .cm-atom{color:' + t.num + '}' +
        sel + ' .CodeMirror .cm-def{color:' + t.def + '}' +
        sel + ' .CodeMirror .cm-variable,' + sel + ' .CodeMirror .cm-variable-3,' + sel + ' .CodeMirror .cm-operator,' + sel + ' .CodeMirror .cm-tag{color:' + t.varc + '}' +
        sel + ' .CodeMirror .cm-variable-2,' + sel + ' .CodeMirror .cm-builtin,' + sel + ' .CodeMirror .cm-type{color:' + t.typ + '}' +
        sel + ' .CodeMirror .cm-property,' + sel + ' .CodeMirror .cm-attribute{color:' + t.prop + '}' +
        sel + ' .CodeMirror .cm-meta,' + sel + ' .CodeMirror .cm-punctuation{color:' + t.pun + '}' +
        sel + ' .CodeMirror .cm-error{color:' + t.err + ';border-bottom-color:' + t.err + '}' +
        sel + ' .CodeMirror-hints{background:' + t.hint + ';border-color:' + t.line2 + ';color:' + t.txt + '}' +
        sel + ' .CodeMirror-hint-active{background:' + t.hintOn + '}' +
        sel + ' .ed-quick button{background:' + t.quick + ';border-color:' + t.quickB + ';color:' + t.txt + '}' +
        sel + ' .ed-statbar{background:' + t.panel + ';border-top-color:' + t.line + '}';
    }).join('\n');
  }
  function edThemeId() {
    try { const p = JSON.parse(localStorage.getItem('ed.prefs') || '{}') || {}; return ED_THEMES[p.theme] ? p.theme : 'nexora'; } catch (e) { return 'nexora'; }
  }
  window.edThemeGet = edThemeId;
  window.edThemes = function () {
    return Object.keys(ED_THEMES).map(function (id) { const t = ED_THEMES[id]; return { id: id, name: t.name, code: t.code, panel: t.panel, kw: t.kw, txt: t.txt }; });
  };
  window.edThemeSet = function (id) {
    if (!ED_THEMES[id]) return false;
    try { const p = JSON.parse(localStorage.getItem('ed.prefs') || '{}') || {}; p.theme = id; localStorage.setItem('ed.prefs', JSON.stringify(p)); } catch (e) {}
    document.querySelectorAll('.ed-root').forEach(function (n) { n.setAttribute('data-theme', id); });
    try { if (window.__edApplyPrefs) window.__edApplyPrefs(); } catch (e) {}
    return true;
  };

  // كلمات كل لغة + الأسماء اللي في الملف: قايمة الإكمال بتتبني منهم.
  const KW = {
    py: 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield print len range int str float list dict set tuple open enumerate zip map filter sum min max sorted abs round type isinstance super self'.split(' '),
    js: 'const let var function return if else for while do switch case break continue class extends new this super try catch finally throw typeof instanceof of in null undefined true false async await import export default from yield console log map filter reduce forEach push pop shift slice splice join split trim includes indexOf length'.split(' '),
    ts: 'const let var function return if else for while switch case break continue class interface type enum extends implements new this super try catch finally throw typeof as null undefined true false async await import export default from readonly public private protected console log map filter reduce push length'.split(' '),
    java: 'public private protected static final void class interface extends implements new return if else for while do switch case break continue try catch finally throw throws import package int long double float boolean char String System out println length'.split(' '),
    cpp: 'include iostream using namespace std int long double float char bool void return if else for while do switch case break continue class struct public private new delete const static template typename vector string cout cin endl main'.split(' '),
    c: 'include stdio stdlib string int long double float char void return if else for while do switch case break continue struct const static printf scanf malloc free main'.split(' '),
    cs: 'using namespace public private protected static void class interface struct new return if else for while switch case break continue try catch finally throw var int long double float bool string Console WriteLine ReadLine Main'.split(' '),
    php: 'function return if else elseif for foreach while switch case break continue class extends implements new public private protected static echo print isset empty array count strlen strpos implode explode'.split(' '),
    sql: 'select from where group by order having limit join left right inner outer on as insert into values update set delete create table primary key foreign references not null default and or in like between count sum avg min max distinct with union case when then else end'.split(' '),
    html: 'html head body div span a p h1 h2 h3 ul ol li table tr td th form input button img script style link meta class id href src'.split(' '),
    css: 'color background border padding margin display flex grid position top left right bottom width height font size weight radius transform transition hover focus media root'.split(' ')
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
    sql: '-- جدول مؤقت جوه الاستعلام نفسه: شغّله زي ما هو\nwith items(name, qty) as (values (\'tea\', 2), (\'coffee\', 3))\nselect name, qty, qty * 10 as total from items;\n',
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
  .ed-root{position:fixed;inset:0;z-index:60;background:#03040a;display:flex;flex-direction:column;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#eef0ff;
    /* سلّم أسطح من مرجع محمد بدل لون واحد مسطح: كل لوحة أفتح درجة من اللي تحتها،
       والحدود باينة. الأرقام دي اتقاست من صورته. */
    /* أغمق درجتين من المرجع بأرقام محمد: أسطح شبه سودة، والنص #eef0ff عشان التباين يفضل عالي. */
    --ed-bg:#0b0d1f;--ed-panel:#101228;--ed-panel2:#151736;--ed-line:#262a52;--ed-line2:#33386b;
    --ed-mute:#9aa1c7;--ed-acc:#5F17F4;--ed-acc-h:#4C11C9;--ed-acc-soft:#33386b;--ed-acc2:#33386b;
    --ed-code:#03040a;--ed-r:12px}
  /* ---------- الشريط العلوي: هوية + اللغة + Save/Run ---------- */
  .ed-top{display:flex;align-items:center;gap:10px;background:var(--ed-panel);border-bottom:1px solid var(--ed-line);padding:0 12px 0 60px;height:54px;flex:0 0 54px;box-sizing:border-box}
  .ed-brand{display:flex;align-items:center;gap:9px;min-width:0;flex:0 1 auto}
  .ed-brand svg{width:26px;height:26px;display:block;color:#8B5CFF}
  .ed-brand b{font:600 15px system-ui,-apple-system,'Segoe UI',sans-serif;color:#FBFAFF;white-space:nowrap}
  .ed-lang{margin-inline:auto;display:flex;align-items:center;gap:8px;background:var(--ed-panel2);border:1px solid var(--ed-line2);border-radius:10px;padding:7px 12px;color:#eef0ff;font:13px system-ui,sans-serif;cursor:pointer}
  .ed-lang svg{width:13px;height:13px;display:block;opacity:.65;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
  .ed-lang .fi{width:16px;height:16px;flex:0 0 16px;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:0;box-shadow:none}
  .ed-lang .fi svg{width:16px;height:16px;opacity:1;fill:initial;stroke:none}
  .ed-acts{display:flex;align-items:center;gap:8px;flex:0 0 auto}
  .ed-save,.ed-runbtn{display:flex;align-items:center;gap:7px;border-radius:10px;font:600 13px system-ui,sans-serif;cursor:pointer;padding:9px 13px}
  .ed-save{background:var(--ed-panel2);border:1px solid var(--ed-line2);color:#E9EDF2}
  /* زرار «شغّل»: نفس توهج المرجع (ring + glow + ظل ملوّن) — هو الزرار الأساسي في المحرر. */
  .ed-runbtn{background:var(--ed-acc);border:0;color:#fff;padding:9px 16px;
    box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ed-acc) 55%,transparent),
      0 0 18px color-mix(in srgb,var(--ed-acc) 22%,transparent),
      0 10px 30px color-mix(in srgb,var(--ed-acc) 42%,transparent),
      0 24px 60px rgba(0,0,0,.38)}
  .ed-runbtn:active{transform:scale(.97)}
  .ed-save svg,.ed-runbtn svg{width:15px;height:15px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  /* زرار التنسيق بنفس شكل الحفظ؛ على الشاشات الضيقة الأيقونة بس عشان الشريط ما يزحمش */
  @media (max-width:860px){ .ed-fmt span{display:none} .ed-fmt{padding:9px 10px} }
  .ed-ic{background:none;border:0;color:#C9C6D6;padding:7px;cursor:pointer;display:grid;place-items:center;border-radius:9px;font-size:15px;line-height:1}
  .ed-ic:hover{background:#111420}
  .ed-ic svg{width:17px;height:17px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .ed-ic.on{color:#C3AEFF;background:var(--ed-acc2)}
  .ed-mob{display:none}
  /* ---------- منطقة العمل ---------- */
  .ed-work{flex:1;display:flex;min-height:0;background:var(--ed-bg)}
  .ed-right{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0}
  .ed-rowtop{flex:1;display:flex;min-width:0;min-height:0}
  .ed-rail{display:none}
  .ed-side{display:none;background:var(--ed-panel);overflow:auto}
  .ed-main{flex:1 1 0;min-width:0;display:flex;flex-direction:column;min-height:0}
  /* مقبض الفاصل: علامة باينة إن المكان بيتسحب، ومنطقة لمس ١٤px للصبع على التابلت. */
  .ed-resize{display:none;width:14px;background:transparent;cursor:col-resize;touch-action:none;-webkit-user-select:none;user-select:none;position:relative}
  .ed-resize:after{content:"";position:absolute;inset:0 6px;background:var(--ed-line2);border-radius:3px}
  .ed-resize:before{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:6px;height:30px;border-radius:3px;background-image:radial-gradient(circle,#9AA3BF 1.2px,transparent 1.5px);background-size:6px 6px;background-repeat:repeat-y;opacity:.8;pointer-events:none}
  .ed-resize:hover:after,.ed-resize.on:after{background:var(--ed-acc)}
  .ed-resize:hover:before,.ed-resize.on:before{background-image:radial-gradient(circle,#C4B5FD 1.4px,transparent 1.7px);opacity:1}
  .ed-preview{display:none;flex-direction:column;background:var(--ed-panel)}
  /* تابات الملفات */
  .ed-tabs{display:flex;align-items:stretch;overflow:hidden;background:var(--ed-panel);border-bottom:1px solid var(--ed-line);flex:0 0 auto}
  .ed-tabscroll{display:flex;flex:1 1 auto;overflow-x:auto;scrollbar-width:none;min-width:0}
  .ed-tabscroll::-webkit-scrollbar{display:none}
  .ed-tab{flex:0 0 auto;display:flex;align-items:center;padding:9px 14px;font:12.5px system-ui,sans-serif;color:var(--ed-mute);background:none;border:0;border-bottom:2px solid transparent;white-space:nowrap;cursor:pointer;font-family:system-ui,sans-serif}
  .ed-tab.on{color:#fff;font-weight:700;background:var(--ed-panel2);border-bottom-color:var(--ed-acc);box-shadow:inset 0 0 0 1px var(--ed-acc),inset 3px 3px 0 -2px var(--ed-acc)}
  .ed-tab.unsaved::after{content:'';width:6px;height:6px;border-radius:50%;background:var(--ed-acc);display:inline-block;margin-inline-start:6px;vertical-align:middle}
  .ed-curfile{font:600 12px ui-monospace,Menlo,monospace;color:#EDE9FE;background:rgba(139,92,246,.16);border:1px solid rgba(139,92,246,.45);border-radius:999px;padding:4px 10px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:ltr}
  .ed-savestate{font:11.5px system-ui,sans-serif;color:var(--ed-mute);white-space:nowrap;max-width:132px;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
  .ed-savestate.bad{color:#fca5a5}
  .ed-idx{font:11.5px system-ui,sans-serif;color:var(--ed-mute);white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
  .ed-idx.wait{color:#fbbf24}
  .ed-idx.ok{color:#37d67a}
  .ed-idx.bad{color:#fca5a5}
  .ed-save.dirty{border-color:var(--ed-acc);color:#fff;background:rgba(139,92,246,.18)}
  .ed-plus{flex:0 0 auto;background:none;border:0;color:var(--ed-mute);font-size:18px;line-height:1;padding:0 13px;cursor:pointer}
  .ed-plus:hover{color:#FBFAFF}
  /* شجرة الملفات */
  .ed-tree-h{display:flex;align-items:center;gap:7px;padding:10px 10px 6px;color:#C9C6D6;font:600 12.5px system-ui,sans-serif}
  .ed-tree-h svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  .ed-tree-name{display:block;min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ed-tree-x{margin-inline-start:auto;background:none;border:0;color:#9AA3BF;font:16px system-ui;line-height:1;cursor:pointer;padding:2px 6px;border-radius:6px}
  .ed-tree-x:hover{color:#fff;background:#141728}
  @media (max-width:999px){ .ed-side.on{flex:0 0 150px;width:150px} }
  .ed-tree{display:flex;flex-direction:column;gap:1px;padding:0 6px 10px}
  .ed-row{display:flex;align-items:center;gap:7px;background:none;border:0;color:#B9B6C6;font:12.5px system-ui,sans-serif;padding:6px 8px;border-radius:8px;cursor:pointer;text-align:start;width:100%}
  .ed-row:hover{background:#0f1119;color:#FBFAFF}
  .ed-row.on{background:var(--ed-acc2);color:#E4DAFF}
  .ed-row.dir{color:#8E8B9C;cursor:default}
  .ed-row .ic{width:14px;text-align:center;font-size:11px;opacity:.9;flex:0 0 14px}
  .fi{width:7px;height:7px;border-radius:2px;display:inline-block;flex:0 0 7px}
  .ed-tab .fi{margin-inline-end:7px}
  .ed-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ed-row.lv1{padding-inline-start:20px}
  .ed-row.lv2{padding-inline-start:34px}
  .ed-row.lv3{padding-inline-start:48px}
  /* لوحة النتيجة تحت الكود */
  .ed-console{display:none;flex-direction:column;background:var(--ed-panel);border-top:1px solid var(--ed-line);min-height:0;flex:0 0 auto}
  .ed-console.on{display:flex}
  .ed-con-h{display:flex;align-items:center;gap:2px;background:var(--ed-panel);padding:4px 6px;border-bottom:1px solid var(--ed-line);min-height:38px;box-sizing:border-box;flex:0 0 auto}
  .ed-con-tab{background:none;border:0;color:var(--ed-mute);font:12.5px system-ui,sans-serif;padding:7px 11px;border-radius:8px;cursor:pointer;display:flex;align-items:center;gap:7px}
  .ed-con-tab.on{background:var(--ed-panel2);color:#FBFAFF}
  .ed-con-tab .dot{width:7px;height:7px;border-radius:50%;background:#7A7688;display:inline-block}
  .ed-con-tab[data-v="ready"] .dot{background:#2FBF71}
  .ed-con-tab[data-v="errors"] .dot{background:#FF6B6B}
  .ed-con-tab[data-v="terminal"] .dot{background:#FFDC68}
  .ed-con-tab[data-v="debug"] .dot{background:#6FB3F2}
  .ed-con-h .sp{margin-inline-start:auto}
  .ed-con-out{flex:1;overflow:auto;padding:8px 12px;color:#eef0ff;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word;min-height:0}
  .ed-con-out .err{color:#ff8f8f}
  .ed-root .CodeMirror .ed-errline{background:rgba(255,107,107,.16)}
  .ed-con-out .note{color:#7BE3A6}
  .ed-con-out .ok{color:#7BE3A6}
  /* صندوق الإدخال جوه شاشة النتيجة: بديل window.prompt اللي بيتبلوك على الموبايل/التابلت */
  .ed-inrow{display:none;gap:8px;align-items:center;padding:8px 12px;background:var(--ed-panel2);border-top:1px solid var(--ed-line);flex:0 0 auto}
  .ed-inrow.on{display:flex}
  .ed-inrow .ed-inlbl{font:12.5px system-ui,sans-serif;color:#C3AEFF;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ed-inrow input{flex:1;min-width:0;background:#0B1129;border:1px solid var(--ed-line2);border-radius:8px;color:#eef0ff;font:14px system-ui,sans-serif;padding:9px 10px;outline:none}
  .ed-inrow button{background:var(--ed-acc);border:0;color:#fff;border-radius:8px;font:600 13px system-ui,sans-serif;padding:9px 14px;cursor:pointer}
  /* صندوق مساعد المحرر: طلب بالكتابة أو الصوت أو صورة — والموافقة قبل أي تعديل على الملف */
  .ed-ai{display:flex;gap:6px;align-items:flex-end;padding:8px 10px;background:var(--ed-panel2);border-top:1px solid var(--ed-line);flex:0 0 auto}
  .ed-ai textarea{flex:1;min-width:0;max-height:88px;resize:none;background:#0B1129;border:1px solid var(--ed-line2);border-radius:10px;color:#eef0ff;font:13.5px system-ui,sans-serif;padding:9px 10px;outline:none;line-height:1.5}
  .ed-ai textarea:focus{border-color:var(--ed-acc)}
  .ed-ai .ed-aib{width:34px;height:34px;flex:0 0 auto;display:grid;place-items:center;background:#16233A;border:1px solid var(--ed-line2);border-radius:9px;color:#C3AEFF;cursor:pointer}
  .ed-ai .ed-aib svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .ed-ai .ed-aib.on{background:#E5484D;color:#fff;border-color:transparent}
  .ed-ai .ed-aisend{width:34px;height:34px;flex:0 0 auto;display:grid;place-items:center;background:var(--ed-acc);border:0;border-radius:9px;color:#fff;cursor:pointer}
  .ed-ai .ed-aisend svg{width:17px;height:17px;fill:currentColor;stroke:none}
  .ed-ai .ed-aiimg{position:relative;flex:0 0 auto}
  .ed-ai .ed-aiimg img{width:34px;height:34px;object-fit:cover;border-radius:8px;border:1px solid var(--ed-line2);display:block}
  .ed-ai .ed-aiimg button{position:absolute;top:-6px;inset-inline-end:-6px;width:18px;height:18px;border-radius:50%;border:0;background:#E5484D;color:#fff;font:700 11px system-ui;cursor:pointer;line-height:1;padding:0}
  /* الموبايل: الصندوق بياخد سطر كامل والأزرار تحته، بدل ما يتزنق في ٢٧٠px */
  @media (max-width:719px){ .ed-ai{flex-wrap:wrap;padding:8px 8px 10px} .ed-ai textarea{flex:1 1 100%;order:-1;min-height:40px} }
  .ed-con-out .dbg{color:#8E8B9C}
  .ed-stepmark{background:rgba(255,201,60,.22);box-shadow:inset 3px 0 0 #ffc93c}
  /* نقطة التوقف: رقم السطر نفسه بيبقى أحمر — أوضح من نقطة صغيرة في هامش ضيق */
  .ed-bpline .CodeMirror-linenumber{color:#FF6B6B!important;font-weight:700}
  .ed-bpline{box-shadow:inset 3px 0 0 #E5484D}
  /* اللي المستخدم كتبه بنفسه (input) بلون أزرق، مش نفس لون مخرجات البرنامج */
  .ed-con-out .in{color:#7FB3F2}
  .ed-con-out>div{unicode-bidi:plaintext;text-align:start}
  .ed-empty{padding:8px 12px;color:#6d74a3;font:12.5px system-ui,sans-serif}
  .ed-status{padding:7px 12px;font:12.5px system-ui,sans-serif;color:#8E8B9C;border-bottom:1px solid var(--ed-line);flex:0 0 auto}
  .ed-status.ok{color:#7BE3A6}
  .ed-status.bad{color:#ff8f8f}
  /* الفلترة بين تابات النتيجة */
  /* سطر الخطأ بيفضل ظاهر في أي تاب: المستخدم مايتحبسش في تاب فاضي ويشوف «details in Errors» بس */
  .ed-console[data-v="ready"] .ed-con-out>div:not(.note):not(.err),
  .ed-console[data-v="errors"] .ed-con-out>div:not(.err):not(.out),
  .ed-console[data-v="terminal"] .ed-con-out>div:not(.out):not(.err),
  .ed-console[data-v="debug"] .ed-con-out>div:not(.dbg):not(.err){display:none}
  /* لوحة النتيجة على الجنب */
  .ed-prev-h{display:flex;align-items:center;gap:9px;padding:9px 12px;border-bottom:1px solid var(--ed-line);background:var(--ed-panel);font:600 13px system-ui,sans-serif;color:#FBFAFF;flex:0 0 auto}
  .ed-prev-h .pic{width:22px;height:22px;border-radius:7px;background:var(--ed-acc);display:grid;place-items:center;color:#fff;font-size:12px}
  .ed-prev-h .sp{margin-inline-start:auto}
  .ed-res-body{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--ed-code);position:relative}
  .ed-res-body #edTurtle{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;margin:0;padding:0;border:0;background:var(--ed-code);overflow:hidden}
  .ed-res-body #edTurtle canvas{max-width:100%;max-height:100%;width:auto;height:auto;display:block;background:var(--ed-code)}
  .ed-preview iframe{flex:1;border:0;background:#fff;width:100%}
  .ed-console.gfx #edTurtle{flex:1 1 0;min-height:0;display:flex;align-items:center;justify-content:center;margin:0;padding:0;border:0;background:var(--ed-code);overflow:hidden}
  .ed-console.gfx #edTurtle canvas{max-width:100%;max-height:100%;width:auto;height:auto;border-radius:0;background:var(--ed-code)}
  .ed-console.gfx #edOut{flex:0 0 auto;max-height:34%;overflow:auto;border-top:1px solid var(--ed-line)}
  /* تكبير النتيجة */
  .ed-root.wide.resmax .ed-main{flex:0 0 0 !important;width:0 !important;overflow:hidden}
  .ed-root.wide.resmax .ed-resize{display:none}
  /* قايمة اللغة */
  .ed-sheet{position:absolute;top:58px;left:50%;transform:translateX(-50%);background:var(--ed-panel2);border:1px solid var(--ed-line2);border-radius:12px;padding:6px;z-index:14;min-width:210px;box-shadow:0 18px 40px rgba(0,0,0,.55);display:flex;flex-direction:column;gap:2px}
  .ed-sheet button{display:flex;align-items:center;justify-content:space-between;gap:10px;background:none;border:0;color:#eef0ff;font:13px system-ui,sans-serif;padding:8px 10px;border-radius:8px;cursor:pointer;text-align:start}
  .ed-sheet button:hover{background:#141728}
  .ed-sheet button i{color:#6d74a3;font-style:normal;font-size:11.5px}
  .ed-toast{position:absolute;bottom:18px;left:50%;transform:translateX(-50%);background:#1A1B26;border:1px solid #2A2C3D;color:#eef0ff;font:13px system-ui,sans-serif;padding:8px 14px;border-radius:10px;z-index:20}
  .ed-menu{position:absolute;right:10px;top:56px;background:var(--ed-panel2);border:1px solid var(--ed-line2);border-radius:12px;padding:6px;z-index:13;display:none;min-width:200px;box-shadow:0 18px 40px rgba(0,0,0,.55)}
  .ed-menu.on{display:block}
  .ed-menu button{display:block;width:100%;text-align:right;background:none;border:0;color:#eef0ff;padding:9px 10px;border-radius:8px;font-size:13px;font-family:system-ui,sans-serif;cursor:pointer}
  .ed-menu button:hover{background:#141728}
  /* CodeMirror theme */
  .CodeMirror pre.CodeMirror-line,.CodeMirror pre.CodeMirror-line-like{padding-right:23px}
  .CodeMirror{height:100%;background:var(--ed-code);color:#eef0ff;font-family:Roboto,'Roboto Mono',system-ui,-apple-system,'Segoe UI',sans-serif;font-weight:400;font-size:15px;line-height:17.7px;letter-spacing:0}
  .CodeMirror-gutters{background:var(--ed-code);border-right:1px solid var(--ed-line);min-width:43px}
  .CodeMirror-linenumber{color:#6d74a3;min-width:38px;padding:0 5px 0 3px;text-align:right;font-size:15px}
  .CodeMirror-cursor{border-left:2px solid #fff}
  .CodeMirror-selected{background:#2A1E52 !important}
  .ed-root .CodeMirror .cm-keyword,.ed-root .CodeMirror .cm-operator.cm-keyword{color:#A78BFA}
  .ed-root .CodeMirror .cm-string,.ed-root .CodeMirror .cm-string-2{color:#A9D98C}
  .ed-root .CodeMirror .cm-comment,.ed-root .CodeMirror .cm-quote{color:#6d74a3}
  .ed-root .CodeMirror .cm-number,.ed-root .CodeMirror .cm-atom{color:#F0B37E}
  .ed-root .CodeMirror .cm-def{color:#E8DFA8}
  .ed-root .CodeMirror .cm-variable,.ed-root .CodeMirror .cm-variable-2,.ed-root .CodeMirror .cm-variable-3,.ed-root .CodeMirror .cm-property,.ed-root .CodeMirror .cm-attribute,.ed-root .CodeMirror .cm-builtin,.ed-root .CodeMirror .cm-tag,.ed-root .CodeMirror .cm-operator{color:#E9EDF2}
  .ed-root .CodeMirror .cm-meta{color:#8E8B9C}
  .ed-root .CodeMirror .cm-error{color:#ff8f8f;border-bottom:1px dotted #ff8f8f}
  .ed-root .CodeMirror .CodeMirror-activeline-background{background:rgba(118,67,255,.08)}
  .ed-root .CodeMirror .CodeMirror-linebackground{background:transparent}
  .ed-root .CodeMirror .cm-header,.ed-root .CodeMirror .cm-link{color:#FFDC68}
  .CodeMirror-matchingbracket{color:#C3AEFF !important;border-bottom:1px solid #C3AEFF}
  .CodeMirror-hints{background:var(--ed-panel2);border:1px solid var(--ed-line2);color:#eef0ff;font-family:ui-monospace,monospace}
  .CodeMirror-hint-active{background:#2A1E52}
  .ed-find{display:none;gap:6px;align-items:center;background:var(--ed-panel2);border-top:1px solid var(--ed-line);padding:6px 8px}
  .ed-find input{flex:1;min-width:0;background:var(--ed-panel);border:1px solid var(--ed-line2);border-radius:7px;color:#eef0ff;padding:6px 8px;font-family:ui-monospace,monospace;font-size:13px}
  .ed-find button{background:#2A1E52;border:0;color:#fff;border-radius:7px;padding:6px 9px;font-size:12px;font-family:system-ui,sans-serif;cursor:pointer}
  .ed-find button[data-f="x"]{background:#242634}
  /* شريط الرموز السريع: أزرار لمس مريحة، وبيظهر على الموبايل بس (التابلت/اللابتوب عندهم كيبورد). */
  .ed-root .ed-quick{display:none;background:var(--ed-panel);border-top:1px solid var(--ed-line);padding:6px 8px;gap:6px;box-sizing:border-box;position:relative;z-index:7}
  .ed-root .ed-quick button{flex:1;min-height:38px;background:#141728;border:1px solid #33386b;
    border-radius:9px;color:#eef0ff;font:600 14px ui-monospace,monospace;cursor:pointer;padding:0}
  .ed-root .ed-quick button:active{background:rgba(139,92,246,.35)}
  @media (min-width:720px){ .ed-root .ed-quick{display:none} }
  @media (max-width:719px){ .ed-root .ed-quick{display:flex} }
  /* شريط الحالة السفلي: دايماً ظاهر، 24px، ومش بيعطل أي حاجة فوقه. */
  .ed-root .ed-statbar{display:flex;align-items:center;gap:8px;justify-content:space-between;height:24px;flex:0 0 24px;
    padding:0 10px;box-sizing:border-box;background:#070916;border-top:1px solid var(--ed-line);
    font:500 10.5px system-ui,sans-serif;color:#8E8B9C;overflow:hidden;white-space:nowrap;position:relative;z-index:7}
  .ed-root .ed-statbar .st-eng{overflow:hidden;text-overflow:ellipsis}
  .ed-root .ed-statbar .st-right{display:flex;align-items:center;gap:5px;flex:0 0 auto;color:#C9C4DC}
  .ed-root .ed-statbar .st-right i{opacity:.5;font-style:normal}
  .ed-root .ed-statbar .st-right b{font-weight:700;color:#eef0ff}
  .ed-root .ed-statbar .st-right #edSavedSt.bad{color:#fca5a5}
  @media (max-width:719px){ .ed-root .ed-statbar .st-eng{display:none} }
  .ed-keys{display:flex;background:var(--ed-panel);border-top:1px solid var(--ed-line)}
  .ed-keys button{flex:1;background:none;border:0;border-right:1px solid #262a52;color:#eef0ff;font-size:13px;padding:8.75px 0;font-family:ui-monospace,monospace;cursor:pointer}
  .ed-keys button:last-child{border-right:0}
  /* شريط المفاتيح للموبايل بس. على التابلت واللابتوب فيه كيبورد حقيقي. */
  @media (min-width:720px){ .ed-keys{display:none} }
  /* ---------- تابلت ولابتوب: IDE كامل ---------- */
  @media (min-width:720px){
    .ed-work{gap:8px;padding:8px;box-sizing:border-box}
    .ed-rail{display:flex;flex:0 0 66px;width:66px;flex-direction:column;gap:4px;background:var(--ed-panel);border:1px solid var(--ed-line);border-radius:var(--ed-r);padding:8px 6px;box-sizing:border-box}
    .ed-rail button{display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:0;color:var(--ed-mute);font:10.5px system-ui,sans-serif;padding:9px 0;border-radius:10px;cursor:pointer;font-family:system-ui,sans-serif}
    .ed-rail button svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .ed-rail button:hover{background:#0f1119;color:#D7D3E4}
    .ed-rail button.on{background:var(--ed-acc2);color:#C3AEFF}
    .ed-side.on{display:block;flex:0 0 186px;width:186px;border:1px solid var(--ed-line);border-radius:var(--ed-r);box-sizing:border-box}
    .ed-main{border:1px solid var(--ed-line);border-radius:var(--ed-r);overflow:hidden;background:var(--ed-panel)}
    .ed-resize{display:block}
    .ed-preview{display:flex;flex:1 1 0;min-width:0;border:1px solid var(--ed-line);border-radius:var(--ed-r);overflow:hidden}
    /* 71px كانت بتكفي الهيدر (40) وشريط التبويبات (30) وبس، فالناتج كان بيتحط برّا اللوحة
       ويختفي: على ٨٢٠ و١٢٨٠ كان مفيش أي سطر ناتج ظاهر (0 صفوف مرئية). ١٧٦px = هيدر + تبويبات + ~١٠٠ ناتج. */
    .ed-console{display:flex;flex:0 0 176px;border:1px solid var(--ed-line);border-radius:var(--ed-r);overflow:hidden}
    /* الكود مش بيلتف على الشاشات الكبيرة: السطر الطويل بيتزحلق أفقيًا زي أي محرر حقيقي. */
    .CodeMirror pre.CodeMirror-line,.CodeMirror pre.CodeMirror-line-like{white-space:pre;word-break:normal}
  }

  /* تابلت: الكود بيلتف زي المرجع، بدل ما يتقطع على اليمين (بعد قاعدة الديسكتوب عشان تكسبها) */
  @media (min-width:720px) and (max-width:1099px){
    .CodeMirror pre.CodeMirror-line,.CodeMirror pre.CodeMirror-line-like{white-space:pre-wrap;word-break:break-word}
    .ed-top{padding-left:18px}
  }
  /* ---------- الموبايل: صفحة الكود وصفحة النتيجة ---------- */
  /* الموبايل مش نسخة مصغّرة: تلات شاشات مستقلة زي مرجع محمد. */
  .ed-mtop,.ed-mpillrow,.ed-mbot,.ed-mcard,.ed-mresbar,.ed-mtitle,.ed-mgfx,.ed-mreslang{display:none}
  @media (max-width:719px){
    .ed-mob{display:grid}
    .ed-top{display:none}
    /* على الموبايل التاب بقى كبسولة فوق الكود، فشريط التابات القديم بيتشال */
    .ed-tabs{display:none}
    /* مقاسات مرجع محمد بعد التطبيع لعرض 390: هيدر 66px · تابات 40px · شريط سفلي 73px
       والفراغ تحته 35px · ومساحة الكود كحلي #070916 مش أسود فحمة. */
    .ed-mtop{display:flex;align-items:center;gap:10px;padding:0 12px;height:66px;box-sizing:border-box;background:#12122A;border-bottom:1px solid var(--ed-line)}
    .ed-mic{width:34px;height:34px;display:grid;place-items:center;background:none;border:0;color:#C9C4DC;border-radius:9px;cursor:pointer}
    .ed-mic.acc{color:#A78BFA}
    /* لوجو بايثون جوه التاب/كبسولة اللغة: صندوق 16px صريح عشان مايتداخلش مع النص */
    .ed-mtab .fi,.ed-mlang .fi{width:16px;height:16px;flex:0 0 16px;display:inline-flex;align-items:center;justify-content:center;border-radius:0;background:transparent!important;box-shadow:none!important;border:0!important;padding:0!important;outline:0!important}
    .ed-mtab .fi svg,.ed-mlang .fi svg{width:16px;height:16px;display:block;background:transparent!important;border:0!important}
    .ed-mic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
    .ed-mlogo{width:28px;height:28px;display:grid;place-items:center;color:#A78BFA}
    .ed-mlogo svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
    .ed-mbrand{display:flex;flex-direction:column;line-height:1.15;direction:ltr}
    .ed-mbrand b{font:700 16px system-ui,sans-serif;color:#fff}
    .ed-mbrand i{font:11px system-ui,sans-serif;color:#A78BFA;font-style:normal}
    .ed-mtop .sp{margin-inline-start:auto}
    /* مؤشر الفهرسة على الموبايل: الشريط العلوي القديم مخفي هنا، فالمؤشر ليه مكان في شريط الموبايل */
    .ed-idx.m{display:block;max-width:124px;font:11px system-ui,sans-serif;color:#A78BFA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ed-idx.m.wait{color:#fbbf24}
    .ed-idx.m.ok{color:#37d67a}
    .ed-idx.m.bad{color:#fca5a5}
    .ed-save-m{font:11px system-ui,sans-serif;white-space:nowrap;max-width:52px;overflow:hidden;text-overflow:ellipsis;color:#8E8B9C}
    .ed-save-m.bad{color:#fca5a5}
    .ed-mpillrow{display:flex;align-items:flex-end;gap:8px;padding:0 12px;height:40px;box-sizing:border-box;background:#12122A}
    .ed-mtab{display:flex;align-items:center;gap:6px;height:39px;min-width:137px;box-sizing:border-box;background:#070916;border:1px solid var(--ed-acc);border-bottom:0;border-radius:11px 11px 0 0;padding:0 12px;font:700 13px system-ui,sans-serif;color:#fff;direction:ltr;max-width:58vw;box-shadow:0 -2px 0 var(--ed-acc) inset;margin-inline-start:6px}
    .ed-mtab b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
    .ed-mx{background:none;border:0;color:#A78BFA;font-size:16px;line-height:1;padding:0 2px;cursor:pointer}
    .ed-mplus{width:30px;height:30px;background:none;border:0;color:#C9C4DC;font-size:20px;cursor:pointer}
    .ed-mpillrow .sp{margin-inline-start:auto}
    .ed-mlang{display:flex;align-items:center;gap:6px;background:rgba(139,92,246,.12);border:1px solid rgba(139,92,246,.42);border-radius:999px;padding:7px 12px;color:#EDE9FE;font:600 12.5px system-ui,sans-serif;cursor:pointer}
    .ed-mbot{display:flex;align-items:center;justify-content:space-between;gap:2px;position:fixed;left:10px;right:10px;bottom:35px;height:73px;box-sizing:border-box;z-index:6;background:var(--ed-panel2);border:1px solid var(--ed-line2);border-radius:999px;padding:8px 10px;box-shadow:0 10px 30px rgba(0,0,0,.55)}
    /* الشريط السفلي: أيقونات بنفسجية + فواصل رأسية رفيعة بين العناصر */
    .ed-mbot>button{display:flex;flex-direction:column;align-items:center;gap:3px;background:none;border:0;border-inline-end:1px solid #262a52;color:#A78BFA;font:10.5px system-ui,sans-serif;padding:4px 6px;border-radius:10px;cursor:pointer;flex:1}
    .ed-mbot>button:last-child{border-inline-end:0}
    .ed-mbot>button.ed-mrun{border-inline-end:0;flex:0 0 auto}
    .ed-mbot svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .ed-mbot>button{min-height:40px;justify-content:center}
    .ed-mbot>button span{font-size:12px}
    .ed-mbot .ed-mrun{width:56px;height:56px;border-radius:50%;background:#10B981;color:#04120C;justify-content:center;box-shadow:0 6px 18px -6px rgba(16,185,129,.8);margin-top:-18px}
    .ed-mbot .ed-mrun:active{transform:scale(.95)}
    .ed-mbot .ed-mrun svg{width:24px;height:24px;fill:currentColor;stroke:none}
    /* شاشة النتيجة */
    .ed-console .ed-mtitle{display:block;font:700 17px system-ui,sans-serif;color:#fff;margin-inline-start:4px}
    .ed-console .ed-mgfx{display:none;gap:4px;align-items:center}
    .ed-console.gfx .ed-mgfx{display:flex}
    .ed-console.gfx .ed-mreslang{display:none}
    .ed-console .ed-mreslang{display:flex;align-items:center;gap:6px;background:rgba(139,92,246,.12);border:1px solid rgba(139,92,246,.42);border-radius:999px;padding:6px 11px;color:#EDE9FE;font:600 12px system-ui,sans-serif;cursor:pointer}
    .ed-console .ed-con-tab{display:none}
    .ed-console .ed-con-h{padding:8px 10px;gap:8px;background:var(--ed-panel2);border-bottom:1px solid var(--ed-line)}
    /* ألوان شاشة النتيجة النصية من مرجع محمد بعد التطبيع: صفحة #040710 · هيدر #0B1129 ·
       جوه الكارت #02050E · حدود #1E2F5B · فاصل #373C53 · شريط سفلي #03060F · أخضر ليموني #67F042 */
    .ed-console:not(.gfx){background:#040710}
    .ed-console:not(.gfx) .ed-con-h{background:#0B1129;height:47px;box-sizing:border-box}
    .ed-console:not(.gfx) .ed-con-out{background:#040710}
    .ed-console:not(.gfx) .ed-con-out .note{color:#67F042}
    .ed-console:not(.gfx) .ed-con-out .in{color:#3F558E}
    .ed-console:not(.gfx) .ed-mfin{color:#67F042}
    .ed-mcard{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:10px 12px 0;padding:12px;border:1px solid rgba(139,92,246,.55);border-bottom-color:#373C53;border-radius:12px;background:#02050E;white-space:nowrap}
    .ed-mcard .ed-mwhy{flex:0 0 100%;white-space:normal;direction:rtl;text-align:right;color:#ffc9c9;font:400 12px/1.7 system-ui,-apple-system,sans-serif}
    .ed-mcard .ed-mct{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ed-mcard .ed-ms{flex:0 0 auto}
    .ed-mcard .ed-mok{width:24px;height:24px;border-radius:50%;background:#67F042;color:#04210F;display:grid;place-items:center;font:800 14px system-ui;flex:0 0 24px}
    .ed-mcard .ed-mct{color:#67F042;font:600 12.5px ui-monospace,monospace}
    .ed-mcard .ed-ms{margin-inline-start:auto;color:#B9B3CE;font:12px ui-monospace,monospace}
    .ed-mcard.bad{border-color:rgba(239,68,68,.5)}
    .ed-mcard.bad .ed-mok{background:#EF4444;color:#fff}
    .ed-mcard.bad .ed-mct{color:#ff9b9b}
    .ed-mfin{color:#7BE3A6;font:600 13px ui-monospace,monospace;padding-top:6px}
    .ed-mfin .ed-cur{display:inline-block;width:8px;height:15px;background:#C9CCD6;vertical-align:-2px}
    @keyframes edblink{50%{opacity:0}}
    .ed-mresbar{display:flex;gap:0;margin:0 12px 16px;padding:0;border:1px solid #1E2F5B;border-radius:999px;background:#03060F;overflow:hidden}
    .ed-mresbar>button{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;background:none;border:0;border-inline-end:1px solid #262b47;border-radius:0;color:#EDE9FE;font:600 12.5px system-ui,sans-serif;padding:13px 6px;cursor:pointer}
    .ed-mresbar>button svg{width:17px;height:17px;fill:none;stroke:#A78BFA;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .ed-mresbar>button>span{color:#A78BFA;font-size:15px}
    .ed-mresbar>button:last-child{border-inline-end:0}
    .ed-console.gfx .ed-mcard,.ed-console.gfx .ed-mresbar,.ed-console.gfx #edOut,.ed-console.gfx .ed-status,.ed-console.gfx .ed-empty,.ed-console.gfx .ed-mfin{display:none}
    .ed-console.gfx .ed-con-out{flex:1}
    /* شريط المفاتيح بيتفتح من زرار Keyboard بدل ما ياخد مساحة دايمًا */
    .ed-keys{display:none}
    .ed-keys.on{display:flex}
    .ed-root:has(.ed-console.on) .ed-mbot{display:none}
    .ed-root:has(.ed-console.on) .ed-mpillrow{display:none}
    /* شاشة النتيجة بتبدأ بـ«← Result» — مفيش شريط المنصة فوقها زي المرجع */
    .ed-root:has(.ed-console.on) .ed-mtop{display:none}
    .ed-console .ed-con-h>.ed-ic{display:none}
    .ed-console .ed-con-h>.ed-ic[data-a="conback"]{display:grid;place-items:center;width:34px;height:34px;font-size:20px;color:#fff;background:none;border:0}
    .ed-console .ed-status{display:none}
    .ed-console .ed-con-h .ed-mgfx .ed-ic{display:grid;width:32px;height:32px;place-items:center;background:none;border:0;color:#C9C4DC}
    .ed-console .ed-con-h .ed-mgfx .ed-ic svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .ed-right{display:contents}
    /* مساحة الكود على الموبايل كحلي زي المرجع، مش أسود فحمة */
    .CodeMirror,.CodeMirror-gutters{background:#070916}
    /* خط الكود على الموبايل أكبر من الديسكتوب، زي قياس المرجع: ارتفاع سطر ~26px */
    .ed-root .CodeMirror{font-size:13px !important;line-height:19px !important}
    .CodeMirror-gutters{border-right:1px solid #111420}
    .CodeMirror pre.CodeMirror-line,.CodeMirror pre.CodeMirror-line-like{white-space:pre-wrap;word-break:break-word}
    /* السطر الملفوف بيكمّل بمسافة بادئة تحت التعبير نفسه، مش بيرجع لأول عمود (hanging indent) */
    .CodeMirror pre.CodeMirror-line,.CodeMirror pre.CodeMirror-line-like{padding-left:3.2ch;text-indent:-3.2ch}
    .ed-root:has(.ed-console.on) .ed-rowtop{display:none}
    .ed-root:has(.ed-console.on) .ed-console{display:flex;flex:1 1 auto}
    .ed-root:has(.ed-console.on) .ed-keys{display:none}
  }
  @media (max-width:400px){ .ed-brand b{display:none} }

  /* ================= ثيم Nexora Lab (مأخوذ من ملف المرجع اللي محمد بعته) ================= */
  .ed-root{
    --ed-bg:#070812;--ed-panel:#101228;--ed-panel2:#151736;--ed-line:#262a52;--ed-line2:#33386b;
    --ed-mute:#9aa1c7;--ed-acc:#ffd343;--ed-acc-h:#e6bd2f;--ed-acc-soft:#33386b;--ed-acc2:#1b1f45;
    --ed-code:#0a0c1d;--ed-r:12px;--lab-mut2:#6d74a3;--lab-txt:#eef0ff;
    background:var(--ed-bg);color:var(--lab-txt)}
  .ed-root .ed-top{height:auto;min-height:58px;padding:8px 10px;gap:8px;box-sizing:border-box;
    background:linear-gradient(90deg,rgba(16,18,40,.92),#171a3a);border-bottom:1px solid var(--ed-line)}
  .ed-root .ed-brand{gap:9px}
  .ed-root .ed-brand svg{width:40px;height:40px;padding:0;box-sizing:border-box;color:#0b0d1f;
    background:linear-gradient(135deg,#ffd343,#4b8bbe);border-radius:12px;box-shadow:0 0 22px rgba(255,211,67,.35)}
  .ed-root .ed-brand b{font:900 15px system-ui,sans-serif;letter-spacing:.2px;color:var(--lab-txt)}
  .ed-root .ed-lang{height:40px;border-radius:11px;border:1px solid var(--ed-line);background:#151736;
    color:var(--ed-mute);font:700 12.5px system-ui,sans-serif;padding:0 12px}
  .ed-root .ed-ic{width:40px;height:40px;border-radius:11px;border:1px solid var(--ed-line);
    background:#151736;color:var(--ed-mute);padding:0;display:grid;place-items:center;transition:.2s}
  .ed-root .ed-ic:hover{border-color:var(--ed-acc);color:var(--ed-acc)}
  .ed-root .ed-ic.on{color:var(--ed-acc);border-color:var(--ed-acc);background:rgba(255,211,67,.12)}
  .ed-root .ed-save{height:40px;border-radius:11px;border:1px solid var(--ed-line);background:#151736;
    color:var(--lab-txt);font:700 12.5px system-ui,sans-serif;padding:0 12px}
  .ed-root .ed-runbtn{height:42px;border-radius:12px;padding:0 20px;font:900 15px system-ui,sans-serif;
    color:#04150a;background:linear-gradient(135deg,#4ade80,#16a34a);
    box-shadow:0 4px 24px rgba(34,197,94,.45),inset 0 1px 0 rgba(255,255,255,.5)}
  .ed-root .ed-runbtn:hover{transform:translateY(-1px);box-shadow:0 8px 30px rgba(34,197,94,.6)}
  .ed-root .ed-runbtn:active{transform:scale(.97)}
  .ed-root .ed-tabs{background:rgba(16,18,40,.55);padding:6px 8px 0;gap:2px;border-bottom:1px solid var(--ed-line)}
  .ed-root .ed-tab{border-radius:11px 11px 0 0;border:1px solid transparent;border-bottom:0;padding:8px 13px;
    min-height:38px;font:12px "JetBrains Mono",ui-monospace,Menlo,monospace;color:var(--ed-mute);background:none;position:relative}
  .ed-root .ed-tab:hover{color:var(--lab-txt)}
  .ed-root .ed-tab.on{background:var(--ed-code);color:var(--lab-txt);border-color:var(--ed-line);box-shadow:none;font-weight:700}
  .ed-root .ed-tab.on::before{content:"";position:absolute;top:0;left:12px;right:12px;height:2.5px;border-radius:99px;
    background:linear-gradient(90deg,#ffd343,#4b8bbe);box-shadow:0 0 10px rgba(255,211,67,.7)}
  .ed-root .ed-plus{color:var(--ed-mute)}
  .ed-root .ed-quick{display:flex;flex:0 0 auto;gap:4px;padding:4px 6px;overflow-x:auto;scrollbar-width:none;
    border-top:1px solid var(--ed-line);background:rgba(16,18,40,.8);direction:ltr;position:relative;z-index:7}
  .ed-root .ed-quick::-webkit-scrollbar{display:none}
  .ed-root .ed-quick button{flex:0 0 auto;min-width:38px;height:38px;padding:0 8px;border-radius:9px;
    border:1px solid var(--ed-line);background:var(--ed-panel2);color:var(--lab-txt);
    font:700 13.5px "JetBrains Mono",ui-monospace,Menlo,monospace;transition:.15s}
  .ed-root .ed-quick button:hover{border-color:var(--ed-acc);color:var(--ed-acc)}
  .ed-root .ed-quick button:active{transform:scale(.93)}
  .ed-root .ed-quick button[data-q="Tab"]{min-width:auto;font-size:11px;color:var(--ed-mute)}
  .ed-root .ed-statbar{display:flex;align-items:center;gap:9px;justify-content:flex-start;flex:0 0 auto;
    min-height:25px;padding:2px 10px;font:800 10.5px system-ui,sans-serif;color:#9aa1c7;direction:ltr;
    background:#101228;border-top:1px solid #262a52;overflow:hidden;white-space:nowrap;
    padding-bottom:calc(2px + max(env(safe-area-inset-bottom,0px),0px))}
  .ed-root .ed-statbar .st-eng{overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;font-weight:800;text-align:right;direction:rtl}
  .ed-root .ed-statbar .st-right{display:flex;align-items:center;gap:9px;flex:0 0 auto;color:#9aa1c7}
  .ed-root .ed-statbar .st-right i{opacity:.55;font-style:normal}
  .ed-root .ed-statbar .st-right b{font-weight:900;font-family:"JetBrains Mono",monospace}
  .ed-root .ed-statbar .st-right span{font-weight:800}

  /* ===== 2026-12-19: مطابقة شريط المرجع على الموبايل بالحرف ===== */
  @media (max-width:719px){
    .ed-root .ed-mtop{height:48px;gap:6px;padding:0 8px;background:linear-gradient(90deg,#12142e,#171a3a)}
    .ed-root .ed-mback,.ed-root .ed-mic{width:32px;height:32px;flex:0 0 32px;display:grid;place-items:center;
      border-radius:9px;border:0;background:none;color:#cfd6ff;
      font:800 16px system-ui,sans-serif;padding:0}
    .ed-root .ed-mback svg,.ed-root .ed-mic svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .ed-root .ed-mbrand{flex:1 1 auto;display:block;flex-direction:row;text-align:right;white-space:nowrap;
      overflow:hidden;text-overflow:ellipsis;font-size:15px;line-height:1.2;direction:ltr;min-width:0}
    .ed-root .ed-mbrand b{font:800 15px system-ui,sans-serif;color:#FBFAFF}
    .ed-root .ed-mbrand i{font:800 15px system-ui,sans-serif;color:#FBFAFF;font-style:normal}
    .ed-root .ed-mlogo{display:none}
    .ed-root .ed-mrun{height:34px;padding:0 12px;flex:0 0 auto;font:900 13.5px system-ui,sans-serif;
      border-radius:11px;display:flex;align-items:center;gap:6px}
    .ed-root .ed-mrun svg{width:13px;height:13px;fill:#04150a}
    .ed-root .ed-note{display:block;margin:7px 10px;padding:6px 10px;border-radius:10px;
      background:#12141f;border:1px solid var(--ed-line2);text-align:center;
      font:800 11px system-ui,sans-serif;color:#b9c0e0}
    .ed-root .ed-mpillrow{height:38px;align-items:center;gap:7px;padding:0 10px;background:#0b0d1f;
      border-bottom:1px solid var(--ed-line)}
    .ed-root .ed-mtab{height:27px;min-width:0;max-width:50vw;border-radius:9px;border:1px solid var(--ed-line2);
      background:var(--ed-panel2);box-shadow:none;padding:0 9px;font:800 11.5px system-ui,sans-serif;
      color:var(--lab-txt);margin:0;display:flex;align-items:center;gap:6px}
    .ed-root .ed-mtab .fi{width:14px;height:14px;display:flex}
    .ed-root .ed-mtab .fi svg{width:14px;height:14px}
    .ed-root .ed-mx{background:none;border:0;color:rgba(154,161,201,.6);font:700 11.5px/1 system-ui,sans-serif;
      padding:0;margin-inline-start:1px;width:12px;text-align:center;cursor:pointer}
    .ed-root .ed-mx:active{color:#cfd6ff}
    .ed-root .ed-mplus,.ed-root .ed-mlang{display:none}
    .ed-root .ed-mcopy{flex:0 0 auto;background:#141728;border:1px solid #33386b;
      color:#eef0ff;font:800 11.5px system-ui,sans-serif;border-radius:9px;padding:5px 11px;cursor:pointer}
    .ed-root .ed-mcopy:active{background:rgba(255,211,67,.18);border-color:var(--ed-acc);color:var(--ed-acc)}
    .ed-root .ed-mline{flex:0 0 auto;color:#8f96bd;font:800 11.5px system-ui,sans-serif;direction:rtl}
    .ed-root .ed-statbar{height:25px;min-height:25px;flex:0 0 25px}
    .ed-root .ed-guestbar{font-size:11px;padding:6px 10px}
  }
  .ed-root .ed-statbar .st-right #edSavedSt.bad{color:#7f1d1d}
  .ed-root .CodeMirror{background:var(--ed-code);color:var(--lab-txt);font-family:"JetBrains Mono",ui-monospace,Menlo,monospace;font-size:13.5px;line-height:1.65}
  .ed-root .CodeMirror-gutters{background:rgba(16,18,40,.4);border-right:1px solid var(--ed-line);color:var(--lab-mut2)}
  .ed-root .CodeMirror-linenumber{color:var(--lab-mut2)}
  .ed-root .CodeMirror-cursor{border-left:2px solid var(--ed-acc)}
  .ed-root .CodeMirror-selected{background:rgba(255,211,67,.22)}
  .ed-root .CodeMirror-activeline-background{background:rgba(255,211,67,.08);border-top:1px solid rgba(255,211,67,.22);border-bottom:1px solid rgba(255,211,67,.22)}
  .ed-root .CodeMirror .cm-keyword,.ed-root .CodeMirror .cm-operator.cm-keyword{color:#c792ea}
  .ed-root .CodeMirror .cm-string,.ed-root .CodeMirror .cm-string-2{color:#a5e075}
  .ed-root .CodeMirror .cm-comment,.ed-root .CodeMirror .cm-quote{color:#5f6a9a}
  .ed-root .CodeMirror .cm-number,.ed-root .CodeMirror .cm-atom{color:#f78c6c}
  .ed-root .CodeMirror .cm-def{color:#ffcb6b}
  .ed-root .CodeMirror .cm-variable,.ed-root .CodeMirror .cm-variable-2,.ed-root .CodeMirror .cm-variable-3,
  .ed-root .CodeMirror .cm-property,.ed-root .CodeMirror .cm-attribute,.ed-root .CodeMirror .cm-builtin,
  .ed-root .CodeMirror .cm-tag,.ed-root .CodeMirror .cm-operator{color:#eef0ff}
  .ed-root .CodeMirror .cm-meta{color:#9aa1c7}
  .ed-root .CodeMirror .cm-header,.ed-root .CodeMirror .cm-link{color:#ffd343}
  .ed-root .ed-mbot{display:none!important}
  @media (max-width:719px){
    .ed-root .ed-mtop{display:flex;align-items:center;gap:5px;padding:4px 6px;flex:0 0 auto;
      background:linear-gradient(90deg,rgba(16,18,40,.95),#171a3a);border-bottom:1px solid var(--ed-line)}
    .ed-root .ed-mtop .ed-mic{width:38px;height:38px;border-radius:11px;border:1px solid var(--ed-line);
      background:rgba(21,23,54,.85);color:var(--ed-mute);padding:0;display:grid;place-items:center;flex:0 0 auto}
    .ed-root .ed-mtop .ed-mic svg{width:18px;height:18px}
    .ed-root .ed-mtop .ed-mback{width:38px;height:38px;border-radius:11px;border:1px solid var(--ed-line);
      background:rgba(21,23,54,.85);color:var(--lab-txt);display:grid;place-items:center;font:900 15px system-ui;padding:0}
    .ed-root .ed-mtop .ed-mlogo{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;flex:0 0 auto;
      background:linear-gradient(135deg,#ffd343,#4b8bbe);color:#0b0d1f;box-shadow:0 0 18px rgba(255,211,67,.4)}
    .ed-root .ed-mtop .ed-mlogo svg{width:19px;height:19px}
    .ed-root .ed-mtop .ed-mbrand b{font:900 13.5px system-ui,sans-serif;color:var(--lab-txt)}
    .ed-root .ed-mtop .ed-mbrand i{font:900 13.5px system-ui,sans-serif;font-style:normal;
      background:linear-gradient(90deg,#ffd343,#4b8bbe);-webkit-background-clip:text;background-clip:text;color:transparent}
    .ed-root .ed-mtop .ed-mrun{height:38px;border-radius:12px;padding:0 14px;display:flex;align-items:center;gap:6px;
      font:900 14px system-ui,sans-serif;color:#04150a;background:linear-gradient(135deg,#4ade80,#16a34a);
      box-shadow:0 4px 18px rgba(34,197,94,.4),inset 0 1px 0 rgba(255,255,255,.45);border:0}
    .ed-root .ed-mtop .ed-mrun svg{width:15px;height:15px;fill:currentColor;stroke:none}
    .ed-root .ed-tabs{padding:3px 6px 0}
    .ed-root .ed-tab{min-height:34px;padding:5px 10px;font-size:11.5px}
  }

  /* ---------- تكميل مطابقة المرجع: إخفاء زر الإغلاق العائم على الموبايل (بقى فيه زر رجوع)،
     ارتفاع الشريط العلوي زي المرجع، وسطر الملاحظة تحت الشريط ---------- */
  .ed-root .ed-guestbar{display:flex;align-items:center;justify-content:center;gap:8px;padding:7px 12px;
    background:linear-gradient(90deg,rgba(255,211,67,.18),rgba(255,211,67,.05));border-bottom:1px solid rgba(255,211,67,.45);
    color:#ffe89a;font:800 11.5px system-ui,sans-serif;direction:rtl;text-align:center;flex:0 0 auto}
  .ed-root .ed-note{display:none}
  @media (max-width:719px){
    /* زر الإغلاق كان مخفي على الموبايل اعتمادًا على «زر رجوع» — محمد (٢١ ديسمبر ١١ م) قال إن
       المحرر بيفتح من غير زرار إغلاق ولازم ريفريش. بقى ظاهر على الموبايل بحجم مناسب. */
    .ed-root .ed-close{display:flex!important;align-items:center;justify-content:center;top:8px!important;right:8px!important;width:34px!important;height:34px!important;font-size:15px!important}
    .ed-root .ed-mtop{height:auto;min-height:46px;padding:4px 6px}
    .ed-root .ed-note{display:block;text-align:center;font:800 10.5px system-ui,sans-serif;color:#8f96bd;
      padding:4px 10px;border-bottom:1px solid var(--ed-line);background:rgba(16,18,40,.55);
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  }
  /* محمد طلب إن مساحة الكود تبقى نضيفة: مفيش أي خطوط رأسية جوه الكود خالص.
     أرقام السطور والفاصل بتاعها بس هما اللي بيفضلوا. */
  .ed-root .CodeMirror-lines{background-image:none}

  /* قايمة ☰ بشكل المرجع: نفس السطح والحدود، وقابلة للسكرول لأنها طويلة على الموبايل */
  .ed-root .ed-menu{background:linear-gradient(180deg,rgba(21,23,54,.98),rgba(16,18,40,.98));
    border:1px solid var(--ed-line2);border-radius:14px;box-shadow:-18px 0 50px rgba(0,0,0,.5);
    padding:6px;max-height:calc(100dvh - 66px);overflow-y:auto;z-index:30}
  .ed-root .ed-menu button{font:700 12.5px system-ui,sans-serif;color:var(--lab-txt);padding:10px 11px;border-radius:10px}
  .ed-root .ed-menu button:hover{background:rgba(255,211,67,.12);color:var(--ed-acc)}
  @media (max-width:719px){ .ed-root .ed-menu{left:8px;right:8px;top:auto;bottom:8px;max-height:78dvh;min-width:0} }

  /* لوحة الملفات على الموبايل: كانت عمود جوه الصف بيعصّر الكود، بقت لوحة بتتزحلق فوق الكود
     زي panel في المرجع. */
  @media (max-width:719px){
    .ed-root .ed-work{position:relative}
    .ed-root .ed-side{position:absolute;top:0;bottom:0;inset-inline-start:0;width:min(320px,86vw);z-index:40;
      background:#151736;background-image:linear-gradient(180deg,#151736,#101228);
      border-inline-end:1px solid var(--ed-line2);box-shadow:-18px 0 50px rgba(0,0,0,.5);
      display:none;flex:none;border:0;border-radius:0;overflow:auto;isolation:isolate}
    .ed-root .ed-side.on{display:block}
  }

  /* شاشة النتيجة: رأس بشكل المرجع + إخفاء شريط الرموز وهو مش محتاجينه */
  .ed-root .ed-con-h{background:rgba(16,18,40,.95);border-bottom:1px solid var(--ed-line);padding:6px 8px;gap:4px}
  .ed-root .ed-mtitle{font:900 15px system-ui,sans-serif;color:var(--lab-txt)}
  .ed-root .ed-con-tab{border-radius:10px;font:700 12.5px system-ui,sans-serif;color:var(--ed-mute)}
  .ed-root .ed-con-tab.on{background:var(--ed-panel2);color:var(--lab-txt)}
  @media (max-width:719px){
    .ed-root:has(.ed-console.on) .ed-quick{display:none}
    .ed-root:has(.ed-console.on) .ed-statbar .st-eng{display:none}
  }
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
  // مود PHP في CodeMirror 5 محتاج xml وjavascript وcss وhtmlmixed قبل ملف php، وإلا بيرمي
  // «l.indent is not a function» ويفضل يرميها مع كل تعديل.
  const MODE_DEPS = {
    php: ['xml/xml', 'javascript/javascript', 'css/css', 'htmlmixed/htmlmixed'],
    html: ['xml/xml', 'javascript/javascript', 'css/css']
  };
  function loadMode(lang) {
    const m = MODES[lang] || MODES.js;
    if (loadedModes[lang] || !m) return Promise.resolve();
    loadedModes[lang] = true;
    const one = function (path) {
      return new Promise(function (res) {
        const sc = document.createElement('script');
        sc.src = CDN + 'mode/' + path + '.min.js';
        sc.onload = sc.onerror = function () { res(); };
        document.head.appendChild(sc);
      });
    };
    const deps = MODE_DEPS[lang] || [];
    return deps.reduce(function (pr, d) { return pr.then(function () { return one(d); }); }, Promise.resolve())
      .then(function () { return one(m[0]); });
  }

  // تمييز سطر الخطأ: الدوال دي على مستوى الملف (مش جوّه openEditor) عشان runJs
  // اللي برّه يقدر يناديها كمان — أول نسخة كانت جوّه فكانت بتضرب ReferenceError في صمت.
  function errLineOf(text) {
    const t = String(text || '');
    let m = t.match(/<exec>", line (\d+)/);
    if (m) return Number(m[1]);
    m = t.match(/\(سطر\s+(\d+)\)/);
    if (m) return Number(m[1]);
    m = t.match(/line\s+(\d+)/i);
    if (m) return Number(m[1]);
    return 0;
  }
  let edErrMark = null;
  function clearErrMark() { if (edErrMark) { try { edErrMark.clear(); } catch (e0) {} edErrMark = null; } }
  function markErrLine(n) {
    if (!n) return;
    try {
      const host = document.querySelector('.ed-root .CodeMirror');
      const cmi = host && host.CodeMirror;
      if (!cmi) return;
      clearErrMark();
      const idx = Math.min(cmi.lineCount() - 1, Math.max(0, Number(n) - 1));
      edErrMark = cmi.markText({ line: idx, ch: 0 }, { line: idx, ch: (cmi.getLine(idx) || '').length }, { className: 'ed-errline' });
      cmi.scrollIntoView({ line: idx, ch: 0 }, 120);
    } catch (e) {}
  }

  // تشغيل JS في iframe معزول، والتقاط console عبر postMessage.
  // opts.onDone(reason): بتتنادى مرة واحدة لما التنفيذ المتزامن يخلص ('done' من جوّه الـiframe)
  // أو لما نوقف الإطار بعد مهلة الاستماع وهو لسه شغال ('timeout'). من غيرها كود من غير طباعة
  // (const x = 1;) مكانش بيبعت أي حاجة، فزرار التشغيل يفضل معطّل «بيشتغل…» لحد مؤقّت الأمان
  // (٥ دقايق). opts.onLate(): ناتج وصل بعد انتهاء التنفيذ (setTimeout/Promise) عشان الحالة تتحدّث.
  // الاستماع بيفضل مفتوح دقيقتين بعد البدء عشان الناتج المتأخر ما يضيعش (كان بيضيع بعد ١٢ ثانية)،
  // وأي تشغيلة جديدة بتلغي استماع اللي قبلها عشان ناتجها المتأخر ما يتلخبطش مع ناتج الجديدة.
  let jsRunCleanup = null;
  function runJs(code, out, opts) {
    // ممنوع نفضّي الناتج هنا: اللي بينادي (زرار التشغيل أو runTs) بيفضّي قبلها،
    // والتفريغ هنا كان بيمسح سطر «اتترجم لـJavaScript» قبل ما المستخدم يشوفه.
    if (jsRunCleanup) { try { jsRunCleanup(); } catch (e0) {} jsRunCleanup = null; }
    const onDone = opts && typeof opts.onDone === 'function' ? opts.onDone : null;
    const onLate = opts && typeof opts.onLate === 'function' ? opts.onLate : null;
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.style.display = 'none';
    document.body.appendChild(frame);
    const id = 'r' + Math.random().toString(36).slice(2);
    const safe = String(code).replace(/<\/script/gi, '<\\/script');
    const html = '<!doctype html><meta charset="utf-8"><script>' +
      'var send=function(k,a){try{parent.postMessage({ed:' + JSON.stringify(id) + ',k:k,t:Array.prototype.map.call(a,function(x){try{return (typeof x==="object"&&x!==null)?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ")}, "*")}catch(e){}};' +
      'console.log=function(){send("log",arguments)};console.error=function(){send("error",arguments)};console.warn=console.log;console.info=console.log;' +
      'window.onerror=function(m,src,l){send("error",[m+(l?(" (سطر "+l+")"):"")])};' +
      'window.onunhandledrejection=function(e){var r=e&&e.reason;send("error",[(r&&r.message)?r.message:String(r)])};' +
      'try{' + safe + '}catch(e){var __st=(e&&e.stack)||"";var __m=__st.match(/:(\\d+):(\\d+)/);send("error",[((e&&e.message)?e.message:String(e))+(__m?(" (سطر "+__m[1]+")"):"")])}' +
      // إشارة انتهاء التنفيذ المتزامن — بتتبعت حتى لو مفيش أي طباعة أو حصل خطأ واتمسك فوق.
      // الشغل غير المتزامن (setTimeout/Promise) ممكن يطبع بعدها، والاستماع برّه بيضل مفتوح له.
      'send("done",[]);' +
      '<\/script>';
    let doneFired = false, cleaned = false, lines = 0;
    const lateT = setTimeout(function () {
      const wasDone = doneFired;
      cleanup();
      // الإطار اتشال وهو لسه بينفّذ (حلقة طويلة/لا نهائية غالبًا): دي نهاية التشغيلة فعلًا،
      // فلازم الزرار يرجع هنا بدل ما يستنى مؤقّت الأمان. لو كان خلّص أصلًا مفيش نداء تاني.
      if (!wasDone) fireDone('timeout');
    }, 120000);
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(lateT);
      window.removeEventListener('message', onMsg);
      try { frame.remove(); } catch (e) {}
      if (jsRunCleanup === cleanup) jsRunCleanup = null;
    }
    function fireDone(reason) {
      if (doneFired) return;
      doneFired = true;
      if (onDone) { try { onDone(reason); } catch (e) {} }
    }
    function onMsg(ev) {
      if (!ev.data || ev.data.ed !== id) return;
      if (ev.data.k === 'done') { fireDone('done'); return; }
      // سقف لعدد سطور الناتج: setInterval سريع كان هيغرّق الصفحة بآلاف السطور طول مهلة الاستماع.
      if (++lines > 1000) {
        const d0 = document.createElement('div');
        d0.className = 'out';
        d0.textContent = '… وقفنا عرض الناتج بعد ١٠٠٠ سطر.';
        out.appendChild(d0);
        cleanup();
        return;
      }
      const d = document.createElement('div');
      // لازم كل سطر ياخد كلاس .out أو .err: تبويب «النتيجة» بيخفي أي div من غير الكلاسين دول
      // (شوف قاعدة .ed-console[data-v="terminal"] .ed-con-out>div:not(.out):not(.err)) — من غيرها
      // كان console.log بيتنفّذ ويوصل، وبس مش بيتعرض، فالمستخدم يشوف «تشغيل…» وبعدها فاضي.
      d.className = (ev.data.k === 'error') ? 'err' : 'out';
      d.textContent = (ev.data.k === 'error' ? '✖ ' : '') + ev.data.t;
      out.appendChild(d);
      // أخطاء JS بتيجي من الـiframe مش من say()، فبنعلّم السطر هنا كمان — جوّه try عشان
      // أي مشكلة في التمييز ما تمنعش ظهور الخطأ نفسه (ده اللي حصل مرة وخلّى الشاشة فاضية).
      if (ev.data.k === 'error') { try { const ln2 = errLineOf(ev.data.t); if (ln2) markErrLine(ln2); } catch (e2) {} }
      if (doneFired && onLate) { try { onLate(); } catch (e3) {} }
    }
    jsRunCleanup = cleanup;
    window.addEventListener('message', onMsg);
    frame.srcdoc = html;
  }

  function jsSyntaxError(code) {
    try { new Function(code); return null; } catch (e) { return e && e.message ? e.message : String(e); }
  }
  function bracketHint(code) {
    const pairs = { ')': '(', ']': '[', '}': '{' };
    const st = [];
    const src = String(code || '');
    let quote = '', lineComment = false, blockComment = false;
    for (let i = 0; i < src.length; i++) {
      const c = src[i], n = src[i + 1] || '';
      if (lineComment) { if (c === '\n') lineComment = false; continue; }
      if (blockComment) { if (c === '*' && n === '/') { blockComment = false; i++; } continue; }
      if (quote) {
        if (c === '\\') { i++; continue; }
        if (c === quote) quote = '';
        else if (c === '\n' && quote !== '`') quote = '';
        continue;
      }
      if (c === '/' && n === '/') { lineComment = true; i++; continue; }
      if (c === '/' && n === '*') { blockComment = true; i++; continue; }
      if (c === '#') { lineComment = true; continue; }
      if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
      if (c === '(' || c === '[' || c === '{') st.push(c);
      else if (pairs[c]) { if (st.pop() !== pairs[c]) return 'في قوس قافل مش مفتوح: ' + c; }
    }
    return st.length ? ('في ' + st.length + ' قوس مفتوح مش مقفول') : null;
  }

  // ---- تنسيق الكود محليًا (زر «تنسيق») ----
  // منسّق بسيط وآمن بيشتغل في المتصفح: بيغيّر المسافات وفواصل الأسطر بس، ومش بيضيف ولا
  // يشيل أي رمز من الكود. قبل ما الناتج يستبدل الكود بيتحقق منه (نفس الرموز بالترتيب،
  // وJSON بيتقارن بعد التحليل، وJavaScript لازم يفضل بيتحلّل)، وأي فشل أو لغة مش مدعومة
  // بيسيب الكود زي ما هو ويرجع رسالة عربية. الأسطر الأصلية عمرها ما بتتلزق في بعض، فمفيش
  // خطر من حذف فاصلة سطر كانت فاصلة جملتين (ASI في JavaScript).
  function fmtErr(msg) { const e = new Error(msg); e.isFmtErr = true; return e; }
  const FMT_UNSUPPORTED = 'التنسيق المحلي بيدعم JavaScript وTypeScript وHTML وCSS وJSON وPython وSQL بس — الكود اتساب زي ما هو.';

  // ماسح لغات الأقواس (JS/TS/CSS): بيقسم الكود لقطع، كل قطعة سطر في الناتج، وبيجمع
  // الرموز (tokens) للتحقق. النصوص والقوالب والتعليقات والريجكس بتعدي حرفيًا زي ما هي.
  function fmtScanBrace(code, isCss) {
    const segs = [], tokens = [];
    const braceStack = [], bracketStack = [], parenStack = [];
    let cur = '', curIndent = 0, started = false;
    let brace = 0, paren = 0;
    let pendingSpace = false, blankPending = false, lineHas = false;
    let lastSig = '', prevSeg = '';
    const splitBrackets = function () { return bracketStack.filter(function (b) { return b.split; }).length; };
    const inUrl = function () { return parenStack.indexOf(true) >= 0; };
    function startSeg(text) {
      if (started) return;
      started = true; cur = ''; lineHas = true;
      const firstCh = text.charAt(0);
      let ind = brace + splitBrackets() + (paren > 0 ? 1 : 0);
      if (firstCh === ')' && paren > 0) ind--;
      // سطر بيبدأ بـ. أو ؟ أو : في JS/TS ده تكملة (سلسلة أو ثلاثي)، لكن في CSS دي محددات (.a و:hover)،
      // و...spread مش سلسلة فمش بياخد مسافة زيادة.
      else if (!isCss && ((firstCh === '.' && text.charAt(1) !== '.') || firstCh === '?' || firstCh === ':')) ind++;
      else if (prevSeg && /(?:&&|\|\||\?\?|=>|[+\-*/%=<>!&|^~.])$/.test(prevSeg) && !/(?:\+\+|--)$/.test(prevSeg)) ind++;
      else if (prevSeg && /,$/.test(prevSeg) && brace === 0 && paren === 0 && splitBrackets() === 0) ind++;
      curIndent = Math.max(0, Math.min(12, ind));
      if (blankPending && segs.length) segs.push({ blank: true });
      blankPending = false;
    }
    function append(text) {
      startSeg(text);
      if (pendingSpace && cur && !/[([{.]$/.test(cur) && !/^[)\]},;.]/.test(text)) cur += ' ';
      pendingSpace = false;
      cur += text;
    }
    function endSeg() {
      if (!started) return;
      const t = cur.replace(/[ \t]+$/, '');
      if (t) { segs.push({ text: t, indent: curIndent }); prevSeg = t; }
      cur = ''; started = false; pendingSpace = false;
    }
    function peek(from) {
      let j = from;
      while (j < code.length && (code[j] === ' ' || code[j] === '\t' || code[j] === '\r')) j++;
      return { ch: j < code.length && code[j] !== '\n' ? code[j] : '', at: j };
    }
    function wordAt(at) { const m = /^[A-Za-z_$][\w$]*/.exec(code.slice(at)); return m ? m[0] : ''; }
    function isCommentAt(at) { return code[at] === '/' && (code[at + 1] === '*' || (!isCss && code[at + 1] === '/')); }
    function consumeString(i, q) {
      let j = i + 1;
      while (j < code.length) {
        const c = code[j];
        if (c === '\\') { j += 2; continue; }
        if (c === q) return j + 1;
        if (c === '\n') break;
        j++;
      }
      throw fmtErr('في نص مش مقفول في الكود — سيبته زي ما هو.');
    }
    function consumeTemplate(i) {
      let j = i + 1;
      while (j < code.length) {
        const c = code[j];
        if (c === '\\') { j += 2; continue; }
        if (c === '`') return j + 1;
        if (c === '$' && code[j + 1] === '{') {
          j += 2;
          let depth = 1;
          while (j < code.length && depth > 0) {
            const d = code[j];
            if (d === '"' || d === "'") { j = consumeString(j, d); continue; }
            if (d === '`') { j = consumeTemplate(j); continue; }
            if (d === '/' && code[j + 1] === '/') { while (j < code.length && code[j] !== '\n') j++; continue; }
            if (d === '/' && code[j + 1] === '*') { const e = code.indexOf('*/', j + 2); if (e < 0) break; j = e + 2; continue; }
            if (d === '{') depth++;
            else if (d === '}') depth--;
            j++;
          }
          if (depth > 0) break;
          continue;
        }
        j++;
      }
      throw fmtErr('في قالب نصي (`) مش مقفول في الكود — سيبته زي ما هو.');
    }
    function consumeRegex(i) {
      let j = i + 1, inClass = false;
      while (j < code.length) {
        const c = code[j];
        if (c === '\\') { j += 2; continue; }
        if (c === '\n') return -1;
        if (c === '[') inClass = true;
        else if (c === ']') inClass = false;
        else if (c === '/' && !inClass) {
          j++;
          while (j < code.length && /[a-z]/i.test(code[j])) j++;
          return j;
        }
        j++;
      }
      return -1;
    }
    const REGEX_AFTER_WORD = { return: 1, typeof: 1, case: 1, in: 1, of: 1, new: 1, delete: 1, void: 1, instanceof: 1, yield: 1, await: 1, else: 1, do: 1 };
    let i = 0;
    while (i < code.length) {
      const c = code[i];
      if (c === '\n') { endSeg(); if (!lineHas) blankPending = true; lineHas = false; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { if (started) pendingSpace = true; i++; continue; }
      if (c === '/' && code[i + 1] === '*') {
        const e = code.indexOf('*/', i + 2);
        if (e < 0) throw fmtErr('في تعليق /* مش مقفول في الكود — سيبته زي ما هو.');
        const text = code.slice(i, e + 2);
        tokens.push(text); append(text); pendingSpace = true; i = e + 2; continue;
      }
      if (!isCss && c === '/' && code[i + 1] === '/') {
        let e = code.indexOf('\n', i);
        if (e < 0) e = code.length;
        const text = code.slice(i, e).replace(/[ \t\r]+$/, '');
        tokens.push(text); append(text); i = e; continue;
      }
      if (c === '"' || c === "'") {
        const e = consumeString(i, c);
        const text = code.slice(i, e);
        tokens.push(text); append(text); lastSig = c; i = e; continue;
      }
      if (!isCss && c === '`') {
        const e = consumeTemplate(i);
        const text = code.slice(i, e);
        tokens.push(text); append(text); lastSig = '`'; i = e; continue;
      }
      // ريجكس ولا قسمة؟ بيتحسم من اللي قبله، ولو مش مقفول على نفس السطر بنعامله قسمة.
      if (!isCss && c === '/' && (lastSig === '' || REGEX_AFTER_WORD[lastSig] || '(,=:[!&|?{};+-*%<>^~'.indexOf(lastSig) >= 0)) {
        const e = consumeRegex(i);
        if (e > 0) {
          const text = code.slice(i, e);
          tokens.push(text); append(text); lastSig = '/'; i = e; continue;
        }
      }
      const wordRe = isCss ? /^(?:--[\w-]+|-?[A-Za-z_][\w-]*|#[A-Za-z_][\w-]*|@[A-Za-z-][\w-]*)/ : /^(?:#[A-Za-z_$][\w$]*|[A-Za-z_$][\w$]*)/;
      const wm = wordRe.exec(code.slice(i));
      if (wm) {
        // if(x)return و)else: مسافة قبل الكلمة المفتاحية لو لازقة في قوس مقفول
        if (started && /[)\]}"'`]$/.test(cur) && /^(?:return|throw|typeof|new|delete|void|in|of|instanceof|case|do|while|for|if|switch|catch|finally|else|var|let|const|function|class|extends|import|export|from|as|await|yield|break|continue)$/.test(wm[0])) pendingSpace = true;
        tokens.push(wm[0]); append(wm[0]); lastSig = wm[0]; i += wm[0].length; continue;
      }
      const nm = /^(?:\d[\w.]*|\.\d[\w.]*)(?:[eE][+-]?\d+)?%?/.exec(code.slice(i));
      if (nm && (/\d/.test(c) || (c === '.' && /\d/.test(code[i + 1] || '')))) {
        tokens.push(nm[0]); append(nm[0]); lastSig = '0'; i += nm[0].length; continue;
      }
      if (c === '{') {
        const isDo = /(?:^|\s)do$/.test(cur);
        if (started && /[\w$)\]=:?]$/.test(cur)) pendingSpace = true;
        tokens.push(c); append(c); brace++; braceStack.push({ isDo: isDo }); lastSig = c; i++;
        const nx = peek(i);
        if (nx.ch && nx.ch !== '}' && !isCommentAt(nx.at)) endSeg();
        continue;
      }
      if (c === '}') {
        if (!braceStack.length) throw fmtErr('في قوس } قافل مش مفتوح في الكود — سيبته زي ما هو.');
        const ctx = braceStack.pop(); brace--;
        if (started && !/\{$/.test(cur)) endSeg();
        tokens.push(c); append(c); lastSig = c; i++;
        const nx = peek(i);
        if (nx.ch) {
          const w = wordAt(nx.at);
          if (w === 'else' || w === 'catch' || w === 'finally' || w === 'from' || w === 'as' || w === 'satisfies' || (w === 'while' && ctx.isDo)) pendingSpace = true;
          else if (';,).]:([`'.indexOf(nx.ch) >= 0) { /* بيكمّل نفس السطر: }; أو }).then أو } = */ }
          else if ('=<>!&|?+-*/%'.indexOf(nx.ch) >= 0) pendingSpace = true;
          else endSeg();
        }
        continue;
      }
      if (c === '[') {
        // [ بعد اسم أو قوس مقفول دي فهرسة a[0] مش مصفوفة، فمش بنفصل عندها.
        const indexLike = isCss || (/[\w$)\]"'`]$/.test(lastSig) && !REGEX_AFTER_WORD[lastSig]);
        const split = !indexLike;
        if (started && (/[=:]$/.test(cur) || (split && /[\w$]$/.test(cur)))) pendingSpace = true;
        tokens.push(c); append(c); bracketStack.push({ split: split }); lastSig = c; i++;
        if (split) { const nx = peek(i); if (nx.ch && nx.ch !== ']' && !isCommentAt(nx.at)) endSeg(); }
        continue;
      }
      if (c === ']') {
        if (!bracketStack.length) throw fmtErr('في قوس ] قافل مش مفتوح في الكود — سيبته زي ما هو.');
        const ctx = bracketStack.pop();
        if (ctx.split && started && !/\[$/.test(cur)) endSeg();
        tokens.push(c); append(c); lastSig = c; i++; continue;
      }
      if (c === '(') {
        const urlParen = isCss && String(lastSig).toLowerCase() === 'url';
        // if ( وfor ( و@media ( بمسافة، ونداء الدالة f( من غير
        if (started && (/^(?:if|for|while|switch|catch|with)$/.test(lastSig) || (isCss && String(lastSig).charAt(0) === '@'))) pendingSpace = true;
        tokens.push(c); append(c); paren++; parenStack.push(urlParen); lastSig = c; i++; continue;
      }
      if (c === ')') {
        if (paren <= 0) throw fmtErr('في قوس ) قافل مش مفتوح في الكود — سيبته زي ما هو.');
        tokens.push(c); append(c); paren--; parenStack.pop(); lastSig = c; i++; continue;
      }
      if (c === ';') {
        tokens.push(c); append(c); lastSig = c; i++;
        if (paren === 0) { const nx = peek(i); if (!isCommentAt(nx.at)) endSeg(); }
        else if (!inUrl()) pendingSpace = true;
        continue;
      }
      if (c === ',') {
        tokens.push(c); append(c); lastSig = c; i++;
        if (!isCss && paren === 0 && (brace > 0 || splitBrackets() > 0)) { const nx = peek(i); if (!isCommentAt(nx.at)) endSeg(); }
        else if (!inUrl()) pendingSpace = true;
        continue;
      }
      // مسافة حوالين = بتاعة الإسناد بس (const a = 1)، مش == ولا >= ولا => ولا +=
      if (c === '=' && started && /[\w$)\]"'`]$/.test(cur) && code[i + 1] !== '=' && code[i + 1] !== '>') pendingSpace = true;
      tokens.push(c); append(c); lastSig = c; i++;
      if (c === '=' && code[i] !== '=' && code[i] !== '>' && !/[=<>!+\-*/%&|^]$/.test(cur.slice(0, -1))) pendingSpace = true;
      // مسافة بعد النقطتين برّه الأقواس بس: جوّه url(http://…) أو f(a?b:c) المسافة تبوّظ أو تزحم.
      if (c === ':' && paren === 0 && (!isCss || brace > 0)) pendingSpace = true;
    }
    endSeg();
    if (brace > 0 || paren > 0 || bracketStack.length) throw fmtErr('في أقواس مش مقفولة في الكود — سيبته زي ما هو.');
    return { segs: segs, tokens: tokens };
  }

  function fmtParseJs(code) {
    try { new Function(code); return true; } catch (e) { return false; }
  }
  function fmtCheckJs(code, out) {
    if (fmtParseJs(code)) {
      if (!fmtParseJs(out)) throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.');
      return;
    }
    // كود module (import/export) أو await على المستوى الأعلى مش بيتحلّل كسكريبت عادي:
    // بنجرّب نسخة محوّلة للفحص بس، والناتج نفسه مش بيتلمس.
    const wrap = function (src) {
      const t = src
        .replace(/import\.meta/g, '({})')
        .replace(/^\s*import\s+(?:[^'";]*?\s+from\s+)?['"][^'"]*['"];?/gm, '')
        .replace(/^\s*export\s+(?:\{[^}]*\}|\*)\s*(?:from\s+['"][^'"]*['"])?;?/gm, '')
        .replace(/^\s*export\s+default\s+/gm, '')
        .replace(/^\s*export\s+/gm, '');
      return 'return (async () => {\n' + t + '\n})';
    };
    let okIn = false;
    try { new Function(wrap(code)); okIn = true; } catch (e) {}
    if (!okIn) throw fmtErr('الكود فيه خطأ في الصياغة — صلّحه الأول، وسيبته زي ما هو.');
    try { new Function(wrap(out)); } catch (e) { throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.'); }
  }

  // كشف JSX من الرموز مش من النص الخام: HTML جوّه نص أو قالب (زي '<div>') مش JSX،
  // والمقارنة a <b> c مش وسم لأن اللي قبل < قيمة. الوسم بيظهر في موضع تعبير بس.
  function fmtLooksJsx(tokens) {
    const isWord = function (t) { return /^[A-Za-z_$][\w$]*$/.test(t || ''); };
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] !== '<') continue;
      const prev = tokens[i - 1];
      const exprPos = !prev || ['return', '(', '=', ',', ':', '[', ';', '{', '}', '?', '&', '|', '!', '>'].indexOf(prev) >= 0;
      if (!exprPos) continue;
      if (tokens[i + 1] === '>') return true;
      if (tokens[i + 1] === '/' && isWord(tokens[i + 2]) && tokens[i + 3] === '>') return true;
      if (isWord(tokens[i + 1]) && (tokens[i + 2] === '>' || tokens[i + 2] === '/' || tokens[i + 2] === '.' ||
        (isWord(tokens[i + 2]) && tokens[i + 3] === '='))) return true;
    }
    return false;
  }

  function fmtBrace(code, lang, unit) {
    const isCss = lang === 'css';
    if (isCss && /url\(\s*data:/i.test(code)) throw fmtErr('فيه رابط data: جوه CSS — التنسيق ممكن يبوّظه، فسيبته زي ما هو.');
    const scanned = fmtScanBrace(code, isCss);
    if (!isCss && fmtLooksJsx(scanned.tokens)) {
      throw fmtErr('شكله كود JSX — التنسيق المحلي مش بيدعمه عشان ما يبوّظش النصوص، فسيبته زي ما هو.');
    }
    const lines = [];
    scanned.segs.forEach(function (s) {
      if (s.blank) { if (lines.length && lines[lines.length - 1] !== '') lines.push(''); return; }
      lines.push(' '.repeat(s.indent * unit) + s.text);
    });
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    const out = lines.join('\n') + '\n';
    const check = fmtScanBrace(out, isCss);
    if (JSON.stringify(check.tokens) !== JSON.stringify(scanned.tokens)) throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.');
    if (lang === 'js') fmtCheckJs(code, out);
    return out;
  }

  // HTML: إعادة مسافة بادئة حسب عمق الوسوم بس، من غير فصل أو لزق أسطر. محتوى
  // pre/textarea/script/style والتعليقات بيعدي حرفيًا عشان المسافات جوّاه ليها معنى.
  function fmtHtml(code, unit) {
    const VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
    const RAW = { pre: 1, textarea: 1, script: 1, style: 1 };
    const out = [];
    let depth = 0, rawTag = '', inComment = false, blankPending = false;
    const tagRe = /<(\/?)([A-Za-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
    code.split('\n').forEach(function (rawLine) {
      const line = rawLine.replace(/\r$/, '');
      const trimmed = line.trim();
      if (rawTag) {
        out.push(line);
        if (new RegExp('<\\/' + rawTag + '\\s*>', 'i').test(line)) { rawTag = ''; depth = Math.max(0, depth - 1); }
        return;
      }
      if (inComment) {
        out.push(line);
        if (line.indexOf('-->') >= 0) inComment = false;
        return;
      }
      if (!trimmed) { if (out.length) blankPending = true; return; }
      if (blankPending && out.length && out[out.length - 1] !== '') out.push('');
      blankPending = false;
      const forCount = trimmed.replace(/<!--[\s\S]*?-->/g, '').replace(/<!--[\s\S]*$/, '');
      let opens = 0, closes = 0, firstClose = false, seen = false, rawOpen = '', m;
      tagRe.lastIndex = 0;
      while ((m = tagRe.exec(forCount)) !== null) {
        const name = m[2].toLowerCase();
        if (!seen) { seen = true; firstClose = m[1] === '/'; }
        if (m[1] === '/') closes++;
        else if (!VOID[name] && m[4] !== '/') {
          opens++;
          if (RAW[name] && !new RegExp('<\\/' + name + '\\s*>', 'i').test(forCount.slice(m.index))) rawOpen = name;
        }
      }
      const ind = Math.max(0, depth - (firstClose ? 1 : 0));
      out.push(' '.repeat(Math.min(12, ind) * unit) + trimmed);
      depth = Math.max(0, depth + opens - closes);
      const co = trimmed.lastIndexOf('<!--');
      if (co >= 0 && trimmed.indexOf('-->', co + 4) < 0) inComment = true;
      if (rawOpen) rawTag = rawOpen;
    });
    while (out.length && out[out.length - 1] === '') out.pop();
    while (out.length && out[0] === '') out.shift();
    const text = out.join('\n') + '\n';
    const norm = function (s) { return s.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); };
    if (JSON.stringify(norm(code)) !== JSON.stringify(norm(text))) throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.');
    return text;
  }

  // Python: المسافة البادئة جزء من المعنى، فمش بنعيد حسابها. بس بنشيل مسافات آخر السطر،
  // ونضغط الأسطر الفاضية، ونحوّل التاب لمسافات لو الملف كله تابات (الخلط بينهم خطر).
  function fmtPython(code, unit) {
    let i = 0, triple = '', quote = '';
    const stack = [], pairs = { ')': '(', ']': '[', '}': '{' };
    while (i < code.length) {
      const c = code[i];
      if (triple) {
        if (c === '\\') { i += 2; continue; }
        if (code.startsWith(triple, i)) { triple = ''; i += 3; continue; }
        i++; continue;
      }
      if (quote) {
        if (c === '\\') { i += 2; continue; }
        if (c === quote) { quote = ''; i++; continue; }
        if (c === '\n') throw fmtErr('في نص مش مقفول في كود Python — سيبته زي ما هو.');
        i++; continue;
      }
      if (c === '#') { while (i < code.length && code[i] !== '\n') i++; continue; }
      if (c === '"' || c === "'") {
        const t3 = code.slice(i, i + 3);
        if (t3 === c + c + c) { triple = t3; i += 3; continue; }
        quote = c; i++; continue;
      }
      if ('([{'.indexOf(c) >= 0) stack.push(c);
      else if (pairs[c]) { if (stack.pop() !== pairs[c]) throw fmtErr('في قوس قافل مش مفتوح في كود Python — سيبته زي ما هو.'); }
      i++;
    }
    if (triple || quote) throw fmtErr('في نص مش مقفول في كود Python — سيبته زي ما هو.');
    if (stack.length) throw fmtErr('في أقواس مش مقفولة في كود Python — سيبته زي ما هو.');
    const lines = code.split('\n');
    const anySpaceIndent = lines.some(function (l) { return /^ +\S/.test(l); });
    const out = [];
    let inTriple = '', blankPending = false;
    lines.forEach(function (rawLine) {
      const line = rawLine.replace(/\r$/, '');
      if (inTriple) {
        out.push(line);
        if (line.indexOf(inTriple) >= 0) inTriple = '';
        return;
      }
      if (!line.trim()) { if (out.length) blankPending = true; return; }
      if (blankPending && out.length && out[out.length - 1] !== '') out.push('');
      blankPending = false;
      let text = line.replace(/[ \t]+$/, '');
      if (!anySpaceIndent) text = text.replace(/^\t+/, function (t) { return ' '.repeat(t.length * unit); });
      out.push(text);
      const t3 = text.match(/'''|"""/g);
      if (t3 && t3.length % 2 === 1) inTriple = t3[t3.length - 1];
    });
    while (out.length && out[out.length - 1] === '') out.pop();
    const text = out.join('\n') + '\n';
    const norm = function (s) { return s.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); };
    if (JSON.stringify(norm(code)) !== JSON.stringify(norm(text))) throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.');
    return text;
  }

  // SQL: كلمات مفتاحية كبيرة وكل جملة (SELECT/FROM/WHERE…) على سطر، والنصوص حرفيًا.
  function fmtSqlTokens(code) {
    const toks = [];
    let i = 0, nl = false;
    while (i < code.length) {
      const c = code[i];
      if (c === '\n') { nl = true; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      let text = '', type = '';
      if (c === '-' && code[i + 1] === '-') {
        let e = code.indexOf('\n', i);
        if (e < 0) e = code.length;
        text = code.slice(i, e).replace(/[ \t\r]+$/, ''); type = 'comment'; i = e;
      } else if (c === '/' && code[i + 1] === '*') {
        const e = code.indexOf('*/', i + 2);
        if (e < 0) throw fmtErr('في تعليق /* مش مقفول في SQL — سيبته زي ما هو.');
        text = code.slice(i, e + 2); type = 'comment'; i = e + 2;
      } else if (c === "'" || c === '"' || c === '`') {
        let j = i + 1, closed = false;
        while (j < code.length) {
          if (code[j] === c) { if (code[j + 1] === c) { j += 2; continue; } closed = true; j++; break; }
          j++;
        }
        if (!closed) throw fmtErr('في نص مش مقفول في SQL — سيبته زي ما هو.');
        text = code.slice(i, j); type = 'string'; i = j;
      } else if (/[A-Za-z_]/.test(c)) {
        const m = /^[A-Za-z_][\w$]*/.exec(code.slice(i));
        text = m[0]; type = 'word'; i += m[0].length;
      } else if (/\d/.test(c)) {
        const m = /^\d[\w.]*/.exec(code.slice(i));
        text = m[0]; type = 'number'; i += m[0].length;
      } else {
        // عمليات من حرفين بتفضل لازقة: <> لو اتفصلت < > الاستعلام يبوظ
        const m = /^(?:<=|>=|<>|!=|==|\|\|)/.exec(code.slice(i));
        text = m ? m[0] : c; type = 'punct'; i += text.length;
      }
      toks.push({ text: text, type: type, nl: nl });
      nl = false;
    }
    return toks;
  }
  function fmtSql(code, unit) {
    const KEYWORDS = { select: 1, from: 1, where: 1, group: 1, by: 1, order: 1, having: 1, limit: 1, offset: 1, union: 1, all: 1, intersect: 1, except: 1, join: 1, left: 1, right: 1, inner: 1, outer: 1, cross: 1, full: 1, on: 1, and: 1, or: 1, not: 1, null: 1, is: 1, in: 1, like: 1, between: 1, exists: 1, case: 1, when: 1, then: 1, else: 1, end: 1, as: 1, distinct: 1, insert: 1, into: 1, values: 1, update: 1, set: 1, delete: 1, create: 1, table: 1, primary: 1, foreign: 1, references: 1, check: 1, default: 1, constraint: 1, index: 1, view: 1, drop: 1, alter: 1, add: 1, column: 1, if: 1, asc: 1, desc: 1 };
    const CLAUSE = { select: 1, from: 1, where: 1, having: 1, limit: 1, offset: 1, union: 1, intersect: 1, except: 1, values: 1, set: 1, insert: 1, update: 1, delete: 1, create: 1, join: 1 };
    const toks = fmtSqlTokens(code);
    const segs = [];
    let cur = '', curIndent = 0, started = false, paren = 0, blankPending = false, prevTok = null;
    function startSeg(ind) {
      if (started) return;
      started = true; cur = '';
      curIndent = Math.max(0, Math.min(12, ind));
      if (blankPending && segs.length) segs.push({ blank: true });
      blankPending = false;
    }
    function endSeg() {
      if (!started) return;
      if (cur) segs.push({ text: cur, indent: curIndent });
      cur = ''; started = false;
    }
    toks.forEach(function (tok, idx) {
      const w = tok.type === 'word' ? tok.text.toLowerCase() : '';
      const next = toks[idx + 1];
      const nw = next && next.type === 'word' ? next.text.toLowerCase() : '';
      const prevWord = prevTok && prevTok.type === 'word' ? prevTok.text.toLowerCase() : '';
      const isClause = (!!CLAUSE[w] && !(w === 'join' && /^(?:left|right|inner|outer|cross|full)$/.test(prevWord))) ||
        ((w === 'group' || w === 'order') && nw === 'by') ||
        ((w === 'left' || w === 'right' || w === 'inner' || w === 'outer' || w === 'cross' || w === 'full') && (nw === 'join' || nw === 'outer'));
      const isCasePart = w === 'when' || w === 'else' || w === 'end';
      const mergeAcrossLine = w === 'by' || w === 'join' || w === 'outer';
      if (started && (isClause || isCasePart || (tok.nl && !mergeAcrossLine))) endSeg();
      if (tok.text === ')') {
        if (paren <= 0) throw fmtErr('في قوس قافل مش مفتوح في SQL — سيبته زي ما هو.');
        paren--;
        startSeg(paren);
      } else {
        startSeg(paren + (isClause ? 0 : 1));
      }
      const text = KEYWORDS[w] ? w.toUpperCase() : tok.text;
      let space = false;
      if (cur && !/[(.]$/.test(cur) && ',;)].'.indexOf(text) < 0) {
        space = true;
        // count(*) من غير مسافة، وIN ( وVALUES ( بمسافة
        if (text === '(' && prevTok && prevTok.type === 'word' && !KEYWORDS[prevTok.text.toLowerCase()]) space = false;
      }
      cur += (space ? ' ' : '') + text;
      prevTok = tok;
      if (tok.text === '(') paren++;
      else if (tok.text === ';') { endSeg(); blankPending = true; }
      else if (tok.text === ',' && paren === 0) endSeg();
      else if (tok.type === 'comment' && tok.text.indexOf('--') === 0) endSeg();
    });
    endSeg();
    if (paren !== 0) throw fmtErr('في أقواس مش مقفولة في SQL — سيبته زي ما هو.');
    const lines = [];
    segs.forEach(function (s) {
      if (s.blank) { if (lines.length && lines[lines.length - 1] !== '') lines.push(''); return; }
      lines.push(' '.repeat(s.indent * unit) + s.text);
    });
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    const out = lines.join('\n') + '\n';
    const norm = function (list) {
      return list.map(function (t) { return t.type === 'word' ? t.text.toLowerCase() : t.text; });
    };
    if (JSON.stringify(norm(fmtSqlTokens(out))) !== JSON.stringify(norm(toks))) throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.');
    return out;
  }

  function fmtJson(code, unit) {
    let data;
    try { data = JSON.parse(code); } catch (e) { throw fmtErr('JSON مش سليم — سيبته زي ما هو.'); }
    const bare = code.replace(/"(?:\\.|[^"\\])*"/g, '""');
    const nums = bare.match(/-?\d[\d.]*(?:[eE][+-]?\d+)?/g) || [];
    if (nums.some(function (n) { return /^-?\d{16,}$/.test(n); })) {
      throw fmtErr('في رقم كبير جدًا في JSON والتنسيق ممكن يغيّر قيمته — سيبته زي ما هو.');
    }
    const out = JSON.stringify(data, null, unit) + '\n';
    const strCount = function (s) { return (s.match(/"(?:\\.|[^"\\])*"/g) || []).length; };
    if (strCount(code) !== strCount(out)) throw fmtErr('في مفاتيح مكررة في JSON والتنسيق هيشيل منها — سيبته زي ما هو.');
    if (JSON.stringify(JSON.parse(out)) !== JSON.stringify(data)) throw fmtErr('التحقق من التنسيق فشل — الكود اتساب زي ما هو.');
    return out;
  }

  function fmtCode(lang, code, unit) {
    const src = String(code == null ? '' : code);
    const indentUnit = unit === 2 ? 2 : 4;
    if (!src.trim()) return { ok: false, message: 'مفيش كود يتنسّق.' };
    if (src.length > 500000) return { ok: false, message: 'الكود كبير جدًا على التنسيق المحلي — سيبته زي ما هو.' };
    try {
      let text;
      if (lang === 'js' || lang === 'ts' || lang === 'css') text = fmtBrace(src, lang, indentUnit);
      else if (lang === 'html') text = fmtHtml(src, indentUnit);
      else if (lang === 'py') text = fmtPython(src, indentUnit);
      else if (lang === 'sql') text = fmtSql(src, indentUnit);
      else if (lang === 'json') text = fmtJson(src, indentUnit);
      else return { ok: false, message: FMT_UNSUPPORTED };
      return { ok: true, text: text, changed: text !== src };
    } catch (e) {
      return { ok: false, message: (e && e.isFmtErr) ? e.message : 'مش قادر أنسّق الكود ده بأمان — سيبته زي ما هو.' };
    }
  }
  window.__edFormatCode = fmtCode;
  // ---- نهاية تنسيق الكود ----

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
    // هيدر الجلسة: من غيره السيرفر بيحسب المستخدم المسجّل ضيف.
    const h = { 'content-type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
    const r = await fetch('/api/chat', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({}, body, { stream: true })) });
    const ct = String(r.headers.get('content-type') || '');
    if (ct.indexOf('ndjson') < 0) {
      const j = await r.json().catch(function () { return null; });
      if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
      if (onText) onText(String(j.reply || ''));
      return { reply: String(j.reply || '') };
    }
    const rd = r.body.getReader(), dec = new TextDecoder();
    let buf = '', full = '', err = '';
    const handle = function (line) {
      const t = String(line || '').trim();
      if (!t) return;
      let o = null; try { o = JSON.parse(t); } catch (e) { return; }
      if (o.t === 'd') { full += o.v; if (onText) onText(full); }
      else if (o.t === 'r') { full = ''; if (onText) onText(''); }
      else if (o.t === 'err') err = o.v;
    };
    for (;;) {
      const step = await rd.read();
      if (step.done) break;
      buf += dec.decode(step.value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        handle(buf.slice(0, i));
        buf = buf.slice(i + 1);
      }
    }
    buf += dec.decode();
    handle(buf);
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
    const projName = String(opts.projectName || '').trim();
    const save = typeof opts.onSave === 'function' ? opts.onSave : null;
    // قراءة نسخة السيرفر الحالية لملف — بتُستخدم قبل أي كتابة عشان ما نمسحش تعديل أحدث.
    const readServer = typeof opts.onRead === 'function' ? opts.onRead : null;
    // وضع الزائر: محرر شغال بمسودة محلية على جهازه بس — مفيش حفظ على حساب ولا رفع لأي سيرفر.
    const guest = !!opts.guest;
    let tabs = [];
    let active = 0;
    var EMPTY_TXT = { ready: 'لسه ماتشغلش — دوس شغّل عشان تشوف حالة التشغيل هنا.', errors: 'مفيش أخطاء.', terminal: 'مفيش ناتج لسه.', debug: 'معلومات التشغيل بتظهر هنا بعد أول تشغيل.' };
    var ENGINE = { py: 'Pyodide (بايثون في المتصفح)', js: 'محرك JavaScript في المتصفح', ts: 'Babel ثم المتصفح', sql: 'SQLite في المتصفح (sql.js)', html: 'معاينة المتصفح', css: 'معاينة المتصفح', php: 'تجميع عن بعد', c: 'تجميع عن بعد', cpp: 'تجميع عن بعد', java: 'تجميع عن بعد', cs: 'تجميع عن بعد' };
    const escH = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };

    const root = document.createElement('div');
    root.className = 'ed-root';
    root.setAttribute('dir', 'ltr'); // المحرر زي المرجع: الأسماء والأيقونات على نفس الجانب
    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="ed-top">' +
      '<div class="ed-brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4.5 12 9 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 7l4.5 5-4.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.6 5.5 10.4 18.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><b>محرر الأكواد</b></div>' +
      '<button type="button" class="ed-lang" data-a="lang" aria-label="اللغة"><span class="fi" id="edTopLangIco"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:16px;height:16px;display:block"><path fill="#3776AB" d="M11.9 2.2c-1.9 0-3.3.3-3.3 2.3v1.9h5v.9H6.5C4.5 7.3 3.8 8.9 3.8 10.8s.7 3.4 2.7 3.4h1.5v-2.2c0-1.9 1.2-3 3.1-3h3.2c1.6 0 2.7-1 2.7-2.7V4.5c0-1.4-1.7-2.3-3.6-2.3z"/><path fill="#FFD43B" d="M12.1 21.8c1.9 0 3.3-.3 3.3-2.3v-1.9h-5v-.9h7.1c2 0 2.7-1.6 2.7-3.5s-.7-3.4-2.7-3.4h-1.5v2.2c0 1.9-1.2 3-3.1 3H9.7c-1.6 0-2.7 1-2.7 2.7v1.8c0 1.4 1.7 2.3 3.6 2.3z"/></svg></span><span id="edLangName">Python</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>' +
      '<div class="ed-acts">' +
      '<span class="ed-savestate" id="edSaveState"></span>' +
      '<span class="ed-idx" id="edIdx" hidden></span>' +
      '<button type="button" class="ed-save" data-a="save"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.8h11.2L20 8.6V19.2H5z"/><path d="M9 4.8v4.6h6V4.8"/><path d="M9 19.2v-5.6h6v5.6"/></svg>حفظ</button>' +
      '<button type="button" class="ed-save ed-fmt" data-a="format" aria-label="تنسيق الكود" title="تنسيق الكود (Shift+Alt+F)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h9M8 18h12"/></svg><span>تنسيق</span></button>' +
      '<button type="button" class="ed-runbtn" data-a="run"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/></svg>شغّل</button>' +
      '<button type="button" class="ed-ic" data-a="more" aria-label="المزيد">⋯</button>' +
      '<button type="button" class="ed-ic ed-mob" data-a="console" aria-label="النتيجة"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7 10l2.5 2.5L7 15"/><path d="M12.5 15h4"/></svg></button>' +
      '</div>' +
      '</div>' +
      '<div class="ed-mtop">' +
      // ترتيب المرجع بالحرف من الشمال لليمين: تشغيل · الملفات · الاسم · ☰ · رجوع
      '<button type="button" class="ed-mrun" data-a="run" aria-label="تشغيل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg><span>تشغيل</span></button>' +
      '<button type="button" class="ed-mic" data-a="files" aria-label="الملفات"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9 4.5v15M15 4.5v15"/></svg></button>' +
      '<span class="ed-mbrand"><b>Nex</b><i>ora</i></span>' +
      '<span class="ed-idx m" id="edIdxM" hidden></span>' +
      '<span class="ed-save-m" id="edSaveM" hidden></span>' +
      '<button type="button" class="ed-mic" data-a="more" aria-label="القايمة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
      '<button type="button" class="ed-mback" data-a="closeed" aria-label="رجوع">→</button>' +
      '</div>' +
      // سطر واحد تحت الشريط العلوي يقول إن المحرك كله في المتصفح (نفس مكان notice في المرجع).
      '<div class="ed-note" id="edNote">⚡ المحرك بيشتغل كله في المتصفح — الكود بيتنفّذ عندك، مش على السيرفر</div>' +
      '<div class="ed-mpillrow">' +
      '<span class="ed-mtab"><span class="fi" id="edMTabDot"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:16px;height:16px;display:block"><path fill="#3776AB" d="M11.9 2.2c-1.9 0-3.3.3-3.3 2.3v1.9h5v.9H6.5C4.5 7.3 3.8 8.9 3.8 10.8s.7 3.4 2.7 3.4h1.5v-2.2c0-1.9 1.2-3 3.1-3h3.2c1.6 0 2.7-1 2.7-2.7V4.5c0-1.4-1.7-2.3-3.6-2.3z"/><path fill="#FFD43B" d="M12.1 21.8c1.9 0 3.3-.3 3.3-2.3v-1.9h-5v-.9h7.1c2 0 2.7-1.6 2.7-3.5s-.7-3.4-2.7-3.4h-1.5v2.2c0 1.9-1.2 3-3.1 3H9.7c-1.6 0-2.7 1-2.7 2.7v1.8c0 1.4 1.7 2.3 3.6 2.3z"/></svg></span><b id="edMTabName">main.py</b><button type="button" class="ed-mx" data-a="closetab" aria-label="اقفل الملف">×</button></span>' +
      '<button type="button" class="ed-mcopy" data-a="copyall" aria-label="نسخ الكود">نسخ</button>' +
      '<span class="sp"></span>' +
      '<span class="ed-mline" id="edMLine">سطر 1</span>' +
      '<button type="button" class="ed-mlang" data-a="lang" aria-label="اللغة"><span class="fi" id="edMLangIco"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:16px;height:16px;display:block"><path fill="#3776AB" d="M11.9 2.2c-1.9 0-3.3.3-3.3 2.3v1.9h5v.9H6.5C4.5 7.3 3.8 8.9 3.8 10.8s.7 3.4 2.7 3.4h1.5v-2.2c0-1.9 1.2-3 3.1-3h3.2c1.6 0 2.7-1 2.7-2.7V4.5c0-1.4-1.7-2.3-3.6-2.3z"/><path fill="#FFD43B" d="M12.1 21.8c1.9 0 3.3-.3 3.3-2.3v-1.9h-5v-.9h7.1c2 0 2.7-1.6 2.7-3.5s-.7-3.4-2.7-3.4h-1.5v2.2c0 1.9-1.2 3-3.1 3H9.7c-1.6 0-2.7 1-2.7 2.7v1.8c0 1.4 1.7 2.3 3.6 2.3z"/></svg></span><span id="edMLang">Python</span><svg viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2"><path d="M6 9l6 6 6-6"/></svg></button>' +
      '</div>' +
      '<div class="ed-work">' +
      '<div class="ed-rail">' +
      '<button type="button" data-a="files" class="on" aria-label="الملفات"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg><span>الملفات</span></button>' +
      '<button type="button" data-a="find" aria-label="بحث"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg><span>بحث</span></button>' +
      '<button type="button" data-a="hint" aria-label="مساعد AI"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/></svg><span>مساعد</span></button>' +
      '<button type="button" data-a="prefs" aria-label="الإعدادات"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.6v2.3M12 19.1v2.3M4.3 7.6l2 1.2M17.7 15.2l2 1.2M4.3 16.4l2-1.2M17.7 8.8l2-1.2"/></svg><span>الإعدادات</span></button>' +
      '</div>' +
      '<div class="ed-side" id="edSide"></div>' +
      '<div class="ed-right">' +
      '<div class="ed-rowtop">' +
      '<div class="ed-main">' +
      '<div class="ed-tabs" id="edTabs"></div>' +
      '<div id="edHost" style="flex:1;min-height:0"></div>' +
      '</div>' +
      '<div class="ed-resize" id="edResize"></div>' +
      '<div class="ed-preview"><div class="ed-prev-h"><span class="pic">▣</span><span>النتيجة</span><span class="sp"></span><button type="button" class="ed-ic" data-a="maxres" aria-label="تكبير"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M15 20h5v-5M9 20H4v-5"/></svg></button></div><div class="ed-res-body" id="edResBody"><div id="edPrev" style="flex:1;display:flex"><div style="margin:auto;color:#8b96a1;font:13px system-ui;padding:20px;text-align:center">شغّل ملف HTML أو كود عشان تشوف النتيجة هنا</div></div></div></div>' +
      '</div>' +
      '<div class="ed-console" id="edConsole" data-v="terminal">' +
      '<div class="ed-con-h">' +
      '<button type="button" class="ed-ic ed-mob" data-a="conback" aria-label="رجوع للكود">←</button>' +
      '<button type="button" class="ed-con-tab" data-v="ready"><span class="dot"></span>جاهز</button>' +
      '<button type="button" class="ed-con-tab" data-v="errors"><span class="dot"></span>أخطاء</button>' +
      '<button type="button" class="ed-con-tab on" data-v="terminal"><span class="dot"></span>الطرفية</button>' +
      '<button type="button" class="ed-con-tab" data-v="debug"><span class="dot"></span>التشخيص</button>' +
      '<span class="ed-mtitle">النتيجة</span>' +
      '<span class="sp"></span>' +
      '<span class="ed-mgfx"><button type="button" class="ed-ic" data-a="maxres" aria-label="تكبير"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M15 20h5v-5M9 20H4v-5"/></svg></button><button type="button" class="ed-ic" data-a="dlgfx" aria-label="تنزيل الصورة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10m0 0 4-4m-4 4-4-4"/><path d="M5 19h14"/></svg></button><button type="button" class="ed-ic" data-a="more" aria-label="المزيد">⋮</button></span>' +
      '<button type="button" class="ed-mreslang" data-a="lang"><span id="edMResLang">Python</span><svg viewBox="0 0 24 24" aria-hidden="true" style="width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2"><path d="M6 9l6 6 6-6"/></svg></button>' +
      '<button type="button" class="ed-ic" data-a="copyout" aria-label="نسخ الناتج"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A1.5 1.5 0 0 0 13.5 4H6.5A2.5 2.5 0 0 0 4 6.5v7A1.5 1.5 0 0 0 5.5 15"/></svg></button>' +
      '<button type="button" class="ed-ic" data-a="lock" aria-label="قفل الكود"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="10" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/></svg></button>' +
      '<button type="button" class="ed-ic" data-a="clear" aria-label="مسح"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V5h5v2M6.5 7l1 12.5h9L17.5 7"/></svg></button>' +
      '<button type="button" class="ed-ic" data-a="maxres" aria-label="تكبير النتيجة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M15 20h5v-5M9 20H4v-5"/></svg></button>' +
      '</div>' +
      '<div class="ed-status" id="edStatus" hidden></div>' +
      '<div class="ed-empty" id="edEmpty" hidden></div>' +
      '<div class="ed-mcard" id="edMCard" hidden><span class="ed-mok">✓</span><span class="ed-mct">الكود اشتغل تمام</span><span class="ed-ms">⏱ <b id="edMSec">0.00</b>s</span></div>' +
      '<div class="ed-inrow" id="edInRow"><span class="ed-inlbl" id="edInLbl">إدخال</span><input id="edInField" type="text" dir="auto" autocomplete="off" placeholder="اكتب الإجابة…"><button type="button" id="edInGo">↵</button></div>' +
      '<div class="ed-con-out" id="edOut"></div>' +
      '<div class="ed-ai" id="edAI">' +
      '<textarea id="edAIIn" rows="1" dir="auto" placeholder="اطلب من المساعد… (Enter يرسل · Shift+Enter سطر جديد)"></textarea>' +
      '<span class="ed-aiimg" id="edAIPrev" hidden><img id="edAIImg" alt=""><button type="button" id="edAIClear" aria-label="شيل الصورة">×</button></span>' +
      '<button type="button" class="ed-aib" id="edAIImgBtn" aria-label="إرفاق صورة"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/></svg></button>' +
      '<button type="button" class="ed-aib" id="edAIMic" aria-label="إدخال صوتي"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/></svg></button>' +
      '<button type="button" class="ed-aisend" id="edAISend" aria-label="إرسال"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.2 2-12.2 2z"/></svg></button>' +
      '</div>' +
      '<div class="ed-mresbar" id="edMResBar">' +
      '<button type="button" data-a="run"><span>↻</span>شغّل تاني</button>' +
      '<button type="button" data-a="save"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h8V4"/><rect x="8" y="13" width="8" height="6" rx="1"/></svg>حفظ</button>' +
      '<button type="button" data-a="mshare"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="17.5" cy="6" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="M8.7 10.8 15.3 7.2M8.7 13.2l6.6 3.6"/></svg>مشاركة</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="ed-find" id="edFind">' +
      '<input id="edF1" placeholder="بحث"><input id="edF2" placeholder="استبدال">' +
      '<button data-f="next">التالي</button><button data-f="rep">استبدال</button><button data-f="all">الكل</button><button data-f="x">✕</button>' +
      '</div>' +
      '<div class="ed-mbot" id="edMBot">' +
      '<button type="button" data-a="files"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg><span>الملفات</span></button>' +
      '<button type="button" data-a="mkeys"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 14h.01M18 14h.01M9 14h6"/></svg><span>الكيبورد</span></button>' +
      '<button type="button" class="ed-mrun" data-a="run" aria-label="تشغيل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg></button>' +
      '<button type="button" data-a="debug"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 8.5a3.5 3.5 0 0 1 7 0v4a3.5 3.5 0 0 1-7 0z"/><path d="M12 5.2V3.4M9.2 6.4 7.8 5M14.8 6.4 16.2 5M8.5 10H5.5M15.5 10h3M8.7 13.5 6 15M15.3 13.5 18 15M9.5 16.2 7.8 18.2M14.5 16.2l1.7 2"/></svg><span>التشخيص</span></button>' +
      '<button type="button" data-a="prefs"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.6v2.3M12 19.1v2.3M4.3 7.6l2 1.2M17.7 15.2l2 1.2M4.3 16.4l2-1.2M17.7 8.8l2-1.2"/></svg><span>الإعدادات</span></button>' +
      '</div>' +
      // شريط الرموز السريع (زي محرر المرجع): دايماً ظاهر على الموبايل فوق الكيبورد،
      // وبيحط الرمز عند المؤشر بالظبط. «⌨» بيفتح لوحة رموز اللغة كلها.
      '<div class="ed-quick" id="edQuick">' +
      ['Tab', '{', '}', '(', ')', '[', ']', ';', ':', '='].map(function (k) {
        return '<button type="button" data-q="' + k + '"' + (k === 'Tab' ? ' aria-label="مسافة بادئة"' : '') + '>' + k + '</button>';
      }).join('') +
      '<button type="button" data-a="syms" aria-label="كل الرموز">⌨</button>' +
      '</div>' +
      '<div class="ed-keys" id="edKeys"></div>' +
      // شريط الحالة: سطر/عمود، اللغة، وحالة الحفظ — ظاهر دايماً، وفيه سطر واحد يقول
      // إن المحرك بيشتغل في المتصفح (مش على السيرفر).
      '<div class="ed-statbar" id="edStatBar">' +
      '<span class="st-eng">المحرك بيشتغل كله في المتصفح — الكود بيتنفّذ عندك مش على السيرفر</span>' +
      '<span class="st-right"><b id="edPos">سطر 1 · عمود 1</b><i>·</i><span id="edLangSt">Python</span><i>·</i><span id="edSavedSt">—</span></span>' +
      '</div>' +
      '<div class="ed-menu" id="edMenu">' +
      '<button data-m="new">ملف جديد</button>' +
      '<button data-m="open">فتح ملف</button>' +
      '<button data-m="langs">اللغات (11)</button>' +
      '<button data-m="ai">مساعد AI</button>' +
      '<button data-m="v:terminal">النتيجة · الطرفية</button>' +
      '<button data-m="v:errors">النتيجة · أخطاء</button>' +
      '<button data-m="v:debug">النتيجة · التشخيص</button>' +
      '<button data-m="save">حفظ في المشروع</button>' +
      '<button data-m="hist">سجل الإصدارات</button>' +
      '<button data-m="aiproj">مساعد المشروع (AI)</button>' +
      '<button data-m="runproj">تشغيل المشروع كله (من ملف البداية)</button>' +
      '<button data-m="step">تشغيل خطوة بخطوة (JavaScript فقط)</button>' +
      '<button data-m="clearbp">مسح نقاط التوقف</button>' +
      '<button data-m="vision">افهم صورة → كود</button>' +
      '<button data-m="deps">خريطة التبعيات</button>' +
      '<button data-m="find">بحث واستبدال</button>' +
      '<button data-m="format">تنسيق الكود</button>' +
      '<button data-m="split">معاينة مقسومة</button>' +
      '<button data-m="prefs">إعدادات المحرر</button>' +
      '<button data-m="zip">تنزيل ZIP</button>' +
      '<button data-m="console">الكونسول</button>' +
      '<button data-m="clear">تفريغ الكونسول</button>' +
      '<button data-m="close">إغلاق المحرر</button>' +
      '</div>';
    document.body.appendChild(root);
    if (guest) {
      // شريط واضح إن الشغل مش متحفظ على حساب، وحفظ/مساعد مش متاحين في وضع الزائر.
      try {
        var gb = document.createElement('div');
        gb.className = 'ed-guestbar';
        gb.textContent = 'وضع الزائر — شغلك بيتحفظ في المتصفح بس، مش على حسابك. سجّل الدخول لو عايز يتحفظ في حسابك.';
        var nt = root.querySelector('#edNote');
        if (nt && nt.parentNode) nt.parentNode.insertBefore(gb, nt.nextSibling);
        else root.insertBefore(gb, root.firstChild);
        root.querySelectorAll('[data-a="save"]').forEach(function (x) { x.style.display = 'none'; });
        var ai = root.querySelector('#edAI'); if (ai) ai.style.display = 'none';
      } catch (e) {}
    }
    // مخرج واضح من المحرر: كان مفيش زر إغلاق ولا Escape ولا ضغط برّه، والخروج الوحيد من
    // الشريط الجانبي أو إعادة تحميل الصفحة (تقرير QA ١٨ ديسمبر — «فخ»). الزر عائم وبيبان على
    // الموبايل والكمبيوتر، وEscape بيقفل بنفس المسار اللي بيكتب المسودة الأول.
    try {
      if (!root.querySelector('.ed-close')) {
        const cb = document.createElement('button');
        cb.type = 'button';
        cb.className = 'ed-close';
        cb.setAttribute('aria-label', 'إغلاق المحرر');
        cb.textContent = '✕';
        cb.style.cssText = 'position:fixed;top:10px;right:10px;z-index:80;width:38px;height:38px;border-radius:12px;border:1px solid #2a2f4d;background:rgba(20,22,32,.92);color:#fff;font-size:16px;line-height:1;cursor:pointer';
        cb.onclick = function () { try { window.editorClose(); } catch (e) {} };
        root.appendChild(cb);
      }
      // الضغط برّه: المحرر شاشة كاملة، فالـ«برّه» هو أي ضغط على الخلفية نفسها مش على المحتوى.
      root.addEventListener('pointerdown', function (ev) {
        if (ev.target === root) { try { window.editorClose(); } catch (e) {} }
      });
      // زرار الرجوع (أندرويد/المتصفح): بنسجّل حالة في التاريخ وقت الفتح، والرجوع بيقفل بدل ما
      // يخرج من الصفحة. __edPop بيمنع الحلقة لو الإغلاق جه من الزرار نفسه.
      try {
        if (!root.__edHist) {
          root.__edHist = 1;
          history.pushState({ edOpen: 1 }, '');
        }
      } catch (e) {}
      if (!window.__edPop) {
        window.__edPop = 1;
        window.addEventListener('popstate', function () {
          if (!document.querySelector('.ed-root')) return;
          try { window.editorClose(true); } catch (e) {}
        });
      }
      if (!window.__edEsc) {
        window.__edEsc = 1;
        document.addEventListener('keydown', function (ev) {
          if (ev.key !== 'Escape') return;
          if (!document.querySelector('.ed-root')) return;
          // القوائم الداخلية للمحرر (المزيد/اللغة) بتاخد Escape الأول لو مفتوحة.
          // بس القوايم الظاهرة فعلاً: عنصر مخفي بيخلي Escape ميت من غير سبب (اتقاس لايف ١٨ ديسمبر).
          const pop = [].slice.call(document.querySelectorAll('.ed-pop, .ed-menu')).find(function (n) { return n.offsetParent !== null; });
          if (pop) return;
          try { window.editorClose(); ev.preventDefault(); } catch (e) {}
        }, true);
      }
    } catch (e) {}
    if (window.innerWidth >= 720) root.classList.add('wide');
    const $ = function (s) { return root.querySelector(s); };
    const tabsEl = $('#edTabs'), host = $('#edHost'), out = $('#edOut'), cons = $('#edConsole');
    // آخر سطر في الكونسول كان بيتكتب تحت الحد السفلي: الصندوق بيسكرول، بس مفيش حاجة بتنزّله
    // لآخر سطر، فالسطر الجديد (وأهم سطر لو هو خطأ) يبان مقصوص من تحت — اتقاس على اللايف:
    // 3 بكسل مقصوصة في صندوق ارتفاعه 47 بكسل. مراقب واحد على صندوق الناتج بينزّله لآخر سطر
    // بعد أي إضافة، ولو المستخدم طلع يقرا فوق مش بنسحبه.
    (function watchOutEnd(el) {
      if (!el || !window.MutationObserver || el.__endWatch) return;
      el.__endWatch = 1;
      let stick = true;
      el.addEventListener('scroll', function () {
        stick = (el.scrollHeight - el.scrollTop - el.clientHeight) < 48;
      }, { passive: true });
      try {
        new MutationObserver(function () {
          if (!stick) return;
          el.scrollTop = el.scrollHeight;
        }).observe(el, { childList: true, subtree: true });
      } catch (e) {}
    })(out);
    // ---- صندوق مساعد المحرر: كتابة أو صوت أو صورة، والموافقة قبل أي تعديل ----
    let aiImg = '';
    (function wireAI() {
      const box = $('#edAI'), inp = $('#edAIIn'), mic = $('#edAIMic'), imgB = $('#edAIImgBtn'),
        sendB = $('#edAISend'), prev = $('#edAIPrev'), prevImg = $('#edAIImg'), clr = $('#edAIClear');
      if (!box || !inp) return;
      const grow = function () { inp.style.height = 'auto'; inp.style.height = Math.min(88, inp.scrollHeight || 34) + 'px'; };
      inp.addEventListener('input', grow);
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); aiSend(); }
      });
      if (sendB) sendB.addEventListener('click', function () { aiSend(); });
      // حقل الملفات بيتعمل لحظيًا وبره الصفحة: fileui.js بيحوّل أي input[type=file] ظاهر لصف
      // «اختار ملف / مفيش ملف مختار»، وده كان بياخد مكان صندوق المساعد كله.
      if (imgB) imgB.addEventListener('click', function () {
        const f = document.createElement('input');
        f.type = 'file';
        f.accept = 'image/*';
        f.addEventListener('change', function () {
          const file = f.files && f.files[0];
          if (!file) return;
          shrinkImage(file, function (dataUrl, w, h) {
            aiImg = dataUrl;
            if (prevImg) prevImg.src = dataUrl;
            if (prev) prev.hidden = false;
            say('الصورة جاهزة (' + w + '×' + h + ') — اكتب طلبك وابعتها.');
          }, function (msg) { say(msg, true); });
        });
        f.click();
      });
      if (clr) clr.addEventListener('click', function () { aiImg = ''; if (prev) prev.hidden = true; });
      // الصوت: Web Speech API بتاعة المتصفح — مجانية ومفيش أي مفتاح. لو المتصفح مش داعمها بنقول الحقيقة.
      let rec = null, baseText = '';
      if (mic) mic.addEventListener('click', function () {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { say('الإدخال الصوتي مش مدعوم في المتصفح ده — افتح الصفحة على Chrome أو Edge، أو اكتب طلبك.', true); return; }
        if (rec) { try { rec.stop(); } catch (e1) {} return; }
        let r;
        try { r = new SR(); } catch (e2) { say('مش قادر أبدأ الإدخال الصوتي في المتصفح ده.', true); return; }
        rec = r;
        r.lang = 'ar-EG'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
        baseText = inp.value ? (inp.value.replace(/\s+$/, '') + ' ') : '';
        mic.classList.add('on');
        say('بيسمع… اتكلم، ولما تسكت هيكتب اللي قاله في الصندوق. دوس المايك تاني لو عايز توقف.');
        r.onresult = function (ev) {
          let t = '';
          for (let i = 0; i < ev.results.length; i++) { const alt = ev.results[i] && ev.results[i][0]; if (alt) t += alt.transcript; }
          inp.value = baseText + t.trim();
          grow();
        };
        r.onerror = function (ev) {
          const m = (ev && ev.error) || '';
          say(m === 'not-allowed' || m === 'service-not-allowed'
            ? 'المتصفح رافض الميكروفون — لازم تسمح بالوصول للميك من إعدادات الموقع (أيقونة القفل جنب العنوان).'
            : (m === 'no-speech' ? 'مسمعتش كلام — دوس المايك واتكلم تاني.' : ('الإدخال الصوتي وقف (' + m + ') — تقدر تكتب طلبك عادي.')), true);
        };
        r.onend = function () { rec = null; mic.classList.remove('on'); };
        try { r.start(); } catch (e3) { rec = null; mic.classList.remove('on'); say('مش قادر أبدأ التسجيل — جرّب تاني.', true); }
      });
    })();
    const ok = await loadCM();

    if (!tabs.length) {
      const list = files.length ? files : [{ path: 'main.js', content: TEMPLATE.js }];
      list.forEach(function (f) {
        const p = f.path || f.name || ('file' + (tabs.length + 1) + EXT.js);
        const v = f.content != null ? f.content : (f.value != null ? f.value : '');
        tabs.push({ name: p, content: String(v), lang: langOf(p), base: String(v) });
      });
    }
    // استرجاع المسودة المحفوظة تلقائيًا لنفس الملفات
    const storeKey = 'ed.auto.' + (pid || 'local');
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(storeKey) || 'null'); } catch (e) { draft = null; }
    if (!draft) {
      // خطة بديلة: لو مفتاح المشروع اتغيّر (أو المشروع اتفتح من مكان تاني) المسودة الأخيرة بتسترجع
      // ما دامت لنفس المشروع — أحسن من إن الشغل يختفي من غير ما حد يقول حاجة.
      try {
        const last = JSON.parse(localStorage.getItem('ed.auto.last') || 'null');
        if (last && Array.isArray(last.tabs) && String(last.pid || '') === String(pid || '')) draft = last;
      } catch (e) {}
    }
    if (draft && Array.isArray(draft.tabs)) {
      draft.tabs.forEach(function (d) {
        if (!d || !d.name || typeof d.content !== 'string') return;
        const t = tabs.filter(function (x) { return x.name === d.name; })[0];
        if (t && t.content !== d.content) t.content = d.content;
      });
    }
    // مسودة فاضية محفوظة من جلسة قديمة مش لازم تمسح كود البداية في وضع الزائر.
    if (guest && opts.starter) {
      tabs.forEach(function (t) { if (!String(t.content || '').trim()) t.content = String(opts.starter); });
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
    // شريط الحالة بيتحرّك مع المؤشر، وصف الرموز السريع بيحط الرمز مكان المؤشر بالظبط.
    if (cm) cm.on('cursorActivity', function () { try { edStatus(); } catch (e) {} });
    // ---- إكمال حقيقي وأنت بتكتب ----
    // كلمات اللغة + الأسماء اللي في الملف نفسه (دوالك ومتغيراتك). القايمة بتتبني مرة وبتتخزن
    // لحد ما تعدّل، فالكتابة ما بتتقلش، والقايمة بتحترم أول حرفين كتبتهم.
    if (cm) {
      let idCache = { at: 0, words: [] };
      function wordsOf() {
        const now = Date.now();
        if (now - idCache.at < 1500) return idCache.words;
        const src = String(cm.getValue() || '').slice(0, 120000);
        const set = Object.create(null);
        const out = [];
        const re = /[A-Za-z_$][A-Za-z0-9_$]{2,}/g;
        let m;
        while ((m = re.exec(src))) {
          const w = m[0];
          if (set[w]) continue;
          set[w] = 1;
          out.push(w);
          if (out.length >= 900) break;
        }
        idCache = { at: now, words: out };
        return out;
      }
      function edHint(c) {
        const cur = c.getCursor();
        const before = c.getLine(cur.line).slice(0, cur.ch);
        const m = /[A-Za-z_$][A-Za-z0-9_$]*$/.exec(before);
        if (!m) return null;
        const word = m[0];
        if (word.length < 2) return null;
        const lg = (tabs[active] && tabs[active].lang) || 'js';
        const pool = (KW[lg] || KW.js).concat(wordsOf());
        const low = word.toLowerCase();
        const seen = Object.create(null);
        const list = [];
        for (let i = 0; i < pool.length; i++) {
          const w = pool[i];
          if (!w || w === word || seen[w]) continue;
          if (w.toLowerCase().indexOf(low) !== 0) continue;
          seen[w] = 1;
          list.push({ text: w, displayText: w });
          if (list.length >= 40) break;
        }
        if (!list.length) return null;
        return { list: list, from: window.CodeMirror.Pos(cur.line, cur.ch - word.length), to: cur.ch };
      }
      cm.setOption('hintOptions', { hint: edHint, completeSingle: false });
      let hintT = 0;
      cm.on('inputRead', function (c, ch) {
        const txt = (ch && ch.text && ch.text[0]) || '';
        if (!txt || !/[A-Za-z_$.]/.test(txt)) return;
        if (c.state && c.state.completionActive) return;
        clearTimeout(hintT);
        hintT = setTimeout(function () {
          try { if (!c.state || !c.state.completionActive) c.showHint({ hint: edHint, completeSingle: false }); } catch (e) {}
        }, 130);
      });
    }
    (function wireQuick() {
      const q = $('#edQuick');
      if (!q || q.dataset.wired) return;
      q.dataset.wired = '1';
      q.addEventListener('click', function (ev) {
        const b = ev.target && ev.target.closest ? ev.target.closest('button[data-q]') : null;
        if (!b || !cm) return;
        const k = b.getAttribute('data-q');
        cm.replaceSelection(k === 'Tab' ? '    ' : k);
        cm.focus();
        try { edStatus(); } catch (e) {}
      });
    })();
    try { edStatus(); } catch (e) {}
    // اختيار سطر الوقفة: كليك على رقم السطر في الهامش (خطوة بخطوة لـJavaScript بس)
    // كليك على رقم السطر = نقطة توقف (بتتضاف وتتشال). أكتر من نقطة، والعدّ بيتصفّر لما تتغيّر.
    if (cm) cm.on('gutterClick', function (c, ln) {
      const lg = tabs[active] && tabs[active].lang;
      if (lg !== 'js' && lg !== 'ts') { say('نقاط التوقف لـJavaScript بس — ' + (NAMES[lg] || lg) + ' مالوش نفس الوضع.', true); return; }
      const n = ln + 1;
      const removing = bpSet.has(n);
      if (removing) bpSet.delete(n); else bpSet.add(n);
      bpSeen = {};
      renderBps();
      // سطر مش جملة (فاضي، أو نص جملة متعددة الأسطر) مش هيتوقف عليه — بنقولها وقت الإضافة
      // بدل ما المستخدم يستنى وقفة مش جاية.
      let notStmt = false;
      if (!removing) {
        try { notStmt = stepTargets(cm.getValue()).indexOf(n) < 0; } catch (e) {}
      }
      say(bpSet.size
        ? ('نقاط التوقف: ' + Array.from(bpSet).sort(function (a, b) { return a - b; }).join('، ') + ' — دوس «تشغيل خطوة بخطوة» وهيقف عند أول واحدة، وبعدها بيكمّل للتانية.' +
          (notStmt ? ' (السطر ' + n + ' مش جملة لوحده — سطر فاضي أو جزء من جملة، فمش هيتوقف عليه.)' : ''))
        : 'مفيش نقاط توقف — الكليك على رقم السطر بيضيف واحدة.');
    });
    let autoT = null, pushT = null, verT = null, saving = false;
    // عدّاد تعديلات: بيزيد مع كل تعديل حقيقي (autosave). الحفظ بياخد لقطة من الرقم قبل ما يبعت،
    // ولو الرقم اتغيّر وهو مستني السيرفر يبقى اللي اتحفظ أقدم من اللي على الشاشة — ماينفعش
    // نقول «محفوظ» ولا نمسح dirty، ولازم حفظ تاني يطلع بالتعديلات الأحدث.
    let editRev = 0;
    // كل الحفظات (تلقائي ويدوي) بتتسلسل على سلسلة واحدة: حفظتين في نفس الوقت كان ممكن
    // الأقدم فيهم يوصل السيرفر آخر واحد فيرجّع المحتوى لورا من غير ما حد يحس.
    let saveChain = Promise.resolve();
    // الحفظ بيكتب بس الملفات اللي اتغيرت فعلًا في الجلسة دي. قبل كده كان بيبعت المشروع كله،
    // فأي تاب أو كاش قديم كان يقدر يكتب نسخة قديمة فوق تعديل أحدث اتعمل من مكان تاني
    // (تاب تاني، جهاز تاني، أو وكيل بيصلّح ملف).
    function rowsOf() {
      if (cm) tabs[active].content = cm.getValue();
      return tabs.filter(function (t) { return String(t.content) !== String(t.base == null ? '' : t.base); })
        .map(function (t) { return { path: t.name, content: t.content }; });
    }
    // المسودة بتتكتب في المتصفح على طول (عشان الريفريش ما يضيّعش الشغل)، ولو فيه مشروع مفتوح
    // بتتحفظ على السيرفر كمان بعد ثانية ونص سكون.
    function writeDraft() {
      const rows = tabs.map(function (t) { return { name: t.name, content: t.content }; });
      try { localStorage.setItem(storeKey, JSON.stringify({ ts: Date.now(), tabs: rows })); } catch (e) {}
      try { localStorage.setItem('ed.auto.last', JSON.stringify({ ts: Date.now(), pid: pid || '', tabs: rows })); } catch (e) {}
    }
    function markDirty(on) {
      ED_DIRTY = !!on;
      const b = root.querySelector('.ed-save');
      if (b) b.classList.toggle('dirty', !!on);
      root.querySelectorAll('.ed-tab').forEach(function (el, i) { el.classList.toggle('unsaved', !!on && i === active); });
      const st = $('#edSaveState');
      if (st) { st.className = 'ed-savestate' + (on && !save ? '' : ''); st.textContent = on ? (save ? 'مش محفوظ' : 'مسودة محلية') : (save ? 'محفوظ' : ''); }
      const sm = $('#edSaveM');
      if (sm) {
        const txt = on ? (save ? 'مش محفوظ' : 'مسودة') : (save ? 'محفظ' : '');
        sm.hidden = !txt;
        sm.textContent = txt;
        sm.className = 'ed-save-m';
      }
      try { edStatus(); } catch (e) {}
    }
    // شريط الحالة السفلي: سطر/عمود المؤشر، لغة الملف المفتوح، وحالة الحفظ.
    // بيقرا من نفس المصادر اللي الشاشة بتستخدمها، فمفيش رقم بيتقال مرتين بشكلين.
    function edStatus() {
      const pos = $('#edPos'), langEl = $('#edLangSt'), savedEl = $('#edSavedSt');
      try {
        if (pos) {
          const c = cm && cm.getCursor ? cm.getCursor() : null;
          pos.textContent = c ? ('سطر ' + (c.line + 1) + ' · عمود ' + (c.ch + 1)) : 'سطر 1 · عمود 1';
          const ml = $('#edMLine');
          if (ml) ml.textContent = 'سطر ' + (c ? (c.line + 1) : 1);
        }
        if (langEl) {
          const t = tabs[active] || tabs[0] || {};
          langEl.textContent = NAMES[t.lang] || String(t.lang || '—').toUpperCase();
        }
        if (savedEl) {
          const on = !!ED_DIRTY;
          savedEl.textContent = on ? (save ? 'مش محفوظ' : 'مسودة محلية') : (save ? 'محفوظ' : 'مسودة محلية');
          savedEl.className = on && save ? 'bad' : '';
        }
      } catch (e) {}
    }
    function schedulePush(ms) {
      clearTimeout(pushT);
      pushT = setTimeout(pushNow, ms == null ? 1500 : ms);
    }
    function queueSave(job) {
      const run = saveChain.then(job, job);
      saveChain = run.then(function () {}, function () {});
      return run;
    }
    // محاولة حفظ واحدة. اللقطة (rowsOf) ورقم التعديل بيتاخدوا لحظة التنفيذ مش لحظة الطلب،
    // فالحفظ اللي استنى في الطابور بيبعت أحدث محتوى. stale معناها حصل تعديل أثناء الانتظار
    // على السيرفر: الحالة بتفضل «مش محفوظ» وبيتجدول حفظ تاني — حتى لو مؤقّت الكتابة كان
    // ضرب أثناء الحفظ واترفض عشان saving، فمفيش تعديل بيضيع في صمت.
    async function saveOnce() {
      const rev = editRev;
      let r = null;
      const rows = rowsOf();
      if (!rows.length) { if (editRev === rev) markDirty(false); return { r: { ok: true, saved: 0 }, ok: true, stale: false }; }
      // قبل أي كتابة: لو نسخة السيرفر اتغيرت من وقت ما الملف اتحمّل مانكتبش. الكتابة هنا كانت
      // بتمسح تعديلات أحدث في صمت.
      if (readServer) {
        const clash = [];
        for (let i = 0; i < rows.length; i++) {
          const t = tabs.filter(function (x) { return x.name === rows[i].path; })[0];
          let srv = null;
          try { srv = await readServer(rows[i].path); } catch (e) { srv = null; }
          if (srv != null && t && String(srv) !== String(t.base == null ? '' : t.base)) clash.push(rows[i].path);
        }
        if (clash.length) {
          markDirty(true);
          say('الملف اتعدل في مكان تاني — حدّث قبل ما تحفظ: ' + clash.join('، '), true);
          return { r: { ok: false, error: 'الملف اتعدل في مكان تاني — حدّث قبل ما تحفظ' }, ok: false, stale: false };
        }
      }
      try { r = await save(rows); } catch (e) { r = null; }
      const stale = editRev !== rev;
      // اللي اتحفظ بقى هو الأساس الجديد، فأي حفظ جاي مش هيعيد كتابته.
      if (r && r.ok) { rows.forEach(function (row) { const t = tabs.filter(function (x) { return x.name === row.path; })[0]; if (t) t.base = t.content; }); }
      if (r && r.ok) {
        if (!stale) {
          markDirty(false);
          // الشجرة لازم تطابق السيرفر بعد أي حفظ: ملف جديد كان بيظهر في التبويبات وبس
          // لحد ما الصفحة تتعمل لها reload.
          try { paintTree(); } catch (e2) {}
          try { window.dispatchEvent(new Event('ed:files')); } catch (e2) {}
          try { if (window.__edFilesChanged) { window.__edFilesChanged(); document.documentElement.dataset.edfiles = String((window.__edFileCount || 0)); console.log('EDFILES', window.__edFileCount); } } catch (e2) {}
        } else {
          markDirty(true);
          schedulePush();
        }
      } else {
        const st = $('#edSaveState'); if (st) { st.className = 'ed-savestate bad'; st.textContent = 'الحفظ فشل'; }
        if (stale) schedulePush();
      }
      return { r: r, ok: !!(r && r.ok), stale: stale };
    }
    async function pushNow() {
      if (!save || !ED_DIRTY || saving) return;
      saving = true;
      try {
        // فحص dirty بيتعاد لحظة التنفيذ: حفظ يدوي ممكن يكون خلّص كل حاجة واحنا في الطابور.
        await queueSave(function () { return ED_DIRTY ? saveOnce() : null; });
      } finally { saving = false; }
    }
    // تبديل التبويبات بيعمل setValue، والـchange كان بيعدّه تعديل من المستخدم فالملف يتعلّم
    // «مش محفوظ» وتظهر تحذيرات خروج كدّابة لمجرد إنه فتح ملف تاني. العلم ده بيوقف العدّ.
    let cmSwap = false;
    function autosave() {
      if (cmSwap) { if (cm) tabs[active].content = cm.getValue(); return; }
      if (cm) tabs[active].content = cm.getValue();
      editRev++;
      // لقطة الإصدار كانت بتتعمل مع كل حرف: stringify لكل الملفات + قراءة/كتابة مصفوفة
      // الإصدارات في localStorage. دي كانت أتقل حاجة في الكتابة، فبقت بعد سكون قصير.
      clearTimeout(verT); verT = setTimeout(function () { verPush('auto'); }, 2500);
      markDirty(true);
      clearTimeout(autoT); autoT = setTimeout(writeDraft, 250);
      if (save) schedulePush();
      idxSchedule();
    }

    // ---- فهرسة الملف للمعرفة (RAG): بصمة + خطة شرائح من السيرفر ----
    // الكتابة في قاعدة البيانات مقفولة دلوقتي (محتاجة موافقة على الـmigration)،
    // فالمؤشر بيقول الحقيقة: «مستنية الموافقة» مش «اتفهرس».
    const IDX_KEY = 'ed.idx.' + (pid || 'draft');
    let idxT = 0, idxBusy = false, idxFails = 0, idxLast = 0, idxStatus = 0, idxPlanOnly = false;
    function fnv(s) {
      let h = 0x811c9dc5;
      const t = String(s || '');
      for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
      return ('0000000' + h.toString(16)).slice(-8) + '.' + t.length;
    }
    function idxChip(txt, cls, short) {
      const el = $('#edIdx');
      if (el) {
        el.hidden = !txt;
        el.textContent = txt || '';
        el.className = 'ed-idx' + (cls ? ' ' + cls : '');
        if (txt) el.title = txt;
      }
      const m = $('#edIdxM');
      if (m) {
        m.hidden = !txt;
        m.textContent = txt ? (short || txt) : '';
        m.className = 'ed-idx m' + (cls ? ' ' + cls : '');
        if (txt) m.title = txt;
      }
    }
    function idxSchedule() {
      clearTimeout(idxT);
      idxT = setTimeout(idxCheck, 6000);
    }
    // كل إعادة محاولة لازم تمر من هنا: قبل كده كانت setTimeout مستقل، فـclearTimeout(idxT)
    // مكانش بيلغيها، وكانوا اتنين بيتجدولوا مع بعض فيبقى فيه فحصين ورا بعض.
    function idxRetry(ms) {
      clearTimeout(idxT);
      idxT = setTimeout(idxCheck, ms);
      try { console.log('IDXRETRY in ' + Math.round(ms / 1000) + 's'); } catch (e0) {}
    }
    async function idxCheck() {
      try { document.documentElement.dataset.idxcheck = String(Date.now()); } catch (e0) {}
      if (idxBusy) return;
      // فحصين ورا بعض في نفس اللحظة (من مكانين) كانوا بيعملوا فشلين وريتريين مكررين.
      const nowMs = Date.now();
      if (nowMs - idxLast < 3000) return;
      idxLast = nowMs;
      const f = tabs[active];
      if (!f) return;
      const content = String(f.content || '');
      if (!content.trim()) { idxChip(''); return; }
      const sig = fnv(f.name + ':' + content);
      let done = '';
      try { done = localStorage.getItem(IDX_KEY + '.' + f.name) || ''; } catch (e) {}
      if (done === sig) { idxFails = 0; idxChip('اتفهرس · ' + f.name, 'ok', 'فهرسة: تم'); return; }
      // السيرفر قال مرة إن مسار الكتابة مقفول (write:false). إعادة الطلب مع كل حفظ مش هتغيّر ده،
      // وكل طلب بياخد من حد الفهرسة اليومي — عشان كده بنقول الحقيقة من غير طلب جديد.
      if (idxPlanOnly) { idxChip('الفهرسة مش مفعّلة على النسخة دي', 'wait', 'فهرسة: مش مفعّلة'); return; }
      idxBusy = true;
      idxChip('بيفحص ' + f.name + '…', '', 'فهرسة: بيفحص');
      try {
        const r = await fetch('/api/kb', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'index', path: f.name, content: content }) });
        // بنقرا الرد كنص الأول: لو السيرفر رجّع صفحة HTML بدل JSON، r.json() كان بيرمي استثناء
        // من غير ما نعرف السبب. دلوقتي الحالة والنص بيتسجلوا في الصفحة عشان QA يشوفهم.
        const raw = await r.text();
        let j = null;
        try { j = JSON.parse(raw); } catch (e3) {}
        idxStatus = r.status;
        try { document.documentElement.dataset.idxstat = String(r.status); } catch (e0) {}
        if (!r.ok || !j || !j.ok) {
          try { document.documentElement.dataset.idxerr = r.status + ' ' + String((j && j.error) || raw || '').slice(0, 120); } catch (e0) {}
          throw new Error((j && j.error) || ('HTTP ' + r.status));
        }
        if (j.write) {
          idxFails = 0;
          try { localStorage.setItem(IDX_KEY + '.' + f.name, sig); } catch (e) {}
          idxChip('اتفهرس · ' + j.chunks + ' شريحة', 'ok', 'فهرسة: تم');
        } else {
          idxPlanOnly = true;
          idxFails = 0;
          idxChip('الفهرسة مش مفعّلة على النسخة دي · ' + j.chunks + ' شريحة', 'wait', 'فهرسة: مش مفعّلة');
        }
      } catch (e) {
        // شريحة حمرا دايمة في الهيدر كانت بتقعد للأبد: المحاولة تفشل ومفيش حاجة بتعيدها.
        // دلوقتي بنعيد المحاولة بتباعد، وبعد تلات مرات بنقول إنها مش متاحة بدل «فشلت».
        idxFails++;
        try { document.documentElement.dataset.idxretry = String(Date.now()); } catch (e0) {}
        // الفشل اللي مش هيتحل بإعادة المحاولة بيتقال بسببه، ومفيش ريتري عليه.
        if (idxStatus === 429) { idxChip('حد الفهرسة اليومي خلص — جرب تاني بكرة', 'wait', 'فهرسة: حد يومي'); return; }
        if (idxStatus === 413) { idxChip('الملف كبير على الفهرسة', 'wait', 'فهرسة: ملف كبير'); return; }
        if (idxStatus === 401 || idxStatus === 403) { idxChip('الفهرسة محتاجة تسجيل دخول', 'wait', 'فهرسة: محتاجة دخول'); return; }
        // أي 4xx تانية مش هتتحل بإعادة المحاولة.
        if (idxStatus >= 400 && idxStatus < 500) { idxChip('الفهرسة مش متاحة على النسخة دي', 'wait', 'فهرسة: مش متاحة'); return; }
        // مسار تباعد واحد: دقيقتين بين كل محاولة، والكلام بيتغيّر بعد تالت فشل بس.
        if (idxFails >= 3) idxChip('الفهرسة مش متاحة دلوقتي', 'wait', 'فهرسة: مش متاحة');
        else idxChip('الفهرسة هتتعاد بعد دقيقتين…', 'wait', 'فهرسة: إعادة');
        idxRetry(120000);
      }
      idxBusy = false;
    }

    // ---- سجل الإصدارات: نسخة عند الحفظ، واستعادة بضغطة ----
    // بيتحفظ على جهاز المستخدم (localStorage) عشان يشتغل من غير سيرفر ومن غير حساب.
    const VKEY = 'ed.ver.' + (pid || 'draft');
    const VMAX = 20;
    function verRead() { try { return JSON.parse(localStorage.getItem(VKEY) || '[]') || []; } catch (e) { return []; } }
    function verWrite(arr) { try { localStorage.setItem(VKEY, JSON.stringify(arr.slice(-VMAX))); } catch (e) {} }
    function verSig(rows) {
      return rows.map(function (r) { return String(r.path) + ':' + String(r.content || '').length + ':' + String(r.content || '').slice(0, 120); }).join('|');
    }
    function verPush(reason) {
      try {
        if (!tabs.length) return;
        if (cm) tabs[active].content = cm.getValue();
        const rows = tabs.map(function (t) { return { path: t.name, content: t.content }; });
        const sig = verSig(rows);
        const arr = verRead();
        const last = arr[arr.length - 1];
        if (last && last.sig === sig) return;
        // تلقائي: مش أكتر من نسخة كل ٤٥ ثانية عشان ما نملاش التخزين بالكتابة
        if (last && reason !== 'manual' && (Date.now() - Number(last.t || 0)) < 8000) return;
        arr.push({ t: Date.now(), sig: sig, reason: reason === 'manual' ? 'manual' : 'auto', files: rows });
        verWrite(arr);
      } catch (e) {}
    }
    // ---- تشغيل المشروع ككل: بيدوّر على ملف HTML وبيحقن CSS/JS من ملفات المشروع نفسه ----
    function projEntry() {
      if (cm) tabs[active].content = cm.getValue();
      const byName = {};
      tabs.forEach(function (t) { byName[String(t.name).replace(/^\.?\//, '')] = String(t.content || ''); });
      let entry = null;
      ['index.html', 'main.html', 'app.html'].forEach(function (n) { if (!entry && byName[n] != null) entry = n; });
      if (!entry) {
        for (let i = 0; i < tabs.length; i++) {
          if (/\.html?$/i.test(tabs[i].name)) { entry = String(tabs[i].name).replace(/^\.?\//, ''); break; }
        }
      }
      if (!entry) return null;
      let html = String(byName[entry] || '');
      html = html.replace(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, function (m, href) {
        const k = String(href).replace(/^\.?\//, '');
        return byName[k] != null ? '<style>\n' + byName[k] + '\n</style>' : m;
      });
      html = html.replace(/<script\b[^>]*src=["']([^"']+\.m?js)["'][^>]*>\s*<\/script>/gi, function (m, src) {
        const k = String(src).replace(/^\.?\//, '');
        return byName[k] != null ? '<script>\n' + byName[k] + '\n<\/script>' : m;
      });
      return { entry: entry, html: html };
    }
    function runProject() {
      const p = projEntry();
      openConsole();
      out.innerHTML = '';
      setView('terminal');
      if (!p) {
        say('مفيش ملف HTML في المشروع — «تشغيل المشروع كله» للمشاريع اللي فيها صفحة. للملف الحالي دوس شغّل.', true);
        return;
      }
      const box = document.createElement('div');
      box.className = 'out';
      box.style.cssText = 'min-height:0;display:flex;flex:1';
      const fr = document.createElement('iframe');
      fr.setAttribute('sandbox', 'allow-scripts');
      fr.style.cssText = 'width:100%;border:0;background:#fff;border-radius:8px;height:' + Math.max(300, out.clientHeight - 8) + 'px';
      fr.srcdoc = p.html;
      box.appendChild(fr);
      out.appendChild(box);
      const linked = tabs.length - 1;
      say('▶ تشغيل المشروع كله من ' + p.entry + ' (مش الملف المفتوح)' + ' — ' + tabs.length + ' ملف في المشروع' + (linked > 0 ? ' (الـCSS/JS المربوطة بالصفحة اتحقنت من ملفات المشروع)' : '') + '.');
    }

    // ---- مساعد المشروع: بيقترح إنشاء/تعديل ملفات، ومفيش أي كتابة قبل موافقة صريحة ----
    function projectBrief() {
      if (cm) tabs[active].content = cm.getValue();
      const actName = (tabs[active] || {}).name;
      let budget = 160000, outTxt = '';
      const rows = tabs.slice().sort(function (a, b) {
        return (b.name === actName ? 1 : 0) - (a.name === actName ? 1 : 0);
      });
      rows.forEach(function (t) {
        const c = String(t.content || '');
        const take = Math.min(c.length, t.name === actName ? 8000 : 600);
        if (take > budget) { outTxt += '--- ' + t.name + ' (اتخطّى: المشروع أكبر من حد الإرسال) ---\n'; return; }
        budget -= take;
        outTxt += '--- ' + t.name + (take < c.length ? ' (أول ' + take + ' حرف من ' + c.length + ')' : '') + ' ---\n' + c.slice(0, take) + '\n';
      });
      return outTxt;
    }
    function parsePlan(txt) {
      const t = String(txt || '').replace(/```[a-zA-Z0-9+#-]*\n?/g, '').trim();
      const i = t.indexOf('{'), j = t.lastIndexOf('}');
      if (i < 0 || j <= i) return null;
      let o = null;
      try { o = JSON.parse(t.slice(i, j + 1)); } catch (e) { return null; }
      if (!o || typeof o !== 'object') return null;
      const ops = Array.isArray(o.ops) ? o.ops.filter(function (x) {
        return x && x.path && (x.op === 'create' || x.op === 'update') && typeof x.content === 'string';
      }).slice(0, 10) : [];
      return { say: String(o.say || ''), ops: ops };
    }
    function openPlanSheet(plan) {
      const old = $('#edAiPlan');
      if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'edAiPlan';
      box.style.cssText = 'position:absolute;inset:8px 8px auto 8px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:10px;z-index:14;max-height:80%;overflow:auto;font:13px system-ui;color:#eef0ff;direction:rtl;text-align:right';
      const rows = plan.ops.map(function (o) {
        const lines = String(o.content || '').split('\n');
        return '<div style="border-top:1px solid #2b3d4d;padding:8px 0">' +
          '<div style="display:flex;justify-content:space-between;gap:8px"><b>' + (o.op === 'create' ? 'إنشاء' : 'تعديل') + ' · ' + escH(o.path) + '</b>' +
          '<span style="color:#8E8B9C">' + lines.length + ' سطور</span></div>' +
          '<pre dir="ltr" style="margin:6px 0 0;text-align:left;direction:ltr;white-space:pre-wrap;color:#9fb3c8;font-size:11.5px;max-height:150px;overflow:auto">' + escH(lines.slice(0, 8).join('\n')) + '</pre></div>';
      }).join('');
      box.innerHTML = '<div style="font-weight:700">اقتراح المساعد — ' + plan.ops.length + ' ملف</div>' +
        '<div style="color:#8E8B9C;margin:4px 0 6px">مفيش أي حاجة هتتغيّر غير لما تدوس «طبّق».</div>' +
        (plan.say ? '<div style="color:#c9d6e2;line-height:1.7;margin-bottom:6px">' + escH(plan.say) + '</div>' : '') + rows +
        '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button type="button" class="ghost" id="edAiApply" style="flex:1">طبّق التعديلات</button>' +
        '<button type="button" class="ghost" id="edAiCancel" style="flex:1">إلغاء</button></div>';
      root.appendChild(box);
      box.querySelector('#edAiCancel').onclick = function () { box.remove(); say('اتلغى — مفيش أي ملف اتغيّر.'); };
      box.querySelector('#edAiApply').onclick = function () { box.remove(); applyOps(plan.ops); };
    }
    function applyOps(ops) {
      verPush('manual'); // نسخة من الحالة قبل التعديل، عشان الاستعادة ترجّعها
      let made = 0, upd = 0, first = -1;
      ops.forEach(function (o) {
        const path = String(o.path || '').replace(/^\/+/, '');
        let idx = -1;
        for (let i = 0; i < tabs.length; i++) { if (tabs[i].name === path) { idx = i; break; } }
        if (idx >= 0) { tabs[idx].content = String(o.content); tabs[idx].base = String(o.content); upd++; if (first < 0) first = idx; }
        else { tabs.push({ name: path, content: String(o.content), lang: codeLangOf(path), base: String(o.content) }); made++; if (first < 0) first = tabs.length - 1; }
      });
      const fi = first < 0 ? 0 : first;
      switchTo(fi);
      // نفس مشكلة switchTo: لو الملف النشط هو نفسه اللي بيتغيّر، المحرر ما بيعيدش تحميل المحتوى
      if (cm && tabs[fi]) {
        cm.setValue(tabs[fi].content || '');
        try { cm.setOption('mode', (MODES[tabs[fi].lang] || [])[1] || null); } catch (e) {}
        cm.clearHistory && cm.clearHistory();
      }
      renderTabs();
      updateStatus();
      updateEmpty();
      autosave();
      openConsole();
      say('تم: ' + (made ? made + ' ملف جديد' : '') + (made && upd ? ' · ' : '') + (upd ? upd + ' ملف اتعدّل' : '') +
        '. راجع الكود، ولو مش عاجبك ارجع من «سجل الإصدارات».');
    }
    async function aiProject() {
      openConsole();
      if (!cm) { say('المحرر لسه بيحمّل — جرّب تاني بعد لحظة.', true); return; }
      const want = String(window.prompt('عايز المساعد يعمل إيه في المشروع؟\nمثال: ضيف ملف utils.js فيه دالتين جمع وطرح') || '').trim();
      if (!want) return;
      say('مساعد المشروع بيفكر…');
      const line = document.createElement('div');
      line.className = 'out';
      out.appendChild(line);
      const prompt = 'انت مساعد برمجة جوه محرر أكواد. المشروع فيه الملفات دي:\n' + projectBrief() +
        '\nالمطلوب من المستخدم: ' + want +
        '\nارجع JSON صرف بالشكل ده بالظبط ومن غير أي كلام قبله أو بعده:\n' +
        '{"say":"شرح قصير بالعربي","ops":[{"op":"create","path":"utils.js","content":"محتوى الملف كامل"}]}\n' +
        'قواعد: op تكون create أو update · المسار بأحرف إنجليزي وامتداد صح · content كامل للملف مش جزء منه · أقصى ١٠ عمليات · لو مفيش داعي لتعديل ارجع ops فاضية.';
      let txt = '';
      try {
        const res = await streamChat({ tool: true, messages: [{ role: 'user', content: prompt }] }, function (t) {
          line.textContent = String(t || '').slice(-300);
          try { out.scrollTop = out.scrollHeight; } catch (e2) {}
        });
        txt = String((res && res.reply) || '');
      } catch (e) {
        line.remove();
        say('مساعد المشروع مش متاح دلوقتي — جرّب تاني بعد شوية.', true);
        return;
      }
      line.remove();
      const plan = parsePlan(txt);
      if (!plan) { say('المساعد رد بشكل مش مفهوم (مش JSON) — مفيش أي ملف اتغيّر. جرّب تكتب طلبك أوضح.', true); return; }
      if (!plan.ops.length) { say(plan.say ? ('المساعد: ' + plan.say) : 'المساعد مرجّعش أي تعديلات.'); return; }
      openPlanSheet(plan);
    }
    function verWhen(t) {
      try { return new Date(t).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
      catch (e) { return new Date(t).toISOString().slice(0, 16).replace('T', ' '); }
    }
    function openHist() {
      const old = $('#edHist');
      if (old) { old.remove(); return; }
      const arr = verRead().slice().reverse();
      const box = document.createElement('div');
      box.id = 'edHist';
      box.style.cssText = 'position:absolute;inset:auto 8px 56px 8px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:10px;z-index:12;max-height:70%;overflow:auto;font:13px system-ui;color:#eef0ff;direction:rtl;text-align:right';
      if (!arr.length) {
        box.innerHTML = '<div style="font-weight:700;margin-bottom:6px">سجل الإصدارات</div>' +
          '<div style="color:#8E8B9C;line-height:1.7">لسه مفيش نسخ. أول ما تعدّل وتحفظ (أو يستنى الحفظ التلقائي ثانية) هتتكوّن نسخة تقدر ترجعلها.</div>';
      } else {
        box.innerHTML = '<div style="font-weight:700;margin-bottom:6px">سجل الإصدارات (' + arr.length + ')</div>' +
          arr.map(function (v, i) {
            const chars = (v.files || []).reduce(function (a, f) { return a + String(f.content || '').length; }, 0);
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid #2b3d4d">' +
              '<span>' + escH(verWhen(v.t)) + ' · ' + ((v.files || []).length) + ' ملف · ' + chars + ' حرف' +
              (v.reason === 'manual' ? ' · حفظ يدوي' : '') + '</span>' +
              '<button type="button" class="ghost" data-rv="' + i + '" style="width:auto;padding:4px 10px">استعادة</button></div>';
          }).join('');
        box.querySelectorAll('[data-rv]').forEach(function (b) {
          b.onclick = function () { restoreVer(arr[Number(b.dataset.rv)]); };
        });
      }
      root.appendChild(box);
    }
    // ---- خريطة التبعيات: مين بيستورد مين في ملفات المشروع (كل حاجة محسوبة من الملفات نفسها) ----
    function normPath(p) {
      const parts = String(p || '').split('/');
      const out = [];
      parts.forEach(function (x) {
        if (!x || x === '.') return;
        if (x === '..') { out.pop(); return; }
        out.push(x);
      });
      return out.join('/');
    }
    function depsOfFile(f) {
      const c = String(f.content || '');
      const ext = (f.path.split('.').pop() || '').toLowerCase();
      const found = [];
      const push = function (x) { if (x && found.indexOf(x) < 0) found.push(x); };
      if (['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx'].indexOf(ext) >= 0) {
        let m;
        const re = /(?:import\s+[^'"]*?from\s*|require\(\s*|import\(\s*)['"]([^'"]+)['"]/g;
        while ((m = re.exec(c))) push(m[1]);
      } else if (ext === 'html' || ext === 'htm') {
        let m;
        const re1 = /<script[^>]+src\s*=\s*['"]([^'"]+)['"]/gi;
        while ((m = re1.exec(c))) push(m[1]);
        const re2 = /<link[^>]+href\s*=\s*['"]([^'"]+)['"]/gi;
        while ((m = re2.exec(c))) push(m[1]);
      } else if (ext === 'css') {
        let m;
        const re = /@import\s+(?:url\()?\s*['"]([^'"]+)['"]/g;
        while ((m = re.exec(c))) push(m[1]);
      } else if (ext === 'py') {
        let m;
        const re = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.,\s]+))/gm;
        while ((m = re.exec(c))) push((m[1] || m[2] || '').split(',')[0].trim());
      }
      return found;
    }
    function depsMap() {
      const files = tabs.map(function (t) { return { path: t.name, content: t.content }; });
      const have = {};
      files.forEach(function (f) { have[f.path] = true; });
      const edges = [];
      const incoming = {};
      files.forEach(function (f) {
        depsOfFile(f).forEach(function (raw) {
          const spec = String(raw || '').trim();
          if (!spec) return;
          // html/css: أي مسار مش لينك خارجي بيبقى نسبي للملف (مفيش «باكدجات» في HTML/CSS)
          const fext = (f.path.split('.').pop() || '').toLowerCase();
          const isWeb = fext === 'html' || fext === 'htm' || fext === 'css';
          const isUrl = /^(https?:)?\/\//i.test(spec) || /^data:/i.test(spec);
          const rel = !isUrl && (isWeb || spec.charAt(0) === '.' || spec.charAt(0) === '/');
          let target = '', status = 'خارجي';
          if (rel) {
            const base = normPath(f.path.split('/').slice(0, -1).join('/') + '/' + spec);
            const tries = [base, base + '.js', base + '.ts', base + '.py', base + '.css', base + '.html', base + '/index.js'];
            target = tries.filter(function (t) { return have[t]; })[0] || '';
            status = target ? 'موجود' : 'مش موجود في المشروع';
          }
          if (target) incoming[target] = (incoming[target] || 0) + 1;
          edges.push({ from: f.path, to: target || spec, status: status });
        });
      });
      const orphans = files.map(function (f) { return f.path; }).filter(function (p2) {
        return !incoming[p2] && !/^(index\.html|main\.(js|py)|app\.(js|py)|README.*)$/i.test(p2);
      });
      return { files: files.map(function (f) { return f.path; }), edges: edges, orphans: orphans };
    }
    function openDeps() {
      const old = $('#edDeps');
      if (old) { old.remove(); return; }
      const box = document.createElement('div');
      box.id = 'edDeps';
      box.style.cssText = 'position:absolute;inset:auto 8px 56px 8px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:10px;z-index:12;max-height:76%;overflow:auto;font:13px system-ui;color:#eef0ff;direction:rtl;text-align:right';
      const m = depsMap();
      let html = '<div style="font-weight:700;margin-bottom:6px">خريطة التبعيات (' + m.files.length + ' ملف)</div>';
      if (!m.edges.length) {
        html += '<div style="color:#8E8B9C;line-height:1.7">مفيش أي استيراد بين ملفات المشروع المفتوحة دلوقتي. لو المشروع فيه ملفات مش مفتوحة، افتحها الأول عشان تتحسب.</div>';
      } else {
        html += m.edges.map(function (e) {
          // نقطة ملوّنة بدل الإيموجي: بعض الأجهزة مش عندها الخط فبتطلع مربع فاضي
          const dot = e.status === 'موجود' ? '#37d67a' : (e.status === 'خارجي' ? '#8E8B9C' : '#ff5c5c');
          return '<div style="padding:5px 0;border-top:1px solid #2b3d4d;unicode-bidi:plaintext;text-align:start"><span style="color:' + dot + '">●</span> ' + escH(e.from) + ' ← ' + escH(e.to) + (e.status === 'خارجي' ? ' (خارجي)' : (e.status === 'موجود' ? '' : ' — ' + e.status)) + '</div>';
        }).join('');
      }
      if (m.orphans.length) html += '<div style="margin-top:8px;color:#8E8B9C">ملفات محدش بيستوردها: ' + m.orphans.map(escH).join(' · ') + '</div>';
      box.innerHTML = html;
      root.appendChild(box);
    }
    // ---- «افهم صورة → كود»: نفس محرك /api/chat اللي بيشوف الصور (Gemini/Groq/Cloudflare vision) ----
    // الصورة بتتصغّر لـ768px وبتتحول JPEG قبل الإرسال: الصور الكبيرة بتتقطع أو تترفض.
    let visImg = '';
    function codeOfReply(t) {
      const txt = String(t || '');
      const m = txt.match(/```[a-zA-Z0-9+#._-]*[ \t]*\r?\n([\s\S]*?)```/);
      if (m) return m[1].replace(/\s+$/, '');
      const noFence = txt.replace(/^```[a-zA-Z0-9+#._-]*[ \t]*\r?\n?/, '').replace(/```[ \t]*$/, '');
      return noFence.trim();
    }
    // تصغير الصورة قبل الإرسال: المحرك بيرفض أو بيقطع الصور الكبيرة
    function shrinkImage(f, ok, fail) {
      try {
        const img = new Image();
        img.onload = function () {
          const max = 768;
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', 0.85), c.width, c.height);
        };
        img.onerror = function () { fail('مش قادر أقرا الصورة دي.'); };
        img.src = URL.createObjectURL(f);
      } catch (e) { fail('مش قادر أقرا الصورة دي.'); }
    }
    function openVision() {
      const old = $('#edVis');
      if (old) { old.remove(); return; }
      const box = document.createElement('div');
      box.id = 'edVis';
      box.style.cssText = 'position:absolute;inset:auto 8px 56px 8px;background:#1d2b36;border:1px solid #2b3d4d;border-radius:12px;padding:10px;z-index:12;max-height:76%;overflow:auto;font:13px system-ui;color:#eef0ff;direction:rtl;text-align:right';
      box.innerHTML =
        '<div style="font-weight:700;margin-bottom:6px">افهم صورة → كود</div>' +
        '<div style="color:#8E8B9C;line-height:1.6;margin-bottom:8px">اختار صورة (سكرين شوت أو رسم) واسأل عنها؛ لو ردها كود تقدر تحطه في المحرر بضغطة. المحرك بيشتغل على فيرسل — على Cloudflare مالوش مفاتيح وبيرجّع 503.</div>' +
        '<input type="file" id="edVisFile" accept="image/*" style="width:100%;margin-bottom:8px;color:#E9EDF2">' +
        '<input id="edVisPrompt" value="حوّل الصورة دي لكود HTML وCSS مطابق للشكل. اكتب الكود بس." style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #2b3d4d;background:#0f1a22;color:#eef0ff;margin-bottom:8px">' +
        '<button type="button" class="genbtn" id="edVisGo">حوّلها</button> ' +
        '<button type="button" class="genbtn" id="edVisClose">إغلاق</button>' +
        '<div id="edVisOut" style="margin-top:8px;white-space:pre-wrap;line-height:1.7;unicode-bidi:plaintext;text-align:start;max-height:32vh;overflow:auto"></div>';
      root.appendChild(box);
      const vo = box.querySelector('#edVisOut');
      box.querySelector('#edVisClose').onclick = function () { box.remove(); };
      box.querySelector('#edVisFile').onchange = function (e) {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const img = new Image();
        img.onload = function () {
          const max = 768;
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          visImg = c.toDataURL('image/jpeg', 0.85);
          vo.textContent = 'الصورة جاهزة: ' + c.width + '×' + c.height + ' — دوس «حوّلها».';
        };
        img.onerror = function () { vo.textContent = 'مش قادر أقرا الصورة دي.'; };
        img.src = URL.createObjectURL(f);
      };
      box.querySelector('#edVisGo').onclick = async function () {
        if (!visImg) { vo.textContent = 'اختار صورة الأول.'; return; }
        const prompt = box.querySelector('#edVisPrompt').value || 'وصف الصورة';
        vo.textContent = 'بيبعت الصورة للمحرك...';
        try {
          const h = { 'content-type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch('/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], image: visImg }) });
          const j = await r.json().catch(function () { return null; });
          if (!r.ok || !j) throw new Error((j && (j.error || j.reply)) || ('HTTP ' + r.status));
          const txt = String(j.reply || '').trim();
          if (!txt) throw new Error('الرد رجع فاضي.');
          vo.textContent = txt;
          const put = document.createElement('button');
          put.type = 'button';
          put.className = 'genbtn';
          put.textContent = 'حطّه في المحرر';
          put.onclick = function () {
            // الموديل بيرد غالبًا بسطر كلام قبل الكود وبعده: ناخد أول بلوك كود بس
            const code = codeOfReply(txt);
            if (cm) { cm.replaceSelection(/\n$/.test(code) ? code : code + '\n'); cm.focus(); }
            box.remove();
            say('اتحط رد الصورة في المحرر (' + code.split('\n').length + ' سطر).');
          };
          const wrap = document.createElement('div');
          // الزرار يلزق في آخر البانل: الرد الطويل ميزوّقوش تحت الشاشة
          wrap.style.cssText = 'position:sticky;bottom:-10px;margin-top:8px;padding:8px 0 2px;background:#1d2b36';
          wrap.appendChild(put);
          box.appendChild(wrap);
        } catch (e) {
          vo.textContent = 'مش قادر أقرا الصورة دلوقتي: ' + (e && e.message ? e.message : e) + ' — لو إنت على Cloudflare فالمحرك ده محتاج فيرسل.';
        }
      };
    }
    function restoreVer(v) {
      if (!v || !v.files || !v.files.length) return;
      if (!window.confirm('أرجّع نسخة ' + verWhen(v.t) + ' فيها ' + v.files.length + ' ملف؟ التغييرات الحالية هتتستبدل (وهتتحفظ نسخة منها في السجل).')) return;
      verPush('manual');
      tabs = v.files.map(function (f) {
        const nm = String(f.path || 'main.js');
        const c0 = String(f.content == null ? '' : f.content);
        return { name: nm, content: c0, lang: codeLangOf(nm), base: c0 };
      });
      switchTo(0);
      // switchTo مش بيعيد تحميل الكود لو التاب النشط هو نفسه رقم ٠، فلازم نحط المحتوى بإيدينا
      if (cm) {
        cm.setValue(tabs[0].content || '');
        try { cm.setOption('mode', (MODES[tabs[0].lang] || [])[1] || null); } catch (e) {}
        cm.clearHistory && cm.clearHistory();
      }
      renderTabs();
      updateStatus();
      updateEmpty();
      autosave();
      const h = $('#edHist'); if (h) h.remove();
      openConsole();
      say('رجّعت نسخة ' + verWhen(v.t) + ' — ' + tabs.length + ' ملف.');
    }
    if (cm) cm.on('change', autosave);
    root.__edFlush = function () { writeDraft(); if (save && ED_DIRTY) { try { pushNow(); } catch (e) {} } };
    ED_FLUSH = root.__edFlush;
    ED_DIRTY = false;
    markDirty(false);

    // ---- إعدادات المحرر: بتتحفظ على جهاز المستخدم ----
    const prefStyle = document.createElement('style');
    prefStyle.id = 'edPrefCss';
    root.appendChild(prefStyle);
    const PREF_KEY = 'ed.prefs';
    const prefs = { fs: 15, tab: 4, wrap: true, nums: true, active: true, theme: 'nexora' };
    try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}); } catch (e) {}
    function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }
    function applyPrefs() {
      // الثيمة بتتطبّق على المحرر نفسه (أسطح + هوامش + ألوان الرموز)، وبتفضل محفوظة على الجهاز.
      try {
        if (!document.getElementById('edThemeCss')) {
          const ts = document.createElement('style'); ts.id = 'edThemeCss'; ts.textContent = edThemeCss();
          document.head.appendChild(ts);
        }
        root.setAttribute('data-theme', edThemeId());
        window.__edApplyPrefs = applyPrefs;
      } catch (e0) {}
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
        '<div style="font-weight:700;margin-top:10px">ثيمة المحرر</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 2px">' + Object.keys(ED_THEMES).map(function (id) {
          const t = ED_THEMES[id], on = edThemeId() === id;
          return '<button type="button" data-th="' + id + '" style="width:auto;padding:6px 10px;border-radius:9px;cursor:pointer;border:1px solid ' + (on ? '#FFDC68' : t.line2) + ';background:' + t.code + ';color:' + t.txt + ';font:600 11.5px system-ui">' + t.name + '</button>';
        }).join('') + '</div>' +
        '<div style="font-size:11.5px;opacity:.7;margin-top:6px">بتتحفظ على جهازك.</div>';
      box.querySelectorAll('[data-th]').forEach(function (b) {
        b.onclick = function () { window.edThemeSet(b.getAttribute('data-th')); openPrefs(); };
      });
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

    function renderTabs() {
      tabsEl.innerHTML = '';
      const scroll = document.createElement('div');
      scroll.className = 'ed-tabscroll';
      tabs.forEach(function (t, i) {
        const b = document.createElement('button');
        b.className = 'ed-tab' + (i === active ? ' on' : '');
        const dot = document.createElement('span');
        dot.className = 'fi';
        dot.style.background = extColor(t.name);
        b.appendChild(dot);
        b.appendChild(document.createTextNode(t.name));
        b.onclick = function () { switchTo(i); };
        scroll.appendChild(b);
      });
      tabsEl.appendChild(scroll);
      const plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'ed-plus';
      plus.setAttribute('data-a', 'newtab');
      plus.setAttribute('aria-label', 'ملف جديد');
      plus.textContent = '+';
      tabsEl.appendChild(plus);
      const cur = tabs[active];
      if (cur) {
        const ln = $('#edLangName');
        if (ln) ln.textContent = NAMES[cur.lang] || cur.lang;
        const cf = $('#edCurFile');
        if (cf) { cf.textContent = cur.name; cf.title = cur.name; }
        const mn = $('#edMTabName'), md = $('#edMTabDot'), ml = $('#edMLang'), mr = $('#edMResLang');
        if (mn) mn.textContent = cur.name;
        if (md) md.style.background = extColor(cur.name);
        if (ml) ml.textContent = NAMES[cur.lang] || cur.lang;
        if (mr) mr.textContent = NAMES[cur.lang] || cur.lang;
      }
      paintTree();
    }
    let swGen = 0;
    async function switchTo(i) {
      // لو اتبدّل لتبويبين ورا بعض، الأول كان بيكمّل بعد التاني ويخلي التبويب الظاهر
      // مش صاحب المحتوى اللي في المحرر. الجيل بيتأكد إن آخر تبديل بس هو اللي بيرسم.
      const gen = ++swGen;
      if (cm) tabs[active].content = cm.getValue();
      active = i;
      await loadMode(tabs[i].lang);
      if (gen !== swGen) return;
      renderKeys(tabs[i].lang);
      const syms = $('#edSyms'); if (syms) syms.remove();
      if (cm) {
        cmSwap = true;
        try {
          cm.setValue(tabs[i].content);
          cm.setOption('mode', MODES[tabs[i].lang][1]);
          cm.refresh();
        } finally { setTimeout(function () { cmSwap = false; }, 0); }
      }
      renderTabs();
    }
    function addTab(lang, name, content) {
      if (cm) tabs[active].content = cm.getValue();
      const l = lang || 'js';
      // ملف جديد مش موجود على السيرفر: أساسه فاضي، فأول حفظ بيكتبه.
      tabs.push({ name: name || ('new' + (tabs.length + 1) + EXT[l]), content: (content != null ? String(content) : (TEMPLATE[l] || '')), lang: l, base: '' });
      return switchTo(tabs.length - 1);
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
        // كلاس .out ضروري: تبويب «النتيجة» بيخفي أي div من غير .out/.err، فكان رد المساعد
        // بيتكتب في عنصر مخفي والمستخدم يشوف «بيسأل مساعد المنصة…» وبعدها مفيش حاجة.
        line.className = 'out';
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

    // ---- صندوق المساعد: طلب بالكتابة أو الصوت أو الصورة، والموافقة قبل أي تعديل ----
    async function aiSend() {
      if (!cm) { say('المحرر لسه بيحمّل — جرّب تاني بعد لحظة.', true); return; }
      const inp = $('#edAIIn');
      const q = inp ? String(inp.value || '').trim() : '';
      const img = aiImg;
      if (!q && !img) { say('اكتب طلبك الأول — أو دوس المايك واتكلم، أو ارفق صورة.', true); return; }
      aiImg = '';
      const prev = $('#edAIPrev'); if (prev) prev.hidden = true;
      if (inp) { inp.value = ''; inp.style.height = 'auto'; }
      const lang = (tabs[active] && tabs[active].lang) || 'js';
      const name = (tabs[active] && tabs[active].name) || 'main.js';
      const code = String(cm.getValue() || '').slice(0, 4000);
      openConsole(); setView('terminal');
      const mine = document.createElement('div'); mine.className = 'in';
      mine.textContent = 'أنت: ' + (q || '(صورة)');
      out.appendChild(mine);
      const line = document.createElement('div'); line.className = 'out';
      line.textContent = 'المساعد بيفكر…';
      out.appendChild(line);
      const prompt = 'انت مساعد برمجة جوه محرر أكواد. اللغة: ' + (NAMES[lang] || lang) + '\n' +
        'الملف المفتوح: ' + name + '\n```\n' + code + '\n```\n' +
        (img ? 'فيه صورة مرفقة — اعتبرها مرجع للشكل المطلوب.\n' : '') +
        'طلب المستخدم: ' + (q || 'حوّل الصورة دي لكود') + '\n' +
        'لو الطلب محتاج كود، اكتب الكود الكامل في كتلة واحدة (مش جزء ناقص)، واشرح التغيير في سطرين بس. متحطش مقدمات.';
      try {
        const body = { messages: [{ role: 'user', content: prompt }] };
        if (img) body.image = img;
        const res = await streamChat(body, function (t) {
          line.textContent = String(t || '').replace(/```[a-zA-Z0-9+#._-]*\n?/g, '');
          try { out.scrollTop = out.scrollHeight; } catch (e2) {}
        });
        const txt = String(res.reply || '').trim();
        if (!txt) { line.remove(); say('المساعد مرجّعش رد — جرّب تاني.', true); return; }
        line.textContent = txt.replace(/```[a-zA-Z0-9+#._-]*\n?/g, '');
        // كتلة كود في الرد؟ مفيش أي كتابة على الملف غير لما المستخدم يدوس بنفسه.
        const m = txt.match(/```[a-zA-Z0-9+#._-]*[ \t]*\r?\n([\s\S]*?)```/);
        if (m && m[1] && m[1].trim()) {
          const code2 = m[1].replace(/\s+$/, '');
          const bar = document.createElement('div');
          bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 0';
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'ghost'; b.textContent = 'طبّق على ' + name;
          b.onclick = function () {
            cm.replaceRange(code2 + '\n', { line: 0, ch: 0 }, { line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length });
            b.disabled = true; b.textContent = 'اتطبّق ✓';
            say('اتطبّق على ' + name + '. لو مش عاجبك، Ctrl+Z بيرجّعه زي ما كان.');
          };
          const b2 = document.createElement('button');
          b2.type = 'button'; b2.className = 'ghost'; b2.textContent = 'افتحه في تبويب جديد';
          b2.onclick = function () { addTab(lang, 'مساعد ' + name, code2); };
          bar.appendChild(b); bar.appendChild(b2); out.appendChild(bar);
        }
      } catch (e) {
        line.remove();
        say('المساعد مش متاح دلوقتي — جرّب تاني بعد شوية.', true);
        try { console.warn('[editor ai composer]', e); } catch (e2) {}
      }
    }


    // ===== «تشغيل خطوة بخطوة (JavaScript فقط)» =====
    // ده مش debugger: مفيش سيرفر بيوقف البرنامج. بنحط علامة __S قبل كل جملة، والعلامة
    // بترمي استثناء لما نوصل للسطر المطلوب (أو للعدّاد المطلوب)، فبنشوف السطر وقيم المتغيرات.
    // كل خطوة بتعيد تشغيل البرنامج من الأول — أي fetch أو كتابة ملف هتتكرر، وده مكتوب للمستخدم.
    function stepScan(line, inBlock, inTpl) {
      let b = inBlock, t = inTpl;
      for (let i = 0; i < line.length; i++) {
        const c = line[i], n = line[i + 1];
        if (b) { if (c === '*' && n === '/') { b = false; i++; } continue; }
        if (t) { if (c === '\\') { i++; continue; } if (c === '`') t = false; continue; }
        if (c === '/' && n === '*') { b = true; i++; continue; }
        if (c === '/' && n === '/') break;
        if (c === '`') { t = true; continue; }
        if (c === '"' || c === "'") { i++; while (i < line.length && line[i] !== c) { if (line[i] === '\\') i++; i++; } continue; }
      }
      return { b: b, t: t };
    }
    const STEP_BAD = /^(?:[.?:)\]},]|&&|\|\||\+\+|\+\s*=?|\*\*?|\/\/|\/\*|\/=|=>)/;
    const STEP_BADW = /^(?:else|catch|finally|case|default)\b/;
    function stepTargets(src) {
      const lines = String(src).split('\n'), res = [];
      let b = false, t = false, boundary = true;
      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i], tr = raw.trim();
        const inCode = !b && !t;
        const cmt = /^\/\//.test(tr) || /^\/\*/.test(tr) || /^\*/.test(tr) || /^\*\//.test(tr);
        if (tr && inCode && !cmt) {
          if (boundary && !STEP_BAD.test(tr) && !STEP_BADW.test(tr)) res.push(i + 1);
        }
        const st = stepScan(raw, b, t);
        b = st.b; t = st.t;
        if (tr && !cmt) boundary = /[;{}:]$/.test(tr) || /\*\/$/.test(tr);
        else if (tr && /\*\/$/.test(tr)) boundary = true;
      }
      return res;
    }
    function stepNames(src) {
      const names = [], add = function (n) { if (n && names.indexOf(n) < 0 && names.length < 80) names.push(n); };
      let m;
      const r1 = /(?:^|[^\w$.])(?:let|const|var)\s+([A-Za-z_$][\w$]*)/g;
      while ((m = r1.exec(src))) add(m[1]);
      const r2 = /function\s+([A-Za-z_$][\w$]*)/g;
      while ((m = r2.exec(src))) add(m[1]);
      // باراميترات الدوال: من غيرها الوقفة جوه دالة مش بتوري قيمة الباراميتر
      const r3 = /function\s*[A-Za-z_$\w$]*\s*\(([^)]*)\)/g;
      while ((m = r3.exec(src))) {
        String(m[1] || '').split(',').forEach(function (a) {
          const nm = a.trim().split('=')[0].trim();
          if (/^[A-Za-z_$][\w$]*$/.test(nm)) add(nm);
        });
      }
      return names;
    }
      function stepSnapExpr(names) {
    if (!names.length) return 'null';
    // القيم بتتحوّل لنص جوه الـiframe: لو بعتنا دالة أو كائن فيه دالة، postMessage بيرمي
    // DataCloneError والسكربت بيسكت — ده اللي كان مخلي الوقفة متوصلش خالص.
    let s = 'function(){var o={};';
    names.forEach(function (n) {
      s += 'try{var _v=' + n + ';o[' + JSON.stringify(n) + ']=(typeof _v==="function")?"دالة":((typeof _v==="object"&&_v!==null)?(function(){try{return JSON.stringify(_v)}catch(e){return "كائن"}})():String(_v))}catch(e){o[' + JSON.stringify(n) + ']="—"}';
    });
    return s + 'return o}';
  }
function stepInstrument(src, targetLine) {
      const lines = String(src).split('\n'), targets = stepTargets(src), snap = stepSnapExpr(stepNames(src)), res = [];
      for (let i = 0; i < lines.length; i++) {
        const ln = i + 1;
        // snapshot على كل سطر: القيم بتتقري بس وقت الوقفة (الدالة بتتنشئ ومبتتنفذش)
        if (targets.indexOf(ln) >= 0) res.push('__S(' + ln + ',' + snap + ');' + lines[i]);
        else res.push(lines[i]);
      }
      return { code: res.join('\n'), targets: targets };
    }
    let stepState = { code: '', count: 0, target: 0, mark: null };
    // نقاط التوقف: السطر → عدد المرات اللي وقفنا فيها عنده (عشان «كمّل» يعدّي الوقفة اللي فاتت)
    let bpSet = new Set(), bpSeen = {};
    function renderBps() {
      try {
        const host = document.querySelector('.ed-root .CodeMirror');
        const cmi = host && host.CodeMirror;
        if (!cmi) return;
        for (let i = 0; i < cmi.lineCount(); i++) cmi.removeLineClass(i, 'gutter', 'ed-bpline');
        bpSet.forEach(function (l) { try { cmi.addLineClass(l - 1, 'gutter', 'ed-bpline'); } catch (e) {} });
        // من غير refresh الكود بيعيد رسم نفسه مرتين فوق بعض (نص مكرر) بعد تغيير كلاسات الهامش
        try { cmi.refresh(); } catch (e) {}
      } catch (e) {}
    }
    // تمييز سطر الوقفة بكلاس على خلفية السطر بدل markText: الـmarkText كان بيرسم نص السطر
    // مرتين فوق بعض (باين في سكرين شوت ١٠ ديسمبر) لما السطر عليه كمان كلاس هامش.
    function markStepLine(n) {
      try {
        const host = document.querySelector('.ed-root .CodeMirror');
        const cmi = host && host.CodeMirror;
        if (!cmi) return;
        if (stepState.markLine) { try { cmi.removeLineClass(stepState.markLine - 1, 'background', 'ed-stepmark'); } catch (e0) {} stepState.markLine = 0; }
        if (!n) return;
        const idx = Math.min(cmi.lineCount() - 1, Math.max(0, Number(n) - 1));
        cmi.addLineClass(idx, 'background', 'ed-stepmark');
        stepState.markLine = idx + 1;
        cmi.scrollIntoView({ line: idx, ch: 0 }, 120);
      } catch (e) {}
    }
    // تشغيل الكود المحقون جوّه iframe معزول، والتوقف عند السطر/العدّاد المطلوب
    function runJsStep(code, out, opts, done) {
      const target = Number((opts && opts.stopLine) || 0), count = Number((opts && opts.stopCount) || 0), bps = (opts && opts.bps) || {};
      const frame = document.createElement('iframe');
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.style.display = 'none';
      document.body.appendChild(frame);
      const id = 's' + Math.random().toString(36).slice(2);
      const safe = String(code).replace(/<\/script/gi, '<\\/script');
      const html = '<!doctype html><meta charset="utf-8"><script>' +
        'var send=function(k,a){try{parent.postMessage({ed:' + JSON.stringify(id) + ',k:k,t:Array.prototype.map.call(a,function(x){try{return (typeof x==="object"&&x!==null)?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ")}, "*")}catch(e){}};' +
        'console.log=function(){send("log",arguments)};console.error=function(){send("error",arguments)};console.warn=console.log;console.info=console.log;' +
        'window.onerror=function(m,src,l){send("error",[m+(l?(" (سطر "+l+")"):"")])};' +
        'var __n=0,__c={},STOPL=' + Number(target || 0) + ',STOPC=' + Number(count || 0) + ',BPS=' + JSON.stringify(bps) + ';' +
        'function __S(l,snap){__n++;__c[l]=(__c[l]||0)+1;var bp=!!(BPS[l]!==undefined&&__c[l]>BPS[l]);if(bp||(STOPL&&l===STOPL)||(!STOPL&&STOPC&&__n===STOPC)){var v=null;if(snap){try{v=snap()}catch(e){}}try{parent.postMessage({ed:' + JSON.stringify(id) + ',k:"stop",line:l,vars:v,n:__n,c:__c[l],bp:bp},"*")}catch(e){}throw {__step:1};}}' +
        'try{' + safe + '}catch(e){if(!(e&&e.__step)){var __st=(e&&e.stack)||"";var __m=__st.match(/:(\\d+):(\\d+)/);send("error",[((e&&e.message)?e.message:String(e))+(__m?(" (سطر "+__m[1]+")"):"")])}}' +
        'try{send("done",[__n])}catch(e){}' +
        '<\/script>';
      frame.srcdoc = html;
      let finished = false, lines = 0;
      const finish = function (payload) {
        if (finished) return;
        finished = true;
        window.removeEventListener('message', onMsg);
        try { frame.remove(); } catch (e) {}
        if (done) done(payload);
      };
      function onMsg(ev) {
        if (!ev.data || ev.data.ed !== id) return;
        if (ev.data.k === 'stop') { finish(ev.data); return; }
        if (ev.data.k === 'done') { finish({ done: true, n: Number(ev.data.t) || 0 }); return; }
        if (++lines > 1000) {
          const d0 = document.createElement('div');
          d0.className = 'out';
          d0.textContent = '… وقفنا عرض الناتج بعد ١٠٠٠ سطر.';
          out.appendChild(d0);
          finish({ done: true, n: 0 });
          return;
        }
        const d = document.createElement('div');
        d.className = (ev.data.k === 'error') ? 'err' : 'out';
        d.textContent = (ev.data.k === 'error' ? '✖ ' : '') + ev.data.t;
        out.appendChild(d);
      }
      window.addEventListener('message', onMsg);
      setTimeout(function () { finish({ timeout: true }); }, 35000);
    }
    function runStep() {
      if (!tabs.length) return;
      const code = cm ? cm.getValue() : tabs[active].content;
      const lang = tabs[active].lang;
      if (lang !== 'js' && lang !== 'ts') {
        say('«تشغيل خطوة بخطوة» متاح لـJavaScript بس. ' + (NAMES[lang] || lang) + ' مالوش نفس الوضع على المنصة.', true);
        return;
      }
      const se = jsSyntaxError(code);
      if (se) { say('✖ خطأ في الصياغة (SyntaxError): ' + se, true); return; }
      // فيه نقاط توقف؟ يبقى «تشغيل خطوة بخطوة» معناه: اجرِ لحد أول نقطة، وبعدها كمّل للتالية.
      const useBp = bpSet.size > 0;
      const fresh = stepState.code !== code;
      const ins = stepInstrument(code, (!useBp && fresh) ? stepState.target : 0);
      if (!ins.targets.length) { say('مش قادر أحدد جمل في الكود ده — شغّلته تشغيل عادي.', true); runJs(code, out); return; }
      openConsole(); out.innerHTML = '';
      setView('terminal');
      const stopLine = (!useBp && fresh) ? stepState.target : 0;
      const stopCount = useBp ? 0 : (fresh ? (stopLine ? 0 : 1) : stepState.count + 1);
      const bps = {};
      if (useBp) bpSet.forEach(function (l) { bps[l] = bpSeen[l] || 0; });
      stepState.code = code;
      const bpList = useBp ? Array.from(bpSet).sort(function (a, b) { return a - b; }).join('، ') : '';
      dbg((useBp ? ('نقاط التوقف: ' + bpList) : ('خطوة بخطوة: ' + ins.targets.length + ' جملة · ' + (stopLine ? ('هوقف عند السطر ' + stopLine) : ('الخطوة رقم ' + stopCount)))) +
        ' · كل وقفة بتعيد تشغيل البرنامج من الأول (أي fetch أو كتابة ملف هتتكرر)');
      say(useBp ? ('▶ بجري لحد أول نقطة توقف (' + bpList + ') ...') : (stopLine ? ('▶ بجري لحد السطر ' + stopLine + ' ...') : ('▶ الخطوة رقم ' + stopCount + ' ...')));
      runJsStep(ins.code, out, { stopLine: stopLine, stopCount: stopCount, bps: bps }, function (d) {
        if (d && d.timeout) {
          stepState.count = 0; stepState.code = '';
          const tRow = document.createElement('div');
          tRow.className = 'err';
          tRow.textContent = '⏱ التشغيل خطوة بخطوة طول أكتر من ٣٥ ثانية فوقفناه — غالبًا حلقة ما بتخلصش، راجع شرط الوقوف.';
          out.appendChild(tRow);
          return;
        }
        if (d && d.done) {
          stepState.count = 0; stepState.code = '';
          const doneRow = document.createElement('div');
          doneRow.className = 'out';
          doneRow.textContent = '✓ الكود خلص (' + (Number(d.n) || 0) + ' جملة اتنفذت) من غير ما يوصل لنقطة توقف تانية.';
          out.appendChild(doneRow);
          return;
        }
      const line = Number(d.line) || 0, vars = (d.vars && typeof d.vars === 'object') ? d.vars : {};
      const n = Number(d.n) || 0, isBp = !!d.bp;
        stepState.count = n;
        if (isBp) bpSeen[line] = Number(d.c) || 0;
        if (fresh && stopLine) stepState.target = 0;
        markStepLine(line);
        const row = document.createElement('div');
        row.className = 'out';
        row.textContent = isBp
          ? ('⏸ وقفت عند نقطة توقف سطر ' + line + ' (المرة ' + (Number(d.c) || 1) + ') — دوس «تشغيل خطوة بخطوة» تاني وهيكمّل لحد النقطة اللي بعدها.')
          : ('⏸ وقفت عند السطر ' + line + ' — دوس «تشغيل خطوة بخطوة» تاني عشان السطر اللي بعده.');
        out.appendChild(row);
        const keys = Object.keys(vars);
        if (keys.length) {
          const v = document.createElement('div');
          v.className = 'out';
          v.textContent = 'القيم عند الوقفة: ' + keys.map(function (k) {
            let val; try { val = (typeof vars[k] === 'object' && vars[k] !== null) ? JSON.stringify(vars[k]) : String(vars[k]); } catch (e) { val = '?'; }
            return k + ' = ' + val;
          }).join(' · ');
          out.appendChild(v);
        }
        const tip = document.createElement('div');
        tip.className = 'dbg';
        tip.textContent = 'اختيار سطر معين: دوس على رقم السطر في الهامش الأول. المتغيرات اللي بره النطاق بتظهر «—».';
        out.appendChild(tip);
      });
    }

    function setView(v) {
      if (!cons) return;
      cons.dataset.v = v;
      root.querySelectorAll('.ed-con-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
      updateEmpty();
    }
    let RUN_BUSY = false;
    // مسار خروج واحد لكل تشغيلة. قبل كده كل فرع كان مسؤول يقفل بنفسه، والفرع اللي بينسى (معاينة
    // HTML وCSS، وطلب الإدخال) كان بيسيب الزرار مقفول والشاشة ساكتة لكل تشغيلة بعده لحد الريفريش.
    // دلوقتي: أي سطر نهائي بيقفل، وfinally بيقفل أي رجوع بدري، ومؤقّت أمان بيقفل لو حد نسي.
    let RUN_TOKEN = null;
    let IN_END = false;
    function endRun() {
      if (IN_END) return;
      IN_END = true;
      try {
        if (RUN_TOKEN && RUN_TOKEN.timer) clearTimeout(RUN_TOKEN.timer);
        RUN_TOKEN = null;
        setRunning(false);
        updateStatus();
      } finally { IN_END = false; }
    }
    function beginRun() {
      const tok = {};
      RUN_TOKEN = tok;
      tok.timer = setTimeout(function () { if (RUN_TOKEN === tok) endRun(); }, 300000);
      setRunning(true);
      return tok;
    }
    function setRunning(on) {
      RUN_BUSY = !!on;
      try { if (on) document.documentElement.dataset.runbusy = '1'; else delete document.documentElement.dataset.runbusy; } catch (e0) {}
      document.querySelectorAll('[data-a="run"]').forEach(function (b) {
        b.disabled = !!on;
        b.style.opacity = on ? '0.45' : '';
        b.style.cursor = on ? 'progress' : '';
        b.setAttribute('aria-busy', on ? 'true' : 'false');
        const sp = b.querySelector('span');
        if (sp) {
          if (on) { if (!b.dataset.lbl) b.dataset.lbl = sp.textContent; sp.textContent = 'بيشتغل…'; }
          else if (b.dataset.lbl) { sp.textContent = b.dataset.lbl; delete b.dataset.lbl; }
        }
      });
    }
    function updateStatus() {
      const el = $('#edStatus');
      if (!el) return;
      const errs = out.querySelectorAll('.err').length;
      const notes = Array.prototype.slice.call(out.querySelectorAll('.note'));
      const okNote = notes.some(function (d) { return d.textContent.indexOf('\u2713') === 0; }) || !!out.querySelector('.out.ok');
      const anyRun = out.children.length > 0;
      // سطر «▶ بيشتغل…» كان بيفضل موجود بعد ما الناتج يوصل، لأن الشرط كان بيعتمد على نوت
      // نجاح بس. أي سطر ناتج معناها التشغيل خلص، حتى لو مفيهاش ✓.
      // سطر البداية نفسه («▶ prog.php · PHP ...») بيطلع في .out، فلو حسبناه «خلصنا» الزرار
      // بيتفك فورًا مع أول سطر. الناتج الحقيقي هو أي سطر مابيبدأش بـ▶.
      const outs = Array.prototype.slice.call(out.querySelectorAll('.out'));
      const realOut = outs.some(function (d) { return !/^▶/.test(String(d.textContent || '').trim()); });
      const anyOut = outs.length > 0;
      const done = okNote || realOut;
      el.hidden = !anyRun || done; // سطر النجاح في المرجع واحد بس: نوت أخضر من غير شريط حالة فوقه
      el.className = 'ed-status' + (errs ? ' bad' : done ? ' ok' : '');
      // «بجهّز بيئة PHP…» كانت بتتكتب في الكونسول بس، واللي مش فاتح تبويب الكونسول بيشوف
      // «▶ بيشتغل…» العامة. سطر التجهيز بقى بيظهر في شريط الحالة نفسه، وبيتمسح لوحده أول ما نتيجة
      // أو خطأ يوصل.
      if (done || errs) window.__edPrep = '';
      // عدّاد ثواني في الشريط: من غيره الشاشة ساكتة تمامًا والتشغيل الطويل مش بيفرّق عن التعليق.
      const secs = window.__edT0 ? Math.floor((Date.now() - window.__edT0) / 1000) : 0;
      el.textContent = errs ? '\u2716 الكود وقف بخطأ — التفاصيل في تبويب الأخطاء' : done ? '\u2713 الكود اشتغل تمام' : (window.__edPrep ? '\u2699 ' + window.__edPrep : '\u25B6 بيشتغل…') + (secs > 2 && !done ? ' · ' + secs + ' ثانية' : '');
      // الزرار بيتفك بس لما نتيجة أو خطأ يوصل. ماينفعش يتفك على «مفيش مخرجات لسه»،
      // لأن updateStatus بتتنادى عند الضغط نفسه وكانت بترجّعه فورًا (عطل اتشاف مرتين).
      if (anyRun && (done || errs)) endRun();
    }
    function updateEmpty() {
      const emp = $('#edEmpty');
      if (!emp) return;
      const v = (cons && cons.dataset.v) || 'terminal';
      const cls = v === 'ready' ? 'note' : v === 'errors' ? 'err' : v === 'terminal' ? 'out' : 'dbg';
      const n = out.querySelectorAll('.' + cls).length;
      emp.hidden = n > 0;
      emp.textContent = n > 0 ? '' : (EMPTY_TXT[v] || '');
      updateStatus();
    }
    function openConsole() {
      cons.classList.add('on');
      cons.classList.toggle('gfx', root.dataset.wantgfx === '1');
      updateEmpty();
    }
    // كارت النتيجة على الموبايل: «Execution completed successfully» + الزمن، أو الخطأ.
    let RUN_T0 = 0;
    function mCard(ok) {
      const c = $('#edMCard');
      if (!c) return;
      // وضع «رسم» بس لما يكون فيه كانفس رسم حقيقي — من غيره شاشة النتيجة النصية بتفضل فاضية.
      if (cons) cons.classList.toggle('gfx', root.dataset.wantgfx === '1');
      const tw = document.getElementById('edTurtle');
      if (tw && window.innerWidth < 720) tw.style.display = (root.dataset.wantgfx === '1') ? 'flex' : 'none';
      c.hidden = false;
      c.classList.toggle('bad', !ok);
      c.querySelector('.ed-mok').textContent = ok ? '\u2713' : '!';
      c.querySelector('.ed-mct').textContent = ok ? 'الكود اشتغل تمام' : 'الكود وقف بخطأ';
      // سبب مفهوم تحت العنوان مباشرة: اللي بيشوف الخطأ مش بيقرأ الكونسول.
      try {
        let why = c.querySelector('.ed-mwhy');
        if (!why) { why = document.createElement('div'); why.className = 'ed-mwhy'; c.appendChild(why); }
        why.textContent = (!ok && window.__edWhy) ? window.__edWhy : '';
        why.hidden = !why.textContent;
      } catch (e0) {}
      const sec = $('#edMSec');
      if (sec) sec.textContent = ok ? ((Date.now() - (RUN_T0 || Date.now())) / 1000).toFixed(2) : '—';
    }
    function mFinish() {
      if (out.querySelector('.ed-mfin')) return;
      // على الديسكتوب المرجع مالوش [Program finished] — السطر ده للموبايل بس.
      if (window.innerWidth >= 720) return;
      const d = document.createElement('div');
      d.className = 'ed-mfin out';
      d.innerHTML = '[خلص التشغيل] <span class="ed-cur"></span>';
      out.appendChild(d);
    }
    // تمييز سطر الخطأ جوه الكود: بنقرا رقم السطر من نص الخطأ (Python: line N · JS: سطر N)
    function errLineOf(text) {
      const t = String(text || '');
      let m = t.match(/<exec>", line (\d+)/);
      if (m) return Number(m[1]);
      m = t.match(/\(سطر\s+(\d+)\)/);
      if (m) return Number(m[1]);
      m = t.match(/line\s+(\d+)/i);
      if (m) return Number(m[1]);
      m = t.match(/<anonymous>:(\d+):\d+/);
      if (m) return Number(m[1]);
      // مسارات المشغّل البعيد: prog.java:4 / prog.cpp:7 — من غيرها الخطأ كان بيتعرض من غير
      // ما السطر يتعلّم في المحرر، لأن النص مافيهوش كلمة line.
      m = t.match(/\b[\w.-]+\.(?:java|c|cc|cpp|cs|php|js|ts|py):(\d+)/);
      if (m) return Number(m[1]);
      return 0;
    }
    // رسالة بايثون الطويلة (Traceback …) بتدفن آخر سطر مفيد وسط مسارات داخلية للـPyodide.
    // بنعرض سطر واحد: نوع الخطأ + نصه + رقم سطر المستخدم، والـtraceback كامل بيتخزن في تبويب الأخطاء.
    function pyErrBrief(text) {
      const s0 = String(text || '');
      if (s0.indexOf('Traceback') === -1) return s0;
      const lines = s0.split('\n').map(function (x) { return x.replace(/\s+$/, ''); }).filter(function (x) { return x; });
      let last = '';
      for (let i = lines.length - 1; i >= 0; i--) {
        if (/^[A-Za-z_][\w.]*(Error|Exception|Warning|Interrupt|Exit)\b/.test(lines[i])) { last = lines[i]; break; }
      }
      if (!last) last = lines.length ? lines[lines.length - 1] : s0;
      let codeLine = 0;
      const hits = s0.match(/File "<exec>", line (\d+)/g);
      if (hits && hits.length) { const mm = hits[hits.length - 1].match(/line (\d+)/); codeLine = mm ? parseInt(mm[1], 10) : 0; }
      return last.trim().replace(/^\w+\./, '') + (codeLine ? ' — سطر ' + codeLine : '');
    }
    // التفاصيل الخام مش في وش المستخدم، لكن مش مخفية: سطر قابل للفتح جوه تبويب الأخطاء.
    function appendRawErr(raw) {
      try {
        const det = document.createElement('details');
        det.className = 'err';
        const sm = document.createElement('summary');
        sm.textContent = 'التفاصيل الكاملة';
        const pre = document.createElement('pre');
        pre.style.cssText = 'white-space:pre-wrap;direction:ltr;text-align:left;margin:6px 0 0;font-size:11px;opacity:.85';
        pre.textContent = String(raw || '');
        det.appendChild(sm); det.appendChild(pre);
        out.appendChild(det); updateEmpty();
      } catch (e4) {}
    }
    // خطأ من مشغّل بعيد (PHP/C++/Java/C#…) بيرجع سطر إنجليزي فيه مسار السيرفر الداخلي.
    // بنعرض نوع الخطأ ورقم السطر بس، والمسار والنص الخام بيتخزنوا في تبويب الأخطاء.
    function runErrBrief(text) {
      const raw = String(text || '');
      if (/Traceback \(most recent call last\)/.test(raw)) return pyErrBrief(raw);
      const lines = raw.split('\n').map(function (x) { return x.replace(/\s+$/, ''); }).filter(function (x) { return x; });
      // «Unhandled Exception:» لوحدها مابتقولش حاجة (C# بيبدأ كده)، فبنفضّل أول سطر فيه نص بعد
      // النقطتين، وبعدين نرجع لأول سطر فيه كلمة خطأ، وبعدين لأول سطر في الرسالة.
      let pick = '', first = '', label = '';
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (!/(Parse error|Fatal error|Syntax error|Notice|Warning|Error|error|Exception):/.test(l)) continue;
        if (!first) first = l;
        if (!pick && l.split(':').slice(1).join(':').trim()) pick = l;
      }
      if (!pick) pick = first || label || (lines.length ? lines[0] : raw);
      pick = pick.replace(/\s+in\s+\/[^\s]+/g, '').replace(/\s+on line (\d+)/, ' — سطر $1').trim();
      return pick.slice(0, 160);
    }
    // Java وC# وC++ وPHP بيرجّعوا نص الاستثناء إنجليزي خام، وC لوحده بيرجّع جملة عربية من
    // EXIT_WHY. الشكل لازم يبقى واحد في نفس المحرر: جملة عربية بتقول اللي حصل، ورسالة
    // الاستثناء نفسه ظاهرة جوّاها، والـstack كامل في «التفاصيل الكاملة».
    // النصوص دي متقاسة من المشغّل الحقيقي، مش متخيّلة:
    //   Java: Exception in thread "main" java.lang.RuntimeException: QA_CRASH
    //   C#  : Unhandled Exception:\nSystem.Exception: QA_CRASH
    //   C++ : terminate called after throwing an instance of 'std::runtime_error' / what():  QA_CRASH
    //   PHP : Fatal error: Uncaught Error: Call to undefined function x() in /home/wandbox/prog.php:1
    function runtimeErr(raw) {
      const t = String(raw || '');
      const one = function (x) { return String(x || '').replace(/\s+/g, ' ').trim(); };
      let m = t.match(/Exception in thread "[^"]*"\s+([\w.$]+)(?::\s*([^\n]*))?/);
      if (m) return { msg: one(m[2]) };
      m = t.match(/\b((?:[A-Za-z_][\w]*\.)*\w*Exception)[ \t]*:[ \t]*([^\n]+)/);
      if (m) return { msg: one(m[2]) };
      m = t.match(/terminate called after throwing an instance of '([^']+)'/);
      if (m) { const w = t.match(/what\(\)\s*:\s*([^\n]*)/); return { msg: one(w && w[1]) }; }
      m = t.match(/Fatal error:\s*Uncaught\s+([\w\\]+)\s*:\s*([^\n]*)/);
      if (m) return { msg: one(m[2]).replace(/\s+in\s+\/[^\s]+.*$/, '') };
      return null;
    }
    function sayRunErr(text) {
      const raw = String(text || '');
      if (typeof INFRA_ERR !== 'undefined' && INFRA_ERR.test(raw)) { say('\u2716 ' + AR_DOWN, true); return; }
      const rt = runtimeErr(raw);
      if (rt) {
        const ln0 = errLineOf(raw);
        // خطأ التشغيل في C++ (terminate/what) مفيش فيه رقم سطر أصلاً. قبل كده كان بيتساب من غير
        // علامة ومن غير كلام، فالمستخدم يفتكر إن المحرر علّم على سطر وهو ماعلّمش.
        say('\u2716 ' + (rt.msg ? ('الكود وقف بخطأ: ' + rt.msg.slice(0, 160)) : 'الكود وقف بخطأ.') + (ln0 ? '' : ' — الخطأ مش مربوط بسطر معيّن، فمفيش سطر متعلّم.'), true);
        if (ln0) markErrLine(ln0); else clearErrMark();
        appendRawErr(raw);
        return;
      }
      const brief = runErrBrief(raw);
      const ln3 = errLineOf(raw);
      say('\u2716 ' + brief + (ln3 ? '' : ' — الخطأ مش مربوط بسطر معيّن، فمفيش سطر متعلّم.'), true);
      if (ln3) markErrLine(ln3); else clearErrMark();
      if (brief !== raw.trim()) appendRawErr(raw);
    }
    // سطر «بجهّز بيئة …» كان بيفضل في الكونسول بعد ما التشغيل يخلص بخطأ. أي سطر ناتج أو خطأ
    // معناه إن التجهيز خلص، فبنشيله قبل كتابة السطر الجديد.
    let prepNote = null;
    function clearPrep() {
      try { if (prepNote && prepNote.parentNode) prepNote.remove(); } catch (e) {}
      prepNote = null; window.__edPrep = '';
      try { updateStatus(); } catch (e) {}
    }
    function say(text, isErr) {
      clearPrep();
      const d = document.createElement('div');
      d.className = isErr ? 'err' : 'out';
      d.textContent = text;
      out.appendChild(d);
      if (isErr) { const ln = errLineOf(text); if (ln) markErrLine(ln); }
      if (isErr) mCard(false);
      if (isErr) setView('errors');
      updateEmpty();
      // شريط الحالة كان بيتحدث عند الضغط بس، فسطر «⚙ بجهّز البيئة» كان بيفضل معلّق للأبد
      // لو التشغيل خلص بخطأ. أي سطر جديد (ناتج أو خطأ) بيعيد حساب الشريط.
      try { updateStatus(); } catch (e5) {}
    }
    function note(text) {
      const d = document.createElement('div');
      d.className = 'note';
      d.textContent = text;
      out.appendChild(d);
      if (String(text || '').indexOf('\u2713') === 0) { clearPrep(); mCard(true); mFinish(); }
      updateEmpty();
      return d;
    }
    function dbg(text) {
      const d = document.createElement('div');
      d.className = 'dbg';
      d.textContent = text;
      out.appendChild(d);
      updateEmpty();
    }
    // شجرة الملفات: بتتبني من مسارات المشروع الحقيقية (src/main.py → مجلد src وملف main.py).
    // مفيش بيانات تجريبية: لو مفيش مشروع مفتوح، بنعرض الملفات المفتوحة نفسها.
    function extColor(nm) {
      const e2 = String(nm).toLowerCase().split('.').pop();
      return ({ py: '#3B82F6', js: '#F7DF1E', ts: '#3178C6', html: '#E44D26', css: '#2965F1', md: '#9CA3AF', png: '#22C55E', jpg: '#22C55E', svg: '#F59E0B', json: '#F59E0B', sql: '#A78BFA', php: '#818CF8', java: '#F97316', c: '#60A5FA', cpp: '#60A5FA' })[e2] || '#8E8B9C';
    }
    function treeOf() {
      const roots = [], dirs = {};
      function parentFor(path) {
        const parts = String(path).split('/').filter(Boolean);
        let cur = '', parent = roots;
        for (let k = 0; k < parts.length - 1; k++) {
          const seg = parts[k];
          cur = cur ? cur + '/' + seg : seg;
          if (!dirs[cur]) { dirs[cur] = { dir: true, name: seg, kids: [] }; parent.push(dirs[cur]); }
          parent = dirs[cur].kids;
        }
        return parent;
      }
      // اللقطة اللي المحرر اتفتح بيها بتقدم على التبويبات: ملف جديد بيتعمل بعد الفتح مكانش
      // بيظهر في الشجرة غير بعد reload. الاتحاد بيخلي الملف الجديد يظهر فورًا.
      const seen = {}, list = [];
      (files.length ? files.map(function (f) { return String(f.path || f.name || ''); }) : []).forEach(function (pth) {
        if (pth && !seen[pth]) { seen[pth] = 1; list.push(pth); }
      });
      tabs.forEach(function (t) { if (t.name && !seen[t.name]) { seen[t.name] = 1; list.push(t.name); } });
      list.forEach(function (pth) { if (pth) parentFor(pth).push({ dir: false, name: String(pth).split('/').pop(), path: pth }); });
      return roots;
    }
    function paintTree() {
      const side = $('#edSide');
      if (!side) return;
      const openNames = {};
      tabs.forEach(function (t) { openNames[t.name] = 1; });
      const curName = tabs[active] ? tabs[active].name : '';
      let html = '<div class="ed-tree-h"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg><span class="ed-tree-name" title="' + escH(projName || '') + '">' + escH(projName || (files.length ? 'MyProject' : 'الملفات المفتوحة')) + '</span><button type="button" class="ed-tree-x" data-a="toggletree" aria-label="اطوِ الشجرة" title="اطوِ الشجرة">‹</button></div><div class="ed-tree">';
      function walk(nodes, lv) {
        nodes.forEach(function (n) {
          if (n.dir) {
            html += '<div class="ed-row dir lv' + lv + '"><span class="ic">▾</span><span>' + escH(n.name) + '</span></div>';
            walk(n.kids, Math.min(3, lv + 1));
          } else {
            html += '<button type="button" class="ed-row lv' + lv + (n.path === curName ? ' on' : '') + '" data-file="' + escH(n.path) + '"><span class="fi" style="background:' + extColor(n.name) + '"></span><span>' + escH(n.name) + '</span></button>';
          }
        });
      }
      walk(treeOf(), 0);
      html += '</div>';
      side.innerHTML = html;
    }
    // بعد الحفظ، screens بتقرا قايمة الملفات من السيرفر (١٦ ملف مثلاً) والشجرة كانت بتفضل على
    // اللقطة القديمة (١٥). الدالة دي بتستبدل اللقطة بالقايمة اللي رجعت من السيرفر وترسم تاني.
    window.__edSyncTree = function (paths) {
      try {
        if (!Array.isArray(paths)) return 0;
        const keep = paths.map(function (p) { return String(p || ''); }).filter(function (p) { return p && p.slice(-1) !== '/'; });
        if (!keep.length) return 0;
        files.length = 0;
        keep.forEach(function (p) { files.push({ path: p }); });
        paintTree();
        return keep.length;
      } catch (e) { return -1; }
    };
    async function openPath(pth) {
      let ex = -1;
      tabs.forEach(function (t, i) { if (t.name === pth) ex = i; });
      if (ex >= 0) { await switchTo(ex); return; }
      const f = files.filter(function (x) { return String(x.path || x.name) === pth; })[0];
      if (!f) return;
      if (cm) tabs[active].content = cm.getValue();
      const c0 = String(f.content == null ? (f.value || '') : f.content);
      tabs.push({ name: pth, content: c0, lang: langOf(pth), base: c0 });
      await switchTo(tabs.length - 1);
    }
    function showSide(force) {
      const side = $('#edSide');
      if (!side) return;
      const on = force === true ? true : !side.classList.contains('on');
      side.classList.toggle('on', on);
      const rb = root.querySelector('.ed-rail [data-a="files"]');
      if (rb) rb.classList.toggle('on', on);
      if (on) paintTree();
      if (cm) setTimeout(function () { cm.refresh(); }, 60);
    }
    async function setLang(l) {
      if (!tabs[active] || !MODES[l] || tabs[active].lang === l) return;
      // الملف المفتوح لغته من امتداده. تغيير القائمة مش بيعيد تسمية ملف موجود، عشان مايتنفذش
      // ملف .js على محرك PHP. القائمة هنا معناها: الملف الجديد هيكون إيه.
      const _n = String(tabs[active].name || '');
      const _e = (_n.split('.').pop() || '').toLowerCase();
      const _fileLang = { js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', ts: 'ts', tsx: 'ts', py: 'py', c: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', h: 'cpp', hpp: 'cpp', java: 'java', cs: 'cs', php: 'php', html: 'html', htm: 'html', css: 'css', sql: 'sql' }[_e];
      // قبل كده الاختيار كان بيترفض بسطر توست صغير: الشخص يختار PHP والزرار يفضل «Python» ومفيش
      // حاجة بتحصل. اللي بيختار لغة بيعني إنه عايز يشتغل بيها، فبنفتح ملف جديد بنفس اللغة
      // والامتداد الصح ونقول له إن ده اللي حصل.
      if (_fileLang && _fileLang !== l) {
        const _msg = 'الملف «' + _n + '» لغته ' + (NAMES[_fileLang] || _fileLang) + ' — فتحتلك ملف جديد بـ' + (NAMES[l] || l) + '.';
        // التوست المحلي كان بيترمي جوه شاشة المحرر، وaddTab بتعيد رسمها فبيمسح قبل ما يبان خالص.
        // توست المنصة ثابت فوق الشاشة وبيفضل ٢.٨ ثانية، فبيبان بعد ما التبويب الجديد يفتح.
        addTab(l);
        if (window.toast) { try { window.toast(_msg); } catch (e) { toast(_msg); } } else toast(_msg);
        return;
      }
      const prev = tabs[active].lang;
      tabs[active].lang = l;
      // تحميل المود لو فشل ميمنعش تبديل اللغة: الاختيار لازم يثبت والواجهة تتحدث.
      try { await loadMode(l); } catch (e) {}
      renderKeys(l);
      if (cm) {
        // الستارتر بيتحط في مخزن مؤقت جديد بس (اسمه لسه newN.ext ومش موجود في ملفات المشروع).
        // ملف مفتوح من المشروع عمره ما بيتكتب فوقه ستارتر — ده اللي كان بيضيّع محتوى app.js،
        // والأوتوسيف كان بيرفعه للسيرفر بعد ١.٥ ثانية، يعني ضياع حقيقي مش مجرد شاشة.
        const cur = cm.getValue();
        const _tabName = String(tabs[active].name || '');
        const _isProjectFile = (files || []).some(function (f) { return String(f.path || f.name || '') === _tabName; });
        const _scratch = !_isProjectFile && /^new\d+\.[A-Za-z0-9]+$/.test(_tabName);
        const untouched = !cur.trim() || cur === (TEMPLATE[prev] || '');
        if (_scratch && untouched && TEMPLATE[l]) cm.setValue(TEMPLATE[l]);
        cm.setOption('mode', MODES[l][1]); cm.refresh();
      }
      renderTabs();
    }
    function langSheet(kind) {
      const old = $('#edLangSheet');
      if (old) { old.remove(); return; }
      const box = document.createElement('div');
      box.id = 'edLangSheet';
      box.className = 'ed-sheet';
      // نفس القائمة كانت بتفتح من «+» (ملف جديد) ومن زرار اللغة في الهيدر (لغة الملف المفتوح)،
      // ومن غير عنوان كانت بتبان كنفس الزرار: واحد بيعمل ملف والتاني بيرفض. العنوان بيقول الفرق.
      const _sheetTitle = kind === 'new'
        ? 'ملف جديد — اختار لغة الملف الجديد'
        : ('لغة الملف المفتوح' + (tabs[active] ? (' — ' + tabs[active].name) : ''));
      box.innerHTML = '<div class="ed-sheet-t" style="padding:10px 12px 6px;font-size:13px;color:#8E8B9C;border-bottom:1px solid #ffffff14">' + escH(_sheetTitle) + '</div>' + Object.keys(NAMES).map(function (l) {
        return '<button type="button" data-lang="' + l + '"><span>' + escH(NAMES[l]) + '</span><i>' + escH(EXT[l]) + '</i></button>';
      }).join('');
      box.querySelectorAll('[data-lang]').forEach(function (b) {
        b.onclick = function () { box.remove(); if (kind === 'new') addTab(b.dataset.lang); else setLang(b.dataset.lang); };
      });
      root.appendChild(box);
    }
    function toast(text) {
      const d = document.createElement('div');
      d.className = 'ed-toast';
      d.textContent = text;
      root.appendChild(d);
      setTimeout(function () { d.remove(); }, 1600);
    }
    // زر «تنسيق»: منسّق محلي (fmtCode) بيتحقق من الناتج قبل الاستبدال، فأي فشل أو لغة
    // مش مدعومة بيسيب الكود زي ما هو. الاستبدال بـreplaceRange عشان التراجع (Ctrl+Z) يفضل شغال،
    // وموضع المؤشر بيتحسب بعدد الرموز غير المسافات قبله فيفضل عند نفس المكان تقريبًا.
    function formatCode() {
      if (!cm || !tabs[active]) { toast('المحرر لسه بيحمّل.'); return; }
      if (cm.getOption('readOnly')) { toast('الكود مقفول للقراءة — فك القفل الأول عشان تنسّقه.'); return; }
      const name = String(tabs[active].name || '');
      const ext = (name.split('.').pop() || '').toLowerCase();
      const lang = ext === 'json' ? 'json' : (ext === 'jsx' || ext === 'tsx' ? ext : tabs[active].lang);
      const code = cm.getValue();
      const res = fmtCode(lang, code, prefs.tab);
      if (!res.ok) { toast(res.message); return; }
      if (!res.changed) { toast('الكود متناسق أصلاً.'); return; }
      const mapOffset = function (pos) {
        const target = code.slice(0, cm.indexFromPos(pos)).replace(/\s/g, '').length;
        let count = 0;
        for (let i = 0; i < res.text.length; i++) {
          if (count >= target) return i;
          if (!/\s/.test(res.text[i])) count++;
        }
        return res.text.length;
      };
      const anchorOff = mapOffset(cm.getCursor('anchor'));
      const headOff = mapOffset(cm.getCursor('head'));
      const scroll = cm.getScrollInfo ? cm.getScrollInfo() : null;
      cm.operation(function () {
        cm.replaceRange(res.text, { line: 0, ch: 0 }, { line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length });
        cm.setSelection(cm.posFromIndex(anchorOff), cm.posFromIndex(headOff));
      });
      if (scroll && cm.scrollTo) cm.scrollTo(scroll.left, scroll.top);
      cm.focus();
      toast('اتنسّق الكود ✓');
    }
    (function wireTree() {
      const side = $('#edSide');
      if (side) side.onclick = function (e) {
        const b = e.target.closest('[data-file]');
        if (!b) return;
        openPath(b.dataset.file);
        // على الموبايل شجرة الملفات بتغطي المحرر بالكامل، واختيار ملف كان بيسيب الشجرة مفتوحة
        // فالمستخدم يدوس على الملف ومايشوفش أي حاجة. بنقفلها بعد الفتح على الشاشات الضيقة بس.
        try { if (window.matchMedia('(max-width: 820px)').matches) showSide(false); } catch (err) {}
      };
    })();
    function toggleFind(show) {
      const bar = $('#edFind');
      bar.style.display = show ? 'flex' : 'none';
      if (show) $('#edF1').focus();
    }

    const edClick = async function (e) {
      const t = e.target.closest('[data-a],[data-k],[data-m],[data-v]');
      if (!t) return;
      const a = t.getAttribute('data-a');
      const k = t.getAttribute('data-k');
      const m = t.getAttribute('data-m');
      const v = t.getAttribute('data-v');
      if (v && t.classList.contains('ed-con-tab')) { setView(v); return; }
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
        if (m === 'open') { showSide(true); }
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
        if (String(m).indexOf('v:') === 0) { openConsole(); setView(String(m).slice(2)); $('#edMenu').classList.remove('on'); return; }
        if (m === 'hist') { $('#edMenu').classList.remove('on'); openHist(); return; }
        if (m === 'aiproj') { $('#edMenu').classList.remove('on'); aiProject(); return; }
        if (m === 'runproj') { $('#edMenu').classList.remove('on'); runProject(); return; }
        if (m === 'step') { runStep(); return; }
        if (m === 'clearbp') { bpSet.clear(); bpSeen = {}; renderBps(); say('اتمسحت كل نقاط التوقف.'); return; }
        if (m === 'vision') { openVision(); return; }
        if (m === 'deps') { openDeps(); return; }
        if (m === 'save') {
          if (!save) { openConsole(); say('افتح المشروع الأول من «مشاريعي» عشان أحفظ الملفات فيه.', true); return; }
          if (cm) tabs[active].content = cm.getValue();
          // نفس مسار الحفظ التلقائي (طابور + عدّاد تعديلات): لو كتب أثناء الحفظ مانقولش
          // «اتحفظ» على الكل، والحالة بتفضل «مش محفوظ» لحد ما الحفظ التالي يخلص.
          const res = await queueSave(saveOnce);
          const r = res.r;
          if (r && r.ok) verPush('manual');
          openConsole();
          say(r && r.ok ? (res.stale ? 'اتحفظ اللي كان موجود، وفيه تعديلات أحدث لسه بتتحفظ تلقائيًا.' : ((r && r.saved === 0) ? 'مفيش تعديلات جديدة تتحفظ — الملفات كلها محفوظة.' : 'اتحفظ ' + ((r && typeof r.saved === 'number') ? r.saved : tabs.length) + ' ملف في المشروع.')) : ((r && r.error) || 'مش قادر أحفظ دلوقتي.'), !(r && r.ok));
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
        if (m === 'ai') aiAsk();
        if (m === 'find') toggleFind(true);
        if (m === 'format') { formatCode(); return; }
        if (m === 'split') { root.classList.toggle('wide'); if (cm) setTimeout(function () { cm.refresh(); }, 60); }
        if (m === 'console') openConsole();
        if (m === 'clear') { out.innerHTML = ''; updateEmpty(); cons.classList.remove('on'); cons.classList.remove('gfx'); }
        if (m === 'close') {
          // إغلاق المحرر بتغييرات مش محفوظة: نسأل الأول بدل ما الشغل يختفي.
          if (ED_DIRTY && !window.confirm('فيه تغييرات مش محفوظة في المحرر — تحب تقفل من غير ما تتحفظ؟')) return;
          root.remove();
          ED_DIRTY = false;
          return;
        }
        return;
      }
      if (a === 'save') {
        $('#edMenu').classList.remove('on');
        if (!save) { openConsole(); say('افتح المشروع الأول من «مشاريعي» عشان أحفظ الملفات فيه.', true); return; }
        if (cm) tabs[active].content = cm.getValue();
        const res = await queueSave(saveOnce);
        const r = res.r;
        if (r && r.ok) verPush('manual');
        openConsole();
        say(r && r.ok ? (res.stale ? 'اتحفظ اللي كان موجود، وفيه تعديلات أحدث لسه بتتحفظ تلقائيًا.' : ((r && r.saved === 0) ? 'مفيش تعديلات جديدة تتحفظ — الملفات كلها محفوظة.' : 'اتحفظ ' + ((r && typeof r.saved === 'number') ? r.saved : tabs.length) + ' ملف في المشروع.')) : ((r && r.error) || 'مش قادر أحفظ دلوقتي.'), !(r && r.ok));
        return;
      }
      if (a === 'format') { formatCode(); return; }
      if (a === 'copyall') {
        // نسخ الكود كله — نفس مكان «نسخ» في شريط المرجع.
        try {
          const txt = cm && cm.getValue ? cm.getValue() : '';
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(txt);
          else { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
          toast('اتنسخ');
        } catch (e) { toast('مش قادر أنسخ دلوقتي'); }
        return;
      }
      if (a === 'lang') { langSheet('switch'); return; }
      if (a === 'newtab') { langSheet('new'); return; }
      if (a === 'prefs') { openPrefs(); return; }
      if (a === 'find') { toggleFind(true); return; }
      if (a === 'clear') { out.innerHTML = ''; updateEmpty(); return; }
      if (a === 'copyout') {
        const txt = Array.prototype.filter.call(out.children, function (d) { return d.offsetParent !== null || getComputedStyle(d).display !== 'none'; }).map(function (d) { return d.textContent; }).join('\n').trim();
        if (!txt) { toast('مفيش حاجة تنسخها.'); return; }
        let okc = false;
        try { await navigator.clipboard.writeText(txt); okc = true; } catch (e2) { okc = false; }
        toast(okc ? 'اتنسخ.' : 'مش قادر أنسخ.');
        return;
      }
      if (a === 'lock') {
        if (!cm) return;
        const locked = !cm.getOption('readOnly');
        cm.setOption('readOnly', locked ? 'nocursor' : false);
        t.classList.toggle('on', locked);
        dbg(locked ? 'الكود مقفول: قراءة بس لحد ما تفك القفل.' : 'الكود مفتوح للتعديل تاني.');
        setView('debug');
        return;
      }
      if (a === 'mkeys') { const k = $('#edKeys'); if (k) k.classList.toggle('on'); if (cm) setTimeout(function () { cm.refresh(); }, 60); return; }
      if (a === 'debug') { openConsole(); setView('debug'); return; }
      if (a === 'closetab') {
        if (tabs.length <= 1) { toast('لازم يفضل ملف واحد مفتوح على الأقل.'); return; }
        tabs.splice(active, 1);
        active = Math.max(0, active - 1);
        if (cm) cm.setValue(tabs[active].content);
        loadMode(tabs[active].lang).then(function () { if (cm) { cm.setOption('mode', MODES[tabs[active].lang][1]); cm.refresh(); } renderTabs(); });
        return;
      }
      if (a === 'dlgfx') {
        const cv = document.querySelector('#edTurtle canvas') || document.querySelector('.ed-con-out canvas');
        if (!cv) { toast('مفيش صورة تتنزّل.'); return; }
        try {
          const url = cv.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = url; link.download = (tabs[active].name.replace(/\.[^.]+$/, '') || 'result') + '.png';
          document.body.appendChild(link); link.click(); link.remove();
        } catch (e) { toast('مش قادر أنزّل الصورة.'); }
        return;
      }
      if (a === 'mshare') {
        const txt = out.textContent.trim() || 'نتيجة من محرر Nexora';
        try {
          if (navigator.share) { await navigator.share({ title: 'نتيجة ' + tabs[active].name, text: txt }); return; }
        } catch (e) {}
        try { await navigator.clipboard.writeText(txt); toast('اتنسخ الناتج — الصقه في أي مكان.'); } catch (e) { toast('مش قادر أشارك دلوقتي.'); }
        return;
      }
      if (a === 'menu') $('#edMenu').classList.toggle('on');
      if (a === 'files') { showSide(); }
      if (a === 'toggletree') { showSide(); return; }
      if (a === 'syms') { symbolsSheet(); return; }
      if (a === 'hint') { const ai = $('#edAIIn'); if (ai) { openConsole(); ai.focus(); say('اكتب طلبك للمساعد هنا، أو دوس المايك واتكلم، أو ارفق صورة — ومفيش أي تعديل على الملف غير لما توافق.'); } else { aiAsk(); } }
      if (a === 'closeed') {
        if (ED_DIRTY && !window.confirm('فيه تغييرات مش محفوظة في المحرر — تحب تقفل من غير ما تتحفظ؟')) return;
        root.remove();
        ED_DIRTY = false;
        return;
      }
      if (a === 'more') $('#edMenu').classList.toggle('on');
      if (a === 'console') { openConsole(); return; }
      if (a === 'conback') cons.classList.remove('on');
      if (a === 'maxres') {
        // على التابلت واللابتوب بس: النتيجة تاخد الشاشة والكود يتطوى.
        if (root.classList.contains('wide')) root.classList.toggle('resmax');
        if (cm) setTimeout(function () { cm.refresh(); }, 60);
      }
      // زرار ⋮ في شريط النتيجة كان بيفرّغ الناتج بدل ما يفتح القايمة، واللي بيقف قصاده
      // ما كانش بيوصل لـ«إغلاق المحرر». بقى بيفتح نفس القايمة.
      if (a === 'conmore') { $('#edMenu').classList.toggle('on'); return; }
      if (a === 'run') {
        if (!cm) return;
        if (RUN_BUSY) return; // ضغطتين ورا بعض كانوا بيشغلوا نفس الملف مرتين
        // مسبار مؤقت: لو الخاصية دي مش ظهرت يبقى الهاندلر ده مش اللي شغال على الزرار اللي بيتضغط.
        try { document.documentElement.dataset.runbusy = '1'; } catch (e0) {}
        try { console.log('RUNCLICK', (tabs[active] && tabs[active].name) || '?'); } catch (e0) {}
        RUN_T0 = Date.now();
        beginRun();
        // أي تشغيلة جديدة بتلغي استماع ناتج JS المتأخر من اللي قبلها، عشان سطورها
        // ما تظهرش جوّه ناتج التشغيلة دي (مهما كانت لغتها).
        if (jsRunCleanup) { try { jsRunCleanup(); } catch (e0) {} }
        // handedOff معناها إن الفرع ده سلّم التشغيل لمحرك غير متزامن، وهو اللي هيقفل. أي فرع تاني
        // (معاينة، رجوع بدري، استثناء) بيتقفل في finally.
        let handedOff = false;
        try {
        // كل تشغيلة بتبدأ من غير سطح رسم قديم، عشان النتيجة النصية تطلع نص مش كانفس فاضي.
        try {
          const oldT = document.getElementById('edTurtle');
          if (oldT) oldT.remove();
          root.dataset.turtle = '';
        } catch (e) {}
        const code = cm.getValue();
        // اللغة بتيجي من امتداد الملف المفتوح، مش من آخر اختيار في قائمة اللغات: ده اللي كان
        // بيخلي app.js يتنفذ على محرك PHP. القائمة بتحدد نوع الملف الجديد بس.
        // بتتحدد قبل فحص الإدخال عشان نموذج input() يظهر لـPython بس — كان بيظهر لأي لغة
        // فيها «input(» حتى لو تعليق أو كود JavaScript.
        const EXT_LANG = { js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', ts: 'ts', tsx: 'ts', py: 'py', c: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', h: 'cpp', hpp: 'cpp', java: 'java', cs: 'cs', php: 'php', html: 'html', htm: 'html', css: 'css', sql: 'sql' };
        const _nm = String((tabs[active] && tabs[active].name) || '');
        const _ext = (_nm.split('.').pop() || '').toLowerCase();
        const lang = EXT_LANG[_ext] || tabs[active].lang;
        // لو الكود بيطلب إدخال: نجمع الإجابات الأول في صندوق جوه شاشة النتيجة بدل window.prompt.
        if (!allowRunNow && lang === 'py') {
          const needIn = codeInputPrompts(code);
          if (needIn.length) { openInputForm(needIn); return; }
        }
        allowRunNow = false;
        // سطح الرسم بيتفتح لما كود Python يستورد turtle بس؛ غير كده النتيجة صفحة نص عادية.
        try { root.dataset.wantgfx = (lang === 'py' && /(^|[^\w.])import\s+turtle\b|from\s+turtle\b/.test(code)) ? '1' : ''; cons.classList.toggle('gfx', root.dataset.wantgfx === '1'); } catch (e) {}
        openConsole();
        out.innerHTML = '';
        setView('terminal');
        dbg('اللغة: ' + (NAMES[lang] || lang) + ' · المحرك: ' + (ENGINE[lang] || '—') + ' · الملف: ' + tabs[active].name + ' · ' + code.split('\n').length + ' سطر');
        if (lang === 'ts') { handedOff = true; runTs(code); return; }
        if (lang === 'js') {
          const nm2 = String((tabs[active] && tabs[active].name) || '');
          const ext2 = (nm2.split('.').pop() || '').toLowerCase();
          if (!['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'html', 'htm'].includes(ext2)) {
            note('الملف ده .' + ext2 + ' فبيتنفذ كـJavaScript — غيّر الامتداد لـ.py لو الكود بايثون، أو لـ.js لو جافاسكريبت.');
          }
          const se = jsSyntaxError(code);
          if (se) { say('✖ خطأ في الصياغة (SyntaxError): ' + se, true); return; }
          say('▶ تشغيل ' + tabs[active].name + ' · ' + (NAMES[lang] || lang) + ' ...');
          handedOff = true;
          // إشارة الانتهاء من الـiframe هي اللي بتفك الزرار — مش ظهور ناتج. كود من غير
          // طباعة كان بيعلّق الزرار «بيشتغل…» لحد مؤقّت الأمان (٥ دقايق).
          runJs(code, out, {
            onDone: function (reason) {
              const hasErr = !!out.querySelector('.err');
              const hasOut = Array.prototype.some.call(out.querySelectorAll('.out'), function (d) { return !/^▶/.test(String(d.textContent || '').trim()); });
              if (reason === 'timeout') {
                if (!hasErr) note('⏱ التشغيل طول أكتر من دقيقتين فوقفناه — لو فيه حلقة ما بتخلصش راجع شرط الوقوف.');
              } else if (!hasErr && !hasOut) {
                note('✓ الكود اشتغل تمام — مفيش ناتج مطبوع.');
              }
              endRun();
            },
            onLate: function () { updateEmpty(); }
          });
          return;
        }
        if (lang === 'css') {
          // CSS بتتعاين على طول: لو فيه ملف HTML مفتوح بنستخدمه، وإلا بنحط عناصر بسيطة
          // عشان المستخدم يشوف تأثير التنسيق بدل رسالة «مش متوصّل».
          const cssCode = code;
          const htmlTab = tabs.find(function (t) { return t.lang === 'html'; });
          const body = (htmlTab && htmlTab.content) || '<h1>عنوان تجريبي</h1><p>فقرة نصية عشان تشوف تأثير الـCSS.</p><button>زرار</button> <a href="#">رابط</a>';
          const box = document.createElement('div');
          box.className = 'out';
          box.style.cssText = 'min-height:0;display:flex;flex:1';
          const fr = document.createElement('iframe');
          fr.setAttribute('sandbox', 'allow-scripts');
          fr.style.cssText = 'width:100%;border:0;background:#fff;border-radius:8px';
          fr.style.height = Math.max(260, out.clientHeight - 8) + 'px';
          fr.srcdoc = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + cssCode + '</style></head><body>' + body + '</body></html>';
          box.appendChild(fr);
          out.appendChild(box);
          // السطر ده كان note، وتبويب «الطرفية» بيخفي أي عنصر مش .out أو .err، فالتشغيل كان
          // بيمر من غير أي كلمة. بقى say وبيقول بيتنسّق على أنهي صفحة.
          say('\u25B6 معاينة CSS · ' + (htmlTab ? ('على ' + ((htmlTab.name) || 'ملف HTML')) : 'مفيش ملف HTML مفتوح — دي معاينة على صفحة تجريبية.'));
          return;
        }
        if (lang === 'html') {
          if (window.innerWidth >= 720) {
            say('▶ معاينة ' + ((tabs[active] && tabs[active].name) || 'HTML') + ' في لوحة النتيجة.');
            const tp = root.querySelector('#edTurtle');
            if (tp) tp.style.display = 'none';
            const pv = $('#edPrev');
            if (pv) pv.style.display = 'flex';
            runHtml(code, pv);
          } else {
            // على الموبايل لوحة النتيجة مخفية، فالمعاينة بتتحط في صفحة النتيجة نفسها.
            const box = document.createElement('div');
            box.className = 'out';
            box.style.cssText = 'min-height:0;display:flex;flex:1';
            const fr = document.createElement('iframe');
            fr.setAttribute('sandbox', 'allow-scripts');
            fr.style.cssText = 'width:100%;border:0;background:#fff;border-radius:8px;height:' + Math.max(260, out.clientHeight - 8) + 'px';
            fr.srcdoc = code;
            box.appendChild(fr);
            out.appendChild(box);
            note('▶ معاينة HTML — ده شكل الصفحة.');
          }
          return;
        }
        if (lang === 'py') { handedOff = true; runPy(code); return; }
        if (lang === 'sql') { handedOff = true; runSql(code); return; }
        if (lang === 'c' || lang === 'cpp' || lang === 'java' || lang === 'cs' || lang === 'php') { handedOff = true; runRemote(lang, code); return; }
        const bh = bracketHint(code);
        // ممنوع أي كلام عن الفلوس: تشغيل اللغات التانية في المتصفح مجاني (Pyodide) ولسه مش موصّل.
        note('▶ ' + NAMES[lang] + ': الكود اتقرا' + (bh ? (' — ملاحظة: ' + bh) : '') + '. التشغيل الفعلي دلوقتي لـ JavaScript بس، و' + NAMES[lang] + ' لسه مش متوصّل.');
        } finally {
          // أي فرع رجع من غير ما يسلّم لمحرك غير متزامن (معاينة HTML/CSS، طلب إدخال، رسالة
          // «مش متوصّل»، أو استثناء) بيقفل هنا. من غير السطر ده المحرر كان بيفضل مقفول.
          if (!handedOff) endRun();
        }
      }
    };
    root.addEventListener('click', function (e) {
      // أي استثناء في فرع من فروع النقر كان بيضيع في الكونسول والزرار يبان ميت.
      Promise.resolve(edClick(e)).catch(function (err) {
        try { console.error('[editor click]', err); } catch (e2) {}
        try { openConsole(); say('حصلت مشكلة في تنفيذ الأمر ده — جرّب تاني، ولو فضلت كده اقفل المحرر وافتحه.', true); } catch (e3) {}
        try { endRun(); } catch (e4) {}
      });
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
          endRun();
          return;
        }
        if (!js.trim()) { say('مفيش كود يتنفّذ.', true); endRun(); return; }
        // رسالة «اتنفّذ» بتتقال لما إشارة الانتهاء توصل من الـiframe، مش قبل التنفيذ:
        // قبل كده كانت بتظهر وبتفك الزرار فورًا حتى لو الكود لسه شغال أو من غير ناتج.
        runJs(js, out, {
          onDone: function (reason) {
            if (reason === 'timeout') {
              if (!out.querySelector('.err')) note('⏱ التشغيل طول أكتر من دقيقتين فوقفناه — لو فيه حلقة ما بتخلصش راجع شرط الوقوف.');
            } else {
              note('✓ اتشال منه الأنواع واتنفّذ. ملاحظة: ده تحويل مش فحص أنواع — مفيش تحذير لو النوع غلط.');
            }
            endRun();
          },
          onLate: function () { updateEmpty(); }
        });
      } catch (e) { say('✖ ' + window.arErr(e), true); endRun(); }
    }

    // C/C++/Java/C#/PHP: بتتنفّذ على Wandbox (مجاني، من غير مفتاح) عن طريق سيرفر المنصة،
    // لأن CSP بيمنع المتصفح يكلمه مباشرة. لو الخدمة وقعت بنقول الحقيقة مش «محتاج فلوس».
    // أخطاء السيرفر المجاني بتيجي إنجليزي خام («OCI runtime error…»)، ومينفعش تتعرض كأنها ناتج الكود.
    const INFRA_ERR = /(OCI runtime|crun|Resource temporarily unavailable|internal (server )?error|ECONN|ETIMEDOUT|upstream|\b50[234]\b)/i;
    // مشغّل PHP بيرجّع خطأ الـparse في `out` (مش في `err`) مع status غير صفر — اتقاس بالفعل:
    // {"ok":true,"status":"255","out":"\nParse error: … in /home/wandbox/prog.php on line 1\n","err":""}
    // فالكود كان بيعرضه كناتج عادي، والأخطاء تفضل فاضية. السطور دي بتتعامل كخطأ.
    const LOOKS_ERR = /(^|\n)\s*(PHP )?(Parse error|Fatal error|Uncaught|syntax error|Traceback|[A-Za-z_.]*(Error|Exception):)/i;
    // المشغّل بيرجّع status غير صفر من غير أي نص لما الكود يقع وقت التشغيل: segfault في C بيرجع
    // {"ok":true,"status":"139","out":"","err":""}، وJava من غير catch بترجع status "1" بنفس
    // الشكل (المشغّل بيرمي stderr بتاع البرنامج). قبل كده الشاشة كانت بتقول «الكود ممكن ميطبعش حاجة»
    // والكود واقع فعلًا. الكود اللي بيخرج بكود خطأ لازم يبان كخطأ.
    const EXIT_WHY = {
      '124': 'الكود أخد وقت أكتر من الحد فاتوقف.',
      '134': 'الكود وقف فجأة (abort).',
      '136': 'الكود وقف فجأة (floating point).',
      '137': 'الكود اتقتل — غالبًا استهلك ذاكرة أكتر من المسموح.',
      '139': 'الكود وقف فجأة (segfault) — بيقرا أو بيكتب في ذاكرة مش بتاعته.'
    };
    // تحذيرات PHP بتوصل في الناتج مع مسار السيرفر الداخلي (/home/wandbox/prog.php). المسار مش
    // معلومة للقارئ، فبنشيله ونسيب رقم السطر.
    const PHP_DIAG = /^(\s*(?:PHP )?(?:Warning|Notice|Deprecated|Parse error|Fatal error|Strict Standards)\b[^\n]*)$/gm;
    const cleanOut = function (s) {
      return String(s || '').replace(PHP_DIAG, function (line) {
        return line.replace(/\s+in\s+\/[^\s]+/, '').replace(/\s+on line (\d+)/, ' \u2014 \u0633\u0637\u0631 $1');
      });
    };
    const exitErr = function (st) {
      return '\u2716 ' + (EXIT_WHY[st] || ('الكود خرج بكود خطأ ' + st + ' من غير نص خطأ من المشغّل.'));
    };
    const showRemote = function (o) {
      const so = String(o && o.out || ''), se = String(o && o.err || '');
      const st = String(o && o.status == null ? '' : o.status);
      const bad = !!(st && st !== '0');
      if (se.trim()) {
        if (bad) { if (so.trim()) say(cleanOut(so)); sayRunErr(se); return true; }
        // البرنامج خرج على stderr وبس والمخرج عادي (status صفر): دي تحذيرات من البرنامج، مش فشل.
        // من غير التفريق ده أي warning كان بيتعرض كأن الكود وقع.
        if (so.trim()) say(cleanOut(so));
        say(cleanOut(se));
        return false;
      }
      if (bad && LOOKS_ERR.test(so)) {
        const rest = so.split('\n').filter(function (l) { return l.trim() && !LOOKS_ERR.test(l); }).join('\n');
        if (rest) say(rest);
        sayRunErr(so);
        return true;
      }
      if (so) say(cleanOut(so));
      if (bad) { say(exitErr(st), true); return true; }
      return false;
    };
    const AR_DOWN = 'السيرفر المجاني مش راضي ينفّذ الكود دلوقتي. جرّب تاني بعد شوية.';
    // سقف واحد للتشغيل كله. قبل كده كان كل محاولة لوحدها عندها ٣٥ ثانية، وفيه ٣ محاولات،
    // فلو السيرفر علّق الشاشة تقعد ساكتة أكتر من ١٠٠ ثانية ومفيش أي سطر بيقول إن فيه حاجة بتحصل.
    // دلوقتي المحاولات كلها بتشترك في سقف واحد، والعداد في شريط الحالة بيعدّ، وفي الآخر سطر
    // واحد مفهوم بيقفل التشغيل.
    const RUN_CAP_MS = 45000;
    const RUN_CAP_TXT = 'محرك التشغيل ماردّش خلال ٤٥ ثانية. ده مش حكم على الكود — السيرفر المجاني بيبطأ أحيانًا. جرّب تاني، أو شغّل JavaScript اللي بيشتغل جوه المتصفح.';
    async function runRemote(lang, code) {
      const t0 = Date.now();
      RUN_T0 = t0;
      window.__edT0 = t0;
      // كارت النتيجة من تشغيل قديم (غالبًا كارت خطأ) كان بيفضل معروض فوق تشغيل ناجح جديد.
      try { const c0 = $('#edMCard'); if (c0) c0.hidden = true; } catch (e0) {}
      window.__edWhy = '';
      say('\u25B6 ' + ((tabs[active] && tabs[active].name) || 'ملف') + ' \u00B7 ' + NAMES[lang] + ' ...');
      window.__edPrep = 'بجهّز بيئة ' + NAMES[lang] + '… أول تشغيل ممكن ياخد لحد ٣٠ ثانية.';
      try { updateStatus(); } catch (e0) {}
      prepNote = note('بجهّز بيئة ' + NAMES[lang] + '… أول تشغيل ممكن ياخد لحد ٣٠ ثانية.');
      const cap = new AbortController();
      let capped = false;
      const capTimer = setTimeout(function () { capped = true; try { cap.abort(); } catch (e0) {} }, RUN_CAP_MS);
      const tick = setInterval(function () { try { updateStatus(); } catch (e0) {} }, 1000);
      const ask = async function () {
        // بعد ما السقف يقفل مفيش أي طلب جديد: محاولة تانية بعد الوقت بتخلي الشاشة تستنى من غير داعي.
        if (capped) throw new Error('run-cap');
        const h = { 'content-type': 'application/json' };
        try {
          if (window.authHdr) {
            // التوكن ممكن يعلّق (تحديث جلسة مش بيرد) قبل ما أي طلب يتبعت، وكان بيعلّق التشغيل
            // كله من غير أي سقف. ٤ ثواني وبعدها بنكمل من غير توكن.
            const hh = await Promise.race([window.authHdr(), new Promise(function (r) { setTimeout(function () { r({}); }, 4000); })]);
            if (hh && typeof hh === 'object') Object.assign(h, hh);
          }
        } catch (e) {}
        const r = await fetch('/api/reply', { method: 'POST', headers: h, body: JSON.stringify({ action: 'run', lang: lang, code: code }), signal: cap.signal });
        return r.json().catch(function () { return null; });
      };
      // 'error' لو اتعرض خطأ، 'empty' لو الرد جه من غير ناتج ومن غير خطأ، 'done' لو فيه ناتج.
      const finish = function (j) {
        const failed = showRemote(j);
        if (failed) return 'error';
        const st = String(j && j.status == null ? '' : j.status);
        if (!j.out && !j.err && !(st && st !== '0')) return 'empty';
        try { mCard(true); } catch (e0) {}
        return 'done';
      };
      const slow = function () { return capped ? RUN_CAP_TXT : 'الخدمة اللي بتنفذ الكود مش بترد. جرّب تاني بعد شوية.'; };
      try {
        let j = null;
        try { j = await ask(); }
        catch (e1) { say('\u2716 ' + slow(), true); return; }
        if (!j || !j.ok) {
          const e1 = String((j && j.error) || '');
          // رفض مؤقت من السيرفر المجاني (قدرة مش متاحة لحظة) بيعدي لوحده، فبنعيد محاولة واحدة
          // قبل ما نعرض رسالة الفشل.
          if (INFRA_ERR.test(e1) || !e1) {
            if (capped) { say('\u2716 ' + RUN_CAP_TXT, true); return; }
            await new Promise(function (ok) { setTimeout(ok, 900); });
            try { j = await ask(); } catch (e2) { say('\u2716 ' + slow(), true); return; }
            if (j && j.ok) {
              if (finish(j) === 'empty') note('\u2713 خلص من غير ناتج.');
              return;
            }
          }
          say('\u2716 ' + (INFRA_ERR.test(e1) ? AR_DOWN : (e1 || 'السيرفر المجاني مش راضي دلوقتي، جرّب تاني بعد شوية.')), true);
          return;
        }
        if (finish(j) === 'empty') {
          // رد فاضي من غير خطأ: بنحاول مرة تانية واحدة بدل ما نقول «خلص من غير ناتج» على شغل
          // لسه بيسخّن.
          note('لسه مفيش ناتج — بحاول تاني…');
          let j3 = null;
          try { j3 = await ask(); } catch (e3) { say('\u2716 ' + slow(), true); return; }
          if (j3 && j3.ok && finish(j3) !== 'empty') return;
          note('المحرك رد مرتين من غير ناتج. الكود نفسه ممكن ميطبعش حاجة — جرّب تاني بعد شوية.');
        }
      } catch (e) {
        say('\u2716 ' + slow(), true);
      } finally {
        clearTimeout(capTimer);
        clearInterval(tick);
        window.__edT0 = 0;
        try { endRun(); } catch (e5) {}
      }
    }

    // SQL حقيقي في المتصفح بـ sql.js (SQLite WebAssembly): مجاني، ~660 كيلو، مفيش سيرفر.
    const SQLJS_BASE = 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/';
    let sqlLoader = null;
    // تقسيم على «;» اللي برّه النصوص. قبل كده التقسيم كان على «;» في آخر السطر بس، فاستعلامين
    // في سطر واحد كانوا بيتنفذوا كواحد، وخطأ في التاني كان بيضيّع نتيجة الأول.
    function splitSql(code) {
      const src = String(code || '');
      const out = [];
      let cur = '', q = '';
      for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (q) { cur += ch; if (ch === q) q = ''; continue; }
        if (ch === "'" || ch === '"' || ch === '`') { q = ch; cur += ch; continue; }
        if (ch === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
        cur += ch;
      }
      if (cur.trim()) out.push(cur.trim());
      return out;
    }
    // «حصلت مشكلة مؤقتة — جرّب تاني» كانت بتتقال على خطأ مستحيل ينجح بإعادة المحاولة (جدول مش
    // موجود مثلًا). بنقول السبب الحقيقي، ومفيش دعوة لإعادة محاولة عبثية.
    function sqlErrText(e, st) {
      const raw = String((e && e.message) || e || '').trim();
      const t = raw.match(/no such table:\s*([A-Za-z0-9_.]+)/i);
      if (t) return 'مفيش جدول اسمه ' + t[1] + ' في قاعدة البيانات دي — اعمل CREATE TABLE الأول.';
      const c = raw.match(/no such column:\s*([A-Za-z0-9_.]+)/i);
      if (c) return 'مفيش عمود اسمه ' + c[1] + ' في الجدول ده.';
      if (/syntax error|near \"/i.test(raw)) return 'صياغة الاستعلام فيها خطأ: ' + raw;
      if (/[\u0600-\u06ff]/.test(raw)) return raw;
      return 'مشكلة في الاستعلام: ' + (raw || 'من غير رسالة') + ' — الاستعلام: ' + String(st || '').replace(/\s+/g, ' ').slice(0, 60);
    }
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
        const stmts = splitSql(code);
        let rows = 0, shown = 0, failed = 0;
        for (const st of stmts) {
          // كل استعلام لوحده: استعلام بيرمي مش المفروض يمسح نتيجة اللي قبله ولا يوقف اللي بعده.
          try {
            const res = db.exec(st);
            if (!res.length) { note('✓ ' + st.replace(/\s+/g, ' ').slice(0, 48)); continue; }
            for (const r of res) {
              // هيدر كل استعلام بيتطبع معاه. قبل كده كان أول استعلام بس اللي بيطبع هيدره،
              // فنتيجة الاستعلام التاني كانت بتطلع أرقام من غير أسماء أعمدة.
              say(r.columns.join(' | '));
              for (const row of r.values.slice(0, 50)) say(row.map(function (v) { return v === null ? 'NULL' : String(v); }).join(' | '));
              rows += r.values.length;
            }
          } catch (e) {
            failed++;
            say('\u2716 ' + sqlErrText(e, st), true);
          }
        }
        if (failed) note('خلص — ' + rows + ' صف اتقرا، و' + failed + ' استعلام من ' + stmts.length + ' فشل.');
        else note('✓ خلص — ' + rows + ' صف اتقرا.');
      } catch (e) {
        say('✖ ' + window.arErr(e), true);
      }
    }

    // بايثون حقيقي في المتصفح بـ Pyodide: مجاني، WebAssembly، مفيش سيرفر ولا مفاتيح ولا فلوس.
    // بيتحمّل أول مرة بس (~10 ميجا) وبعدها بيفضل جاهز في الصفحة.
    // مصدرين لبيئة بايثون: لو شبكة المستخدم بتمنع jsdelivr (بيحصل على موبايل/تابلت) بنجرب unpkg
    // بدل ما التشغيل يفشل خالص.
    const PY_BASES = ['https://cdn.jsdelivr.net/pyodide/v0.26.2/full/', 'https://unpkg.com/pyodide@0.26.2/full/'];
    let pyBase = PY_BASES[0];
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
        cv.style.background = '#010101';
        cv.style.borderRadius = '10px';
        cv.style.display = 'block';
        wrap.appendChild(cv);
        // تابلت/لابتوب: الرسم بيظهر في لوحة «Result» على الجنب. موبايل: جوه صفحة النتيجة.
        const res = window.innerWidth >= 720 ? $('#edResBody') : null;
        if (res) {
          const pv = $('#edPrev');
          if (pv) pv.style.display = 'none';
          wrap.style.display = 'flex';
          res.appendChild(wrap);
        }
        else {
          const host = $('#edOut');
          if (host && host.parentNode) host.parentNode.insertBefore(wrap, host);
          else document.body.appendChild(wrap);
        }
      }
      const canvas = wrap.querySelector('canvas');
      // علامة إن التشغيلة دي رسمت فعلًا — من غيرها شاشة النتيجة النصية بتطلع فاضية.
      root.dataset.turtle = '1';
      // على الموبايل السطح ده بيتحط جوه صفحة النتيجة قبل النص، فلو الكود مش بيرسم بيتشال
      // بدل ما ياخد الشاشة ويطلّع الناتج تحت الطية.
      if (window.innerWidth < 720) wrap.style.display = (root.dataset.wantgfx === '1') ? 'flex' : 'none';
      try { cons.classList.add('gfx'); } catch (e) {}
      return { canvas: canvas, ctx: canvas.getContext('2d') };
    }
    window.__turtleSurface = turtleSurface;
    function clearTurtle() {
      const wrap = document.getElementById('edTurtle');
      const cv = wrap && wrap.querySelector('canvas');
      if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    }
    let turtleLoading = null;
    function sizeTurtleCanvas() {
      const wrap = document.getElementById('edTurtle');
      const cv = wrap && wrap.querySelector('canvas');
      if (!cv) return;
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(320, Math.round((r.width || 360) * dpr));
      const h = Math.max(240, Math.round((r.height || 320) * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    }
    function ensureTurtle() {
      if (window.__turtleShimmed) return Promise.resolve();
      if (turtleLoading) return turtleLoading;
      turtleLoading = fetch('turtle.py?v=5').then(function (r) { return r.text(); }).then(function (src) {
        window.__pyodide.runPython(src);
        window.__turtleShimmed = true;
      }).catch(function (err) { turtleLoading = null; throw err; });
      return turtleLoading;
    }
    let pyLoader = null;
    // كاش المتصفح كان ممكن يخدم نسخة ناقصة من ملفات Pyodide (أو service worker قديم يخدم
    // ملف قديم) فيفضل التشغيل فاشل مهما عمل المستخدم. بنصلّحها لوحدنا: نمسح الكاش، نشيل
    // الـservice worker، ونعيد المحاولة مرة واحدة قبل ما نبلّغ عن أي خطأ.
    async function clearAppCaches() {
      try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(function (k) { return caches.delete(k); })); } } catch (e) {}
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
          const rs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(rs.map(function (r) { return r.unregister(); }));
        }
      } catch (e) {}
    }
    // تحميل بيئة بايثون + توصيل الطبعات والإدخال، عشان نقدر نعيدها بعد التنضيف من غير تكرار.
    async function bootPy() {
      const loader = await loadPyodideOnce();
      const py = await loader({ indexURL: pyBase });
      window.__pyodide = py;
      try {
        py.setStdout({ batched: function (t) { if (String(t).trim()) say(t); } });
        py.setStderr({ batched: function (t) { if (String(t).trim()) say(t, true); } });
      } catch (e) {}
      // شبكة أمان: لو حاجة نادت input() من غير ما تعدي على builtins المعدّل.
      try { py.setStdin({ stdin: function () { return edInputBridge(''); }, isatty: false }); } catch (e) {}
      return py;
    }
    function loadPyodideOnce() {
      if (pyLoader) return pyLoader;
      pyLoader = new Promise(function (resolve, reject) {
        if (window.loadPyodide) return resolve(window.loadPyodide);
        let i = 0;
        const next = function () {
          if (i >= PY_BASES.length) return reject(new Error('مش قادر أحمّل Pyodide من الشبكة (جرّبت jsdelivr و unpkg)'));
          const base = PY_BASES[i++];
          const s = document.createElement('script');
          let done = false;
          const fail = function () {
            if (done) return;
            done = true;
            try { s.remove(); } catch (e) {}
            next();
          };
          const timer = setTimeout(fail, 20000);
          s.src = base + 'pyodide.js';
          s.onload = function () { if (done) return; done = true; clearTimeout(timer); pyBase = base; resolve(window.loadPyodide); };
          s.onerror = function () { clearTimeout(timer); fail(); };
          document.head.appendChild(s);
        };
        next();
      });
      return pyLoader;
    }
    // input(): بنسأل المستخدم وبنكتب اللي كتبه بلون أزرق جوه النتيجة، عشان يبان الفرق بين
    // اللي هو دخّله واللي البرنامج طبعه (زي المرجع).
    // الإدخال: بنجمع الإجابات في صندوق جوه شاشة النتيجة قبل التشغيل، والبايثون بياخدها بالترتيب.
    // window.prompt فضل كخطة احتياطية بس، لأنه بيتبلوك في متصفحات موبايل/تابلت كتير.
    let inQueue = [];
    let inForm = null;
    let allowRunNow = false;
    // بنخفي التعليقات والنصوص من كود Python (بنفس الطول، عشان المواضع ما تتغيّرش) قبل ما
    // ندوّر على input(: «# input(» أو print("input(") مش طلب إدخال. تعبيرات الـf-string
    // بتفضل باينة لأنها كود حقيقي: f"{input()}" طلب إدخال فعلًا.
    function maskPyNonCode(code) {
      const s = String(code || '');
      const out = s.split('');
      const blank = function (a, b) { for (let k = a; k < b && k < out.length; k++) if (out[k] !== '\n') out[k] = ' '; };
      let i = 0;
      while (i < s.length) {
        const c = s[i];
        if (c === '#') { let j = i; while (j < s.length && s[j] !== '\n') j++; blank(i, j); i = j; continue; }
        let q = -1, prefix = '';
        if (c === '"' || c === "'") q = i;
        else if (/[rbfuRBFU]/.test(c) && (i === 0 || !/\w/.test(s[i - 1]))) {
          let j = i;
          while (j < s.length && /[rbfuRBFU]/.test(s[j]) && j - i < 3) j++;
          if (s[j] === '"' || s[j] === "'") { q = j; prefix = s.slice(i, j).toLowerCase(); }
        }
        if (q < 0) { i++; continue; }
        const quote = s[q];
        const triple = s.substr(q, 3) === quote + quote + quote;
        const openLen = triple ? 3 : 1;
        let j = q + openLen;
        if (prefix.indexOf('f') < 0) {
          while (j < s.length) {
            if (s[j] === '\\') { j += 2; continue; }
            if (triple && s.substr(j, 3) === quote + quote + quote) { j += 3; break; }
            if (!triple && s[j] === quote) { j++; break; }
            if (!triple && s[j] === '\n') break;
            j++;
          }
          blank(i, Math.min(j, s.length));
          i = j;
          continue;
        }
        // f-string: الجزء النصي بيتمسح وتعبيرات { } بتفضل، والنصوص جوّه التعبير بتتمسح كمان.
        blank(i, q + openLen);
        let depth = 0;
        while (j < s.length) {
          const ch = s[j];
          if (depth === 0) {
            if (ch === '\\' && prefix.indexOf('r') < 0) { blank(j, j + 2); j += 2; continue; }
            if (triple && s.substr(j, 3) === quote + quote + quote) { blank(j, j + 3); j += 3; break; }
            if (!triple && ch === quote) { blank(j, j + 1); j++; break; }
            if (!triple && ch === '\n') break;
            if (ch === '{' && s[j + 1] === '{') { blank(j, j + 2); j += 2; continue; }
            if (ch === '}' && s[j + 1] === '}') { blank(j, j + 2); j += 2; continue; }
            if (ch === '{') { depth = 1; blank(j, j + 1); j++; continue; }
            blank(j, j + 1); j++;
          } else {
            if (ch === '"' || ch === "'") {
              const tr = s.substr(j, 3) === ch + ch + ch;
              let k = j + (tr ? 3 : 1);
              while (k < s.length) {
                if (s[k] === '\\') { k += 2; continue; }
                if (tr && s.substr(k, 3) === ch + ch + ch) { k += 3; break; }
                if (!tr && s[k] === ch) { k++; break; }
                if (!tr && s[k] === '\n') break;
                k++;
              }
              blank(j, Math.min(k, s.length)); j = k; continue;
            }
            if (ch === '{') depth++;
            else if (ch === '}') { depth--; if (depth === 0) blank(j, j + 1); }
            j++;
          }
        }
        i = j;
      }
      return out.join('');
    }
    // عدد مرات تنفيذ حلقة واحدة لو معروف من الكود نفسه: range بأرقام ثابتة أو قائمة حرفية.
    // while أو التكرار على متغير عدد مراته مش معروف قبل التشغيل — بنرجّع null واللي بينادي
    // بيقرر عدد معقول، والباقي بيقع على window.prompt الاحتياطي وقت التشغيل.
    function pyLoopCount(header) {
      const h = String(header || '');
      if (/^\s*while\b/.test(h)) return null;
      const rm = h.match(/\bin\s+range\s*\(([^()]*)\)/);
      if (rm) {
        const parts = rm[1].split(',').map(function (x) { return x.trim(); });
        if (!parts.length || parts.length > 3 || parts.some(function (x) { return !/^[+-]?\d[\d_]*$/.test(x); })) return null;
        const nums = parts.map(function (x) { return parseInt(x.replace(/_/g, ''), 10); });
        const a = nums.length === 1 ? 0 : nums[0];
        const b = nums.length === 1 ? nums[0] : nums[1];
        const step = nums.length === 3 ? nums[2] : 1;
        if (!step) return null;
        const n = step > 0 ? Math.ceil((b - a) / step) : Math.ceil((a - b) / (-step));
        return Math.max(0, n);
      }
      const lm = h.match(/\bin\s*([\[({])([\s\S]*)$/);
      if (lm) {
        const body = lm[2].replace(/[\])}]\s*$/, '').trim();
        if (!body) return 0;
        let depth = 0, count = 1;
        for (let k = 0; k < body.length; k++) {
          const ch = body[k];
          if (ch === '[' || ch === '(' || ch === '{') depth++;
          else if (ch === ']' || ch === ')' || ch === '}') depth--;
          else if (ch === ',' && depth === 0) count++;
        }
        if (/,\s*$/.test(body)) count--;
        return count;
      }
      return null;
    }
    // input() جوّه حلقة كانت بتتسأل مرة واحدة بس وباقي المرات تقع على window.prompt
    // (اللي بيتمنع في متصفحات موبايل كتير). بنحسب التكرار من الإزاحة: الحلقات اللي
    // input جوّه جسمها فعلًا، وعدد مرات كل واحدة لو معروف، وإلا ٣ مرات كتقدير معقول.
    // سقف ٢٠ مرة للمكان الواحد عشان range(1000) ما يفتحش ألف سؤال قبل التشغيل.
    function pyInputRepeat(lines, lineIdx, colInLine) {
      const indentOf = function (line) {
        let col = 0;
        for (let k = 0; k < line.length; k++) {
          if (line[k] === ' ') col++;
          else if (line[k] === '\t') col += 8 - (col % 8);
          else break;
        }
        return col;
      };
      let repeat = 1;
      const apply = function (header) {
        const n = pyLoopCount(header);
        repeat *= (n == null ? 3 : n);
      };
      // حلقة على نفس السطر: for i in range(3): x = input()
      const before = String(lines[lineIdx] || '').slice(0, colInLine);
      if (/^\s*(for|while)\b/.test(before) && before.indexOf(':') >= 0) {
        apply(before.slice(0, before.lastIndexOf(':')));
      }
      let limit = indentOf(String(lines[lineIdx] || ''));
      for (let L = lineIdx - 1; L >= 0 && repeat > 0; L--) {
        const line = String(lines[L] || '');
        if (!line.trim()) continue;
        const ind = indentOf(line);
        if (ind >= limit) continue;
        if (/^\s*(for|while)\b/.test(line)) apply(line.replace(/:\s*$/, ''));
        limit = ind;
        if (ind === 0) break;
      }
      return Math.min(repeat, 20);
    }
    // Python بس — اللي بينادي بيقيّد باللغة. بترجّع عناوين الأسئلة بترتيب التنفيذ المتوقع،
    // وسقف إجمالي ٣٠ سؤال؛ أي input زيادة عن كده بيقع على الاحتياطي وقت التشغيل.
    function codeInputPrompts(code) {
      const src = String(code || '');
      const masked = maskPyNonCode(src);
      const lines = masked.split('\n');
      const found = [];
      const re = /(^|[^\w.])input\s*\(/g;
      let m;
      while ((m = re.exec(masked)) && found.length < 30) {
        const pos = m.index + m[0].indexOf('input');
        // def input(): تعريف دالة مش طلب إدخال.
        if (/\bdef\s+$/.test(masked.slice(Math.max(0, pos - 12), pos))) continue;
        const rest = src.slice(m.index + m[0].length);
        const lit = rest.match(/^\s*[rbfuRBFU]{0,2}(?:'''([\s\S]*?)'''|"""([\s\S]*?)"""|'([^'\\\n]*)'|"([^"\\\n]*)")/);
        let label = '';
        if (lit) {
          if (lit[1] !== undefined) label = lit[1];
          else if (lit[2] !== undefined) label = lit[2];
          else if (lit[3] !== undefined) label = lit[3];
          else if (lit[4] !== undefined) label = lit[4];
        }
        const upto = masked.slice(0, pos);
        const lineIdx = upto.split('\n').length - 1;
        const colInLine = pos - (upto.lastIndexOf('\n') + 1);
        const repeat = pyInputRepeat(lines, lineIdx, colInLine);
        for (let k = 0; k < repeat && found.length < 30; k++) {
          found.push(repeat > 1 ? ((label || 'إدخال') + ' (' + (k + 1) + '/' + repeat + ')') : String(label || ''));
        }
      }
      return found;
    }
    function showInRow(label) {
      const row = $('#edInRow'), f = $('#edInField'), l = $('#edInLbl'), g = $('#edInGo');
      if (!row || !f) return;
      row.classList.add('on');
      if (l) l.textContent = label || 'إدخال';
      f.value = '';
      if (g) g.onclick = submitInRow;
      f.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); submitInRow(); } };
      setTimeout(function () { try { f.focus(); } catch (e) {} }, 40);
    }
    function openInputForm(prompts) {
      inForm = { prompts: prompts, i: 0, answers: [] };
      openConsole();
      showInRow(prompts[0]);
    }
    function submitInRow() {
      const f = $('#edInField'), row = $('#edInRow');
      if (!inForm || !f) return;
      inForm.answers.push(String(f.value == null ? '' : f.value));
      inForm.i++;
      if (inForm.i < inForm.prompts.length) { showInRow(inForm.prompts[inForm.i]); return; }
      const answers = inForm.answers.slice();
      inForm = null;
      if (row) row.classList.remove('on');
      inQueue = answers;
      allowRunNow = true;
      const b = root.querySelector('[data-a="run"]');
      if (b) b.click();
    }
    function edInputBridge(promptText) {
      if (String(promptText || '').trim()) say(String(promptText));
      let ans = '';
      if (inQueue.length) ans = inQueue.shift();
      else { try { const r = window.prompt(String(promptText || '')); ans = r == null ? '' : String(r); } catch (e) { ans = ''; } }
      const d = document.createElement('div');
      d.className = 'out in';
      d.textContent = ans;
      out.appendChild(d);
      updateEmpty();
      return ans;
    }
    const PY_INPUT_PRELUDE = 'import builtins as _edb\n' +
      'def _ed_input(prompt=""):\n' +
      '    return __ed_input_js(str(prompt))\n' +
      '_edb.input = _ed_input\n';
    // مكتبات بايثون العلمية: Pyodide بيشيلها جوه المتصفح، فبتتحمّل عند الطلب من نفس الـCDN
    // المجاني — مفيش سيرفر ومفيش فلوس. بتتحمّل مرة واحدة وبعدها بتفضل في الصفحة.
    const PY_PKGS = ['numpy', 'pandas', 'matplotlib', 'scipy', 'sympy', 'micropip'];
    const pyLoaded = {};
    async function ensurePyPackages(code) {
      const want = PY_PKGS.filter(function (k) {
        if (pyLoaded[k]) return false;
        return new RegExp('(^|[^\\w.])(import\\s+' + k + '\\b|from\\s+' + k + '\\b)').test(code);
      });
      if (!want.length) return;
      note('بيحمّل مكتبة لأول مرة (' + want.join(', ') + ')… أول مرة بس، بعد كده بتفضل جاهزة.');
      try {
        await window.__pyodide.loadPackage(want);
        want.forEach(function (k) { pyLoaded[k] = true; });
        note('✓ ' + want.join(', ') + ' جاهزة.');
      } catch (e) {
        note('مش قادر أحمّل ' + want.join(', ') + ': ' + String((e && e.message) || e).slice(0, 140));
      }
    }
    async function runPy(code) {
      const nm = (tabs[active] && tabs[active].name) || 'main.py';
      // الديسكتوب زي المرجع: مفيش سطر «src/main.py ...» قبل التشغيل — سطر النتيجة بس.
      try {
        if (!window.__pyodide) {
          note('بيحمّل بيئة بايثون (~10 ميجا) أول مرة… بعد كده بتفضل جاهزة.');
          try { await bootPy(); }
          catch (e1) {
            // محاولة واحدة بعد تنضيف الكاش: النسخة الناقصة/القديمة هي أشهر سبب لفشل التحميل
            // على تابلت أو متصفح فتح التطبيق قبل كده.
            note('التحميل اتلخبط، بنضّف كاش المتصفح وبنحاول تاني…');
            await clearAppCaches();
            pyLoader = null; pyBase = PY_BASES[0];
            await bootPy();
          }
        }
        window.__edWhy = '';
        clearTurtle();
        // لازم تتندى في كل تشغيل: لو Pyodide كان سخن من تشغيل سابق، البلوك اللي فوق بيتخطّى والشيم
        // ما كانش بيتحمّل خالص، فـ«import turtle» بيفشل رغم إنه موجود.
        try { await ensureTurtle(); } catch (e) { note('مش قادر أحمّل موديول الرسم: ' + String((e && e.message) || e).slice(0, 140)); }
        sizeTurtleCanvas();
        try {
          window.__pyodide.globals.set('__ed_input_js', edInputBridge);
          await window.__pyodide.runPythonAsync(PY_INPUT_PRELUDE);
        } catch (e) {}
        await ensurePyPackages(code);
        await window.__pyodide.runPythonAsync(code);
        if (window.innerWidth < 720) note('✓ خلص.');
        // الديسكتوب زي المرجع: سطر أخضر واحد في التيرمنال، من غير شريط حالة فوقه
        else { const okd = document.createElement('div'); okd.className = 'out ok'; okd.textContent = '✓ الكود اشتغل تمام'; out.appendChild(okd); updateEmpty(); }
      } catch (e) {
        const msg = String((e && e.message) || e);
        const brief = pyErrBrief(msg);
        // سبب مفهوم للموديول الناقص، بيتحسب قبل عرض الخطأ عشان يظهر في كارت النتيجة نفسه.
        const _miss = msg.match(/No module named '?([\w.]+)'?/);
        window.__edWhy = _miss ? ('الموديول «' + _miss[1] + '» مش موجود في بيئة المتصفح. الرسم بـturtle شغال، والموديولات الجاهزة (math, random, json, re) شغالة.') : '';
        // لو الفشل في تحميل بيئة بايثون نفسها (شبكة/CDN) بنقول السبب بلغة مفهومة فوق الخطأ.
        if (!window.__pyodide && /fetch|network|loadpyodide|import|wasm|timeout/i.test(msg)) {
          say('✖ مش قادر أحمّل بيئة بايثون من الإنترنت. اتأكد من الاتصال وجرّب تحديث الصفحة.', true);
        }
        say('✖ ' + brief, true);
        if (brief !== msg) appendRawErr(msg);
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
            g.fillText('الكود وقف بخطأ: ' + String(brief).slice(0, 80), 12, cv.height - 24);
          }
        } catch (e2) {}
        // الرسالة بتقول اسم الموديول الناقص بالحرف، مش كلام عام ممكن يكون مضلّل.
        const miss = _miss;
        if (miss) {
          const friendly = window.__edWhy;
          try { note(friendly); } catch (e3) {}
          try { say(friendly, false); } catch (e3) {}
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
        ek['Shift-Alt-F'] = function () { formatCode(); };
        cm.setOption('extraKeys', ek);
      }
    })();
    (function wireResize() {
      const h = $('#edResize'), main = root.querySelector('.ed-main');
      let dragging = false;
      let originX = 0;
      h.addEventListener('pointerdown', function (e) { dragging = true; h.classList.add('on'); originX = main.getBoundingClientRect().left; root.classList.remove('resmax'); try { h.setPointerCapture(e.pointerId); } catch (er) {} });
      h.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        const r = root.getBoundingClientRect();
        const w = Math.max(220, Math.min(r.width - 320, e.clientX - originX));
        main.style.flex = '0 0 ' + w + 'px';
        if (cm) cm.refresh();
      });
      h.addEventListener('pointerup', function () { dragging = false; h.classList.remove('on'); });
      h.addEventListener('pointercancel', function () { dragging = false; h.classList.remove('on'); });
    })();
    renderTabs();
    setView('terminal');
    // تابلت (٧٢٠–١٠٩٩px): لوحة الملفات كانت بتفتح لوحدها وتاكل ١٨٦px من نص الكود،
    // فبقى الكود هو اللي ياخد المساحة واللوحة بتتفتح بزرار «الملفات» وقت ما المستخدم عايزها.
    if (window.innerWidth >= 1100) {
      const sd = $('#edSide'); if (sd) sd.classList.add('on');
      const rb = root.querySelector('.ed-rail [data-a="files"]'); if (rb) rb.classList.add('on');
      paintTree();
    }
    // لو الجهاز اتلفّ (تابلت أفقي/طولي) الرسم بينتقل للمكان الصح لوحده.
    if (window.__edResize) { try { window.removeEventListener('resize', window.__edResize); } catch (e) {} }
    window.__edResize = function () {
      if (!root.isConnected) return;
      const tp = root.querySelector('#edTurtle');
      if (tp) {
        const wide = window.innerWidth >= 720;
        const want = wide ? $('#edResBody') : (out && out.parentNode);
        if (want && tp.parentNode !== want) { if (wide) want.insertBefore(tp, want.firstChild); else want.insertBefore(tp, out); }
      }
      if (cm) setTimeout(function () { cm.refresh(); }, 80);
    };
    window.addEventListener('resize', window.__edResize);
    if (cm) setTimeout(function () { cm.refresh(); }, 50);
    return { close: function () { root.remove(); ED_DIRTY = false; if (ED_FLUSH === root.__edFlush) ED_FLUSH = null; }, addTab: addTab };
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
    // قبل ما المحرر يتقفل بأي طريق (تبديل مشروع/رجوع)، بنكتب المسودة فورًا عشان مايضيعش شغل.
    try { if (ED_FLUSH) ED_FLUSH(); } catch (e) {}
    try { document.querySelectorAll('.ed-root').forEach(function (n) { n.remove(); }); } catch (e) {}
    // ED_DIRTY وED_FLUSH معرّفين جوه سكوب المحرر مش هنا، فالتعيين المباشر كان بيرمي
    // ReferenceError (strict mode) ويفشل القفل كله — أي حد بينادي editorClose كان بياخد خطأ.
    try { if (typeof ED_DIRTY !== 'undefined') ED_DIRTY = false; } catch (e) {}
    try { if (typeof ED_FLUSH !== 'undefined') ED_FLUSH = null; } catch (e) {}
    try { window.__edSyncTree = null; } catch (e) {}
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

// تحميل مسبق لمكتبة المحرر (CodeMirror) — بس بعد ما الصفحة تخلص تحميل بالكامل، وعلى شبكة كويسة.
// قبل كده كان بيبدأ ولسه الصفحة بتحمّل، فبياخد 50 كيلو + 8 ملفات من الـCDN في نفس وقت أول رسم،
// وده اللي كان بيبطّأ فتح التطبيق على الموبايل. على شبكة بطيئة أو وضع توفير البيانات مفيش تحميل مسبق خالص.
(function () {
  try {
    var c = navigator.connection || {};
    var et = String(c.effectiveType || '');
    if (c.saveData || et === 'slow-2g' || et === '2g' || et === '3g') return;
    var go = function () { try { if (window.__edLoad) window.__edLoad(); } catch (e) {} };
    var start = function () {
      if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 8000 });
      else setTimeout(go, 5000);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start);
  } catch (e) {}
})();
