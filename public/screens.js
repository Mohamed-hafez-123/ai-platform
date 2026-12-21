// Hub (features grid), image-creation screen, library (gallery of generated images) and bottom tabs.
(function () {
  const $ = s => document.querySelector(s);
  const main = $('main');
  const mk = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  // «›» كانت بتطلع مربع فاضي على الجهاز، فبقت سهم SVG من نفس ستايل أيقونات التطبيق.
  const back = '<button type="button" class="icon vback" aria-label="رجوع"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>';
  // مجموعة أيقونات SVG صغيرة للشاشات دي: الإيموجي الملوّن كان بيطلع مربع فاضي على أجهزة كتير.
  const IC = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-3.8-3.8"/>',
    film: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M8 5.5v13M16 5.5v13"/>',
    download: '<path d="M12 4v11"/><path d="m7.5 11 4.5 4.5L16.5 11"/><path d="M5 20h14"/>',
    upload: '<path d="M12 20V9"/><path d="m7.5 13 4.5-4.5L16.5 13"/><path d="M5 4h14"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" stroke="none"/>',
    clipboard: '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9.5 4.5V3h5v1.5"/><path d="M9 10h6M9 14h6"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
    folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.2 1.6.6L12 7h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/>',
    code: '<path d="M9 7 4.5 12 9 17"/><path d="M15 7l4.5 5-4.5 5"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M6.5 7l.8 12a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5L17.5 7"/>',
    chart: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-4"/><path d="M12 16V8"/><path d="M16 16v-6"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.6v2.3M12 19.1v2.3M4.3 7.6l2 1.2M17.7 15.2l2 1.2M4.3 16.4l2-1.2M17.7 8.8l2-1.2"/>',
    pulse: '<path d="M3 12h4l2.5-6 3.5 12 2.5-6H21"/>',
    shield: '<path d="M12 3l7 3v5.5c0 4-3 7.4-7 9.5-4-2.1-7-5.5-7-9.5V6z"/>',
    agent: '<rect x="4" y="7.5" width="16" height="11.5" rx="3"/><circle cx="9" cy="13.2" r="1.3"/><circle cx="15" cy="13.2" r="1.3"/><path d="M12 3v4.5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    file: '<path d="M7 3.5h6.5L19 9v11.5H7z"/><path d="M13 3.5V9h6"/>'
  };
  const ico = function (k) { return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin:0 3px">' + (IC[k] || '') + '</svg>'; };

  // رسالة قصيرة فوق الشاشة. مكانين في الملف بينادوا على toast من غير ما تكون موجودة،
  // فكانوا بيرموا خطأ صامت والكارت يبان كأنه ميت (زي «فاحص المواقع» من غير مشروع).
  const toast = function (text) {
    try {
      let el = document.getElementById('toastBox');
      if (!el) {
        el = document.createElement('div');
        el.id = 'toastBox';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:9999;max-width:86%;' +
          'padding:10px 14px;border-radius:14px;background:rgba(30,27,58,.97);border:1px solid rgba(167,139,250,.45);' +
          'color:#fff;font:600 13px system-ui;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.45);' +
          'opacity:0;pointer-events:none;transition:opacity .18s';
        document.body.appendChild(el);
      }
      el.textContent = String(text || '');
      el.style.opacity = '1';
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.style.opacity = '0'; }, 2800);
    } catch (e) {}
  };
  // بعض الملفات (tools60.js) بتنادي window.toast، وكانت مش موجودة فكانت الرسائل بتضيع في صمت.
  window.toast = toast;
  const hub = mk('<section id="hub" class="view" hidden><div class="vhead">' + back + '<b>Nexora</b><span></span></div><div class="vbody">' +
    // كان في شاشتين اسمهم «كل المزايا»: شبكة الست كروت دي، والقايمة الكبيرة اللي في القايمة الجانبية.
    // الشخص مايعرفش هو في أنهي واحدة. دي بقت «مزايا سريعة» والتانية فضلت «كل المزايا».
    '<div class="hintro"><b>مزايا سريعة</b><p>اختر أداة، أو اكتب في المحادثة مباشرة.</p></div>' +
    '<div class="fgrid" id="fgrid">' +
    '<button type="button" data-go="img"><i data-ic="image"></i><b>إنشاء الصور</b><small>بجودة عالية</small></button>' +
    '<button type="button" data-go="web"><i data-ic="web"></i><b>البحث على الإنترنت</b></button>' +
    '<button type="button" data-go="file"><i data-ic="file"></i><b>تحليل الملفات</b><small>والوثائق</small></button>' +
    '<button type="button" data-go="code"><i data-ic="code"></i><b>البرمجة</b><small>وتشغيل الأكواد</small></button>' +
    '<button type="button" data-go="voice"><i data-ic="voice"></i><b>المحادثة الصوتية</b><small>والصوت</small></button>' +
    '<button type="button" data-go="agent"><i data-ic="agent"></i><b>AI Agent</b><small>الوكيل الذكي</small></button></div>' +
    '<div class="facts"><div class="fh">' + ico('info') + ' معلومات سريعة</div><div>✅ ذاكرة تحفظها بنفسك وتتزامن مع حسابك</div><div>✅ عدة نماذج ذكاء اصطناعي تعمل بالتناوب</div><div>✅ مفاتيح الخدمة محفوظة على الخادم وليست في الصفحة</div></div>' +
    '</div></section>');
  // كارت «إنشاء صورة» في المرجع: لوحة معاينة كبيرة فوق، صندوق وصف، شرائح أسلوب صغيرة، وزر متدرّج.
  const img = mk('<section id="imgScr" class="view app-img" hidden><div class="vhead">' + back + '<b>إنشاء الصور</b><span class="vic">' + ico('image') + '</span></div><div class="vbody">' +
    '<div class="nx-sub">استوديو فني</div>' +
    '<div class="nx-canvas" id="iCanvas"><div class="nx-art" id="iPh" aria-hidden="true"></div><span class="ctag">معاينة</span></div>' +
    '<div class="nx-promptbox" style="margin-top:12px"><textarea id="ipr" rows="3" placeholder="مثال: منظر طبيعي رائع عند غروب الشمس"></textarea></div>' +
    // شرائح الأسلوب زي المرجع بالظبط: حبّة نص لوحدها من غير مربع ألوان، والمختارة وردية.
    '<div class="nx-chips" id="stys" style="margin-top:12px">' +
    '<button type="button" class="nx-chip on" data-s="photorealistic, ultra detailed, natural light">واقعي</button>' +
    '<button type="button" class="nx-chip" data-s="anime style, clean lines, vivid">أنمي</button>' +
    '<button type="button" class="nx-chip" data-s="3d render, soft studio lighting">ثلاثي الأبعاد</button>' +
    '<button type="button" class="nx-chip" data-s="artistic oil painting, expressive brush strokes">رسم زيتي</button>' +
    '<button type="button" class="nx-chip" data-s="cartoon style, bold outlines, colorful">كرتوني</button>' +
    '<button type="button" class="nx-chip" data-s="fantasy art, magical, vivid colors">خيالي</button></div>' +
    '<button type="button" id="igen" class="nx-genbtn" style="margin-top:12px">' + ico('sparkle') + ' إنشاء صورة جديدة</button><div id="imsg" class="hint"></div>' +
    '<div class="nx-thumbs" id="iThumbs" style="margin-top:12px" hidden></div>' +
    '<div id="ires" class="ires" hidden><img id="iout" alt="الصورة المولّدة"><div class="iact"><button type="button" id="isave">⬇ تحميل</button><button type="button" id="ishare">⤴ مشاركة</button><button type="button" id="izoom">⛶</button></div></div>' +
    '</div></section>');
  // كارت «المكتبة» في المرجع: شرائح تصفية فوق شبكة بطاقات (صورة + شارة + اسم + مصدر).
  const lib = mk('<section id="libScr" class="view app-screen" hidden><div class="vhead">' + back + '<b>المكتبة</b><span></span></div><div class="vbody">' +
    '<div class="nx-sub">معرضك الشخصي</div>' +
    '<div class="nx-search" style="margin-bottom:10px">' +
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg>' +
    '<input id="libQ" type="search" placeholder="ابحث في صورك…" autocomplete="off" /></div>' +
    '<div class="nx-chips" id="libFilters">' +
    '<button type="button" class="nx-chip on" data-f="all">الكل</button>' +
    '<button type="button" class="nx-chip" data-f="img">صور</button>' +
    '<button type="button" class="nx-chip" data-f="file">ملفات</button>' +
    '<button type="button" class="nx-chip" data-f="audio">صوت</button>' +
    '<button type="button" class="nx-chip" data-f="code">أكواد</button></div>' +
    '<div id="gal" class="nx-tiles" style="margin-top:12px"></div></div></section>');
  // Project Builder: one screen, built from the same pieces as the rest of the app (vhead, pbox,
  // genbtn, hint, facts) so it looks like the same product, not a second one.
  const proj = mk('<section id="projScr" class="view app-screen" hidden><div class="vhead">' + back + '<b>مشاريعي</b><span class="vic">' + ico('grid') + '</span></div><div class="vbody">' +
    '<div class="pseg" id="pseg">' +
    '<button type="button" data-psec="list" class="on">المشاريع</button>' +
    '<button type="button" data-psec="tasks">لوحة المهام</button>' +
    '<button type="button" data-psec="act">مركز النشاط</button></div>' +
    '<div id="psecList">' +
    '<div class="nx-stats" id="pStats" style="margin:10px 0"><div class="nx-panel"><b id="pStatAll">0</b><span>مشروع</span></div>' +
    '<div class="nx-panel"><b id="pStatRun">0</b><span>شغال</span></div>' +
    '<div class="nx-panel"><b id="pStatDone">0</b><span>خلص</span></div></div>' +
    '<div class="pbox"><b>فكرة المشروع</b><textarea id="pidea" rows="3" placeholder="مثال: موقع صغير لبيع الكتب المستعملة، المستخدم يضيف كتاب للسلة ويشتري"></textarea></div>' +
    '<button type="button" id="pcreate" class="genbtn">' + ico('sparkle') + ' إنشاء المشروع</button><div id="pmsg" class="hint"></div>' +
    '<div class="pbox" id="pclar" hidden><b>أسئلة سريعة قبل البناء</b><div id="pclarQ" class="facts"></div><div id="pclarNote" class="hint"></div>' +
    '<div class="filerow"><button type="button" id="pclarmake" class="genbtn">كمّل الإنشاء</button><button type="button" id="pclarskip" class="ghost">تخطي الأسئلة</button></div></div>' +
    '<div class="sty-h">مشاريعك</div><div id="plist" class="facts"><div>مفيش مشاريع لسه.</div></div>' +
    // الأرشيف: المشروع المؤرشف بيختفي من «مشاريعك» وملفاته بتفضل، وده مكان الرجوع.
    '<div class="sty-h">' + ico('folder') + ' الأرشيف</div><div id="plistArch" class="facts"><div class="hint">مفيش مشاريع مؤرشفة.</div></div>' +
    '</div>' +
    '<div id="psecTasks" hidden><div class="hint" id="pstMsg"></div><div id="pstBox"></div></div>' +
    '<div id="psecAct" hidden><div class="hint" id="psaMsg"></div><div id="psaBox"></div></div>' +
    '</div></section>');
  const projDet = mk('<section id="projDetScr" class="view" hidden><div class="vhead">' + back + '<b id="pdt">مشروع</b><span></span></div><div class="vbody">' +
    '<div class="hint" id="pdstat"></div>' +
    '<div class="sty-h">وضع المشروع</div>' +
    '<div class="filerow"><button type="button" id="pdguided" class="ghost"> موجّه</button><button type="button" id="pdstand" class="ghost"> مستقل</button></div>' +
    '<div id="pdmodeMsg" class="hint"></div>' +
    '<div class="sty-h">الملاحظات</div>' +
    '<div class="pbox"><textarea id="pdnote" rows="2" placeholder="ملاحظة على المشروع..."></textarea></div>' +
    '<div class="filerow"><button type="button" id="pdnoteadd" class="ghost">+ أضف ملاحظة</button></div>' +
    '<div id="pdnotes" class="facts"><div>مفيش ملاحظات.</div></div>' +
    '<div id="pdnoteMsg" class="hint"></div>' +    '<div class="sty-h" id="pdplanH">خطة المشروع</div>' +
    '<div class="pbox" id="pdplanBox"><textarea id="pdplan" rows="6" spellcheck="false"></textarea></div>' +
    '<div class="filerow"><button type="button" id="pdplansave" class="ghost"> احفظ الخطة</button></div>' +
    '<div id="pdplanMsg" class="hint">كل سطر خطوة. لو حطيت « — » بعد العنوان، اللي بعده يعتبر معيار الإنجاز.</div>' +
    '<div class="sty-h">ملفات المشروع</div>' +
    '<div class="filerow"><button type="button" id="pdfnew" class="ghost">+ ملف جديد</button><button type="button" id="pdfmkd" class="ghost">' + ico('folder') + ' مجلد جديد</button></div>' +
    '<div class="pbox" id="pdfmk" hidden><b id="pdfmkt">ملف جديد</b><input id="pdfmkp" placeholder="مثال: src/app.js" autocapitalize="off" autocomplete="off" spellcheck="false"><div id="pdfmkm" class="hint"></div>' +
    '<button type="button" id="pdfmkok" class="genbtn">إنشاء</button><button type="button" id="pdfmkx" class="ghost">إلغاء</button></div>' +
    '<div id="pdfiles" class="facts"><div>مفيش ملفات بعد.</div></div><div id="pdfilem" class="hint"></div>' +
    '<div class="filerow"><button type="button" id="pdEditor" class="ghost">' + ico('code') + ' محرر الأكواد</button></div>' +
    '<div class="pbox" id="pdfbox" hidden><b id="pdfname">ملف</b><div id="pded"></div>' +
    '<button type="button" id="pdfsave" class="genbtn"> احفظ الملف</button>' +
    '<div class="filerow"><button type="button" id="pdfren" class="ghost"> إعادة تسمية</button><button type="button" id="pdfdel" class="ghost">' + ico('trash') + ' حذف الملف</button></div>' +
    '<div id="pdfmsg" class="hint"></div></div>' +
    '<div class="pbox" id="pdfrn" hidden><b id="pdfrnt">إعادة تسمية</b><input id="pdfrnp" autocapitalize="off" autocomplete="off" spellcheck="false"><div id="pdfrnm" class="hint"></div>' +
    '<button type="button" id="pdfrnok" class="genbtn">تم</button>' +
    '<div class="filerow"><button type="button" id="pdfrnx" class="ghost">إلغاء</button><button type="button" id="pdfrndel" class="ghost">' + ico('trash') + ' حذف</button></div></div>' +
    '<button type="button" id="pdboard" class="ghost">' + ico('chart') + ' لوحة المشروع</button>' +
    // الأداتان كانتا في «كل المزايا» بس: بقى لهما زرار جوه المشروع نفسه، لأنهم بيشتغلوا على ملفاته.
    '<div class="filerow"><button type="button" id="pdautofix" class="ghost">' + ico('gear') + ' أصلح الأخطاء</button><button type="button" id="pdperf" class="ghost">' + ico('pulse') + ' اختبار الأداء</button><button type="button" id="pdsec" class="ghost">' + ico('shield') + ' اختبار الأمان</button></div>' +
    '<div class="filerow"><button type="button" id="pdauto" class="genbtn">' + ico('agent') + ' نفّذ الخطة تلقائيًا</button></div>' +
    '<div id="pdautofixBox" class="facts" hidden></div>' +
    '<div class="filerow"><button type="button" id="pdqual" class="ghost">' + ico('target') + ' تقييم الجودة</button><button type="button" id="pdreport" class="ghost">' + ico('file') + ' تقرير التسليم</button><button type="button" id="pdresp" class="ghost"> تصميم متجاوب</button></div>' +
    '<div id="pdqualBox" class="facts" hidden></div>' +
    '<div id="pdreportBox" class="facts" hidden></div>' +
    '<div class="filerow"><button type="button" id="pdresume" class="ghost">▶ كمّل المشروع</button></div>' +
    '<div id="pdresumeBox" class="facts" hidden></div>' +
    '<button type="button" id="pdscaf" class="ghost" hidden> جهّز ملفات البداية</button>' +
    // الاسم بيقول «أرشفة» مش «حذف»: التأكيد بيشرح إن الملفات بتفضل، فالاسم ما يخضّش المستخدم.
    '<div class="filerow"><button type="button" id="pdarchive" class="ghost">' + ico('folder') + ' أرشفة المشروع</button></div>' +
    // إعادة تسمية المشروع: الاسم بس. الملفات والمهام ما بتتأثرش، والأرشفة تفضل هي طريق الحذف.
    '<div class="filerow"><button type="button" id="pdren" class="ghost">إعادة تسمية المشروع</button></div>' +
    '<div class="pbox" id="pdrenBox" hidden><b>اسم المشروع</b><input id="pdrenp" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="80"><div id="pdrenMsg" class="hint"></div><div class="filerow"><button type="button" id="pdrenok" class="genbtn">تم</button><button type="button" id="pdrenx" class="ghost">إلغاء</button></div></div>' +
    // زر الحذف/الأرشفة متشال لحد ما يتجرب بحساب حقيقي: زر ميت أسوأ من زر مش موجود.
    '<div class="sty-h" id="sec-api">مختبر الـAPI</div>' +
    '<div class="pbox"><b>ابعت طلب</b>'
    + '<div class="hint">عنوان + نوع الطلب، وبيرجّع الحالة والوقت وأول جزء من الرد. التوكنات مش بتتبعت من هنا.</div>'
    + '<input id="apurl" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="https://api.example.com/items">'
    + '<div class="filerow"><button type="button" id="apget" class="ghost">GET</button><button type="button" id="appost" class="ghost">POST</button></div>'
    + '<textarea id="appay" rows="3" spellcheck="false" placeholder="{&quot;name&quot;:&quot;test&quot;}"></textarea>'
    + '<div id="apmsg" class="hint"></div></div>' +
    '<div class="sty-h" id="sec-inspect">فاحص المواقع</div>' +
    '<div class="pbox"><b>افحص صفحة</b>'
    + '<div class="hint">بيفحص صفحة واحدة من برّه: الحالة، السرعة، العنوان، الموبايل، الصور من غير alt.</div>'
    + '<input id="scurl" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="example.com">'
    + '<button type="button" id="scgo" class="genbtn">' + ico('search') + ' افحص الصفحة</button>'
    + '<div id="scmsg" class="hint"></div></div>' +
    '<div class="sty-h" id="sec-slides">استوديو العروض</div>' +
    '<div class="pbox"><b>اعمل عرض</b>'
    + '<div class="hint">سطر عنوان، وبعده السطور. أي سطر بينتهي بنقطتين (:) يبدأ شريحة جديدة.</div>'
    + '<input id="sltitle" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="عنوان العرض">'
    + '<textarea id="sllines" rows="4" spellcheck="false" placeholder="مقدمة:\nمشروع بيبيع كتب\nليه احنا:\nسعر أقل"></textarea>'
    + '<button type="button" id="slgo" class="genbtn">' + ico('film') + ' اعمل العرض</button>'
    + '<div id="slmsg" class="hint"></div></div>' +
    '<div class="sty-h" id="sec-brand">استوديو الهوية</div>' +
    '<div class="pbox"><b>هوية المشروع</b>'
    + '<div class="hint">اسم + لون + خط، ويتكتب theme/brand.css في المشروع.</div>'
    + '<input id="brname" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="اسم المشروع">'
    + '<input id="brcolor" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="#7c5cff" value="#7c5cff">'
    + '<div class="filerow"><button type="button" id="brmodern" class="ghost">خط حديث</button><button type="button" id="brclassic" class="ghost">كلاسيك</button><button type="button" id="brbold" class="ghost">عريض</button></div>'
    + '<div id="brmsg" class="hint"></div></div>' +
    '<div class="sty-h" id="sec-ui">مصمم الواجهات</div>' +
    '<div class="pbox"><b>اعمل صفحة كاملة</b>'
    + '<div class="hint">بيكتب صفحة HTML كاملة (موبايل أولًا) في مجلد pages.</div>'
    + '<div class="filerow"><button type="button" id="uihome" class="ghost">الرئيسية</button><button type="button" id="uilist" class="ghost">قائمة</button></div>'
    + '<div class="filerow"><button type="button" id="uidash" class="ghost">لوحة تحكم</button><button type="button" id="uidet" class="ghost">تفاصيل</button></div>'
    + '<div id="uimsg" class="hint"></div></div>' +
    '<div class="sty-h">تسجيل الدخول</div>' +
    '<div class="pbox"><b>جهّز ملفات الدخول</b>'
    + '<div class="hint">دخول حقيقي على نفس قاعدة المنصة (Supabase Auth) — صفحة + كود + صفحة حساب. مفيش مشروع ولا مفتاح جديد.</div>'
    + '<div class="filerow"><button type="button" id="authpw" class="ghost">بريد وكلمة سر</button><button type="button" id="authmg" class="ghost">رابط سحري</button><button type="button" id="authgg" class="ghost">جوجل</button></div>'
    + '<div id="authmsg" class="hint"></div></div>' +
    '<div class="sty-h">قاعدة البيانات</div>' +
    '<div class="pbox"><b>جداول المشروع</b>'
    + '<div class="hint">كل سطر جدول بالشكل: الاسم: عمود نوع, عمود نوع — مثال: notes: id uuid pk, title text, created_at timestamptz</div>'
    + '<textarea id="dbschema" rows="4" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="notes: id uuid pk, title text"></textarea>'
    + '<div class="filerow"><button type="button" id="dbsave" class="genbtn">' + ico('folder') + ' احفظ واعمل SQL</button><button type="button" id="dbget" class="ghost">' + ico('download') + ' هات المحفوظ</button></div>'
    + '<div id="dbmsg" class="hint"></div></div>' +
    '<div id="dbTablesBox" class="facts" hidden></div>' +
    '<div id="dbRowsBox" class="facts" hidden></div>' +
    '<div class="pbox" id="dbAddBox" hidden><b id="dbAddTitle">صف جديد</b><div id="dbAddFields"></div>' +
    '<button type="button" id="dbAddGo" class="genbtn">+ احفظ الصف</button><div id="dbAddMsg" class="hint"></div></div>' +
    '<div class="filerow"><button type="button" id="pdest" class="ghost">' + ico('grid') + ' تقدير الحجم</button></div>' +
    '<div id="pdestBox" class="facts" hidden></div>' +
    '<div class="sty-h">الربط بـGitHub</div>' +
    '<div class="pbox"><b>ارفع المشروع على GitHub</b>'
    + '<input id="ghrepo" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="owner/repo">'
    + '<input id="ghtok" type="password" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="GitHub token (بيتطلب كل مرة ومش بيتخزن)">'
    + '<div id="ghmsg" class="hint"></div>'
    + '<button type="button" id="ghgo" class="genbtn">' + ico('upload') + ' ارفع المشروع</button></div>' +
    '<div class="sty-h">التحكم في البناء</div>' +
    '<div class="filerow"><button type="button" id="pdpause" class="ghost">⏸ إيقاف مؤقت</button><button type="button" id="pdstop" class="ghost">' + ico('stop') + ' إيقاف نهائي</button></div>' +
    '<div id="pdctlMsg" class="hint"></div>' +
    '<div class="sty-h">مراجعة التصميم</div>' +
    '<div class="filerow"><button type="button" id="pdrev" class="ghost">' + ico('search') + ' راجع التصميم</button><button type="button" id="pdrevfix" class="ghost" hidden>' + ico('gear') + ' طبّق التعديل</button></div>' +
    '<div id="pdrevBox" class="facts" hidden></div>' +
    '<div id="pdrevMsg" class="hint"></div>' +
    '<div class="sty-h">مكوّنات تفاعلية</div>' +
    '<div class="filerow"><button type="button" id="pdcomp" class="ghost">' + ico('grid') + ' اكتب المكوّنات في المشروع</button></div>' +
    '<div id="pdcompBox" class="facts" hidden></div>' +
    '<div id="pdcompMsg" class="hint"></div>' +
    '<div class="sty-h">تصميم الواجهة</div>' +
    '<div class="filerow" id="pdstyleRow"><button type="button" class="ghost" data-style="modern">حديث</button><button type="button" class="ghost" data-style="minimal">بسيط</button><button type="button" class="ghost" data-style="classic">كلاسيكي</button><button type="button" class="ghost" data-style="bold">جرافيك</button></div>' +
    '<div class="filerow"><span id="pdaccSw" aria-hidden="true" style="width:34px;height:34px;border-radius:9px;border:1px solid #3a3a4a;flex:0 0 auto;background:#7c5cff"></span><input id="pdaccent" value="#7c5cff" autocapitalize="off" spellcheck="false" style="max-width:120px;background:#20202b;color:#e9e9f2;border:1px solid #3a3a4a;border-radius:9px;padding:8px 10px;font-family:inherit;direction:ltr;text-align:center" aria-label="اللون الأساسي"><button type="button" id="pddesign" class="genbtn"> ولّد التصميم</button></div>' +
    '<div id="pddesignBox" class="facts" hidden></div>' +
    '<div id="pddesignMsg" class="hint"></div>' +
    '<div class="sty-h">معمارية المشروع</div>' +
    '<div class="filerow"><button type="button" id="pdarch" class="ghost">' + ico('clipboard') + ' اعرض المعمارية</button></div>' +
    '<div id="pdarchBox" class="facts" hidden></div>' +
    '<div id="pdarchMsg" class="hint"></div>' +
    '<div class="sty-h">النسخ المحفوظة</div>' +
    '<div class="filerow"><button type="button" id="pdver" class="ghost"> احفظ نسخة</button></div>' +
    '<div id="pdverList" class="facts"><div>مفيش نسخ محفوظة بعد.</div></div>' +
    '<div id="pdverMsg" class="hint"></div>' +
    '</div></section>');
  // Project board: progress, tasks and a real activity log, all from one server call.
  const board = mk('<section id="pbScr" class="view" hidden><div class="vhead">' + back + '<b id="pbt">لوحة المشروع</b><span class="vic">' + ico('chart') + '</span></div><div class="vbody">' +
    '<div id="pbstat" class="facts"><div>بجيب بيانات المشروع...</div></div>' +
    '<div class="sty-h" id="pbtasksH">المهام</div><div class="hint" id="pbtasksHint">دوس على أي مهمة تنقّل حالتها: جديدة ← شغال عليها ← مكتملة ← اتخطّت.</div><div id="pbtasks" class="facts"><div>مفيش مهام بعد.</div></div>' +
    '<div class="sty-h" id="pbactH">النشاط</div><div id="pbact" class="facts"><div>مفيش نشاط بعد.</div></div>' +
    '</div></section>');
  // كل المزايا: كل الأدوات والمزايا في شاشة واحدة مجموعات، عشان القايمة الجانبية تفضل قصيرة.
  const allScr = mk('<section id="allScr" class="view" hidden>' +
    '<div class="allhead">' +
    '<button type="button" class="allback vback" aria-label="رجوع">‹</button>' +
    '<div class="allttl"><b>كل المزايا</b><small>أدوات ذكية .. في مكان واحد</small><i class="allsq"><svg viewBox="0 0 60 8" aria-hidden="true"><path d="M2 5c6-4 12 4 18 0s12-4 18 0 12 4 18 0" fill="none" stroke="url(#plg)" stroke-width="2.4" stroke-linecap="round"/></svg></i></div>' +
    '<span class="allplanet" aria-hidden="true"><svg viewBox="0 0 48 48"><defs><linearGradient id="plg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs><circle cx="24" cy="21" r="11.5" fill="url(#plg)"/><ellipse cx="24" cy="26" rx="19" ry="6.5" fill="none" stroke="url(#plg)" stroke-width="2.4" transform="rotate(-16 24 26)"/><circle cx="18.5" cy="16" r="2" fill="#fff" opacity=".85"/></svg></span>' +
    '</div>' +
    '<div class="allscroll">' +
    '<label class="allsearch2"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="allQ" type="search" aria-label="ابحث عن أي أداة" placeholder="ابحث عن أي أداة..." autocomplete="off"></label>' +
    '<div id="allCount" class="allcount"></div>' +
    '<div id="allBody"></div>' +
    '</div>' +
    '<nav class="allnav">' +
    '<button type="button" data-n="hub" class="on"><i data-ic="home"></i><span>الرئيسية</span></button>' +
    '<button type="button" data-n="all"><i data-ic="grid"></i><span>الأدوات</span></button>' +
    '<button type="button" data-n="fav"><i data-ic="heart"></i><span>المفضلة</span></button>' +
    '<button type="button" data-n="set"><i data-ic="gear"></i><span>الإعدادات</span></button>' +
    '</nav></section>');
  const tabs = mk('<nav id="tabs" hidden><button type="button" data-t="home" class="on"><i data-ic="home"></i>الرئيسية</button><button type="button" data-t="chat"><i data-ic="chat"></i>المحادثات</button><button type="button" data-t="lib"><i data-ic="grid"></i>المكتبة</button><button type="button" data-t="set"><i data-ic="gear"></i>الإعدادات</button></nav>');
  main.append(hub, img, lib, proj, projDet, board, allScr, tabs);
  // suggestion chips live in the hub now (the home screen is clean like the mockup)
  if (window.fillIcons) fillIcons();
  const chipBox = $('#chips'); if (chipBox) { chipBox.hidden = false; chipBox.classList.add('hubchips'); hub.querySelector('.vbody').append(chipBox); }
  // The viewer used to show the picture and nothing else: no way to take it out of the app.
  const zoom = mk('<div id="zoom" class="modal" hidden><div class="zoombox"><img alt="صورة مولّدة">' +
    '<div class="zoom-bar"><button type="button" id="zdl">⬇ تحميل</button><button type="button" id="zsh">⤴ مشاركة</button>' +
    '<button type="button" id="zdel" class="danger">🗑 حذف</button><button type="button" id="zx" class="icon" aria-label="إغلاق">✕</button></div></div></div>');
  document.body.append(zoom);
  let zref = null;
  const dlImage = src => { const a = document.createElement('a'); a.href = src; a.download = 'image-' + Date.now() + '.jpg'; document.body.append(a); a.click(); a.remove(); };
  function openZoom(src, msg, chat) { if (!src) return; zref = { src, msg: msg || null, chat: chat || null }; zoom.querySelector('img').src = src; zoom.hidden = false; }
  window.openZoom = openZoom;
  zoom.onclick = e => { if (!e.target.closest('.zoombox') || e.target.id === 'zx') zoom.hidden = true; };
  zoom.querySelector('#zdl').onclick = () => { if (zref) dlImage(zref.src); };
  zoom.querySelector('#zsh').onclick = async () => {
    if (!zref) return;
    try {
      const b = await (await fetch(zref.src)).blob();
      const f = new File([b], 'image.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
      else if (navigator.share) await navigator.share({ title: 'صورة من Nexora', text: 'صورة من Nexora' });
      else dlImage(zref.src);
    } catch (e) { if (!(e && e.name === 'AbortError')) dlImage(zref.src); }
  };
  zoom.querySelector('#zdel').onclick = () => {
    // صورة من المكتبة المستقلة (مش مربوطة بمحادثة): تتشال من المخزن وبس.
    if (zref && zref.chat && zref.chat.__lib) {
      if (!confirm('تحذف الصورة دي من المكتبة؟')) return;
      try { if (window.__libDel) window.__libDel(zref.chat.__lib); } catch (e) {}
      zoom.hidden = true; zref = null; gallery(); return;
    }
    if (!zref || !zref.chat || !zref.msg) { toast('مش لاقي الصورة دي في المحادثات.'); return; }
    if (!confirm('تحذف الصورة دي من المكتبة؟')) return;
    const i = zref.chat.msgs.indexOf(zref.msg); if (i >= 0) zref.chat.msgs.splice(i, 1);
    save(); render(); zoom.hidden = true; zref = null; gallery();
  };

  const views = { hub, img, lib, proj, projDet, pb: board, all: allScr };
  // شاشة «مشاريعي» بترسم مرة واحدة عند الفتح، فلو الطالب سجّل الدخول وهو واقف عليها كانت تفضل
  // شايفة «مشاريعك هتظهر هنا بعد ما تسجّل دخولك» والاسم في القايمة الجانبية يقول مسجّل — أول
  // انطباع إن مشاريعه ضاعت. بقت بتترسم تاني أول ما حالة الدخول تتغير.
  window.addEventListener('instinct:auth', function () {
    try { if (!proj.hidden) projRender(); } catch (e) {}
  });
  // Later files (tools.js) add their own screen without editing this map.
  window.registerView = (k, el) => { views[k] = el; };
  let style = '';
  function view(n) {
    // المحرر طبقة بكامل الشاشة: أي تنقّل لشاشة تانية بيقفله. قبل كده كان بيفضل مفتوح فوق
    // المشروع الجديد، فتبويبات مشروع قديم تبان كأنها بتاعته (بلاغ محمد الساعة ٣ الفجر).
    if (window.editorClose) { try { window.editorClose(); } catch (e) {} }
    // آخر شاشة اتفتحت بتتحفظ، وبتترجع بعد التحديث (R2-03): قبل كده التحديث كان بيرجّعك
    // للمحادثة المثبتة وانت في المكتبة أو في مشروع.
    try { if (['lib', 'proj', 'hub', 'all', 'tool'].indexOf(n) >= 0) localStorage.lastView = n; } catch (e) {}
    Object.entries(views).forEach(([k, el]) => el.hidden = k !== n);
    tabs.hidden = !(n === 'hub' || n === 'lib');
    document.body.classList.toggle('tabs-on', !tabs.hidden);
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.t === 'home' && n === 'hub') || (b.dataset.t === 'lib' && n === 'lib')));
    if (n === 'lib') gallery();
    if (n === 'proj') projRender();
    if (n === 'all') allRender();
    if (window.side) try { side(false); } catch {}
  }
  // كل ميزة موجودة في مكان واحد: ٧ أقسام، ومفيش قسم فيه كارت أو كارتين.
  // كل كارت بينفّذ نفس اللي كان الصف القديم بينفّذه (نفس الزر المخفي أو نفس الأداة)، فمفيش وظيفة اتشالت.
  // محمد طلب ٩ ديسمبر: قلّل الأقسام، وحط اللي زي بعضه مع بعض.
  const ALL_FEATURES = [
    { g: 'التطبيقات', ic: 'grid', tone: 'violet', art: 1, items: [
      { t: "الدروس", ic: "note", tone: "violet", tool: "lessons", note: "دروس محمد التفاعلية — التطبيق كامل" },
      { t: "الروتين", ic: "clipboard", tone: "amber", tool: "routine", note: "روتين محمد اليومي — التطبيق كامل" },
    ] },
    { g: 'ملفاتك والمساعد', ic: 'shield', tone: 'blue', items: [
      { t: "تحليل ملف", ic: "file", tone: "violet", row: "drFile" },
      { t: "المكتبة", ic: "image", tone: "amber", row: "drLib" },
      { t: "الملخص الذكي", ic: "sparkle", tone: "teal", tool: "sum" },
    ] },
    { g: 'المشاريع', ic: 'briefcase', tone: 'violet', art: 1, items: [
      { t: "مشاريعي", ic: "briefcase", tone: "blue", row: "drProj" },
      { t: "لوحة المهام", ic: "clipboard", tone: "amber", psec: "tasks" },
      { t: "Nexora Lab", ic: "code", tone: "violet", tool: "lab", note: "الرئيسية واللغات والقوالب" },
      { t: "محرر الأكواد — ملفات مستقلة", ic: "code", tone: "indigo", editor: 1, note: "ملفات مستقلة" },
      { t: "تشغيل الأكواد", ic: "code", tone: "indigo", tool: "playground" },
      { t: "مستعرض Git", ic: "folder", tone: "indigo", tool: "gitviz" },
    ] },
    { g: 'البحث والذكاء الاصطناعي', ic: 'web', tone: 'teal', items: [
      { t: "الوكيل الذكي", ic: "agent", tone: "teal", row: "drAgent" },
      { t: "الوكلاء", ic: "agent", tone: "violet", tool: "agents" },
      { t: "بحث ويب", ic: "web", tone: "cyan", tool: "webresearch" },
      { t: "تحليل البيانات", ic: "chart", tone: "cyan", tool: "dataanalyzer" },
      { t: "بناء برومبت", ic: "sparkle", tone: "cyan", tool: "promptstudio" },
    ] },
    { g: 'الكتابة والدراسة', ic: 'note', tone: 'violet', items: [
      { t: "مساعد الكتابة", ic: "note", tone: "amber", tool: "writingassistant" },
      { t: "ترجمة نصوص", ic: "web", tone: "amber", tool: "translate" },
      { t: "حل المسائل", ic: "chart", tone: "violet", tool: "mathsolve" },
      { t: "المعادلات", ic: "code", tone: "violet", tool: "eqedit" },
    ] },
    { g: 'الصور والصوت', ic: 'image', tone: 'pink', items: [
      { t: "إنشاء صورة", ic: "image", tone: "violet", row: "drImg" },
      { t: "محرر الفيديو", ic: "film", tone: "pink", tool: "videoeditor" },
      { t: "النص لصوت", ic: "speaker", tone: "pink", tool: "tts" },
    ] },
    { g: 'يومية', ic: 'clock', tone: 'amber', items: [
      { t: "مولّد QR", ic: "grid", tone: "blue", tool: "qr" },
      { t: "تقويم", ic: "calendar", tone: "amber", tool: "calendar" },
      { t: "محوّل العملات", ic: "chart", tone: "amber", tool: "currency" },
      { t: "مؤقّت التركيز", ic: "timer", tone: "amber", tool: "timer" },
    ] },
    { g: 'حساب وأرقام', ic: 'chart', tone: 'blue', items: [
      { t: "حاسبة علمية", ic: "calc", tone: "blue", tool: "calc" },
      { t: "حاسبة النسبة", ic: "chart", tone: "blue", tool: "pct" },
      { t: "حاسبة العمر", ic: "clock", tone: "blue", tool: "age" },
    ] },
  ];
  const FAV_KEY = 'allFavs';
  let allMode = 'all';
  function useGet() { try { return JSON.parse(localStorage.getItem(FAV_KEY) || '{}'); } catch (e) { return {}; } }
  function useBump(name) {
    const u = useGet();
    u[name] = (u[name] || 0) + 1;
    try { localStorage.setItem(FAV_KEY, JSON.stringify(u)); } catch (e) {}
  }
  function laptopArt() {
    const d = document.createElement('div');
    d.className = 'allart';
    d.innerHTML = '<svg viewBox="0 0 160 104" aria-hidden="true">' +
      '<defs><linearGradient id="lapg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs>' +
      '<ellipse cx="80" cy="92" rx="58" ry="8" fill="rgba(139,92,246,.28)"/>' +
      '<rect x="33" y="16" width="94" height="60" rx="7" fill="rgba(139,92,246,.20)" stroke="url(#lapg)" stroke-width="2.6"/>' +
      '<path d="M58 38l-9 9 9 9M102 38l9 9-9 9M90 33l-16 28" fill="none" stroke="url(#lapg)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M22 80h116l-9 9H31z" fill="rgba(59,130,246,.28)" stroke="url(#lapg)" stroke-width="2.6" stroke-linejoin="round"/>' +
      '</svg>';
    return d;
  }
  function allPill(it, redraw) {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'allpill';
    const ic = document.createElement('span');
    ic.className = 'pill-ic tone-' + (it.tone || 'violet');
    ic.setAttribute('data-ic', it.ic || 'grid');
    const tx = document.createElement('span');
    tx.className = 'pill-tx';
    const b = document.createElement('b');
    b.textContent = it.t;
    tx.appendChild(b);
    if (it.note) { const sm = document.createElement('small'); sm.textContent = it.note; tx.appendChild(sm); c.classList.add('has-note'); }
    const go = document.createElement('i');
    go.className = 'pill-go';
    go.textContent = '‹';
    c.appendChild(ic); c.appendChild(tx); c.appendChild(go);
    if (it.tool) c.setAttribute('data-tool', it.tool);
    c.onclick = function () {
      if (c.getAttribute('aria-busy') === 'true') return;
      c.setAttribute('aria-busy', 'true');
      c.classList.add('card-loading');
      setTimeout(function () { c.removeAttribute('aria-busy'); c.classList.remove('card-loading'); }, 4000);
      try { side(false); } catch (e) {}
      try { useBump(it.t); } catch (e) {}
      // محرر الأكواد بقى ليه صفحة Home وصفحة اختيار لغة: التايل بيفتح الـHome، ومنها
      // المستخدم يفتح مشروع أو يعمل واحد جديد. لو الصفحة مش متحمّلة بنرجع للمحرر القديم.
      if (it.editor && window.studioOpen) { window.studioOpen(); return; }
      if (it.editor && window.openCodeEditor) { window.openCodeEditor(); return; }
      if (it.auth) { const m = document.getElementById('authModal'); if (m) m.hidden = false; return; }
      if (it.psec) { if (window.showView) window.showView('proj'); if (window.projShowSection) window.projShowSection(it.psec); return; }
      if (it.sec) { if (window.openProjSection) return window.openProjSection(it.sec); return; }
      if (it.tool && window.openToolSafe) return window.openToolSafe(it.tool);
      if (it.tool && window.openTool) return window.openTool(it.tool);
      const row = it.row ? document.getElementById(it.row) : null;
      if (row) row.click();
    };
    return c;
  }
  function allRender() {
    const box = $('#allBody'); if (!box) return;
    box.innerHTML = '';
    const wrap = document.createElement('div');
    box.appendChild(wrap);
    const q = $('#allQ');
    // بحث الأدوات: بيتقبل عربي وإنجليزي، وبيتجاهل الهمزات والتشكيل و«ة/ه» و«ى/ي» و«ال» في أول الكلمة،
    // وبيدوّر في اسم الأداة وكودها الإنجليزي مع بعض (قبل كده كان بيقارن الاسم العربي بس).
    function nrm(x) {
      return String(x == null ? '' : x).toLowerCase()
        .replace(/[\u064B-\u0652\u0640]/g, '')
        .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
        .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
        .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
        .replace(/\s+/g, ' ').trim();
    }
    function bare(x) { return nrm(x).split(' ').map(function (w) { return w.replace(/^\u0627\u0644/, ''); }).join(' '); }
    // جذر مبسّط: بيشيل «ال» من الأول ولواحق الجمع/التأنيث من الآخر، عشان «عملة» تلاقي «العملات».
    function stemWord(w) {
      return w.replace(/^\u0627\u0644/, '').replace(/(\u0627\u062A|\u0648\u0646|\u064A\u0646|\u0647\u0627|\u0647|\u0629|\u064A)$/, '');
    }
    function hit(it, f) {
      if (!f) return true;
      const qn = nrm(f), qb = bare(f);
      const keys = [it.t, it.tool, it.sec, it.row, it.psec, it.note, it.k];
      const hay = keys.filter(Boolean).map(nrm).join(' | ');
      if (hay.indexOf(qn) >= 0) return true;
      if (bare(keys.filter(Boolean).join(' ')).indexOf(qb) >= 0) return true;
      const qw = bare(f).split(' ').map(stemWord).filter(function (w) { return w.length >= 3; });
      if (!qw.length) return false;
      const words = bare(keys.filter(Boolean).join(' ')).split(' ').map(stemWord);
      return qw.every(function (t) {
        return words.some(function (w) { return w === t || (w.length >= 3 && (w.indexOf(t) === 0 || t.indexOf(w) === 0)); });
      });
    }
    // الكروت اللي محمد طلب شيلها: بتتفلتر من الرسم (العادي والأكثر استخدامًا) مش بتتمسح من الملف.
    function keptItem(it) {
      if (!it) return false;
      if (it.tool) return !(window.__removedTools && window.__removedTools.has(it.tool));
      if (it.psec === 'tasks') return false;   // «لوحة المهام» كارت مختصر؛ القسم نفسه جوه مشاريعي شغال
      return true;
    }
    function draw(filter) {
      wrap.innerHTML = '';
      const f = String(filter || '').trim().toLowerCase();
      let shown = 0;
      if (allMode === 'fav') {
        const u = useGet();
        const all = [];
        ALL_FEATURES.forEach(function (grp) { (grp.items || []).filter(keptItem).forEach(function (it) { all.push(it); }); });
        const used = all.filter(function (it) { return (u[it.t] || 0) > 0 && hit(it, f); })
          .sort(function (a, b) { return (u[b.t] || 0) - (u[a.t] || 0); });
        const h0 = document.createElement('div');
        h0.className = 'domh';
        const di0 = document.createElement('span');
        di0.className = 'domic tone-pink';
        di0.setAttribute('data-ic', 'heart');
        const hb0 = document.createElement('b');
        hb0.textContent = 'الأكثر استخدامًا';
        h0.appendChild(di0); h0.appendChild(hb0);
        wrap.appendChild(h0);
        if (!used.length) {
          const n0 = document.createElement('div');
          n0.className = 'hint';
          n0.textContent = 'لسه مفيش استخدامات. أول ما تفتح أدوات هتظهر هنا مرتبة بالأكثر استخدامًا.';
          wrap.appendChild(n0);
        } else {
          const rows0 = document.createElement('div');
          rows0.className = 'allrows';
          used.slice(0, 12).forEach(function (it) { rows0.appendChild(allPill(it, function () { draw(q ? q.value : ''); })); });
          wrap.appendChild(rows0);
        }
        if (window.fillIcons) fillIcons();
        return;
      }
      ALL_FEATURES.forEach(function (grp) {
        let items = (grp.items || []).filter(function (it) { return keptItem(it) && hit(it, f); });
  
        if (!items.length) return;
        const h = document.createElement('div');
        h.className = 'domh';
        const di = document.createElement('span');
        di.className = 'domic tone-' + (grp.tone || 'violet');
        di.setAttribute('data-ic', grp.ic || 'grid');
        const hb = document.createElement('b');
        hb.textContent = grp.g;
        h.appendChild(di); h.appendChild(hb);
        wrap.appendChild(h);
        const rows = document.createElement('div');
        rows.className = 'allrows';
        items.forEach(function (it) { rows.appendChild(allPill(it, function () { draw(q ? q.value : ''); })); });
        wrap.appendChild(rows);
        shown += items.length;
      });
      // الرسمة الكبيرة بتاعة اللابتوب في المرجع كانت آخر الصفحة، مش بين الأقسام
      if (!f && ALL_FEATURES.some(function (g) { return g.art; })) wrap.appendChild(laptopArt());
      if (!shown) {
        const n = document.createElement('div');
        n.className = 'hint';
        n.textContent = allMode === 'fav' ? 'مفيش أدوات في المفضلة لسه. المفضلة بتعرض الأكثر استخدامًا، فافتح أي أداة مرة وهتلاقيها هنا.' : 'مفيش أداة بالاسم ده.';
        wrap.appendChild(n);
      }
      // عدّاد ظاهر: العدد الحقيقي اللي على الشاشة، عشان محدش يحتاج يستنتجه من نفسه.
      const cnt = $('#allCount');
      if (cnt) {
        // العدّاد بأرقام لاتينية: «١٦» كانت بتتقري «١١» على ١٢٨٠ بكسل لأن ٦ و١ متشابهين في الحجم ده.
        // العدّاد بيتحسب من الكروت اللي اترسمت فعلًا (كل اللي جوه .allrows) مش من رقم مكتوب بإيد،
        // عشان ميحصلش تاني إن الهيدر يقول ٥٠ والقايمة فيها ٥١.
        const ar = function (n) { return String(n); };
        const pills = wrap.querySelectorAll('.allrows > *').length;
        const grps = wrap.querySelectorAll('.domh').length;
        const total = pills;
        // العدّاد بيعد كروت، مش أدوات: من الـ٤٩ كارت ١٢ بيفتحوا شاشة أو قسم مش أداة، فكلمة «أداة»
        // كانت بتوعد بأكتر من اللي على الشاشة. الرقم زي ما هو، والكلمة بقت «كارت».
        if (allMode === 'fav') cnt.textContent = pills ? ar(pills) + ' كارت استخدمته' : '';
        else if (f) cnt.textContent = pills ? ar(pills) + ' من ' + ar(total) + ' كارت' : '';
        else cnt.textContent = ar(pills) + ' كارت في ' + ar(grps) + ' أقسام';
      }
      if (window.fillIcons) fillIcons();
    }
    draw(q ? q.value : '');
    allScr.querySelectorAll('.allnav [data-n]').forEach(function (btn) {
      btn.onclick = function () {
        const n = btn.dataset.n;
        if (n === 'hub') { if (window.showView) window.showView('hub'); return; }
        if (n === 'set') { const m = document.getElementById('setModal'); if (m) m.hidden = false; return; }
        allMode = n === 'fav' ? 'fav' : 'all';
        allScr.querySelectorAll('.allnav [data-n]').forEach(function (x) { x.classList.toggle('on', x === btn); });
        draw(q ? q.value : '');
        const sc = allScr.querySelector('.allscroll'); if (sc) sc.scrollTop = 0;
      };
    });
    // البحث كان بيتبني مرة واحدة وبيتشبّك على نسخة قديمة من القايمة، فبعد أي إعادة رسم
    // كان بيكتب في عنصر مش في الشاشة والفلترة متشتغلش. دلوقتي كل رسم بيسجّل دالة الرسم
    // بتاعته على صندوق البحث نفسه، والمستمع بينده على آخر واحدة.
    if (q) {
      q._draw = draw;
      if (!q.dataset.wired) {
        q.dataset.wired = '1';
        q.addEventListener('input', function () { if (typeof q._draw === 'function') q._draw(q.value); });
      }
    }
  }
  window.openAllFeatures = function () { allRender(); view('all'); };
  // استرجاع آخر شاشة بعد التحديث. مش بنرجّع «tool» غير لو الأداة لسه موجودة ومش من اللي اتشالت،
  // وبنسيب شاشة الدخول/المودالات زي ما هي عشان ما نفتحش على حالة نص مكتملة.
  window.__restoreLastView = function () {
    try {
      const lv = localStorage.lastView;
      if (!lv) return false;
      if (lv === 'lib') { view('lib'); return true; }
      if (lv === 'proj') { view('proj'); return true; }
      if (lv === 'all') { allRender(); view('all'); return true; }
      if (lv === 'tool') {
        const id = localStorage.lastTool;
        if (id && !(window.__removedTools && window.__removedTools.has(id))) {
          const go = function () { try { if (window.openTool) window.openTool(id); } catch (e) {} };
          if (window.openTool) setTimeout(go, 300);
          else if (window.loadToolReg) window.loadToolReg().then(function () { setTimeout(go, 0); });
          return true;
        }
      }
      return false;
    } catch (e) { return false; }
  };

  window.showView = view;
  document.querySelectorAll('.vback:not(#tBack)').forEach(b => b.onclick = () => {
    // From a project's detail page, back goes to the projects list, not all the way to chat.
    if (b.closest('#projDetScr')) return view('proj');
    view('chat');
  });
  const click = id => { const e = $(id); if (e) e.click(); };
  hub.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const g = b.dataset.go;
    if (g === 'img') return view('img');
    view('chat');
    if (g === 'web') { if (!$('#web').classList.contains('on')) click('#web'); $('#q').focus(); }
    if (g === 'file') click('#file');
    if (g === 'code') { try { if (window.showView) window.showView('chat'); } catch (e) {} if ($('#q')) { $('#q').value = 'اكتب لي كود بايثون يطبع الأرقام من 1 إلى 10 ثم شغّله'; $('#q').focus(); } }
    if (g === 'voice') click('#mic');
    if (g === 'agent' && window.__agentOpen) window.__agentOpen();
  });
  const hbD = $('#hbDisc'); if (hbD) hbD.onclick = () => $('#fgrid').scrollIntoView({ behavior: 'smooth' });
  tabs.querySelectorAll('button').forEach(b => b.onclick = () => {
    const t = b.dataset.t;
    if (t === 'home') view('hub'); else if (t === 'lib') view('lib'); else if (t === 'chat') view('chat'); else { $('#setModal').hidden = false; }
  });
  // drawer shortcuts for the two full screens (the home screen has no grid any more)
  const sett = $('#drSet');
  const shut = () => { try { side(false); } catch (e) {} };
  // Drawer rows are static in index.html now; fall back to creating them on older markup.
  const wire = (sel, fn) => { const el = $(sel); if (!el) return false; el.onclick = () => { shut(); fn(); }; return true; };
  // ---- Project Builder screen -------------------------------------------------------------
  // It never claims a build happened: creating a project returns a plan, and every line below is
  // something the server actually returned.
  // One in-flight request at a time, so «إيقاف نهائي» can really cancel the step that is running
  // instead of only changing a label. An aborted or dropped request comes back as a normal failed
  // result: no button is left dead and no screen is left silent.
  let projAbort = null;
  async function projApi(payload, signal) {
    const h = { 'Content-Type': 'application/json', ...(window.authHdr ? await window.authHdr() : {}) };
    let r;
    try {
      r = await fetch(window.apiUrl ? window.apiUrl('/api/builder') : '/api/builder', { method: 'POST', headers: h, body: JSON.stringify(payload), signal });
    } catch (e) {
      return { status: 0, body: { ok: false, aborted: true, error: 'الطلب اتلغى.' } };
    }
    const j = await r.json().catch(() => ({}));
    return { status: r.status, body: j };
  }
  // Feedback notes: each row is a note the user wrote, and «حوّلها لمهمة» writes it into the
  // project's real task list, so the board shows it.
  function notesRender(notes) {
    const box = $('#pdnotes'); if (!box) return;
    box.innerHTML = '';
    if (!notes || !notes.length) { box.innerHTML = '<div>مفيش ملاحظات.</div>'; return; }
    notes.forEach(function (n) {
      const row = document.createElement('div');
      row.className = 'filrowx';
      const t = document.createElement('span');
      t.textContent = (n.done ? '✅ ' : '') + String(n.text || '').slice(0, 80);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ghost'; b.textContent = 'حوّلها لمهمة';
      b.disabled = !!n.done;
      b.onclick = async function () {
        const msg = $('#pdnoteMsg');
        b.disabled = true;
        if (msg) msg.textContent = 'بحوّلها لمهمة...';
        const r = await projApi({ action: 'noteToTask', id: projCur, note: n.id });
        if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحوّلها.'; return; }
        notesRender(r.body.notes);
        const m2 = $('#pdnoteMsg'); if (m2) m2.textContent = 'اتضافت مهمة في لوحة المشروع.';
      };
      row.appendChild(t); row.appendChild(b); box.appendChild(row);
    });
  }

  // Guided shows the plan and the step-by-step sections; standalone hides them and leaves the files,
  // the machine and the preview. The server stores the choice, so it comes back on any device.
  let projMode = 'guided';
  function projModeSet(mode) {
    projMode = mode === 'standalone' ? 'standalone' : 'guided';
    const g = $('#pdguided'), st = $('#pdstand'), msg = $('#pdmodeMsg');
    const planH = $('#pdplanH'), planBox = $('#pdplanBox'), planSave = $('#pdplansave');
    const planMsg = $('#pdplanMsg');
    const standalone = projMode === 'standalone';
    if (g) g.classList.toggle('on', !standalone);
    if (st) st.classList.toggle('on', standalone);
    [planH, planBox, planSave, planMsg].forEach(function (el) { if (el) el.hidden = standalone; });
    if (msg) msg.textContent = standalone
      ? 'وضع مستقل: الملفات والماكينة بس — الخطة والخطوات مخفية.'
      : 'وضع موجّه: الخطة والخطوات ولوحة المشروع بتمشي معاك.';
  }

  // Build state shown on the project screen: 'active' runs, 'paused' waits, 'stopped' is final.
  let projState = 'active';
  function projCtl(state) {
    projState = state || 'active';
    const pz = $('#pdpause'), sp = $('#pdstop'), msg = $('#pdctlMsg');
    const runB = $('#pdrun'), scB = $('#pdscaf');
    if (projState === 'active') {
      if (pz) { pz.hidden = false; pz.textContent = '⏸ إيقاف مؤقت'; }
      if (sp) sp.hidden = false;
      if (runB) runB.disabled = false;
      if (scB) scB.disabled = false;
      if (msg) msg.textContent = '';
    } else if (projState === 'paused') {
      if (pz) { pz.hidden = false; pz.textContent = '▶ استكمال'; }
      if (sp) sp.hidden = false;
      if (runB) runB.disabled = true;
      if (scB) scB.disabled = true;
      if (msg) msg.textContent = 'متوقف مؤقتًا: خطوات البناء مقفولة لحد ما تدوس «استكمال».';
    } else {
      if (pz) pz.hidden = true;
      if (sp) sp.hidden = true;
      if (runB) runB.disabled = true;
      if (scB) scB.disabled = true;
      if (msg) msg.textContent = 'متوقف نهائيًا: مفيش خطوة بناء هتشتغل. ابدأ مشروع جديد لو عايز تكمل.';
    }
  }
  // كارت «مشاريعي» في المرجع: صفوف مشاريع بأيقونة واسم وحالة ملوّنة، وفوقها إحصاءات.
  // وقت نسبي بالعربي لسطر «آخر تعديل» (من غير أي مكتبة).
  function projAgo(iso) {
    const t = Date.parse(String(iso || ''));
    if (!t) return '';
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return 'من ' + m + ' دقيقة';
    const h = Math.floor(m / 60);
    if (h < 24) return 'من ' + h + ' ساعة';
    const d = Math.floor(h / 24);
    if (d === 1) return 'من يوم';
    if (d < 30) return 'من ' + d + ' يوم';
    const mo = Math.floor(d / 30);
    return mo < 12 ? 'من ' + mo + ' شهر' : 'من سنة';
  }
  function projRenderList(projects) {
    const box = $('#plist'); if (!box) return;
    const list = projects || [];
    const isDone = function (p) { return /done|complete|deliver|تم|خلص/i.test(String(p.status || '')); };
    const isRun = function (p) { return /build|run|active|progress|شغال|جاري/i.test(String(p.status || '')); };
    const sa = $('#pStatAll'), sr = $('#pStatRun'), sd = $('#pStatDone');
    if (sa) sa.textContent = String(list.length);
    if (sr) sr.textContent = String(list.filter(isRun).length);
    if (sd) sd.textContent = String(list.filter(isDone).length);
    if (!list.length) { box.innerHTML = '<div class="hint">مفيش مشاريع لسه. اكتب فكرة فوق وابدأ.</div>'; return; }
    box.innerHTML = '';
    list.forEach(function (p) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'nx-proj';
      row.style.width = '100%';
      row.style.font = 'inherit';
      row.style.color = 'inherit';
      row.style.textAlign = 'right';
      row.style.cursor = 'pointer';
      const cls = isDone(p) ? 'done' : isRun(p) ? 'run' : 'wait';
      const label = isDone(p) ? 'خلص' : isRun(p) ? 'شغال' : 'في الانتظار';
      const name = document.createElement('b');
      name.textContent = p.name || 'مشروع';
      name.style.fontSize = '15px';
      const meta = document.createElement('div');
      meta.className = 'nx-mut nx-small';
      // سطر البيانات زي الكارت: «آخر تعديل …» من updated_at الحقيقي بدل نص ثابت.
      const when = projAgo(p.updated_at);
      meta.textContent = when ? ('آخر تعديل ' + when) : 'دوس تفتح المشروع وملفاته';
      const grow = document.createElement('div');
      grow.className = 'nx-grow';
      grow.appendChild(name); grow.appendChild(meta);
      const pic = document.createElement('div');
      pic.className = 'pic';
      // أيقونة من مجموعة أيقونات التطبيق نفسها بدل إيموجي (الإيموجي مش مضمون على كل جهاز).
      try { pic.innerHTML = ico('grid'); } catch (e) { pic.textContent = '📁'; }
      const pill = document.createElement('span');
      pill.className = 'nx-pill ' + cls;
      pill.textContent = label;
      const wrap = document.createElement('div');
      wrap.className = 'nx-row';
      wrap.appendChild(pic); wrap.appendChild(grow); wrap.appendChild(pill);
      row.appendChild(wrap);
      // شريط التقدم زي الكارت: نسبة + شريط + «X مهمة من Y خلصت». الأرقام جاية من
      // عدّاد المهام اللي الـAPI بيرجّعه مع قائمة المشاريع؛ لو مفيش مهام بنقولها بصراحة.
      const total = Number(p.tasks_total || 0), doneN = Number(p.tasks_done || 0);
      const prog = document.createElement('div');
      prog.className = 'nx-prog';
      if (total > 0) {
        const pct = Math.max(0, Math.min(100, Math.round(doneN / total * 100)));
        const pctEl = document.createElement('span');
        pctEl.className = 'nx-pct';
        pctEl.textContent = pct + '%';
        const track = document.createElement('div');
        track.className = 'nx-track';
        const fill = document.createElement('i');
        fill.className = 'nx-fill ' + cls;
        fill.style.width = pct + '%';
        track.appendChild(fill);
        prog.appendChild(pctEl); prog.appendChild(track);
        const det = document.createElement('div');
        det.className = 'nx-mut nx-small';
        det.textContent = doneN + ' مهمة من ' + total + ' خلصت';
        prog.appendChild(det);
      } else {
        const det = document.createElement('div');
        det.className = 'nx-mut nx-small';
        det.textContent = 'لسه مفيش مهام في المشروع ده';
        prog.appendChild(det);
      }
      row.appendChild(prog);
      row.onclick = function () { projOpen(p.id); };
      box.appendChild(row);
    });
  }
  // ملخّص مشاريع المستخدم للشات: اسم + حالة، بيتحدّث كل دقيقة عشان مايبعتش طلب مع كل رسالة.
  let projBriefCache = { at: 0, list: [] };
  window.projBrief = async function () {
    if (Date.now() - projBriefCache.at < 60000) return projBriefCache.list;
    try {
      const r = await projApi({ action: 'list' });
      if (!r.body || !r.body.ok) return projBriefCache.list;
      projBriefCache = { at: Date.now(), list: (r.body.projects || []).slice(0, 12).map(p => ({ name: String(p.name || ''), status: String(p.status || '') })) };
      return projBriefCache.list;
    } catch (e) { return projBriefCache.list; }
  };
  async function projRenderArch() {
    const box = $('#plistArch'); if (!box) return;
    const r = await projApi({ action: 'archiveList' });
    if (!r.body || !r.body.ok) { box.innerHTML = '<div class="hint">مش قادر أجيب الأرشيف دلوقتي.</div>'; return; }
    const list = r.body.projects || [];
    box.innerHTML = '';
    if (!list.length) { box.innerHTML = '<div class="hint">مفيش مشاريع مؤرشفة.</div>'; return; }
    list.forEach(function (p) {
      const row = document.createElement('div');
      row.className = 'filerow';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ghost';
      b.textContent = 'رجّع: ' + (p.name || 'مشروع');
      b.onclick = async function () {
        b.disabled = true;
        const r2 = await projApi({ action: 'restoreProject', id: p.id });
        b.disabled = false;
        if (!r2.body || !r2.body.ok) { alert((r2.body && r2.body.error) || 'مش قادر أرجّع المشروع دلوقتي'); return; }
        await projRender();
      };
      row.appendChild(b);
      box.appendChild(row);
    });
  }
  async function projRender() {
    const msg = $('#pmsg'); if (msg) msg.textContent = 'بجيب مشاريعك...';
    const r = await projApi({ action: 'list' });
    if (r.status === 401) {
      // زائر مش مسجّل: مفيش «مشاريعك: مفيش مشاريع» ولا أرشيف فاضي — دول بيوحّحوا إن الحساب فاضي،
      // والمشكلة الحقيقية إنه لسه مسجّلش. بقى فيه زرار دخول في نفس المكان.
      if (msg) msg.textContent = '';
      const l = $('#plist');
      if (l) l.innerHTML = '<div style="line-height:1.8">مشاريعك هتظهر هنا بعد ما تسجّل دخولك.</div><button type="button" class="genbtn" data-signin="1" style="margin-top:10px">تسجيل الدخول</button>';
      const ar = $('#plistArch');
      if (ar) ar.innerHTML = '<div class="hint">الأرشيف كمان بيظهر بعد تسجيل الدخول.</div>';
      // زرار «إنشاء المشروع» كان بيفضل شكله شغال وهو مستحيل ينجح من غير حساب: بيفتح تسجيل الدخول بدل ما يفشل.
      const c = $('#pcreate'); if (c) c.dataset.signinOnly = '1';
      return;
    }
    { const c = $('#pcreate'); if (c) delete c.dataset.signinOnly; }
    if (!r.body || !r.body.ok) {
      // الفشل مايتعرضش كإنه «مفيش مشاريع»: الرسالة بتتحط جوه القايمة نفسها ومعاها زرار «جرّب تاني»،
      // عشان يعرف إن ده عطل مش حساب فاضي.
      if (msg) msg.textContent = '';
      const box = $('#plist');
      if (box) {
        box.innerHTML = '';
        const t = document.createElement('div');
        t.style.lineHeight = '1.8';
        t.textContent = 'مش قادر أجيب مشاريعك دلوقتي.';
        box.appendChild(t);
        const why = String((r.body && r.body.error) || '').trim();
        if (why) { const w = document.createElement('div'); w.className = 'hint'; w.textContent = 'السبب: ' + why; box.appendChild(w); }
        const again = document.createElement('button');
        again.type = 'button'; again.className = 'ghost'; again.textContent = 'جرّب تاني';
        again.onclick = function () { again.disabled = true; projRender(); };
        box.appendChild(again);
      }
      return;
    }
    // عدد المشاريع بأرقام لاتينية: «١٦» كانت بتتقري «١١» على شاشة عادية.
    if (msg) msg.textContent = r.body.count ? ('عندك ' + r.body.count + ' مشروع.') : '';
    projRenderList(r.body.projects);
    try { await projRenderArch(); } catch (e) {}
  }
  // «مشاريعي» هي الوجهة الوحيدة في القائمة: المهام والنشاط أقسام جواها، مش صفحات تانية.
  function projShowSection(sec) {
    sec = sec === 'tasks' || sec === 'act' ? sec : 'list';
    const map = { list: 'psecList', tasks: 'psecTasks', act: 'psecAct' };
    Object.keys(map).forEach(function (k) {
      const el = document.getElementById(map[k]);
      if (el) el.hidden = (k !== sec);
      const b = document.querySelector('#pseg [data-psec="' + k + '"]');
      if (b) b.classList.toggle('on', k === sec);
    });
    if (sec !== 'list') projLoadSection(sec);
  }
  async function projLoadSection(sec) {
    const msg = document.getElementById(sec === 'tasks' ? 'pstMsg' : 'psaMsg');
    const box = document.getElementById(sec === 'tasks' ? 'pstBox' : 'psaBox');
    if (!box) return;
    // الضيف مالوش مشاريع محفوظة، فالجلب كان بيفضل معلّق على «بجيب مشاريعك…» فوق صفحة فاضية
    // (تقرير QA الجولة ٢، R2-11). بنقولها فورًا بدل ما نستنى طلب مش ممكن ينجح.
    let authed = false;
    try { const h = window.authHdr ? await window.authHdr() : null; authed = !!(h && h.Authorization); } catch (e) { authed = false; }
    if (!authed) {
      if (msg) msg.textContent = '';
      box.innerHTML = '<div class="hint">' + (sec === 'tasks'
        ? 'لوحة المهام بتورّي مهام مشاريعك المحفوظة. سجّل الدخول عشان تشوفها.'
        : 'مركز النشاط بيسجّل اللي بيحصل في مشاريعك المحفوظة. سجّل الدخول عشان تشوفه.') + '</div>';
      return;
    }
    let id = null;
    try { id = localStorage.projLast || null; } catch (e) {}
    if (!id) {
      if (msg) msg.textContent = 'بجيب مشاريعك...';
      const r0 = await projApi({ action: 'list' });
      const first = (r0 && r0.body && Array.isArray(r0.body.projects) && r0.body.projects[0]) || null;
      id = first && first.id;
    }
    if (!id) {
      box.innerHTML = '';
      if (msg) msg.textContent = 'اعمل مشروع الأول، وبعدها المهام والنشاط هيظهروا هنا.';
      return;
    }
    if (msg) msg.textContent = 'بجيب البيانات...';
    const r = await projApi({ action: 'board', id: id });
    if (!r.body || !r.body.ok) {
      if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أجيب البيانات دلوقتي.';
      return;
    }
    if (msg) msg.textContent = '';
    const b = r.body;
    box.innerHTML = '';
    if (sec === 'tasks') {
      const tasks = b.tasks || [];
      if (!tasks.length) { box.innerHTML = emptySection('مفيش مهام بعد في المشروع ده.'); return; }
      TASK_STEPS.forEach(function (st) {
        const group = tasks.filter(function (t) { return t.status === st; });
        // العمود الفاضي بيبان: «قيد التنفيذ (0)» معلومة، واختفاؤه بيوحي إن العمود مش موجود.
        const h = document.createElement('div');
        h.className = 'sty-h';
        h.textContent = TASK_AR[st] + ' (' + group.length + ')';
        box.appendChild(h);
        group.forEach(function (t) {
          const row = document.createElement('div');
          row.className = 'facts';
          row.style.margin = '0 0 6px';
          row.innerHTML = '<div></div>';
          row.firstChild.textContent = taskLabel(st, t.title);
          taskDim(row, st);
          box.appendChild(row);
        });
      });
      const c2 = b.counts || {};
      if (c2.tasks) {
        const s2 = document.createElement('div');
        s2.className = 'hint';
        s2.textContent = 'الإنجاز ' + arNum(c2.percent || 0) + '% · ' + arNum(c2.done || 0) + ' من ' + arNum(c2.tasks || 0) + ' مهمة';
        box.appendChild(s2);
      }
      return;
    }
    if (!b.activity || !b.activity.length) { box.innerHTML = emptySection('مفيش نشاط مسجل بعد.'); return; }
    b.activity.forEach(function (a) {
      const d = document.createElement('div');
      d.className = 'facts';
      d.style.margin = '0 0 6px';
      d.innerHTML = '<div></div>';
      const when = a.at ? new Date(a.at).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      d.firstChild.textContent = when + ' · ' + a.text;
      box.appendChild(d);
    });
  }
  // الحالة الفاضية كانت سطر واحد في نص شاشة فاضية ومفيش طريق منها. بقت تقول إيه اللي بيتسجل هنا
  // وفيها زرار يرجعك للمشاريع.
  const emptySection = function (line) {
    return '<div>' + line + '</div>' +
      '<div class="hint" style="margin-top:8px">المهام والنشاط بيتسجلوا لوحدهم أول ما تشتغل على المشروع: الوكلاء، الاختبارات، البناء، أو أي تعديل على ملفاته.</div>' +
      '<button type="button" class="ghost" style="margin-top:12px" data-golist="1">روح لمشاريعي</button>';
  };
  ['psecTasks', 'psecAct'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-golist]') : null;
      if (b) projShowSection('list');
    });
  });
  // زرار الدخول جوه «مشاريعي»: بينده نفس زرار الدخول اللي في الدرج بدل ما يفتح مسار تاني.
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-signin]') : null;
    if (!b) return;
    const a = document.getElementById('authBtn');
    if (a) a.click();
  });
  window.projShowSection = projShowSection;
  document.querySelectorAll('#pseg [data-psec]').forEach(function (b) {
    b.onclick = function () { projShowSection(b.dataset.psec); };
  });

  const pdEditorBtn = $('#pdEditor');
  if (pdEditorBtn) pdEditorBtn.onclick = function () {
    if (!projCur) { const m = $('#pdfilem'); if (m) m.textContent = 'افتح مشروع الأول عشان تعدّل ملفاته.'; return; }
    window.openCodeEditor();
  };
  // Opening a project shows what is really saved for it (files from the database, nothing invented),
  // and running a command returns the machine's own output or the real error.
  let projCur = null;
  let projFileList = [];
  // المحرر بيفتح ملفات المشروع الحقيقية اللي محفوظة على السيرفر، ولو مفيش مشروع بيفتح ملف فاضي.
  window.openCodeEditor = async function () {
    // المحرر بيتحمّل هنا أول مرة (مش مع تحميل الصفحة)، فبنستناه قبل ما نفتح.
    if (!window.editorOpen && window.loadEditor) { try { await window.loadEditor(); } catch (e) {} }
    if (!window.editorOpen) return false;
    // المحرر القديم بيتقفل الأول: نسخة مفتوحة فوق المشروع الجديد هي اللي كانت بتخلي تبويبات
    // مشروع تظهر جوه مشروع تاني.
    try { if (window.editorClose) window.editorClose(); } catch (e) {}
    const files = [];
    let paths = [];
    // قائمة الملفات بتتجاب من السيرفر للمشروع الحالي، مش من نسخة قديمة في الذاكرة: لو المستخدم
    // دوّر مشروعين ورا بعض، projFileList ممكن تكون لسه بتاعة اللي قبله.
    try {
      const g = await projApi({ action: 'get', id: projCur });
      if (g.body && g.body.ok) paths = (g.body.files || []).filter(function (f) { return !String(f.path).endsWith('/'); }).map(function (f) { return f.path; });
    } catch (e) {}
    if (!paths.length) paths = (projFileList || []).slice(0, 20);
    for (let i = 0; i < paths.length; i++) {
      let value = '';
      try {
        const r = await projApi({ action: 'readFile', id: projCur, path: paths[i] });
        if (r.body && r.body.ok) value = r.body.content || '';
      } catch (e) {}
      files.push({ path: paths[i], value: value });
    }
    if (!files.length) files.push({ path: 'main.py', value: '' });
    // projectId لازم يتعدى: من غيره كل المشاريع بتشارك نفس مفتاح المسودة ed.auto.local،
    // فتبويبات مشروع تظهر جوه مشروع تاني.
    const _pid = projCur != null ? String(projCur) : null;
    // onSave: من غيره المحرر كان بيعدّل في نسخة على الشاشة بس، والملف على السيرفر يفضل 0 بايت
    // بعد الريفريش — ده اللي QA سماه فقد بيانات. الحفظ التلقائي بيمر من هنا لنفس action الموقع.
    window.editorOpen({
      files: files, projectId: _pid, projectName: (($('#pdt') && $('#pdt').textContent) || '').trim(),
      onSave: async function (rows) {
        if (projCur == null) return { ok: false, error: 'مفيش مشروع مفتوح' };
        const id = projCur;
        try {
          const r = await projApi({ action: 'saveFiles', id: id, files: rows });
          if (r.body && r.body.ok) { try { if (Array.isArray(r.body.files)) drawFiles(r.body.files); } catch (e) {} return { ok: true, saved: (r.body.saved || rows.length) }; }
          return { ok: false, error: (r.body && (r.body.error || r.body.message)) || 'مش قادر أحفظ' };
        } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
      },
      // قبل أي حفظ المحرر بيسأل عن نسخة السيرفر: لو الملف اتغيّر من مكان تاني (تاب تاني،
      // جهاز تاني، أو وكيل بيصلّح ملف) بنرفض الكتابة بدل ما نمسح تعديل أحدث.
      onRead: async function (path) {
        if (projCur == null) return null;
        try {
          const r = await projApi({ action: 'readFile', id: projCur, path: path });
          return (r.body && r.body.ok) ? String(r.body.content == null ? '' : r.body.content) : null;
        } catch (e) { return null; }
      }
    });
    return true;
  };
  // القايمة دي بتترسم من اللي راجع من السيرفر بعد أي كتابة، مش من نسخة قديمة في الذاكرة:
  // قبل كده كانت بتترسم مرة واحدة وقت فتح المشروع، فالحفظ كان بيقول «اتحفظ» والحجم يفضل 0
  // لحد ما الصفحة تتحمل من الأول.
  function drawFiles(files) {
    const fb = $('#pdfiles');
    if (!fb) return;
    const list = Array.isArray(files) ? files : [];
    fb.innerHTML = '';
    if (!list.length) { fb.innerHTML = '<div>مفيش ملفات محفوظة للمشروع ده لسه.</div>'; return; }
    list.forEach(function (f) {
      // A folder is a saved row whose path ends with '/': it shows as a folder line with its own
      // rename and delete, because a folder has no text to edit.
      if (String(f.path).endsWith('/')) {
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'dr-item';
        d.style.textAlign = 'right';
        d.textContent = '📁 ' + String(f.path).replace(/\/$/, '');
        d.onclick = function () { renOpen(f.path); };
        fb.appendChild(d);
        return;
      }
      // A file row opens the editor: the text shown is the text saved on the server, not a copy.
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'dr-item';
      d.style.textAlign = 'right';
      d.textContent = f.path + ' · ' + (f.bytes || 0) + ' بايت';
      d.onclick = function () { fileOpen(f.path); };
      fb.appendChild(d);
    });
  }
  // بترجع القايمة من السيرفر بعد الكتابة. لو الملف الجديد مش ظاهر فيها (تأخير قراءة بعد كتابة)،
  // بتحاول تاني مرة واحدة، ولو لسه مش ظاهر بتحط السطر اللي إحنا متأكدين إنه اتعمل.
  async function refreshFiles(mustHave) {
    if (!projCur) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await projApi({ action: 'get', id: projCur });
      const files = (r.body && r.body.ok && r.body.files) || null;
      if (files) {
        projFileList = files.filter(function (f) { return !String(f.path).endsWith('/'); }).map(function (f) { return f.path; });
        drawFiles(files);
        if (!mustHave || files.some(function (f) { return f.path === mustHave; })) return files;
      }
      await new Promise(function (res) { setTimeout(res, 600); });
    }
    return null;
  }
  // المحرر بينادي الدالة دي بعد كل حفظ ناجح، فتتبني شجرة الملفات من السيرفر تاني.
  window.__edFilesChanged = function () {
    try {
      window.__edFileCount = (projFileList || []).length;
      console.log('EDFILES->screens', window.__edFileCount);
      refreshFiles().then(function (files) {
        window.__edFileCount = files ? files.length : -1;
        console.log('EDFILES<-server', window.__edFileCount);
        // الشجرة جوه المحرر بتترسم من لقطة وقت الفتح، فبنبعتلها القايمة الحقيقية من السيرفر.
        try {
          if (files && window.__edSyncTree) {
            const n = window.__edSyncTree(files.map(function (f) { return f.path; }));
            console.log('EDTREE<-sync', n);
          }
        } catch (e) {}
      });
    } catch (e) {}
  };
  async function projOpen(id) {
    projCur = id;
    try { localStorage.projLast = id; } catch (e) {}
    // المحرر بيقفل مع تبديل المشروع عشان تبويبات مشروع قديم ما تفضلش مفتوحة فوق الجديد.
    try { if (window.editorClose) window.editorClose(); } catch (e) {}
    const r = await projApi({ action: 'get', id: id });
    if (!r.body || !r.body.ok) { const m = $('#pmsg'); if (m) m.textContent = (r.body && r.body.error) || 'مش قادر أفتح المشروع.'; return; }
    const t = $('#pdt'); if (t) t.textContent = r.body.project.name || 'مشروع';
    const st = $('#pdstat'); if (st) st.textContent = 'الحالة: ' + (r.body.project.status || '') + ' · النوع: ' + (r.body.project.engine || '');
    projFileList = (r.body.files || []).filter(function (f) { return !String(f.path).endsWith('/'); }).map(function (f) { return f.path; });
    drawFiles(r.body.files || []);
    const out = $('#pdout'); if (out) out.textContent = '';
    // Starter files are only offered while the project is empty: after that they would overwrite
    // whatever the user wrote.
    const sc = $('#pdscaf'); if (sc) sc.hidden = !!(r.body.files && r.body.files.length);
    projCtl(r.body.control || 'active');
    projModeSet(r.body.mode || 'guided');
    notesRender(r.body.notes || []);
    // Another project means different files: drop the open tabs and what was typed in them.
    edOpen = []; edVals = {}; fileCur = null;
    if (edInst && edInst.setFile) edInst.setFile({ path: '', value: '' });
    edTabsRender();
    // The plan textarea shows the plan that is really saved for this project (edited or generated).
    const pl = $('#pdplan');
    if (pl) {
      const st2 = (r.body.plan && r.body.plan.steps) || [];
      pl.value = st2.map(function (x) { return x.doneWhen ? (x.title + ' — ' + x.doneWhen) : x.title; }).join('\n');
      const pm2 = $('#pdplanMsg');
      if (pm2) pm2.textContent = (r.body.plan && r.body.plan.custom ? 'خطتك المحفوظة' : 'خطة مقترحة من الفكرة') + ' · كل سطر خطوة. لو حطيت « — » بعد العنوان، اللي بعده معيار الإنجاز.';
    }
    verLoad();
    const sc2 = $('#pdscaf'); if (sc2 && projState !== 'active') sc2.disabled = true;
    // The old default was 'node index.js' while the starter project ships app.js: the first run
    // failed with MODULE_NOT_FOUND. Use a command that works for what is actually saved.
    const cmdBox = $('#pdcmd');
    if (cmdBox) {
      const paths = (r.body.files || []).map(function (f) { return f.path; });
      cmdBox.value = paths.indexOf('index.js') >= 0 ? 'node index.js' : (paths.length ? 'ls -la' : 'ls -la');
    }
    const pv = $('#pdprevBox'); if (pv) { pv.hidden = true; const f = $('#pdprevF'); if (f) f.removeAttribute('srcdoc'); }
    const pm = $('#pdprevMsg'); if (pm) pm.textContent = '';
    const eb = $('#pdfbox'); if (eb) eb.hidden = true;
    view('projDet');
  }
  const pdrun = $('#pdrun');
  if (pdrun) pdrun.onclick = async function () {
    if (!projCur) return;
    const cmd = ($('#pdcmd') && $('#pdcmd').value || '').trim();
    const out = $('#pdout');
    if (!cmd) { if (out) out.textContent = 'اكتب الأمر الأول.'; return; }
    pdrun.disabled = true;
    if (out) out.textContent = 'بشغّل جوه ماكينة معزولة...';
    projAbort = new AbortController();
    const r = await projApi({ action: 'run', id: projCur, command: cmd }, projAbort.signal);
    pdrun.disabled = false;
    if (!r.body || !r.body.ok) { if (out) out.textContent = (r.body && r.body.error) || 'التشغيل فشل.'; return; }
    const run = r.body.run || {};
    if (out) out.textContent = 'الخروج: ' + run.exitCode + ' · ' + run.ms + 'ms · متبقي ' + r.body.left + ' أمر النهاردة\n' + (run.output || '(مفيش ناتج)');
  };

  // ---- project board: progress, tasks, activity ---------------------------------------------
  const TASK_STEPS = ['new', 'doing', 'done', 'skipped'];
  const TASK_AR = { new: 'جديدة', doing: 'شغال عليها', done: 'مكتملة', skipped: 'اتخطّت' };
  // «اتخطّت» لازم تبان مختلفة عن «مكتملة» في النص واللون، وإلا اللي اتخطّى يتحسب إنه اتعمل.
  // ⏳ و«قيد التنفيذ» كانوا بيوحيوا إن التطبيق شغّال على المهمة دلوقتي، والحقيقة إن ده مجرد
  // وضع يدوي بيدوس عليه المستخدم. «شغال عليها» + ▶ بيقولوا الحقيقة، والهينت تحت بيشرح الدوسة.
  const taskLabel = (st, title) => (st === 'done' ? '✅ ' : st === 'doing' ? '▶ ' : st === 'skipped' ? '➖ اتخطّت · ' : '• ') + title;
  const taskDim = (el, st) => { if (st === 'skipped') { el.style.opacity = '.68'; el.title = 'الخطوة دي اتخطّت — مفيش ملفات اتكتبت لها'; } };
  let boardTasks = [];
  // section: 'top' (everything), 'tasks' (the board on its task list), 'activity' (only the log).
  // The drawer has three entries and each one has to look like what it says.
  async function boardOpen(id, section) {
    const mode = section === 'tasks' || section === 'activity' ? section : 'top';
    const show = (sel, on) => { const el = $(sel); if (el) el.hidden = !on; };
    show('#pbstat', mode === 'top');
    show('#pbtasksH', mode !== 'activity');
    show('#pbtasks', mode !== 'activity');
    show('#pbactH', mode !== 'tasks');
    show('#pbact', mode !== 'tasks');
    const t = $('#pbt'); if (t) t.textContent = mode === 'activity' ? 'مركز النشاط' : mode === 'tasks' ? 'لوحة المهام' : 'لوحة المشروع';
    const st = $('#pbstat'); if (st) st.innerHTML = '<div>بجيب بيانات المشروع...</div>';
    const r = await projApi({ action: 'board', id: id });
    if (!r.body || !r.body.ok) { if (st) st.innerHTML = '<div>' + ((r.body && r.body.error) || 'مش قادر أجيب بيانات اللوحة') + '</div>'; view('pb'); return; }
    const b = r.body;
    boardTasks = b.tasks || [];
    // Keep the title the entry asked for: «مركز النشاط» must not turn into the project name.
    if (t) t.textContent = mode === 'activity' ? 'مركز النشاط' : mode === 'tasks' ? 'لوحة المهام' : ((b.project && b.project.name) || 'لوحة المشروع');
    if (st) {
      const c2 = b.counts || {};
      st.innerHTML = '';
      [['الإنجاز', arNum(c2.percent || 0) + '% · ' + arNum(c2.done || 0) + ' من ' + arNum(c2.tasks || 0) + ' مهمة' + (c2.skipped ? (' · ' + arNum(c2.skipped) + ' اتخطّت') : '')],
       ['الملفات', arNum(c2.files || 0) + ' ملف · ' + arNum(Math.round((c2.bytes || 0) / 1024)) + ' كيلوبايت'],
       ['التشغيلات', (c2.runs || 0) + (b.lastRun ? (' · آخر واحد: ' + (b.lastRun.status === 'ok' ? 'نجح' : b.lastRun.status === 'failed' ? 'فشل' : b.lastRun.status)) : '')]].forEach(function (row) {
        const d = document.createElement('div'); d.textContent = row[0] + ': ' + row[1]; st.appendChild(d);
      });
    }
    pbRenderTasks();
    const ac = $('#pbact');
    if (ac) {
      ac.innerHTML = '';
      if (!b.activity || !b.activity.length) ac.innerHTML = '<div>مفيش نشاط مسجل بعد.</div>';
      else b.activity.forEach(function (a) {
        const d = document.createElement('div');
        const when = a.at ? new Date(a.at).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
        d.textContent = when + ' · ' + a.text;
        ac.appendChild(d);
      });
    }
    view('pb');
  }
  function pbRenderTasks() {
    const box = $('#pbtasks'); if (!box) return;
    box.innerHTML = '';
    // استرجاع مهام الخطة: بيعرض الأول كام مهمة هتتضاف، والموجود عمره ما بيتلمس.
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.className = 'ghost';
    restore.textContent = 'رجّع مهام الخطة الناقصة';
    restore.onclick = async function () {
      restore.disabled = true;
      const r = await projApi({ action: 'tasksMissing', id: projCur });
      restore.disabled = false;
      if (!r.body || !r.body.ok) return;
      const miss = r.body.missing || [];
      box.innerHTML = '';
      const info = document.createElement('div');
      info.style.whiteSpace = 'pre-wrap';
      info.textContent = miss.length
        ? ('هيتضاف ' + miss.length + ' مهام، الموجود هيفضل زي ما هو:\n' + miss.join('\n'))
        : 'مفيش مهام ناقصة — كل خطوات الخطة موجودة في القايمة.';
      box.appendChild(info);
      if (miss.length) {
        const ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'genbtn';
        ok.textContent = 'أضف ' + miss.length + ' مهمة';
        ok.onclick = async function () {
          ok.disabled = true;
          const w = await projApi({ action: 'tasksRestore', id: projCur });
          ok.disabled = false;
          if (w.body && w.body.ok) { boardTasks = w.body.tasks || boardTasks; pbRenderTasks(); }
        };
        box.appendChild(ok);
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'ghost';
        cancel.textContent = 'إلغاء';
        cancel.onclick = function () { pbRenderTasks(); };
        box.appendChild(cancel);
      }
    };
    box.appendChild(restore);
    if (!boardTasks.length) { const e = document.createElement('div'); e.textContent = 'مفيش مهام بعد.'; box.appendChild(e); return; }
    TASK_STEPS.forEach(function (st) {
      const group = boardTasks.filter(function (t) { return t.status === st; });
      // نفس القاعدة على لوحة المشروع: الحالة الفاضية بتظهر بـ (0).
      const h = document.createElement('div'); h.className = 'sty-h'; h.style.margin = '10px 0 4px'; h.textContent = TASK_AR[st] + ' (' + group.length + ')';
      box.appendChild(h);
      group.forEach(function (t) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'dr-item'; btn.style.textAlign = 'right';
        btn.textContent = taskLabel(st, t.title);
        taskDim(btn, st);
        btn.onclick = function () { pbMove(t); };
        box.appendChild(btn);
      });
    });
  }
  async function pbMove(t) {
    const i = TASK_STEPS.indexOf(t.status);
    t.status = TASK_STEPS[(i + 1) % TASK_STEPS.length];
    pbRenderTasks();
    const r = await projApi({ action: 'tasksSave', id: projCur, tasks: boardTasks });
    if (!r.body || !r.body.ok) { const ac = $('#pbact'); if (ac) ac.innerHTML = '<div>مش قادر أحفظ المهام دلوقتي.</div>'; return; }
    // عدّاد التقدّم في الهيدر كان بيقرا من رد السيرفر، فكان بيفضل «٠ من ٧» لحد ما الصفحة تتعملها reload.
    // بعد الحفظ الناجح بنعيد تحميل اللوحة من السيرفر، فالعدّاد يتحدّث فورًا.
    try { await projLoadSection('board'); } catch (e) {}
  }
  // The drawer and the command palette reach the board through these two hooks.
  window.openBoard = function (section) {
    if (!projCur) {
      // Opening the board from the drawer must not land on "مشاريعي" and look broken: reopen the
      // project the user worked on last, and only fall back to the list when there is none.
      let last = null;
      try { last = localStorage.projLast || null; } catch (e) {}
      // No remembered project: take the newest one the account has, so the drawer button opens a
      // board instead of landing on the list. Only a user with no projects at all sees the list.
      Promise.resolve(last ? last : projApi({ action: 'list' }).then(function (r) {
        const first = (r && r.body && Array.isArray(r.body.projects) && r.body.projects[0]) || null;
        if (!first) {
          view('proj');
          const m = $('#pmsg'); if (m) m.textContent = 'اعمل مشروع الأول، وبعدها اللوحة هتفتح على طول.';
          return null;
        }
        return first.id;
      })).then(function (id) {
        if (!id) return null;
        return projOpen(id);
      }).then(function () {
        if (!projCur) return;
        return boardOpen(projCur, section);
      });
      return;
    }
    Promise.resolve(boardOpen(projCur, section));
  };
  window.openProject = function (id) { view('proj'); return projOpen(id); };


  // التنفيذ الذاتي: بيمشي على خطوات الخطة واحدة واحدة.
  const pdauto = $('#pdauto');
  if (pdauto) pdauto.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdautofixBox');
    pdauto.disabled = true;
    if (box) { box.hidden = false; box.textContent = 'بنفّذ خطوات الخطة...'; }
    const r = await projApi({ action: 'autoRun', id: projCur });
    pdauto.disabled = false;
    if (!r.body || !r.body.ok) { if (box) { box.hidden = false; box.textContent = (r.body && r.body.error) || 'مش قادر أنفّذ الخطة دلوقتي.'; } return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      const ranN = Number(v.ran || 0), skipN = Number(v.skipped || 0);
      const totalN = (v.steps || []).length || (ranN + skipN);
      const arNum = x => Number(x).toLocaleString('ar-EG', { useGrouping: false });
      h.textContent = 'اتنفّذ ' + arNum(ranN) + ' من ' + arNum(totalN) + (skipN ? ' · اتخطّى ' + arNum(skipN) : '');
      box.appendChild(h);
      (v.steps || []).forEach(function (s2) {
        const d = document.createElement('div');
        d.textContent = (s2.status === 'done' ? '✅ ' : s2.status === 'skipped' ? '➖ ' : '⛔ ') + s2.title + (s2.files && s2.files.length ? ' — ' + s2.files.join(', ') : '');
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.textContent = v.honest || '';
      box.appendChild(n);
    }
    await projOpen(projCur);
  };

  // مختبر الـAPI: بيبعت طلب واحد من السيرفر ويرجّع الرد.
  const apiSend = async function (method, btn) {
    const msg = $('#apmsg');
    const url = ($('#apurl').value || '').trim();
    if (!url) { msg.textContent = 'اكتب عنوان الـAPI الأول.'; return; }
    btn.disabled = true;
    msg.textContent = 'ببعت الطلب...';
    const r = await projApi({ action: 'apiTest', url: url, method: method, payload: ($('#appay').value || '') });
    btn.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أبعت الطلب دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const head = document.createElement('div');
    head.textContent = v.method + ' → ' + v.status + ' · ' + v.ms + ' مللي ثانية · ' + v.bytes + ' بايت · ' + (v.contentType || 'بدون نوع') + (v.json ? ' · JSON صح' : '');
    msg.appendChild(head);
    const pre = document.createElement('pre');
    pre.dir = 'ltr';
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.fontSize = '12px';
    pre.style.textAlign = 'left';
    pre.textContent = v.preview || '(رد فاضي)';
    msg.appendChild(pre);
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
  };
  const apget = $('#apget');
  if (apget) apget.onclick = function () { apiSend('GET', apget); };
  const appost = $('#appost');
  if (appost) appost.onclick = function () { apiSend('POST', appost); };

  // فاحص المواقع: بيبعت العنوان للسيرفر اللي بيجيب الصفحة ويرجّع أرقامها.
  const scgo = $('#scgo');
  if (scgo) scgo.onclick = async function () {
    const msg = $('#scmsg');
    const url = ($('#scurl').value || '').trim();
    if (!url) { msg.textContent = 'اكتب عنوان الموقع الأول.'; return; }
    scgo.disabled = true;
    msg.textContent = 'بفحص الصفحة...';
    const r = await projApi({ action: 'siteCheck', url: url });
    scgo.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أفحص دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const rows3 = [
      ['العنوان', v.url],
      ['الحالة', v.status],
      ['الوقت', v.ms + ' مللي ثانية'],
      ['الحجم', v.bytes + ' بايت'],
      ['HTTPS', v.https ? 'أيوه' : 'لأ'],
      ['عنوان الصفحة', v.title || '—'],
      ['meta viewport (موبايل)', v.viewport ? 'موجود' : 'ناقص'],
      ['h1', v.h1],
      ['صور من غير alt', v.noAlt + ' من ' + v.images],
    ];
    rows3.forEach(function (row) {
      const d = document.createElement('div');
      d.textContent = row[0] + ': ' + row[1];
      msg.appendChild(d);
    });
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
  };

  // استوديو العروض: عنوان + سطور → عرض HTML في المشروع.
  const slgo = $('#slgo');
  if (slgo) slgo.onclick = async function () {
    if (!projCur) return;
    const msg = $('#slmsg');
    const title = ($('#sltitle').value || '').trim();
    const lines = ($('#sllines').value || '').trim();
    if (!lines) { msg.textContent = 'اكتب سطور العرض الأول.'; return; }
    slgo.disabled = true;
    msg.textContent = 'بجهّز العرض...';
    const r = await projApi({ action: 'slidesGen', id: projCur, title: title, lines: lines });
    slgo.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أعمل العرض دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const d = document.createElement('div');
    d.textContent = 'اتعمل عرض ' + v.slides + ' شريحة في ' + v.path + ' (' + v.bytes + ' بايت)';
    msg.appendChild(d);
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
  };

  // الصفوف الحقيقية: الجداول والصفوف بتيجي من قاعدة البيانات، مش من ملفات.
  let dbOpen = null;   // اسم الجدول المفتوح
  let dbEdit = null;   // الصف اللي بنعدّله
  function dbSay(text) { const m = $('#dbmsg'); if (m) m.textContent = text || ''; }
  function dbFields(columns, values) {
    const box = $('#dbAddFields');
    if (!box) return;
    box.innerHTML = '';
    (columns || []).forEach(function (c) {
      if (c.pk) return;  // المفتاح بيتولد في القاعدة
      const wrap = document.createElement('div');
      const lab = document.createElement('div');
      lab.className = 'hint';
      lab.textContent = c.name + ' · ' + c.type;
      const inp = document.createElement('input');
      inp.id = 'dbf-' + c.name;
      inp.autocomplete = 'off';
      inp.spellcheck = false;
      if (values && Object.prototype.hasOwnProperty.call(values, c.name)) inp.value = values[c.name] == null ? '' : String(values[c.name]);
      wrap.appendChild(lab);
      wrap.appendChild(inp);
      box.appendChild(wrap);
    });
  }
  function dbCollect() {
    const data = {};
    document.querySelectorAll('#dbAddFields input').forEach(function (el) {
      data[el.id.replace('dbf-', '')] = el.value;
    });
    return data;
  }
  async function dbRowsLoad(name, columns) {
    dbOpen = name;
    dbEdit = null;
    const box = $('#dbRowsBox');
    const addBox = $('#dbAddBox');
    const r = await projApi({ action: 'dbRows', id: projCur, table: name });
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '';
    if (!r.body || !r.body.ok) {
      box.textContent = (r.body && r.body.error) || 'مش قادر أجيب الصفوف.';
      if (addBox) addBox.hidden = true;
      return;
    }
    const cols = r.body.columns || columns || [];
    const rows = r.body.rows || [];
    const head = document.createElement('div');
    head.className = 'fh';
    head.textContent = 'جدول ' + name + ' · ' + rows.length + ' صف';
    box.appendChild(head);
    if (!rows.length) {
      const d = document.createElement('div');
      d.textContent = 'مفيش صفوف لسه. أضف أول صف من تحت.';
      box.appendChild(d);
    }
    rows.forEach(function (row) {
      const line = document.createElement('div');
      line.className = 'filrowx';
      const txt = document.createElement('span');
      const parts = cols.filter(function (c) { return !c.pk; }).map(function (c) {
        const v = row.data && Object.prototype.hasOwnProperty.call(row.data, c.name) ? row.data[c.name] : '';
        return c.name + ': ' + v;
      });
      txt.textContent = parts.join(' · ').slice(0, 120);
      const ed = document.createElement('button');
      ed.type = 'button';
      ed.className = 'ghost';
      ed.textContent = '✏️';
      ed.onclick = function () {
        dbEdit = row;
        const t = $('#dbAddTitle'); if (t) t.textContent = 'تعديل صف في ' + name;
        const ab = $('#dbAddBox'); if (ab) ab.hidden = false;
        dbFields(cols, row.data || {});
        const m = $('#dbAddMsg'); if (m) m.textContent = '';
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ghost';
      del.textContent = '🗑';
      del.onclick = async function () {
        if (!confirm('تحذف الصف ده من قاعدة البيانات؟')) return;
        del.disabled = true;
        const rr = await projApi({ action: 'dbRowDelete', id: projCur, table: name, rowId: row.id });
        del.disabled = false;
        if (!rr.body || !rr.body.ok) { dbSay((rr.body && rr.body.error) || 'مش قادر أمسح الصف'); return; }
        await dbRowsLoad(name, cols);
        dbTablesLoad();
      };
      line.appendChild(txt);
      line.appendChild(ed);
      line.appendChild(del);
      box.appendChild(line);
    });
    if (addBox) addBox.hidden = false;
    const t2 = $('#dbAddTitle'); if (t2) t2.textContent = 'صف جديد في ' + name;
    dbFields(cols, null);
  }
  async function dbTablesLoad() {
    if (!projCur) return;
    const box = $('#dbTablesBox');
    if (!box) return;
    const r = await projApi({ action: 'dbTables', id: projCur });
    box.hidden = false;
    box.innerHTML = '';
    if (!r.body || !r.body.ok) {
      const d = document.createElement('div');
      d.textContent = (r.body && r.body.error) || 'مش قادر أجيب جداول قاعدة البيانات.';
      box.appendChild(d);
      return;
    }
    const list = r.body.tables || [];
    if (!list.length) {
      box.innerHTML = '<div>مفيش جداول مربوطة. اكتب الجداول فوق واضغط «احفظ واعمل SQL».</div>';
      return;
    }
    const head = document.createElement('div');
    head.className = 'fh';
    head.textContent = 'جداول قاعدة البيانات';
    box.appendChild(head);
    list.forEach(function (t) {
      const row = document.createElement('div');
      row.className = 'filrowx';
      const s2 = document.createElement('span');
      s2.textContent = t.name + ' · ' + t.rows + ' صف';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ghost';
      b.textContent = 'افتح';
      b.onclick = function () { dbRowsLoad(t.name, t.columns); };
      row.appendChild(s2);
      row.appendChild(b);
      box.appendChild(row);
    });
  }
  const dbAddGo = $('#dbAddGo');
  if (dbAddGo) dbAddGo.onclick = async function () {
    if (!projCur || !dbOpen) return;
    const msg = $('#dbAddMsg');
    const data = dbCollect();
    dbAddGo.disabled = true;
    if (msg) msg.textContent = 'بحفظ في قاعدة البيانات...';
    const r = dbEdit
      ? await projApi({ action: 'dbRowUpdate', id: projCur, table: dbOpen, rowId: dbEdit.id, data: data })
      : await projApi({ action: 'dbRowAdd', id: projCur, table: dbOpen, data: data });
    dbAddGo.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ الصف.'; return; }
    if (msg) msg.textContent = dbEdit ? 'اتعدّل الصف.' : 'اتضاف الصف في قاعدة البيانات.';
    await dbRowsLoad(dbOpen, null);
  };

  // تصميم متجاوب: بيكتب ملف مقاسات حقيقي في المشروع وبيوصّله بالصفحات.
  const pdresp = $('#pdresp');
  if (pdresp) pdresp.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdreportBox');
    pdresp.disabled = true;
    if (box) { box.hidden = false; box.textContent = 'بكتب مقاسات الشاشات وبوصلها بالصفحات...'; }
    const r = await projApi({ action: 'responsiveApply', id: projCur });
    pdresp.disabled = false;
    if (!r.body || !r.body.ok) { if (box) box.textContent = (r.body && r.body.error) || 'مش قادر أكتب المقاسات دلوقتي.'; return; }
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = 'تصميم متجاوب: ' + r.body.file + ' · ' + r.body.pages + ' صفحة';
      box.appendChild(h);
      const d = document.createElement('div');
      d.textContent = r.body.honest || '';
      box.appendChild(d);
    }
  };

  // تقرير التسليم: بيتولّد من حالة المشروع الحقيقية وبيتكتب ملف في المشروع.
  const pdreport = $('#pdreport');
  if (pdreport) pdreport.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdreportBox');
    pdreport.disabled = true;
    if (box) { box.hidden = false; box.textContent = 'بجمع أرقام المشروع وبكتب التقرير...'; }
    const r = await projApi({ action: 'deliveryReport', id: projCur });
    pdreport.disabled = false;
    if (!r.body || !r.body.ok) { if (box) box.textContent = (r.body && r.body.error) || 'مش قادر أطلّع التقرير دلوقتي.'; return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = 'التقرير اتكتب في ' + v.path;
      box.appendChild(h);
      const d = document.createElement('div');
      d.textContent = v.honest || '';
      box.appendChild(d);
      const pre = document.createElement('pre');
      pre.className = 'snpre';
      pre.textContent = String(v.md || '').slice(0, 1500);
      box.appendChild(pre);
    }
  };

  // استكمال المشروع: بيكمّل من أول خطوة ناقصة، وبيفكّ الوقوف لما المستخدم يطلب.
  const pdresume = $('#pdresume');
  if (pdresume) pdresume.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdresumeBox');
    pdresume.disabled = true;
    if (box) { box.hidden = false; box.textContent = 'بكمّل من أول خطوة ناقصة...'; }
    const r = await projApi({ action: 'resumeBuild', id: projCur });
    pdresume.disabled = false;
    if (!r.body || !r.body.ok) { if (box) box.textContent = (r.body && r.body.error) || 'مش قادر أكمّل دلوقتي.'; return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = v.from ? ('كمّلت من: ' + v.from + ' · اتكتب ' + v.ran + ' · اتخطّى ' + v.skipped) : 'مفيش حاجة ناقصة';
      box.appendChild(h);
      (v.steps || []).forEach(function (s2) {
        const d = document.createElement('div');
        d.textContent = (s2.status === 'done' ? '✅ ' : s2.status === 'skipped' ? '➖ ' : '⛔ ') + s2.title + (s2.files && s2.files.length ? ' — ' + s2.files.join(', ') : '');
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.className = 'hint';
      n.textContent = v.honest || '';
      box.appendChild(n);
    }
    await projOpen(projCur);
  };

  // تقييم الجودة: بنود بتتقاس على ملفات المشروع.
  const pdqual = $('#pdqual');
  if (pdqual) pdqual.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdqualBox');
    pdqual.disabled = true;
    if (box) { box.hidden = false; box.textContent = 'بقيس الجودة...'; }
    const r = await projApi({ action: 'quality', id: projCur });
    pdqual.disabled = false;
    if (!r.body || !r.body.ok) { if (box) box.textContent = (r.body && r.body.error) || 'مش قادر أقيس دلوقتي.'; return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = 'الجودة: ' + v.score + '/100 · عدّى ' + v.passed + ' من ' + v.total;
      box.appendChild(h);
      (v.checks || []).forEach(function (c) {
        const d = document.createElement('div');
        d.textContent = (c.ok ? '✅ ' : '⛔ ') + c.label + (c.detail ? ' — ' + c.detail : '');
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.className = 'hint';
      n.textContent = v.honest || '';
      box.appendChild(n);
    }
  };

  // استوديو الهوية: اسم + لون + خط → ملف هوية في المشروع.
  const brMake = async function (font, btn) {
    if (!projCur) return;
    const msg = $('#brmsg');
    btn.disabled = true;
    msg.textContent = 'بولّد الهوية...';
    const r = await projApi({
      action: 'brandGen', id: projCur,
      name: ($('#brname').value || '').trim(),
      color: ($('#brcolor').value || '').trim(),
      font: font,
    });
    btn.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أولّد الهوية دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const d = document.createElement('div');
    d.textContent = 'اتكتبت هوية «' + v.name + '»: ' + v.color + ' · خط ' + v.label + ' — ' + (v.files || []).join(' · ');
    msg.appendChild(d);
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
  };
  const brmodern = $('#brmodern');
  if (brmodern) brmodern.onclick = function () { brMake('modern', brmodern); };
  const brclassic = $('#brclassic');
  if (brclassic) brclassic.onclick = function () { brMake('classic', brclassic); };
  const brbold = $('#brbold');
  if (brbold) brbold.onclick = function () { brMake('bold', brbold); };

  // مصمم الواجهات: بيكتب صفحة كاملة جوه المشروع.
  const uiMake = async function (kind, btn) {
    if (!projCur) return;
    const msg = $('#uimsg');
    btn.disabled = true;
    msg.textContent = 'بكتب الصفحة...';
    const r = await projApi({ action: 'uiGen', id: projCur, kind: kind });
    btn.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أكتب الصفحة دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const d = document.createElement('div');
    d.textContent = 'اتكتبت «' + v.label + '» في ' + v.path + ' (' + v.bytes + ' بايت)';
    msg.appendChild(d);
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
  };
  const uihome = $('#uihome');
  if (uihome) uihome.onclick = function () { uiMake('home', uihome); };
  const uilist = $('#uilist');
  if (uilist) uilist.onclick = function () { uiMake('list', uilist); };
  const uidash = $('#uidash');
  if (uidash) uidash.onclick = function () { uiMake('dashboard', uidash); };
  const uidet = $('#uidet');
  if (uidet) uidet.onclick = function () { uiMake('details', uidet); };

  // تسجيل الدخول: بيولّد ملفات دخول في المشروع بالطريقة اللي المستخدم يختارها.
  const authMake = async function (method, btn) {
    if (!projCur) return;
    const msg = $('#authmsg');
    btn.disabled = true;
    msg.textContent = 'بجهّز ملفات الدخول...';
    const r = await projApi({ action: 'authGen', id: projCur, method: method });
    btn.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أجهّز الملفات دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const d = document.createElement('div');
    d.textContent = 'اتجهّز «' + v.label + '»: ' + (v.files || []).join(' · ');
    msg.appendChild(d);
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
  };
  const authpw = $('#authpw');
  if (authpw) authpw.onclick = function () { authMake('password', authpw); };
  const authmg = $('#authmg');
  if (authmg) authmg.onclick = function () { authMake('magic', authmg); };
  const authgg = $('#authgg');
  if (authgg) authgg.onclick = function () { authMake('google', authgg); };

  // قاعدة البيانات: المستخدم بيكتب جداوله، والسيرفر بيكتب SQL في ملف المشروع.
  const dbsave = $('#dbsave');
  if (dbsave) dbsave.onclick = async function () {
    if (!projCur) return;
    const msg = $('#dbmsg');
    const schema = ($('#dbschema').value || '').trim();
    if (!schema) { msg.textContent = 'اكتب جدول واحد على الأقل.'; return; }
    dbsave.disabled = true;
    msg.textContent = 'بحفظ وبيجهّز الـSQL...';
    const r = await projApi({ action: 'dbSave', id: projCur, schema: schema });
    dbsave.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ دلوقتي.'; return; }
    const v = r.body;
    msg.innerHTML = '';
    const d = document.createElement('div');
    d.textContent = 'اتحفظ ' + v.tables + ' جدول، والـSQL اتكتب في ' + v.file;
    msg.appendChild(d);
    const pre = document.createElement('pre');
    pre.dir = 'ltr';
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.fontSize = '12px';
    pre.style.textAlign = 'left';
    pre.style.direction = 'ltr';
    pre.textContent = v.sql;
    msg.appendChild(pre);
    const n = document.createElement('div');
    n.className = 'hint';
    n.textContent = v.honest || '';
    msg.appendChild(n);
    if (v.dbReady) dbTablesLoad();
  };
  const dbget = $('#dbget');
  if (dbget) dbget.onclick = async function () {
    if (!projCur) return;
    const msg = $('#dbmsg');
    const r = await projApi({ action: 'dbGet', id: projCur });
    if (!r.body || !r.body.ok) { msg.textContent = 'مفيش جداول محفوظة لسه.'; return; }
    if (r.body.schema) $('#dbschema').value = r.body.schema;
    msg.textContent = r.body.tables ? ('فيه ' + r.body.tables + ' جدول محفوظ.') : 'مفيش جداول محفوظة لسه.';
  };

  // تقدير الحجم: أرقام من الخطة والملفات الحقيقية.
  const pdest = $('#pdest');
  if (pdest) pdest.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdestBox');
    pdest.disabled = true;
    if (box) { box.hidden = false; box.textContent = 'بحسب الحجم...'; }
    const r = await projApi({ action: 'estimate', id: projCur });
    pdest.disabled = false;
    if (!r.body || !r.body.ok) { if (box) box.textContent = (r.body && r.body.error) || 'مش قادر أحسب دلوقتي.'; return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = 'الحجم: ' + v.size;
      box.appendChild(h);
      const rows2 = [['خطوات الخطة', v.steps], ['ملفات متوقعة', v.files], ['ملفات محفوظة', v.saved], ['أسطر الكود', v.lines], ['حجم الملفات', v.kb + ' كيلوبايت'], ['وقت تقديري', v.hours + ' ساعة']];
      rows2.forEach(function (row) {
        const d = document.createElement('div');
        d.textContent = row[0] + ': ' + row[1];
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.className = 'hint';
      n.textContent = v.honest || '';
      box.appendChild(n);
    }
  };

  // الربط بـGitHub: بيرفع ملفات المشروع في كوميت واحد. التوكن بيتطلب كل مرة ومش بيتخزن.
  const ghgo = $('#ghgo');
  if (ghgo) ghgo.onclick = async function () {
    if (!projCur) return;
    const repoEl = $('#ghrepo'), tokEl = $('#ghtok'), msg = $('#ghmsg');
    const repo = (repoEl.value || '').trim();
    const token = (tokEl.value || '').trim();
    if (!repo || !token) { msg.textContent = 'اكتب اسم الريبو والتوكن الأول.'; return; }
    ghgo.disabled = true;
    msg.textContent = 'برفع الملفات على GitHub...';
    const r = await projApi({ action: 'githubPush', id: projCur, repo: repo, token: token });
    ghgo.disabled = false;
    if (!r.body || !r.body.ok) { msg.textContent = (r.body && r.body.error) || 'مش قادر أرفع دلوقتي.'; return; }
    const v = r.body;
    tokEl.value = '';
    try { localStorage.setItem('mansati_gh_repo', v.repo); } catch (e) {}
    repoEl.value = v.repo;
    msg.innerHTML = '';
    const a2 = document.createElement('a');
    a2.href = v.url; a2.target = '_blank'; a2.rel = 'noopener';
    a2.textContent = 'اترفع ' + v.files + ' ملف على ' + v.repo + ' (' + v.branch + ') · شوف الكوميت';
    msg.appendChild(a2);
    const n2 = document.createElement('div');
    n2.textContent = v.honest || '';
    msg.appendChild(n2);
  };
  try {
    const savedRepo = localStorage.getItem('mansati_gh_repo');
    if (savedRepo && $('#ghrepo')) $('#ghrepo').value = savedRepo;
  } catch (e) {}

  // اختبار الأمان: فحص ملفات المشروع.
  const pdsec = $('#pdsec');
  if (pdsec) pdsec.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdautofixBox');
    pdsec.disabled = true;
    const r = await projApi({ action: 'security', id: projCur });
    pdsec.disabled = false;
    if (!r.body || !r.body.ok) { if (box) { box.hidden = false; box.textContent = (r.body && r.body.error) || 'مش قادر أفحص الأمان دلوقتي.'; } return; }
    const v = r.body, c = v.counts || {};
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = 'التقييم: ' + v.score + '/100 · ' + (c.danger || 0) + ' خطر · ' + (c.warn || 0) + ' تحذير';
      box.appendChild(h);
      if (!(v.findings || []).length) {
        const g = document.createElement('div');
        g.textContent = 'مفيش أسرار ولا أنماط خطرة واضحة في الملفات دي';
        box.appendChild(g);
      }
      (v.findings || []).forEach(function (f) {
        const d = document.createElement('div');
        d.textContent = (f.level === 'خطر' ? '⛔ ' : '⚠️ ') + f.file + ':' + f.line + ' — ' + f.what;
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.textContent = v.honest || '';
      box.appendChild(n);
      box.hidden = false;
    }
  };

  // اختبار الأداء: أرقام من ملفات المشروع.
  const pdperf = $('#pdperf');
  if (pdperf) pdperf.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdautofixBox');
    pdperf.disabled = true;
    const r = await projApi({ action: 'perf', id: projCur });
    pdperf.disabled = false;
    if (!r.body || !r.body.ok) { if (box) { box.hidden = false; box.textContent = (r.body && r.body.error) || 'مش قادر أقيس الأداء دلوقتي.'; } return; }
    const v = r.body, c = v.counts || {};
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = 'التقييم: ' + v.score + '/100 · ' + c.files + ' ملف · ' + c.kb + ' كيلوبايت';
      box.appendChild(h);
      const b = document.createElement('div');
      b.textContent = 'أكبر ملف: ' + ((c.biggest && c.biggest.path) || '-') + ' (' + Math.round(((c.biggest && c.biggest.bytes) || 0) / 1024 * 10) / 10 + ' كيلوبايت)';
      box.appendChild(b);
      (v.findings || []).forEach(function (f) {
        const d = document.createElement('div');
        d.textContent = '• ' + f;
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.textContent = v.honest || '';
      box.appendChild(n);
      box.hidden = false;
    }
  };

  // إصلاح الأخطاء تلقائيًا: بيصلّح اللي ليه حل واحد صحيح بس.
  const pdautofix = $('#pdautofix');
  if (pdautofix) pdautofix.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdautofixBox');
    pdautofix.disabled = true;
    const r = await projApi({ action: 'autofix', id: projCur });
    pdautofix.disabled = false;
    if (!r.body || !r.body.ok) { if (box) { box.hidden = false; box.textContent = (r.body && r.body.error) || 'مش قادر أصلّح دلوقتي.'; } return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      const h = document.createElement('div');
      h.className = 'fh';
      h.textContent = (v.applied || []).length ? ('اتصلّح ' + v.applied.length + ' حاجة:') : 'مفيش حاجة محتاجة إصلاح تلقائي';
      box.appendChild(h);
      (v.applied || []).forEach(function (a) {
        const d = document.createElement('div');
        d.textContent = '• ' + a.file + ' — ' + a.fix;
        box.appendChild(d);
      });
      const n = document.createElement('div');
      n.textContent = v.honest || '';
      box.appendChild(n);
      box.hidden = false;
    }
    await projOpen(projCur);
  };

  const pdboard = $('#pdboard');
  if (pdboard) pdboard.onclick = function () { if (projCur) boardOpen(projCur); };

  // ---- file editing ------------------------------------------------------------------------
  // Reading and writing one file at a time: the editor never invents content, and saving goes through
  // the same saveFiles action the rest of the builder uses (RLS keeps it inside the caller's project).
  let fileCur = null;
  // ---- the code editor ---------------------------------------------------------------------
  // Tabs for several files, line numbers, and highlighting done in the browser by editor.js. The
  // text is edited in a real textarea on top of the coloured copy, so the phone keyboard, selection
  // and undo all behave the way they should. Saving writes the same builder_files rows as before.
  let edOpen = [];      // الملفات المفتوحة في التبويبات
  let edVals = {};      // آخر نص لكل ملف مفتوح، عشان التبديل ما يضيّعش تعديل
  let edInst = null;
  function edMount() {
    const host = $('#pded');
    if (!host) return null;
    if (edInst) return edInst;
    // لو المحرر الكامل لسه بيتحمّل: بنعرض textarea عادي دلوقتي، وأول ما يوصل بنستبدله.
    if (!window.mkCodeEditor && window.loadEditor) {
      window.loadEditor().then(function () {
        if (window.mkCodeEditor) { edInst = null; try { edMount(); edTabsRender(); } catch (e) {} }
      });
    }
    if (window.mkCodeEditor) {
      edInst = window.mkCodeEditor(host, { onSave: function (v, p) { saveOpenFile(p, v); } });
      return edInst;
    }
    const tabs = document.createElement('div');
    tabs.className = 'edtabs';
    const ta = document.createElement('textarea');
    ta.className = 'edin';
    ta.style.cssText = 'position:static;color:var(--text);width:100%;height:40vh';
    ta.spellcheck = false;
    host.innerHTML = '';
    host.appendChild(tabs);
    host.appendChild(ta);
    edInst = {
      el: { tabs: tabs, textarea: ta },
      setFile: function (f) { ta.value = (f && f.value) || ''; },
      getValue: function () { return ta.value; },
      focus: function () { ta.focus(); },
    };
    return edInst;
  }
  function edTabsRender() {
    const inst = edMount(); if (!inst) return;
    // The editor instance can be the CodeMirror one, which has no plain tab box: without this
    // guard the whole project screen throws and the saved versions never load.
    const box = (inst.el && inst.el.tabs) || null; if (!box) return;
    box.innerHTML = '';
    edOpen.forEach(function (p) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'edtab' + (p === fileCur ? ' on' : '');
      b.textContent = p.split('/').pop();
      b.title = p;
      b.onclick = function () { edSwitch(p); };
      box.appendChild(b);
    });
    if (edOpen.length) {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'edtab'; x.textContent = '✕'; x.title = 'اقفل التبويبات';
      x.onclick = function () {
        edOpen = []; edVals = {}; edTabsRender();
        const bx = $('#pdfbox'); if (bx) bx.hidden = true;
        const m = $('#pdfmsg'); if (m) m.textContent = '';
      };
      box.appendChild(x);
    }
  }
  function edSwitch(p) {
    const inst = edMount(); if (!inst) return;
    if (fileCur && fileCur !== p) edVals[fileCur] = inst.getValue();
    fileCur = p;
    const nm = $('#pdfname'); if (nm) nm.textContent = p;
    inst.setFile({ path: p, value: edVals[p] || '' });
    edTabsRender();
  }
  async function saveOpenFile(path, value) {
    if (!projCur || !path) return;
    const msg = $('#pdfmsg');
    const btn = $('#pdfsave'); if (btn) btn.disabled = true;
    if (msg) msg.textContent = 'بحفظ...';
    const r = await projApi({ action: 'saveFiles', id: projCur, files: [{ path: path, content: value }] });
    if (btn) btn.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ.'; return; }
    edVals[path] = value;
    // القايمة بتتحدّث بالحجم الحقيقي من السيرفر، مش باللي كان في الذاكرة قبل الحفظ.
    await refreshFiles(path);
    const bytesNow = new Blob([String(value == null ? '' : value)]).size;
    const m2 = $('#pdfmsg'); if (m2) m2.textContent = 'اتحفظ (' + bytesNow + ' بايت). اضغط «معاينة المشروع» تشوف النتيجة.';
  }
  async function fileOpen(path) {
    if (!projCur) return;
    const box = $('#pdfbox'); const nm = $('#pdfname'); const msg = $('#pdfmsg');
    if (!box) return;
    if (msg) msg.textContent = 'بقرا الملف...';
    const r = await projApi({ action: 'readFile', id: projCur, path: path });
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أقرا الملف.'; return; }
    box.hidden = false;
    if (edOpen.indexOf(path) < 0) edOpen.push(path);
    edVals[path] = r.body.content || '';
    edSwitch(path);
    if (nm) nm.textContent = path;
    const lang = window.codeLangOf ? window.codeLangOf(path) : '';
    if (msg) msg.textContent = (r.body.bytes || 0) + ' بايت' + (lang && lang !== 'text' ? (' · ' + lang) : '');
  }
  const pdfsave = $('#pdfsave');
  if (pdfsave) pdfsave.onclick = async function () {
    if (!projCur || !fileCur) return;
    const inst = edMount(); if (!inst) return;
    await saveOpenFile(fileCur, inst.getValue());
  };

  // Tools that live inside the project screen open that screen and jump to their own section,
  // so a drawer row never says «لسه بتتبني» about something that already works.
  window.openProjSection = async function (name) {
    const jump = function () {
      const el = document.querySelector('#sec-' + name);
      if (!el) return false;
      try { el.scrollIntoView({ block: 'start' }); } catch (e) {}
      return true;
    };
    let pid = projCur;
    if (!pid) {
      const r = await projApi({ action: 'list' });
      const list = (r.body && r.body.projects) || [];
      if (!list.length) { toast('اعمل مشروع الأول من «مشاريعي» وبعدها ارجع للأداة دي.'); return; }
      pid = list[0].id;
    }
    // openProject() is what actually puts the project screen on top; view('proj') alone leaves the
    // projects list showing, which made the jump look like nothing happened.
    await window.openProject(pid);
    // الأدوات اللي جوه مشروع (الفاحص، الهوية، العروض) بتفتح المشروع نفسه، وكان الشخص بيلاقي نفسه
    // في شاشة عنوانها اسم مشروع قديم من غير أي تفسير. بقى بيقول له اسم المشروع اللي فتحه.
    try {
      const nm = (document.querySelector('#pdt') || {}).textContent || '';
      if (nm && window.toast) window.toast('الأداة دي جوه مشروع «' + nm.trim() + '»');
    } catch (e) {}
    // The screen keeps growing while the file list loads, so the first scroll can land short or
    // long. Jump, check where the section actually sits, and correct it a couple of times.
    for (let i = 0; i < 4; i++) {
      jump();
      await new Promise(function (res) { setTimeout(res, 350); });
      const el = document.querySelector('#sec-' + name);
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top > -12 && top < 140) return;
    }
    jump();
  };

  // ---- file management: new file, new folder, rename, delete --------------------------------
  // Each one is a server action on builder_files, and the list is rebuilt from the server right
  // after, so what is on screen is what is saved. The reserved .builder/ folder is refused by the
  // server, not just hidden here.
  let mkMode = null;   // 'file' | 'folder'
  let renFrom = null;  // path being renamed, with '/' at the end when it is a folder
  function fileMsg(text) { const m = $('#pdfilem'); if (m) m.textContent = text || ''; }
  function mkOpen(mode, preset) {
    mkMode = mode;
    const box = $('#pdfmk'); if (!box) return;
    box.hidden = false;
    const t = $('#pdfmkt'); if (t) t.textContent = mode === 'folder' ? 'مجلد جديد' : 'ملف جديد';
    const i = $('#pdfmkp');
    if (i) { i.value = preset || ''; i.placeholder = mode === 'folder' ? 'مثال: src' : 'مثال: src/app.js'; try { i.focus(); } catch (e) {} }
    const m = $('#pdfmkm'); if (m) m.textContent = '';
  }
  function mkClose() { const box = $('#pdfmk'); if (box) box.hidden = true; mkMode = null; }
  // المحرر بيبعت الحدث ده بعد كل حفظ ناجح، عشان شجرة الملفات تتبنى من السيرفر مش من نسخة محلية.
  // ملف جديد كان بيظهر في التبويبات وبس لحد ما الصفحة تتعمل لها reload.
  window.addEventListener('ed:files', function () { try { if (projCur) refreshFiles(); } catch (e) {} });
  const pdfnew = $('#pdfnew'); if (pdfnew) pdfnew.onclick = function () { mkOpen('file'); };
  const pdfmkd = $('#pdfmkd'); if (pdfmkd) pdfmkd.onclick = function () { mkOpen('folder'); };
  const pdfmkx = $('#pdfmkx'); if (pdfmkx) pdfmkx.onclick = mkClose;
  const pdfmkok = $('#pdfmkok');
  if (pdfmkok) pdfmkok.onclick = async function () {
    if (!projCur || !mkMode) return;
    const wasFolder = mkMode === 'folder';
    const i = $('#pdfmkp'); const m = $('#pdfmkm');
    const path = i ? i.value.trim() : '';
    if (!path) { if (m) m.textContent = 'اكتب المسار الأول'; return; }
    pdfmkok.disabled = true;
    if (m) m.textContent = 'بجهّز...';
    const r = await (async function () {
      // «بجهّز...» كانت تقعد للأبد لو /api/builder ما ردّش: مفيش سقف زمني، والزرار بيفضل مقفول.
      const ctl = new AbortController();
      const tm = setTimeout(function () { ctl.abort(); }, 15000);
      const rr = await projApi({ action: wasFolder ? 'newFolder' : 'newFile', id: projCur, path: path, content: '' }, ctl.signal);
      clearTimeout(tm);
      return rr;
    })();
    pdfmkok.disabled = false;
    if (r.body && r.body.aborted) { if (m) m.textContent = 'السيرفر اتأخر في الرد — جرّب تاني.'; return; }
    if (!r.body || !r.body.ok) {
      const err = (r.body && r.body.error) || 'مش قادر أعمل ده دلوقتي';
      // لو الاسم موجود بالفعل، القايمة بتترجع من السيرفر فالمستخدم يشوف الملف اللي موجود بدل ما يفضل يدوس.
      if (/بنفس الاسم/.test(String(err))) {
        await refreshFiles(path);
        if (m) m.textContent = err + ' — الملف ده باين في القايمة تحت.';
        return;
      }
      if (m) m.textContent = err;
      return;
    }
    const made = r.body.path;
    mkClose();
    await refreshFiles(made);
    if (!wasFolder) await fileOpen(made);
    fileMsg((wasFolder ? 'اتعمل مجلد: ' : 'اتعمل ملف: ') + made);
  };
  function renOpen(path) {
    renFrom = path;
    const box = $('#pdfrn'); if (!box) return;
    box.hidden = false;
    const t = $('#pdfrnt');
    if (t) t.textContent = String(path).endsWith('/') ? 'المجلد: ' + String(path).replace(/\/$/, '') : 'الملف: ' + path;
    const i = $('#pdfrnp');
    if (i) {
      i.value = String(path).replace(/\/$/, '');
      // select() so typing replaces the old name: on a phone the keyboard sometimes keeps the
      // old text, and then «تم» sent the old name and the app claimed a rename that never happened.
      try { i.focus(); i.select(); } catch (e) {}
      setTimeout(function () { try { i.focus(); i.select(); } catch (e) {} }, 150);
    }
    try { box.scrollIntoView({ block: 'center' }); } catch (e) {}
    const m = $('#pdfrnm'); if (m) m.textContent = '';
  }
  function renClose() { const box = $('#pdfrn'); if (box) box.hidden = true; renFrom = null; }
  const pdfren = $('#pdfren'); if (pdfren) pdfren.onclick = function () { if (!fileCur) { fileMsg('افتح ملف الأول وبعدها غيّر اسمه.'); return; } renOpen(fileCur); };
  const pdfrnx = $('#pdfrnx'); if (pdfrnx) pdfrnx.onclick = renClose;
  const pdfrnok = $('#pdfrnok');
  if (pdfrnok) pdfrnok.onclick = async function () {
    if (!projCur || !renFrom) return;
    const wasFile = !String(renFrom).endsWith('/');
    const i = $('#pdfrnp'); const m = $('#pdfrnm');
    let to = i ? i.value.trim() : '';
    if (!to) { if (m) m.textContent = 'اكتب الاسم الجديد'; return; }
    // الاسم لوحده معناه نفس المجلد: الملف اللي في src/ لو اتعمله rename لـ app.js يفضل في src/.
    if (wasFile && String(renFrom).indexOf('/') > -1 && to.indexOf('/') < 0) {
      to = String(renFrom).slice(0, String(renFrom).lastIndexOf('/') + 1) + to;
    }
    if (to === String(renFrom) || to === String(renFrom).replace(/\/+$/, '')) {
      if (m) m.textContent = 'الاسم زي ما هو — اكتب اسم جديد الأول.';
      return;
    }
    pdfrnok.disabled = true;
    if (m) m.textContent = 'بغيّر الاسم...';
    // الكتابة على السيرفر بتاخد ثانية أو اتنين: الصف بيتغيّر على طول عشان الضغطة تبان، والقايمة بتترجع من السيرفر بعدها.
    const listEl = $('#pdfiles');
    if (listEl) {
      const tail = String(renFrom).replace(/\/$/, '');
      const row0 = [...listEl.children].find(function (e) { return e.textContent.indexOf(tail) > -1; });
      if (row0) row0.textContent = to + ' · بغيّر الاسم...';
    }
    const r = await projApi({ action: 'rename', id: projCur, from: renFrom, to: to });
    pdfrnok.disabled = false;
    if (!r.body || !r.body.ok) {
      if (m) m.textContent = (r.body && r.body.error) || 'مش قادر أغيّر الاسم';
      await projOpen(projCur);
      return;
    }
    const made = r.body.path;
    renClose();
    await projOpen(projCur);
    if (!r.body.moved) { fileMsg('مفيش تغيير: الاسم لسه زي ما هو.'); return; }
    if (wasFile) await fileOpen(made);
    fileMsg('اتغيّر الاسم لـ: ' + made);
  };
  async function fileDel(path, label) {
    if (!projCur || !path) return;
    if (!confirm('تحذف ' + label + ' ده نهائي؟\n' + path)) return;
    const r = await projApi({ action: 'remove', id: projCur, path: path });
    if (!r.body || !r.body.ok) { fileMsg((r.body && r.body.error) || 'مش قادر أمسح دلوقتي'); return; }
    if (fileCur && (fileCur === path || fileCur.indexOf(path) === 0)) fileCur = null;
    await projOpen(projCur);
    fileMsg('اتمسح: ' + path);
  }
  const pdfdel = $('#pdfdel'); if (pdfdel) pdfdel.onclick = function () { if (fileCur) fileDel(fileCur, 'الملف'); };
  const pdfrndel = $('#pdfrndel');
  if (pdfrndel) pdfrndel.onclick = function () {
    if (!renFrom) return;
    const path = renFrom;
    renClose();
    fileDel(path, String(path).endsWith('/') ? 'المجلد' : 'الملف');
  };

  // ---- live preview -----------------------------------------------------------------------
  // The iframe gets the project's own saved files as one document and runs them for real inside a
  // sandbox. Errors the project throws come back through postMessage, so a broken project says so.
  window.addEventListener('message', function (ev) {
    const d = ev.data || {};
    if (d.__bp === 'error') { const m = $('#pdprevMsg'); if (m) m.textContent = 'المشروع عمل خطأ أثناء المعاينة: ' + String(d.message || '').slice(0, 300); }
  });
  const pdprev = $('#pdprev');
  if (pdprev) pdprev.onclick = async function () {
    if (!projCur) return;
    const msg = $('#pdprevMsg'); const box = $('#pdprevBox'); const frame = $('#pdprevF');
    pdprev.disabled = true;
    if (msg) msg.textContent = 'بجهّز المعاينة من ملفات المشروع...';
    projAbort = new AbortController();
    const r = await projApi({ action: 'preview', id: projCur }, projAbort.signal);
    pdprev.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أجهّز المعاينة.'; return; }
    if (frame) frame.srcdoc = r.body.html;
    if (box) box.hidden = false;
    if (msg) msg.textContent = 'معاينة من ' + r.body.entry + ' · ' + r.body.files + ' ملف · ' + Math.round((r.body.bytes || 0) / 1024) + ' كيلوبايت' + ((r.body.warnings && r.body.warnings.length) ? (' · ' + r.body.warnings[0]) : '');
  };
  const pdscaf = $('#pdscaf');
  if (pdscaf) pdscaf.onclick = async function () {
    if (!projCur) return;
    const msg = $('#pdprevMsg');
    pdscaf.disabled = true;
    if (msg) msg.textContent = 'بكتب ملفات البداية...';
    projAbort = new AbortController();
    const r = await projApi({ action: 'scaffold', id: projCur }, projAbort.signal);
    pdscaf.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أكتب الملفات.'; return; }
    if (msg) msg.textContent = 'اتكتب ' + r.body.written + ' ملف. اضغط معاينة.';
    pdscaf.hidden = true;
    await projOpen(projCur);
    if (msg) msg.textContent = 'اتكتب ' + r.body.written + ' ملف. اضغط «معاينة المشروع».';
  };

  // Saved versions: the list and every row come from the server, and a restore is a real write.
  // Restore needs two presses. The arm state is kept per version (not on the button element),
  // so a redraw between the two presses cannot swallow the second one.
  const verArm = {};
  const VER_ARM_MS = 12000;
  async function verLoad() {
    const box = $('#pdverList'); if (!box || !projCur) return;
    box.innerHTML = '<div>بجيب النسخ...</div>';
    const r = await projApi({ action: 'versionList', id: projCur });
    if (!r.body || !r.body.ok) { box.innerHTML = '<div>' + ((r.body && r.body.error) || 'مش قادر أجيب النسخ') + '</div>'; return; }
    const vs = r.body.versions || [];
    box.innerHTML = '';
    if (!vs.length) { box.innerHTML = '<div>مفيش نسخ محفوظة بعد. اضغط «احفظ نسخة» قبل أي تعديل كبير.</div>'; return; }
    vs.forEach(function (v) {
      const row = document.createElement('div');
      row.className = 'filrowx';
      const t = document.createElement('span');
      const when = v.at ? String(v.at).replace('T', ' ').slice(0, 16) : '';
      t.textContent = when + ' · ' + (v.note || 'نسخة') + ' · ' + (v.files || 0) + ' ملف';
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ghost'; b.textContent = '↩ استرجاع';
      b.style.touchAction = 'manipulation';
      const vkey = 'v' + v.v;
      if (verArm[vkey] && Date.now() - verArm[vkey] < VER_ARM_MS) {
        b.textContent = 'متأكد؟ اضغط تاني';
        b.classList.add('arm');
      }
      b.onclick = async function () {
        // تأكيد جوه الصفحة: أول ضغطة بتسلّح، والتانية بتنفّذ خلال 12 ثانية. مفيش استرجاع من غير ضغطتين.
        const now = Date.now();
        if (!verArm[vkey] || now - verArm[vkey] > VER_ARM_MS) {
          verArm[vkey] = now;
          b.textContent = 'متأكد؟ اضغط تاني';
          b.classList.add('arm');
          const mm = $('#pdverMsg');
          if (mm) mm.textContent = 'الاسترجاع هيرجّع ملفات النسخة دي وهيشيل أي ملف اتضاف بعدها. اضغط «متأكد؟ اضغط تاني» لو عايز.';
          setTimeout(function () {
            if (verArm[vkey] && Date.now() - verArm[vkey] >= VER_ARM_MS) {
              delete verArm[vkey];
              if (document.body.contains(b)) { b.textContent = '↩ استرجاع'; b.classList.remove('arm'); }
            }
          }, VER_ARM_MS + 100);
          return;
        }
        delete verArm[vkey];
        b.classList.remove('arm'); b.textContent = '↩ استرجاع';
        const msg = $('#pdverMsg');
        b.disabled = true;
        if (msg) msg.textContent = 'برجع الملفات...';
        const rr = await projApi({ action: 'versionRestore', id: projCur, version: v.v });
        b.disabled = false;
        if (!rr.body || !rr.body.ok) { if (msg) msg.textContent = (rr.body && rr.body.error) || 'مش قادر أرجع النسخة.'; return; }
        const line = 'رجع ' + rr.body.restored + ' ملف' + (rr.body.removed ? (' · اتشال ' + rr.body.removed + ' ملف') : '') + '.';
        await projOpen(projCur);
        const m2 = $('#pdverMsg'); if (m2) m2.textContent = line;
      };
      row.appendChild(t); row.appendChild(b); box.appendChild(row);
    });
  }
  const pdnoteadd = $('#pdnoteadd');
  if (pdnoteadd) pdnoteadd.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdnote'), msg = $('#pdnoteMsg');
    const text = ((box && box.value) || '').trim();
    if (!text) { if (msg) msg.textContent = 'اكتب الملاحظة الأول.'; return; }
    pdnoteadd.disabled = true;
    const r = await projApi({ action: 'noteAdd', id: projCur, text: text });
    pdnoteadd.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ الملاحظة.'; return; }
    if (box) box.value = '';
    notesRender(r.body.notes);
    const m2 = $('#pdnoteMsg'); if (m2) m2.textContent = 'اتحفظت الملاحظة.';
  };

  async function modeSave(mode) {
    if (!projCur) return;
    const msg = $('#pdmodeMsg');
    if (msg) msg.textContent = 'بحفظ الوضع...';
    const r = await projApi({ action: 'modeSave', id: projCur, mode: mode });
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ الوضع.'; return; }
    projModeSet(r.body.mode);
    const m2 = $('#pdmodeMsg'); if (m2) m2.textContent = r.body.message || '';
  }
  const pdguided = $('#pdguided');
  if (pdguided) pdguided.onclick = function () { if (projMode !== 'guided') modeSave('guided'); };
  const pdstand = $('#pdstand');
  if (pdstand) pdstand.onclick = function () { if (projMode !== 'standalone') modeSave('standalone'); };

  const pdplansave = $('#pdplansave');
  if (pdplansave) pdplansave.onclick = async function () {
    if (!projCur) return;
    const msg = $('#pdplanMsg');
    const lines = (($('#pdplan') && $('#pdplan').value) || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) { if (msg) msg.textContent = 'الخطة محتاجة خطوة واحدة على الأقل.'; return; }
    const steps = lines.map(function (l) {
      const i = l.indexOf(' — ');
      return i > 0 ? { title: l.slice(0, i).trim(), doneWhen: l.slice(i + 3).trim() } : { title: l, doneWhen: '' };
    });
    pdplansave.disabled = true;
    if (msg) msg.textContent = 'بحفظ الخطة...';
    const r = await projApi({ action: 'planSave', id: projCur, steps: steps });
    pdplansave.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ الخطة.'; return; }
    if (msg) msg.textContent = 'اتحفظت الخطة: ' + r.body.count + ' خطوة.';
  };

  // أرشفة المشروع: ديالوج جوه الصفحة (مش ديالوج المتصفح) عشان يبان حلو على الموبايل وينفع يتاختبر آليًا.
  const pdarchive = $('#pdarchive');
  if (pdarchive) pdarchive.onclick = function () {
    if (!projCur) return;
    const name = (($('#pdt') && $('#pdt').textContent) || '').trim() || 'المشروع';
    const ov = document.createElement('div');
    ov.className = 'facts'; ov.id = 'archDlg';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'تأكيد أرشفة المشروع');
    const box = document.createElement('div'); box.className = 'pbox';
    const t = document.createElement('b'); t.textContent = 'أرشفة «' + name + '»؟';
    const h = document.createElement('div'); h.className = 'hint';
    h.textContent = 'بيختفي من قايمة مشاريعك، وملفاته ومهامه بتفضل محفوظة. تقدر ترجّعه من «الأرشيف».';
    const row = document.createElement('div'); row.className = 'filerow';
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'genbtn'; ok.id = 'archOk'; ok.textContent = 'أرشفة';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'ghost'; no.id = 'archCancel'; no.textContent = 'إلغاء';
    row.appendChild(ok); row.appendChild(no); box.appendChild(t); box.appendChild(h); box.appendChild(row); ov.appendChild(box);
    document.body.appendChild(ov);
    const close = () => { try { ov.remove(); } catch (e) {} };
    no.onclick = close;
    ok.onclick = async function () {
      ok.disabled = true;
      const r = await projApi({ action: 'archiveProject', id: projCur, confirm: '1' });
      ok.disabled = false;
      if (!r.body || !r.body.ok) { h.textContent = (r.body && r.body.error) || 'مش قادر أرشف المشروع دلوقتي'; return; }
      close();
      projCur = null;
      try { await projRender(); } catch (e) {}
      view('proj');
    };
  };

  // إعادة تسمية المشروع: بنبعت الاسم للسيرفر وبعد النجاح بس بنغيّر اللي على الشاشة.
  const pdren = $('#pdren');
  if (pdren) pdren.onclick = function () {
    if (!projCur) return;
    const box = $('#pdrenBox'), inp = $('#pdrenp'), m = $('#pdrenMsg');
    if (!box || !inp) return;
    inp.value = (($('#pdt') && $('#pdt').textContent) || '').trim();
    if (m) m.textContent = '';
    box.hidden = false;
    try { inp.focus(); inp.select(); } catch (e) {}
  };
  const pdrenx = $('#pdrenx');
  if (pdrenx) pdrenx.onclick = function () { const b = $('#pdrenBox'); if (b) b.hidden = true; };
  const pdrenok = $('#pdrenok');
  if (pdrenok) pdrenok.onclick = async function () {
    if (!projCur) return;
    const inp = $('#pdrenp'), m = $('#pdrenMsg');
    const name = String((inp && inp.value) || '').trim().replace(/\s+/g, ' ');
    if (name.length < 2) { if (m) m.textContent = 'اكتب اسم من حرفين على الأقل.'; return; }
    pdrenok.disabled = true;
    if (m) m.textContent = 'بغيّر الاسم...';
    const r = await projApi({ action: 'renameProject', id: projCur, name: name });
    pdrenok.disabled = false;
    if (!r.body || !r.body.ok) { if (m) m.textContent = (r.body && r.body.error) || 'مش قادر أغيّر الاسم دلوقتي'; return; }
    if ($('#pdt')) $('#pdt').textContent = r.body.name || name;
    if (m) m.textContent = 'اتغيّر الاسم.';
    const b = $('#pdrenBox'); if (b) b.hidden = true;
    try { await projRender(); } catch (e) {}
  };

  // خانة اللون كانت بتطلع مربع أبيض فيه كود اللون، فمحدش عارف اللون إيه. بقى جنبها عيّنة
  // بتعرض اللون الحقيقي وبتتغيّر مع الكتابة (ولو الكود غلط بتفضل على آخر لون صح).
  const pdacc = $('#pdaccent'), pdaccSw = $('#pdaccSw');
  if (pdacc && pdaccSw) {
    const paint = function () {
      const v = String(pdacc.value || '').trim();
      if (/^#[0-9a-f]{3}$/i.test(v) || /^#[0-9a-f]{6}$/i.test(v)) pdaccSw.style.background = v;
    };
    pdacc.addEventListener('input', paint);
    pdacc.addEventListener('change', paint);
    paint();
  }

  // مراجعة التصميم: أرقام تباين حقيقية، ولو فيه لون مش مقروء بيتصلّح بضغطة.
  async function revRun(apply) {
    if (!projCur) return;
    const box = $('#pdrevBox'), msg = $('#pdrevMsg'), fix = $('#pdrevfix'), btn = $('#pdrev');
    if (btn) btn.disabled = true;
    if (fix) fix.disabled = true;
    if (msg) msg.textContent = apply ? 'بصلّح التصميم...' : 'بحسب التباين...';
    const r = await projApi({ action: 'designReview', id: projCur, apply: !!apply });
    if (btn) btn.disabled = false;
    if (fix) fix.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أراجع التصميم دلوقتي.'; return; }
    const v = r.body;
    if (box) {
      box.innerHTML = '';
      (v.checks || []).forEach(function (k) {
        const d = document.createElement('div');
        d.textContent = (k.ratio !== null && k.ratio >= k.min ? '✅ ' : '❌ ') + k.name + ': ' + k.ratio + ':1 (المطلوب ' + k.min + ':1)';
        box.appendChild(d);
      });
      if (v.fixed && !v.applied) {
        const d = document.createElement('div');
        d.textContent = 'الحل: اللون الأساسي ' + v.fixed.from + ' → ' + v.fixed.accent + ' (تباين ' + v.fixed.ratioAfter + ':1)';
        box.appendChild(d);
      }
      if (v.applied) {
        const d = document.createElement('div');
        d.textContent = 'اتصلّح: ' + (v.written || []).join(' · ');
        box.appendChild(d);
      }
      const h = document.createElement('div');
      h.textContent = v.honest || '';
      box.appendChild(h);
      box.hidden = false;
    }
    if (fix) fix.hidden = !(v.fixed && !v.applied);
    if (!v.applied && !v.fixed && (v.issues || []).length) {
      if (msg) msg.textContent = 'فيه لون مش مقروء ومحتاج تختار لون أغمق بنفسك: ' + v.issues.join(' · ');
    }
    if (msg) msg.textContent = v.applied ? 'اتحدّث التصميم في المشروع.' : '';
    if (v.applied) {
      await projOpen(projCur);
      // بعد الإصلاح بنعيد الفحص، عشان اللي على الشاشة يبقى الحالة الجديدة مش القديمة.
      return revRun(false);
    }
  }
  const pdrev = $('#pdrev');
  if (pdrev) pdrev.onclick = function () { revRun(false); };
  const pdrevfix = $('#pdrevfix');
  if (pdrevfix) pdrevfix.onclick = function () { revRun(true); };

  // مكوّنات تفاعلية: مودال/تبويبات/أكورديون/رسالة، بكود حقيقي في المشروع.
  const pdcomp = $('#pdcomp');
  if (pdcomp) pdcomp.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdcompBox'), msg = $('#pdcompMsg');
    pdcomp.disabled = true;
    if (msg) msg.textContent = 'بكتب ملفات المكوّنات...';
    const r = await projApi({ action: 'components', id: projCur });
    pdcomp.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أكتب المكوّنات دلوقتي.'; return; }
    const k = r.body;
    if (box) {
      box.innerHTML = '';
      const t = document.createElement('div');
      t.className = 'fh';
      t.textContent = (k.components || []).length + ' مكوّن: ' + (k.components || []).join('، ');
      box.appendChild(t);
      const f2 = document.createElement('div');
      f2.textContent = 'الملفات: ' + (k.written || []).join(' · ');
      box.appendChild(f2);
      const h = document.createElement('div');
      h.textContent = k.honest || '';
      box.appendChild(h);
      box.hidden = false;
    }
    if (msg) msg.textContent = '';
    await projOpen(projCur);
  };

  // مصمم الواجهات: ستايل + لون، وبيكتب ملفات تصميم حقيقية في المشروع.
  let designStyle = 'modern';
  const styleRow = $('#pdstyleRow');
  if (styleRow) {
    [...styleRow.querySelectorAll('button')].forEach(function (b) {
      b.onclick = function () {
        designStyle = b.dataset.style;
        [...styleRow.querySelectorAll('button')].forEach(function (x) { x.classList.remove('on'); x.style.borderColor = ''; });
        b.classList.add('on');
        b.style.borderColor = 'var(--brand, #7c5cff)';
      };
    });
    styleRow.querySelector('button').click();
  }
  const pddesign = $('#pddesign');
  if (pddesign) pddesign.onclick = async function () {
    if (!projCur) return;
    const box = $('#pddesignBox'), msg = $('#pddesignMsg');
    const accent = (($('#pdaccent') || {}).value || '').trim();
    pddesign.disabled = true;
    if (msg) msg.textContent = 'بكتب ملفات التصميم...';
    const r = await projApi({ action: 'design', id: projCur, style: designStyle, accent: accent });
    pddesign.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أولّد التصميم دلوقتي.'; return; }
    const k = r.body;
    if (box) {
      box.innerHTML = '';
      const t = document.createElement('div');
      t.className = 'fh';
      t.textContent = 'ستايل ' + (k.tokens && k.tokens.name || '') + ' · ' + (k.written || []).length + ' ملف';
      box.appendChild(t);
      const sw = document.createElement('div');
      const col = (k.tokens && k.tokens.color) || {};
      sw.textContent = 'الألوان: ' + [col.bg, col.panel, col.text, col.accent].filter(Boolean).join(' · ');
      box.appendChild(sw);
      const cp = document.createElement('div');
      cp.textContent = 'المكوّنات: ' + (k.components || []).join('، ');
      box.appendChild(cp);
      const fl2 = document.createElement('div');
      fl2.textContent = 'الملفات: ' + (k.written || []).join(' · ');
      box.appendChild(fl2);
      const h = document.createElement('div');
      h.textContent = k.honest || '';
      box.appendChild(h);
      box.hidden = false;
    }
    if (msg) msg.textContent = '';
    await projOpen(projCur);
  };

  // معمارية المشروع: الطبقات والقرارات من ملفات المشروع نفسها.
  const pdarch = $('#pdarch');
  if (pdarch) pdarch.onclick = async function () {
    if (!projCur) return;
    const box = $('#pdarchBox'), msg = $('#pdarchMsg');
    pdarch.disabled = true;
    if (msg) msg.textContent = 'بقرا ملفات المشروع...';
    const r = await projApi({ action: 'arch', id: projCur });
    pdarch.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أطلع المعمارية دلوقتي.'; return; }
    const a = r.body;
    if (box) {
      box.innerHTML = '';
      const head = document.createElement('div');
      head.className = 'fh';
      head.textContent = 'النوع: ' + (a.kind || '') + ' · الواجهة ' + (a.stack && a.stack.frontend || '') + ' · الخلفية ' + (a.stack && a.stack.backend || '');
      box.appendChild(head);
      (a.layers || []).forEach(function (l) {
        const d = document.createElement('div');
        d.textContent = '• ' + l.name + ': ' + l.files.join(', ') + ' — ' + l.why;
        box.appendChild(d);
      });
      (a.decisions || []).forEach(function (d0) {
        const d = document.createElement('div');
        d.textContent = '• قرار ' + d0.topic + ': ' + d0.choice + ' — ' + d0.why;
        box.appendChild(d);
      });
      (a.gaps || []).forEach(function (g) {
        const d = document.createElement('div');
        d.textContent = '• ' + g;
        box.appendChild(d);
      });
      const h = document.createElement('div');
      h.textContent = a.honest || '';
      box.appendChild(h);
      box.hidden = false;
    }
    if (msg) msg.textContent = '';
  };

  const pdver = $('#pdver');
  if (pdver) pdver.onclick = async function () {
    if (!projCur) return;
    const msg = $('#pdverMsg');
    pdver.disabled = true;
    if (msg) msg.textContent = 'بحفظ نسخة من الملفات...';
    const r = await projApi({ action: 'versionSave', id: projCur, note: 'نسخة يدوية' });
    pdver.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أحفظ نسخة.'; return; }
    await verLoad();
    const m2 = $('#pdverMsg'); if (m2) m2.textContent = 'اتحفظت نسخة فيها ' + ((r.body.version && r.body.version.files) || 0) + ' ملف.';
  };

  const pdpause = $('#pdpause');
  if (pdpause) pdpause.onclick = async function () {
    if (!projCur) return;
    const want = projState === 'paused' ? 'resume' : 'pause';
    const msg = $('#pdctlMsg');
    pdpause.disabled = true;
    const r = await projApi({ action: 'control', id: projCur, control: want });
    pdpause.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أغيّر حالة المشروع.'; return; }
    projCtl(r.body.control);
    if (msg) msg.textContent = r.body.message || '';
  };
  const pdstop = $('#pdstop');
  if (pdstop) pdstop.onclick = async function () {
    if (!projCur) return;
    if (!confirm('إيقاف المشروع نهائيًا؟ خطوات البناء هتقفل ومش هيرجع يشتغل.')) return;
    const msg = $('#pdctlMsg');
    pdstop.disabled = true;
    // The step that is running right now is cancelled too, not only the next one.
    if (projAbort) { try { projAbort.abort(); } catch (e) {} projAbort = null; }
    const r = await projApi({ action: 'control', id: projCur, control: 'stop' });
    pdstop.disabled = false;
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أوقف المشروع.'; return; }
    projCtl(r.body.control);
    if (msg) msg.textContent = r.body.message || '';
  };

  const pcreateBtn = $('#pcreate');
  async function doCreate(idea) {
    const msg = $('#pmsg');
    if (pcreateBtn.dataset.signinOnly) { const a = document.getElementById('authBtn'); if (a) a.click(); return; }
    pcreateBtn.disabled = true;
    if (msg) msg.textContent = 'بفكر في الخطة...';
    let r;
    try {
      r = await projApi({ action: 'create', idea: idea });
    } catch (e) {
      // A thrown request (expired session, offline) used to leave the button dead and the screen
      // silent: the first press did nothing at all. Say what happened instead.
      pcreateBtn.disabled = false;
      if (msg) msg.textContent = 'مش قادر أوصل للسيرفر دلوقتي. جرّب تاني.';
      return;
    }
    pcreateBtn.disabled = false;
    if (r.status === 401) { if (msg) msg.textContent = 'سجّل الدخول الأول.'; return; }
    if (!r.body || !r.body.ok) { if (msg) msg.textContent = (r.body && r.body.error) || 'مش قادر أنشئ المشروع دلوقتي.'; return; }
    // الخطة التلقائية اتشالت من الواجهة بطلب محمد. المشروع بيتعمل عادي، والخطة بتتقرأ وتتعدل
    // من شاشة المشروع نفسها (الخطة القابلة للتعديل) — مفيش عرض تلقائي هنا.
    if (msg) msg.textContent = 'اتعمل المشروع: ' + ((r.body.project && r.body.project.name) || '') + ' — افتحه من القائمة، الخطة جواه جاهزة، و«احفظ الخطة» بيحوّلها لمهام.';
    if ($('#pidea')) $('#pidea').value = '';
    projRender();
  }

  // أسئلة توضيح قبل البناء: الفكرة بتتحول لسؤالين/تلاتة، والإجابات بتتضاف للفكرة قبل ما الخطة تتولد.
  let clarIdea = '';
  const clarAns = {};
  function clarRender(qs, note) {
    const box = $('#pclar'), qBox = $('#pclarQ'), nt = $('#pclarNote');
    if (!box || !qBox) return;
    qBox.innerHTML = '';
    qs.forEach(function (q) {
      const wrap = document.createElement('div');
      const t = document.createElement('div');
      t.textContent = q.q;
      wrap.appendChild(t);
      const row = document.createElement('div');
      row.className = 'filerow';
      (q.options || []).forEach(function (o) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ghost'; b.textContent = o;
        b.onclick = function () {
          clarAns[q.id] = { q: q.q, a: o };
          [...row.children].forEach(function (x) { x.classList.remove('on'); x.style.borderColor = ''; });
          b.classList.add('on');
          b.style.borderColor = 'var(--brand, #7c5cff)';
        };
        row.appendChild(b);
      });
      wrap.appendChild(row);
      qBox.appendChild(wrap);
    });
    if (nt) nt.textContent = note || '';
    box.hidden = false;
    const m = $('#pmsg'); if (m) m.textContent = '';
    try { box.scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  function clarText() {
    const keys = Object.keys(clarAns);
    if (!keys.length) return '';
    return '\nأسئلة قبل البناء:\n' + keys.map(function (k) { return '- ' + clarAns[k].q + ' ' + clarAns[k].a; }).join('\n');
  }
  if (pcreateBtn) pcreateBtn.onclick = async function () {
    const idea = ($('#pidea') && $('#pidea').value || '').trim();
    const msg = $('#pmsg');
    const box = $('#pclar'); if (box) box.hidden = true;
    if (!idea) { if (msg) msg.textContent = 'اكتب فكرة المشروع الأول.'; return; }
    // الضيف كان بيكتب الفكرة ويضغط، وبعدها تطلعله نافذة الدخول من غير سابق إنذار — والمشروع
    // نفسه بيتولّد على السيرفر فمينفعش يبقى محلي. بنقولها قبل الضغط مع زرار مباشر.
    try {
      var hh = window.authHdr ? await window.authHdr() : null;
      if (!(hh && (hh.Authorization || hh.authorization))) {
        // النص والزرار تحت بعض مش على سطر واحد: أول نسخة كانت بتلزق الزرار في آخر السطر
        // والكلام يتقطع (اتشاف في لقطة).
        if (msg) {
          msg.textContent = ''; msg.style.display = 'block';
          var tx = document.createElement('div');
          tx.textContent = 'إنشاء المشروع بيحتاج حساب مجاني — بضغطة واحدة، ومشاريعك بتفضل معاك.';
          var sb = document.createElement('button');
          sb.type = 'button'; sb.id = 'pSignup'; sb.textContent = 'اعمل حساب مجاني';
          sb.style.cssText = 'display:block;margin:8px auto 0;background:var(--accent,#5F17F4);color:#fff;border:0;border-radius:999px;padding:6px 16px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap';
          sb.onclick = function () { try { var m = document.getElementById('authModal'); if (m) m.hidden = false; } catch (e) {} };
          msg.append(tx, sb);
        }
        return;
      }
    } catch (e) {}
    pcreateBtn.disabled = true;
    if (msg) msg.textContent = 'بجهّز أسئلة سريعة...';
    let r = null;
    try { r = await projApi({ action: 'clarify', idea: idea }); } catch (e) { r = null; }
    pcreateBtn.disabled = false;
    if (r && r.body && r.body.ok && (r.body.questions || []).length) {
      clarIdea = idea;
      Object.keys(clarAns).forEach(function (k) { delete clarAns[k]; });
      clarRender(r.body.questions, r.body.note);
      return;
    }
    // لو الأسئلة نفسها وقعت، الإنشاء بيكمّل زي الأول: السؤال مش بوابة.
    return doCreate(idea);
  };
  const clarMake = $('#pclarmake');
  if (clarMake) clarMake.onclick = function () {
    const box = $('#pclar'); if (box) box.hidden = true;
    const idea = clarIdea + clarText();
    if ($('#pidea')) $('#pidea').value = '';
    doCreate(idea);
  };
  const clarSkip = $('#pclarskip');
  if (clarSkip) clarSkip.onclick = function () {
    const box = $('#pclar'); if (box) box.hidden = true;
    doCreate(clarIdea);
  };
  if (!wire('#drProj', () => view('proj'))) {
    const dp = document.createElement('button'); dp.type = 'button'; dp.className = 'dr-item'; dp.id = 'drProj';
    dp.innerHTML = '<i data-ic="grid"></i><span>مشاريعي</span>';
    dp.onclick = () => { try { shut(); } catch (e) {} view('proj'); };
    if (sett) sett.before(dp);
  }

  if (!wire('#drAll', () => window.openAllFeatures())) {
    const dh = document.createElement('button'); dh.type = 'button'; dh.className = 'dr-item'; dh.innerHTML = '<i data-ic="grid"></i><span>كل المزايا</span>';
    dh.onclick = () => view('hub');
    if (sett) sett.before(dh);
  }
  if (!wire('#drLib', () => view('lib'))) {
    const dl = document.createElement('button'); dl.type = 'button'; dl.className = 'dr-item'; dl.innerHTML = '<i data-ic="grid"></i><span>المكتبة</span>';
    dl.onclick = () => view('lib');
    if (sett) sett.before(dl);
  }

  // The memory screen was only reachable from settings; the drawer gets the same entry.
  if (!wire('#drMem', () => { if (window.memRender) window.memRender(); const m = $('#memModal'); if (m) m.hidden = false; })) {
    const dm = document.createElement('button'); dm.type = 'button'; dm.className = 'dr-item'; dm.id = 'drMem'; dm.innerHTML = '<i data-ic="book"></i><span>الذاكرة</span>';
    dm.onclick = () => { shut(); if (window.memRender) window.memRender(); const m = $('#memModal'); if (m) m.hidden = false; };
    if (sett) sett.before(dm);
  }

  // image screen
  $('#stys').querySelectorAll('button').forEach(b => b.onclick = () => {
    const on = b.classList.contains('on'); $('#stys').querySelectorAll('button').forEach(x => x.classList.remove('on'));
    if (!on) { b.classList.add('on'); style = b.dataset.s; } else style = '';
  });
  let last = '';
  // No separate stop button on this screen: while a generation runs, the same button becomes the
  // stop control (same place, same style), and its signal really cancels the request — the server
  // sees the disconnect and cancels provider fetches, like the chat stop button already did.
  let igenCtl = null;
  $('#igen').onclick = async () => {
    if (igenCtl) { try { igenCtl.abort(); } catch (e) {} return; }
    const p = $('#ipr').value.trim(); if (!p) { $('#imsg').textContent = 'اكتب وصف الصورة أولًا.'; return; }
    const btn = $('#igen'); const ctl = new AbortController(); igenCtl = ctl;
    btn.disabled = false; btn.textContent = '⏹ إيقاف الإنشاء'; $('#ires').hidden = true; var ph0 = $('#iPh'); if (ph0) ph0.hidden = true;
    // المزوّد المجاني بياخد من ٧ لـ٤٥ ثانية، وكان المستخدم قاعد قدام «جارٍ الإنشاء...» من غير أي
    // إحساس بالوقت. بنعدّ الثواني قدامه — رقم حقيقي من الساعة، مش نسبة مخترعة.
    const igenT0 = Date.now();
    const igenTick = setInterval(function () {
      try { $('#imsg').textContent = '⏳ جارٍ الإنشاء… ' + Math.round((Date.now() - igenT0) / 1000) + ' ثانية'; } catch (e) {}
    }, 1000);
    $('#imsg').textContent = '⏳ جارٍ الإنشاء… 0 ثانية';
    try {
      const r = await post('/api/image', { prompt: style ? p + ', ' + style : p }, ctl.signal);
      if (ctl.signal.aborted) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
      if (window.__setUsage) window.__setUsage(r.__left, r.__limit);
      let out = '';
      if (r.data) out = await new Promise(ok => { const im = new Image(); im.onload = () => { const k = Math.min(1, 640 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.8)); }; im.onerror = () => ok(''); im.src = r.data; });
      // Server fell back to browser-loaded URLs (free image quota used up): try each until one really loads.
      if (ctl.signal.aborted) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
      if (!out) for (const u of (r.urls || (r.url ? [r.url] : []))) {
        if (ctl.signal.aborted) break;
        out = await new Promise(ok => { const im = new Image(); const tm = setTimeout(() => { im.src = ''; ok(''); }, 45000); im.onload = () => { clearTimeout(tm); ok(u); }; im.onerror = () => { clearTimeout(tm); ok(''); }; im.src = u; });
        if (out) break;
      }
      if (ctl.signal.aborted) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
      if (!out) throw new Error(r.error || 'x');
      last = out; $('#iout').src = out; $('#ires').hidden = false; var ph1 = $('#iPh'); if (ph1) ph1.hidden = true; $('#imsg').textContent = '';
      try { fillThumbs(); } catch (e) {}
      if (cur) { cur.msgs.push({ role: 'user', content: p }, { role: 'assistant', img: out }); if (cur.title === 'محادثة جديدة') cur.title = p.slice(0, 40); save(); render(); }
    } catch (e) {
      if (ctl.signal.aborted || (e && e.name === 'AbortError')) {
        $('#imsg').textContent = '⏹ اتوقف إنشاء الصورة.';
      } else {
      // A refused or rate-limited request is an error, not a picture: say it in Arabic and offer a
      // retry right there instead of leaving the user with nothing.
      const msg = (e && e.message && /[\u0600-\u06ff]/.test(e.message)) ? e.message : 'تعذر توليد الصورة دلوقتي. جرّب تاني بعد دقيقة.';
      $('#imsg').innerHTML = '';
      const t = document.createElement('span'); t.textContent = msg;
      // The retry used to be an unstyled grey box: it needs to read as a real button next to the
      // app's own actions, with a label that says what it does.
      const r2 = document.createElement('button'); r2.type = 'button'; r2.className = 'retrybtn'; r2.textContent = '↻ جرّب تاني';
      r2.onclick = () => { $('#imsg').textContent = ''; $('#igen').click(); };
      $('#imsg').append(t, r2);
      }
    }
    clearInterval(igenTick);
    igenCtl = null;
    btn.disabled = false; btn.textContent = '✨ إنشاء الصورة';
  };
  $('#isave').onclick = () => { if (!last) return; const a = document.createElement('a'); a.href = last; a.download = 'image-' + Date.now() + '.jpg'; document.body.append(a); a.click(); a.remove(); };
  $('#ishare').onclick = async () => {
    if (!last) return;
    try { const b = await (await fetch(last)).blob(); const f = new File([b], 'image.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else if (navigator.share) await navigator.share({ title: 'صورة من Nexora', text: $('#ipr').value }); else $('#imsg').textContent = 'المشاركة غير مدعومة على هذا المتصفح، استخدم تحميل.'; }
    // الفشل الحقيقي (مش إلغاء المستخدم) كان بيبلع في صمت: مفيش رسالة ومفيش حاجة بتحصل.
    catch (e) { if (!(e && e.name === 'AbortError')) { try { $('#imsg').textContent = 'مش قادر أشارك الصورة — استخدم «تحميل».'; } catch (e2) {} } }
  };
  $('#izoom').onclick = () => { if (last) openZoom(last, null, null); };

  // بطاقة صورة واحدة زي كارت المكتبة: صورة مصغّرة، شارة نوع على الصورة، اسم وسطر بيانات.
  function libTile(src, kind, idx, title, onOpen, onDel) {
    const t = document.createElement('div');
    t.className = 'nx-tile';
    t.setAttribute('data-src', kind);
    t.setAttribute('data-type', 'img');
    const m = /^data:image\/([a-z0-9]+)/i.exec(String(src));
    let type = m ? m[1].toUpperCase() : 'IMG';
    if (type === 'JPEG') type = 'JPG';
    const name = kind === 'lib' ? 'صورة ' + (idx + 1) : (title ? String(title).slice(0, 22) : 'صورة محادثة');
    const meta = type + ' · ' + (kind === 'lib' ? 'من المكتبة' : 'من محادثة');
    t.innerHTML = '<div class="thumb"><img alt="صورة مولّدة" loading="lazy"></div>' +
      '<span class="badge">' + type + '</span>' +
      '<div class="meta"><div class="nx-row" style="gap:6px"><b style="flex:1"></b>' +
      (onDel ? '<button type="button" class="del2" aria-label="احذف الصورة">✕</button>' : '') + '</div>' +
      '<span></span></div>';
    t.querySelector('.meta b').textContent = name;
    t.querySelector('.meta span').textContent = meta;
    const im = t.querySelector('img');
    im.src = src;
    // صورة قديمة مش قابلة للفك بتتشال من المعرض بدل ما تبان مكسورة.
    im.onerror = function () { t.remove(); };
    im.onclick = onOpen;
    const del = t.querySelector('.del2');
    if (del && onDel) del.onclick = function (ev) { ev.stopPropagation(); onDel(); };
    return t;
  }
  function libApplyFilter() {
    const g = $('#gal'); if (!g) return;
    const on = document.querySelector('#libFilters .nx-chip.on');
    const f = on ? on.getAttribute('data-f') : 'all';
    const qi = $('#libQ');
    const q = qi ? String(qi.value || '').trim() : '';
    let shown = 0;
    g.querySelectorAll('.nx-tile').forEach(function (t) {
      const okKind = f === 'all' || t.getAttribute('data-type') === f;
      const okText = !q || (t.textContent || '').indexOf(q) >= 0;
      const ok = okKind && okText;
      t.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    const empty = $('#libEmpty');
    if (empty) {
      empty.hidden = shown > 0;
      // رسالة كل تصفية بتقول الحقيقة: الصوت مش بيتحفظ هنا، والملفات في المشاريع.
      empty.textContent = f === 'audio'
        ? 'الصوت مش بيتحفظ في المكتبة — نزّله من شاشة «النص لصوت» وهو يفضل على جهازك.'
        : (f === 'file' || f === 'code')
          ? 'مفيش ملفات محفوظة هنا — افتح مشروع والمحرر عشان ملفاته تبان في المكتبة.'
          : 'مفيش حاجة في القسم ده.';
    }
  }
  function gallery() {
    const g = $('#gal'); g.innerHTML = ''; let n = 0;
    // صور المكتبة المستقلة الأول (اللي اتولدت في محادثة مؤقتة أو اتمسحت محادثتها)، وبعدها صور
    // المحادثات — من غير كده الصورة كانت بتختفي بعد التحديث (R2-01).
    const seen = {};
    (window.__libList ? window.__libList() : []).forEach(function (src) {
      if (!src || seen[src]) return;
      seen[src] = 1; n++;
      const mine = src;
      g.append(libTile(src, 'lib', n - 1, '', function () { openZoom(mine, { img: mine }, { __lib: mine, msgs: [] }); },
        function () { try { window.__libDel && window.__libDel(mine); } catch (e) {} gallery(); }));
    });
    chats.forEach(c => (c.msgs || []).forEach(m => {
      if (!m.img) return;
      if (seen[m.img]) return;
      seen[m.img] = 1;
      n++;
      const src = m.img;
      g.append(libTile(src, 'chat', n - 1, (c && c.title) || '', function () { openZoom(src, m, c); }, null));
    }));
    // ملفات المشروع المفتوح بتظهر في نفس الشبكة: الأكواد لوحدها والملفات لوحدها، عشان
    // شرائح النوع تبقى حقيقية مش زينة.
    const CODE_EXT = /\.(py|js|mjs|ts|tsx|jsx|html|css|json|sh|sql|md|txt)$/i;
    (projFileList || []).forEach(function (path) {
      if (!path || String(path).endsWith('/')) return;
      const isCode = CODE_EXT.test(path);
      const t = document.createElement('div');
      t.className = 'nx-tile';
      t.setAttribute('data-type', isCode ? 'code' : 'file');
      t.innerHTML = '<div class="thumb" style="display:grid;place-items:center;font-size:30px;background:rgba(255,255,255,.05)">' +
        (isCode ? '⌨' : '📄') + '</div><div class="meta"><b></b><span></span></div>';
      t.querySelector('b').textContent = String(path).split('/').pop();
      t.querySelector('span').textContent = (isCode ? 'كود' : 'ملف') + ' · ' + path;
      t.onclick = function () { try { if (window.showView) window.showView('proj'); } catch (e) {} };
      g.append(t); n++;
    });
    try { fillThumbs(); } catch (e) {}
    // رسالة «مفيش» واحدة بتتعاد استخدامها، وشرائح التصفية بتتربط حتى لو المكتبة فاضية —
    // قبل كده كانت الشرائح ميتة أول ما تفتح المكتبة قبل ما يبقى فيها أي صورة.
    let emp = document.getElementById('libEmpty');
    if (!emp) {
      emp = document.createElement('p');
      emp.id = 'libEmpty'; emp.className = 'hint'; emp.hidden = true;
      g.after(emp);
    }
    // صور المحادثات: الصورة اللي محمد بيرفعها في الشات مكانت بتظهر هنا خالص، والمكتبة كانت
    // بتقول «لا توجد صور بعد». بتتقرا من المحادثات المحفوظة (آخر 5، لأن الأقدم صوره متشالة
    // أصلًا من التخزين عشان المساحة) — من غير أي تغيير في قاعدة البيانات.
    try {
      let cs = [];
      try { cs = JSON.parse(localStorage.chats || '[]'); } catch (e) {}
      const picks = [];
      (cs || []).slice(0, 5).forEach(function (c) {
        (c.msgs || []).forEach(function (m) {
          // الصورة المرفوعة فعليًا بتتحفظ في m.att.data (مش m.img) — الكود كان بيدوّر في m.img
          // بس، فصور المستخدم الحقيقية مكانت هتظهر خالص.
          const src = (m && typeof m.img === 'string' && m.img.indexOf('data:image') === 0) ? m.img
            : (m && m.att && typeof m.att.data === 'string' && m.att.data.indexOf('data:image') === 0) ? m.att.data : '';
          if (src) picks.push({ img: src, chat: String((m.att && m.att.name) || c.title || 'محادثة') });
        });
      });
      // الرسم بيتنادى أكتر من مرة (تصفية/تحديث) فالعنوان والصور كانوا بيتكرروا: بنشيل
      // اللي عملناه قبل كده الأول، والعنوان بياخد صف كامل (كان بيقع بين البلاطات).
      g.querySelectorAll('[data-libchat]').forEach(function (e) { e.remove(); });
      const seen = {};
      if (picks.length) {
        const head = document.createElement('p');
        head.className = 'hint'; head.textContent = 'صور المحادثات الأخيرة';
        head.setAttribute('data-libchat', '1');
        head.style.cssText = 'margin:0 0 8px';
        // الحاوية مش grid فالعنوان كان بيقع بين البلاطات — بيتحط قبل الشبكة نفسها.
        if (g.parentNode) g.parentNode.insertBefore(head, g); else g.append(head);
        picks.slice(-12).forEach(function (pk) {
          const k = pk.img.length + ':' + pk.img.slice(-48); if (seen[k]) return; seen[k] = 1;
          const t = document.createElement('div');
          t.className = 'nx-tile'; t.setAttribute('data-type', 'img'); t.setAttribute('data-libchat', '1');
          const th = document.createElement('div'); th.className = 'thumb';
          th.style.background = 'rgba(255,255,255,.04)';
          const im = document.createElement('img'); im.src = pk.img; im.alt = pk.chat; im.loading = 'lazy';
          // contain مش cover: الصورة كانت بتتقص فالنص/التفاصيل بتختفي. ولو مش قادرة تتحمل،
          // البلاطة تقول كده بوضوح بدل مربع غامق المستخدم مش عارف هو صورة ولا لا.
          im.style.cssText = 'width:100%;height:100%;object-fit:contain;border-radius:inherit;display:block';
          im.onerror = function () {
            th.innerHTML = '';
            const bad = document.createElement('div');
            bad.textContent = 'الصورة مش متاحة';
            bad.style.cssText = 'display:grid;place-items:center;height:100%;color:#8B84A8;font-size:12px;text-align:center;padding:8px';
            th.appendChild(bad);
          };
          th.appendChild(im);
          const meta = document.createElement('div'); meta.className = 'meta';
          const b = document.createElement('b'); b.textContent = pk.chat.slice(0, 24);
          const sp = document.createElement('span'); sp.textContent = 'من محادثة';
          meta.append(b, sp); t.append(th, meta); g.append(t); n++;
        });
      }
    } catch (e) {}
    if (!n) g.innerHTML = '<p class="hint">لا توجد صور بعد. جرّب «إنشاء الصور».</p>';
    document.querySelectorAll('#libFilters .nx-chip').forEach(function (b) {
      b.onclick = function () {
        document.querySelectorAll('#libFilters .nx-chip').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        libApplyFilter();
      };
    });
    const qi = $('#libQ');
    if (qi) { qi.oninput = libApplyFilter; }
    libApplyFilter();
  }
})();
