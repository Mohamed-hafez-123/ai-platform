// Voice: read an answer aloud with a real player (play/pause, seek by sentence, speed, sentence
// highlight), hands-free voice conversation, and a recorded voice message with an editable
// transcript. Uses only the browser's own speech engines (free, no key). Every entry point is
// optional: if a browser lacks one, the rest keeps working.
(function () {
  try {
    const $ = s => document.querySelector(s);
    const SYN = window.speechSynthesis;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const prefs = () => (window.prefsGet ? window.prefsGet() : {});
    const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };

    // ---------- player shell ----------
    let player = null, seekFill = null, timeEl = null, playBtn = null, speedSel = null, capEl = null;
    function buildPlayer() {
      if (player) return player;
      const wrap = $('.composer-wrap'); if (!wrap) return null;
      player = el('div', 'vplayer'); player.id = 'vplayer';
      const prev = el('button', '', '⏮'); prev.title = 'الجملة السابقة';
      playBtn = el('button', '', '▶'); playBtn.title = 'تشغيل/إيقاف';
      const next = el('button', '', '⏭'); next.title = 'الجملة التالية';
      const seek = el('div', 'vseek'); seekFill = el('i'); seek.append(seekFill);
      timeEl = el('span', 'vtext', '');
      speedSel = el('select');
      [['0.75', '0.75×'], ['1', '1×'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; speedSel.append(o); });
      speedSel.value = String(prefs().ttsRate || 1);
      speedSel.onchange = () => { window.prefsSet && window.prefsSet('ttsRate', Number(speedSel.value)); if (state.i >= 0) speakFrom(state.i, true); };
      const close = el('button', '', '✕'); close.title = 'إيقاف القراءة';
      prev.onclick = () => speakFrom(Math.max(0, state.i - 1), true);
      next.onclick = () => speakFrom(Math.min(state.sentences.length - 1, state.i + 1), true);
      playBtn.onclick = () => togglePause();
      close.onclick = () => stop();
      seek.onclick = e => { const r = seek.getBoundingClientRect(); const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); const k = Math.floor(p * state.sentences.length); speakFrom(Math.min(state.sentences.length - 1, Math.max(0, k)), true); };
      capEl = el('div', 'vtext'); capEl.style.display = 'none';
      player.append(prev, playBtn, next, seek, timeEl, speedSel, close);
      wrap.insertBefore(player, wrap.firstChild);
      return player;
    }

    // ---------- text -> sentences ----------
    function splitSentences(text) {
      const clean = String(text || '').replace(/```[\s\S]*?```/g, ' كود. ').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim();
      const out = []; const re = /[^.!?؟\n]+[.!?؟]?/g; let m;
      while ((m = re.exec(clean))) { const s = m[0].trim(); if (s) out.push({ text: s, start: m.index, end: m.index + m[0].length }); }
      return out.length ? out : [{ text: clean, start: 0, end: clean.length }];
    }

    // ---------- highlight the sentence being read (native selection keeps the styling) ----------
    function highlight(root, start, end) {
      try {
        const target = root && (root.querySelector('.md') || root);
        if (!target) return;
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        let pos = 0, first = null, last = null, n;
        while ((n = walker.nextNode())) {
          const len = n.nodeValue.length;
          if (!first && pos + len > start) first = { node: n, off: Math.max(0, start - pos) };
          if (pos + len >= end) { last = { node: n, off: Math.min(len, end - pos) }; break; }
          pos += len;
        }
        if (!first || !last) return;
        const r = document.createRange(); r.setStart(first.node, first.off); r.setEnd(last.node, last.off);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        target.classList.add('reading');
      } catch {}
    }
    function clearHighlight() {
      try { window.getSelection().removeAllRanges(); document.querySelectorAll('.reading').forEach(n => n.classList.remove('reading')); } catch {}
    }

    // ---------- speaking ----------
    const state = { sentences: [], i: -1, root: null, playing: false, paused: false, u: null };
    // Chrome on Android returns an empty voice list until the engine has loaded, and the list can
    // arrive after the user's first tap. Keep our own copy, refresh it on voiceschanged, and ask
    // again for a moment before giving up.
    let voices = [];
    function loadVoices() { try { voices = (SYN && SYN.getVoices()) || []; } catch { voices = []; } return voices; }
    loadVoices();
    if (SYN) { try { SYN.addEventListener('voiceschanged', loadVoices); } catch {} }
    function voiceFor(lang) {
      if (!SYN) return null;
      if (!voices.length) loadVoices();
      const want = String(lang || '').toLowerCase().slice(0, 2);
      const match = v => v.lang && v.lang.toLowerCase().startsWith(want);
      if (want === 'ar') {
        return voices.find(v => /^ar[-_]eg/i.test(v.lang || '')) || voices.find(match) || voices.find(v => /arab/i.test(v.name || '')) || null;
      }
      return voices.find(match) || null;
    }
    // Resolves with the best voice for a language, waiting briefly for the engine on first use.
    function voiceWhenReady(lang, tries) {
      return new Promise(resolve => {
        const v = voiceFor(lang);
        if (v || !tries) return resolve(v);
        setTimeout(() => resolve(voiceWhenReady(lang, tries - 1)), 120);
      });
    }
    const hasArabicVoice = () => !!voiceFor('ar-EG');
    function updateUI() {
      if (!player) return;
      const n = state.sentences.length || 0, i = state.i;
      playBtn.textContent = state.paused ? '▶' : state.playing ? '⏸' : '▶';
      if (n) { seekFill.style.width = Math.round(((i + 1) / n) * 100) + '%'; timeEl.textContent = (i + 1) + ' / ' + n; }
    }
    // ---------- server voice (fallback) ----------
    // Many Android phones have no Arabic voice installed, and Chrome then refuses to speak at all.
    // The same sentence is fetched as an MP3 from our own /api/tts and played here instead, with the
    // same player, highlight and speed controls, so «استمع» works on those phones too.
    const srv = { on: false, audio: null, cache: new Map(), seq: 0, unlocked: false, real: false };
    // A silent 44-byte WAV: playing it inside the tap itself unlocks the audio element on Android
    // Chrome, so the real MP3 (fetched a moment later, after an await) is still allowed to play.
    const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';
    function srvUnlock() {
      if (srv.unlocked) return;
      srv.unlocked = true;
      try {
        const a = srv.audio || (srv.audio = new Audio());
        a.src = SILENT; a.muted = true;
        const p = a.play(); if (p && p.catch) p.catch(() => {});
        // Only stop the placeholder: when the real MP3 arrives within these 40ms (a cached TTS
        // answer), pausing here would silence the answer itself.
        setTimeout(() => { try { if (!srv.real) a.pause(); a.muted = false; } catch {} }, 40);
      } catch {}
    }
    const ttsUrl = t => (window.apiUrl ? window.apiUrl('/api/tts') : '/api/tts') +
      '?lang=' + encodeURIComponent(/[\u0600-\u06ff]/.test(t) ? 'ar' : 'en') + '&t=' + encodeURIComponent(String(t).slice(0, 200));
    function srvStop() { srv.seq++; try { if (srv.audio) { srv.audio.pause(); srv.audio.removeAttribute('src'); } } catch {} }
    async function srvPlay(i) {
      const s = state.sentences[i]; if (!s) return stop();
      srvUnlock();
      const seq = ++srv.seq;
      state.i = i; state.playing = true; state.paused = false;
      highlight(state.root, s.start, s.end); updateUI();
      if (window.__speakState) window.__speakState('playing');
      try {
        let url = srv.cache.get(s.text);
        if (!url) {
          const r = await fetch(ttsUrl(s.text));
          if (!r.ok) throw new Error('tts ' + r.status);
          url = URL.createObjectURL(await r.blob());
          srv.cache.set(s.text, url);
        }
        if (seq !== srv.seq) return;
        const a = srv.audio || (srv.audio = new Audio());
        srv.real = true; a.muted = false;   // the placeholder's 40ms cleanup must not touch this
        a.src = url; a.playbackRate = Math.min(2, Math.max(0.75, Number(prefs().ttsRate || 1) || 1));
        a.onended = () => { if (seq === srv.seq && state.playing) { if (state.i + 1 < state.sentences.length) srvPlay(state.i + 1); else stop(); } };
        a.onerror = () => { if (seq === srv.seq) { if (window.__speakState) window.__speakState('error', 'تعذر تشغيل الصوت. جرب تاني.'); stop(); } };
        await a.play();
        const nx = state.sentences[i + 1];
        if (nx && !srv.cache.has(nx.text)) fetch(ttsUrl(nx.text)).then(r => r.ok ? r.blob() : null).then(b => { if (b) srv.cache.set(nx.text, URL.createObjectURL(b)); }).catch(() => {});
      } catch (e) {
        if (seq !== srv.seq) return;
        if (window.__speakState) window.__speakState('error', 'تعذر تشغيل الصوت دلوقتي. جرب تاني.');
        stop();
      }
    }

    function speakFrom(i, force) {
      if (srv.on) return srvPlay(i);
      if (!SYN) return;
      if (!force && state.playing && !state.paused && i === state.i) return;
      SYN.cancel();
      clearHighlight();
      state.i = i; state.playing = true; state.paused = false;
      const s = state.sentences[i]; if (!s) return stop();
      highlight(state.root, s.start, s.end);
      updateUI();
      const arabic = /[\u0600-\u06ff]/.test(s.text);
      const u = new SpeechSynthesisUtterance(s.text);
      u.lang = arabic ? 'ar-EG' : 'en-US';
      const v = voiceFor(u.lang); if (v) u.voice = v;
      u.rate = Number(prefs().ttsRate || 1) || 1;
      u.onstart = () => { if (state.i === i) { state.started = true; updateUI(); if (window.__speakState) window.__speakState('playing'); } };
      u.onend = () => {
        if (state.i !== i) return;
        if (state.i + 1 < state.sentences.length) speakFrom(state.i + 1, true);
        else stop();
      };
      // No voice on this device, or the engine refused: keep the player open and say so, instead of
      // the panel vanishing as if nothing happened.
      u.onerror = ev => {
        if (state.i !== i) return;
        state.playing = false; state.paused = false;
        const why = String((ev && ev.error) || '');
        const noVoice = /language|voice|synthesis-failed|not-allowed/i.test(why) || (arabic && !voiceFor('ar-EG'));
        const msg = noVoice
          ? 'مفيش صوت عربي متسطب على الجهاز. سطّب صوت عربي من إعدادات الجهاز (الإعدادات > إدارة عامة > اللغة > تحويل النص لكلام) وجرب تاني.'
          : 'تعذر تشغيل الصوت على الجهاز ده';
        if (player) { player.classList.add('show'); timeEl.textContent = msg; playBtn.textContent = '▶'; }
        if (window.__speakState) window.__speakState('error', msg);
        clearHighlight();
      };
      state.u = u; state.started = false;
      // Chrome on Android drops the utterance when speak() runs in the same tick as cancel().
      setTimeout(() => { if (state.i === i && state.playing && !state.paused) { try { SYN.speak(u); } catch {} } }, 60);
      // If the device engine never starts (no Arabic voice, or the call was blocked), switch the
      // whole answer to the server voice instead of leaving the button spinning forever.
      setTimeout(() => {
        if (state.i !== i || state.started || !state.playing || state.paused || srv.on) return;
        srv.on = true;
        try { SYN.cancel(); } catch {}
        srvPlay(i);
      }, 1300);
      if (window.__voiceOnSpeakEnd) window.__voiceOnSpeakEnd();
    }
    function togglePause() {
      if (srv.on) {
        try {
          if (state.paused) { srv.audio && srv.audio.play(); state.paused = false; }
          else { srv.audio && srv.audio.pause(); state.paused = true; }
        } catch {}
        updateUI();
        return;
      }
      if (!SYN) return;
      if (state.paused) { SYN.resume(); state.paused = false; }
      else { SYN.pause(); state.paused = true; }
      updateUI();
    }
    function stop() {
      srvStop();
      try { SYN && SYN.cancel(); } catch {}
      state.playing = false; state.paused = false; state.i = -1; state.sentences = []; state.root = null;
      clearHighlight();
      if (player) { player.classList.remove('show'); updateUI(); }
      if (window.__voiceAfterStop) window.__voiceAfterStop();
      if (window.__speakState) window.__speakState('stopped');
    }
    function speak(text, root) {
      loadVoices();
      const sents = splitSentences(text);
      if (!sents.length) return false;
      buildPlayer();
      // A device with voices but none in Arabic can never read this answer natively: go straight to
      // the server voice. An empty voice list means the engine has not loaded yet, so the native
      // path is tried first and the watchdog above switches if it stays silent. A browser with no
      // speech engine at all goes straight to the server too: it does not need one.
      const arabicText = /[\u0600-\u06ff]/.test(String(text || ''));
      srv.on = !SYN || (arabicText && voices.length > 0 && !voiceFor('ar-EG'));
      if (srv.on) srvUnlock();
      state.sentences = sents; state.root = root || null;
      if (player) player.classList.add('show');
      if (window.__speakState) window.__speakState('playing');
      speakFrom(0, true);
      return true;
    }
    window.Speak = {
      speak, stop, togglePause,
      isPlaying: () => state.playing,
      isSpeaking: () => state.playing && !state.paused,
      hasArabicVoice,
      usingServer: () => srv.on,
      refreshVoices: loadVoices,
    };

    // ---------- hands-free voice conversation ----------
    let vmode = false, rec = null, stat = null;
    function status(text) {
      if (!stat) {
        const wrap = $('.composer-wrap'); if (!wrap) return;
        stat = el('div', 'vstat'); stat.id = 'vstat'; wrap.insertBefore(stat, wrap.firstChild);
      }
      if (!text) { stat.classList.remove('show'); return; }
      stat.innerHTML = ''; stat.append(el('i'), el('span', '', text)); stat.classList.add('show');
    }
    function startListening() {
      if (!SR || !vmode) return;
      try { rec && rec.abort(); } catch {}
      rec = new SR(); rec.lang = 'ar-EG'; rec.continuous = false; rec.interimResults = true;
      let said = '';
      rec.onresult = e => {
        const r = e.results[e.results.length - 1];
        const txt = r[0].transcript.trim();
        if (txt) { said = txt; status('🎤 ' + txt.slice(0, 60)); }
        if (r.isFinal && txt) {
          status('🤔 بيفكر...');
          if (SYN && state.playing) stop(); // the user talking interrupts the assistant
          const q = document.getElementById('q'); q.value = txt;
          const f = document.getElementById('f'); if (f && f.requestSubmit) f.requestSubmit(); else if (f) f.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      };
      rec.onerror = e => { if (e.error === 'not-allowed') { stopVoice(); status(''); alert('لازم تسمح للمتصفح بالمايك من إعدادات الموقع.'); } };
      rec.onend = () => { if (vmode && !state.playing) setTimeout(() => { if (vmode) startListening(); }, 400); };
      try { rec.start(); status('🎤 بيسمع...'); } catch {}
    }
    function startVoice() {
      if (!SR) return alert('المحادثة الصوتية محتاجة Chrome على أندرويد أو كمبيوتر.');
      vmode = true; buildPlayer();
      const b = document.getElementById('voiceBtn'); if (b) b.classList.add('on');
      window.__voiceAfterStop = () => { if (vmode) setTimeout(() => { if (vmode) startListening(); }, 300); };
      startListening();
    }
    function stopVoice() {
      vmode = false; window.__voiceAfterStop = null;
      try { rec && rec.abort(); } catch {}
      const b = document.getElementById('voiceBtn'); if (b) b.classList.remove('on');
      status(''); stop();
    }
    // After each finished reply in voice mode, read it out.
    let lastSpoken = -1;
    const prevAfter = window.afterRender;
    window.afterRender = function () {
      try { if (prevAfter) prevAfter(); } catch {}
      try {
        if (!vmode) return;
        const a = window.App, cur = a && a.cur(); if (!cur || !cur.msgs.length) return;
        const i = cur.msgs.length - 1, m = cur.msgs[i];
        if (!m || m.role !== 'assistant' || m.pending || !m.content || i === lastSpoken) return;
        lastSpoken = i;
        status('🔊 بيتكلم...');
        speak(m.content, document.querySelector('#msgs .row[data-i="' + i + '"]'));
      } catch {}
    };

    // ---------- recorded voice message with an editable transcript ----------
    let mediaRec = null, chunks = [], msgSR = null, msgText = '';
    async function startVoiceMessage(btn) {
      if (!navigator.mediaDevices || !window.MediaRecorder) return alert('تسجيل الصوت مش مدعوم على المتصفح ده.');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = []; msgText = '';
        mediaRec = new MediaRecorder(stream);
        mediaRec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
        mediaRec.onstop = () => { stream.getTracks().forEach(t => t.stop()); reviewVoice(); };
        mediaRec.start();
        btn.classList.add('on');
        if (SR) {
          msgSR = new SR(); msgSR.lang = 'ar-EG'; msgSR.continuous = true; msgSR.interimResults = true;
          msgSR.onresult = e => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' '; msgText = t.trim(); };
          try { msgSR.start(); } catch {}
        }
        status('⏺ بسجّل... اضغط تاني للإيقاف');
        btn.dataset.rec = '1';
      } catch (e) { alert('مش قادر أوصل للمايك. اتأكد من الإذن.'); }
    }
    function stopVoiceMessage(btn) {
      try { mediaRec && mediaRec.state !== 'inactive' && mediaRec.stop(); } catch {}
      try { msgSR && msgSR.stop(); } catch {}
      btn.classList.remove('on'); btn.dataset.rec = '';
      status('');
    }
    function reviewVoice() {
      const wrap = $('.composer-wrap'); if (!wrap) return;
      const old = document.getElementById('vreview'); if (old) old.remove();
      const box = el('div', 'card'); box.id = 'vreview'; box.style.margin = '0 auto 8px'; box.style.maxWidth = '792px';
      box.append(el('h4', '', '🎙 رسالة صوتية'));
      const blob = new Blob(chunks, { type: (mediaRec && mediaRec.mimeType) || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      const audio = el('audio'); audio.controls = true; audio.src = url; audio.style.width = '100%'; box.append(audio);
      const ta = el('textarea'); ta.value = msgText; ta.placeholder = 'النص اللي اتسمع (عدّله لو فيه غلط)';
      ta.style.cssText = 'width:100%;min-height:64px;margin-top:8px;background:var(--panel2);border:1px solid var(--line);border-radius:var(--r-sm);color:var(--text);padding:8px;font:inherit;font-size:14px';
      if (!SR) ta.placeholder = 'المتصفح ده مش بيدعم تحويل الصوت لنص. اكتب اللي عايزه هنا أو ابعت التسجيل زي ما هو.';
      box.append(ta);
      const row = el('div', 'auth-row');
      const send = el('button', 'btn-new', 'إرسال'); send.type = 'button';
      const cancel = el('button', 'ghost', 'إلغاء'); cancel.type = 'button';
      send.onclick = () => {
        const text = ta.value.trim();
        box.remove();
        if (!text) { alert('مفيش نص للإرسال. اكتب النص أو الغي.'); return; }
        const q = document.getElementById('q'); q.value = text;
        const f = document.getElementById('f'); if (f && f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true }));
        try { URL.revokeObjectURL(url); } catch {}
      };
      cancel.onclick = () => { box.remove(); try { URL.revokeObjectURL(url); } catch {} };
      row.append(send, cancel); box.append(row);
      wrap.insertBefore(box, wrap.firstChild);
    }

    // ---------- buttons ----------
    function mountButtons() {
      // The app already puts its tools in the composer "+" menu, so voice lives there too: the
      // screen gains no new row and nothing already visible moves.
      const bar = document.getElementById('plusmenu'); if (!bar) return;
      if (bar.dataset.ready) return;
      bar.dataset.ready = '1';
      const close = () => { const m = document.getElementById('plusmenu'); if (m) m.hidden = true; };
      if (SR) {
        const vb = el('button', 'mi', '🎧 محادثة صوتية'); vb.type = 'button'; vb.id = 'voiceBtn';
        vb.onclick = () => { close(); vmode ? stopVoice() : startVoice(); };
        bar.append(vb);
      }
      if (window.MediaRecorder) {
        const mb = el('button', 'mi', '🎙 رسالة صوتية'); mb.type = 'button'; mb.id = 'voiceMsgBtn';
        mb.onclick = () => { close(); mb.dataset.rec ? stopVoiceMessage(mb) : startVoiceMessage(mb); };
        bar.append(mb);
      }
      if (SYN) {
        const sb = el('button', 'mi', '🔊 قراءة آخر رد'); sb.type = 'button'; sb.id = 'ttsBtn';
        sb.onclick = () => {
          close();
          const a = window.App, cur = a && a.cur(); if (!cur) return;
          const last = [...cur.msgs].reverse().find(m => m && m.role === 'assistant' && m.content);
          if (!last) return;
          const i = cur.msgs.indexOf(last);
          speak(last.content, document.querySelector('#msgs .row[data-i="' + i + '"]'));
          sb.classList.add('on'); setTimeout(() => sb.classList.remove('on'), 1200);
        };
        bar.append(sb);
      }
    }
    const boot = () => { try { mountButtons(); } catch (e) { console.warn('voice', e); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    setTimeout(boot, 800);
    window.Voice = { speak, stop, startVoice, stopVoice };
  } catch (e) { try { console.warn('voice', e); } catch {} }
})();
