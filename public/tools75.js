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

  reg('audioeditor', 'محرر الصوت', '🎚', {
    body: function () {
      return '<div class="hint">افتح ملف صوت (mp3 · wav · m4a · ogg)، اختار جزء بالماوس على الموجة، وتقدر تقصّه أو تمسحه أو تحط تدرّج صوت، وتنزّل الناتج WAV. كل الشغل جوه المتصفح.</div>' +
        '<div class="filerow"><input type="file" id="aeFile" accept="audio/*" /></div>' +
        '<div class="pbox"><b>الموجة</b><canvas id="aeWave" width="720" height="160" style="width:100%;height:auto;border-radius:12px;background:rgba(255,255,255,.03);cursor:crosshair"></canvas>' +
        '<div id="aeInfo" class="hint">لسه مفيش ملف.</div></div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="aeStart" type="number" step="0.05" min="0" style="' + INP + ';flex:1;min-width:0" placeholder="من (ث)" /><input id="aeEnd" type="number" step="0.05" min="0" style="' + INP + ';flex:1;min-width:0" placeholder="إلى (ث)" /></div>' +
        '<div class="filerow" style="gap:6px;margin-top:6px"><button type="button" id="aeKeep" class="ghost">✂ احتفظ بالمحدد</button><button type="button" id="aeCut" class="ghost">🗑 امسح المحدد</button></div>' +
        '<div class="filerow" style="gap:6px;margin-top:6px"><button type="button" id="aeFadeIn" class="ghost">↗ تدرّج دخول</button><button type="button" id="aeFadeOut" class="ghost">↘ تدرّج خروج</button><button type="button" id="aeUndo" class="ghost">↶ تراجع</button></div>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:6px"><span class="hint">مستوى الصوت</span><input id="aeVol" type="range" min="0" max="200" value="100" style="flex:1" /><span id="aeVolN" class="hint">100%</span></div>' +
        '<div class="filerow" style="margin-top:6px"><button type="button" id="aePlay" class="ghost">▶ اسمع</button><button type="button" id="aeDl" class="genbtn" style="flex:1;min-width:0">⬇ نزّل WAV</button></div>' +
        '<div id="aeMsg" class="hint"></div>';
    },
    bind: function () {
      const f = $('#aeFile');
      if (!f) return;
      let ctx = null, buf = null, history = [], audio = null;
      const wave = $('#aeWave');
      const draw = function () {
        const c = wave.getContext('2d');
        c.clearRect(0, 0, wave.width, wave.height);
        if (!buf) return;
        const data = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / wave.width));
        const mid = wave.height / 2;
        c.strokeStyle = '#a78bfa';
        c.lineWidth = 1;
        c.beginPath();
        for (let x = 0; x < wave.width; x++) {
          let min = 1, max = -1;
          for (let i = 0; i < step; i++) {
            const v = data[x * step + i] || 0;
            if (v < min) min = v;
            if (v > max) max = v;
          }
          c.moveTo(x + 0.5, mid + min * mid);
          c.lineTo(x + 0.5, mid + max * mid);
        }
        c.stroke();
        const s = Number(val('#aeStart')) || 0, e = Number(val('#aeEnd')) || 0;
        if (e > s) {
          const x1 = (s / buf.duration) * wave.width, x2 = (e / buf.duration) * wave.width;
          c.fillStyle = 'rgba(139,92,246,.22)';
          c.fillRect(x1, 0, x2 - x1, wave.height);
        }
      };
      const info = function () {
        if (!buf) { say('#aeInfo', 'لسه مفيش ملف.'); return; }
        say('#aeInfo', secs(buf.duration) + ' · ' + buf.numberOfChannels + ' قناة · ' + Math.round(buf.sampleRate / 1000) + ' كيلوهرتز');
      };
      const push = function () {
        if (!buf) return;
        history.push(buf);
        if (history.length > 12) history.shift();
      };
      f.onchange = async function () {
        const file = f.files && f.files[0];
        if (!file) return;
        say('#aeMsg', 'بيفتح…');
        try {
          const ab = await file.arrayBuffer();
          ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
          buf = await ctx.decodeAudioData(ab);
          history = [];
          $('#aeStart').value = '0';
          $('#aeEnd').value = String(Math.round(buf.duration * 100) / 100);
          draw();
          info();
          say('#aeMsg', 'الملف اتفتح.');
        } catch (e) {
          say('#aeMsg', 'تعذر فتح الملف — جرّب mp3 أو wav.');
        }
      };
      let dragging = false;
      const pos = function (ev) {
        const r = wave.getBoundingClientRect();
        const x = Math.max(0, Math.min(r.width, (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left));
        return (x / r.width) * (buf ? buf.duration : 0);
      };
      const startDrag = function (ev) {
        if (!buf) return;
        dragging = true;
        const t = pos(ev);
        $('#aeStart').value = String(Math.round(t * 100) / 100);
        $('#aeEnd').value = String(Math.round(t * 100) / 100);
        draw();
      };
      const moveDrag = function (ev) {
        if (!dragging || !buf) return;
        ev.preventDefault();
        const t = pos(ev);
        const s = Number(val('#aeStart')) || 0;
        $('#aeEnd').value = String(Math.round(Math.max(t, s) * 100) / 100);
        draw();
      };
      const endDrag = function () { dragging = false; };
      wave.addEventListener('mousedown', startDrag);
      wave.addEventListener('mousemove', moveDrag);
      window.addEventListener('mouseup', endDrag);
      wave.addEventListener('touchstart', startDrag);
      wave.addEventListener('touchmove', moveDrag);
      wave.addEventListener('touchend', endDrag);
      $('#aeStart').oninput = draw;
      $('#aeEnd').oninput = draw;
      const range = function () {
        const s = Math.max(0, Number(val('#aeStart')) || 0);
        const e = Math.min(buf ? buf.duration : 0, Number(val('#aeEnd')) || 0);
        return { s: s, e: e };
      };
      $('#aeKeep').onclick = function () {
        if (!buf) { say('#aeMsg', 'افتح ملف الأول.'); return; }
        const r = range();
        if (r.e - r.s < 0.05) { say('#aeMsg', 'اختار جزء أطول من 0.05 ثانية.'); return; }
        push();
        buf = sliceBuf(ctx, buf, r.s, r.e);
        $('#aeStart').value = '0';
        $('#aeEnd').value = String(Math.round(buf.duration * 100) / 100);
        draw(); info();
        say('#aeMsg', 'اتحفظ المحدد بس — الطول بقى ' + secs(buf.duration));
      };
      $('#aeCut').onclick = function () {
        if (!buf) { say('#aeMsg', 'افتح ملف الأول.'); return; }
        const r = range();
        if (r.e - r.s < 0.02) { say('#aeMsg', 'اختار جزء أطول.'); return; }
        push();
        const a = sliceBuf(ctx, buf, 0, r.s);
        const b = sliceBuf(ctx, buf, r.e, buf.duration);
        buf = joinBuf(ctx, a, b);
        $('#aeStart').value = '0';
        $('#aeEnd').value = String(Math.round(buf.duration * 100) / 100);
        draw(); info();
        say('#aeMsg', 'اتمسح المحدد — الطول بقى ' + secs(buf.duration));
      };
      const fade = function (kind) {
        if (!buf) { say('#aeMsg', 'افتح ملف الأول.'); return; }
        const r = range();
        const len = Math.max(1, Math.floor((r.e - r.s) * buf.sampleRate));
        push();
        const out = sliceBuf(ctx, buf, 0, buf.duration);
        for (let c = 0; c < out.numberOfChannels; c++) {
          const d = out.getChannelData(c);
          const from = Math.floor(r.s * out.sampleRate);
          for (let i = 0; i < len; i++) {
            const k = kind === 'in' ? i / len : 1 - i / len;
            const idx = from + i;
            if (idx < d.length) d[idx] = d[idx] * k;
          }
        }
        buf = out;
        draw();
        say('#aeMsg', kind === 'in' ? 'تدرّج دخول على المحدد.' : 'تدرّج خروج على المحدد.');
      };
      $('#aeFadeIn').onclick = function () { fade('in'); };
      $('#aeFadeOut').onclick = function () { fade('out'); };
      $('#aeUndo').onclick = function () {
        if (!history.length) { say('#aeMsg', 'مفيش خطوة ترجع لها.'); return; }
        buf = history.pop();
        $('#aeEnd').value = String(Math.round(buf.duration * 100) / 100);
        draw(); info();
        say('#aeMsg', 'رجعت خطوة.');
      };
      $('#aeVol').oninput = function () {
        say('#aeVolN', val('#aeVol') + '%');
        if (audio) audio.volume = Math.min(1, Number(val('#aeVol')) / 100);
      };
      $('#aePlay').onclick = async function () {
        if (!buf) { say('#aeMsg', 'افتح ملف الأول.'); return; }
        if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
        const blob = encodeWav(buf);
        audio = new Audio(URL.createObjectURL(blob));
        audio.volume = Math.min(1, Number(val('#aeVol')) / 100);
        try { await audio.play(); say('#aeMsg', 'بيشتغل…'); } catch (e) { say('#aeMsg', 'المتصفح منع التشغيل — دوس تاني.'); }
      };
      $('#aeDl').onclick = function () {
        if (!buf) { say('#aeMsg', 'افتح ملف الأول.'); return; }
        const gain = Number(val('#aeVol')) / 100;
        let out = buf;
        if (gain !== 1) {
          out = sliceBuf(ctx, buf, 0, buf.duration);
          for (let c = 0; c < out.numberOfChannels; c++) {
            const d = out.getChannelData(c);
            for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * gain));
          }
        }
        dl('صوت-معدّل.wav', encodeWav(out));
        say('#aeMsg', 'نزل WAV (' + secs(out.duration) + ').');
      };
    }
  });

  // ── محرر الفيديو ─────────────────────────────────────────────────────────
  reg('videoeditor', 'محرر الفيديو', '🎬', {
    body: function () {
      return '<div class="hint">افتح فيديو، حدّد بدايته ونهايته، اكتب نص يظهر فوقه، اختار مقاس (9:16 للريلز أو 1:1)، وبعدين صدّر المقطع. التصدير بيتم بالمتصفح بصيغة WebM.</div>' +
        '<div class="filerow"><input type="file" id="veFile" accept="video/*" /></div>' +
        '<div class="pbox"><video id="veVid" controls playsinline style="width:100%;border-radius:12px;background:#000"></video>' +
        '<div id="veInfo" class="hint">لسه مفيش فيديو.</div></div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><input id="veStart" type="number" step="0.1" min="0" style="' + INP + ';flex:1;min-width:0" placeholder="من (ث)" /><input id="veEnd" type="number" step="0.1" min="0" style="' + INP + ';flex:1;min-width:0" placeholder="إلى (ث)" /></div>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:6px"><input id="veText" style="' + INP + ';flex:1;min-width:0" placeholder="نص فوق الفيديو (اختياري)" /></div>' +
        '<div class="filerow" style="gap:6px;align-items:center;margin-top:6px"><select id="veRatio" style="' + INP + ';max-width:150px"><option value="orig">المقاس الأصلي</option><option value="9:16">9:16 ريلز</option><option value="1:1">1:1 مربع</option><option value="16:9">16:9</option></select>' +
        '<select id="veSpeed" style="' + INP + ';max-width:120px"><option value="1">سرعة عادية</option><option value="0.75">أبطأ 0.75×</option><option value="1.5">أسرع 1.5×</option><option value="2">أسرع 2×</option></select></div>' +
        '<div class="filerow" style="margin-top:6px"><button type="button" id="vePreview" class="ghost">▶ معاينة المقطع</button><button type="button" id="veExport" class="genbtn" style="flex:1;min-width:0">⬇ تصدير</button></div>' +
        '<div class="pbox"><b>الناتج</b><div id="veOut" class="hint">—</div></div>' +
        '<div id="veMsg" class="hint"></div>';
    },
    bind: function () {
      const f = $('#veFile');
      if (!f) return;
      const vid = $('#veVid');
      let url = null, recording = false;
      const info = function () {
        if (!vid || !vid.duration) return;
        say('#veInfo', secs(vid.duration) + ' · ' + vid.videoWidth + '×' + vid.videoHeight);
      };
      f.onchange = function () {
        const file = f.files && f.files[0];
        if (!file) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(file);
        vid.src = url;
        vid.onloadedmetadata = function () {
          info();
          $('#veStart').value = '0';
          $('#veEnd').value = String(Math.round(vid.duration * 10) / 10);
          say('#veMsg', 'الفيديو اتفتح.');
        };
      };
      const range = function () {
        const s = Math.max(0, Number(val('#veStart')) || 0);
        const e = Math.min(vid.duration || 0, Number(val('#veEnd')) || 0);
        return { s: s, e: e };
      };
      $('#vePreview').onclick = function () {
        if (!vid.src) { say('#veMsg', 'افتح فيديو الأول.'); return; }
        const r = range();
        vid.currentTime = r.s;
        vid.playbackRate = Number(val('#veSpeed')) || 1;
        vid.play();
        const stopAt = function () { if (vid.currentTime >= r.e) { vid.pause(); vid.removeEventListener('timeupdate', stopAt); } };
        vid.addEventListener('timeupdate', stopAt);
      };
      $('#veExport').onclick = async function () {
        if (!vid.src) { say('#veMsg', 'افتح فيديو الأول.'); return; }
        if (recording) return;
        const r = range();
        if (r.e - r.s < 0.2) { say('#veMsg', 'اختار مقطع أطول من 0.2 ثانية.'); return; }
        if (!window.MediaRecorder || !vid.captureStream && !vid.mozCaptureStream) { say('#veMsg', 'المتصفح ده مش بيدعم تصدير الفيديو.'); return; }
        recording = true;
        say('#veMsg', 'بيصدّر… سيبه شغال لحد ما يخلص.');
        const ratio = val('#veRatio');
        const vw = vid.videoWidth || 720, vh = vid.videoHeight || 1280;
        let W = vw, H = vh;
        if (ratio === '9:16') { W = 720; H = 1280; }
        else if (ratio === '1:1') { W = 720; H = 720; }
        else if (ratio === '16:9') { W = 1280; H = 720; }
        const cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        const cx = cv.getContext('2d');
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
        let raf = 0;
        const loop = function () { if (!recording) return; drawFrame(); raf = requestAnimationFrame(loop); };
        const stream = cv.captureStream(30);
        try {
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          const src = ac.createMediaElementSource(vid);
          const dest = ac.createMediaStreamDestination();
          src.connect(dest);
          src.connect(ac.destination);
          dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
        } catch (e) {}
        let mime = '';
        ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].forEach(function (m) {
          if (!mime && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime = m;
        });
        const chunks = [];
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        rec.onstop = function () {
          recording = false;
          cancelAnimationFrame(raf);
          const blob = new Blob(chunks, { type: 'video/webm' });
          const u = URL.createObjectURL(blob);
          const out = $('#veOut');
          if (out) {
            out.innerHTML = '<video controls src="' + u + '" style="width:100%;border-radius:12px;margin-bottom:6px"></video>' +
              '<button type="button" id="veDl" class="ghost">⬇ نزّل WebM</button> ' +
              '<span class="hint">' + Math.max(1, Math.round(blob.size / 1024)) + ' ك.ب</span>';
            const b = $('#veDl');
            if (b) b.onclick = function () { const a = document.createElement('a'); a.href = u; a.download = 'مقطع.webm'; document.body.append(a); a.click(); setTimeout(function () { a.remove(); }, 1000); };
          }
          say('#veMsg', 'خلص التصدير (' + secs(r.e - r.s) + ').');
        };
        vid.currentTime = r.s;
        vid.playbackRate = Number(val('#veSpeed')) || 1;
        vid.muted = false;
        loop();
        rec.start();
        await vid.play().catch(function () {});
        const check = setInterval(function () {
          if (vid.currentTime >= r.e || vid.ended) {
            clearInterval(check);
            vid.pause();
            try { rec.stop(); } catch (e) {}
          }
        }, 120);
        window.__veCheck = check;
      };
    }
  });

  // ── تحويل الكلام لنص ─────────────────────────────────────────────────────
  reg('speechtext', 'الكلام لنص', '🗣', {
    body: function () {
      return '<div class="hint">بيسمع من الميكروفون ويكتب اللي بتقوله. شغال على Chrome وEdge (كمبيوتر أو أندرويد) — مش شغال على فايرفوكس. الصوت بيتحوّل عند المتصفح نفسه، مش بيتخزن عندنا.</div>' +
        '<div class="filerow" style="gap:6px;align-items:center"><select id="stLang" style="' + INP + ';max-width:160px"><option value="ar-EG">عربي (مصر)</option><option value="ar-SA">عربي (السعودية)</option><option value="en-US">إنجليزي</option><option value="fr-FR">فرنسي</option></select>' +
        '<button type="button" id="stGo" class="genbtn" style="flex:1;min-width:0">🎤 ابدأ الاستماع</button>' +
        '<button type="button" id="stStop" class="ghost" style="flex:0 0 auto;width:auto">■ وقف</button></div>' +
        '<div class="pbox"><b>النص</b><textarea id="stText" rows="7" style="' + INP + '" placeholder="الكلام هيظهر هنا…"></textarea>' +
        '<div id="stInfo" class="hint">لسه مفيش تسجيل.</div></div>' +
        '<div class="filerow" style="gap:6px"><button type="button" id="stCopy" class="ghost">نسخ</button><button type="button" id="stTxt" class="ghost">⬇ TXT</button><button type="button" id="stSrt" class="ghost">⬇ SRT</button></div>' +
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
          go.textContent = '🎤 ابدأ الاستماع';
          say('#stInfo', 'خلص — ' + ($('#stText').value.trim() ? 'النص جاهز.' : 'مفيش كلام اتسجل.'));
        };
        try { rec.start(); go.textContent = '● بيسمع…'; } catch (e) { say('#stMsg', 'مقدرتش أبدأ — جرّب تاني.'); rec = null; }
      };
      $('#stStop').onclick = function () {
        if (!rec) { say('#stMsg', 'مفيش استماع شغال.'); return; }
        try { rec.stop(); } catch (e) {}
      };
      $('#stCopy').onclick = async function () {
        try { await navigator.clipboard.writeText(val('#stText')); say('#stMsg', 'اتنسخ.'); } catch (e) { say('#stMsg', 'تعذر النسخ.'); }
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
        const tm = (s) => pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(Math.floor(s % 60)) + ',' + String(Math.round((s % 1) * 1000)).padStart(3, '0');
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
