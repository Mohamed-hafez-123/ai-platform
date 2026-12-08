// أدوات المطوّر والملفات والصور. كل المعالجة على الجهاز: مفيش رفع لأي سيرفر.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) { try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e2) { return false; } }
  };
  const dl = (name, data, type) => {
    const b = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const num = (v) => { const n = Number(String(v).trim()); return isFinite(n) ? n : null; };

  // ---- Regex tester --------------------------------------------------------------------------
  reg('regex', 'مختبر Regex', '.*', {
    body: function () {
      return '<div class="pbox"><b>النمط</b><input id="rgPat" placeholder="\\d{3}"></div>' +
        '<div class="pbox"><b>الأعلام</b><input id="rgFlags" value="g" placeholder="g i m"></div>' +
        '<div class="pbox"><b>النص</b><textarea id="rgIn" rows="6" placeholder="اكتب النص هنا..."></textarea></div>' +
        '<div class="filerow"><button type="button" id="rgGo" class="genbtn">اختبر</button></div>' +
        '<div class="pbox"><b>استبدال</b><input id="rgRep" placeholder="البديل — تقدر تستخدم $1 و $2" autocomplete="off" spellcheck="false"></div>' +
        '<div class="filerow"><button type="button" id="rgRepGo" class="ghost">استبدل</button><button type="button" id="rgRepCopy" class="ghost">انسخ الناتج</button></div>' +
        '<div id="rgRepMsg" class="hint"></div><div class="facts" id="rgRepOut" hidden></div>' +
        '<div class="facts" id="rgInfo" hidden></div>' +
        '<div class="pbox"><b>النتيجة (المطابقات ملوّنة)</b><div id="rgOut" class="facts" style="line-height:1.9;word-break:break-word"></div></div>' +
        '<div id="rgMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#rgGo');
      if (!go) return;
      go.onclick = function () {
        const pat = val('#rgPat'), flags = val('#rgFlags'), text = val('#rgIn');
        if (!pat) { say('#rgMsg', 'اكتب النمط الأول.'); return; }
        let re;
        try { re = new RegExp(pat, flags.replace(/[^gimsuyd]/g, '')); }
        catch (e) { say('#rgMsg', window.arErr(e, 'النمط غلط — راجع صياغة البحث.')); return; }
        const matches = [];
        if (re.global) {
          let m;
          const guard = { n: 0 };
          while ((m = re.exec(text)) && guard.n++ < 5000) {
            matches.push(m[0]);
            if (m.index === re.lastIndex) re.lastIndex++;
          }
        } else {
          const m = re.exec(text);
          if (m) matches.push(m[0]);
        }
        const out = $('#rgOut');
        if (out) {
          let html = '', last = 0;
          const rx = new RegExp(re.source, re.flags.indexOf('g') >= 0 ? re.flags : re.flags + 'g');
          let mm, guard2 = 0;
          while ((mm = rx.exec(text)) && guard2++ < 5000) {
            html += esc(text.slice(last, mm.index)) + '<mark style="background:#7c5cff;color:#fff;border-radius:4px;padding:0 2px">' + esc(mm[0]) + '</mark>';
            last = mm.index + mm[0].length;
            if (mm[0] === '') rx.lastIndex++;
          }
          html += esc(text.slice(last));
          out.innerHTML = html || '<div class="hint">النص فاضي.</div>';
        }
        const info = $('#rgInfo');
        if (info) { info.hidden = false; info.innerHTML = '<div><b>' + matches.length + ' مطابقة</b></div>' + (matches.length ? '<div class="hint" style="word-break:break-all">' + matches.slice(0, 20).map(esc).join(' · ') + '</div>' : ''); }
        say('#rgMsg', '');
      };
      // الاستبدال: نفس النمط والأعلام، والنتيجة كاملة قابلة للنسخ.
      const repGo = $('#rgRepGo');
      if (repGo) repGo.onclick = function () {
        const pat = val('#rgPat'), flags = val('#rgFlags'), text = val('#rgIn'), rep = val('#rgRep');
        if (!pat) { say('#rgRepMsg', 'اكتب النمط الأول.'); return; }
        let re;
        try { re = new RegExp(pat, flags.replace(/[^gimsuyd]/g, '')); }
        catch (e) { say('#rgRepMsg', window.arErr(e, 'النمط غلط — راجع صياغة البحث.')); return; }
        let out;
        try { out = text.replace(re, rep); }
        catch (e) { say('#rgRepMsg', window.arErr(e, 'الاستبدال غلط — راجع النص.')); return; }
        const box = $('#rgRepOut');
        if (box) {
          box.hidden = false;
          box.innerHTML = '<div style="white-space:pre-wrap;word-break:break-word">' + esc(out) + '</div>';
          box.dataset.v = out;
        }
        say('#rgRepMsg', out === text ? 'مفيش تغيير: مفيش حاجة اتطابقت.' : 'اتعمل الاستبدال، والناتج تحت.');
      };
      const repCopy = $('#rgRepCopy');
      if (repCopy) repCopy.onclick = async function () {
        const box = $('#rgRepOut');
        const v = box && box.dataset.v;
        if (!v) { say('#rgRepMsg', 'اعمل استبدال الأول.'); return; }
        say('#rgRepMsg', (await copy(v)) ? 'اتنسخ.' : 'النسخ مش متاح في المتصفح ده.');
      };
    }
  });

  // ---- SQL formatter -------------------------------------------------------------------------
  reg('sqlfmt', 'منسّق SQL', '🗄️', {
    body: function () {
      return '<div class="pbox"><b>الاستعلام</b><textarea id="sqIn" rows="7" placeholder="select * from users where id=1 order by name"></textarea></div>' +
        '<div class="filerow"><button type="button" id="sqGo" class="genbtn">نسّق</button><button type="button" id="sqCp" class="ghost">انسخ</button></div>' +
        '<div class="pbox"><b>الناتج</b><textarea id="sqOut" rows="9" readonly></textarea></div><div id="sqMsg" class="hint"></div>';
    },
    bind: function () {
      const KW = ['select', 'from', 'where', 'and', 'or', 'group by', 'order by', 'having', 'limit', 'offset', 'inner join', 'left join', 'right join', 'join', 'on', 'insert into', 'values', 'update', 'set', 'delete from', 'union all', 'union', 'as', 'case', 'when', 'then', 'else', 'end'];
      const go = $('#sqGo');
      if (!go) return;
      go.onclick = function () {
        let t = val('#sqIn').trim();
        if (!t) { say('#sqMsg', 'اكتب استعلام الأول.'); return; }
        KW.slice().sort((a, b) => b.length - a.length).forEach(function (k) {
          const re = new RegExp('\\b' + k.replace(/ /g, '\\s+') + '\\b', 'gi');
          t = t.replace(re, k.toUpperCase());
        });
        t = t.replace(/\s+/g, ' ');
        ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'JOIN', 'VALUES', 'SET', 'UNION ALL', 'UNION'].forEach(function (k) {
          t = t.split(k).join('\n' + k);
        });
        t = t.replace(/\n\s+/g, '\n').replace(/^\n/, '');
        $('#sqOut').value = t;
        say('#sqMsg', 'اتنسّق (تحويل بسيط، مش بديل لمراجعة الاستعلام).');
      };
      const c = $('#sqCp'); if (c) c.onclick = async function () { say('#sqMsg', (await copy(val('#sqOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- .gitignore ----------------------------------------------------------------------------
  reg('gitignore', 'مولّد .gitignore', '📦', {
    body: function () {
      const items = [['node', 'Node.js'], ['py', 'Python'], ['java', 'Java'], ['dotnet', '.NET'], ['go', 'Go'], ['rust', 'Rust'], ['os', 'ملفات النظام (macOS/Windows)'], ['editor', 'محرر الأكواد'], ['env', 'ملفات .env'], ['logs', 'سجلات']];
      return '<div class="pbox"><b>اختار اللي عندك</b><div class="filerow" style="flex-wrap:wrap;gap:8px">' +
        items.map(([k, l]) => '<label class="ghost"><input type="checkbox" data-gi="' + k + '"' + (k === 'env' ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') +
        '</div></div>' +
        '<div class="filerow"><button type="button" id="giGo" class="genbtn">ولّد</button><button type="button" id="giDl" class="ghost">نزّل الملف</button></div>' +
        '<div class="pbox"><textarea id="giOut" rows="10" readonly></textarea></div><div id="giMsg" class="hint"></div>';
    },
    bind: function () {
      const MAP = {
        node: ['node_modules/', 'npm-debug.log*', 'yarn-error.log', '.next/', 'dist/', 'build/'],
        py: ['__pycache__/', '*.py[cod]', '.venv/', 'venv/', '.pytest_cache/', '*.egg-info/'],
        java: ['target/', '*.class', '*.jar', '.gradle/'],
        dotnet: ['bin/', 'obj/', '*.user'],
        go: ['*.exe', '*.test', 'vendor/'],
        rust: ['target/', 'Cargo.lock'],
        os: ['.DS_Store', 'Thumbs.db', 'desktop.ini'],
        editor: ['.vscode/', '.idea/', '*.swp', '*.swo'],
        env: ['.env', '.env.local', '.env.*.local', '!.env.example'],
        logs: ['*.log', 'logs/']
      };
      const build = function () {
        const lines = [];
        document.querySelectorAll('[data-gi]').forEach(function (cb) {
          if (!cb.checked) return;
          const k = cb.dataset.gi;
          lines.push('# ' + k);
          (MAP[k] || []).forEach((x) => lines.push(x));
          lines.push('');
        });
        const out = lines.join('\n').trim() || '# مفيش حاجة مختارة';
        $('#giOut').value = out;
        return out;
      };
      document.querySelectorAll('[data-gi]').forEach((cb) => { cb.onchange = build; });
      const g = $('#giGo'); if (g) g.onclick = function () { build(); say('#giMsg', 'جاهز.'); };
      const d = $('#giDl'); if (d) d.onclick = function () { dl('.gitignore', build()); };
      build();
    }
  });

  // ---- Meta tags -----------------------------------------------------------------------------
  reg('metatags', 'وسوم المشاركة', '🔖', {
    body: function () {
      return '<div class="pbox"><b>عنوان الصفحة</b><input id="mtT" placeholder="منصتي الذكية"></div>' +
        '<div class="pbox"><b>الوصف</b><textarea id="mtD" rows="2" placeholder="وصف قصير للصفحة"></textarea></div>' +
        '<div class="pbox"><b>الرابط</b><input id="mtU" placeholder="https://example.com"></div>' +
        '<div class="pbox"><b>صورة المشاركة</b><input id="mtI" placeholder="https://example.com/cover.png"></div>' +
        '<div class="filerow"><button type="button" id="mtGo" class="genbtn">ولّد الوسوم</button><button type="button" id="mtCp" class="ghost">انسخ</button></div>' +
        '<div class="pbox"><textarea id="mtOut" rows="9" readonly></textarea></div><div id="mtMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#mtGo');
      if (!go) return;
      go.onclick = function () {
        const t = val('#mtT').trim(), d = val('#mtD').trim(), u = val('#mtU').trim(), i = val('#mtI').trim();
        if (!t) { say('#mtMsg', 'العنوان مطلوب.'); return; }
        const tags = [
          '<title>' + esc(t) + '</title>',
          '<meta name="description" content="' + esc(d) + '">',
          '<meta property="og:type" content="website">',
          '<meta property="og:title" content="' + esc(t) + '">',
          '<meta property="og:description" content="' + esc(d) + '">'
        ];
        if (u) tags.push('<meta property="og:url" content="' + esc(u) + '">', '<link rel="canonical" href="' + esc(u) + '">');
        if (i) tags.push('<meta property="og:image" content="' + esc(i) + '">');
        tags.push('<meta name="twitter:card" content="' + (i ? 'summary_large_image' : 'summary') + '">', '<meta name="twitter:title" content="' + esc(t) + '">', '<meta name="twitter:description" content="' + esc(d) + '">');
        $('#mtOut').value = tags.join('\n');
        say('#mtMsg', 'جاهزة.');
      };
      const c = $('#mtCp'); if (c) c.onclick = async function () { say('#mtMsg', (await copy(val('#mtOut'))) ? 'اتنسخت.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- Cron ----------------------------------------------------------------------------------
  reg('cron', 'شرح Cron', '⏱️', {
    body: function () {
      return '<div class="pbox"><b>التعبير (5 خانات)</b><input id="crIn" placeholder="*/15 * * * *"></div>' +
        '<div class="filerow"><button type="button" id="crGo" class="genbtn">اشرح</button></div>' +
        '<div class="facts" id="crOut" hidden></div><div id="crMsg" class="hint"></div>' +
        '<div class="hint">الترتيب: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع.</div>';
    },
    bind: function () {
      const names = ['الأحد', 'الاتنين', 'التلاتا', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
      const go = $('#crGo');
      if (!go) return;
      go.onclick = function () {
        const p = val('#crIn').trim().split(/\s+/);
        if (p.length !== 5) { say('#crMsg', 'لازم 5 خانات بالظبط.'); return; }
        const [mi, ho, dom, mon, dow] = p;
        const part = function (v, label, unit) {
          if (v === '*') return label + ': كل ' + unit;
          if (/^\*\/\d+$/.test(v)) return label + ': كل ' + v.split('/')[1] + ' ' + unit;
          if (/^\d+$/.test(v)) return label + ': ' + v;
          if (/^\d+-\d+$/.test(v)) return label + ': من ' + v.split('-')[0] + ' لـ ' + v.split('-')[1];
          if (/^[\d,]+$/.test(v)) return label + ': ' + v.split(',').join(' و ');
          return label + ': ' + v;
        };
        const rows = [part(mi, 'الدقيقة', 'دقيقة'), part(ho, 'الساعة', 'ساعة'), part(dom, 'يوم الشهر', 'يوم'), part(mon, 'الشهر', 'شهر')];
        rows.push(dow === '*' ? 'يوم الأسبوع: كل يوم' : (/^\d+$/.test(dow) ? 'يوم الأسبوع: ' + (names[Number(dow) % 7] || dow) : part(dow, 'يوم الأسبوع', 'يوم')));
        const out = $('#crOut');
        if (out) { out.hidden = false; out.innerHTML = rows.map((r) => '<div>' + esc(r) + '</div>').join('') + '<div class="hint">بالفهم ده: ' + esc(explain(p)) + '</div>'; }
        say('#crMsg', '');
        function explain(q) {
          const [m, h] = q;
          if (/^\*\/\d+$/.test(m) && h === '*') return 'بيشتغل كل ' + m.split('/')[1] + ' دقيقة.';
          if (/^\d+$/.test(m) && /^\d+$/.test(h)) return 'بيشتغل مرة واحدة كل يوم الساعة ' + h + ':' + String(m).padStart(2, '0') + '.';
          if (m === '0' && h === '0') return 'بيشتغل كل يوم الساعة 12 بالليل.';
          if (m === '0' && /^\d+$/.test(h)) return 'بيشتغل كل يوم الساعة ' + h + ':00.';
          return 'شغّال على الجدول اللي فوق.';
        }
      };
    }
  });

  // ---- CSV → جدول Markdown -------------------------------------------------------------------
  reg('mdtable', 'جدول Markdown', '▤', {
    body: function () {
      return '<div class="pbox"><b>CSV</b><textarea id="mdIn" rows="6" placeholder="name,age&#10;محمد,23"></textarea></div>' +
        '<div class="filerow"><button type="button" id="mdGo" class="genbtn">حوّل</button><button type="button" id="mdCp" class="ghost">انسخ</button></div>' +
        '<div class="pbox"><textarea id="mdOut" rows="8" readonly></textarea></div><div id="mdMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#mdGo');
      if (!go) return;
      go.onclick = function () {
        const rows = val('#mdIn').split('\n').map((r) => r.split(',').map((c) => c.trim())).filter((r) => r.some(Boolean));
        if (rows.length < 1) { say('#mdMsg', 'الصق CSV الأول.'); return; }
        const head = rows[0];
        const line = '| ' + head.join(' | ') + ' |';
        const sep = '| ' + head.map(() => '---').join(' | ') + ' |';
        const body = rows.slice(1).map((r) => '| ' + head.map((_, i) => (r[i] == null ? '' : r[i])).join(' | ') + ' |');
        $('#mdOut').value = [line, sep].concat(body).join('\n');
        say('#mdMsg', body.length + ' صف.');
      };
      const c = $('#mdCp'); if (c) c.onclick = async function () { say('#mdMsg', (await copy(val('#mdOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- ضغط/تصغير صورة ------------------------------------------------------------------------
  reg('imgresize', 'تصغير الصور', '🖼️', {
    body: function () {
      return '<div class="pbox"><b>اختار صورة</b><input id="irFile" type="file" accept="image/*"></div>' +
        '<div class="pbox"><b>أقصى عرض (بكسل)</b><input id="irW" type="number" min="40" max="4000" value="1080"></div>' +
        '<div class="pbox"><b>الجودة (0.3 - 0.95)</b><input id="irQ" type="range" min="30" max="95" value="80"></div>' +
        '<div class="filerow"><button type="button" id="irGo" class="genbtn">صغّر</button><button type="button" id="irDl" class="ghost">نزّل</button></div>' +
        '<div class="facts" id="irInfo" hidden></div><div id="irPrev" style="margin:10px 0"></div><div id="irMsg" class="hint"></div>' +
        '<div class="hint">الصورة مش بتترفع لأي مكان — التصغير بيحصل جوه المتصفح.</div>';
    },
    bind: function () {
      let outBlob = null, outName = 'image.jpg';
      const go = $('#irGo');
      if (!go) return;
      go.onclick = function () {
        const f = ($('#irFile') && $('#irFile').files && $('#irFile').files[0]) || null;
        if (!f) { say('#irMsg', 'اختار صورة الأول.'); return; }
        const maxW = Math.max(40, Math.min(4000, Number(val('#irW')) || 1080));
        const q = Math.max(0.3, Math.min(0.95, (Number(val('#irQ')) || 80) / 100));
        const img = new Image();
        img.onload = function () {
          const scale = Math.min(1, maxW / img.naturalWidth);
          const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          c.toBlob(function (b) {
            if (!b) { say('#irMsg', 'المتصفح مش قادر يعمل الصورة.'); return; }
            outBlob = b;
            outName = 'resized-' + w + 'x' + h + '.jpg';
            const info = $('#irInfo');
            if (info) {
              info.hidden = false;
              info.innerHTML = '<div><b>' + w + '×' + h + '</b> بدل ' + img.naturalWidth + '×' + img.naturalHeight + '</div>' +
                '<div>الحجم: ' + Math.round(f.size / 1024) + ' كيلوبايت ← ' + Math.round(b.size / 1024) + ' كيلوبايت</div>';
            }
            const pv = $('#irPrev');
            if (pv) pv.innerHTML = '<img alt="" style="max-width:100%;border-radius:12px" src="' + URL.createObjectURL(b) + '">';
            say('#irMsg', 'جاهزة للتنزيل.');
          }, 'image/jpeg', q);
        };
        img.onerror = function () { say('#irMsg', 'الملف ده مش صورة مقروءة.'); };
        img.src = URL.createObjectURL(f);
      };
      const d = $('#irDl');
      if (d) d.onclick = function () { if (!outBlob) { say('#irMsg', 'صغّر الأول.'); return; } dl(outName, outBlob); };
    }
  });

  // ---- صورة → Base64 -------------------------------------------------------------------------
  reg('img2b64', 'صورة إلى Base64', '🧬', {
    body: function () {
      return '<div class="pbox"><b>اختار صورة</b><input id="ibFile" type="file" accept="image/*"></div>' +
        '<div class="facts" id="ibInfo" hidden></div>' +
        '<div class="pbox"><b>Data URL</b><textarea id="ibOut" rows="6" readonly></textarea></div>' +
        '<div class="filerow"><button type="button" id="ibCp" class="genbtn">انسخ</button></div><div id="ibMsg" class="hint"></div>';
    },
    bind: function () {
      const f = $('#ibFile');
      if (!f) return;
      f.onchange = function () {
        const file = f.files && f.files[0];
        if (!file) return;
        if (file.size > 3 * 1024 * 1024) { say('#ibMsg', 'الصورة كبيرة (أكبر من 3 ميجا). صغّرها الأول من أداة تصغير الصور.'); return; }
        const r = new FileReader();
        r.onload = function () {
          $('#ibOut').value = String(r.result);
          const info = $('#ibInfo');
          if (info) { info.hidden = false; info.innerHTML = '<div>' + esc(file.name) + ' · ' + Math.round(file.size / 1024) + ' كيلوبايت</div><div>نص Base64: ' + Math.round(String(r.result).length / 1024) + ' كيلوبايت</div>'; }
          say('#ibMsg', 'جاهز.');
        };
        r.onerror = function () { say('#ibMsg', 'مش قادر أقرا الملف.'); };
        r.readAsDataURL(file);
      };
      const c = $('#ibCp'); if (c) c.onclick = async function () { say('#ibMsg', (await copy(val('#ibOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- فافيكون من نص -------------------------------------------------------------------------
  reg('favicon', 'مولّد فافيكون', '⭐', {
    body: function () {
      return '<div class="pbox"><b>حرف أو رمز</b><input id="fvT" maxlength="2" value="م"></div>' +
        '<div class="pbox"><b>الخلفية</b><div class="filerow"><input id="fvBg" value="#7c5cff"><input id="fvPick" type="color" value="#7c5cff" style="max-width:70px"></div></div>' +
        '<div id="fvPrev" style="display:flex;gap:10px;align-items:end;margin:14px 0"></div>' +
        '<div class="filerow"><button type="button" id="fvGo" class="genbtn">ولّد</button><button type="button" id="fvDl" class="ghost">نزّل SVG</button></div>' +
        '<div class="pbox"><textarea id="fvOut" rows="4" readonly></textarea></div><div id="fvMsg" class="hint"></div>';
    },
    bind: function () {
      const build = function () {
        const t = (val('#fvT') || 'م').slice(0, 2);
        const bg = val('#fvBg') || '#7c5cff';
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="' + esc(bg) + '"/><text x="32" y="34" text-anchor="middle" dominant-baseline="central" font-family="system-ui,Tahoma" font-size="36" font-weight="700" fill="#fff">' + esc(t) + '</text></svg>';
        const pv = $('#fvPrev');
        if (pv) pv.innerHTML = '<div style="width:16px;height:16px">' + svg + '</div><div style="width:32px;height:32px">' + svg + '</div><div style="width:64px;height:64px">' + svg + '</div>';
        $('#fvOut').value = svg;
        return svg;
      };
      ['#fvT', '#fvBg'].forEach(function (s) { const e = $(s); if (e) e.oninput = build; });
      const p = $('#fvPick'); if (p) p.oninput = function () { const e = $('#fvBg'); if (e) e.value = p.value; build(); };
      const g = $('#fvGo'); if (g) g.onclick = function () { build(); say('#fvMsg', 'جاهز.'); };
      const d = $('#fvDl'); if (d) d.onclick = function () { dl('favicon.svg', build(), 'image/svg+xml'); };
      build();
    }
  });

  // ---- نمط SVG -------------------------------------------------------------------------------
  reg('pattern', 'نمط خلفية', '▦', {
    body: function () {
      return '<div class="pbox"><b>النوع</b><select id="ptKind"><option value="dots">نقط</option><option value="grid">شبكة</option><option value="diag">خطوط مائلة</option></select></div>' +
        '<div class="pbox"><b>المقاس</b><input id="ptSize" type="range" min="8" max="60" value="20"></div>' +
        '<div class="pbox"><b>اللون</b><input id="ptColor" value="#7c5cff"></div>' +
        '<div id="ptPrev" style="height:120px;border-radius:14px;margin:12px 0;background:#12101c"></div>' +
        '<div class="pbox"><textarea id="ptOut" rows="3" readonly></textarea></div>' +
        '<div class="filerow"><button type="button" id="ptCp" class="genbtn">انسخ CSS</button></div><div id="ptMsg" class="hint"></div>';
    },
    bind: function () {
      const upd = function () {
        const k = val('#ptKind'), s = Number(val('#ptSize')), c = val('#ptColor');
        let css = '';
        if (k === 'dots') css = 'background-image: radial-gradient(' + c + ' 1.5px, transparent 1.5px); background-size: ' + s + 'px ' + s + 'px;';
        else if (k === 'grid') css = 'background-image: linear-gradient(' + c + ' 1px, transparent 1px), linear-gradient(90deg, ' + c + ' 1px, transparent 1px); background-size: ' + s + 'px ' + s + 'px;';
        else css = 'background-image: repeating-linear-gradient(45deg, ' + c + ' 0 2px, transparent 2px ' + s + 'px);';
        const pv = $('#ptPrev'); if (pv) pv.style.cssText = 'height:120px;border-radius:14px;margin:12px 0;background-color:#12101c;' + css;
        const out = $('#ptOut'); if (out) out.value = css;
      };
      ['#ptKind', '#ptSize', '#ptColor'].forEach(function (s) { const e = $(s); if (e) e.oninput = upd; });
      upd();
      const c = $('#ptCp'); if (c) c.onclick = async function () { say('#ptMsg', (await copy(val('#ptOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- معاينة خط -----------------------------------------------------------------------------
  reg('fontpreview', 'معاينة الخطوط', '🅰️', {
    body: function () {
      const stacks = [['Tajawal', "'Tajawal',sans-serif"], ['System UI', 'system-ui,sans-serif'], ['Tahoma', 'Tahoma,sans-serif'], ['Segoe UI', "'Segoe UI',sans-serif"], ['Georgia', 'Georgia,serif'], ['Courier', "'Courier New',monospace"]];
      return '<div class="pbox"><b>النص</b><textarea id="fpIn" rows="3">الخط ده بيبان إزاي؟ 123 ABC</textarea></div>' +
        '<div class="pbox"><b>المقاس</b><input id="fpSize" type="range" min="12" max="40" value="20"></div>' +
        '<div id="fpList"></div><div id="fpMsg" class="hint"></div>';
    },
    bind: function () {
      const stacks = [['Tajawal', "'Tajawal',sans-serif"], ['System UI', 'system-ui,sans-serif'], ['Tahoma', 'Tahoma,sans-serif'], ['Segoe UI', "'Segoe UI',sans-serif"], ['Georgia', 'Georgia,serif'], ['Courier', "'Courier New',monospace"]];
      const upd = function () {
        const t = val('#fpIn') || 'نص تجريبي', s = Number(val('#fpSize'));
        const box = $('#fpList');
        if (!box) return;
        box.innerHTML = stacks.map(([name, fam]) => '<div class="pbox"><div class="hint">' + esc(name) + '</div><div style="font-family:' + fam + ';font-size:' + s + 'px;line-height:1.5">' + esc(t) + '</div></div>').join('');
      };
      const i = $('#fpIn'); if (i) i.oninput = upd;
      const s = $('#fpSize'); if (s) s.oninput = upd;
      upd();
    }
  });

  // ---- ميزانية 50/30/20 ----------------------------------------------------------------------
  reg('budget', 'قاعدة 50/30/20', '💰', {
    body: function () {
      return '<div class="pbox"><b>الدخل الشهري</b><input id="bgIn" inputmode="decimal" placeholder="10000"></div>' +
        '<div class="filerow"><button type="button" id="bgGo" class="genbtn">وزّع</button></div>' +
        '<div class="facts" id="bgOut" hidden></div><div id="bgMsg" class="hint"></div>' +
        '<div class="hint">50% احتياجات، 30% رغبات، 20% توفير — قاعدة إرشادية مش خطة شخصية.</div>';
    },
    bind: function () {
      const go = $('#bgGo');
      if (!go) return;
      go.onclick = function () {
        const v = num(val('#bgIn'));
        if (!v || v <= 0) { say('#bgMsg', 'اكتب دخل صحيح.'); return; }
        const out = $('#bgOut');
        if (out) {
          out.hidden = false;
          const nf = function (x) { return Number(x).toLocaleString('en-US'); };
          const part = function (label, pct) {
            const amount = Math.round(v * pct / 100);
            return '<div>' + label + ' (' + pct + '%): <b>' + nf(amount) + '</b></div>';
          };
          out.innerHTML = part('احتياجات', 50) + part('رغبات', 30) + part('توفير', 20) +
            '<div class="hint">لو مشيت على القاعدة دي، التوفير في السنة: <b>' + nf(Math.round(v * 0.2 * 12)) + '</b></div>' +
            '<div class="hint">المجموع = ' + nf(Math.round(v)) + ' (كل الدخل اتوزّع).</div>';
        }
        say('#bgMsg', '');
      };
    }
  });

  // ---- متوسط الدرجات -------------------------------------------------------------------------
  reg('grades', 'متوسط الدرجات', '📊', {
    body: function () {
      return '<div class="pbox"><b>الدرجات (كل واحدة في سطر، وممكن «الدرجة/من»)</b><textarea id="grIn" rows="6" placeholder="18/20&#10;45/50&#10;90"></textarea></div>' +
        '<div class="filerow"><button type="button" id="grGo" class="genbtn">احسب</button></div>' +
        '<div class="facts" id="grOut" hidden></div><div id="grMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#grGo');
      if (!go) return;
      go.onclick = function () {
        const lines = val('#grIn').split('\n').map((l) => l.trim()).filter(Boolean);
        if (!lines.length) { say('#grMsg', 'اكتب درجات الأول.'); return; }
        let got = 0, max = 0, bad = 0;
        lines.forEach(function (l) {
          const m = l.match(/^([\d.]+)\s*(?:\/\s*([\d.]+))?$/);
          if (!m) { bad++; return; }
          const a = Number(m[1]), b = m[2] ? Number(m[2]) : 100;
          if (!isFinite(a) || !isFinite(b) || b === 0) { bad++; return; }
          got += a; max += b;
        });
        if (!max) { say('#grMsg', 'مفيش درجة مفهومة. استخدم شكل 18/20.'); return; }
        const pct = got / max * 100;
        const out = $('#grOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + pct.toFixed(1) + '%</b></div><div>' + got + ' من ' + max + '</div>' +
            '<div>' + (pct >= 90 ? 'امتياز' : pct >= 80 ? 'جيد جدًا' : pct >= 70 ? 'جيد' : pct >= 60 ? 'مقبول' : 'محتاج تحسين') + '</div>' +
            (bad ? '<div class="hint">' + bad + ' سطر مش مفهوم واتجاهل.</div>' : '');
        }
        say('#grMsg', '');
      };
    }
  });

  // ---- أرقام بالعربي -------------------------------------------------------------------------
  reg('numwords', 'رقم بالحروف', '🔤', {
    body: function () {
      return '<div class="pbox"><b>الرقم</b><input id="nwIn" inputmode="numeric" placeholder="1250"></div>' +
        '<div class="filerow"><button type="button" id="nwGo" class="genbtn">اكتبه بالعربي</button></div>' +
        '<div class="facts" id="nwOut" hidden></div><div id="nwMsg" class="hint"></div>';
    },
    bind: function () {
      const ones = ['', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة'];
      const tens = ['', 'عشرة', 'عشرين', 'تلاتين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'تمانين', 'تسعين'];
      const hundreds = ['', 'مية', 'ميتين', 'تلتمية', 'ربعمية', 'خمسمية', 'ستمية', 'سبعمية', 'تمنممية', 'تسعمية'];
      function under1000(n) {
        const parts = [];
        const h = Math.floor(n / 100), r = n % 100;
        if (h) parts.push(hundreds[h]);
        if (r >= 10 && r < 20) parts.push(r === 10 ? 'عشرة' : (ones[r - 10] + 'اشر'));
        else {
          const t = Math.floor(r / 10), o = r % 10;
          if (t) parts.push(tens[t]);
          if (o) parts.push(ones[o]);
        }
        return parts.join(' و');
      }
      const go = $('#nwGo');
      if (!go) return;
      go.onclick = function () {
        const v = num(val('#nwIn'));
        if (v === null || v < 0 || v > 999999999) { say('#nwMsg', 'من 0 لـ 999,999,999 بس.'); return; }
        let n = Math.floor(v);
        if (n === 0) { $('#nwOut').hidden = false; $('#nwOut').innerHTML = '<div><b>صفر</b></div>'; say('#nwMsg', ''); return; }
        const parts = [];
        const millions = Math.floor(n / 1e6);
        const thousands = Math.floor((n % 1e6) / 1000);
        const rest = n % 1000;
        if (millions) parts.push(under1000(millions) + (millions === 1 ? ' مليون' : ' مليون'));
        if (thousands) parts.push(thousands === 1 ? 'ألف' : thousands === 2 ? 'ألفين' : (under1000(thousands) + ' آلاف'));
        if (rest) parts.push(under1000(rest));
        const out = $('#nwOut');
        if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(parts.join(' و')) + '</b></div>'; }
        say('#nwMsg', '');
      };
    }
  });

  // ---- Markdown ------------------------------------------------------------------------------
  reg('markdown', 'معاينة Markdown', '📝', {
    body: function () {
      return '<div class="pbox"><b>Markdown</b><textarea id="mkIn" rows="8" placeholder="# عنوان&#10;**عريض** و*مائل*&#10;- نقطة"></textarea></div>' +
        '<div class="filerow"><button type="button" id="mkGo" class="genbtn">اعرض</button><button type="button" id="mkCp" class="ghost">انسخ HTML</button></div>' +
        '<div class="pbox"><b>المعاينة</b><div id="mkOut" class="facts" style="line-height:1.9"></div></div>' +
        '<div class="pbox"><textarea id="mkHtml" rows="6" readonly></textarea></div><div id="mkMsg" class="hint"></div>';
    },
    bind: function () {
      function render(src) {
        const lines = esc(src).split('\n');
        let html = '', inCode = false, inList = false;
        lines.forEach(function (l) {
          if (/^```/.test(l)) { inCode = !inCode; html += inCode ? '<pre style="overflow:auto"><code>' : '</code></pre>'; return; }
          if (inCode) { html += l + '\n'; return; }
          const h = l.match(/^(#{1,4})\s+(.*)$/);
          if (h) { if (inList) { html += '</ul>'; inList = false; } html += '<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'; return; }
          if (/^\s*[-*]\s+/.test(l)) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(l.replace(/^\s*[-*]\s+/, '')) + '</li>'; return; }
          if (inList) { html += '</ul>'; inList = false; }
          if (/^>\s?/.test(l)) { html += '<blockquote style="border-right:3px solid #7c5cff;padding-right:8px;margin:6px 0">' + inline(l.replace(/^>\s?/, '')) + '</blockquote>'; return; }
          if (/^\s*(---|\*\*\*)\s*$/.test(l)) { html += '<hr>'; return; }
          if (!l.trim()) { html += ''; return; }
          html += '<p>' + inline(l) + '</p>';
        });
        if (inList) html += '</ul>';
        if (inCode) html += '</code></pre>';
        return html;
      }
      function inline(s) {
        return s
          .replace(/`([^`]+)`/g, '<code style="background:rgba(124,92,255,.2);padding:1px 5px;border-radius:5px">$1</code>')
          .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
          .replace(/\*([^*]+)\*/g, '<i>$1</i>')
          .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" style="color:#9C86FF">$1</a>');
      }
      const go = $('#mkGo');
      if (!go) return;
      go.onclick = function () {
        const src = val('#mkIn');
        if (!src.trim()) { say('#mkMsg', 'اكتب Markdown الأول.'); return; }
        const html = render(src);
        const out = $('#mkOut'); if (out) out.innerHTML = html;
        const h = $('#mkHtml'); if (h) h.value = html;
        say('#mkMsg', '');
      };
      const c = $('#mkCp'); if (c) c.onclick = async function () { say('#mkMsg', (await copy(val('#mkHtml'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  // ---- سحب لون من صورة -----------------------------------------------------------------------
  reg('colorpick', 'سحب لون من صورة', '🎯', {
    body: function () {
      return '<div class="pbox"><b>اختار صورة</b><input id="cpFile" type="file" accept="image/*"></div>' +
        '<div id="cpWrap" style="margin:10px 0"></div>' +
        '<div class="facts" id="cpOut" hidden></div><div id="cpMsg" class="hint"></div>' +
        '<div class="hint">دوس على أي مكان في الصورة وهاتلاقي لونه HEX وRGB.</div>';
    },
    bind: function () {
      const f = $('#cpFile');
      if (!f) return;
      f.onchange = function () {
        const file = f.files && f.files[0];
        if (!file) return;
        const img = new Image();
        img.onload = function () {
          const maxW = 320;
          const scale = Math.min(1, maxW / img.naturalWidth);
          const c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * scale);
          c.height = Math.round(img.naturalHeight * scale);
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          c.style.maxWidth = '100%'; c.style.borderRadius = '12px'; c.style.cursor = 'crosshair';
          c.onclick = function (e) {
            const r = c.getBoundingClientRect();
            const x = Math.round((e.clientX - r.left) * (c.width / r.width));
            const y = Math.round((e.clientY - r.top) * (c.height / r.height));
            const p = ctx.getImageData(x, y, 1, 1).data;
            const hex = '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
            const out = $('#cpOut');
            if (out) {
              out.hidden = false;
              out.innerHTML = '<div style="display:flex;align-items:center;gap:10px"><div style="width:34px;height:34px;border-radius:8px;background:' + hex + ';border:1px solid rgba(255,255,255,.2)"></div><b>' + hex.toUpperCase() + '</b></div>' +
                '<div>rgb(' + p[0] + ', ' + p[1] + ', ' + p[2] + ')</div><div class="hint">عند ' + x + ', ' + y + ' بكسل</div>';
            }
            say('#cpMsg', 'اتنسخ اللون لو حبيت من الأداة دي أو من محوّل الألوان.');
          };
          const w = $('#cpWrap');
          if (w) { w.innerHTML = ''; w.appendChild(c); }
          say('#cpMsg', 'دوس على الصورة.');
        };
        img.onerror = function () { say('#cpMsg', 'الملف مش صورة مقروءة.'); };
        img.src = URL.createObjectURL(file);
      };
    }
  });

  window.__tools60d = ['regex', 'sqlfmt', 'gitignore', 'metatags', 'cron', 'mdtable', 'imgresize', 'img2b64', 'favicon', 'pattern', 'fontpreview', 'budget', 'grades', 'numwords', 'markdown', 'colorpick'];
})();
