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

  // ── النص لصوت ────────────────────────────────────────────────────────────
  reg('tts', 'النص لصوت', '🔊', {
    body: function () {
      return '<div class="hint">اكتب النص واسمعه بالعربي أو الإنجليزي. الصوت بيتولّد على سيرفر المنصة (مجاني، بدون مفتاح)، ولو السيرفر مش متاح بيشتغل بصوت المتصفح.</div>' +
        '<textarea id="tsText" rows="4" style="' + INP + '" placeholder="اكتب النص هنا…"></textarea>' +
        '<div class="filerow" style="gap:8px;margin-top:8px;align-items:center">' +
        '<select id="tsLang" style="' + INP + ';max-width:140px"><option value="ar">عربي</option><option value="en">إنجليزي</option><option value="fr">فرنسي</option><option value="es">إسباني</option><option value="de">ألماني</option></select>' +
        '<button type="button" id="tsPlay" class="genbtn" style="flex:1;min-width:0">اسمَع</button>' +
        '<button type="button" id="tsStop" class="ghost" style="flex:0 0 auto;width:auto"><svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" style="vertical-align:-1px"><rect x="2" y="2" width="8" height="8" rx="1.5" fill="#ff6b6b"/></svg> وقف</button></div>' +
        '<audio id="tsAudio" controls preload="none" style="width:100%;margin-top:8px;display:none;color-scheme:dark;border-radius:12px"></audio>' +
        '<div class="pbox"><b>أجزاء الصوت</b><div id="tsParts" class="hint">لسه مفيش صوت.</div></div>' +
        '<div class="filerow"><button type="button" id="tsDl" class="ghost">نزّل الصوت</button></div>' +
        '<div id="tsMsg" class="hint"></div>';
    },
    bind: function () {
      const play = $('#tsPlay');
      if (!play) return;
      const CH = 190;
      // One playback path only: the player in the page is the thing that makes the sound. A second
      // detached Audio() object would either double up or leave the visible player stuck at 0:00.
      const player = $('#tsAudio');
      let queue = [], idx = 0, parts = [], partsText = '', stopped = false, gen = 0;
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
      const stopAll = function (userHit) {
        const was = !!((player && !player.paused && !player.ended) || (window.speechSynthesis && speechSynthesis.speaking));
        gen++;
        stopped = true;
        if (player) { try { player.pause(); } catch (e) {} }
        try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
        // الزرار اللي مبيقولش حاجة لما مفيش صوت شغال بيبان كأنه مش شغال.
        say('#tsMsg', userHit ? (was ? 'وقفت الصوت.' : 'مفيش صوت شغال دلوقتي.') : '');
      };
      const speakBrowser = function (text, lang, myGen) {
        if (player) player.style.display = 'none';
        if (!window.speechSynthesis) { say('#tsMsg', 'مفيش صوت متاح في المتصفح ده — جرّب على اللايف بعد النشر.'); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang === 'ar' ? 'ar-EG' : lang;
        const v = (speechSynthesis.getVoices() || []).filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(u.lang.slice(0, 2)) === 0; })[0];
        if (v) u.voice = v;
        u.onend = function () { if (myGen === gen) next(); };
        u.onerror = function () { if (myGen === gen) next(); };
        speechSynthesis.speak(u);
      };
      const next = function () {
        if (stopped || idx >= queue.length) { say('#tsMsg', stopped ? '' : 'خلص الصوت.'); return; }
        const myGen = gen;
        const text = queue[idx++];
        const lang = val('#tsLang') || 'ar';
        const src = '/api/tts?t=' + encodeURIComponent(text) + '&lang=' + encodeURIComponent(lang);
        if (!player) { speakBrowser(text, lang, myGen); return; }
        let fell = false;
        const fallBack = function () {
          if (fell || myGen !== gen) return;
          fell = true;
          say('#tsMsg', 'صوت السيرفر مش متاح دلوقتي — بيشتغل بصوت المتصفح.');
          speakBrowser(text, lang, myGen);
        };
        player.onended = function () { if (myGen === gen) next(); };
        player.onerror = function () { fallBack(); };
        player.style.display = 'block';
        player.src = src;
        const pr = player.play();
        if (pr && pr.catch) pr.catch(fallBack);
      };
      play.onclick = function () {
        const t = val('#tsText').trim();
        if (!t) {
          gen++; stopped = true; queue = []; idx = 0; parts = []; partsText = '';
          if (player) { try { player.pause(); } catch (e) {} player.style.display = 'none'; }
          try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
          paint();
          say('#tsMsg', 'اكتب نص الأول.'); return;
        }
        gen++;
        stopped = false;
        try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
        if (player) { try { player.pause(); } catch (e) {} }
        parts = chunk(t);
        partsText = t;
        queue = parts.slice();
        idx = 0;
        paint();
        say('#tsMsg', 'بيشتغل… (' + parts.length + ' جزء)');
        next();
      };
      $('#tsStop').onclick = stopAll;
      $('#tsDl').onclick = async function () {
        if (!parts.length) { say('#tsMsg', 'اسمَع النص الأول عشان يتولّد الصوت.'); return; }
        if (val('#tsText').trim() !== partsText) { say('#tsMsg', 'النص اتغيّر بعد ما سمعته — اسمَعه تاني عشان التنزيل يبقى للنص الحالي.'); return; }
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
  const srtTime = (s) => { const ms = Math.max(0, Math.round(s * 1000)); return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms % 3600000 / 60000)) + ':' + pad(Math.floor(ms % 60000 / 1000)) + ',' + pad(ms % 1000, 3); };
  const vttTime = (s) => srtTime(s).replace(',', '.');
  const parseStart = (t) => {
    const p = String(t || '0:0:0').split(':').map(Number);
    while (p.length < 3) p.unshift(0);
    return (p[0] || 0) * 3600 + (p[1] || 0) * 60 + (p[2] || 0);
  };

})();
