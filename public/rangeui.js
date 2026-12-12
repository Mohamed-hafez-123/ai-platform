// The browser's default slider is a bright blue OS control on a dark page. One rule set covers
// every range input in every tool, old and new: platform track, purple handle.
(function () {
  const css = [
    // touch-action:pan-y — السحب الأفقي على المقبض يوصل للسلايدر نفسه بدل ما المتصفح
    // يخطف الحركة لسكرول الصفحة ويلغي السحبة في نصها، والسكرول الرأسي يفضل شغال.
    'input[type="range"]{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:8px;touch-action:pan-y;',
    'outline:none;margin:10px 0;accent-color:#a78bfa;background:linear-gradient(90deg,#7c3aed,#a78bfa);',
    'box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}',
    'input[type="range"]::-webkit-slider-runnable-track{height:6px;border-radius:8px;background:transparent}',
    'input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-6px;',
    'border-radius:50%;border:1px solid rgba(255,255,255,.4);cursor:pointer;',
    'background:radial-gradient(circle at 35% 30%,#ddd6fe,#7c3aed 72%);box-shadow:0 2px 10px rgba(124,58,237,.6)}',
    'input[type="range"]::-moz-range-track{height:6px;border-radius:8px;background:linear-gradient(90deg,#7c3aed,#a78bfa)}',
    'input[type="range"]::-moz-range-thumb{width:18px;height:18px;border-radius:50%;border:1px solid rgba(255,255,255,.4);',
    'background:#a78bfa;cursor:pointer;box-shadow:0 2px 10px rgba(124,58,237,.6)}',
    'input[type="range"]:focus{box-shadow:0 0 0 3px rgba(139,92,246,.28)}'
  ].join('');
  const put = function () {
    if (document.getElementById('rangeStyle')) return;
    const s = document.createElement('style');
    s.id = 'rangeStyle';
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  put();
})();
