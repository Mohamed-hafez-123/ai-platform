// Real login with Supabase (email, GitHub, optional Google). The URL and publishable key are public by design;
// data is protected by row-level security (each user can only read/write their own row).
(function () {
  const SB_URL = 'https://giulbepopzghtzvqaudt.supabase.co';
  const SB_KEY = 'sb_publishable_oLJMfrkc2P1Qsz5JC9KSJg_yCDpyAlr';
  const GOOGLE_ON = true;   // Google provider is enabled in Supabase (client: mansaty web)
  const $ = s => document.querySelector(s);
  let sb = null, user = null, timer = null, pulling = false;

  const modal = document.createElement('div');
  modal.id = 'authModal'; modal.className = 'modal'; modal.hidden = true;
  modal.innerHTML = '<div class="modal-box"><div class="modal-head"><b id="auTitle">تسجيل الدخول</b><button type="button" id="auClose" class="icon">✕</button></div>' +
    '<button type="button" id="auGh" class="btn-new auth-oauth">الدخول بحساب GitHub</button>' +
    (GOOGLE_ON ? '<button type="button" id="auGg" class="btn-new auth-oauth">الدخول بحساب Google</button>' : '') +
    '<div class="auth-or" id="auOr">أو بالبريد الإلكتروني</div>' +
    '<input id="auEmail" type="email" autocomplete="email" placeholder="البريد الإلكتروني" dir="ltr">' +
    '<input id="auPass" type="password" autocomplete="current-password" placeholder="كلمة المرور (٦ أحرف على الأقل)" dir="ltr">' +
    '<div class="auth-row" id="auRow"><button type="button" id="auIn" class="btn-new">دخول</button><button type="button" id="auUp" class="ghost">إنشاء حساب</button></div>' +
    '<button type="button" id="auForgot" style="background:none;border:0;padding:2px 0;color:var(--accent);font:inherit;cursor:pointer;align-self:flex-start">نسيت كلمة المرور؟</button>' +
    // «نسيت كلمة المرور»: نفس حقل البريد، وزرار إرسال رابط الاستعادة + رجوع.
    '<div class="auth-row" id="auForgotRow" hidden><button type="button" id="auSendReset" class="btn-new">ابعت رابط الاستعادة</button><button type="button" id="auBack" class="ghost">رجوع للدخول</button></div>' +
    // تعيين كلمة مرور جديدة بعد الرجوع من رابط الاستعادة في البريد.
    '<input id="auNewPass" type="password" autocomplete="new-password" placeholder="كلمة المرور الجديدة (٦ أحرف على الأقل)" dir="ltr" hidden>' +
    '<input id="auNewPass2" type="password" autocomplete="new-password" placeholder="كرر كلمة المرور الجديدة" dir="ltr" hidden>' +
    '<div class="auth-row" id="auResetRow" hidden><button type="button" id="auResetGo" class="btn-new">حفظ كلمة المرور الجديدة</button></div>' +
    '<p id="auMsg" class="hint"></p><p class="hint" id="auHint">تقدر تكمل كضيف بدون حساب. بعد الدخول تتحفظ محادثاتك وذاكرتك على حسابك وتظهر على أي جهاز.</p></div>';
  document.body.append(modal);
  const btn = document.createElement('button');
  btn.id = 'authBtn'; btn.type = 'button'; btn.className = 'ghost'; btn.textContent = 'تسجيل الدخول';
  const sbot = document.querySelector('.side-bottom'); if (sbot) sbot.prepend(btn);
  // Second entry point: a row inside the settings modal, so the account is reachable without
  // opening the drawer first (measured: the footer button is only visible inside the drawer).
  let accRow = null;
  const mountRow = () => {
    if (accRow && accRow.isConnected) return;
    const box = document.querySelector('#setModal .modal-box');
    if (!box) return;
    accRow = document.createElement('button');
    accRow.id = 'accRow'; accRow.type = 'button'; accRow.className = 'ghost';
    accRow.textContent = 'تسجيل الدخول';
    accRow.onclick = () => { const m = document.querySelector('#setModal'); if (m) m.hidden = true; btn.click(); };
    const first = box.querySelector('#memBtn');
    if (first && first.parentNode) first.parentNode.insertBefore(accRow, first); else box.appendChild(accRow);
    mountDel(accRow);
  };

  // Delete account: shown only to a signed-in user and only when the server says it can really do it
  // (GET /api/delete-account -> available). Needs a typed confirmation: the deletion is permanent.
  let canDelete = false, delBox = null, probed = false, deleted = false;
  const probeDelete = () => fetch(window.apiUrl ? window.apiUrl('/api/delete-account') : '/api/delete-account').then(r => r.json()).then(j => { canDelete = !!(j && j.available); ui(); }).catch(() => {});
  function mountDel(after) {
    if (delBox && delBox.isConnected) return;
    delBox = document.createElement('div'); delBox.id = 'delAcc'; delBox.hidden = true;
    delBox.innerHTML = '<button type="button" id="delOpen" class="ghost" style="color:#ef6c6c">🗑 حذف حسابي</button>' +
      '<div id="delPanel" hidden style="margin-top:8px"><p class="hint" style="margin:0 0 6px">هيتحذف حسابك وكل محادثاتك وذاكرتك المحفوظة على السيرفر نهائيًا ومينفعش يرجعوا. اكتب كلمة «حذف» للتأكيد.</p>' +
      '<input id="delTxt" placeholder="حذف" autocomplete="off" style="width:100%;margin-bottom:6px">' +
      '<div class="auth-row"><button type="button" id="delGo" class="ghost" style="color:#ef6c6c" disabled>تأكيد الحذف النهائي</button><button type="button" id="delNo" class="ghost">إلغاء</button></div>' +
      '<p id="delMsg" class="hint"></p></div>';
    after.parentNode.insertBefore(delBox, after.nextSibling);
    const q = x => delBox.querySelector(x);
    q('#delOpen').onclick = () => { q('#delPanel').hidden = false; q('#delTxt').focus(); };
    q('#delNo').onclick = () => { q('#delPanel').hidden = true; q('#delTxt').value = ''; q('#delGo').disabled = true; q('#delMsg').textContent = ''; };
    q('#delTxt').oninput = () => { q('#delGo').disabled = q('#delTxt').value.trim() !== 'حذف'; };
    q('#delGo').onclick = async () => {
      const m = q('#delMsg'), go = q('#delGo'); go.disabled = true; m.style.color = ''; m.textContent = 'جارٍ الحذف...';
      try {
        await ensureSb();
        const sess = (await sb.auth.getSession()).data.session;
        if (!sess) { m.style.color = '#ef6c6c'; m.textContent = 'الجلسة انتهت، سجّل دخول وجرّب تاني.'; return; }
        const r = await fetch(window.apiUrl ? window.apiUrl('/api/delete-account') : '/api/delete-account', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sess.access_token }, body: '{}' });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) { m.style.color = '#ef6c6c'; m.textContent = j.error || 'تعذر حذف الحساب دلوقتي. جرّب تاني بعد شوية.'; go.disabled = false; return; }
        try { await sb.auth.signOut(); } catch (e) {}
        user = null; try { localStorage.removeItem('userName'); } catch {}
        deleted = true; ui(); q('#delTxt').value = '';
        q('#delTxt').hidden = true; q('#delGo').hidden = true; q('#delOpen').hidden = true;
        q('#delNo').textContent = 'تمام'; q('#delNo').onclick = () => { deleted = false; ui(); };
        m.style.color = '#3fb950'; m.textContent = 'تم حذف حسابك وبياناتك من السيرفر. مفيش حاجة اتخزنت عنك.';
      } catch (e) { m.style.color = '#ef6c6c'; m.textContent = 'تعذر الاتصال. جرّب تاني.'; go.disabled = false; }
    };
    ui();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountRow); else mountRow();
  const msg = (t, bad) => { const m = $('#auMsg'); m.textContent = t; m.style.color = bad ? '#ef6c6c' : ''; };
  const arErr = e => {
    const m = String((e && e.message) || e || '');
    if (/Invalid login/i.test(m)) return 'البريد أو كلمة المرور غير صحيحة.';
    if (/already registered|already been registered/i.test(m)) return 'هذا البريد مسجّل بالفعل، جرّب «دخول».';
    // قبل فحص الضعف: رسالة «نفس القديمة» بتبدأ بـ New password should be فكانت بتتلقط غلط.
    if (/same.*password|different from the old/i.test(m)) return 'كلمة المرور الجديدة زي القديمة، اختار واحدة مختلفة.';
    if (/Password should be/i.test(m)) return 'كلمة المرور ضعيفة: ٦ أحرف على الأقل.';
    if (/valid email|invalid format|Unable to validate/i.test(m)) return 'البريد الإلكتروني غير صحيح.';
    if (/rate limit/i.test(m)) return 'محاولات كثيرة، جرّب بعد قليل.';
    if (/not enabled|provider is not/i.test(m)) return 'هذه الطريقة غير مفعّلة بعد.';
    if (/confirm/i.test(m)) return 'لازم تأكيد البريد أولًا.';
    if (/session missing|invalid.*token|expired/i.test(m)) return 'رابط الاستعادة منتهي أو غير صالح. اطلب رابط جديد من «نسيت كلمة المرور؟».';
    return 'حصل خطأ، جرّب تاني.';
  };
  // شاشة الدخول ليها ٣ أوضاع في نفس المودال: دخول، طلب رابط استعادة، وتعيين كلمة
  // مرور جديدة بعد الرجوع من الرابط. recoveryPending يعني المستخدم رجع من رابط
  // الاستعادة ولسه ما عيّنش كلمة مرور جديدة (جلسته مفتوحة بجلسة الاستعادة).
  let auView = 'login', recoveryPending = false;
  const showView = v => {
    auView = v;
    const login = v === 'login', forgot = v === 'forgot', rec = v === 'recovery';
    $('#auTitle').textContent = rec ? 'كلمة مرور جديدة' : forgot ? 'استعادة كلمة المرور' : 'تسجيل الدخول';
    $('#auGh').hidden = !login;
    const gg = $('#auGg'); if (gg) gg.hidden = !login;
    $('#auOr').hidden = !login;
    $('#auEmail').hidden = rec;
    $('#auPass').hidden = !login;
    $('#auRow').hidden = !login;
    $('#auForgot').hidden = !login;
    $('#auForgotRow').hidden = !forgot;
    $('#auNewPass').hidden = !rec;
    $('#auNewPass2').hidden = !rec;
    $('#auResetRow').hidden = !rec;
    $('#auHint').hidden = rec;
  };
  const openRecovery = () => {
    recoveryPending = true;
    showView('recovery');
    msg('اكتب كلمة مرور جديدة لحسابك.');
    modal.hidden = false;
    if (window.side) try { side(false); } catch {}
    setTimeout(() => { try { $('#auNewPass').focus(); } catch {} }, 50);
  };
  function ui() {
    if (user) {
      const nm = (user.user_metadata && (user.user_metadata.user_name || user.user_metadata.full_name)) || (user.email || '').split('@')[0];
      btn.textContent = '' + nm + ' · تسجيل الخروج';
      if (nm) localStorage.userName = nm;
    } else btn.textContent = 'تسجيل الدخول';
    if (accRow && accRow.isConnected) accRow.textContent = user ? '👤 حسابي: ' + ((user.email || '').split('@')[0]) : 'تسجيل الدخول';
    if (user && !probed) { probed = true; probeDelete(); }
    if (delBox && delBox.isConnected) delBox.hidden = !((user && canDelete) || deleted);
    if (window.renderGreeting) try { window.renderGreeting(); } catch {}
  }
  // Two-step logout: confirm() is blocked or auto-dismissed in some browsers and in automation,
  // which left a signed-in user with no way out. The first tap arms it, the second signs out.
  let armedAt = 0;
  btn.onclick = async () => {
    // رجع من رابط الاستعادة وقفل المودال قبل ما يعيّن كلمة مرور جديدة: الزرار
    // بيرجّعه لنفس الشاشة بدل ما يعرض الخروج (جلسته مفتوحة بجلسة الاستعادة).
    if (recoveryPending) { openRecovery(); return; }
    if (user) {
      if (Date.now() - armedAt > 5000) {
        armedAt = Date.now(); btn.textContent = '👤 تأكيد الخروج؟';
        setTimeout(() => { if (Date.now() - armedAt >= 4900) { armedAt = 0; ui(); } }, 5100);
        return;
      }
      armedAt = 0; btn.disabled = true; btn.textContent = '👤 بيسجّل الخروج…';
      try { await sb.auth.signOut(); } catch (e) {}
      user = null; try { localStorage.removeItem('userName'); } catch {}
      btn.disabled = false; ui(); msg('');
      return;
    }
    showView('login'); msg(''); modal.hidden = false; if (window.side) try { side(false); } catch {}
    // أول نقرة دخول بتحمّل مكتبة Supabase لو لسه ما اتحمّلتش في الخمول (111 كيلو مش لازم
    // تنزل مع أول رسم لزائر ممكن ما يسجّلش أصلاً). المودال بيفتح فورًا والتحميل في الخلفية.
    ensureSb().catch(() => {});
  };
  $('#auClose').onclick = () => modal.hidden = true;
  modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
  const creds = () => ({ email: $('#auEmail').value.trim(), password: $('#auPass').value });
  $('#auIn').onclick = async () => {
    const c = creds(); if (!c.email || !c.password) return msg('اكتب البريد وكلمة المرور.', 1);
    msg('جارٍ الدخول...');
    try { await ensureSb(); } catch (e) { return msg('تعذر تحميل تسجيل الدخول. اتأكد من النت وجرّب تاني.', 1); }
    const { error } = await sb.auth.signInWithPassword(c);
    if (error) msg(arErr(error), 1); else { modal.hidden = true; }
  };
  $('#auUp').onclick = async () => {
    const c = creds(); if (!c.email || !c.password) return msg('اكتب البريد وكلمة المرور.', 1);
    msg('جارٍ إنشاء الحساب...');
    try { await ensureSb(); } catch (e) { return msg('تعذر تحميل تسجيل الدخول. اتأكد من النت وجرّب تاني.', 1); }
    const { data, error } = await sb.auth.signUp(c);
    if (error) return msg(arErr(error), 1);
    if (data.session) modal.hidden = true; else msg('تم إنشاء الحساب. افتح رسالة التأكيد على بريدك ثم ادخل.');
  };
  $('#auForgot').onclick = () => {
    showView('forgot');
    msg('اكتب بريدك وهنبعتلك رابط تعيين كلمة مرور جديدة.');
    try { $('#auEmail').focus(); } catch {}
  };
  $('#auBack').onclick = () => { showView('login'); msg(''); };
  $('#auSendReset').onclick = async () => {
    const email = $('#auEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('اكتب بريد إلكتروني صحيح.', 1);
    const go = $('#auSendReset'); go.disabled = true; msg('جارٍ إرسال الرابط...');
    try {
      await ensureSb();
      // نفس عنوان الرجوع بتاع الدخول الاجتماعي (أصل الموقع) عشان يكون مسموحًا
      // أصلًا في إعدادات Redirect URLs عند Supabase.
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
      // رسالة موحدة سواء البريد مسجل أو لا: الشاشة ما تكشفش مين عنده حساب.
      // الاستثناء الوحيد حد المحاولات، وهو ما بيكشفش حاجة عن البريد نفسه.
      if (error && /rate limit/i.test(error.message || '')) msg('محاولات كثيرة، جرّب بعد قليل.', 1);
      else if (error) msg('تعذر إرسال الرابط دلوقتي، جرّب تاني.', 1);
      else msg('لو البريد مسجل هيوصلك رابط الاستعادة. افتح بريدك واضغط الرابط، ولو ما وصلش بص على الرسائل غير المرغوبة.');
    } catch (e) { msg('تعذر تحميل تسجيل الدخول. اتأكد من النت وجرّب تاني.', 1); }
    go.disabled = false;
  };
  $('#auResetGo').onclick = async () => {
    const p1 = $('#auNewPass').value, p2 = $('#auNewPass2').value;
    // نفس حد التسجيل الحالي: ٦ أحرف على الأقل.
    if (p1.length < 6) return msg('كلمة المرور ضعيفة: ٦ أحرف على الأقل.', 1);
    if (p1 !== p2) return msg('كلمتا المرور مش زي بعض، اكتبهما تاني.', 1);
    const go = $('#auResetGo'); go.disabled = true; msg('جارٍ حفظ كلمة المرور الجديدة...');
    try {
      await ensureSb();
      const { error } = await sb.auth.updateUser({ password: p1 });
      if (error) { msg(arErr(error), 1); go.disabled = false; return; }
      recoveryPending = false;
      $('#auNewPass').value = ''; $('#auNewPass2').value = ''; $('#auPass').value = '';
      // نشيل بقايا رابط الاستعادة من العنوان عشان تحديث الصفحة ما يعيدش الشاشة.
      try { history.replaceState(null, '', location.pathname); } catch {}
      msg('تم تعيين كلمة المرور الجديدة. إنت دلوقتي مسجل دخولك.');
      $('#auMsg').style.color = '#3fb950';
      setTimeout(() => { modal.hidden = true; showView('login'); msg(''); }, 1600);
    } catch (e) { msg('تعذر الاتصال. جرّب تاني.', 1); }
    go.disabled = false;
  };
  // Enter بيكمّل الخطوة الحالية بدل ما يبقى زرار ميت في حقل البريد/كلمة المرور.
  $('#auEmail').addEventListener('keydown', e => { if (e.key === 'Enter' && auView === 'forgot') $('#auSendReset').click(); });
  $('#auNewPass2').addEventListener('keydown', e => { if (e.key === 'Enter') $('#auResetGo').click(); });
  $('#auGh').onclick = async () => {
    try { await ensureSb(); } catch (e) { return msg('تعذر تحميل تسجيل الدخول. اتأكد من النت وجرّب تاني.', 1); }
    sb.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: location.origin + '/' } });
  };
  if (GOOGLE_ON) $('#auGg').onclick = async () => {
    // A disabled provider or a blocked popup used to leave the button looking dead: say what happened.
    // Google asks for email and password whenever its own session is missing, which is normal inside
    // an installed app (standalone): that webview does not share the browser's Google login. Say so up
    // front, so Google's own sign-in page is not mistaken for the app's email form.
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    msg(standalone ? 'هنتحول لجوجل. لو طلب منك الإيميل والباسورد ده طبيعي: التطبيق المثبّت مش بيشارك جلسة جوجل. سجّل دخولك وهترجع هنا تلقائيًا.' : 'جارٍ التحويل إلى Google...');
    try {
      await ensureSb();
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
      if (error) msg('تعذر فتح تسجيل الدخول بجوجل: ' + (error.message || 'جرب تاني.'), 1);
    } catch (e) { msg('تعذر فتح تسجيل الدخول بجوجل. جرب تاني.', 1); }
  };

  const strip = (k, v) => (typeof v === 'string' && v.startsWith('data:') && v.length > 4000) ? '' : v;
  // A second tab (or a second device) used to write its own list over the stored one, so a chat
  // created elsewhere disappeared: measured 2026-12-07, a guest chat vanished from Supabase minutes
  // after it was saved because a stale tab pushed its older list. Deletions are remembered so the
  // merge below cannot bring a deleted chat back.
  const delIds = () => { try { const v = JSON.parse(localStorage.chatsDel || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  window.markChatDeleted = ids => { try { const s = new Set(delIds()); [].concat(ids).forEach(i => { if (i != null) s.add(String(i)); }); localStorage.chatsDel = JSON.stringify([...s].slice(-200)); } catch {} };

  // «تراجع» عن حذف محادثة: لازم تتشال كمان من قايمة المحذوفات، وإلا المزامنة بتحذفها تاني.
  window.unmarkChatDeleted = id => { try { const s = new Set(delIds()); s.delete(String(id)); localStorage.chatsDel = JSON.stringify([...s]); } catch {} };  window.markChatsCleared = () => { try { localStorage.chatsClearedAt = String(Date.now()); localStorage.chatsDel = '[]'; } catch {} };
  const goneFilter = list => {
    const gone = new Set(delIds()); const clearedAt = Number(localStorage.chatsClearedAt || 0);
    return (list || []).filter(c => c && c.id != null && !gone.has(String(c.id)) && Number(c.id) > clearedAt);
  };
  // قراءة صف المستخدم من السيرفر بتتشارك بين pull و push: الاتنين كانوا بيقروا نفس الصف في
  // نفس اللحظة وقت الفتح (المقاس: قراءتين user_data بـ٩٩٧ و٨٢٦ مللي). الطلب الجاري بيتشارك،
  // وبعد ما يخلص بشوية بيتصفّر فالقراءة الجاية بتبقى جديدة.
  let readInflight = null;
  function readRow() {
    if (readInflight) return readInflight;
    readInflight = (async () => {
      try { return await sb.from('user_data').select('chats,memory').eq('user_id', user.id).maybeSingle(); }
      finally { setTimeout(() => { readInflight = null; }, 80); }
    })();
    return readInflight;
  }
  // push بياخد الصف اللي pull قراه للتوّ (لو موجود) بدل ما يقراه تاني: قراءتين لنفس الصف
  // في نفس الثانية كانوا أبطأ حاجة في الفتح.
  async function push(pre) {
    if (!user || pulling) return;
    try {
      // The local list can still hold a chat this device deleted (a stale tab keeps it in memory),
      // so drop the remembered deletions from both sides before merging.
      // المحادثة المؤقتة وعد التطبيق إنها «مش بتتحفظ» — وكانت بتتزامن على الحساب مع باقي
      // المحادثات (تقرير QA). بتتشال من الرفع زي ما هي متشالة من الحفظ المحلي.
      let chatsJ = goneFilter(JSON.parse(JSON.stringify(chats.filter(c => c && !c.temp).slice(0, 150), strip)));
      let mem = []; try { mem = JSON.parse(localStorage.mem || '[]'); } catch {}
      try {
        const cur = (pre !== undefined) ? pre : (await readRow()).data;
        if (cur && Array.isArray(cur.chats)) {
          const byId = new Map();
          for (const c of goneFilter(cur.chats)) byId.set(String(c.id), c);
          for (const c of chatsJ) {
            const k = String(c.id), prev = byId.get(k);
            if (!prev || (c.msgs || []).length >= (prev.msgs || []).length) byId.set(k, c);
          }
          chatsJ = [...byId.values()].sort((a, b) => b.id - a.id).slice(0, 150);
          const srvMem = Array.isArray(cur.memory) ? cur.memory : [];
          mem = srvMem.concat(mem.filter(x => !srvMem.includes(x))).slice(0, 20);
        }
      } catch (e) { console.warn('sync merge', (e && e.message) || e); }
      let error = null;
      for (let i = 0; i < 2; i++) {
        const r = await sb.from('user_data').upsert({ user_id: user.id, chats: chatsJ, memory: mem, updated_at: new Date().toISOString() });
        error = r.error;
        if (!error) break;
        await new Promise(res => setTimeout(res, 700));
      }
      if (error) { console.warn('sync push', error.message); syncWarn(); }
      else { window.__syncWarnAt = 0; }
    } catch (e) { console.warn('sync push', e); syncWarn(); }
  }
  // لو الحفظ على الحساب فشل، الإعدادات بتفضل تقول إن المحادثات على حسابك ومحدش بيقول للمستخدم.
  // تنبيه واحد كل ٥ دقايق بالكتير، وبيتصفّر أول ما الحفظ ينجح.
  function syncWarn() {
    try {
      if (window.__syncWarnAt && Date.now() - window.__syncWarnAt < 300000) return;
      window.__syncWarnAt = Date.now();
      if (window.toastLite) window.toastLite('مش قادر أحفظ محادثاتك على حسابك دلوقتي — اللي على الجهاز موجود، بس نزّل نسخة لو هتقفل المتصفح.');
    } catch (e) {}
  }
  window.syncPush = () => { if (!user) return; clearTimeout(timer); timer = setTimeout(push, 1200); };
  async function pull() {
    pulling = true;
    try {
      const { data, error } = await readRow();
      if (error) { console.warn('sync pull', error.message); return; }
      // Keep empty chats in the merge: dropping them made a brand-new chat (or the one being
      // started) disappear and the view jump to another conversation.
      const local = goneFilter(chats.filter(c => c && Array.isArray(c.msgs)));
      let rc = goneFilter((data && data.chats) || []), rm = (data && data.memory) || [];
      // Merge per chat instead of letting the server copy win blindly: a device that was offline
      // can hold a longer version of the same chat, and the old merge threw it away.
      const byId = new Map();
      for (const c of rc) byId.set(String(c.id), c);
      for (const c of local) {
        const k = String(c.id);
        const prev = byId.get(k);
        if (!prev) { byId.set(k, c); continue; }
        const pn = (prev.msgs || []).length, ln = (c.msgs || []).length;
        // Images are stripped before upload (a data URL would blow the row size), so on equal
        // length the local copy can be the only one that still has them.
        const imgs = x => (x.msgs || []).filter(m => m && m.img).length;
        if (ln > pn || (ln === pn && imgs(c) > imgs(prev))) byId.set(k, c);
      }
      let merged = [...byId.values()].sort((a, b) => b.id - a.id).slice(0, 150);
      // Signing out and back in used to stack a blank "محادثة جديدة" every time (each side kept
      // pushing its own empty chat), so the drawer grew a row per session. Keep at most one.
      const empties = merged.filter(c => !((c.msgs || []).length));
      if (empties.length > 1) {
        const keepEmpty = empties.find(c => String(c.id) === String(localStorage.curId || '')) || empties[0];
        merged = merged.filter(c => (c.msgs || []).length || c === keepEmpty);
      }
      let lm = []; try { lm = JSON.parse(localStorage.mem || '[]'); } catch {}
      const mm = rm.concat(lm.filter(x => !rm.includes(x))).slice(0, 20);
      // السقف ١٥٠ بيخص اللي بيترفع على الحساب، مش اللي بيفضل على الجهاز: تسجيل الدخول
      // ما يمسحش محادثة محلية موجودة قبل ما تتأكد إنها على السيرفر.
      const onDevice = local.filter(c => !merged.some(m => String(m.id) === String(c.id)));
      chats = merged.concat(onDevice).sort((a, b) => b.id - a.id);
      localStorage.mem = JSON.stringify(mm);
      // Land on the newest chat that has something in it: opening the app on a blank sheet right
      // after signing in read as "my history is gone" even though it was in the drawer.
      const filled = chats.filter(c => (c.msgs || []).length);
      const keep = filled.find(c => String(c.id) === String(localStorage.curId || ''));
      if (keep) cur = keep; else if (filled.length) cur = filled[0]; else if (!chats.length) newChat(); else cur = chats[0];
      save(); render();
    } finally { pulling = false; }
    push(data);
  }
  // Everything this device keeps about the person who was signed in. A second account on the same
  // browser used to inherit the first account's chats, memory and agent task history, because the
  // local copy was merged into whatever account signed in next.
  function wipeLocal() {
    try {
      // كان بيمسح ٨ مفاتيح بس: صور المكتبة، الاستخدام، سجل الحاسبة، تاريخ بحث الويب، آخر محادثة،
      // والمفضلة كانت بتفضل لليوزر اللي بعدك على نفس الجهاز (تقرير QA — تسريب بين الحسابات).
      ['chats', 'mem', 'userName', 'curId', 'chatsDel', 'chatsClearedAt', 'agentTasks', 'projLast',
       'libImgs', 'usage', 'calcHist', 'webResearchHist', 'lastChat', 'allFavs', 'localNote', 'dataOwner',
       'mansati_gh_repo'].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
      try { Object.keys(localStorage).forEach(k => { if (/^(t60_|draft_)/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
      localStorage.mem = '[]';
    } catch (e) {}
    try { window.dispatchEvent(new Event('instinct:wipe')); } catch (e) {}
  }
  function reset() { chats = []; wipeLocal(); newChat(); render(); }
  function boot() {
    if (!window.supabase) return;
    sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
    window.sbClient = sb;
    // Header helper for API calls: the server reads the Supabase access token to key the
    // daily usage counter to this account (guests are counted by IP instead).
    window.authHdr = async () => { try { const { data } = await sb.auth.getSession(); const t = data && data.session && data.session.access_token; return t ? { Authorization: 'Bearer ' + t } : {}; } catch { return {}; } };
    sb.auth.onAuthStateChange((ev, session) => {
      const was = user; user = session ? session.user : null; ui();
      // الرجوع من رابط الاستعادة (PKCE: كود في الرابط بيتبدل بجلسة استعادة):
      // نفتح شاشة تعيين كلمة مرور جديدة بدل ما المستخدم يلاقي نفسه داخل وخلاص.
      if (ev === 'PASSWORD_RECOVERY') openRecovery();
      // أي شاشة بتحتاج تعرف إن حالة الدخول اتغيرت بتسمع الحدث ده. شاشة «مشاريعي» كانت بتترسم
      // مرة واحدة عند الفتح، فلو سجّل الدخول من جوّاها بتفضل شايفة حالة الزائر لحد الريفريش.
      try { window.dispatchEvent(new Event('instinct:auth')); } catch (e) {}
      if (user && (!was || was.id !== user.id)) {
        // Whose data is on this device? If it belongs to another account, drop it before merging:
        // a different person signing in must never see the previous account's history.
        let owner = '';
        try { owner = localStorage.dataOwner || ''; } catch (e) {}
        if (owner && owner !== user.id) {
          chats = []; wipeLocal();
          // مشاريع المحرر للضيف كانت بتفضل في localStorage بعد ما حساب تاني يسجّل دخول،
          // وpushLocal في studio.js بيرفعها على الحساب الجديد — يعني مشاريع شخص تروح لحساب شخص تاني.
          try { localStorage.removeItem('stProj'); } catch (e) {}
        }
        try { localStorage.dataOwner = user.id; } catch (e) {}
        setTimeout(pull, 0);
      }
      if (!user && was && ev === 'SIGNED_OUT') reset();
    });
  }
  // Load the SDK from our own domain first: a CDN hiccup at page load used to disable sign-in for
  // the whole session with no retry (measured 2026-12-06 in a real browser: the CDN was reachable
  // seconds later, but the page had already given up). The CDN stays as a fallback.
  const load = (src, ok, fail) => {
    const s = document.createElement('script'); s.src = src;
    s.onload = ok; s.onerror = fail; document.head.append(s);
  };
  const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  // مكتبة Supabase (~111 كيلو) مبقتش تنزل مع أول رسم: بتنزل فورًا بس لو فيه جلسة محفوظة
  // أو رجوع من OAuth (كود في الرابط) عشان استعادة الجلسة ما تتأخرش، وغير كده في الخمول
  // أو أول نقرة على زرار الدخول. وعد واحد مشترك: أي حد ينادي ensureSb بيستنى نفس التحميل.
  // بنبص على أسماء مفاتيح localStorage بس، مش قيمها: مفتاح الجلسة شكله sb-...-auth-token.
  const hasSavedSession = () => {
    try {
      if (/[?&#](code|access_token|error|error_description)=/.test(location.search + location.hash)) return true;
      if (/[#&?]type=recovery\b/.test(location.search + location.hash)) return true;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /^sb-.+-auth-token$/.test(k)) return true;
      }
    } catch (e) {}
    return false;
  };
  let sbPromise = null;
  function ensureSb() {
    if (sb) return Promise.resolve(sb);
    if (sbPromise) return sbPromise;
    const attempt = src => new Promise((res, rej) => load(src, () => window.supabase ? res() : rej(new Error(src)), rej));
    sbPromise = attempt('vendor/supabase.js?v=2.45.4')
      .catch(() => attempt(CDN))
      .then(() => { boot(); if (!sb) throw new Error('sb'); return sb; })
      .catch(e => {
        // فشل التحميل مش بيقفل الدخول لآخر الجلسة زي زمان: بنصفّر الوعد عشان النقرة
        // الجاية تعيد المحاولة، والزرار بيفضل شغال وبيقول إن الدخول غير متاح دلوقتي.
        sbPromise = null;
        if (!user) {
          btn.textContent = '👤 الدخول غير متاح الآن';
          if (accRow) accRow.textContent = '👤 الدخول غير متاح دلوقتي';
        }
        throw e;
      });
    return sbPromise;
  }
  // authHdr موجودة من قبل ما المكتبة تنزل: لو فيه جلسة محفوظة بنستنى التحميل عشان أول
  // رسالة تتحسب على الحساب مش كضيف، ولو مفيش جلسة بنرجع فاضي من غير ما نحمّل حاجة.
  // boot() بيستبدلها بنسخته بعد التحميل، ونفس النتيجة.
  window.authHdr = async () => {
    if (!sb && !hasSavedSession()) return {};
    try {
      await ensureSb();
      const { data } = await sb.auth.getSession();
      const t = data && data.session && data.session.access_token;
      return t ? { Authorization: 'Bearer ' + t } : {};
    } catch (e) { return {}; }
  };
  // رجوع من رابط في البريد: رابط الاستعادة بصيغة type=recovery بيفتح شاشة كلمة
  // المرور الجديدة فورًا (المكتبة بتكمل الجلسة وتبعت PASSWORD_RECOVERY كمان)،
  // والرابط المنتهي/المستخدم قبل كده بيرجع بخطأ في العنوان فنقوله يطلب رابط جديد
  // بدل ما يلاقي الصفحة ساكتة. بننضف العنوان عشان التحديث ما يعيدش الرسالة.
  try {
    const urlParams = new URLSearchParams((location.hash || '').replace(/^#/, '') + '&' + (location.search || '').replace(/^\?/, ''));
    if (urlParams.get('type') === 'recovery') openRecovery();
    else if (urlParams.get('error') || urlParams.get('error_code')) {
      showView('login');
      msg('الرابط منتهي أو غير صالح. لو كنت بتستعيد كلمة المرور، اطلب رابط جديد من «نسيت كلمة المرور؟».', 1);
      modal.hidden = false;
      try { history.replaceState(null, '', location.pathname); } catch {}
    }
  } catch (e) {}
  if (hasSavedSession()) ensureSb().catch(() => {});
  else if (window.requestIdleCallback) requestIdleCallback(() => ensureSb().catch(() => {}), { timeout: 4000 });
  else setTimeout(() => ensureSb().catch(() => {}), 2500);
})();
