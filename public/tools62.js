// أدوات التصميم والوقت والتنظيم. كل حاجة بتشتغل على الجهاز، والملفات بتتحمّل من المتصفح مباشرة.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (sel, text) => { const e = $(sel); if (e) e.textContent = text || ''; };
  const val = (sel) => { const e = $(sel); return e ? String(e.value || '') : ''; };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) { try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e2) { return false; } }
  };
  const dl = (name, text, type) => {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const reg = (id, title, icon, def) => { if (window.registerTool) window.registerTool(id, title, icon, def); };
  const num = (v) => { const n = Number(String(v).trim()); return isFinite(n) ? n : null; };

  // ---- ألوان ---------------------------------------------------------------------------------
  function hex2rgb(h) {
    let s = String(h).trim().replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
  }
  const lum = (c) => { const a = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };

  reg('colorconv', 'محوّل الألوان', '🎨', {
    body: function () {
      return '<div class="pbox"><b>اللون</b><div class="filerow"><input id="ccHex" placeholder="#7C5CFF"><input id="ccPick" type="color" value="#7c5cff" style="max-width:70px"></div></div>' +
        '<div class="filerow"><button type="button" id="ccGo" class="genbtn">حوّل</button></div>' +
        '<div style="height:54px;border-radius:12px;margin:10px 0;border:1px solid rgba(255,255,255,.15)" id="ccSw"></div>' +
        '<div class="facts" id="ccOut" hidden></div><div id="ccMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#ccGo'), pick = $('#ccPick');
      const run = function (hex) {
        const rgb = hex2rgb(hex);
        if (!rgb) { say('#ccMsg', 'اكتب HEX سليم زي #7C5CFF.'); return; }
        const h = rgb2hsl(rgb.r, rgb.g, rgb.b);
        const sw = $('#ccSw'); if (sw) sw.style.background = rgb2hex(rgb.r, rgb.g, rgb.b);
        const out = $('#ccOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div>HEX: <b>' + rgb2hex(rgb.r, rgb.g, rgb.b).toUpperCase() + '</b></div>' +
            '<div>RGB: rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')</div>' +
            '<div>HSL: hsl(' + h.h + ', ' + h.s + '%, ' + h.l + '%)</div>' +
            '<div>سطوع نسبي: ' + lum(rgb).toFixed(3) + '</div>';
        }
        say('#ccMsg', '');
      };
      if (go) go.onclick = function () { run(val('#ccHex') || val('#ccPick')); };
      if (pick) pick.oninput = function () { const e = $('#ccHex'); if (e) e.value = pick.value; run(pick.value); };
      const hx = $('#ccHex'); if (hx) hx.oninput = function () { if (/^#?[0-9a-fA-F]{6}$/.test(hx.value)) run(hx.value); };
      run(val('#ccHex') || '#7c5cff');
    }
  });

  reg('contrast', 'فحص التباين', '◐', {
    body: function () {
      return '<div class="pbox"><b>لون النص</b><input id="ctA" value="#ffffff"></div>' +
        '<div class="pbox"><b>لون الخلفية</b><input id="ctB" value="#7c5cff"></div>' +
        '<div class="filerow"><button type="button" id="ctGo" class="genbtn">افحص</button></div>' +
        '<div id="ctPrev" style="padding:16px;border-radius:12px;margin:10px 0;font-weight:700">نص تجريبي</div>' +
        '<div class="facts" id="ctOut" hidden></div><div id="ctMsg" class="hint"></div>' +
        '<div class="hint">المعيار WCAG: 4.5:1 للنص العادي (AA) و3:1 للنص الكبير، و7:1 للـ AAA.</div>';
    },
    bind: function () {
      const go = $('#ctGo');
      if (!go) return;
      go.onclick = function () {
        const a = hex2rgb(val('#ctA')), b = hex2rgb(val('#ctB'));
        if (!a || !b) { say('#ctMsg', 'اكتب لونين HEX سليمين.'); return; }
        const l1 = lum(a), l2 = lum(b);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const pv = $('#ctPrev');
        if (pv) { pv.style.background = rgb2hex(b.r, b.g, b.b); pv.style.color = rgb2hex(a.r, a.g, a.b); }
        const out = $('#ctOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>التباين: ' + ratio.toFixed(2) + ':1</b></div>' +
            '<div>نص عادي AA (4.5): ' + (ratio >= 4.5 ? 'ينفع ✓' : 'مش كفاية ✗') + '</div>' +
            '<div>نص كبير AA (3): ' + (ratio >= 3 ? 'ينفع ✓' : 'مش كفاية ✗') + '</div>' +
            '<div>AAA (7): ' + (ratio >= 7 ? 'ينفع ✓' : 'مش كفاية ✗') + '</div>';
        }
        say('#ctMsg', '');
      };
    }
  });

  reg('palette', 'لوحة ألوان', '🌈', {
    body: function () {
      return '<div class="pbox"><b>اللون الأساسي</b><div class="filerow"><input id="plHex" value="#7c5cff"><input id="plPick" type="color" value="#7c5cff" style="max-width:70px"></div></div>' +
        '<div class="filerow"><button type="button" id="plGo" class="genbtn">ولّد اللوحة</button><button type="button" id="plCp" class="ghost">انسخ الأكواد</button></div>' +
        '<div id="plSw" class="filerow" style="flex-wrap:wrap;gap:8px"></div>' +
        '<div class="facts" id="plOut" hidden></div><div id="plMsg" class="hint"></div>';
    },
    bind: function () {
      const run = function () {
        const rgb = hex2rgb(val('#plHex') || val('#plPick'));
        if (!rgb) { say('#plMsg', 'اكتب HEX سليم.'); return; }
        const h = rgb2hsl(rgb.r, rgb.g, rgb.b);
        const shades = [90, 75, 60, 45, 30].map((l) => hsl2rgb(h.h, h.s, l));
        const comp = hsl2rgb(h.h + 180, h.s, h.l);
        const ana = [hsl2rgb(h.h - 30, h.s, h.l), hsl2rgb(h.h + 30, h.s, h.l)];
        const all = [rgb].concat(shades, [comp], ana);
        const hexes = all.map((c) => rgb2hex(c.r, c.g, c.b));
        const sw = $('#plSw');
        if (sw) sw.innerHTML = hexes.map((x) => '<div style="width:52px;height:52px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:' + x + '"></div>').join('');
        const out = $('#plOut');
        if (out) { out.hidden = false; out.innerHTML = '<div style="word-break:break-all">' + hexes.join(' · ') + '</div>'; out.dataset.v = hexes.join('\n'); }
        say('#plMsg', '');
      };
      const g = $('#plGo'); if (g) g.onclick = run;
      const p = $('#plPick'); if (p) p.oninput = function () { const e = $('#plHex'); if (e) e.value = p.value; run(); };
      const c = $('#plCp');
      if (c) c.onclick = async function () { const v = $('#plOut') && $('#plOut').dataset.v; if (!v) { say('#plMsg', 'ولّد الأول.'); return; } say('#plMsg', (await copy(v)) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
      run();
    }
  });

  reg('shadow', 'مولّد الظل', '🫥', {
    body: function () {
      const r = (id, label, min, max, v) => '<div class="pbox"><b>' + label + ' (' + v + ')</b><input id="' + id + '" type="range" min="' + min + '" max="' + max + '" value="' + v + '"></div>';
      return r('shX', 'إزاحة أفقية', -40, 40, 0) + r('shY', 'إزاحة رأسية', -40, 40, 10) + r('shB', 'تمويه', 0, 80, 24) + r('shS', 'انتشار', -20, 40, 0) +
        '<div class="pbox"><b>اللون</b><div class="filerow"><input id="shC" value="#7c5cff"><input id="shO" type="range" min="0" max="100" value="45" style="flex:1"></div></div>' +
        '<div id="shPrev" style="height:110px;border-radius:16px;background:#171326;margin:12px 0;display:flex;align-items:center;justify-content:center;color:#cfc6ff">معاينة</div>' +
        '<div class="pbox"><b>الكود</b><textarea id="shOut" rows="2" readonly></textarea></div>' +
        '<div class="filerow"><button type="button" id="shCp" class="genbtn">انسخ CSS</button></div><div id="shMsg" class="hint"></div>';
    },
    bind: function () {
      const upd = function () {
        const x = Number(val('#shX')), y = Number(val('#shY')), b = Number(val('#shB')), s = Number(val('#shS'));
        const o = Number(val('#shO')) / 100;
        const c = hex2rgb(val('#shC')) || { r: 124, g: 92, b: 255 };
        const css = 'box-shadow: ' + x + 'px ' + y + 'px ' + b + 'px ' + s + 'px rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + o + ');';
        const pv = $('#shPrev'); if (pv) pv.style.boxShadow = x + 'px ' + y + 'px ' + b + 'px ' + s + 'px rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + o + ')';
        const out = $('#shOut'); if (out) out.value = css;
      };
      ['#shX', '#shY', '#shB', '#shS', '#shO', '#shC'].forEach(function (s) { const e = $(s); if (e) e.oninput = upd; });
      upd();
      const c = $('#shCp');
      if (c) c.onclick = async function () { say('#shMsg', (await copy(val('#shOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  reg('gradient', 'مولّد التدرّج', '🌅', {
    body: function () {
      return '<div class="pbox"><b>اللون الأول</b><input id="gdA" value="#7c5cff"></div>' +
        '<div class="pbox"><b>اللون التاني</b><input id="gdB" value="#22d3ee"></div>' +
        '<div class="pbox"><b>الزاوية (0-360)</b><input id="gdAng" type="range" min="0" max="360" value="135"></div>' +
        '<div id="gdPrev" style="height:120px;border-radius:16px;margin:12px 0"></div>' +
        '<div class="pbox"><b>الكود</b><textarea id="gdOut" rows="2" readonly></textarea></div>' +
        '<div class="filerow"><button type="button" id="gdCp" class="genbtn">انسخ CSS</button></div><div id="gdMsg" class="hint"></div>';
    },
    bind: function () {
      const upd = function () {
        const a = val('#gdA') || '#000000', b = val('#gdB') || '#ffffff', ang = Number(val('#gdAng'));
        const css = 'background: linear-gradient(' + ang + 'deg, ' + a + ', ' + b + ');';
        const pv = $('#gdPrev'); if (pv) pv.style.background = 'linear-gradient(' + ang + 'deg, ' + a + ', ' + b + ')';
        const out = $('#gdOut'); if (out) out.value = css;
      };
      ['#gdA', '#gdB', '#gdAng'].forEach(function (s) { const e = $(s); if (e) e.oninput = upd; });
      upd();
      const c = $('#gdCp');
      if (c) c.onclick = async function () { say('#gdMsg', (await copy(val('#gdOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  reg('radius', 'مولّد الحواف', '⬭', {
    body: function () {
      const r = (id, label) => '<div class="pbox"><b>' + label + '</b><input id="' + id + '" type="range" min="0" max="80" value="18"></div>';
      return r('rd1', 'أعلى يمين') + r('rd2', 'أعلى شمال') + r('rd3', 'أسفل شمال') + r('rd4', 'أسفل يمين') +
        '<div id="rdPrev" style="height:110px;background:#2a2350;margin:12px 0;border:1px solid rgba(255,255,255,.14)"></div>' +
        '<div class="pbox"><b>الكود</b><textarea id="rdOut" rows="2" readonly></textarea></div>' +
        '<div class="filerow"><button type="button" id="rdCp" class="genbtn">انسخ CSS</button></div><div id="rdMsg" class="hint"></div>';
    },
    bind: function () {
      const upd = function () {
        const a = Number(val('#rd1')), b = Number(val('#rd2')), c = Number(val('#rd3')), d = Number(val('#rd4'));
        const css = 'border-radius: ' + a + 'px ' + b + 'px ' + c + 'px ' + d + 'px;';
        const pv = $('#rdPrev'); if (pv) pv.style.borderRadius = a + 'px ' + b + 'px ' + c + 'px ' + d + 'px';
        const out = $('#rdOut'); if (out) out.value = css;
      };
      ['#rd1', '#rd2', '#rd3', '#rd4'].forEach(function (s) { const e = $(s); if (e) e.oninput = upd; });
      upd();
      const c = $('#rdCp');
      if (c) c.onclick = async function () { say('#rdMsg', (await copy(val('#rdOut'))) ? 'اتنسخ.' : 'النسخ مش متاح.'); };
    }
  });

  reg('rem', 'محوّل المقاسات', '📏', {
    body: function () {
      return '<div class="pbox"><b>حجم الخط الأساسي (px)</b><input id="rmBase" inputmode="decimal" value="16"></div>' +
        '<div class="pbox"><b>القيمة</b><input id="rmVal" inputmode="decimal" value="24"></div>' +
        '<div class="filerow"><button type="button" id="rmPx" class="genbtn">px → rem</button><button type="button" id="rmRem" class="ghost">rem → px</button></div>' +
        '<div class="facts" id="rmOut" hidden></div><div id="rmMsg" class="hint"></div>';
    },
    bind: function () {
      const a = $('#rmPx'), b = $('#rmRem');
      const base = () => num(val('#rmBase')) || 16;
      if (a) a.onclick = function () {
        const v = num(val('#rmVal')); if (v === null) { say('#rmMsg', 'اكتب رقم.'); return; }
        const out = $('#rmOut'); if (out) { out.hidden = false; out.innerHTML = '<div><b>' + (v / base()).toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + 'rem</b></div><div class="hint">' + v + 'px ÷ ' + base() + '</div>'; }
        say('#rmMsg', '');
      };
      if (b) b.onclick = function () {
        const v = num(val('#rmVal')); if (v === null) { say('#rmMsg', 'اكتب رقم.'); return; }
        const out = $('#rmOut'); if (out) { out.hidden = false; out.innerHTML = '<div><b>' + (v * base()).toFixed(2) + 'px</b></div><div class="hint">' + v + 'rem × ' + base() + '</div>'; }
        say('#rmMsg', '');
      };
    }
  });

  reg('avatar', 'أفاتار بالحروف', '🙂', {
    body: function () {
      return '<div class="pbox"><b>الحروف</b><input id="avT" maxlength="3" value="مح"></div>' +
        '<div class="pbox"><b>اللون</b><div class="filerow"><input id="avC" value="#7c5cff"><input id="avPick" type="color" value="#7c5cff" style="max-width:70px"></div></div>' +
        '<div id="avPrev" style="display:flex;justify-content:center;margin:14px 0"></div>' +
        '<div class="filerow"><button type="button" id="avGo" class="genbtn">ولّد SVG</button><button type="button" id="avDl" class="ghost">نزّل</button></div>' +
        '<div class="pbox"><b>SVG</b><textarea id="avOut" rows="4" readonly></textarea></div><div id="avMsg" class="hint"></div>';
    },
    bind: function () {
      const build = function () {
        const t = (val('#avT') || '؟').slice(0, 3);
        const c = hex2rgb(val('#avC') || val('#avPick')) || { r: 124, g: 92, b: 255 };
        const hex = rgb2hex(c.r, c.g, c.b);
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">' +
          '<rect width="200" height="200" rx="100" fill="' + hex + '"/>' +
          '<text x="100" y="100" text-anchor="middle" dominant-baseline="central" font-family="system-ui,Segoe UI,Tahoma" font-size="86" font-weight="700" fill="#ffffff">' + esc(t) + '</text></svg>';
        const pv = $('#avPrev'); if (pv) pv.innerHTML = svg;
        const out = $('#avOut'); if (out) out.value = svg;
        return svg;
      };
      const g = $('#avGo'); if (g) g.onclick = function () { build(); say('#avMsg', 'جاهز — تقدر تنزّله.'); };
      const p = $('#avPick'); if (p) p.oninput = function () { const e = $('#avC'); if (e) e.value = p.value; build(); };
      const t = $('#avT'); if (t) t.oninput = build;
      const d = $('#avDl'); if (d) d.onclick = function () { dl('avatar.svg', build(), 'image/svg+xml'); };
      build();
    }
  });

  // ---- وقت -----------------------------------------------------------------------------------
  reg('tz', 'المناطق الزمنية', '🌍', {
    body: function () {
      const zones = ['Africa/Cairo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Istanbul', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo', 'America/New_York', 'America/Los_Angeles', 'America/Sao_Paulo', 'Australia/Sydney', 'UTC'];
      return '<div class="pbox"><b>الساعة في العالم دلوقتي</b></div>' +
        '<div class="facts" id="tzNow"></div>' +
        '<div class="sty-h">حوّل وقت بين منطقتين</div>' +
        '<div class="pbox"><b>الوقت</b><input id="tzAt" type="datetime-local"></div>' +
        '<div class="pbox"><b>من</b><select id="tzFrom">' + zones.map((z) => '<option>' + z + '</option>').join('') + '</select></div>' +
        '<div class="pbox"><b>إلى</b><select id="tzTo">' + zones.map((z, i) => '<option' + (i === 1 ? ' selected' : '') + '>' + z + '</option>').join('') + '</select></div>' +
        '<div class="filerow"><button type="button" id="tzGo" class="genbtn">حوّل</button></div>' +
        '<div class="facts" id="tzOut" hidden></div><div id="tzMsg" class="hint"></div>';
    },
    bind: function () {
      const zones = [
        ['Africa/Cairo', 'القاهرة'], ['Europe/London', 'لندن'], ['Europe/Paris', 'باريس'], ['Europe/Berlin', 'برلين'],
        ['Europe/Istanbul', 'إسطنبول'], ['Asia/Riyadh', 'الرياض'], ['Asia/Dubai', 'دبي'], ['Asia/Karachi', 'كراتشي'],
        ['Asia/Kolkata', 'دلهي'], ['Asia/Shanghai', 'بكين'], ['Asia/Tokyo', 'طوكيو'], ['America/New_York', 'نيويورك'],
        ['America/Los_Angeles', 'لوس أنجلوس'], ['America/Sao_Paulo', 'ساو باولو'], ['Australia/Sydney', 'سيدني'], ['UTC', 'UTC']
      ];
      const dayKey = function (d, zone) {
        try { return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch (e) { return ''; }
      };
      const tick = function () {
        const box = $('#tzNow'); if (!box) return;
        const now = new Date();
        const here = dayKey(now, 'Africa/Cairo');
        box.innerHTML = zones.map(function (z) {
          let t = '—', mark = '';
          try { t = now.toLocaleTimeString('en-GB', { timeZone: z[0], hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) {}
          const there = dayKey(now, z[0]);
          if (here && there && there !== here) {
            const diff = (new Date(there + 'T00:00:00Z') - new Date(here + 'T00:00:00Z')) / 86400000;
            mark = diff > 0 ? ' <span class="hint">(بكرة)</span>' : ' <span class="hint">(امبارح)</span>';
          }
          return '<div style="display:flex;justify-content:space-between;gap:8px"><span>' + esc(z[1]) + '</span><b style="font-variant-numeric:tabular-nums">' + esc(t) + mark + '</b></div>';
        }).join('');
      };
      tick();
      window.__tzTimer = setInterval(tick, 15000);
      const go = $('#tzGo');
      if (!go) return;
      go.onclick = function () {
        const v = val('#tzAt');
        if (!v) { say('#tzMsg', 'اختار وقت الأول.'); return; }
        const from = val('#tzFrom'), to = val('#tzTo');
        const asUtc = function (localStr, zone) {
          const guess = new Date(localStr + 'Z');
          const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(guess);
          const get = (t) => Number((parts.find((p) => p.type === t) || {}).value);
          const asZone = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
          return new Date(guess.getTime() + (guess.getTime() - asZone));
        };
        const utc = asUtc(v, from);
        const out = $('#tzOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + esc(utc.toLocaleString('ar-EG', { timeZone: to, dateStyle: 'full', timeStyle: 'short' })) + '</b></div>' +
            '<div class="hint">' + esc(from) + ' → ' + esc(to) + '</div>';
        }
        say('#tzMsg', '');
      };
    }
  });

  reg('timer', 'مؤقّت التركيز', '⏳', {
    body: function () {
      return '<div class="pbox"><b>الدقائق</b><input id="tmMin" type="number" min="1" max="180" value="25"></div>' +
        '<div class="facts" id="tmShow" style="text-align:center;font-size:34px;font-weight:800">25:00</div>' +
        '<div class="filerow"><button type="button" id="tmStart" class="genbtn">ابدأ</button><button type="button" id="tmPause" class="ghost">وقف مؤقت</button><button type="button" id="tmReset" class="ghost">من الأول</button></div>' +
        '<div id="tmMsg" class="hint"></div><div class="hint">المؤقّت بيكمّل من مكانه لو عملت تحديث للصفحة أو قفلت التطبيق ورجعت.</div>';
    },
    bind: function () {
      let left = 25 * 60, id = null;
      // وقت النهاية محفوظ على الجهاز، فالتحديث مش بيرجّع المؤقّت من الأول.
      const KEY = 'focusTimer1';
      const saveState = function () {
        try {
          if (id) localStorage.setItem(KEY, JSON.stringify({ end: Date.now() + left * 1000 }));
          else localStorage.removeItem(KEY);
        } catch (e) {}
      };
      const show = function () {
        const m = Math.floor(left / 60), s = left % 60;
        const e = $('#tmShow'); if (e) e.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      };
      const stop = function () { if (id) { clearInterval(id); id = null; } saveState(); };
      const beep = function () {
        try {
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          const o = ac.createOscillator(), g = ac.createGain();
          o.connect(g); g.connect(ac.destination);
          o.frequency.value = 880; g.gain.value = 0.15;
          o.start(); setTimeout(() => { o.stop(); ac.close(); }, 700);
        } catch (e) {}
      };
      const start = $('#tmStart'), pause = $('#tmPause'), reset = $('#tmReset'), minIn = $('#tmMin');
      if (minIn) minIn.oninput = function () { if (!id) { left = Math.max(1, Number(minIn.value) || 25) * 60; show(); } };
      const tick = function () {
        left--;
        show();
        if (left <= 0) { stop(); say('#tmMsg', 'خلص الوقت ✅'); beep(); }
      };
      const run = function () {
        if (id) return;
        id = setInterval(tick, 1000);
        saveState();
      };
      if (start) start.onclick = function () {
        if (id) return;
        say('#tmMsg', 'شغال...');
        run();
      };
      // رجوع من تحديث الصفحة: نكمّل من وقت النهاية المحفوظ.
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (saved && saved.end) {
          const rest = Math.round((saved.end - Date.now()) / 1000);
          if (rest > 0) {
            left = rest;
            show();
            run();
            say('#tmMsg', 'كمّلت من آخر مرة: فاضل ' + Math.floor(left / 60) + ' دقيقة.');
          } else {
            localStorage.removeItem(KEY);
          }
        }
      } catch (e) {}
      if (pause) pause.onclick = function () { stop(); say('#tmMsg', 'متوقف مؤقتًا.'); };
      if (reset) reset.onclick = function () { stop(); left = Math.max(1, Number(val('#tmMin')) || 25) * 60; show(); say('#tmMsg', ''); };
      show();
    }
  });

  reg('dates', 'حساب التواريخ', '📅', {
    body: function () {
      return '<div class="pbox"><b>من تاريخ</b><input id="dtA" type="date"></div>' +
        '<div class="pbox"><b>إلى تاريخ</b><input id="dtB" type="date"></div>' +
        '<div class="filerow"><button type="button" id="dtGo" class="genbtn">احسب الفرق</button></div>' +
        '<div class="facts" id="dtOut" hidden></div><div id="dtMsg" class="hint"></div>';
    },
    bind: function () {
      const b = $('#dtB');
      if (b && !b.value) b.value = new Date().toISOString().slice(0, 10);
      const go = $('#dtGo');
      if (!go) return;
      go.onclick = function () {
        const a = val('#dtA'), bb = val('#dtB');
        if (!a || !bb) { say('#dtMsg', 'اختار التاريخين.'); return; }
        const d1 = new Date(a + 'T00:00:00'), d2 = new Date(bb + 'T00:00:00');
        if (isNaN(d1) || isNaN(d2)) { say('#dtMsg', 'تاريخ غلط.'); return; }
        const days = Math.round((d2 - d1) / 86400000);
        let work = 0;
        const step = days >= 0 ? 1 : -1;
        for (let i = 0; i !== days + step; i += step) {
          const d = new Date(d1.getTime() + i * 86400000);
          const w = d.getDay();
          if (w !== 5 && w !== 6) work++;
        }
        const out = $('#dtOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + Math.abs(days) + ' يوم</b> (' + (days >= 0 ? 'بعد' : 'قبل') + ')</div>' +
            '<div>' + (Math.abs(days) / 7).toFixed(1) + ' أسبوع · ' + (Math.abs(days) / 30.44).toFixed(1) + ' شهر</div>' +
            '<div>أيام عمل (بدون جمعة وسبت): ' + work + '</div>';
        }
        say('#dtMsg', '');
      };
    }
  });

  reg('hijri', 'التاريخ الهجري', '🌙', {
    body: function () {
      return '<div class="pbox"><b>تاريخ ميلادي</b><input id="hjIn" type="date"></div>' +
        '<div class="filerow"><button type="button" id="hjGo" class="genbtn">حوّل للهجري</button></div>' +
        '<div class="facts" id="hjOut" hidden></div><div id="hjMsg" class="hint"></div>' +
        '<div class="hint">التحويل بيستخدم تقويم أم القرى اللي في المتصفح، وممكن يفرق يوم عن التقويم المحلي.</div>';
    },
    bind: function () {
      const go = $('#hjGo');
      if (!go) return;
      go.onclick = function () {
        const v = val('#hjIn');
        if (!v) { say('#hjMsg', 'اختار تاريخ.'); return; }
        const d = new Date(v + 'T12:00:00');
        try {
          const h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { dateStyle: 'full' }).format(d);
          const g = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full' }).format(d);
          const out = $('#hjOut');
          if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(h) + '</b></div><div class="hint">' + esc(g) + '</div>'; }
          say('#hjMsg', '');
        } catch (e) { say('#hjMsg', 'المتصفح ده مش بيدعم التقويم الهجري.'); }
      };
    }
  });

  reg('sleep', 'حاسبة النوم', '😴', {
    body: function () {
      return '<div class="pbox"><b>هتصحى الساعة</b><input id="spWake" type="time" value="07:00"></div>' +
        '<div class="filerow"><button type="button" id="spGo" class="genbtn">احسب أوقات النوم</button></div>' +
        '<div class="facts" id="spOut" hidden></div><div id="spMsg" class="hint"></div>' +
        '<div class="hint">الحساب على دورات نوم 90 دقيقة + 15 دقيقة للدخول في النوم.</div>';
    },
    bind: function () {
      const go = $('#spGo');
      if (!go) return;
      go.onclick = function () {
        const t = val('#spWake');
        if (!t) { say('#spMsg', 'اختار وقت الصحيان.'); return; }
        const parts = t.split(':');
        const wake = new Date();
        wake.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
        if (wake < new Date()) wake.setDate(wake.getDate() + 1);
        const rows = [];
        for (let c = 6; c >= 3; c--) {
          const d = new Date(wake.getTime() - (c * 90 + 15) * 60000);
          rows.push('<div>' + c + ' دورات (' + (c * 1.5) + ' ساعة): <b>' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + '</b></div>');
        }
        const out = $('#spOut');
        if (out) { out.hidden = false; out.innerHTML = rows.join(''); }
        say('#spMsg', '');
      };
    }
  });

  reg('bmi', 'حاسبة كتلة الجسم', '⚖️', {
    body: function () {
      return '<div class="pbox"><b>الوزن (كجم)</b><input id="bmW" inputmode="decimal" placeholder="70"></div>' +
        '<div class="pbox"><b>الطول (سم)</b><input id="bmH" inputmode="decimal" placeholder="175"></div>' +
        '<div class="filerow"><button type="button" id="bmGo" class="genbtn">احسب</button></div>' +
        '<div class="facts" id="bmOut" hidden></div><div id="bmMsg" class="hint"></div>' +
        '<div class="hint">ده مؤشر تقريبي، مش تشخيص طبي.</div>';
    },
    bind: function () {
      const go = $('#bmGo');
      if (!go) return;
      go.onclick = function () {
        const w = num(val('#bmW')), h = num(val('#bmH'));
        if (!w || !h || w <= 0 || h <= 0) { say('#bmMsg', 'اكتب وزن وطول صحيحين.'); return; }
        const m = h / 100;
        const bmi = w / (m * m);
        const cat = bmi < 18.5 ? 'نقص وزن' : bmi < 25 ? 'وزن طبيعي' : bmi < 30 ? 'زيادة وزن' : 'سمنة';
        const lo = 18.5 * m * m, hi = 24.9 * m * m;
        const out = $('#bmOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>' + bmi.toFixed(1) + ' — ' + cat + '</b></div><div>الوزن الصحي لطولك: ' + lo.toFixed(1) + ' إلى ' + hi.toFixed(1) + ' كجم</div>';
        }
        say('#bmMsg', '');
      };
    }
  });

  reg('tip', 'قسمة الحساب', '🍽️', {
    body: function () {
      return '<div class="pbox"><b>الحساب</b><input id="tpBill" inputmode="decimal" placeholder="250"></div>' +
        '<div class="pbox"><b>البقشيش %</b><input id="tpPct" inputmode="decimal" value="10"></div>' +
        '<div class="pbox"><b>عدد الأشخاص</b><input id="tpN" inputmode="numeric" value="2"></div>' +
        '<div class="filerow"><button type="button" id="tpGo" class="genbtn">احسب</button></div>' +
        '<div class="facts" id="tpOut" hidden></div><div id="tpMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#tpGo');
      if (!go) return;
      go.onclick = function () {
        const b = num(val('#tpBill')), p = num(val('#tpPct')) || 0, n = Math.max(1, num(val('#tpN')) || 1);
        if (b === null) { say('#tpMsg', 'اكتب الحساب.'); return; }
        const tip = b * p / 100, total = b + tip;
        const out = $('#tpOut');
        if (out) {
          out.hidden = false;
          out.innerHTML = '<div><b>الإجمالي: ' + total.toFixed(2) + '</b></div><div>البقشيش: ' + tip.toFixed(2) + '</div><div>نصيب كل واحد: ' + (total / n).toFixed(2) + '</div>';
        }
        say('#tpMsg', '');
      };
    }
  });

  reg('picker', 'اختيار عشوائي', '🎲', {
    body: function () {
      return '<div class="pbox"><b>الخيارات (كل واحد في سطر)</b><textarea id="pkIn" rows="6" placeholder="بيتزا&#10;كشري&#10;شاورما"></textarea></div>' +
        '<div class="filerow"><button type="button" id="pkGo" class="genbtn">اختار واحد</button><button type="button" id="pkDice" class="ghost">ارمي زهر</button></div>' +
        '<div class="facts" id="pkOut" hidden></div><div id="pkMsg" class="hint"></div>';
    },
    bind: function () {
      const go = $('#pkGo'), dice = $('#pkDice');
      if (go) go.onclick = function () {
        const list = val('#pkIn').split('\n').map((x) => x.trim()).filter(Boolean);
        if (!list.length) { say('#pkMsg', 'اكتب خيارات الأول.'); return; }
        const a = new Uint32Array(1); crypto.getRandomValues(a);
        const pick = list[a[0] % list.length];
        const out = $('#pkOut'); if (out) { out.hidden = false; out.innerHTML = '<div><b>' + esc(pick) + '</b></div><div class="hint">من ' + list.length + ' خيار</div>'; }
        say('#pkMsg', '');
      };
      if (dice) dice.onclick = function () {
        const a = new Uint32Array(1); crypto.getRandomValues(a);
        const n = (a[0] % 6) + 1;
        const out = $('#pkOut'); if (out) { out.hidden = false; out.innerHTML = '<div><b>🎲 ' + n + '</b></div>'; }
        say('#pkMsg', '');
      };
    }
  });

  // ---- تنظيم (بيتحفظ على الجهاز) --------------------------------------------------------------
  const store = {
    get: function (k, d) { try { return JSON.parse(localStorage.getItem('t60_' + k) || 'null') || d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('t60_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  reg('notes', 'ملاحظات سريعة', '🗒️', {
    body: function () {
      return '<div class="pbox"><b>ملاحظة جديدة</b><textarea id="ntIn" rows="4" placeholder="اكتب أي حاجة..."></textarea></div>' +
        '<div class="filerow"><button type="button" id="ntAdd" class="genbtn">احفظ</button><button type="button" id="ntClear" class="ghost">امسح الكل</button></div>' +
        '<div class="facts" id="ntList"></div><div id="ntMsg" class="hint"></div>' +
        '<div class="hint">الملاحظات بتتحفظ على جهازك بس.</div>';
    },
    bind: function () {
      const render = function () {
        const list = store.get('notes', []);
        const box = $('#ntList'); if (!box) return;
        if (!list.length) { box.innerHTML = '<div>مفيش ملاحظات لسه.</div>'; return; }
        box.innerHTML = '';
        list.forEach(function (n, i) {
          const row = document.createElement('div');
          row.className = 'filrowx';
          const t = document.createElement('span');
          t.textContent = new Date(n.at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + n.text;
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'ghost'; del.textContent = 'حذف';
          del.onclick = function () { const l = store.get('notes', []); l.splice(i, 1); store.set('notes', l); render(); };
          row.appendChild(t); row.appendChild(del); box.appendChild(row);
        });
      };
      const add = $('#ntAdd');
      if (add) add.onclick = function () {
        const t = val('#ntIn').trim();
        if (!t) { say('#ntMsg', 'اكتب حاجة الأول.'); return; }
        const l = store.get('notes', []); l.unshift({ text: t, at: Date.now() }); store.set('notes', l);
        const e = $('#ntIn'); if (e) e.value = '';
        say('#ntMsg', 'اتحفظت.'); render();
      };
      const c = $('#ntClear');
      if (c) c.onclick = function () { if (!confirm('هتمسح كل الملاحظات؟')) return; store.set('notes', []); render(); say('#ntMsg', 'اتمسحت.'); };
      render();
    }
  });

  reg('checklist', 'قائمة مهام', '☑️', {
    body: function () {
      return '<div class="pbox"><b>مهمة جديدة</b><input id="ckIn" placeholder="اكتب المهمة..."></div>' +
        '<div class="filerow"><button type="button" id="ckAdd" class="genbtn">ضيف</button><button type="button" id="ckDone" class="ghost">شيل اللي خلص</button></div>' +
        '<div class="facts" id="ckList"></div><div id="ckMsg" class="hint"></div>' +
        '<div class="hint">القائمة بتتحفظ على جهازك.</div>';
    },
    bind: function () {
      const render = function () {
        const list = store.get('checks', []);
        const box = $('#ckList'); if (!box) return;
        if (!list.length) { box.innerHTML = '<div>مفيش مهام.</div>'; return; }
        box.innerHTML = '';
        list.forEach(function (it, i) {
          const row = document.createElement('div');
          row.className = 'filrowx';
          const lab = document.createElement('label');
          lab.style.display = 'flex'; lab.style.gap = '8px'; lab.style.alignItems = 'center';
          const cb = document.createElement('input');
          cb.type = 'checkbox'; cb.checked = !!it.done;
          cb.onchange = function () { const l = store.get('checks', []); l[i].done = cb.checked; store.set('checks', l); render(); };
          const sp = document.createElement('span');
          sp.textContent = it.text;
          if (it.done) sp.style.textDecoration = 'line-through';
          lab.appendChild(cb); lab.appendChild(sp);
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'ghost'; del.textContent = '✕';
          del.onclick = function () { const l = store.get('checks', []); l.splice(i, 1); store.set('checks', l); render(); };
          row.appendChild(lab); row.appendChild(del); box.appendChild(row);
        });
        const done = list.filter((x) => x.done).length;
        const p = document.createElement('div');
        p.className = 'hint'; p.textContent = 'خلص ' + done + ' من ' + list.length;
        box.appendChild(p);
      };
      const add = $('#ckAdd');
      if (add) add.onclick = function () {
        const t = val('#ckIn').trim();
        if (!t) { say('#ckMsg', 'اكتب المهمة.'); return; }
        const l = store.get('checks', []); l.push({ text: t, done: false }); store.set('checks', l);
        const e = $('#ckIn'); if (e) e.value = '';
        say('#ckMsg', 'اتضافت.'); render();
      };
      const d = $('#ckDone');
      if (d) d.onclick = function () { const l = store.get('checks', []).filter((x) => !x.done); store.set('checks', l); render(); say('#ckMsg', 'اتشال اللي خلص.'); };
      render();
    }
  });

  window.__tools60c = ['colorconv', 'contrast', 'palette', 'shadow', 'gradient', 'radius', 'rem', 'avatar', 'tz', 'timer', 'dates', 'hijri', 'sleep', 'bmi', 'tip', 'picker', 'notes', 'checklist'];
})();
