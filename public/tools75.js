// الأدوات التقيلة: محرر الصوت · محرر الفيديو · تحويل الكلام لنص. كلها بتشتغل جوه المتصفح.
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
  const secs = (n) => (Math.round(n * 100) / 100).toFixed(2) + 'ث';

  // ── محرر الصوت ───────────────────────────────────────────────────────────
  const sliceBuf = function (ctx, buf, s, e) {
    const rate = buf.sampleRate;
    const from = Math.max(0, Math.floor(s * rate));
    const to = Math.min(buf.length, Math.floor(e * rate));
    const len = Math.max(1, to - from);
    const out = ctx.createBuffer(buf.numberOfChannels, len, rate);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const src = buf.getChannelData(c);
      const dst = out.getChannelData(c);
      for (let i = 0; i < len; i++) dst[i] = src[from + i] || 0;
    }
    return out;
  };
  const joinBuf = function (ctx, a, b) {
    const out = ctx.createBuffer(a.numberOfChannels, a.length + b.length, a.sampleRate);
    for (let c = 0; c < a.numberOfChannels; c++) {
      const dst = out.getChannelData(c);
      dst.set(a.getChannelData(c), 0);
      dst.set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), a.length);
    }
    return out;
  };
  const encodeWav = function (buf) {
    const ch = buf.numberOfChannels, len = buf.length, rate = buf.sampleRate;
    const bytes = 44 + len * ch * 2;
    const ab = new ArrayBuffer(bytes);
    const v = new DataView(ab);
    const w = function (off, str) { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, bytes - 8, true); w(8, 'WAVE');
    w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, len * ch * 2, true);
    const chans = [];
    for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
    let off = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < ch; c++) {
        let s = Math.max(-1, Math.min(1, chans[c][i] || 0));
        v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  };


  // ── محرر الفيديو ─────────────────────────────────────────────────────────
  // __ve_pure_start (extracted verbatim by local tests; no DOM, no I/O)
  // Real export progress: how far the source video has played through the chosen clip, as a
  // whole percent. Playback speed cancels out (both ends are source seconds), a stalled or
  // rewound playhead can never push it backwards past 0 or past 100, and a degenerate clip
  // reports 0 instead of NaN.
  const veProgressPct = function (currentTime, start, end) {
    const span = end - start;
    if (!isFinite(currentTime) || !isFinite(span) || span <= 0) return 0;
    const pct = Math.floor(((currentTime - start) / span) * 100);
    return Math.max(0, Math.min(100, pct));
  };
  // __ve_pure_end
  reg('videoeditor', 'محرر الفيديو', '🎬', {
    body: function () {
      return '<div class="hint">افتح فيديو، حدّد بدايته ونهايته، اكتب نص يظهر فوقه، اختار مقاس (9:16) للريلز أو (1:1)، وبعدين صدّر المقطع. التصدير بيتم بالمتصفح بصيغة WebM أو MP4 حسب ما المتصفح يدعم.</div>' +
        '<div class="filerow"><input type="file" id="veFile" accept="video/*" /></div>' +
        '<div class="pbox"><video id="veVid" controls playsinline style="width:100%;border-radius:12px;background:#000"></video>' +
        '<div id="veInfo" class="hint">لسه مفيش فيديو.</div></div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="veStart" type="number" step="0.1" min="0" aria-label="بداية المقطع بالثواني" style="' + INP + ';flex:1;min-width:0" placeholder="من (ث)" /><input id="veEnd" type="number" step="0.1" min="0" aria-label="نهاية المقطع بالثواني" style="' + INP + ';flex:1;min-width:0" placeholder="إلى (ث)" /></div>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:6px"><input id="veText" style="' + INP + ';flex:1;min-width:0" placeholder="نص فوق الفيديو (اختياري)" /></div>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:6px"><select id="veRatio" aria-label="مقاس المقطع" style="' + INP + ';max-width:150px"><option value="orig">المقاس الأصلي</option><option value="9:16">9:16 ريلز</option><option value="1:1">1:1 مربع</option><option value="16:9">16:9</option></select>' +
        '<select id="veSpeed" aria-label="سرعة المقطع" style="' + INP + ';max-width:120px"><option value="1">سرعة عادية</option><option value="0.75">أبطأ 0.75×</option><option value="1.5">أسرع 1.5×</option><option value="2">أسرع 2×</option></select></div>' +
        '<div class="filerow" style="margin-top:6px"><button type="button" id="vePreview" class="ghost">معاينة المقطع</button><button type="button" id="veExport" class="genbtn" style="flex:1;min-width:0">تصدير</button></div>' +
        '<div id="veProgWrap" hidden style="margin-top:8px"><div style="display:flex;gap:8px;align-items:center"><div id="veProgTrack" role="progressbar" aria-label="تقدم التصدير" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="flex:1;min-width:0;height:10px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden"><div id="veProgBar" style="height:100%;width:0%;border-radius:999px;background:#4da3ff;transition:width .15s linear"></div></div><span id="veProgTxt" class="hint" style="min-width:38px;text-align:center">0%</span><button type="button" id="veCancel" class="ghost">إلغاء التصدير</button></div></div>' +
        '<div class="pbox"><b>الناتج</b><div id="veOut" class="hint">—</div></div>' +
        '<div id="veMsg" class="hint"></div>';
    },
    bind: function () {
      const f = $('#veFile');
      if (!f) return;
      const vid = $('#veVid');
      let url = null, recording = false, outUrl = null;
      // The running export installs its own cancel here; the button is bound once and stays
      // hidden outside an export, so a stray tap can never cancel a later export by accident.
      let activeCancel = null;
      const cancelBtn = $('#veCancel');
      if (cancelBtn) cancelBtn.onclick = function () { if (activeCancel) activeCancel(); };
      // عقدة صوت واحدة طول عمر العنصر: createMediaElementSource بتتنادى مرة واحدة بس على
      // نفس الـvideo، فإعادة إنشائها في التصدير التاني كانت بتضرب في صمت ويطلع من غير صوت.
      let audioCtx = null, audioDest = null, audioBroken = false;
      const ensureAudio = function () {
        if (audioDest) {
          if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
          return audioDest;
        }
        if (audioBroken) return null;
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) { audioBroken = true; return null; }
          audioCtx = new AC();
          const src = audioCtx.createMediaElementSource(vid);
          audioDest = audioCtx.createMediaStreamDestination();
          src.connect(audioDest);
          src.connect(audioCtx.destination);
          if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
          return audioDest;
        } catch (e) { audioBroken = true; return null; }
      };
      const numAr = function (v) {
        const t = String(v == null ? '' : v).trim()
          .replace(/[\u0660-\u0669]/g, function (x) { return String(x.charCodeAt(0) - 0x660); })
          .replace(/[\u06F0-\u06F9]/g, function (x) { return String(x.charCodeAt(0) - 0x6f0); })
          .replace(/٫/g, '.');
        const n = Number(t);
        return t !== '' && isFinite(n) ? n : null;
      };
      const clearOut = function () {
        if (outUrl) { URL.revokeObjectURL(outUrl); outUrl = null; }
        const out = $('#veOut'); if (out) out.innerHTML = '—';
      };
      const CODEC_MSG = 'المتصفح مش قادر يشغّل ترميز الفيديو ده (ممكن يكون HEVC/H.265 أو صيغة مش مدعومة هنا). حوّله لـMP4 بترميز H.264 أو WebM وجرّب تاني.';
      const info = function () {
        if (!vid || !vid.duration) return;
        say('#veInfo', secs(vid.duration) + ' · ' + vid.videoWidth + '×' + vid.videoHeight);
      };
      if (vid) vid.onerror = function () {
        clearOut();
        say('#veInfo', 'لسه مفيش فيديو.');
        say('#veMsg', CODEC_MSG);
      };
      f.onchange = function () {
        const file = f.files && f.files[0];
        if (!file) return;
        clearOut();
        say('#veInfo', 'لسه مفيش فيديو.');
        say('#veMsg', 'بيفتح الفيديو…');
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(file);
        vid.src = url;
        vid.onloadedmetadata = function () {
          if (!isFinite(vid.duration) || vid.duration <= 0 || !vid.videoWidth || !vid.videoHeight) {
            clearOut();
            say('#veInfo', 'لسه مفيش فيديو.');
            say('#veMsg', CODEC_MSG);
            return;
          }
          info();
          $('#veStart').value = '0';
          $('#veEnd').value = String(Math.round(vid.duration * 10) / 10);
          say('#veMsg', 'الفيديو اتفتح.');
        };
      };
      const range = function () {
        const dur = isFinite(vid.duration) ? vid.duration : 0;
        const sv = numAr(val('#veStart')), ev = numAr(val('#veEnd'));
        const s = Math.max(0, sv === null ? 0 : sv);
        const e = Math.min(dur, ev === null ? 0 : ev);
        return { s: s, e: e };
      };
      let stopAt = null;
      $('#vePreview').onclick = function () {
        if (!vid.src) { say('#veMsg', 'افتح فيديو الأول.'); return; }
        if (!vid.videoWidth) { say('#veMsg', CODEC_MSG); return; }
        const r = range();
        if (r.e - r.s < 0.2) { say('#veMsg', 'اختار مقطع أطول من 0.2 ثانية.'); return; }
        ensureAudio();
        if (stopAt) vid.removeEventListener('timeupdate', stopAt);
        vid.currentTime = r.s;
        vid.playbackRate = Number(val('#veSpeed')) || 1;
        stopAt = function () { if (vid.currentTime >= r.e) { vid.pause(); vid.removeEventListener('timeupdate', stopAt); stopAt = null; } };
        vid.addEventListener('timeupdate', stopAt);
        const pr = vid.play();
        if (pr && pr.catch) pr.catch(function () { say('#veMsg', CODEC_MSG); });
      };
      // الامتداد من نوع الملف اللي المتصفح أنتجه فعلًا: WebM في كروم، وMP4 في سفاري.
      const extOf = function (mime) {
        const m = String(mime || '').toLowerCase();
        if (m.indexOf('mp4') >= 0) return 'mp4';
        if (m.indexOf('quicktime') >= 0) return 'mov';
        return 'webm';
      };
      $('#veExport').onclick = async function () {
        const btn = $('#veExport');
        if (recording) return;
        if (!vid.src) { clearOut(); say('#veMsg', 'افتح فيديو الأول.'); return; }
        if (!vid.videoWidth || !isFinite(vid.duration)) { clearOut(); say('#veMsg', CODEC_MSG); return; }
        const r = range();
        if (r.e - r.s < 0.2) { clearOut(); say('#veMsg', 'اختار مقطع أطول من 0.2 ثانية.'); return; }
        if (!window.MediaRecorder || typeof HTMLCanvasElement === 'undefined' || !document.createElement('canvas').captureStream) {
          clearOut();
          say('#veMsg', 'المتصفح ده مش بيدعم تصدير الفيديو.');
          return;
        }
        recording = true;
        clearOut();
        if (stopAt) { vid.removeEventListener('timeupdate', stopAt); stopAt = null; }
        const previewBtn = $('#vePreview');
        if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
        if (previewBtn) previewBtn.disabled = true;
        if (f) f.disabled = true;
        say('#veMsg', 'بيصدّر… سيبه شغال لحد ما يخلص، أو دوس «إلغاء التصدير».');
        let raf = 0, check = 0, rec = null, settled = false, shownPct = -1;
        const speed = Number(val('#veSpeed')) || 1;
        const progWrap = $('#veProgWrap'), progBar = $('#veProgBar'), progTxt = $('#veProgTxt'), progTrack = $('#veProgTrack');
        const showProgress = function (pct) {
          if (pct <= shownPct) return; // per frame loop: touch the DOM per percent, never go backwards
          shownPct = pct;
          if (progBar) progBar.style.width = pct + '%';
          if (progTxt) progTxt.textContent = pct + '%';
          if (progTrack) progTrack.setAttribute('aria-valuenow', String(pct));
        };
        if (progWrap) progWrap.hidden = false;
        if (cancelBtn) cancelBtn.hidden = false;
        showProgress(0);
        // Back to the idle UI. On success the full bar stays visible at 100% (cancel hidden);
        // on cancel/failure the whole row disappears again.
        const reset = function (keepProgress) {
          recording = false;
          activeCancel = null;
          cancelAnimationFrame(raf);
          if (check) clearInterval(check);
          if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); }
          if (previewBtn) previewBtn.disabled = false;
          if (f) f.disabled = false;
          if (cancelBtn) cancelBtn.hidden = true;
          if (!keepProgress && progWrap) progWrap.hidden = true;
        };
        const fail = function (msg) {
          if (settled) return;
          settled = true;
          try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {}
          try { vid.pause(); } catch (e) {}
          clearOut();
          reset();
          say('#veMsg', msg || 'التصدير فشل — جرّب مقطع أقصر أو متصفح تاني.');
        };
        // Cancel really stops the export: the recorder is stopped (its onstop sees `settled`
        // and discards the partial chunks instead of offering a truncated file), playback and
        // the draw/check loops stop, and every control returns to its idle state.
        activeCancel = function () {
          if (settled) return;
          settled = true;
          try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {}
          try { vid.pause(); } catch (e) {}
          clearOut();
          reset();
          say('#veMsg', 'اتلغى التصدير. تقدر تعدّل المقطع وتصدّر تاني وقت ما تحب.');
        };
        try {
          const ratio = val('#veRatio');
          const vw = vid.videoWidth || 720, vh = vid.videoHeight || 1280;
          let W = vw, H = vh;
          if (ratio === '9:16') { W = 720; H = 1280; }
          else if (ratio === '1:1') { W = 720; H = 720; }
          else if (ratio === '16:9') { W = 1280; H = 720; }
          const cv = document.createElement('canvas');
          cv.width = W; cv.height = H;
          const cx = cv.getContext('2d');
          if (!cx) throw new Error('canvas');
          const text = val('#veText').trim();
          const drawFrame = function () {
            cx.fillStyle = '#000';
            cx.fillRect(0, 0, W, H);
            const scale = Math.max(W / vw, H / vh);
            const dw = vw * scale, dh = vh * scale;
            cx.drawImage(vid, (W - dw) / 2, (H - dh) / 2, dw, dh);
            if (text) {
              const size = Math.round(W * 0.055);
              cx.font = 'bold ' + size + 'px system-ui, sans-serif';
              cx.textAlign = 'center';
              cx.direction = 'rtl';
              const lines = String(text).split('\n').slice(0, 3);
              lines.forEach(function (line, i) {
                const y = H - size * 1.6 * (lines.length - i);
                cx.fillStyle = 'rgba(0,0,0,.55)';
                const w = cx.measureText(line).width;
                cx.fillRect(W / 2 - w / 2 - 12, y - size, w + 24, size * 1.45);
                cx.fillStyle = '#fff';
                cx.fillText(line, W / 2, y + 4);
              });
            }
          };
          const loop = function () { if (!recording || settled) return; drawFrame(); showProgress(Math.min(99, veProgressPct(vid.currentTime, r.s, r.e))); raf = requestAnimationFrame(loop); };
          const stream = cv.captureStream(30);
          const dest = ensureAudio();
          let hasAudio = false;
          if (dest) {
            dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); hasAudio = true; });
          }
          let mime = '';
          ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
           'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'].forEach(function (m) {
            if (!mime && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime = m;
          });
          const chunks = [];
          rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
          rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
          rec.onerror = function () { fail('التصدير وقف بخطأ من المتصفح — جرّب مقطع أقصر.'); };
          rec.onstop = function () {
            if (settled) return;
            settled = true;
            try {
              const type = rec.mimeType || mime || 'video/webm';
              const ext = extOf(type);
              const blob = new Blob(chunks, { type: type });
              if (!blob.size) { clearOut(); reset(); say('#veMsg', 'التصدير طلع فاضي — جرّب تاني أو مقطع أطول.'); return; }
              outUrl = URL.createObjectURL(blob);
              const out = $('#veOut');
              if (out) {
                out.innerHTML = '<video controls src="' + outUrl + '" style="width:100%;border-radius:12px;margin-bottom:6px"></video>' +
                  '<button type="button" id="veDl" class="ghost">نزّل ' + ext.toUpperCase() + '</button> ' +
                  '<span class="hint">' + Math.max(1, Math.round(blob.size / 1024)) + ' ك.ب</span>';
                const b = $('#veDl');
                if (b) b.onclick = function () { const a = document.createElement('a'); a.href = outUrl; a.download = 'مقطع.' + ext; document.body.append(a); a.click(); setTimeout(function () { a.remove(); }, 1000); };
              }
              showProgress(100);
              reset(true);
              say('#veMsg', 'خلص التصدير (' + secs((r.e - r.s) / speed) + ').' + (hasAudio ? '' : ' تنبيه: الملف ده من غير صوت، المتصفح معرفش يلقط صوت الفيديو.'));
            } catch (e) {
              clearOut();
              reset();
              say('#veMsg', 'التصدير فشل — جرّب مقطع أقصر أو متصفح تاني.');
            }
          };
          vid.currentTime = r.s;
          vid.playbackRate = speed;
          vid.muted = false;
          loop();
          rec.start(250);
          await vid.play();
          if (settled) { try { vid.pause(); } catch (e) {} return; } // cancelled while starting
          const deadline = Date.now() + ((r.e - r.s) / speed) * 1000 + 20000;
          check = setInterval(function () {
            if (settled) { clearInterval(check); return; }
            showProgress(Math.min(99, veProgressPct(vid.currentTime, r.s, r.e)));
            if (vid.currentTime >= r.e || vid.ended) {
              clearInterval(check);
              try { vid.pause(); } catch (e) {}
              try { if (rec.state !== 'inactive') rec.stop(); } catch (e) { fail(); }
              return;
            }
            if (Date.now() > deadline || (vid.paused && !vid.ended)) {
              fail('التصدير علّق لأن الفيديو وقف — جرّب تاني وسيب الشاشة مفتوحة لحد ما يخلص.');
            }
          }, 120);
        } catch (e) {
          fail('التصدير فشل — ' + CODEC_MSG);
        }
      };
    }
  });

  // ── تحويل الكلام لنص ─────────────────────────────────────────────────────
  reg('speechtext', 'الكلام لنص', '🗣', {
    body: function () {
      return '<div class="hint">بيسمع من الميكروفون ويكتب اللي بتقوله. شغال على Chrome وEdge (كمبيوتر أو أندرويد) — مش شغال على فايرفوكس. الصوت بيتحوّل عند المتصفح نفسه، مش بيتخزن عندنا.</div>' +
        '<div class="filerow" style="gap:6px;align-items:center;flex-wrap:wrap"><select id="stLang" style="' + INP + ';max-width:160px"><option value="ar-EG">عربي (مصر)</option><option value="ar-SA">عربي (السعودية)</option><option value="en-US">إنجليزي</option><option value="fr-FR">فرنسي</option></select>' +
        '<button type="button" id="stGo" class="genbtn" style="flex:1 1 auto;min-width:max-content;white-space:nowrap">ابدأ الاستماع</button>' +
        '<button type="button" id="stStop" class="ghost" style="flex:0 0 auto;width:auto"><svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" style="vertical-align:-1px"><rect x="2" y="2" width="8" height="8" rx="1.5" fill="#ff6b6b"/></svg> وقف</button></div>' +
        '<div class="pbox"><b>النص</b><textarea id="stText" rows="7" style="' + INP + '" placeholder="الكلام هيظهر هنا…"></textarea>' +
        '<div id="stInfo" class="hint">لسه مفيش تسجيل.</div></div>' +
        '<div class="filerow" style="gap:6px"><button type="button" id="stCopy" class="ghost">نسخ</button><button type="button" id="stTxt" class="ghost">TXT</button><button type="button" id="stSrt" class="ghost">SRT</button></div>' +
        '<div id="stMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#stGo');
      if (!go) return;
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      let rec = null, startedAt = 0;
      const append = function (t) {
        const box = $('#stText');
        if (!box) return;
        box.value = (box.value ? box.value.replace(/\s+$/, '') + ' ' : '') + t.trim();
      };
      if (!SR) {
        go.disabled = true;
        say('#stMsg', 'المتصفح ده مش بيدعم التعرف على الكلام — افتح المنصة على Chrome أو Edge (أو كروم أندرويد).');
        return;
      }
      go.onclick = function () {
        if (rec) return;
        say('#stMsg', 'بيسمع… اتكلم عادي.');
        rec = new SR();
        rec.lang = val('#stLang') || 'ar-EG';
        rec.continuous = true;
        rec.interimResults = true;
        startedAt = Date.now();
        let interim = '';
        rec.onresult = function (ev) {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) append(r[0].transcript);
            else interim = r[0].transcript;
          }
          say('#stInfo', interim ? ('بيسمع: ' + interim.slice(0, 60)) : ('مسجّل ' + Math.round((Date.now() - startedAt) / 1000) + ' ث'));
        };
        rec.onerror = function (ev) {
          const map = {
            'not-allowed': 'لازم تسمح للموقع بالميكروفون من إعدادات المتصفح.',
            'service-not-allowed': 'لازم تسمح للموقع بالميكروفون من إعدادات المتصفح.',
            'no-speech': 'مسمعتش كلام — قرّب من المايك وجرّب تاني.',
            'audio-capture': 'مفيش ميكروفون متاح — وصّل مايك أو جرّب من الموبايل.',
            'network': 'التحويل محتاج إنترنت — اتأكد من الاتصال وجرّب تاني.',
            'aborted': 'اتوقف الاستماع.'
          };
          say('#stMsg', map[ev.error] || ('حصل خطأ غير متوقع (' + ev.error + ').'));
        };
        rec.onend = function () {
          rec = null;
          go.textContent = 'ابدأ الاستماع';
          say('#stInfo', 'خلص — ' + ($('#stText').value.trim() ? 'النص جاهز.' : 'مفيش كلام اتسجل.'));
        };
        try { rec.start(); go.textContent = '● بيسمع…'; } catch (e) { say('#stMsg', 'مقدرتش أبدأ — جرّب تاني.'); rec = null; }
      };
      $('#stStop').onclick = function () {
        if (!rec) { say('#stMsg', 'مفيش استماع شغال.'); return; }
        try { rec.stop(); } catch (e) {}
      };
      $('#stCopy').onclick = async function () {
        const t = val('#stText').trim();
        if (!t) { say('#stMsg', 'مفيش نص تنسخه لسه.'); return; }
        try { await navigator.clipboard.writeText(t); say('#stMsg', 'اتنسخ.'); } catch (e) { say('#stMsg', 'تعذر النسخ.'); }
      };
      $('#stTxt').onclick = function () {
        const t = val('#stText').trim();
        if (!t) { say('#stMsg', 'مفيش نص تنزّله.'); return; }
        dl('الكلام-لنص.txt', t);
      };
      $('#stSrt').onclick = function () {
        const t = val('#stText').trim();
        if (!t) { say('#stMsg', 'مفيش نص تنزّله.'); return; }
        const sents = t.split(/(?<=[.!؟?])\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
        const pad = (n) => String(n).padStart(2, '0');
        const tm = (s) => { const ms = Math.max(0, Math.round(s * 1000)); return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms % 3600000 / 60000)) + ':' + pad(Math.floor(ms % 60000 / 1000)) + ',' + String(ms % 1000).padStart(3, '0'); };
        let at = 0;
        const body = sents.map(function (s, i) {
          const dur = Math.max(1.5, Math.min(6, s.split(/\s+/).length / 2.5));
          const line = (i + 1) + '\n' + tm(at) + ' --> ' + tm(at + dur) + '\n' + s + '\n';
          at += dur;
          return line;
        }).join('\n');
        dl('كلام.srt', body);
      };
    }
  });
})();
