// تطبيقات مدمجة: الدروس والروتين.
// الطريقة B: الموقع الأصلي بيتحمّل جوه iframe من نفس رابطه، فالدي자인 والكود وقاعدة البيانات
// والتخزين المحلي بتاعه بيفضل زي ما هو بالحرف — إحنا بس بنحط إطار حواليه وجوه Nexora.
// التخزين معزول طبيعي: كل أصل (origin) ليه localStorage وجلسة Supabase خاصة بيه،
// فمفيش تعارض بين Nexora والدروس والروتين (شرط 9).
// الملاحظة الوحيدة: جوجل وجيتهاب بيرفضوا يفتحوا جوه iframe، فتسجيل الدخول بيتم في نافذة/تاب
// على نفس الأصل، وبعد كده الجلسة بتتحفظ هناك والإطار بيلاقيها.
(function () {
  'use strict';
  if (!window.registerTool) return;

  const APPS = {
    lessons: {
      url: 'https://nexora-lessons.pages.dev',
      title: 'الدروس',
      icon: 'note',
      host: 'nexora-lessons.pages.dev'
    },
    routine: {
      url: 'https://nexora-routine.pages.dev',
      title: 'الروتين',
      icon: 'clipboard',
      host: 'nexora-routine.pages.dev'
    }
  };

  const STYLE_ID = 'embAppsStyle';
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = [
      // الشاشة كلها تبقى إطار واحد مفيش سكرول بره
      '#toolScr.app-lessons .vbody,#toolScr.app-routine .vbody{flex:1;min-height:0;padding:0;overflow:hidden;display:flex;max-width:none;width:100%;margin:0}',
      '.emb{display:flex;flex-direction:column;flex:1;min-height:0;min-width:0;width:100%;overflow:hidden;background:#03040a}',
      '.emb-bar{display:flex;align-items:center;gap:6px;padding:7px 8px;border-bottom:1px solid #262a52;background:#101228;flex:0 0 auto;min-width:0;overflow:hidden}',
      '.emb-bar::-webkit-scrollbar{display:none}',
      '.emb-host{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#9aa1c7;white-space:nowrap;direction:ltr;min-width:0;flex:0 1 auto;overflow:hidden;text-overflow:ellipsis}@media (max-width:470px){.emb-host{display:none}}',
      '.emb-host i{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 8px #34d399;display:inline-block}',
      '.emb-bar button{flex:0 0 auto;border:1px solid #262a52;background:#151736;color:#eef0ff;font:inherit;font-size:11.5px;padding:6px 10px;border-radius:10px;cursor:pointer;white-space:nowrap}',
      '.emb-bar button:active{transform:translateY(1px)}',
      '.emb-bar button.pri{border-color:transparent;background:linear-gradient(180deg,#7c3aed,#5F17F4);box-shadow:0 0 0 1px rgba(167,139,250,.35),0 6px 18px rgba(95,23,244,.35)}',
      '.emb-bar .sp{flex:1 1 0;min-width:0}',
      '.emb-note{font-size:10.5px;color:#9aa1c7;padding:5px 10px;background:#0b0d1c;border-bottom:1px solid #1b1f42;line-height:1.5;flex:0 0 auto;overflow:hidden}',
      '.emb-frame{flex:1;min-height:0;min-width:0;width:100%;border:0;display:block;background:#03040a}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function isNative() {
    try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; }
  }

  function makeTool(id, cfg) {
    function body() {
      injectStyle();
      return '<div class="emb" data-app="' + id + '">' +
        '<div class="emb-bar">' +
          '<span class="emb-host"><i></i>' + cfg.host + '</span>' +
          '<span class="sp"></span>' +
          '<button type="button" data-emb="login" class="pri">تسجيل الدخول</button>' +
          '<button type="button" data-emb="reload">تحديث</button>' +
          '<button type="button" data-emb="ext">فتح في تاب</button>' +
        '</div>' +
        '<div class="emb-note">بيئته المستقلة بنفس بياناته وتخزينه. لو طلب دخول اضغط «تسجيل الدخول» — بيفتح في نافذة لوحده.</div>' +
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
      const openWin = function () {
        // على الموبايل المثبّت: النافذة بتفتح برّه الـWebView فتخزّن الجلسة في متصفح تاني.
        // فبنفتح الموقع نفسه في نفس التطبيق (رجوع = Nexora)، وبعد الدخول الجلسة بتتحفظ هنا.
        if (isNative()) {
          try { if (window.toastLite) window.toastLite('سجّل الدخول، وبعدها ارجع بـ«رجوع» وهتلاقيك داخل.'); } catch (e) {}
          location.href = cfg.url;
          return null;
        }
        let w = null;
        try { w = window.open(cfg.url, 'nexora-login-' + id, 'width=520,height=780,noopener=no'); } catch (e) { w = null; }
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
          if (a === 'reload') { reload(); return; }
          if (a === 'ext') { try { window.open(cfg.url, '_blank'); } catch (e) {} return; }
          if (a === 'login') { openWin(); }
        });
      });
      // رجوع لأول الصفحة في الإطار لما يتفتح تاني
      if (frame) frame.addEventListener('load', function () { try { frame.style.opacity = '1'; } catch (e) {} });
    }

    return { body: body, bind: bind };
  }

  Object.keys(APPS).forEach(function (id) {
    const cfg = APPS[id];
    window.registerTool(id, cfg.title, cfg.icon, makeTool(id, cfg));
  });
})();
