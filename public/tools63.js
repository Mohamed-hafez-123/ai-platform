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

  // ---- SQL formatter -------------------------------------------------------------------------

  // ---- .gitignore ----------------------------------------------------------------------------

  // ---- Meta tags -----------------------------------------------------------------------------

  // ---- Cron ----------------------------------------------------------------------------------

  // ---- CSV → جدول Markdown -------------------------------------------------------------------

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

  // ---- فافيكون من نص -------------------------------------------------------------------------

  // ---- نمط SVG -------------------------------------------------------------------------------

  // ---- معاينة خط -----------------------------------------------------------------------------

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
