// TEST MIRROR ONLY: fake /api responses so the agent UI can be checked without using quota.
(function () {
  const real = window.fetch.bind(window);
  const fail = /[?&]mock=fail/.test(location.search);
  const j = (o, code) => Promise.resolve(new Response(JSON.stringify(o), { status: code || 200, headers: { 'Content-Type': 'application/json' } }));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.fetch = async function (u, o) {
    const url = String(u);
    if (!/\/api\//.test(url)) return real(u, o);
    let b = {}; try { b = JSON.parse((o && o.body) || '{}'); } catch {}
    await wait(800);
    if (url.includes('/api/agent')) {
      if (b.action === 'plan') return j({ ok: true, summary: 'خطة تجريبية: بحث ثم تحليل ثم تقرير.', steps: [
        { title: 'البحث عن معلومات', tool: 'search', input: 'الطاقة الشمسية' },
        { title: 'تحليل وتلخيص النتائج', tool: 'analyze', input: 'قارن المزايا والعيوب' },
        { title: 'كتابة التقرير النهائي', tool: 'report', input: '' }],
        external: ['نص البحث يُرسل إلى ويكيبيديا', 'النصوص تُرسل إلى نموذج الذكاء الاصطناعي'],
        unsupported: ['إرسال بريد إلكتروني'], fallback: false, llmRequests: 4 });
      if (b.action === 'step') {
        const t = (b.step || {}).tool;
        if (fail && t === 'analyze') return j({ ok: false, error: 'الخدمة مشغولة دلوقتي. جرب إعادة المحاولة بعد دقيقة.' });
        if (t === 'search') return j({ ok: true, output: '- الطاقة الشمسية: مصدر طاقة متجدد يعتمد على ضوء الشمس.', sources: [{ title: 'الطاقة الشمسية - ويكيبيديا', url: 'https://ar.wikipedia.org/wiki/الطاقة_الشمسية' }] });
        if (t === 'report') return j({ ok: true, output: '## ملخص\nتقرير تجريبي للمعاينة فقط [1].\n\n## التفاصيل\n- ميزة أولى\n- ميزة ثانية\n\n## ما تم تنفيذه فعليًا\nتم البحث والتحليل، وكتابة التقرير.', sources: [{ title: 'الطاقة الشمسية - ويكيبيديا', url: 'https://ar.wikipedia.org/wiki/الطاقة_الشمسية' }] });
        return j({ ok: true, output: 'تحليل تجريبي: ثلاث مزايا وثلاث عيوب.', sources: [] });
      }
    }
    if (url.includes('/api/extract')) return j({ ok: true, text: 'نص تجريبي من الملف.' });
    if (url.includes('/api/chat')) return j({ ok: true, reply: 'رد تجريبي (معاينة).' });
    return j({ ok: false, error: 'mock: مسار غير مغطى' });
  };
  addEventListener('DOMContentLoaded', () => {
    const d = document.createElement('div');
    d.textContent = 'نسخة معاينة للاختبار — الردود تجريبية وليست من الخادم';
    d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#ffb020;color:#111;font:600 13px Tahoma,sans-serif;text-align:center;padding:6px;direction:rtl';
    document.body.prepend(d);
  });
})();
