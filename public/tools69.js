// أدوات التصميم والإبداع (2/2): صانع الملصقات، الصور المصغرة، استوديو الخطوط، إزالة الخلفيات.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  const dl = (name, data) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace;direction:ltr;text-align:left';
  function wrapText(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let line = '';
    words.forEach(function (w) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; }
      else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }

  reg('poster', 'صانع الملصقات', '📄', {
    body: function () {
      return '<div class="hint">ملصق بمقاس جاهز (ستوري · مربع · A4) بعنوان ووصف. الخلفية إما تدرج لوني تختاره، أو «خلفية بالـAI» بتتولّد من العنوان. وتنزّله صورة PNG جاهزة للنشر.</div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<select id="poSize" style="' + INP + ';max-width:170px"><option value="1080x1920">ستوري &#x200E;1080×1920&#x200E;</option><option value="1080x1080">مربع &#x200E;1080×1080&#x200E;</option><option value="1240x1754">A4 &#x200E;1240×1754&#x200E;</option></select>' +
        '</div>' +
        '<div class="pbox"><b>العنوان</b><input id="poT" style="' + INP + '" value="ورشة التصميم" /></div>' +
        '<div class="pbox"><b>الوصف</b><textarea id="poS" rows="2" style="' + INP + '">السبت ٧ مساءً · أونلاين</textarea></div>' +
        '<div class="pbox"><b>سطر تحت</b><input id="poF" style="' + INP + '" value="منصتي" /></div>' +
        '<div class="filerow" style="gap:6px">' +
        '<label class="hint">لون 1<input id="poC1" type="color" value="#7c5cff" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">لون 2<input id="poC2" type="color" value="#2563eb" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">حجم العنوان<input id="poFS" type="range" min="40" max="140" value="90" style="width:100%" /></label>' +
        '</div>' +
        '<div class="filerow"><button type="button" id="poGo" class="genbtn">↻ ارسم</button><button type="button" id="poAI" class="ghost">خلفية بالـAI</button><button type="button" id="poDl" class="ghost">⬇ نزّل PNG</button></div>' +
        '<div class="pbox"><b>المعاينة</b><div id="poWrap" style="text-align:center"></div></div>' +
        '<div id="poMsg" class="hint"></div>';
    },
    bind: function () {
      const wrap = $('#poWrap');
      if (!wrap) return;
      const canvas = document.createElement('canvas');
      // خلفية مولّدة بالـAI (اختياري): لو موجودة بترسم «تغطية» كاملة ورا النص مع تعتيم
      // عشان العنوان يفضل مقروء. لو مفيش، بترجع للتدرج اللوني العادي.
      let aiBg = null;
      const draw = function () {
        const size = val('#poSize').split('x');
        const W = Number(size[0]) || 1080, H = Number(size[1]) || 1920;
        canvas.width = W; canvas.height = H;
        const c = canvas.getContext('2d');
        if (aiBg && aiBg.width) {
          const sc = Math.max(W / aiBg.width, H / aiBg.height);
          const dw = aiBg.width * sc, dh = aiBg.height * sc;
          c.drawImage(aiBg, (W - dw) / 2, (H - dh) / 2, dw, dh);
          c.fillStyle = 'rgba(0,0,0,.52)';
          c.fillRect(0, 0, W, H);
        } else {
          const g = c.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, val('#poC1'));
          g.addColorStop(1, val('#poC2'));
          c.fillStyle = g;
          c.fillRect(0, 0, W, H);
        }
        c.fillStyle = 'rgba(255,255,255,.08)';
        c.beginPath(); c.arc(W * 0.85, H * 0.12, W * 0.28, 0, Math.PI * 2); c.fill();
        const fs = Number(val('#poFS')) || 90;
        c.textAlign = 'center';
        c.fillStyle = '#fff';
        c.font = '700 ' + fs + 'px Tahoma, sans-serif';
        let y = H * 0.42;
        wrapText(c, val('#poT'), W * 0.8).forEach(function (l) { c.fillText(l, W / 2, y); y += fs * 1.15; });
        c.font = '400 ' + Math.round(fs * 0.42) + 'px Tahoma, sans-serif';
        c.globalAlpha = 0.92;
        wrapText(c, val('#poS'), W * 0.8).forEach(function (l) { c.fillText(l, W / 2, y + fs * 0.5); y += fs * 0.6; });
        c.globalAlpha = 1;
        c.font = '600 ' + Math.round(fs * 0.32) + 'px Tahoma, sans-serif';
        c.fillStyle = 'rgba(255,255,255,.8)';
        c.fillText(val('#poF'), W / 2, H * 0.9);
        wrap.innerHTML = '';
        canvas.style.cssText = 'max-width:100%;height:auto;border-radius:14px';
        wrap.appendChild(canvas);
        say('#poMsg', 'المقاس ‎' + W + '×' + H + '‎.');
      };
      ['#poT', '#poS', '#poF', '#poC1', '#poC2', '#poFS', '#poSize'].forEach(function (s) { const e = $(s); if (e) { e.oninput = draw; e.onchange = draw; } });
      $('#poGo').onclick = function () { aiBg = null; draw(); say('#poMsg', 'رجعت للخلفية المتدرجة.'); };
      const poAi = $('#poAI');
      if (poAi) poAi.onclick = async function () {
        const t = String(val('#poT') || '').trim();
        if (!t) { say('#poMsg', 'اكتب عنوان الأول — هو اللي بيتبني عليه وصف الخلفية.'); return; }
        poAi.disabled = true;
        say('#poMsg', 'بيولّد خلفية بالـAI…');
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/image') : '/api/image', {
            method: 'POST', headers: h,
            body: JSON.stringify({ prompt: 'abstract blurred background texture for a social media poster about ' + t + ', no text, no letters, no words, no logo, empty space in the middle, soft cinematic lighting' })
          });
          const j = await r.json().catch(function () { return null; });
          if (!j || !j.data) { say('#poMsg', 'مش قادر أولّد دلوقتي: ' + ((j && j.error) || ('HTTP ' + r.status))); poAi.disabled = false; return; }
          const img = new Image();
          img.onload = function () { aiBg = img; draw(); say('#poMsg', 'الخلفية اتولّدت بالـAI (' + (j.provider || 'cloudflare') + ') والنص فوقها. تقدر تنزّلها PNG.'); poAi.disabled = false; };
          img.onerror = function () { say('#poMsg', 'الصورة وصلت بس مش قادر أقراها — جرّب تاني.'); poAi.disabled = false; };
          img.src = j.data;
        } catch (e) {
          say('#poMsg', 'مش قادر أولّد دلوقتي — جرّب تاني بعد شوية.');
          poAi.disabled = false;
        }
      };
      $('#poDl').onclick = function () { canvas.toBlob(function (b) { dl('poster.png', b); }); };
      draw();
    }
  });

  reg('thumbnail', 'صانع الصور المصغرة', '🎬', {
    body: function () {
      return '<div class="hint">صورة مصغرة ‎1280×720‎ (مقاس يوتيوب) بعنوان كبير وشارة صغيرة الخلفية تدرج لوني أو «خلفية بالـAI»، وتنزّلها PNG.</div>' +
        '<div class="pbox"><b>العنوان</b><input id="thT" style="' + INP + '" value="اعمل موقع في 10 دقايق" /></div>' +
        '<div class="pbox"><b>الشارة (اختياري)</b><input id="thB" style="' + INP + '" value="شرح عملي" /></div>' +
        '<div class="filerow" style="gap:6px">' +
        '<label class="hint">لون 1<input id="thC1" type="color" value="#111827" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">لون 2<input id="thC2" type="color" value="#7c3aed" style="display:block;width:52px;height:34px;border:0;background:none" /></label>' +
        '<label class="hint">حجم الخط<input id="thFS" type="range" min="48" max="120" value="80" style="width:100%" /></label>' +
        '</div>' +
        '<div class="filerow"><button type="button" id="thGo" class="genbtn">↻ ارسم</button><button type="button" id="thAI" class="ghost">خلفية بالـAI</button><button type="button" id="thDl" class="ghost">⬇ نزّل PNG</button></div>' +
        '<div class="pbox"><b>المعاينة</b><div id="thWrap" style="text-align:center"></div></div>' +
        '<div id="thMsg" class="hint"></div>';
    },
    bind: function () {
      const wrap = $('#thWrap');
      if (!wrap) return;
      const canvas = document.createElement('canvas');
      // نفس فكرة الملصقات: خلفية مولّدة بالـAI (اختياري) بتترسم «تغطية» مع تعتيم،
      // ولو مفيش بترجع للتدرج. التنزيل PNG زي ما هو.
      let aiBg = null;
      const draw = function () {
        const W = 1280, H = 720;
        canvas.width = W; canvas.height = H;
        const c = canvas.getContext('2d');
        if (aiBg && aiBg.width) {
          const sc = Math.max(W / aiBg.width, H / aiBg.height);
          const dw = aiBg.width * sc, dh = aiBg.height * sc;
          c.drawImage(aiBg, (W - dw) / 2, (H - dh) / 2, dw, dh);
          c.fillStyle = 'rgba(0,0,0,.45)';
          c.fillRect(0, 0, W, H);
        } else {
          const g = c.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, val('#thC1'));
          g.addColorStop(1, val('#thC2'));
          c.fillStyle = g; c.fillRect(0, 0, W, H);
        }
        const fs = Number(val('#thFS')) || 80;
        c.textAlign = 'right';
        c.font = '700 ' + fs + 'px Tahoma, sans-serif';
        c.lineWidth = Math.max(4, fs / 12);
        c.strokeStyle = 'rgba(0,0,0,.45)';
        c.fillStyle = '#fff';
        let y = H * 0.42;
        wrapText(c, val('#thT'), W * 0.62).slice(0, 3).forEach(function (l) { c.strokeText(l, W - 80, y); c.fillText(l, W - 80, y); y += fs * 1.12; });
        const badge = val('#thB').trim();
        if (badge) {
          c.font = '700 34px Tahoma, sans-serif';
          const bw = c.measureText(badge).width + 44;
          c.fillStyle = 'rgba(255,255,255,.92)';
          c.beginPath();
          if (c.roundRect) { c.roundRect(W - 80 - bw, 70, bw, 62, 16); } else { c.rect(W - 80 - bw, 70, bw, 62); }
          c.fill();
          c.fillStyle = '#1f1b3a';
          c.fillText(badge, W - 102, 112);
        }
        wrap.innerHTML = '';
        canvas.style.cssText = 'max-width:100%;height:auto;border-radius:12px';
        wrap.appendChild(canvas);
        say('#thMsg', 'المقاس ‎1280×720‎.');
      };
      ['#thT', '#thB', '#thC1', '#thC2', '#thFS'].forEach(function (s) { const e = $(s); if (e) { e.oninput = draw; e.onchange = draw; } });
      $('#thGo').onclick = function () { aiBg = null; draw(); say('#thMsg', 'رجعت للخلفية المتدرجة.'); };
      const thAi = $('#thAI');
      if (thAi) thAi.onclick = async function () {
        const t = String(val('#thT') || '').trim();
        if (!t) { say('#thMsg', 'اكتب عنوان الأول — هو اللي بيتبني عليه وصف الخلفية.'); return; }
        thAi.disabled = true;
        say('#thMsg', 'بيولّد خلفية بالـAI…');
        try {
          const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
          const r = await fetch(window.apiUrl ? window.apiUrl('/api/image') : '/api/image', {
            method: 'POST', headers: h,
            body: JSON.stringify({ prompt: 'abstract blurred background for a youtube thumbnail about ' + t + ', no text, no letters, no words, no logo, empty space on the right, cinematic lighting' })
          });
          const j = await r.json().catch(function () { return null; });
          if (!j || !j.data) { say('#thMsg', 'مش قادر أولّد دلوقتي: ' + ((j && j.error) || ('HTTP ' + r.status))); thAi.disabled = false; return; }
          const img = new Image();
          img.onload = function () { aiBg = img; draw(); say('#thMsg', 'الخلفية اتولّدت بالـAI (' + (j.provider || 'cloudflare') + ') والنص فوقها. تقدر تنزّلها PNG.'); thAi.disabled = false; };
          img.onerror = function () { say('#thMsg', 'الصورة وصلت بس مش قادر أقراها — جرّب تاني.'); thAi.disabled = false; };
          img.src = j.data;
        } catch (e) {
          say('#thMsg', 'مش قادر أولّد دلوقتي — جرّب تاني بعد شوية.');
          thAi.disabled = false;
        }
      };
      $('#thDl').onclick = function () { canvas.toBlob(function (b) { dl('thumbnail.png', b); }); };
      draw();
    }
  });

  reg('typography', 'استوديو الخطوط', '🔤', {
    body: function () {
      return '<div class="hint">جرّب تنسيق نص: خط العنوان وخط المتن، المقاس الأساسي، وارتفاع السطر، وشوف سلم المقاسات بيتحسب إزاي، وانسخه CSS جاهز.</div>' +
        '<div class="filerow" style="gap:6px;flex-wrap:wrap">' +
        '<select id="tyH" style="' + INP + ';max-width:170px"><option value="Tahoma, sans-serif">Tahoma</option><option value="Georgia, serif">Georgia</option><option value="system-ui, sans-serif">System UI</option><option value="Courier New, monospace">Courier</option></select>' +
        '<select id="tyB" style="' + INP + ';max-width:170px"><option value="Tahoma, sans-serif">Tahoma</option><option value="Georgia, serif">Georgia</option><option value="system-ui, sans-serif">System UI</option><option value="Courier New, monospace">Courier</option></select>' +
        '</div>' +
        '<div class="pbox"><b>المقاس الأساسي <span id="tyVal">16</span>px</b><input id="tyS" type="range" min="12" max="24" value="16" style="width:100%" />' +
        '<b style="display:block;margin-top:8px">ارتفاع السطر <span id="tyLhVal">1.6</span></b><input id="tyLh" type="range" min="10" max="24" value="16" style="width:100%" /></div>' +
        '<div class="pbox"><b>النص</b><textarea id="tyT" rows="3" style="' + INP + '">العنوان الرئيسي للنص، وبعده فقرة صغيرة توضّح الفكرة في سطرين.</textarea></div>' +
        '<div class="pbox"><b>المعاينة</b><div id="tyOut" style="padding:12px;border-radius:12px;background:rgba(255,255,255,.04)"></div></div>' +
        '<div class="filerow"><button type="button" id="tyCopy" class="genbtn">📋 انسخ CSS</button></div>' +
        '<div id="tyMsg" class="hint"></div>';
    },
    bind: function () {
      const out = $('#tyOut');
      if (!out) return;
      let css = '';
      const paint = function () {
        const base = Number(val('#tyS')) || 16;
        const lh = (Number(val('#tyLh')) || 16) / 10;
        const hf = val('#tyH'), bf = val('#tyB');
        say('#tyVal', String(base));
        say('#tyLhVal', lh.toFixed(1));
        const scale = [Math.round(base * 2.2), Math.round(base * 1.6), Math.round(base * 1.3), base, Math.round(base * 0.85)];
        out.innerHTML = '<div style="font-family:' + hf + ';font-size:' + scale[0] + 'px;font-weight:700;margin-bottom:6px">عنوان كبير</div>' +
          '<div style="font-family:' + hf + ';font-size:' + scale[1] + 'px;font-weight:700;margin-bottom:6px">عنوان فرعي</div>' +
          '<div style="font-family:' + bf + ';font-size:' + scale[3] + 'px;line-height:' + lh + '">' + esc(val('#tyT')) + '</div>' +
          '<div style="font-family:' + bf + ';font-size:' + scale[4] + 'px;opacity:.75;margin-top:6px">نص صغير للتفاصيل</div>';
        css = ':root {\n  --font-heading: ' + hf + ';\n  --font-body: ' + bf + ';\n  --text-xs: ' + scale[4] + 'px;\n  --text-base: ' + scale[3] + 'px;\n  --text-lg: ' + scale[2] + 'px;\n  --text-xl: ' + scale[1] + 'px;\n  --text-2xl: ' + scale[0] + 'px;\n  --line-height: ' + lh.toFixed(1) + ';\n}';
      };
      ['#tyH', '#tyB', '#tyS', '#tyLh', '#tyT'].forEach(function (s) { const e = $(s); if (e) { e.oninput = paint; e.onchange = paint; } });
      paint();
      $('#tyCopy').onclick = async function () { say('#tyMsg', (await copy(css)) ? 'اتنسخت إعدادات الخطوط.' : 'مش قادر أنسخ.'); };
    }
  });

  reg('bgremove', 'إزالة الخلفيات', '✂', {
    body: function () {
      return '<div class="hint">بتشيل الخلفية اللي لونها واحد (زي خلفية بيضاء أو سادة) بمقارنة لون أطراف الصورة. بتنجح مع الخلفيات السادة، ومش بتشتغل زي الذكاء الاصطناعي مع الصور المعقّدة — وده مكتوب بصراحة.</div>' +
        '<div class="pbox"><b>الصورة</b><input id="bgFile" type="file" accept="image/*" style="' + INP + '" /></div>' +
        '<div class="pbox"><label class="hint">حساسية الإزالة <span id="bgTolV">40</span><input id="bgTol" type="range" min="5" max="120" value="40" style="width:100%" /></label></div>' +
        '<div class="filerow"><button type="button" id="bgGo" class="genbtn">✂ شيل الخلفية</button><button type="button" id="bgDl" class="ghost">⬇ نزّل PNG</button></div>' +
        '<div class="pbox"><b>النتيجة</b><div id="bgWrap" style="text-align:center;background:repeating-conic-gradient(#2a2740 0% 25%, #221f36 0% 50%) 50% / 20px 20px;border-radius:12px;padding:8px"><span class="hint">افتح صورة الأول.</span></div></div>' +
        '<div id="bgMsg" class="hint"></div>';
    },
    bind: function () {
      const file = $('#bgFile');
      if (!file) return;
      const canvas = document.createElement('canvas');
      let img = null;
      const run = function () {
        if (!img) { say('#bgMsg', 'افتح صورة الأول.'); return; }
        const W = img.naturalWidth, H = img.naturalHeight;
        canvas.width = W; canvas.height = H;
        const c = canvas.getContext('2d');
        c.clearRect(0, 0, W, H);
        c.drawImage(img, 0, 0);
        const data = c.getImageData(0, 0, W, H);
        const px = data.data;
        const pick = function (x, y) { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
        const corners = [pick(0, 0), pick(W - 1, 0), pick(0, H - 1), pick(W - 1, H - 1)];
        const bg = [0, 1, 2].map(function (k) { return Math.round(corners.reduce(function (a, p) { return a + p[k]; }, 0) / 4); });
        const tol = Number(val('#bgTol')) || 40;
        let removed = 0;
        for (let i = 0; i < px.length; i += 4) {
          const d = Math.sqrt(Math.pow(px[i] - bg[0], 2) + Math.pow(px[i + 1] - bg[1], 2) + Math.pow(px[i + 2] - bg[2], 2));
          if (d <= tol) { px[i + 3] = 0; removed++; }
        }
        c.putImageData(data, 0, 0);
        const wrap = $('#bgWrap');
        if (wrap) {
          wrap.innerHTML = '';
          canvas.style.cssText = 'max-width:100%;height:auto;border-radius:10px';
          wrap.appendChild(canvas);
        }
        say('#bgMsg', 'اتشال ' + Math.round((removed / (W * H)) * 100) + '% من البكسلات. لون الخلفية اللي اتقاس: rgb(' + bg.join(', ') + ').');
      };
      file.onchange = function () {
        const f = file.files && file.files[0];
        if (!f) return;
        img = new Image();
        img.onload = run;
        img.onerror = function () { say('#bgMsg', 'الملف مش صورة مقروءة.'); };
        img.src = URL.createObjectURL(f);
      };
      const tol = $('#bgTol');
      if (tol) tol.oninput = function () { say('#bgTolV', tol.value); };
      $('#bgGo').onclick = run;
      $('#bgDl').onclick = function () {
        if (!img) { say('#bgMsg', 'افتح صورة الأول.'); return; }
        canvas.toBlob(function (b) { dl('no-bg.png', b); });
      };
    }
  });

  window.__tools60i = ['poster', 'thumbnail', 'typography', 'bgremove'];
})();
