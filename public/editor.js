// محرر الأكواد — التلوين كله في المتصفح، من غير أي دالة سيرفر جديدة (سقف Vercel Hobby 12 دالة).
// التصميم بيستخدم نفس متغيرات الألوان الموجودة في المنصة: النص، والبنفسجي المستخدم في الأزرار،
// ودرجتين من نفس النص للتعليقات والأرقام. مفيش لون أو خط جديد.
//
// واجهة الاستخدام:
//   window.codeLangOf('app.py')            -> 'py'
//   window.codeHighlight(code, 'py')       -> HTML ملوّن (مهرَّب)
//   const ed = window.mkCodeEditor(host, { value, path, onSave });
//   ed.setFile({ path, value })            -> يفتح ملف تاني في نفس المحرر
//   ed.getValue()
(function () {
  'use strict';

  const KW = {
    js: 'const let var function return if else for while do switch case break continue new class extends super this async await try catch finally throw typeof instanceof in of delete void yield import from export default null true false undefined',
    ts: 'interface type enum implements public private protected readonly as any number string boolean void',
    py: 'def class return if elif else for while import from as try except finally raise with lambda yield global nonlocal pass break continue and or not in is None True False self async await print',
    java: 'public private protected class interface extends implements static final void int long double float boolean char String new return if else for while do switch case break continue try catch finally throw throws import package this super null true false abstract synchronized enum',
    cpp: 'include define int long double float char bool void struct class public private protected const static return if else for while do switch case break continue new delete try catch throw namespace using template typename virtual override auto nullptr true false unsigned sizeof',
    c: 'include define int long double float char void struct const static return if else for while do switch case break continue sizeof unsigned',
    css: '',
    html: '',
    json: '',
    sh: 'if then else fi for do done while case esac function return echo export cd ls mkdir rm npm node python pip git',
  };

  function langOf(path) {
    const p = String(path || '').toLowerCase();
    if (/\.(js|mjs|cjs|jsx)$/.test(p)) return 'js';
    if (/\.(ts|tsx)$/.test(p)) return 'ts';
    if (/\.py$/.test(p)) return 'py';
    if (/\.java$/.test(p)) return 'java';
    if (/\.(cpp|cc|cxx|hpp|h)$/.test(p)) return 'cpp';
    if (/\.c$/.test(p)) return 'c';
    if (/\.css$/.test(p)) return 'css';
    if (/\.(html|htm)$/.test(p)) return 'html';
    if (/\.json$/.test(p)) return 'json';
    if (/\.(sh|bash|zsh)$/.test(p)) return 'sh';
    return 'text';
  }

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // كل لغة ليها نفس الشكل: تعليق، نص، رقم، كلمة مفتاحية. HTML وCSS ليهم قواعد خاصة بيهم.
  function rules(lang) {
    if (lang === 'html') return [
      ['cmt', /<!--[\s\S]*?-->/],
      ['str', /"[^"]*"|'[^']*'/],
      ['tag', /<\/?[a-zA-Z][\w:-]*/],
      ['attr', /\s[a-zA-Z-:]+(?==)/],
      ['punc', /[<>/=]/],
    ];
    if (lang === 'css') return [
      ['cmt', /\/\*[\s\S]*?\*\//],
      ['str', /"[^"]*"|'[^']*'/],
      ['sel', /[.#][\w-]+|@[\w-]+/],
      ['prop', /[a-zA-Z-]+(?=\s*:)/],
      ['num', /#[0-9a-fA-F]{3,8}\b|-?\d+(\.\d+)?(px|em|rem|%|vh|vw|s|ms|deg)?/],
    ];
    const hash = lang === 'py' || lang === 'sh';
    const words = (KW[lang] || '') + ' ' + (KW.js || '');
    const kw = new RegExp('\\b(' + words.trim().split(/\s+/).filter(Boolean).join('|') + ')\\b');
    const list = [
      ['cmt', hash ? /#[^\n]*/ : /\/\/[^\n]*|\/\*[\s\S]*?\*\//],
      ['str', /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/],
      ['num', /\b0x[0-9a-fA-F]+\b|\b\d+(\.\d+)?\b/],
      ['kw', kw],
    ];
    return list;
  }

  function highlight(code, lang) {
    const src = String(code == null ? '' : code);
    const rs = rules(lang || 'text');
    let out = '';
    let i = 0;
    const n = src.length;
    while (i < n) {
      let best = null;
      for (let r = 0; r < rs.length; r++) {
        const re = new RegExp(rs[r][1].source, rs[r][1].flags.replace('g', '') + 'y');
        re.lastIndex = i;
        const m = re.exec(src);
        if (m && m[0].length) {
          if (!best || m[0].length > best[0].length) best = [m[0], rs[r][0]];
        }
      }
      if (best) {
        out += '<span class="tk-' + best[1] + '">' + esc(best[0]) + '</span>';
        i += best[0].length;
      } else {
        out += esc(src[i]);
        i += 1;
      }
    }
    return out;
  }

  // المحرر نفسه: pre ملوّن تحت textarea شفاف فوقه. الكتابة أصلية على الموبايل والكمبيوتر.
  function mkCodeEditor(host, opts) {
    const o = opts || {};
    let path = o.path || '';
    host.innerHTML = '';
    host.className = 'edwrap';
    const tabs = document.createElement('div');
    tabs.className = 'edtabs';
    const body = document.createElement('div');
    body.className = 'edbody';
    const gut = document.createElement('div');
    gut.className = 'edgut';
    const main = document.createElement('div');
    main.className = 'edmain';
    const pre = document.createElement('pre');
    pre.className = 'edhl';
    const code = document.createElement('code');
    pre.appendChild(code);
    const ta = document.createElement('textarea');
    ta.className = 'edin';
    ta.spellcheck = false;
    // بلا لفّ أسطر: التلوين تحت الكلام لازم يمشي في نفس السطور بالظبط
    ta.setAttribute('wrap', 'off');
    ta.setAttribute('autocapitalize', 'off');
    ta.setAttribute('autocomplete', 'off');
    ta.setAttribute('autocorrect', 'off');
    main.appendChild(pre);
    main.appendChild(ta);
    body.appendChild(gut);
    body.appendChild(main);
    const keys = document.createElement('div');
    keys.className = 'edkeys';
    const KEYBAR = ['Tab', ';', ':', "'", '"', '#', '(', ')', '{', '}', '[', ']', '=', '<', '>', '/', '-', '+', '_'];
    KEYBAR.forEach(function (k) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = k;
      b.onclick = function () { insert(k === 'Tab' ? '  ' : k); };
      keys.appendChild(b);
    });
    host.appendChild(tabs);
    host.appendChild(body);
    host.appendChild(keys);

    function paint() {
      code.innerHTML = highlight(ta.value, langOf(path));
      const lines = ta.value.split('\n').length;
      if (gut.childElementCount !== lines) {
        let h = '';
        for (let i = 1; i <= lines; i++) h += i + '\n';
        gut.textContent = h;
      }
      sync();
    }
    function sync() { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop; }
    function insert(text) {
      const s = ta.selectionStart, e = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
      ta.selectionStart = ta.selectionEnd = s + text.length;
      paint();
      ta.focus();
    }
    ta.addEventListener('input', paint);
    ta.addEventListener('scroll', sync);
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Tab') { ev.preventDefault(); insert('  '); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 's') { ev.preventDefault(); if (o.onSave) o.onSave(ta.value, path); }
    });

    const api = {
      setFile: function (f) {
        path = (f && f.path) || '';
        ta.value = (f && f.value) || '';
        paint();
        ta.scrollTop = 0;
        sync();
      },
      getValue: function () { return ta.value; },
      getPath: function () { return path; },
      focus: function () { ta.focus(); },
      el: { tabs: tabs, textarea: ta, keys: keys },
    };
    api.setFile({ path: path, value: o.value || '' });
    return api;
  }

  window.codeLangOf = langOf;
  window.codeHighlight = highlight;
  window.mkCodeEditor = mkCodeEditor;
})();
