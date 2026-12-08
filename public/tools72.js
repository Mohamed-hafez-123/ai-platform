// أدوات الصوت والفيديو: مسجل الصوت، النص لصوت، مولّد SRT (الجزء الأول).
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const dl = (name, data, type) => {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  const INP = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:13px';
  const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  // ── مسجل الصوت ───────────────────────────────────────────────────────────
  reg('voicerec', 'مسجل الصوت', '🎙', {
    body: function () {
      return '<div class="hint">تسجيل من ميكروفون الجهاز، بمؤقّت، وتشغيل ونزول الملف. التسجيل بيتم جوه المتصفح — مفيش صوت بيترفع لأي سيرفر.</div>' +
        '<div class="filerow" style="gap:8px;align-items:center">' +
        '<button type="button" id="vrRec" class="genbtn" style="flex:1;min-width:0">● ابدأ التسجيل</button>' +
        '<button type="button" id="vrStop" class="ghost" style="flex:0 0 auto;width:auto">■ وقف</button>' +
        '<span id="vrTime" class="hint" style="flex:0 0 auto;font-variant-numeric:tabular-nums">00:00</span></div>' +
        '<div class="pbox"><b>التسجيلات</b><div id="vrList" class="hint">لسه مفيش تسجيلات.</div></div>' +
        '<div id="vrMsg" class="hint"></div>';
    },
    bind: function () {
      const btn = $('#vrRec');
      if (!btn) return;
      const stop = $('#vrStop');
      let rec = null, chunks = [], timer = null, t0 = 0, stream = null;
      let takes = [];
      const paint = function () {
        const l = $('#vrList');
        if (!l) return;
        if (!takes.length) { l.textContent = 'لسه مفيش تسجيلات.'; return; }
        l.innerHTML = takes.map(function (k, i) {
          return '<div style="margin:8px 0;padding:8px;border-radius:12px;background:rgba(255,255,255,.04)">' +
            '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px"><b>تسجيل ' + (i + 1) + '</b>' +
            '<span class="hint">' + mmss(k.dur) + ' · ' + Math.max(1, Math.round(k.size / 1024)) + ' ك.ب</span></div>' +
            '<audio controls preload="metadata" src="' + k.url + '" style="width:100%;height:34px"></audio>' +
            '<div class="filerow" style="gap:6px;margin-top:6px"><button type="button" class="ghost" data-vdl="' + i + '">⬇ نزّل</button>' +
            '<button type="button" class="ghost" data-vdel="' + i + '">✕ امسح</button></div></div>';
        }).join('');
        l.querySelectorAll('[data-vdl]').forEach(function (b) {
          b.onclick = function () {
            const k = takes[Number(b.getAttribute('data-vdl'))];
            const a = document.createElement('a'); a.href = k.url;
            a.download = 'تسجيل-' + (Number(b.getAttribute('data-vdl')) + 1) + (k.ext || '.webm');
            document.body.append(a); a.click(); setTimeout(function () { a.remove(); }, 1000);
          };
        });
        l.querySelectorAll('[data-vdel]').forEach(function (b) {
          b.onclick = function () { takes.splice(Number(b.getAttribute('data-vdel')), 1); paint(); };
        });
      };
      const tick = function () { say('#vrTime', mmss((Date.now() - t0) / 1000)); };
      btn.onclick = async function () {
        if (rec) return;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          say('#vrMsg', 'المتصفح ده مش بيدعم التسجيل (محتاج Chrome أو Safari حديث).');
          return;
        }
        say('#vrMsg', '');
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (e) {
          say('#vrMsg', 'مقدرتش أوصل للميكروفون — اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح.');
          return;
        }
        let mime = '';
        ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].forEach(function (m) {
          if (!mime && window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime = m;
        });
        try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
        catch (e) { say('#vrMsg', 'المتصفح مش قادر يسجّل بصيغة مدعومة.'); rec = null; return; }
        chunks = [];
        t0 = Date.now();
        const r = rec;
        r.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        r.onstop = function () {
          const dur = (Date.now() - t0) / 1000;
          const type = r.mimeType || 'audio/webm';
          const blob = new Blob(chunks, { type: type });
          takes.push({ url: URL.createObjectURL(blob), size: blob.size, dur: dur, ext: /mp4/.test(type) ? '.m4a' : '.webm' });
          paint();
          say('#vrMsg', 'تم التسجيل (' + mmss(dur) + ').');
          if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
          stream = null;
        };
        r.start();
        timer = setInterval(tick, 250);
        btn.disabled = true;
        btn.textContent = '● بيسجّل…';
        say('#vrMsg', '');
      };
      stop.onclick = function () {
        if (!rec) { say('#vrMsg', 'مفيش تسجيل شغال دلوقتي.'); return; }
        clearInterval(timer);
        timer = null;
        const cur = rec;
        rec = null;
        try { cur.stop(); } catch (e) {}
        btn.disabled = false;
        btn.textContent = '● ابدأ التسجيل';
        say('#vrTime', '00:00');
      };
    }
  });

  // ── النص لصوت ────────────────────────────────────────────────────────────
  reg('tts', 'النص لصوت', '🔊', {
    body: function () {
      return '<div class="hint">اكتب نص واسمع نطقه بالعربي أو الإنجليزي. الصوت بيتولد على سيرفر المنصة (مجاني، بدون مفتاح) — ولو السيرفر مش متاح بيستخدم صوت المتصفح.</div>' +
        '<textarea id="tsText" rows="4" style="' + INP + '" placeholder="اكتب النص هنا…">أهلاً بيك في منصتي الذكية.</textarea>' +
        '<div class="filerow" style="gap:8px;margin-top:8px;align-items:center">' +
        '<select id="tsLang" style="' + INP + ';max-width:140px"><option value="ar">عربي</option><option value="en">إنجليزي</option><option value="fr">فرنسي</option><option value="es">إسباني</option><option value="de">ألماني</option></select>' +
        '<button type="button" id="tsPlay" class="genbtn" style="flex:1;min-width:0">▶ اسمَع</button>' +
        '<button type="button" id="tsStop" class="ghost" style="flex:0 0 auto;width:auto">■ وقف</button></div>' +
        // A real player in the page: the server audio is the source, and people need to see it and
        // scrub it. A detached new Audio() plays but leaves nothing on screen to prove it worked.
        '<audio id="tsAudio" controls preload="none" style="width:100%;margin-top:8px;display:none;color-scheme:dark;border-radius:12px"></audio>' +
        '<div class="pbox"><b>أجزاء الصوت</b><div id="tsParts" class="hint">لسه مفيش صوت.</div></div>' +
        '<div class="filerow"><button type="button" id="tsDl" class="ghost">⬇ نزّل الصوت</button></div>' +
        '<div id="tsMsg" class="hint"></div>';
    },
    bind: function () {
      const play = $('#tsPlay');
      if (!play) return;
      const CH = 190;
      const player = $('#tsAudio');
      let queue = [], idx = 0, parts = [], stopped = false;
      const chunk = function (t) {
        const out = [];
        String(t).split(/\n+/).forEach(function (line) {
          let s = line.trim();
          while (s.length > CH) {
            let cut = s.lastIndexOf(' ', CH);
            if (cut < 60) cut = CH;
            out.push(s.slice(0, cut));
            s = s.slice(cut).trim();
          }
          if (s) out.push(s);
        });
        return out;
      };
      const paint = function () {
        const p = $('#tsParts');
        if (!p) return;
        if (!parts.length) { p.textContent = 'لسه مفيش صوت.'; return; }
        p.innerHTML = parts.map(function (t, i) {
          return '<div class="hint" style="margin:4px 0">' + (i + 1) + '. ' + esc(t.slice(0, 60)) + (t.length > 60 ? '…' : '') + '</div>';
        }).join('');
      };
      const stopAll = function () {
        stopped = true;
        if (player) { try { player.pause(); } catch (e) {} }
        try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
        say('#tsMsg', '');
      };
      const speakBrowser = function (text, lang) {
        if (!window.speechSynthesis) { say('#tsMsg', 'مفيش صوت متاح في المتصفح ده — جرّب على اللايف بعد النشر.'); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang === 'ar' ? 'ar-EG' : lang;
        const v = (speechSynthesis.getVoices() || []).filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(u.lang.slice(0, 2)) === 0; })[0];
        if (v) u.voice = v;
        u.onend = function () { next(); };
        u.onerror = function () { next(); };
        speechSynthesis.speak(u);
      };
      const next = function () {
        if (stopped || idx >= queue.length) { say('#tsMsg', stopped ? '' : 'خلص الصوت.'); return; }
        const text = queue[idx++];
        const lang = val('#tsLang') || 'ar';
        const src = '/api/tts?t=' + encodeURIComponent(text) + '&lang=' + encodeURIComponent(lang);
        if (!player) { speakBrowser(text, lang); return; }
        let fell = false;
        player.onended = function () { next(); };
        player.onerror = function () {
          if (fell) { next(); return; }
          fell = true;
          say('#tsMsg', 'صوت السيرفر مش متاح دلوقتي — بيشتغل من المتصفح.');
          speakBrowser(text, lang);
        };
        player.style.display = 'block';
        player.src = src;
        const pr = player.play();
        if (pr && pr.catch) pr.catch(function () {
          if (fell) return;
          fell = true;
          say('#tsMsg', 'صوت السيرفر مش متاح دلوقتي — بيشتغل من المتصفح.');
          speakBrowser(text, lang);
        });
      };
      play.onclick = function () {
        const t = val('#tsText').trim();
        if (!t) { say('#tsMsg', 'اكتب نص الأول.'); return; }
        stopped = false;
        parts = chunk(t);
        queue = parts.slice();
        idx = 0;
        paint();
        say('#tsMsg', 'بيشتغل… (' + parts.length + ' جزء)');
        next();
      };
      $('#tsStop').onclick = stopAll;
      $('#tsDl').onclick = async function () {
        if (!parts.length) { say('#tsMsg', 'اسمَع النص الأول عشان يتولّد الصوت.'); return; }
        const lang = val('#tsLang') || 'ar';
        say('#tsMsg', 'بينزّل ' + parts.length + ' ملف…');
        for (let i = 0; i < parts.length; i++) {
          const src = '/api/tts?t=' + encodeURIComponent(parts[i]) + '&lang=' + encodeURIComponent(lang);
          try {
            const r = await fetch(src);
            if (!r.ok) throw new Error('bad');
            const b = await r.blob();
            if (!b.size) throw new Error('empty');
            dl('صوت-' + (i + 1) + '.mp3', b, 'audio/mpeg');
          } catch (e) {
            say('#tsMsg', 'النزول محتاج السيرفر — جرّب على اللايف بعد النشر.');
            return;
          }
          await new Promise(function (r) { setTimeout(r, 400); });
        }
        say('#tsMsg', 'تم نزول الصوت.');
      };
    }
  });

  // ── مولّد SRT ────────────────────────────────────────────────────────────
  const pad = (n, w) => String(n).padStart(w || 2, '0');
  const srtTime = (s) => { s = Math.max(0, s); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(Math.floor(s % 60)) + ',' + pad(Math.round((s - Math.floor(s)) * 1000), 3); };
  const vttTime = (s) => srtTime(s).replace(',', '.');
  const parseStart = (t) => {
    const p = String(t || '0:0:0').split(':').map(Number);
    while (p.length < 3) p.unshift(0);
    return (p[0] || 0) * 3600 + (p[1] || 0) * 60 + (p[2] || 0);
  };

  reg('subtitles', 'مولّد SRT', '💬', {
    body: function () {
      return '<div class="hint">حوّل نص لمقطع إلى ملف ترجمة SRT أو VTT، بمواعيد بتتحسب تلقائيًا من مدة كل سطر — وتقدر تعدّل مدة أي سطر.</div>' +
        '<textarea id="sbText" rows="5" style="' + INP + '" placeholder="كل سطر = ترجمة واحدة">أهلاً بيكم في الفيديو\nالنهارده هنتكلم عن الذكاء الاصطناعي\nخلينا نبدأ</textarea>' +
        '<div class="filerow" style="gap:6px;margin-top:8px;align-items:center;flex-wrap:wrap">' +
        '<input id="sbStart" style="' + INP + ';max-width:110px" value="0:00:00" title="وقت البداية" />' +
        '<input id="sbDur" type="number" min="0.4" step="0.1" value="2.5" style="' + INP + ';max-width:90px" title="مدة السطر بالثواني" />' +
        '<button type="button" id="sbGo" class="genbtn">↻ ولّد الترجمة</button></div>' +
        '<div class="hint">وقت البداية (س:د:ث) · مدة السطر بالثواني</div>' +
        '<div class="pbox"><b>الترجمة</b><div id="sbOut" class="hint">لسه مفيش ترجمة.</div></div>' +
        '<div class="filerow"><button type="button" id="sbSrt" class="ghost">⬇ SRT</button><button type="button" id="sbVtt" class="ghost">⬇ VTT</button></div>' +
        '<div id="sbMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#sbGo');
      if (!go) return;
      let cues = [];
      const build = function (fromRows) {
        const lines = String(val('#sbText')).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        let t = parseStart(val('#sbStart'));
        const dur = Math.max(0.4, Number(val('#sbDur')) || 2.5);
        cues = lines.map(function (l, i) {
          const row = fromRows && $('#sbOut') ? $('#sbOut').querySelector('[data-sbdur="' + i + '"]') : null;
          const d = row ? Math.max(0.4, Number(row.value) || dur) : dur;
          const c = { s: t, e: t + d, t: l };
          t += d;
          return c;
        });
      };
      const paint = function () {
        const o = $('#sbOut');
        if (!o) return;
        if (!cues.length) { o.textContent = 'لسه مفيش ترجمة.'; return; }
        o.innerHTML = cues.map(function (c, i) {
          return '<div style="margin:6px 0;padding:8px;border-radius:12px;background:rgba(255,255,255,.04)">' +
            '<div class="filerow" style="gap:6px;align-items:center"><b style="font-size:12px">' + (i + 1) + '</b>' +
            '<span class="hint" style="font-variant-numeric:tabular-nums">' + srtTime(c.s) + ' → ' + srtTime(c.e) + '</span>' +
            '<input data-sbdur="' + i + '" type="number" min="0.4" step="0.1" value="' + (Math.round((c.e - c.s) * 10) / 10) + '" style="' + INP + ';max-width:80px" /></div>' +
            '<div style="font-size:13px;margin-top:4px">' + esc(c.t) + '</div></div>';
        }).join('');
        o.querySelectorAll('[data-sbdur]').forEach(function (inp) {
          inp.onchange = function () { build(true); paint(); };
        });
      };
      go.onclick = function () {
        build(false);
        paint();
        say('#sbMsg', cues.length ? 'جاهزة: ' + cues.length + ' سطر.' : 'اكتب سطر واحد على الأقل.');
      };
      const toSrt = function () { return cues.map(function (c, i) { return (i + 1) + '\n' + srtTime(c.s) + ' --> ' + srtTime(c.e) + '\n' + c.t + '\n'; }).join('\n'); };
      const toVtt = function () { return 'WEBVTT\n\n' + cues.map(function (c) { return vttTime(c.s) + ' --> ' + vttTime(c.e) + '\n' + c.t + '\n'; }).join('\n'); };
      $('#sbSrt').onclick = function () {
        if (!cues.length) { say('#sbMsg', 'ولّد الترجمة الأول.'); return; }
        dl('subtitle.srt', toSrt()); say('#sbMsg', 'نزل ملف SRT.');
      };
      $('#sbVtt').onclick = function () {
        if (!cues.length) { say('#sbMsg', 'ولّد الترجمة الأول.'); return; }
        dl('subtitle.vtt', toVtt()); say('#sbMsg', 'نزل ملف VTT.');
      };
      build(false); paint();
    }
  });
})();
