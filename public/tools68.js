// أدوات التصميم والإبداع (1/2): استوديو الشعارات، محرر الصور، استوديو الألوان، مصمم SVG.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';

  function logoSvg(o) {
    let mark = '';
    if (o.shape === 'circle') mark = '<circle cx="80" cy="80" r="60" fill="' + o.c1 + '"/>';
    else if (o.shape === 'round') mark = '<rect x="24" y="24" width="112" height="112" rx="34" fill="' + o.c1 + '"/>';
    else if (o.shape === 'hex') mark = '<polygon points="80,16 135,48 135,112 80,144 25,112 25,48" fill="' + o.c1 + '"/>';
    else if (o.shape === 'square') mark = '<rect x="26" y="26" width="108" height="108" rx="8" fill="' + o.c1 + '"/>';
    else mark = '<path d="M80 18 L146 142 H14 Z" fill="' + o.c1 + '"/>';
    const initial = (o.text || 'M').trim().slice(0, 1);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200">' +
      '<rect width="400" height="200" fill="' + o.bg + '"/>' +
      '<g transform="translate(24,20)">' + mark +
      '<text x="80" y="102" text-anchor="middle" font-family="' + o.font + '" font-size="66" font-weight="700" fill="' + o.c2 + '">' + esc(initial) + '</text></g>' +
      '<text x="212" y="100" font-family="' + o.font + '" font-size="34" font-weight="700" fill="' + o.c3 + '">' + esc(o.text || 'علامتي') + '</text>' +
      '<text x="212" y="130" font-family="' + o.font + '" font-size="15" fill="' + o.c3 + '" opacity="0.75">' + esc(o.sub || '') + '</text>' +
      '</svg>';
  }

  reg('logostudio', 'استوديو الشعارات', '✦', {
    body: function () {
      return '<div class="hint">شعار بسيط من شكل وحرف واسم: غيّر الألوان والخط وشوف النتيجة على طول، ونزّله SVG أو PNG.</div>' +
        '<div class="pbox"><b>الاسم</b><input id="lgT" style="' + INP + '" value="منصتي" /></div>' +
        '<div class="pbox"><b>سطر تحت الاسم</b><input id="lgS" style="' + INP + '" value="أدوات ذكية" /></div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<select id="lgShape" style="' + INP + ';max-width:120px"><option value="round">مربع مدوّر</option><option value="circle">دايرة</option><option value="hex">سُدّاسي</option><option value="square">مربع</option><option value="tri">مثلث</option></select>' +
        '<select id="lgFont" style="' + INP + ';max-width:150px"><option value="Tahoma, sans-serif">Tahoma</option><option value="Georgia, serif">Georgia</option><option value="system-ui, sans-serif">System</option><option value="Courier New, monospace">Courier</option></select>' +
        '</div>' +
        '<div class="filerow" style="gap:6px">' +
        '<label class="hint">الشكل<input id="lgC1" type="color" value="#7c5cff" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">الحرف<input id="lgC2" type="color" value="#ffffff" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">الخلفية<input id="lgBg" type="color" value="#12101f" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">النص<input id="lgC3" type="color" value="#ffffff" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '</div>' +
        '<div class="pbox"><b>المعاينة</b><div id="lgOut"></div></div>' +
        '<div class="filerow"><button type="button" id="lgSvg" class="ghost">⬇ SVG</button><button type="button" id="lgPng" class="genbtn">⬇ PNG</button></div>' +
        '<div id="lgMsg" class="hint"></div>';
    },
    bind: function () {
      const out = $('#lgOut');
      if (!out) return;
      const opts = function () {
        return { text: val('#lgT'), sub: val('#lgS'), shape: val('#lgShape'), font: val('#lgFont'), c1: val('#lgC1'), c2: val('#lgC2'), c3: val('#lgC3'), bg: val('#lgBg') };
      };
      const paint = function () { out.innerHTML = logoSvg(opts()); };
      ['#lgT', '#lgS', '#lgShape', '#lgFont', '#lgC1', '#lgC2', '#lgC3', '#lgBg'].forEach(function (s) { const e = $(s); if (e) { e.oninput = paint; e.onchange = paint; } });
      paint();
      $('#lgSvg').onclick = function () { dl('logo.svg', logoSvg(opts()), 'image/svg+xml'); };
      $('#lgPng').onclick = function () {
        const svg = logoSvg(opts());
        const img = new Image();
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        img.onload = function () {
          const c = document.createElement('canvas');
          c.width = 1200; c.height = 600;
          c.getContext('2d').drawImage(img, 0, 0, 1200, 600);
          c.toBlob(function (b) { dl('logo.png', b); URL.revokeObjectURL(url); });
        };
        img.onerror = function () { say('#lgMsg', 'مش قادر أحوّل الشعار لصورة.'); };
        img.src = url;
      };
    }
  });

  reg('imageeditor', 'محرر الصور', '🖼', {
    body: function () {
      return '<div class="hint">افتح صورة، عدّل السطوع والتباين والتشبّع والبلور، دوّرها أو اقلبها، ونزّل الناتج PNG. كل التعديل بيحصل على جهازك.</div>' +
        '<div class="pbox"><b>الصورة</b><input id="ieFile" type="file" accept="image/*" style="' + INP + '" /></div>' +
        '<div class="pbox"><b>التعديلات</b>' +
        '<label class="hint">سطوع <input id="ieB" type="range" min="20" max="200" value="100" style="width:100%" /></label>' +
        '<label class="hint">تباين <input id="ieC" type="range" min="20" max="200" value="100" style="width:100%" /></label>' +
        '<label class="hint">تشبّع <input id="ieS" type="range" min="0" max="200" value="100" style="width:100%" /></label>' +
        '<label class="hint">بلور <input id="ieBl" type="range" min="0" max="10" value="0" style="width:100%" /></label>' +
        '<label class="hint">تدوير <input id="ieR" type="range" min="-180" max="180" value="0" style="width:100%" /></label>' +
        '</div>' +
        '<div class="filerow"><button type="button" id="ieFlip" class="ghost">↔ اقلب أفقي</button><button type="button" id="ieFlipV" class="ghost">↕ اقلب رأسي</button><button type="button" id="ieReset" class="ghost">رجّع</button><button type="button" id="ieDl" class="genbtn">⬇ نزّل PNG</button></div>' +
        '<div class="pbox"><b>تعديل بالـAI</b><input id="ieAiT" style="' + INP + '" value="خلي الخلفية بيضا" />' +
        '<button type="button" id="ieAiGo" class="genbtn" style="margin-top:6px">طبّق التعديل بالـAI</button>' +
        '<div class="hint">بيعدّل الصورة اللي فاتحة فعلًا (مش يولّد واحدة جديدة) — Cloudflare FLUX. لو مش عاجبك، ارفع الصورة تاني.</div></div>' +
        '<div class="pbox"><b>المعاينة</b><div id="ieWrap" style="overflow:auto;text-align:center"><span class="hint">افتح صورة الأول.</span></div></div>' +
        '<div id="ieMsg" class="hint"></div>';
    },
    bind: function () {
      const file = $('#ieFile');
      if (!file) return;
      let img = null, fx = 1, fy = 1;
      const canvas = document.createElement('canvas');
      const paint = function () {
        if (!img) return;
        const ctx = canvas.getContext('2d');
        const rot = Number(val('#ieR')) || 0;
        const rad = (rot * Math.PI) / 180;
        const w = img.naturalWidth, h = img.naturalHeight;
        const nw = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad));
        const nh = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad));
        canvas.width = Math.max(1, Math.round(nw)); canvas.height = Math.max(1, Math.round(nh));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(rad);
        ctx.scale(fx, fy);
        ctx.filter = 'brightness(' + (Number(val('#ieB')) / 100) + ') contrast(' + (Number(val('#ieC')) / 100) + ') saturate(' + (Number(val('#ieS')) / 100) + ') blur(' + (Number(val('#ieBl')) / 2) + 'px)';
        ctx.drawImage(img, -w / 2, -h / 2);
        ctx.restore();
        const wrap = $('#ieWrap');
        if (wrap) { wrap.innerHTML = ''; canvas.style.cssText = 'max-width:100%;height:auto;border-radius:12px'; wrap.appendChild(canvas); }
      };
      file.onchange = function () {
        const f = file.files && file.files[0];
        if (!f) return;
        const url = URL.createObjectURL(f);
        img = new Image();
        img.onload = function () { say('#ieMsg', 'الصورة اتفتحت (' + img.naturalWidth + '×' + img.naturalHeight + ').'); paint(); };
        img.onerror = function () { say('#ieMsg', 'الملف مش صورة مقروءة.'); };
        img.src = url;
      };
      ['#ieB', '#ieC', '#ieS', '#ieBl', '#ieR'].forEach(function (s) { const e = $(s); if (e) e.oninput = paint; });
      $('#ieFlip').onclick = function () { fx = -fx; paint(); };
      $('#ieFlipV').onclick = function () { fy = -fy; paint(); };
      $('#ieReset').onclick = function () {
        ['#ieB', '#ieC', '#ieS'].forEach(function (s) { const e = $(s); if (e) e.value = '100'; });
        const bl = $('#ieBl'), r = $('#ieR'); if (bl) bl.value = '0'; if (r) r.value = '0';
        fx = fy = 1; paint();
      };
      const ieAi = $('#ieAiGo');
      if (ieAi) ieAi.onclick = async function () {
        if (!img) { say('#ieMsg', 'افتح صورة الأول.'); return; }
        const ins = String(val('#ieAiT') || '').trim();
        if (!ins) { say('#ieMsg', 'اكتب التعديل المطلوب.'); return; }
        ieAi.disabled = true;
        say('#ieMsg', 'بيعدّل بالـAI… (التعديل بياخد من ثانية لعشر)');
        try {
          // الموديل بيقص أي صورة أكبر من 512، فبنصغّرها هنا الأول عشان الناتج يطلع صح
          const t = document.createElement('canvas');
          const sc = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
          t.width = Math.max(1, Math.round(img.naturalWidth * sc));
          t.height = Math.max(1, Math.round(img.naturalHeight * sc));
          t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/image') : '/api/image', {
            method: 'POST', headers: h,
            body: JSON.stringify({ prompt: ins, image: t.toDataURL('image/jpeg', 0.9) })
          });
          const j = await r.json().catch(function () { return null; });
          if (!j || !j.data) { say('#ieMsg', 'مش قادر أعدّل دلوقتي: ' + ((j && j.error) || ('HTTP ' + r.status))); ieAi.disabled = false; return; }
          const nimg = new Image();
          nimg.onload = function () {
            img = nimg; fx = 1; fy = 1;
            const rr = $('#ieR'); if (rr) rr.value = '0';
            paint();
            say('#ieMsg', 'التعديل اتعمل بالـAI (' + (j.provider || 'cloudflare') + '). تقدر تنزّل PNG.');
            ieAi.disabled = false;
          };
          nimg.onerror = function () { say('#ieMsg', 'وصلت صورة بس مش قادر أقراها — جرّب تاني.'); ieAi.disabled = false; };
          nimg.src = j.data;
        } catch (e) {
          say('#ieMsg', 'مش قادر أعدّل دلوقتي — جرّب تاني بعد شوية.');
          ieAi.disabled = false;
        }
      };
      $('#ieDl').onclick = function () {
        if (!img) { say('#ieMsg', 'افتح صورة الأول.'); return; }
        canvas.toBlob(function (b) { dl('edited.png', b); say('#ieMsg', 'اتنزلت.'); });
      };
    }
  });

  function hex2rgb(h) { const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0]; }
  function rgb2hex(r, g, b) { const f = (n) => ('0' + Math.max(0, Math.min(255, Math.round(n))).toString(16)).slice(-2); return '#' + f(r) + f(g) + f(b); }
  function hsl2hex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgb2hex(f(0) * 255, f(8) * 255, f(4) * 255);
  }
  function lum(hex) { const c = hex2rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function ratio(a, b) { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }

  reg('colorstudio', 'استوديو الألوان', '🎨', {
    body: function () {
      return '<div class="hint">اختر لون أساسي، والأداة بتطلعلك سلّم درجات كامل (50–900) وألوان متناسقة معاه، وبتفحص التباين مع الأبيض والأسود، وتصدّر كل ده CSS variables جاهزة.</div>' +
        '<div class="filerow" style="gap:8px;align-items:center"><input id="csBase" type="color" value="#7c5cff" style="width:64px;height:40px;border:0;background:none" /><input id="csHex" style="' + INP + ';max-width:140px;' + MONO + '" value="#7c5cff" /></div>' +
        '<div class="pbox"><b>سلّم الدرجات</b><div id="csScale" style="display:flex;border-radius:10px;overflow:hidden"></div></div>' +
        '<div class="pbox"><b>ألوان متناسقة</b><div id="csHarm"></div></div>' +
        '<div class="pbox"><b>فحص التباين</b><div id="csContrast" class="hint"></div></div>' +
        '<div class="filerow"><button type="button" id="csCss" class="genbtn">📋 انسخ CSS</button><button type="button" id="csDl" class="ghost">⬇ نزّل الملف</button></div>' +
        '<div id="csMsg" class="hint"></div>';
    },
    bind: function () {
      const scale = $('#csScale');
      if (!scale) return;
      let css = '';
      const paint = function () {
        let hex = val('#csHex').trim();
        if (!/^#[0-9a-f]{6}$/i.test(hex)) hex = '#7c5cff';
        const base = $('#csBase'); if (base) base.value = hex;
        const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
        const rgb = hex2rgb(hex);
        const max = Math.max(rgb[0], rgb[1], rgb[2]) / 255, min = Math.min(rgb[0], rgb[1], rgb[2]) / 255;
        let l = (max + min) / 2, s = 0, h = 0;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          h = max === rgb[0] / 255 ? ((rgb[1] - rgb[2]) / 255 / d + (rgb[1] < rgb[2] ? 6 : 0))
            : max === rgb[1] / 255 ? ((rgb[2] - rgb[0]) / 255 / d + 2)
              : ((rgb[0] - rgb[1]) / 255 / d + 4);
          h *= 60;
        }
        s = Math.round(s * 100); l = Math.round(l * 100);
        const tone = { 50: 96, 100: 92, 200: 84, 300: 72, 400: 60, 500: l, 600: Math.max(10, l - 12), 700: Math.max(8, l - 22), 800: Math.max(6, l - 32), 900: Math.max(4, l - 42) };
        scale.innerHTML = steps.map(function (k) {
          const c = hsl2hex(h, s, tone[k]);
          return '<div style="flex:1;height:52px;background:' + c + ';display:flex;align-items:flex-end;justify-content:center;font-size:9px;color:' + (lum(c) > 0.4 ? '#111' : '#fff') + '">' + k + '</div>';
        }).join('');
        css = ':root {\n' + steps.map(function (k) { return '  --brand-' + k + ': ' + hsl2hex(h, s, tone[k]) + ';'; }).join('\n') + '\n}';
        const harm = $('#csHarm');
        if (harm) {
          const pairs = [['الأصلي', hex], ['مكمّل', hsl2hex((h + 180) % 360, s, l)], ['مجاور 1', hsl2hex((h + 30) % 360, s, l)], ['مجاور 2', hsl2hex((h + 330) % 360, s, l)], ['ثلاثي', hsl2hex((h + 120) % 360, s, l)], ['فاتح جدًا', hsl2hex(h, Math.max(20, s - 20), Math.min(94, l + 30))]];
          harm.innerHTML = pairs.map(function (p) {
            return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="width:28px;height:28px;border-radius:8px;background:' + p[1] + ';border:1px solid rgba(255,255,255,.2)"></span><b style="' + MONO + '">' + p[1] + '</b><span class="hint">' + p[0] + '</span></div>';
          }).join('');
        }
        const ct = $('#csContrast');
        if (ct) {
          const w = ratio(hex, '#ffffff'), b = ratio(hex, '#000000');
          ct.innerHTML = 'مع الأبيض: <b>' + w.toFixed(2) + ':1</b> ' + (w >= 4.5 ? '✅ مقروء' : w >= 3 ? '⚠️ كبير بس' : '❌ ضعيف') +
            '<br>مع الأسود: <b>' + b.toFixed(2) + ':1</b> ' + (b >= 4.5 ? '✅ مقروء' : b >= 3 ? '⚠️ كبير بس' : '❌ ضعيف');
        }
      };
      const b = $('#csBase'); if (b) b.oninput = function () { const h = $('#csHex'); if (h) h.value = b.value; paint(); };
      const hx = $('#csHex'); if (hx) hx.oninput = paint;
      paint();
      $('#csCss').onclick = async function () { say('#csMsg', (await copy(css)) ? 'اتنسخت CSS variables.' : 'مش قادر أنسخ.'); };
      $('#csDl').onclick = function () { dl('colors.css', css, 'text/css;charset=utf-8'); };
    }
  });

  reg('svgdesign', 'مصمم SVG', '◇', {
    body: function () {
      return '<div class="hint">ضيف أشكال (مستطيل · دايرة · خط · نص) وغيّر مكانها ولونها، وشوف الرسم بيتحدّث، ونزّله SVG.</div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<select id="svT" style="' + INP + ';max-width:120px"><option value="rect">مستطيل</option><option value="circle">دايرة</option><option value="line">خط</option><option value="text">نص</option></select>' +
        '<input id="svX" type="number" value="60" style="' + INP + ';max-width:80px" title="x" />' +
        '<input id="svY" type="number" value="60" style="' + INP + ';max-width:80px" title="y" />' +
        '<input id="svW" type="number" value="120" style="' + INP + ';max-width:80px" title="عرض" />' +
        '<input id="svH" type="number" value="80" style="' + INP + ';max-width:80px" title="ارتفاع" />' +
        '<input id="svC" type="color" value="#7c5cff" style="width:52px;height:36px;border:0;background:none" />' +
        '<input id="svTx" style="' + INP + ';max-width:120px" placeholder="النص" />' +
        '</div>' +
        '<div class="filerow"><button type="button" id="svAdd" class="genbtn">＋ ضيف</button><button type="button" id="svUndo" class="ghost">↶ امسح الأخير</button><button type="button" id="svClear" class="ghost">امسح الكل</button><button type="button" id="svDl" class="ghost">⬇ SVG</button></div>' +
        '<div class="pbox"><b>الرسم</b><div id="svWrap" style="background:rgba(255,255,255,.03);border-radius:12px;overflow:auto"></div></div>' +
        '<div id="svMsg" class="hint"></div>';
    },
    bind: function () {
      const wrap = $('#svWrap');
      if (!wrap) return;
      let shapes = [];
      const build = function () {
        const inner = shapes.map(function (s) {
          if (s.t === 'rect') return '<rect x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.h + '" rx="10" fill="' + s.c + '"/>';
          if (s.t === 'circle') return '<circle cx="' + s.x + '" cy="' + s.y + '" r="' + Math.max(4, s.w / 2) + '" fill="' + s.c + '"/>';
          if (s.t === 'line') return '<line x1="' + s.x + '" y1="' + s.y + '" x2="' + (s.x + s.w) + '" y2="' + (s.y + s.h) + '" stroke="' + s.c + '" stroke-width="4" stroke-linecap="round"/>';
          return '<text x="' + s.x + '" y="' + s.y + '" fill="' + s.c + '" font-size="' + Math.max(10, s.h) + '" font-family="Tahoma, sans-serif">' + esc(s.tx || 'نص') + '</text>';
        }).join('');
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 300" width="100%" height="300">' + inner + '</svg>';
      };
      const paint = function () { wrap.innerHTML = build(); };
      $('#svAdd').onclick = function () {
        shapes.push({ t: val('#svT'), x: Number(val('#svX')) || 0, y: Number(val('#svY')) || 0, w: Number(val('#svW')) || 40, h: Number(val('#svH')) || 40, c: val('#svC'), tx: val('#svTx') });
        paint(); say('#svMsg', 'الشكل اتضاف. عندك ' + shapes.length + '.');
      };
      $('#svUndo').onclick = function () { shapes.pop(); paint(); };
      $('#svClear').onclick = function () { shapes = []; paint(); say('#svMsg', 'اتمسح الكل.'); };
      $('#svDl').onclick = function () {
        if (!shapes.length) { say('#svMsg', 'ضيف شكل الأول.'); return; }
        dl('design.svg', build(), 'image/svg+xml');
      };
      paint();
    }
  });

  window.__tools60h = ['logostudio', 'imageeditor', 'colorstudio', 'svgdesign'];
})();
