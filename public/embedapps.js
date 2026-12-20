// تطبيقات مدمجة: الدروس والروتين.
// الطريقة B: الموقع الأصلي بيتحمّل جوه iframe من نفس رابطه، فالدي자인 والكود وقاعدة البيانات
// والتخزين المحلي بتاعه بيفضل زي ما هو بالحرف — إحنا بس بنحط إطار حواليه وجوه Nexora.
// التخزين معزول طبيعي: كل أصل (origin) ليه localStorage وجلسة Supabase خاصة بيه،
// فمفيش تعارض بين Nexora والدروس والروتين.
// الشاشة المفتوحة: شريط رفيع 44px بس (رجوع + اسم + ٣ أيقونات)، وباقي الشاشة للتطبيق نفسه
// بمساحته الكاملة — رأس Nexora العادي وشريط التنقل السفلي بيختفوا وهم جوه التطبيق.
// الملاحظة الوحيدة: جوجل وجيتهاب بيرفضوا يفتحوا جوه iframe، فتسجيل الدخول بيتم في نافذة/تاب
// على نفس الأصل، وبعد كده الجلسة بتتحفظ هناك والإطار بيلاقيها.
(function () {
  'use strict';
  if (!window.registerTool) return;

  const APPS = {
    lessons: { url: 'https://nexora-lessons.pages.dev', title: 'الدروس', icon: 'note' },
    routine: { url: 'https://nexora-routine.pages.dev', title: 'الروتين', icon: 'clipboard' }
  };

  const SVG = {
    back: '<path d="M9 6l6 6-6 6"/>',
    user: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 19c1.6-3.4 4-5 6.5-5s4.9 1.6 6.5 5"/>',
    reload: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/>',
    ext: '<path d="M14 5h5v5"/><path d="M19 5l-7 7"/><path d="M12 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'
  };
  function ico(name) {
    return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG[name] + '</svg>';
  }

  const STYLE_ID = 'embAppsStyle';
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = [
      // الإطار ياخد كل المساحة المتاحة
      '#toolScr.app-lessons .vbody,#toolScr.app-routine .vbody{flex:1;min-height:0;padding:0;overflow:hidden;display:flex;max-width:none;width:100%;margin:0}',
      // رأس Nexora العادي (سهم + عنوان) بيتشال: الشريط الرفيع اللي تحت هو اللي فيه الرجوع والاسم
      '#toolScr.app-lessons .vhead,#toolScr.app-routine .vhead{display:none}',
      // شريط Nexora السفلي ما ياخدش مساحة من التطبيق وهو مفتوح
      'body.nx-embed #tabs{display:none!important}',
      'body.nx-embed #toolScr{padding-bottom:0}',
      '.emb{display:flex;flex-direction:column;flex:1;min-height:0;min-width:0;width:100%;overflow:hidden;background:#02040e}',
      '.emb-bar{display:flex;align-items:center;gap:4px;height:44px;min-height:44px;padding:0 6px;border-bottom:1px solid #1b2440;background:#01081b;flex:0 0 auto;min-width:0}',
      '.emb-title{flex:1 1 auto;min-width:0;text-align:center;font-size:13px;font-weight:700;color:#e8eef9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.emb-ic{flex:0 0 auto;width:34px;height:34px;border-radius:10px;border:1px solid #1b2440;background:#0a1024;color:#98a2c0;display:grid;place-items:center;padding:0;cursor:pointer;line-height:0}',
      '.emb-ic:active{background:#151b38;color:#e8eef9}',
      '.emb-back{color:#e8eef9}',
      '.emb-frame{flex:1;min-height:0;min-width:0;width:100%;border:0;display:block;background:#02040e}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function isNative() {
    try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; }
  }

  // نخلي شريط Nexora السفلي يختفي وهو جوه التطبيق، ونرجّعه أول ما يخرج.
  function syncEmbedMode() {
    try {
      const scr = document.getElementById('toolScr');
      if (!scr) return;
      const on = !scr.hidden && (scr.classList.contains('app-lessons') || scr.classList.contains('app-routine'));
      document.body.classList.toggle('nx-embed', !!on);
    } catch (e) {}
  }
  function watchEmbedMode() {
    try {
      if (window.__nxEmbedObs) { window.__nxEmbedObs.disconnect(); window.__nxEmbedObs = null; }
      const scr = document.getElementById('toolScr');
      if (!scr) return;
      window.__nxEmbedObs = new MutationObserver(syncEmbedMode);
      window.__nxEmbedObs.observe(scr, { attributes: true, attributeFilter: ['hidden', 'class'] });
      syncEmbedMode();
    } catch (e) {}
  }

  function makeTool(id, cfg) {
    function body() {
      injectStyle();
      return '<div class="emb" data-app="' + id + '">' +
        '<div class="emb-bar">' +
          '<button type="button" class="emb-ic emb-back" data-emb="back" aria-label="رجوع">' + ico('back') + '</button>' +
          '<span class="emb-title">' + cfg.title + '</span>' +
          '<button type="button" class="emb-ic" data-emb="login" aria-label="تسجيل الدخول" title="تسجيل الدخول">' + ico('user') + '</button>' +
          '<button type="button" class="emb-ic" data-emb="reload" aria-label="تحديث" title="تحديث">' + ico('reload') + '</button>' +
          '<button type="button" class="emb-ic" data-emb="ext" aria-label="فتح في تاب" title="فتح في تاب">' + ico('ext') + '</button>' +
        '</div>' +
        '<iframe class="emb-frame" data-emb-frame src="' + cfg.url + '/" title="' + cfg.title + '" ' +
          'allow="clipboard-read; clipboard-write; fullscreen; microphone; camera; geolocation" ' +
          'referrerpolicy="strict-origin-when-cross-origin" loading="eager"></iframe>' +
      '</div>';
    }

    function bind() {
      injectStyle();
      const root = document.querySelector('.emb[data-app="' + id + '"]');
      if (!root) return;
      const frame = root.querySelector('[data-emb-frame]');
      const reload = function () {
        if (!frame) return;
        try { frame.src = cfg.url + '/?r=' + Date.now(); } catch (e) {}
      };
      const back = function () {
        const b = document.getElementById('tBack');
        if (b) b.click();
      };
      const openWin = function () {
        // على الموبايل المثبّت: النافذة بتفتح برّه الـWebView فتخزّن الجلسة في متصفح تاني.
        // فبنفتح الموقع نفسه في نفس التطبيق (رجوع = Nexora)، وبعد الدخول الجلسة بتتحفظ هنا.
        if (isNative()) {
          try { if (window.toastLite) window.toastLite('سجّل الدخول، وبعدها ارجع بـ«رجوع» وهتلاقيك داخل.'); } catch (e) {}
          location.href = cfg.url;
          return null;
        }
        let w = null;
        try { w = window.open(cfg.url, 'nexora-login-' + id, 'width=520,height=780'); } catch (e) { w = null; }
        if (!w) {
          try { if (window.toastLite) window.toastLite('المتصفح منع النافذة — هنفتح الموقع في تاب.'); } catch (e) {}
          try { window.open(cfg.url, '_blank'); } catch (e) {}
          return null;
        }
        const timer = setInterval(function () {
          let closed = false;
          try { closed = w.closed; } catch (e) { closed = true; }
          if (closed) { clearInterval(timer); reload(); }
        }, 1200);
        return w;
      };
      root.querySelectorAll('[data-emb]').forEach(function (b) {
        b.addEventListener('click', function () {
          const a = b.getAttribute('data-emb');
          if (a === 'back') { back(); return; }
          if (a === 'reload') { reload(); return; }
          if (a === 'ext') { try { window.open(cfg.url, '_blank'); } catch (e) {} return; }
          if (a === 'login') { openWin(); }
        });
      });
      watchEmbedMode();
    }

    return { body: body, bind: bind };
  }

  Object.keys(APPS).forEach(function (id) {
    const cfg = APPS[id];
    window.registerTool(id, cfg.title, cfg.icon, makeTool(id, cfg));
  });
})();
