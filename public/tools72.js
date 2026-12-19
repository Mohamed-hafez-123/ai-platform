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
      // الهيكل من كارت «النص لصوت»: صندوق نص، شبكة أصوات، موجة صوت، ومشغّل سفلي بزر دائري.
      const WAVE = '<i style="height:30%"></i><i style="height:55%"></i><i style="height:80%"></i><i style="height:45%"></i><i style="height:95%"></i><i style="height:60%"></i><i style="height:35%"></i><i style="height:75%"></i><i style="height:50%"></i><i style="height:90%"></i><i style="height:40%"></i><i style="height:65%"></i><i style="height:85%"></i><i style="height:30%"></i><i style="height:70%"></i><i style="height:55%"></i><i style="height:95%"></i><i style="height:45%"></i><i style="height:60%"></i><i style="height:80%"></i><i style="height:35%"></i><i style="height:50%"></i><i style="height:75%"></i><i style="height:90%"></i><i style="height:40%"></i><i style="height:65%"></i><i style="height:55%"></i><i style="height:85%"></i><i style="height:30%"></i><i style="height:70%"></i><i style="height:45%"></i><i style="height:95%"></i>';
      const VOICES = [['ar','عربي','مصري'],['en','إنجليزي','English'],['fr','فرنسي','Français'],['es','إسباني','Español'],['de','ألماني','Deutsch']];
      return '<div class="nx-sub">استوديو صوتي</div>' +
        '<div class="nx-tts-text"><textarea id="tsText" rows="4" style="width:100%;border:0;background:none;color:inherit;font:inherit;line-height:2;resize:vertical;min-height:96px;outline:none" placeholder="اكتب النص هنا…"></textarea>' +
        '<div class="tts-meta"><span id="tsMeta">0 حرف · حوالي 0 ثانية</span></div></div>' +
        '<div class="tts-pick">اختار الصوت</div>' +
        '<div class="nx-voices" style="margin-top:8px" id="tsVoices">' +
        VOICES.slice(0, 3).map(function (v, i) {
          return '<button type="button" class="nx-voice' + (i === 0 ? ' on' : '') + '" data-lang="' + v[0] + '">' +
            '<span class="vava">' + v[1].slice(0, 1) + '</span><b>' + v[1] + '</b><span>' + v[2] + '</span></button>';
        }).join('') + '</div>' +
        '<div class="tts-more">لغات تانية</div>' +
        '<div class="nx-voices" id="tsVoices2">' +
        VOICES.slice(3).map(function (v) {
          return '<button type="button" class="nx-voice" data-lang="' + v[0] + '">' +
            '<span class="vava">' + v[1].slice(0, 1) + '</span><b>' + v[1] + '</b><span>' + v[2] + '</span></button>';
        }).join('') + '</div>' +
        '<select id="tsLang" hidden><option value="ar">عربي</option><option value="en">إنجليزي</option><option value="fr">فرنسي</option><option value="es">إسباني</option><option value="de">ألماني</option></select>' +
        '<div class="nx-wave" id="tsWave" style="margin:14px 0 10px">' + WAVE + WAVE + '</div>' +
        '<div class="spd" id="tsSpd">' +
        [['0.75', '×0.75'], ['1', '×1'], ['1.25', '×1.25'], ['1.5', '×1.5']].map(function (sp) {
          const on = sp[0] === '1';
          return '<button type="button" class="spdbtn' + (on ? ' on' : '') + '" data-r="' + sp[0] + '">' +
            (on ? '<b>سرعة</b> <span dir="ltr">×1</span>' : '<span dir="ltr">' + sp[1] + '</span>') + '</button>';
        }).join('') + '</div>' +
        '<div class="nx-player" style="margin-top:14px">' +
        '<button type="button" class="nx-playbtn" id="tsPlay" aria-label="اسمع">▶</button>' +
        '<div class="nx-grow"><b id="tsNow" style="font-size:14.5px">صوت عربي — تجريبي</b><div class="ptime" id="tsTime">0:00 / 0:00</div></div>' +
        '<button type="button" class="dlbtn" id="tsDl" aria-label="نزّل الصوت">⤓</button>' +
        '</div>' +
        '<audio id="tsAudio" preload="none" style="display:none"></audio>' +
        '<div class="nx-panel" style="margin-top:12px"><h4>أجزاء الصوت</h4><div id="tsParts" class="hint">لسه مفيش صوت.</div></div>' +
        '<div id="tsMsg" class="hint"></div>';
    },
    bind: function () {
      const play = $('#tsPlay');
      if (!play) return;
      const CH = 190;
      // سرعة القراءة: بتتطبق على صوت المتصفح وعلى ملف السيرفر، وبتتحفظ في الجلسة.
      let rate = 1;
      const setIcon = function (on) { if (play) play.textContent = on ? '⏸' : '▶'; };
      const spd = $('#tsSpd');
      if (spd) spd.addEventListener('click', function (ev) {
        const b = ev.target.closest ? ev.target.closest('.spdbtn') : null;
        if (!b) return;
        rate = Number(b.getAttribute('data-r')) || 1;
        spd.querySelectorAll('.spdbtn').forEach(function (x) {
          const on = x === b;
          x.classList.toggle('on', on);
          x.innerHTML = on ? '<b>سرعة</b> <span dir="ltr">×' + x.getAttribute('data-r') + '</span>'
            : '<span dir="ltr">×' + x.getAttribute('data-r') + '</span>';
        });
        if (player) { try { player.playbackRate = rate; } catch (e) {} }
      });
      // عدّاد الحروف والثواني التقريبية تحت صندوق النص (زي المرجع).
      const waveEl = $('#tsWave');
      if (waveEl) {
        const bars = waveEl.querySelectorAll('i');
        bars.forEach(function (b, i) { if (i > bars.length * 0.62) b.classList.add('dim'); });
      }
      const metaEl = $('#tsMeta');
      const updMeta = function () {
        const n = val('#tsText').trim().length;
        say('#tsMeta', n + ' حرف · حوالي ' + Math.max(0, Math.round(n / 12)) + ' ثانية');
      };
      const ta = $('#tsText');
      if (ta) {
        // نص بداية زي المرجع عشان الشاشة تبان حيّة من أول لحظة، وبيتمسح عادي.
        if (!ta.value.trim()) ta.value = 'أهلاً بيك في Nexora. النهارده هنتعلم إزاي نحوّل النص لصوت طبيعي تقدر تسمعه وتنزّله في أي وقت.';
        ta.addEventListener('input', updMeta);
      }
      updMeta();
      // One playback path only: the player in the page is the thing that makes the sound. A second
      // detached Audio() object would either double up or leave the visible player stuck at 0:00.
      const player = $('#tsAudio');
      // الموجة بتتحرك لما الصوت يشتغل بس، وترجع ساكنة لما يقف.
      const wave = $('#tsWave');
      const setWave = function (on) { if (wave) wave.classList.toggle('playing', !!on); };
      const fmt = function (t) {
        const n = Math.max(0, Math.round(Number(t) || 0));
        return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
      };
      if (player) {
        player.addEventListener('play', function () { setWave(true); setIcon(true); });
        player.addEventListener('pause', function () { setWave(false); setIcon(false); });
        player.addEventListener('ended', function () { setWave(false); setIcon(false); say('#tsTime', '0:00'); });
        player.addEventListener('timeupdate', function () {
          say('#tsTime', fmt(player.currentTime) + ' / ' + fmt(player.duration));
        });
      }
      document.querySelectorAll('#tsVoices [data-lang], #tsVoices2 [data-lang]').forEach(function (b) {
        b.onclick = function () {
          document.querySelectorAll('#tsVoices .nx-voice, #tsVoices2 .nx-voice').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          const sel = $('#tsLang'); if (sel) sel.value = b.getAttribute('data-lang');
          const nm = b.querySelector('b'); if (nm) say('#tsNow', 'صوت ' + nm.textContent + ' — تجريبي');
        };
      });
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
        setWave(false);
        // الزرار اللي مبيقولش حاجة لما مفيش صوت شغال بيبان كأنه مش شغال.
        say('#tsMsg', userHit ? (was ? 'وقفت الصوت.' : 'مفيش صوت شغال دلوقتي.') : '');
      };
      const speakBrowser = function (text, lang, myGen) {
        if (player) player.style.display = 'none';
        if (!window.speechSynthesis) { say('#tsMsg', 'مفيش صوت متاح في المتصفح ده — جرّب على اللايف بعد النشر.'); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.rate = rate;
        u.lang = lang === 'ar' ? 'ar-EG' : lang;
        const v = (speechSynthesis.getVoices() || []).filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(u.lang.slice(0, 2)) === 0; })[0];
        if (v) u.voice = v;
        u.onend = function () { setWave(false); if (myGen === gen) next(); };
        u.onerror = function () { setWave(false); if (myGen === gen) next(); };
        setWave(true);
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
        try { player.playbackRate = rate; } catch (e) {}
        const pr = player.play();
        if (pr && pr.catch) pr.catch(fallBack);
      };
      play.onclick = function () {
        // الزرار الدائري بيشتغل تشغيل/إيقاف زي المرجع (مفيش زرار وقف لوحده في الصف).
        const live = !!((player && !player.paused && !player.ended) || (window.speechSynthesis && speechSynthesis.speaking));
        if (live) { stopAll(true); setIcon(false); return; }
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
      const stopBtn = $('#tsStop'); if (stopBtn) stopBtn.onclick = stopAll;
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
