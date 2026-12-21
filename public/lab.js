// Nexora Lab — صفحات المختبر فوق محرر الأكواد.
// المرجع: نسخة محمد nexora_lab.html. الـCSS اللي تحت هو نفس CSS المرجع بعد عزله تحت .lx،
// والتوكنز هي توكنز المرجع بالحرف: txt #eef0ff، mut #9aa1c7، line #262a52، accent #ffd343،
// panel #101228، panel2 #151736. الاستثناء الوحيد اللي محمد طلبه: خلفية الصفحات #03040a
// (درجة الدكن اللي وافق عليها) — الباقي مفيش فيه اجتهاد.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const fmt = (n) => String(n == null ? 0 : n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const CSS = `
.lx *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.lx{
 --bg:#070812;--bg2:#0b0d1f;--panel:#101228;--panel2:#151736;--line:#262a52;--line2:#33386b;
 --txt:#eef0ff;--mut:#9aa1c7;--mut2:#6d74a3;--accent:#ffd343;--accent2:#4b8bbe;--green:#22c55e;
 --code-bg:#0a0c1d;--kw:#c792ea;--str:#a5e075;--num:#f78c6c;--fn:#82aaff;--type:#ffcb6b;--com:#5f6a9a;--prop:#7fdbca;--pun:#8b93c4;
 --fs:13.5px;--lh:1.65;
}
.lx[data-theme="midnight"]{--bg:#05070d;--bg2:#080b14;--panel:#0b0f1c;--panel2:#0f1526;--line:#1c2742;--code-bg:#070a13;--kw:#7dd3fc;--str:#86efac;--fn:#f0abfc;--type:#fde68a}
.lx[data-theme="dracula"]{--bg:#16121f;--bg2:#1d1729;--panel:#241c33;--panel2:#2c2240;--line:#3d2f57;--code-bg:#1a1426;--kw:#ff79c6;--str:#f1fa8c;--num:#bd93f9;--fn:#50fa7b;--type:#8be9fd;--com:#6272a4}
.lx[data-theme="monokai"]{--bg:#171812;--bg2:#1e1f1a;--panel:#26271f;--panel2:#2f3026;--line:#414233;--code-bg:#1c1d17;--kw:#f92672;--str:#e6db74;--num:#ae81ff;--fn:#a6e22e;--type:#66d9ef;--com:#75715e}
.lx[data-theme="aurora"]{--bg:#04141a;--bg2:#06202a;--panel:#082a36;--panel2:#0a3544;--line:#11495c;--code-bg:#05202a;--kw:#5eead4;--str:#bef264;--num:#fda4af;--fn:#7dd3fc;--type:#fde68a;--com:#4b7a8a}
.lx, .lx{height:100%}
.lx{margin:0;font-family:Cairo,system-ui,sans-serif;background:
 radial-gradient(900px 500px at 85% -10%,color-mix(in srgb,var(--accent) 16%,transparent),transparent 60%),
 radial-gradient(800px 600px at 0% 110%,color-mix(in srgb,var(--accent2) 18%,transparent),transparent 60%),
 linear-gradient(160deg,var(--bg2),var(--bg));
 color:var(--txt);display:flex;flex-direction:column;height:100dvh;overflow:hidden;
 padding-bottom:max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px));transition:background .5s}
.lx button{font-family:inherit;cursor:pointer;color:inherit;background:none;border:0;min-height:36px}
.lx input, .lx textarea, .lx select{font-family:inherit}
.lx ::-webkit-scrollbar{width:8px;height:8px}
.lx ::-webkit-scrollbar-thumb{background:var(--line2);border-radius:99px}
.lx ::-webkit-scrollbar-track{background:transparent}
.lx .topbar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line);
 background:linear-gradient(90deg,color-mix(in srgb,var(--panel) 88%,transparent),color-mix(in srgb,var(--accent) 7%,var(--panel)));backdrop-filter:blur(14px);z-index:30}
.lx .logo{display:flex;align-items:center;gap:9px;min-width:0}
.lx .logoMark{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;font-family:"JetBrains Mono",monospace;font-weight:700;font-size:15px;color:#0b0d1f;
 background:linear-gradient(135deg,var(--accent),var(--accent2));box-shadow:0 0 22px color-mix(in srgb,var(--accent) 55%,transparent);transition:all .5s}
.lx .logoTxt{line-height:1.15;min-width:0}
.lx .logoTxt b{font-size:15px;font-weight:900;letter-spacing:.2px;white-space:nowrap}
.lx .logoTxt b span{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
.lx .logoTxt small{display:block;color:var(--mut);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lx .saveState{display:flex;align-items:center;gap:5px;color:var(--mut);font-size:11px;white-space:nowrap}
.lx .saveState i{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green);flex:none}
.lx .saveState.saving i{background:#f59e0b;box-shadow:0 0 8px #f59e0b}
.lx .spacer{flex:1}
.lx .iconBtn{width:40px;height:40px;flex:none;border-radius:11px;display:grid;place-items:center;border:1px solid var(--line);background:color-mix(in srgb,var(--panel2) 80%,transparent);font-size:16px;transition:.2s}
.lx .iconBtn:hover{border-color:var(--accent);transform:translateY(-1px)}
.lx .cmdBtn{display:flex;align-items:center;gap:7px;border:1px solid var(--line);background:color-mix(in srgb,var(--panel2) 80%,transparent);border-radius:11px;padding:0 12px;height:40px;color:var(--mut);font-size:12.5px;font-weight:700}
.lx .cmdBtn kbd{font-family:"JetBrains Mono",monospace;font-size:10px;border:1px solid var(--line2);border-bottom-width:2px;border-radius:5px;padding:1px 5px;color:var(--txt)}
.lx .runBtn{display:flex;align-items:center;gap:7px;height:42px;padding:0 20px;border-radius:12px;font-weight:900;font-size:15px;color:#04150a;
 background:linear-gradient(135deg,#4ade80,#16a34a);box-shadow:0 4px 24px rgba(34,197,94,.45),inset 0 1px 0 rgba(255,255,255,.5);transition:.2s}
.lx .runBtn:hover{transform:translateY(-1px);box-shadow:0 8px 30px rgba(34,197,94,.6)}
.lx .runBtn:active{transform:scale(.97)}
.lx .runBtn.running{background:linear-gradient(135deg,#fbbf24,#d97706);color:#1a0e00}
.lx .spin{width:15px;height:15px;border:2.5px solid rgba(0,0,0,.25);border-top-color:#04150a;border-radius:50%;animation:sp .7s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
.lx .langStrip{display:flex;gap:7px;padding:9px 10px 4px;overflow-x:auto;scrollbar-width:none;flex:none}
.lx .langStrip::-webkit-scrollbar{display:none}
.lx .langPill{flex:none;display:flex;align-items:center;gap:8px;padding:7px 14px 7px 10px;border-radius:99px;border:1px solid var(--line);
 background:color-mix(in srgb,var(--panel) 75%,transparent);font-weight:800;font-size:13px;color:var(--mut);transition:.25s;min-height:40px}
.lx .langPill .badge{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;font-family:"JetBrains Mono",monospace;font-size:11px;font-weight:700;color:#0b0d1f;background:var(--c)}
.lx .langPill small{font-size:10px;color:var(--mut2);font-weight:600}
.lx .langPill:hover{color:var(--txt);transform:translateY(-1px)}
.lx .langPill.on{color:var(--txt);border-color:var(--c);background:linear-gradient(135deg,color-mix(in srgb,var(--c) 22%,var(--panel)),var(--panel));
 box-shadow:0 0 18px color-mix(in srgb,var(--c) 40%,transparent)}
.lx .projMeta{display:flex;gap:6px;align-items:center;padding:5px 12px 8px;color:var(--mut);font-size:11.5px;flex-wrap:wrap}
.lx .projMeta b{color:var(--txt)}
.lx .chip{border:1px solid var(--line);border-radius:99px;padding:2px 10px;background:color-mix(in srgb,var(--panel) 70%,transparent);font-size:11px}
.lx .chip b{color:var(--accent)}
.lx .work{flex:1;min-height:0;display:flex;position:relative}
.lx .rail{width:54px;flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;border-inline-end:1px solid var(--line);
 background:color-mix(in srgb,var(--panel) 65%,transparent);backdrop-filter:blur(10px);z-index:20}
.lx .railBtn{width:46px;min-height:48px;border-radius:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--mut);font-size:17px;position:relative;transition:.2s}
.lx .railBtn small{font-size:8px;font-weight:700;white-space:nowrap}
.lx .runBtn{white-space:nowrap}
.lx .railBtn:hover{color:var(--txt);background:var(--panel2)}
.lx .railBtn.on{color:var(--txt);background:linear-gradient(160deg,color-mix(in srgb,var(--accent) 26%,var(--panel2)),var(--panel2));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 55%,transparent)}
.lx .railBtn.on::before{content:"";position:absolute;inset-inline-start:-4px;top:20%;height:60%;width:3px;border-radius:99px;background:var(--accent);box-shadow:0 0 10px var(--accent)}
.lx .railBtn .dot{position:absolute;top:5px;inset-inline-end:7px;background:#ef4444;color:#fff;font-size:9px;font-weight:800;border-radius:99px;padding:0 5px;line-height:15px}
.lx .panel{position:absolute;top:0;bottom:0;inset-inline-start:54px;width:min(330px,calc(100vw - 54px));z-index:25;
 background:linear-gradient(180deg,color-mix(in srgb,var(--panel2) 96%,transparent),color-mix(in srgb,var(--panel) 97%,transparent));
 border-inline-end:1px solid var(--line2);backdrop-filter:blur(18px);display:flex;flex-direction:column;
 transform:translateX(110%);transition:transform .32s cubic-bezier(.32,.9,.3,1);box-shadow:-18px 0 50px rgba(0,0,0,.5);visibility:hidden}
.lx .panel.open{transform:translateX(0);visibility:visible}
@media(min-width:980px){.lx .panel{position:relative;inset-inline-start:auto;width:0;overflow:hidden;transform:none;box-shadow:none;transition:width .3s}
.lx .panel.open{width:310px}
.lx .panelInner{width:310px}}
.lx .panelInner{display:flex;flex-direction:column;min-height:0;flex:1}
.lx .panelHead{display:flex;align-items:center;gap:8px;padding:13px 14px 9px;border-bottom:1px solid var(--line)}
.lx .panelHead b{font-size:15px;font-weight:900}
.lx .panelHead small{color:var(--mut);font-size:11px;display:block}
.lx .panelBody{flex:1;overflow-y:auto;padding:12px 12px 20px;min-height:0}
.lx .panelX{margin-inline-start:auto}
.lx .statsGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px}
.lx .stat{background:color-mix(in srgb,var(--panel) 80%,transparent);border:1px solid var(--line);border-radius:13px;padding:9px 6px;text-align:center}
.lx .stat b{display:block;font-size:16px;font-family:"JetBrains Mono",monospace;color:var(--accent)}
.lx .stat small{color:var(--mut);font-size:10px;font-weight:700}
.lx .treeDir{color:var(--mut);font-size:12px;font-weight:800;padding:7px 6px 3px;display:flex;gap:6px;align-items:center}
.lx .fileRow{display:flex;align-items:center;gap:8px;width:100%;text-align:start;padding:8px 9px;border-radius:10px;font-size:13px;color:var(--mut);transition:.15s;min-height:40px}
.lx .fileRow:hover{background:var(--panel2);color:var(--txt)}
.lx .fileRow.on{background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 18%,transparent),transparent);color:var(--txt);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 40%,transparent)}
.lx .fileRow .fi{width:24px;height:24px;flex:none;border-radius:7px;display:grid;place-items:center;font-family:"JetBrains Mono",monospace;font-size:9px;font-weight:700;color:#0b0d1f}
.lx .fileRow .fname{font-family:"JetBrains Mono",monospace;font-size:12.5px;direction:ltr;unicode-bidi:embed}
.lx .fileRow .flines{margin-inline-start:auto;font-size:10.5px;color:var(--mut2);font-family:"JetBrains Mono",monospace}
.lx .fileRow .dirty{width:7px;height:7px;border-radius:50%;background:var(--accent);flex:none}
.lx .searchBox{width:100%;background:var(--bg2);border:1px solid var(--line2);border-radius:11px;color:var(--txt);padding:10px 12px;font-size:13.5px;outline:none;min-height:42px}
.lx .searchBox:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent)}
.lx .resRow{display:block;width:100%;text-align:start;padding:8px 10px;border-radius:10px;border:1px solid var(--line);margin-top:7px;background:color-mix(in srgb,var(--panel) 70%,transparent)}
.lx .resRow:hover{border-color:var(--accent)}
.lx .resRow .rf{font-family:"JetBrains Mono",monospace;font-size:11px;color:var(--accent);direction:ltr;text-align:left}
.lx .resRow .rc{font-family:"JetBrains Mono",monospace;font-size:11.5px;color:var(--mut);direction:ltr;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lx .card{border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:10px;background:color-mix(in srgb,var(--panel) 72%,transparent)}
.lx .card h4{margin:0 0 6px;font-size:13.5px;font-weight:900}
.lx .card p{margin:0;color:var(--mut);font-size:12.5px;line-height:1.75}
.lx .btn{display:inline-flex;align-items:center;gap:6px;border-radius:10px;padding:8px 14px;font-weight:800;font-size:12.5px;border:1px solid var(--line2);background:var(--panel2);transition:.2s;min-height:38px}
.lx .btn:hover{border-color:var(--accent);transform:translateY(-1px)}
.lx .btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#0b0d1f;border:0}
.lx .btn.green{background:linear-gradient(135deg,#4ade80,#16a34a);color:#04150a;border:0}
.lx .btn.sm{padding:5px 11px;min-height:34px;font-size:12px}
.lx .gitRow{display:flex;align-items:center;gap:8px;padding:8px 4px;border-bottom:1px dashed var(--line);font-size:12.5px}
.lx .gitRow .gf{font-family:"JetBrains Mono",monospace;direction:ltr;font-size:12px}
.lx .plus{color:#4ade80;font-family:"JetBrains Mono",monospace;font-size:11px}
.lx .minus{color:#f87171;font-family:"JetBrains Mono",monospace;font-size:11px}
.lx .tagM{color:#fbbf24;font-weight:900;font-family:"JetBrains Mono",monospace}
.lx .tagA{color:#4ade80;font-weight:900;font-family:"JetBrains Mono",monospace}
.lx .tagU{color:#60a5fa;font-weight:900;font-family:"JetBrains Mono",monospace}
.lx .pkgRow{display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px dashed var(--line)}
.lx .pkgRow b{font-family:"JetBrains Mono",monospace;font-size:13px;direction:ltr}
.lx .pkgRow small{display:block;color:var(--mut);font-size:11px}
.lx .themeGrid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.lx .themeCard{border:1px solid var(--line);border-radius:13px;padding:10px;text-align:start;transition:.2s;background:var(--panel)}
.lx .themeCard.on{border-color:var(--accent);box-shadow:0 0 14px color-mix(in srgb,var(--accent) 35%,transparent)}
.lx .themeCard .sw{display:flex;gap:4px;margin-bottom:7px}
.lx .themeCard .sw i{width:18px;height:18px;border-radius:6px}
.lx .themeCard b{font-size:12.5px}
.lx .setRow{display:flex;align-items:center;gap:10px;padding:11px 2px;border-bottom:1px dashed var(--line);font-size:13px;font-weight:700}
.lx .setRow small{display:block;color:var(--mut);font-weight:600;font-size:11px}
.lx .switch{margin-inline-start:auto;width:48px;height:28px;flex:none;border-radius:99px;background:var(--line2);position:relative;transition:.25s;min-height:28px}
.lx .switch::after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.25s}
.lx .switch.on{background:var(--green)}
.lx .switch.on::after{transform:translateX(-20px)}
.lx input[type=range]{accent-color:var(--accent);width:130px;height:36px}
.lx .aiMsg{border-radius:13px;padding:10px 12px;margin-bottom:9px;font-size:12.5px;line-height:1.8}
.lx .aiMsg.bot{background:linear-gradient(160deg,color-mix(in srgb,var(--accent) 13%,var(--panel)),var(--panel));border:1px solid color-mix(in srgb,var(--accent) 35%,transparent)}
.lx .aiMsg.me{background:var(--panel2);border:1px solid var(--line)}
.lx .aiMsg code{font-family:"JetBrains Mono",monospace;background:rgba(0,0,0,.35);padding:1px 6px;border-radius:5px;font-size:11.5px;direction:ltr;unicode-bidi:embed}
.lx .envRow{display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px dashed var(--line);font-family:"JetBrains Mono",monospace;font-size:12px;direction:ltr}
.lx .envRow .k{color:var(--prop)}
.lx .envRow .v{color:var(--mut);margin-left:auto}
.lx .edCol{flex:1;min-width:0;display:flex;flex-direction:column;background:var(--code-bg)}
.lx .tabs{display:flex;gap:2px;padding:6px 8px 0;overflow-x:auto;scrollbar-width:none;flex:none;background:color-mix(in srgb,var(--panel) 55%,transparent)}
.lx .tabs::-webkit-scrollbar{display:none}
.lx .tab{flex:none;display:flex;align-items:center;gap:7px;padding:8px 13px;border-radius:11px 11px 0 0;font-family:"JetBrains Mono",monospace;font-size:12px;color:var(--mut);
 border:1px solid transparent;border-bottom:0;direction:ltr;min-height:38px;transition:.2s;position:relative}
.lx .tab:hover{color:var(--txt)}
.lx .tab.on{background:var(--code-bg);color:var(--txt);border-color:var(--line)}
.lx .tab.on::before{content:"";position:absolute;top:0;left:12px;right:12px;height:2.5px;border-radius:99px;background:linear-gradient(90deg,var(--accent),var(--accent2));box-shadow:0 0 10px var(--accent)}
.lx .tab .fi{width:19px;height:19px;border-radius:5px;display:grid;place-items:center;font-size:8px;font-weight:700;color:#0b0d1f}
.lx .tab .x{opacity:.55;font-size:13px;padding:2px 3px;border-radius:5px}
.lx .tab .x:hover{opacity:1;background:var(--panel2)}
.lx .crumb{display:flex;align-items:center;gap:6px;padding:5px 12px;border-bottom:1px solid var(--line);color:var(--mut);font-size:11.5px;flex:none;overflow-x:auto;scrollbar-width:none;white-space:nowrap}
.lx .crumb::-webkit-scrollbar{display:none}
.lx .crumb .path{direction:ltr;font-family:"JetBrains Mono",monospace;font-size:11.5px}
.lx .crumb b{color:var(--txt)}
.lx .crumb .sym{color:var(--type);font-family:"JetBrains Mono",monospace;direction:ltr}
.lx .bulb{width:34px;height:34px;flex:none;border-radius:9px;display:grid;place-items:center;font-size:15px;border:1px solid color-mix(in srgb,#fbbf24 50%,transparent);
 background:color-mix(in srgb,#fbbf24 13%,transparent);animation:glow 2.4s ease-in-out infinite}
@keyframes glow{0%,100%{box-shadow:0 0 4px rgba(251,191,36,.25)}50%{box-shadow:0 0 15px rgba(251,191,36,.65)}}
.lx .editorWrap{flex:1;min-height:0;position:relative}
.lx .edScroll{position:absolute;inset:0;overflow:auto;direction:ltr}
.lx .edInner{display:flex;min-width:max-content;min-height:100%;position:relative}
.lx .gutter{flex:none;padding:14px 0;text-align:right;font-family:"JetBrains Mono",monospace;font-size:var(--fs);line-height:var(--lh);
 color:var(--mut2);user-select:none;border-right:1px solid var(--line);background:color-mix(in srgb,var(--panel) 40%,transparent);position:sticky;left:0;z-index:3}
.lx .gLine{display:flex;align-items:center;justify-content:flex-end;gap:2px;padding:0 8px 0 4px;height:calc(var(--fs)*var(--lh))}
.lx .gLine.cur{color:var(--accent);font-weight:700}
.lx .foldBtn{width:16px;height:20px;min-height:20px;display:grid;place-items:center;font-size:9px;color:var(--mut);border-radius:4px;flex:none}
.lx .foldBtn:hover{color:var(--accent);background:var(--panel2)}
.lx .foldBtn.none{visibility:hidden}
.lx .codeWrap{position:relative;flex:1;
 background-image:repeating-linear-gradient(90deg,transparent 0,transparent calc(4ch - 1px),color-mix(in srgb,var(--line) 45%,transparent) calc(4ch - 1px),color-mix(in srgb,var(--line) 45%,transparent) 4ch);
 background-position:18px 0}
.lx .curLine{position:absolute;left:0;right:0;background:color-mix(in srgb,var(--accent) 8%,transparent);border-top:1px solid color-mix(in srgb,var(--accent) 22%,transparent);border-bottom:1px solid color-mix(in srgb,var(--accent) 22%,transparent);pointer-events:none;z-index:0}
.lx pre.hl, .lx textarea.ta{margin:0;padding:14px 70px 60px 18px;font-family:"JetBrains Mono",monospace;font-size:var(--fs);line-height:var(--lh);white-space:pre;tab-size:4;letter-spacing:0}
.lx pre.hl{position:relative;z-index:1;pointer-events:none;color:var(--txt);min-height:100%}
.lx textarea.ta{position:absolute;inset:0;width:100%;height:100%;z-index:2;background:transparent;border:0;outline:none;resize:none;overflow:hidden;
 color:transparent;caret-color:var(--accent)}
.lx textarea.ta::selection{background:color-mix(in srgb,var(--accent) 32%,transparent)}
.lx .tok-kw{color:var(--kw);font-weight:600}
.lx .tok-str{color:var(--str)}
.lx .tok-num{color:var(--num)}
.lx .tok-fn{color:var(--fn)}
.lx .tok-type{color:var(--type)}
.lx .tok-com{color:var(--com);font-style:italic}
.lx .tok-prop{color:var(--prop)}
.lx .tok-pun{color:var(--pun)}
.lx .foldView{padding:14px 70px 60px 18px;font-family:"JetBrains Mono",monospace;font-size:var(--fs);line-height:var(--lh);white-space:pre;color:var(--txt)}
.lx .foldChip{display:inline-block;background:color-mix(in srgb,var(--accent) 18%,transparent);border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);
 color:var(--accent);border-radius:6px;padding:0 8px;font-size:11px;cursor:pointer;min-height:22px;font-family:"JetBrains Mono",monospace}
.lx .minimap{position:absolute;top:0;right:0;bottom:0;width:52px;z-index:5;padding:12px 7px;overflow:hidden;cursor:pointer;
 background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--code-bg) 82%,transparent) 30%);border-left:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.lx .minimap i{display:block;height:3px;border-radius:2px;margin-bottom:2.4px;opacity:.75}
.lx .intelli{position:absolute;z-index:8;top:12px;left:64px;width:min(280px,72vw);border-radius:13px;overflow:hidden;
 background:color-mix(in srgb,var(--panel2) 96%,transparent);border:1px solid var(--line2);backdrop-filter:blur(16px);
 box-shadow:0 18px 50px rgba(0,0,0,.55);display:none;direction:ltr}
.lx .intelli.show{display:block;animation:pop .18s ease}
@keyframes pop{from{opacity:0;transform:translateY(-5px)}to{opacity:1}}
.lx .intelli h5{margin:0;padding:8px 12px;font-size:10.5px;color:var(--mut);border-bottom:1px solid var(--line);font-family:Cairo}
.lx .intelli button{display:flex;gap:9px;align-items:center;width:100%;text-align:left;padding:8px 12px;font-family:"JetBrains Mono",monospace;font-size:12px;color:var(--txt);min-height:38px}
.lx .intelli button:hover{background:color-mix(in srgb,var(--accent) 16%,transparent)}
.lx .intelli .kind{width:20px;height:20px;border-radius:6px;display:grid;place-items:center;font-size:10px;font-weight:700;color:#0b0d1f;flex:none}
.lx .intelli small{color:var(--mut);margin-left:auto;font-size:10px}
.lx .symBar{flex:none;display:flex;gap:5px;padding:7px 9px;overflow-x:auto;scrollbar-width:none;border-top:1px solid var(--line);
 background:color-mix(in srgb,var(--panel) 80%,transparent);direction:ltr}
.lx .symBar::-webkit-scrollbar{display:none}
.lx .sym{flex:none;min-width:42px;height:38px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);
 font-family:"JetBrains Mono",monospace;font-size:14px;font-weight:700;transition:.15s}
.lx .sym:hover{border-color:var(--accent);color:var(--accent)}
.lx .sym:active{transform:scale(.93)}
.lx .sym.wide{font-size:11px;color:var(--mut)}
.lx .bottom{flex:none;border-top:1px solid var(--line2);background:color-mix(in srgb,var(--panel) 88%,transparent);display:flex;flex-direction:column;height:196px;transition:height .3s}
.lx .bottom.closed{height:42px}
.lx .bottomTabs{display:flex;align-items:center;gap:2px;padding:4px 8px;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none;flex:none}
.lx .bottomTabs::-webkit-scrollbar{display:none}
.lx .bTab{flex:none;padding:7px 13px;border-radius:9px;font-size:12.5px;font-weight:800;color:var(--mut);min-height:36px;position:relative}
.lx .bTab.on{color:var(--txt);background:var(--panel2)}
.lx .bTab.on::after{content:"";position:absolute;bottom:2px;inset-inline:14px;height:2.5px;border-radius:99px;background:var(--accent)}
.lx .bTab .cnt{background:#ef4444;color:#fff;border-radius:99px;font-size:10px;padding:0 6px;margin-inline-start:4px}
.lx .bTab .cnt.warn{background:#d97706}
.lx .bottomBody{flex:1;overflow-y:auto;padding:10px 14px 16px;min-height:0;font-family:"JetBrains Mono",monospace;font-size:12.5px;line-height:1.75;direction:ltr;text-align:left}
.lx .bottomBody .dim{color:var(--mut2)}
.lx .bottomBody .ok{color:#4ade80}
.lx .bottomBody .err{color:#f87171}
.lx .bottomBody .warn{color:#fbbf24}
.lx .bottomBody .acc{color:var(--accent)}
.lx .bottomBody .cyn{color:#67e8f9}
.lx .bottomBody .pnk{color:#f0abfc}
.lx .termLine{display:flex;gap:7px;align-items:center}
.lx .termLine input{flex:1;background:transparent;border:0;outline:none;color:var(--txt);font-family:"JetBrains Mono",monospace;font-size:12.5px;min-height:36px}
.lx .probRow{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;padding:8px 9px;border-radius:10px;min-height:40px}
.lx .probRow:hover{background:var(--panel2)}
.lx .probRow .loc{color:var(--mut2);font-size:11px;margin-left:auto;flex:none}
.lx .status{flex:none;display:flex;align-items:center;gap:13px;padding:5px 12px;font-size:11px;color:#0b0d1f;font-weight:800;
 background:linear-gradient(90deg,var(--accent),var(--accent2));overflow-x:auto;scrollbar-width:none;white-space:nowrap;transition:background .5s}
.lx .status::-webkit-scrollbar{display:none}
.lx .status span{display:flex;align-items:center;gap:4px;flex:none}
.lx .status .mono{font-family:"JetBrains Mono",monospace;font-weight:700}
.lx .overlay{position:fixed;inset:0;z-index:60;background:rgba(3,4,12,.66);backdrop-filter:blur(6px);display:none;align-items:flex-start;justify-content:center;padding:9vh 14px 14px}
.lx .overlay.show{display:flex}
.lx .palette{width:min(560px,100%);border-radius:18px;overflow:hidden;background:color-mix(in srgb,var(--panel2) 97%,transparent);
 border:1px solid var(--line2);box-shadow:0 30px 80px rgba(0,0,0,.65),0 0 40px color-mix(in srgb,var(--accent) 18%,transparent);animation:pop .2s ease}
.lx .palette input{width:100%;background:transparent;border:0;border-bottom:1px solid var(--line);color:var(--txt);padding:16px 18px;font-size:16px;outline:none;min-height:54px}
.lx .palList{max-height:52vh;overflow-y:auto;padding:7px}
.lx .palItem{display:flex;align-items:center;gap:11px;width:100%;text-align:start;padding:11px 12px;border-radius:11px;font-size:13.5px;font-weight:700;min-height:46px}
.lx .palItem:hover, .lx .palItem.sel{background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 18%,transparent),transparent)}
.lx .palItem small{color:var(--mut);margin-inline-start:auto;font-size:11px}
.lx .palItem .pi{width:30px;height:30px;flex:none;border-radius:9px;display:grid;place-items:center;background:var(--panel);border:1px solid var(--line);font-size:14px}
.lx .toast{position:fixed;bottom:calc(140px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));inset-inline:0;margin:auto;width:max-content;max-width:92vw;z-index:70;
 background:linear-gradient(135deg,var(--panel2),var(--panel));border:1px solid color-mix(in srgb,var(--accent) 55%,transparent);color:var(--txt);
 border-radius:13px;padding:11px 18px;font-size:13px;font-weight:800;box-shadow:0 16px 44px rgba(0,0,0,.55);opacity:0;transform:translateY(12px);pointer-events:none;transition:.3s;text-align:center}
.lx .toast.show{opacity:1;transform:none}
@media(max-width:640px){.lx .cmdBtn span, .lx .cmdBtn kbd, .lx .saveState{display:none}
.lx .logoTxt small{display:none}
.lx .logoTxt b{font-size:13px}
.lx .logoMark{width:34px;height:34px}
.lx .runBtn{padding:0 13px;font-size:13.5px;height:40px}
.lx .iconBtn{width:37px;height:37px}
.lx .cmdBtn{padding:0 10px;height:37px}
.lx .topbar{gap:6px;padding:7px 8px}
.lx .bottom{height:172px}
.lx .bottom.closed{height:42px}
.lx .minimap{width:26px;padding:12px 3px;opacity:.82}
.lx pre.hl, .lx textarea.ta, .lx .foldView{padding-right:38px}
.lx .crumb .sym{display:none}
.lx .rail{width:50px}
.lx .panel{inset-inline-start:50px;width:min(320px,calc(100vw - 50px))}}
@media(prefers-reduced-motion:reduce){.lx *{animation:none!important;transition:none!important}}
.lx #pages{flex:1;min-height:0;position:relative}
.lx .page{position:absolute;inset:0;display:none}
.lx .page.active{display:block;animation:pageIn .38s cubic-bezier(.3,.9,.3,1)}
@keyframes pageIn{from{opacity:0;transform:translateY(14px) scale(.995)}to{opacity:1;transform:none}}
.lx .scrollPage{overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch}
.lx .pageInner{max-width:1120px;margin:0 auto;padding:20px 16px 34px}
.lx .editorPage.active{display:flex;flex-direction:column}
.lx .langStrip{display:none!important}
.lx .backBtn{display:flex;align-items:center;gap:6px;flex:none;height:40px;padding:0 13px;border-radius:11px;border:1px solid var(--line);
 background:color-mix(in srgb,var(--panel2) 85%,transparent);font-weight:900;font-size:13px;transition:.2s}
.lx .backBtn:hover{border-color:var(--accent);transform:translateX(2px)}
.lx .bottomNav{flex:none;display:flex;gap:4px;padding:7px 10px calc(7px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));
 border-top:1px solid var(--line2);background:color-mix(in srgb,var(--panel) 92%,transparent);backdrop-filter:blur(18px);z-index:40}
.lx .bottomNav button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:54px;border-radius:15px;
 color:var(--mut);font-size:11.5px;font-weight:900;transition:.22s;position:relative}
.lx .bottomNav button .navIco{font-size:19px;line-height:1;font-family:"JetBrains Mono",monospace;font-weight:700}
.lx .bottomNav button:hover{color:var(--txt)}
.lx .bottomNav button.on{color:var(--txt);background:linear-gradient(160deg,color-mix(in srgb,var(--accent) 30%,var(--panel2)),var(--panel2));
 box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 55%,transparent),0 0 18px color-mix(in srgb,var(--accent) 22%,transparent)}
.lx .bottomNav button.on::after{content:"";position:absolute;bottom:4px;width:22px;height:3px;border-radius:99px;background:var(--accent);box-shadow:0 0 9px var(--accent)}
.lx .pageHead{margin:4px 2px 18px}
.lx .pageHead .kicker{color:var(--accent);font-weight:900;font-size:12.5px;letter-spacing:.2px}
.lx .pageHead h1{margin:3px 0 5px;font-size:clamp(25px,5.4vw,38px);font-weight:900;line-height:1.25}
.lx .pageHead p{margin:0;color:var(--mut);font-size:14px;line-height:1.85;max-width:640px}
.lx .hero{position:relative;overflow:hidden;border:1px solid color-mix(in srgb,var(--accent) 42%,var(--line));border-radius:26px;
 padding:26px 22px;margin-bottom:16px;background:
 radial-gradient(520px 300px at 88% -20%,color-mix(in srgb,var(--accent) 34%,transparent),transparent 62%),
 radial-gradient(460px 320px at 0% 115%,color-mix(in srgb,var(--accent2) 30%,transparent),transparent 62%),
 linear-gradient(150deg,color-mix(in srgb,var(--panel2) 92%,transparent),color-mix(in srgb,var(--panel) 94%,transparent));
 box-shadow:0 24px 60px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.07)}
.lx .hero::after{content:"</>";position:absolute;inset-inline-end:14px;bottom:-26px;font-family:"JetBrains Mono",monospace;
 font-size:118px;font-weight:700;color:color-mix(in srgb,var(--accent) 13%,transparent);pointer-events:none;line-height:1}
.lx .hero .hello{font-size:clamp(27px,6vw,42px);font-weight:900;line-height:1.3;margin:0 0 8px;position:relative;z-index:1}
.lx .hero .hello span{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
.lx .hero p{margin:0 0 18px;color:var(--mut);font-size:14.5px;line-height:1.95;max-width:620px;position:relative;z-index:1}
.lx .hero p b{color:var(--txt)}
.lx .heroActions{display:flex;gap:9px;flex-wrap:wrap;position:relative;z-index:1}
.lx .bigBtn{display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:0 22px;border-radius:15px;font-weight:900;font-size:15px;transition:.2s}
.lx .bigBtn.primary{color:#0b0d1f;background:linear-gradient(135deg,var(--accent),var(--accent2));
 box-shadow:0 10px 30px color-mix(in srgb,var(--accent) 42%,transparent)}
.lx .bigBtn.ghost{border:1px solid var(--line2);background:color-mix(in srgb,var(--panel2) 78%,transparent);color:var(--txt)}
.lx .bigBtn:hover{transform:translateY(-2px)}
.lx .bigBtn:active{transform:scale(.97)}
.lx .statRow{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px}
.lx .bigStat{border:1px solid var(--line);border-radius:19px;padding:15px 10px;text-align:center;
 background:linear-gradient(165deg,color-mix(in srgb,var(--panel2) 88%,transparent),color-mix(in srgb,var(--panel) 92%,transparent))}
.lx .bigStat b{display:block;font-family:"JetBrains Mono",monospace;font-size:clamp(20px,4.6vw,29px);color:var(--accent);line-height:1.2}
.lx .bigStat small{color:var(--mut);font-weight:800;font-size:11.5px}
.lx .secTitle{display:flex;align-items:center;gap:9px;margin:22px 2px 12px}
.lx .secTitle h2{margin:0;font-size:19px;font-weight:900}
.lx .secTitle p{margin:0;color:var(--mut);font-size:12px}
.lx .secTitle .more{margin-inline-start:auto;color:var(--accent);font-weight:900;font-size:13px;min-height:38px;padding:0 8px}
.lx .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(255px,1fr));gap:12px}
.lx .grid2{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px}
.lx .appCard{position:relative;overflow:hidden;text-align:start;border:1px solid var(--line);border-radius:21px;padding:17px;width:100%;
 background:linear-gradient(160deg,color-mix(in srgb,var(--panel2) 90%,transparent),color-mix(in srgb,var(--panel) 94%,transparent));transition:.22s}
.lx .appCard:hover{transform:translateY(-3px);border-color:color-mix(in srgb,var(--c,var(--accent)) 65%,var(--line));
 box-shadow:0 18px 42px rgba(0,0,0,.36),0 0 24px color-mix(in srgb,var(--c,var(--accent)) 18%,transparent)}
.lx .appCard::before{content:"";position:absolute;top:0;inset-inline:0;height:3.5px;
 background:linear-gradient(90deg,var(--c,var(--accent)),var(--c2,var(--accent2)))}
.lx .cardTop{display:flex;align-items:flex-start;gap:12px;margin-bottom:10px}
.lx .langBadge{width:54px;height:54px;flex:none;border-radius:16px;display:grid;place-items:center;color:#0b0d1f;
 font-family:"JetBrains Mono",monospace;font-weight:700;font-size:18px;background:linear-gradient(135deg,var(--c),var(--c2));
 box-shadow:0 8px 24px color-mix(in srgb,var(--c) 48%,transparent)}
.lx .appCard h3{margin:2px 0 3px;font-size:17px;font-weight:900;line-height:1.45}
.lx .appCard .sub{color:var(--mut);font-size:12px;line-height:1.7}
.lx .appCard .desc{color:var(--mut);font-size:13px;line-height:1.85;margin:0 0 13px;min-height:44px}
.lx .metaRow{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.lx .metaChip{border:1px solid var(--line);border-radius:99px;padding:3px 10px;font-size:11px;color:var(--mut);
 background:color-mix(in srgb,var(--bg2) 62%,transparent);font-weight:700}
.lx .metaChip b{color:var(--txt);font-family:"JetBrains Mono",monospace}
.lx .statusOk{color:#4ade80!important}
.lx .statusWork{color:#fbbf24!important}
.lx .cardActions{display:flex;gap:7px;margin-top:14px;align-items:center}
.lx .openBtn{flex:1;min-height:44px;border-radius:13px;font-weight:900;font-size:14px;color:#0b0d1f;
 background:linear-gradient(135deg,var(--c,var(--accent)),var(--c2,var(--accent2)));transition:.2s}
.lx .openBtn:hover{filter:brightness(1.08)}
.lx .miniBtn{width:44px;height:44px;flex:none;border-radius:13px;border:1px solid var(--line2);display:grid;place-items:center;
 font-size:16px;background:color-mix(in srgb,var(--panel2) 80%,transparent);transition:.2s;color:var(--mut)}
.lx .miniBtn:hover{border-color:var(--accent);color:var(--txt)}
.lx .miniBtn.fav{color:#fbbf24;border-color:color-mix(in srgb,#fbbf24 55%,transparent);background:color-mix(in srgb,#fbbf24 13%,transparent)}
.lx .miniBtn.danger{width:auto;padding:0 12px;font-size:12px;font-weight:900;color:#f87171;border-color:color-mix(in srgb,#f87171 55%,transparent)}
.lx .continueCard{display:flex;gap:15px;align-items:center;border:1px solid color-mix(in srgb,var(--c) 48%,var(--line));border-radius:23px;padding:18px;
 background:radial-gradient(420px 220px at 90% -30%,color-mix(in srgb,var(--c) 30%,transparent),transparent 60%),
 linear-gradient(150deg,var(--panel2),var(--panel));width:100%;text-align:start;transition:.22s}
.lx .continueCard:hover{transform:translateY(-2px);box-shadow:0 20px 46px rgba(0,0,0,.38)}
.lx .continueCard h3{margin:0 0 4px;font-size:19px;font-weight:900}
.lx .continueCard p{margin:0;color:var(--mut);font-size:12.5px;line-height:1.8}
.lx .continueGo{margin-inline-start:auto;flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-size:20px;color:#0b0d1f;
 background:linear-gradient(135deg,var(--c),var(--c2));box-shadow:0 10px 28px color-mix(in srgb,var(--c) 50%,transparent)}
.lx .quickRow{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.lx .quickBtn{border:1px solid var(--line);border-radius:19px;padding:15px 8px;text-align:center;font-weight:900;font-size:13px;
 background:linear-gradient(165deg,color-mix(in srgb,var(--panel2) 88%,transparent),color-mix(in srgb,var(--panel) 92%,transparent));transition:.2s;min-height:86px}
.lx .quickBtn .qi{display:block;font-size:23px;margin-bottom:6px;font-family:"JetBrains Mono",monospace;color:var(--accent)}
.lx .quickBtn:hover{transform:translateY(-3px);border-color:var(--accent)}
.lx .recentRow{display:flex;align-items:center;gap:12px;width:100%;text-align:start;padding:12px 14px;border:1px solid var(--line);
 border-radius:17px;margin-bottom:9px;background:color-mix(in srgb,var(--panel) 82%,transparent);transition:.2s;min-height:66px}
.lx .recentRow:hover{border-color:color-mix(in srgb,var(--c) 60%,var(--line));transform:translateX(-3px)}
.lx .recentRow .langBadge{width:42px;height:42px;border-radius:13px;font-size:14px}
.lx .recentRow b{display:block;font-size:14.5px}
.lx .recentRow small{color:var(--mut);font-size:11.5px}
.lx .recentRow .go{margin-inline-start:auto;color:var(--accent);font-size:18px;font-weight:900}
.lx .toolbar{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:12px}
.lx .toolbar .searchBox{flex:1;min-width:190px}
.lx .sortSel{background:var(--bg2);border:1px solid var(--line2);border-radius:11px;color:var(--txt);padding:0 12px;min-height:44px;font-weight:800;font-size:13px}
.lx .filterChips{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:16px}
.lx .fChip{border:1px solid var(--line);border-radius:99px;padding:8px 15px;font-weight:900;font-size:12.5px;color:var(--mut);
 background:color-mix(in srgb,var(--panel) 78%,transparent);min-height:40px;transition:.2s}
.lx .fChip:hover{color:var(--txt)}
.lx .fChip.on{color:#0b0d1f;background:linear-gradient(135deg,var(--c,var(--accent)),var(--c2,var(--accent2)));border-color:transparent}
.lx .emptyState{text-align:center;padding:48px 20px;border:1.5px dashed var(--line2);border-radius:23px;color:var(--mut);line-height:1.95}
.lx .emptyState .big{font-size:42px;display:block;margin-bottom:8px;font-family:"JetBrains Mono",monospace;color:var(--accent)}
.lx .catRow{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:16px}
.lx .tplIco{width:54px;height:54px;flex:none;border-radius:16px;display:grid;place-items:center;font-size:24px;color:#0b0d1f;
 background:linear-gradient(135deg,var(--c),var(--c2));box-shadow:0 8px 24px color-mix(in srgb,var(--c) 45%,transparent)}
.lx .profileCard{display:flex;gap:16px;align-items:center;border:1px solid color-mix(in srgb,var(--accent) 45%,var(--line));border-radius:25px;padding:21px;
 background:radial-gradient(460px 240px at 88% -30%,color-mix(in srgb,var(--accent) 32%,transparent),transparent 60%),
 linear-gradient(150deg,var(--panel2),var(--panel));margin-bottom:16px;flex-wrap:wrap}
.lx .avatar{width:76px;height:76px;flex:none;border-radius:24px;display:grid;place-items:center;font-size:34px;font-weight:900;color:#0b0d1f;
 background:linear-gradient(135deg,var(--accent),var(--accent2));box-shadow:0 14px 36px color-mix(in srgb,var(--accent) 48%,transparent)}
.lx .profileCard h2{margin:0 0 4px;font-size:24px;font-weight:900}
.lx .profileCard p{margin:0;color:var(--mut);font-size:13px;line-height:1.85}
.lx .setCard{border:1px solid var(--line);border-radius:21px;padding:18px;margin-bottom:13px;
 background:linear-gradient(160deg,color-mix(in srgb,var(--panel2) 88%,transparent),color-mix(in srgb,var(--panel) 94%,transparent))}
.lx .setCard h3{margin:0 0 5px;font-size:16.5px;font-weight:900}
.lx .setCard>p{margin:0 0 14px;color:var(--mut);font-size:12.5px;line-height:1.8}
.lx .accentRow{display:flex;gap:9px;flex-wrap:wrap}
.lx .accentDot{width:52px;height:52px;border-radius:16px;border:2px solid transparent;transition:.2s;position:relative}
.lx .accentDot.on{border-color:#fff;transform:scale(1.07);box-shadow:0 10px 26px rgba(0,0,0,.4)}
.lx .fontPreview{border:1px solid var(--line);border-radius:14px;background:var(--code-bg);padding:14px 16px;margin-top:12px;
 font-family:"JetBrains Mono",monospace;font-size:var(--fs);line-height:1.7;direction:ltr;text-align:left;overflow-x:auto;white-space:pre}
.lx .resultHero{text-align:center;border:1px solid color-mix(in srgb,#22c55e 48%,var(--line));border-radius:27px;padding:30px 20px 24px;margin-bottom:15px;
 background:radial-gradient(520px 300px at 50% -30%,rgba(34,197,94,.30),transparent 62%),
 linear-gradient(160deg,var(--panel2),var(--panel));box-shadow:0 24px 60px rgba(0,0,0,.38)}
.lx .resultHero.running{border-color:color-mix(in srgb,#f59e0b 55%,var(--line));
 background:radial-gradient(520px 300px at 50% -30%,rgba(245,158,11,.28),transparent 62%),linear-gradient(160deg,var(--panel2),var(--panel))}
.lx .resultBadge{width:86px;height:86px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;font-size:42px;font-weight:900;color:#04150a;
 background:linear-gradient(135deg,#4ade80,#16a34a);box-shadow:0 0 0 10px rgba(34,197,94,.14),0 16px 42px rgba(34,197,94,.45);animation:resultPop .5s cubic-bezier(.3,1.4,.4,1)}
.lx .resultHero.running .resultBadge{background:linear-gradient(135deg,#fbbf24,#d97706);color:#1a0e00;box-shadow:0 0 0 10px rgba(245,158,11,.14),0 16px 42px rgba(245,158,11,.4)}
.lx .resultBadge .spin{width:36px;height:36px;border-width:4px}
@keyframes resultPop{from{transform:scale(.5);opacity:0}to{transform:scale(1);opacity:1}}
.lx .resultHero h1{margin:0 0 6px;font-size:clamp(24px,5.6vw,34px);font-weight:900}
.lx .resultHero p{margin:0;color:var(--mut);font-size:13.5px;line-height:1.9}
.lx .progressTrack{height:9px;border-radius:99px;background:var(--line);overflow:hidden;margin:18px auto 4px;max-width:460px}
.lx .progressFill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#22c55e);transition:width .35s ease;box-shadow:0 0 14px rgba(34,197,94,.6)}
.lx .runStage{font-weight:900;font-size:14.5px;margin-top:12px;color:var(--txt)}
.lx .runMeta{color:var(--mut);font-size:12px;line-height:1.9;margin-top:3px}
.lx .pyChipBtn{cursor:pointer;font-family:inherit;font-weight:800;color:var(--mut)}
.lx .pyChipBtn:hover{border-color:var(--accent);color:var(--txt)}
.lx .projMeta.pyShow{display:flex!important;padding:5px 12px 7px}
.lx .resultGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:15px}
.lx .termCard{border:1px solid var(--line2);border-radius:21px;overflow:hidden;margin-bottom:15px;background:var(--code-bg)}
.lx .termHead{display:flex;align-items:center;gap:8px;padding:11px 15px;border-bottom:1px solid var(--line);
 background:color-mix(in srgb,var(--panel2) 88%,transparent);font-size:12.5px;font-weight:900}
.lx .termHead .dot3{display:flex;gap:6px}
.lx .termHead .dot3 i{width:11px;height:11px;border-radius:50%}
.lx .termOut{white-space:pre-wrap;word-break:break-word;padding:16px 17px;font-family:"JetBrains Mono",monospace;font-size:12.8px;line-height:1.85;direction:ltr;text-align:left;
 overflow-x:auto;white-space:pre-wrap;word-break:break-word;max-height:52vh;overflow-y:auto}
.lx .termOut .ok{color:#4ade80}
.lx .termOut .acc{color:var(--accent)}
.lx .termOut .cyn{color:#67e8f9}
.lx .termOut .err{color:#f87171}
.lx .termOut .warn{color:#fbbf24}
.lx .barsCard{border:1px solid var(--line);border-radius:21px;padding:18px;margin-bottom:15px;
 background:linear-gradient(160deg,color-mix(in srgb,var(--panel2) 88%,transparent),color-mix(in srgb,var(--panel) 94%,transparent))}
.lx .barsCard h3{margin:0 0 15px;font-size:16px;font-weight:900}
.lx .barRow{display:grid;grid-template-columns:118px 1fr 62px;gap:11px;align-items:center;margin-bottom:12px;font-size:12.5px;font-weight:800}
.lx .barTrack{height:13px;border-radius:99px;background:var(--line);overflow:hidden}
.lx .barFill{height:100%;border-radius:99px;background:linear-gradient(90deg,var(--accent2),var(--accent));transition:width .9s cubic-bezier(.3,.9,.3,1)}
.lx .barRow output{font-family:"JetBrains Mono",monospace;color:var(--accent);text-align:end}
.lx .resultActions{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
.lx .resultActions .bigBtn{justify-content:center;padding:0 10px;font-size:13.5px;min-height:52px}
.lx .modalOverlay{position:fixed;inset:0;z-index:65;background:rgba(3,4,12,.72);backdrop-filter:blur(7px);display:none;align-items:flex-end;justify-content:center}
.lx .modalOverlay.show{display:flex}
.lx .modal{width:min(640px,100%);max-height:92dvh;overflow-y:auto;border-radius:27px 27px 0 0;border:1px solid var(--line2);border-bottom:0;
 background:linear-gradient(170deg,var(--panel2),var(--panel));padding:22px 20px calc(20px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));
 animation:sheetUp .34s cubic-bezier(.3,.9,.3,1);box-shadow:0 -24px 70px rgba(0,0,0,.6)}
@keyframes sheetUp{from{transform:translateY(60px);opacity:0}to{transform:none;opacity:1}}
.lx .modal h2{margin:0 0 5px;font-size:23px;font-weight:900}
.lx .modal .modalSub{margin:0 0 18px;color:var(--mut);font-size:13px;line-height:1.85}
.lx .fieldLabel{display:block;font-weight:900;font-size:13.5px;margin:17px 2px 9px}
.lx .pickGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px}
.lx .pickBtn{display:flex;align-items:center;gap:9px;border:1px solid var(--line);border-radius:15px;padding:11px 12px;font-weight:900;font-size:13px;
 background:color-mix(in srgb,var(--panel) 82%,transparent);transition:.18s;min-height:52px;text-align:start}
.lx .pickBtn .badge{width:30px;height:30px;flex:none;border-radius:9px;display:grid;place-items:center;color:#0b0d1f;
 font-family:"JetBrains Mono",monospace;font-size:11px;font-weight:700;background:var(--c)}
.lx .pickBtn small{display:block;color:var(--mut);font-size:10.5px;font-weight:700}
.lx .pickBtn.on{border-color:var(--c,var(--accent));background:linear-gradient(140deg,color-mix(in srgb,var(--c,var(--accent)) 24%,var(--panel2)),var(--panel2));
 box-shadow:0 0 16px color-mix(in srgb,var(--c,var(--accent)) 32%,transparent)}
.lx .modalActions{display:flex;gap:9px;margin-top:23px}
.lx .modalActions .bigBtn{flex:1;justify-content:center}
@media(min-width:760px){.lx .modalOverlay{align-items:center;padding:20px}
.lx .modal{border-radius:27px;border-bottom:1px solid var(--line2)}
.lx .pageInner{padding:28px 24px 42px}}
@media(max-width:640px){.lx .statRow{grid-template-columns:repeat(2,1fr)}
.lx .quickRow{grid-template-columns:repeat(2,1fr)}
.lx .resultGrid{grid-template-columns:repeat(2,1fr)}
.lx .resultActions{grid-template-columns:repeat(2,1fr)}
.lx .grid, .lx .grid2{grid-template-columns:1fr}
.lx .barRow{grid-template-columns:92px 1fr 54px}
.lx .backBtn{padding:0 10px}
.lx .backBtn .backTxt{display:none}
.lx .hero{padding:22px 18px}
.lx .continueCard{padding:15px}
.lx .logoMark{display:none}
.lx #copyBtn, .lx #dlBtn{display:none}
.lx .logoTxt b{display:block;max-width:104px;overflow:hidden;text-overflow:ellipsis}
.lx .projMeta{padding:4px 10px 6px;font-size:10.5px;gap:5px}
.lx .projMeta>span:last-child{display:none}
.lx .projMeta .chip{padding:2px 8px}}
.lx{--fs:15px;--lh:1.7}
.lx .projMeta, .lx .langStrip, .lx .crumb, .lx .bottom{display:none!important}
.lx .topbar{padding:6px 8px;gap:6px;flex:none}
.lx .logoMark{width:36px;height:36px}
.lx .menuBtn{width:40px;height:40px;flex:none;border-radius:11px;display:grid;place-items:center;border:1px solid var(--line);background:color-mix(in srgb,var(--panel2) 85%,transparent);font-size:17px}
.lx .menuBtn:hover{border-color:var(--accent)}
.lx #expandEditorBtn{display:none}
.lx .tabs{align-items:center;padding:5px 8px 0}
.lx .tab{min-height:36px;padding:7px 12px}
.lx .tabs .tabSpacer{flex:1}
.lx .tabs .linesChip{flex:none;color:var(--mut);font-size:11px;font-weight:800;padding:0 6px;white-space:nowrap}
.lx .edScroll{direction:ltr}
.lx .edInner{width:max-content;min-width:100%}
.lx .codeWrap{flex:1;min-width:0}
.lx pre.hl, .lx textarea.ta, .lx .foldView{padding:14px 18px 56px 14px;direction:ltr;text-align:left;unicode-bidi:isolate}
.lx pre.hl{width:max-content;min-width:100%;min-height:100%}
.lx textarea.ta{caret-color:var(--accent)}
.lx textarea.ta::placeholder{color:var(--mut2);font-style:italic}
.lx .gutter{padding:14px 0}
.lx .gLine{padding:0 7px 0 3px}
.lx .intelli{top:auto;bottom:10px;left:52px}
.lx .symBar{padding:6px 8px}
.lx .sym{height:37px;min-width:40px}
.lx .status{min-height:28px;padding:4px 12px calc(4px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));overflow:hidden;font-size:11px;gap:11px}
.lx .resultsPane{display:none}
.lx .splitDivider{display:none}
@media(max-width:759px){.lx .rail{display:none!important}
.lx .panel{inset-inline-start:0;width:min(300px,86vw)}
.lx .minimap{display:none!important}
.lx .foldBtn{display:none!important}
.lx .gutter{font-size:12px}
.lx .gLine{padding:0 6px 0 5px}
.lx pre.hl, .lx textarea.ta, .lx .foldView{padding:14px 14px 56px 12px}
.lx .cmdBtn, .lx #copyBtn, .lx #dlBtn, .lx .saveState, .lx .logoMark{display:none!important}
.lx .logoTxt small{display:none}
.lx .logoTxt b{display:block;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
.lx .runBtn{padding:0 16px;height:41px}
.lx .status .hideMobile{display:none}}
@media(min-width:760px){.lx .rail{width:48px}
.lx .railBtn{width:42px}
.lx .panel{position:relative;inset-inline-start:auto;width:0;overflow:hidden;transform:none;box-shadow:none;transition:width .28s;visibility:visible}
.lx .panel.open{width:210px}
.lx .panelInner{width:210px;min-width:210px}
.lx .edCol{flex:var(--edFlex,55) 1 0;min-width:240px}
.lx .splitDivider{display:flex;flex:none;width:15px;flex-direction:column;align-items:center;justify-content:center;gap:7px;cursor:col-resize;touch-action:none;
  background:color-mix(in srgb,var(--panel) 75%,transparent);border-inline:1px solid var(--line);color:var(--mut);user-select:none;-webkit-user-select:none;z-index:15}
.lx .splitDivider:hover, .lx .splitDivider.dragging{background:color-mix(in srgb,var(--accent) 20%,var(--panel));color:var(--accent)}
.lx .splitDivider:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.lx .divDots{font-size:17px;line-height:1;font-weight:900;pointer-events:none}
.lx .divBtn{width:15px;min-height:30px;height:30px;display:grid;place-items:center;font-size:12px;color:var(--mut);border-radius:5px;padding:0}
.lx .divBtn:hover{color:var(--accent);background:var(--panel2)}
.lx .resultsPane{display:flex;flex:var(--resFlex,45) 1 0;min-width:210px;flex-direction:column;background:color-mix(in srgb,var(--panel) 55%,var(--code-bg));min-height:0}
.lx .resultsPaneHead{flex:none;display:flex;align-items:center;gap:7px;padding:8px 11px;border-bottom:1px solid var(--line);font-weight:900;font-size:13.5px}
.lx .resultsPaneHead .rpSpacer{flex:1}
.lx .resultsPaneBody{flex:1;overflow-y:auto;padding:13px;min-height:0}
.lx .rpTerm{border:1px solid var(--line2);border-radius:15px;background:var(--code-bg);padding:13px 14px;font-family:"JetBrains Mono",monospace;
  font-size:12.5px;line-height:1.8;direction:ltr;text-align:left;white-space:pre-wrap;word-break:break-word;overflow-x:auto}
.lx .rpTerm .ok{color:#4ade80}
.lx .rpTerm .acc{color:var(--accent)}
.lx .rpTerm .err{color:#f87171}
.lx .rpTerm .warn{color:#fbbf24}
.lx .rpTerm .dim{color:var(--mut2)}
.lx .rpStats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:11px}
.lx .rpEmpty{text-align:center;color:var(--mut);line-height:1.95;padding:38px 14px;border:1.5px dashed var(--line2);border-radius:18px}
.lx .rpEmpty .big{display:block;font-family:"JetBrains Mono",monospace;font-size:34px;color:var(--accent);margin-bottom:6px}
.lx #expandEditorBtn{display:grid}
.lx .work.hideResults .resultsPane, .lx .work.hideResults .splitDivider{display:none}
.lx .work.hideResults .edCol{flex:1 1 0}
.lx .work.hideEditor .edCol, .lx .work.hideEditor .splitDivider{display:none}
.lx .work.hideEditor .resultsPane{flex:1 1 0}
.lx .status{padding-bottom:4px}}
@media(min-width:760px) and (max-width:1099px){.lx .panel.open{width:188px}
.lx .panelInner{width:188px;min-width:188px}
.lx .minimap{display:none!important}
.lx .cmdBtn{display:none}}
@media(min-width:1100px){.lx .panel.open{width:235px}
.lx .panelInner{width:235px;min-width:235px}}
.lx{--lh:1.7}
.lx button{min-height:44px}
.lx .iconBtn, .lx .menuBtn{width:44px;height:44px;min-width:44px}
.lx .cmdBtn{height:44px}
.lx .backBtn{height:44px;min-width:44px;justify-content:center}
.lx .runBtn{height:44px}
.lx .railBtn{width:48px;min-height:54px}
.lx .tab{min-height:44px}
.lx .bTab{min-height:44px}
.lx .sym{height:44px;min-width:44px}
.lx .fileRow{min-height:46px}
.lx .miniBtn{width:46px;height:46px}
.lx .openBtn{min-height:48px}
.lx .switch{width:54px;height:32px;min-height:32px}
.lx .switch::after{width:26px;height:26px}
.lx .switch.on::after{transform:translateX(-22px)}
.lx .foldBtn{width:22px;height:26px;min-height:26px}
.lx .divBtn{width:18px;height:44px;min-height:44px}
.lx .splitDivider{width:18px}
.lx .panelX{width:44px;height:44px}
.lx .btn.sm{min-height:44px}
@media(max-width:759px){.lx .status span:last-child{display:none}}
.lx .saveState.error{color:#f87171}
.lx .saveState.error i{background:#ef4444;box-shadow:0 0 8px #ef4444}
.lx .saveState.unsaved{color:#fbbf24}
.lx .saveState.unsaved i{background:#f59e0b;box-shadow:0 0 8px #f59e0b}
.lx .toolsList{display:grid;gap:8px}
.lx .toolBtn{display:flex;align-items:center;gap:11px;width:100%;text-align:start;padding:12px 13px;border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--panel) 78%,transparent);font-weight:900;font-size:13.5px;min-height:52px}
.lx .toolBtn:hover{border-color:var(--accent)}
.lx .toolBtn .ti{width:36px;height:36px;flex:none;border-radius:11px;display:grid;place-items:center;background:var(--panel2);border:1px solid var(--line);font-size:16px}
.lx .toolBtn small{display:block;color:var(--mut);font-weight:700;font-size:11px;margin-top:2px}
.lx .fileWrap{display:flex;align-items:center;gap:5px}
.lx .fileWrap .fileRow{flex:1;min-width:0}
.lx .fileAct{width:42px;height:42px;min-height:42px;flex:none;border-radius:11px;border:1px solid var(--line);color:var(--mut);display:grid;place-items:center;font-size:14px;background:color-mix(in srgb,var(--panel) 70%,transparent)}
.lx .fileAct:hover{border-color:var(--accent);color:var(--txt)}
.lx .fileAct.danger:hover{border-color:#ef4444;color:#f87171}
.lx .warnCard{border:1px solid color-mix(in srgb,#f59e0b 55%,var(--line));border-radius:14px;padding:12px;margin-bottom:11px;background:color-mix(in srgb,#f59e0b 10%,var(--panel));color:#fde68a;font-size:12.5px;line-height:1.85}
.lx .warnCard b{color:#fbbf24}
.lx .previewBadge{display:inline-flex;align-items:center;gap:6px;border:1px solid color-mix(in srgb,#f59e0b 60%,transparent);color:#fbbf24;border-radius:99px;padding:3px 11px;font-size:11px;font-weight:900;background:color-mix(in srgb,#f59e0b 12%,transparent)}
.lx .realBadge{display:inline-flex;align-items:center;gap:6px;border:1px solid color-mix(in srgb,#22c55e 55%,transparent);color:#4ade80;border-radius:99px;padding:3px 11px;font-size:11px;font-weight:900;background:color-mix(in srgb,#22c55e 10%,transparent)}
.lx .envRow .envDel{margin-inline-start:6px;width:38px;height:38px;min-height:38px;border-radius:9px;color:#f87171;border:1px solid var(--line)}
.lx .actionField{width:100%;background:var(--bg2);border:1px solid var(--line2);border-radius:12px;color:var(--txt);padding:12px;font-size:14px;outline:none;min-height:48px}
.lx .actionField:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent)}
.lx textarea.actionField{min-height:110px;resize:vertical;line-height:1.8}
.lx .backupRow{display:flex;gap:9px;flex-wrap:wrap;margin-top:12px}
.lx :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(max-width:759px){.lx .saveState{display:none!important}
.lx .status{font-size:10.5px;gap:8px}
.lx .panel{width:min(330px,92vw)}
.lx .topbar .logoTxt b{max-width:118px}
.lx .runBtn{padding:0 14px}
.lx #resultsBtn{width:42px;height:42px;min-width:42px}}
.lx .intelli.pyBox{width:min(350px,94vw);max-height:min(330px,52vh);display:none;flex-direction:column}
.lx .intelli.pyBox.show{display:flex}
.lx .intelli .pyList{overflow-y:auto;overscroll-behavior:contain}
.lx .intelli button.pyItem{align-items:flex-start;min-height:44px;padding:7px 11px;gap:8px}
.lx .intelli button.pyItem.sel{background:color-mix(in srgb,var(--accent) 22%,transparent);outline:1px solid color-mix(in srgb,var(--accent) 55%,transparent);outline-offset:-1px}
.lx .intelli .pyMain{flex:1;min-width:0}
.lx .intelli .pyLabel{display:block;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lx .intelli .pyLabel .pySigTxt{color:var(--mut);font-weight:400;font-size:11px}
.lx .intelli .pyDesc{display:block;font-family:Cairo,sans-serif;direction:rtl;text-align:right;color:var(--mut);font-size:11px;line-height:1.55;white-space:normal;margin-top:1px}
.lx .intelli .pyKind{margin-left:0;flex:none;color:var(--mut2);font-size:9.5px;padding-top:3px}
.lx .intelli .pyFoot{padding:6px 12px;border-top:1px solid var(--line);color:var(--mut2);font-size:10.5px;font-family:Cairo,sans-serif;direction:rtl;text-align:right;flex:none}
.lx .intelli h5.pyHead{display:flex;align-items:center;gap:6px;direction:rtl;text-align:right;flex:none}
.lx .pyErrTok{text-decoration:underline wavy #f87171 1.6px;text-underline-offset:4px}
.lx .pyWarnTok{text-decoration:underline wavy #fbbf24 1.6px;text-underline-offset:4px}
.lx .gLine.pyErrLine{color:#f87171;font-weight:800}
.lx .gLine.pyWarnLine{color:#fbbf24;font-weight:800}
.lx .pyDiag{display:none;flex:none;direction:rtl;border-top:1px solid color-mix(in srgb,#f87171 45%,transparent);
 background:color-mix(in srgb,#7f1d1d 26%,var(--panel));padding:7px 10px;font-size:12.5px}
.lx .pyDiag.show{display:block}
.lx .pyDiag.warnOnly{border-top-color:color-mix(in srgb,#fbbf24 45%,transparent);background:color-mix(in srgb,#78350f 24%,var(--panel))}
.lx .pyDiagRow{display:flex;align-items:center;gap:8px;min-height:38px}
.lx .pyDiagRow .pyDiagMsg{flex:1;line-height:1.6;min-width:0}
.lx .pyDiagRow .pyDiagMsg b{color:#fca5a5}
.lx .pyDiag.warnOnly .pyDiagMsg b{color:#fcd34d}
.lx .pyDiagRow .pyDiagLoc{font-family:"JetBrains Mono",monospace;direction:ltr;color:var(--mut);font-size:11px;flex:none}
.lx .pyFixBtn{flex:none;min-height:38px;padding:0 14px;border-radius:10px;font-weight:900;font-size:12.5px;color:#0b0d1f;
 background:linear-gradient(135deg,#ffd343,#4b8bbe);border:0}
.lx .pyDiagList{display:none;margin-top:6px;border-top:1px dashed var(--line);padding-top:6px;max-height:168px;overflow-y:auto}
.lx .pyDiagList.open{display:block}
.lx .pySig{display:none;position:absolute;z-index:7;left:8px;right:8px;bottom:8px;direction:rtl;border-radius:13px;
 background:color-mix(in srgb,var(--panel2) 97%,transparent);border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);
 box-shadow:0 14px 40px rgba(0,0,0,.5);padding:9px 13px;font-size:12.5px;line-height:1.65;pointer-events:none}
.lx .pySig.show{display:block;animation:pop .16s ease}
.lx .pySig .pySigCode{direction:ltr;text-align:left;font-family:"JetBrains Mono",monospace;font-size:13px;font-weight:700;color:var(--txt);overflow-x:auto;white-space:nowrap;scrollbar-width:none}
.lx .pySig .pySigCode .act{color:#0b0d1f;background:#ffd343;border-radius:5px;padding:0 4px}
.lx .pySig .pySigAr{color:var(--mut);margin-top:2px}
.lx .pyHover{display:none;position:absolute;z-index:9;width:min(300px,86vw);direction:rtl;border-radius:13px;pointer-events:none;
 background:color-mix(in srgb,var(--panel2) 98%,transparent);border:1px solid var(--line2);
 box-shadow:0 16px 44px rgba(0,0,0,.55);padding:10px 13px;font-size:12.5px;line-height:1.65}
.lx .pyHover.show{display:block}
.lx .pyHover .pySigCode{direction:ltr;text-align:left;font-family:"JetBrains Mono",monospace;font-size:12.5px;font-weight:700;color:#ffd343;overflow-x:auto;white-space:nowrap;scrollbar-width:none}
.lx .pyHover .pySigAr{color:var(--mut)}
.lx .status .pyDiagChip{color:#fca5a5;font-weight:900}
.lx .status .pyOkChip{color:#4ade80;font-weight:900}
.lx .aiCode{direction:ltr;text-align:left;font-family:"JetBrains Mono",monospace;font-size:11.5px;line-height:1.7;white-space:pre;overflow-x:auto;
 background:rgba(0,0,0,.4);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0}
.lx .pathHero, .lx .pathHomeCard{border:1px solid color-mix(in srgb,#ffd343 45%,transparent);border-radius:20px;
 background:linear-gradient(135deg,color-mix(in srgb,#ffd343 12%,var(--panel)),color-mix(in srgb,#4b8bbe 14%,var(--panel)));
 padding:18px;margin:14px 0}
.lx .pathHeroTop, .lx .pathHomeTop{display:flex;align-items:center;gap:12px}
.lx .pathHeroTop b{font-size:17px}
.lx .pathHeroTop small{display:block;color:var(--mut);margin-top:3px;line-height:1.7}
.lx .pathHomeCard h2{margin:0 0 4px;font-size:18px}
.lx .pathHomeCard p{margin:0;color:var(--mut);line-height:1.8;font-size:13.5px}
.lx .pathPct{font-family:"JetBrains Mono",monospace;font-size:26px;font-weight:800;color:#ffd343;flex:none}
.lx .pathBar{height:12px;border-radius:99px;background:rgba(0,0,0,.35);overflow:hidden;margin-top:14px;border:1px solid var(--line)}
.lx .pathBar span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#ffd343,#4b8bbe);transition:width .5s ease}
.lx .pathBar.sm{height:8px;margin:10px 0 12px}
.lx .pathNote{color:var(--mut);line-height:1.85;margin:12px 0 0;font-size:13.5px}
.lx .pathStage{border:1px solid var(--line);border-radius:20px;background:color-mix(in srgb,var(--panel) 88%,transparent);
 padding:18px;margin:14px 0}
.lx .pathStage.current{border-color:color-mix(in srgb,#ffd343 65%,transparent);
 box-shadow:0 0 0 1px color-mix(in srgb,#ffd343 35%,transparent),0 18px 44px rgba(0,0,0,.35)}
.lx .pathStage.done{border-color:color-mix(in srgb,#4ade80 55%,transparent)}
.lx .pathStageHead{display:flex;align-items:center;gap:12px}
.lx .pathStageHead h2{margin:0;font-size:17px;line-height:1.5}
.lx .pathStageHead small{color:var(--mut);line-height:1.7}
.lx .pathIcon{width:48px;height:48px;flex:none;border-radius:15px;display:grid;place-items:center;font-size:22px;
 font-family:"JetBrains Mono",monospace;font-weight:800;color:#0b0d1f;background:linear-gradient(135deg,#ffd343,#4b8bbe)}
.lx .pathStagePct{flex:none;font-family:"JetBrains Mono",monospace;font-weight:800;color:#ffd343}
.lx .pathStage.done .pathStagePct{color:#4ade80}
.lx .pathDesc{color:var(--mut);line-height:1.9;margin:10px 0 0;font-size:14px}
.lx .skillList{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
.lx .skillBtn{display:flex;align-items:center;gap:9px;text-align:right;min-height:46px;padding:9px 13px;border-radius:13px;
 border:1px solid var(--line);background:color-mix(in srgb,var(--panel2) 75%,transparent);color:var(--txt);
 font-size:13.5px;line-height:1.6;transition:.18s}
.lx .skillBtn:hover{border-color:color-mix(in srgb,#ffd343 60%,transparent)}
.lx .skillBtn.on{border-color:color-mix(in srgb,#4ade80 60%,transparent);
 background:color-mix(in srgb,#4ade80 13%,var(--panel2))}
.lx .skillMark{width:24px;height:24px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:13px;
 border:1.5px solid var(--line2);color:var(--mut)}
.lx .skillBtn.on .skillMark{background:#4ade80;border-color:#4ade80;color:#04150a;font-weight:900}
.lx .pathProject{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:14px;padding-top:14px;
 border-top:1px dashed var(--line)}
.lx .pathProject>div{flex:1;min-width:220px}
.lx .pathProject b{display:block;font-size:14.5px}
.lx .pathProject small{color:var(--mut);line-height:1.75}
.lx .pathGo{min-height:48px;padding:0 20px;flex:none}
.lx .bottomNav button{font-size:11px}
@media(max-width:640px){.lx .pathPct{font-size:21px}
.lx .pathGo{width:100%;justify-content:center}
.lx .skillList{grid-template-columns:1fr}}
.lx .pySig{position:static;flex:none;left:auto;right:auto;bottom:auto;border-radius:0;
 border-inline:0;border-bottom:0;box-shadow:none;padding:4px 8px 4px 12px;
 font-size:12px;line-height:1.5;pointer-events:auto}
.lx .pySig.show{display:flex;align-items:center;gap:8px}
.lx .pySig .pySigCode{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;
 white-space:nowrap;font-size:12px;max-width:64%}
.lx .pySig .pySigAr{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;
 white-space:nowrap;margin:0;font-size:11.5px}
.lx .pySigX{flex:none;width:30px;height:30px;min-height:30px;border-radius:8px;
 color:var(--mut);font-size:17px;line-height:1;display:grid;place-items:center}
.lx .pySigX:hover{color:var(--txt);background:var(--panel)}
.lx .projMeta.pyShow{padding:4px 8px}
.lx .pyChipBtn{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
 min-height:30px;padding:3px 12px;font-size:11.5px}
@media(max-width:759px){.lx .topbar{padding:4px 6px;gap:5px}
.lx .backBtn, .lx .menuBtn, .lx .iconBtn, .lx #resultsBtn{width:38px;height:38px;min-width:38px;min-height:38px}
.lx .runBtn{height:38px;min-height:38px;padding:0 14px;font-size:14px}
.lx .logoTxt b{font-size:13.5px;max-width:132px}
.lx .tabs{padding:3px 6px 0}
.lx .tab{min-height:34px;padding:5px 10px;font-size:11.5px}
.lx .tabs .linesChip{font-size:10.5px;padding:0 4px}
.lx #fmtTop{min-height:32px;padding:3px 10px;font-size:11.5px}
.lx .projMeta.pyShow{padding:3px 6px}
.lx .pyChipBtn{min-height:28px;font-size:11px;padding:2px 10px}
.lx .pySig{padding:3px 6px 3px 10px;gap:6px}
.lx .intelli.pyBox{width:min(320px,92vw);max-height:46vh}
.lx .intelli h5.pyHead, .lx .intelli .pyFoot{display:none}
.lx .intelli button.pyItem{min-height:40px;padding:5px 9px;align-items:center}
.lx .intelli .pyLabel{font-size:12px}
.lx .intelli .pyDesc{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10.5px}
.lx .intelli button{min-height:38px;padding:6px 10px}
.lx .symBar{padding:4px 6px;gap:4px}
.lx .sym{height:38px;min-height:38px;min-width:38px;padding:0 8px;font-size:13.5px;border-radius:9px}
.lx .sym.wide{font-size:11px}
.lx .status{min-height:25px;font-size:10.5px;gap:9px;
  padding:2px 10px calc(2px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)))}
.lx .pyDiag{padding:4px 8px;font-size:11.5px}
.lx .pyDiagRow{min-height:34px}
.lx .pyFixBtn{min-height:34px;padding:0 12px}}
  /* ===== استثناءات الحاوية بس (مفيش أي لون أو مقاس من عندي هنا) ===== */
  /* خلفية الصفحات = درجة الدكن اللي محمد وافق عليها. */
  .lx{--bg:#03040a}
  /* الصفحات جوه التطبيق: المحتوى بيتحرّك مع الصفحة، والناف بار بيفضل ظاهر تحت. */
  .lx{display:block;height:auto;min-height:0;overflow:visible}
  .lx #pages{display:block;position:static}
  .lx .page{position:static;display:none}
  .lx .page.active{display:block}
  .lx .scrollPage{overflow:visible}
  /* شريط التنقل ثابت تحت الشاشة زي ما محمد طلب (كان sticky فبيبان في نص الصفحة وهو بيسكرول).
     العرض والبداية بيتظبطوا من JS على عرض البانل نفسه عشان ما يتعداش على الشريط الجانبي. */
  .lx .bottomNav{position:fixed;bottom:0;left:0;right:0;z-index:90;margin-top:0;
    padding-bottom:calc(7px + env(safe-area-inset-bottom,0px))}
  /* المحتوى بياخد حشو تحت بقدر ارتفاع الشريط + منطقة الأمان، فآخر كارت مايتغطاش. */
  .lx #pages{padding-bottom:calc(88px + env(safe-area-inset-bottom,0px))}
  .lx .modalOverlay{position:fixed}
  /* .hero و .avatar و .modal أسماء موجودة في CSS التطبيق كمان — بنرجّع قيم المرجع بالحرف. */
  .lx .hero,.lx .hero .hello{color:var(--txt)}
  /* في اللايف البادج/الأيقونة على شمال الكارت والنص على يمينه. */
  .lx .cardTop{flex-direction:row-reverse}
  /* التحية سطر واحد زي اللايف (مفيش كسر بين «أهلاً يا بشمهندس» والاسم). */
  /* التحية سطر واحد زي اللايف. مقاس ثابت 26px (زي 27px في اللايف) بدل vw،
     لأن عرض البانل جوه التطبيق مش عرض الشاشة فـ vw كان بيكبّرها وتطلع بره. */
  .lx .hero .hello{white-space:nowrap;font-size:26px;line-height:1.35}
  /* الزرار الرئيسي بلون المساحة البنفسجي: النص أبيض (زي اللايف). */
  .lx .bigBtn.primary{color:#fff}
  /* توهج الأزرار الأساسية بس — قيم المرجع بالحرف:
     ring داخلي accent 55% + glow 0 0 18px accent 22% + الظل الملوّن 0 10px 30px accent 42%
     + الظل الكبير 0 24px 60px rgba(0,0,0,.38). الأزرار الثانوية من غير أي توهج. */
  .lx .bigBtn.primary,.lx .openBtn,.lx .pathGo{
    box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 55%,transparent),
      0 0 18px color-mix(in srgb,var(--accent) 22%,transparent),
      0 10px 30px color-mix(in srgb,var(--accent) 42%,transparent),
      0 24px 60px rgba(0,0,0,.38)}
  /* أرقام الإحصائيات بلون المساحة الفاتح (الدرجة التانية) عشان تبان على البانل. */
  .lx .bigStat b,.lx .pathPct{color:var(--accent2)}
  .lx .modal{position:relative;inset:auto;display:block;align-items:stretch;justify-content:flex-start;z-index:auto;
    background:linear-gradient(170deg,var(--panel2),var(--panel));box-shadow:0 -24px 70px rgba(0,0,0,.6)}
  .lx #lxToast{position:fixed;inset-inline:16px;bottom:78px;z-index:120;background:var(--panel2);border:1px solid var(--line2);
    color:var(--txt);border-radius:14px;padding:11px 14px;font-weight:800;font-size:12.5px;text-align:center;display:none;
    box-shadow:0 18px 44px rgba(0,0,0,.5)}
  `;

  // لغات حقيقية في المحرر، كل واحدة بلونها الرسمي — مفيش لغة مخترعة.
  // لغات المرجع السبع بنفس الكلام والألوان (المقارنة مع النسخة اللايف بتاعة محمد).
  // الأربعة الزيادة اللي محررنا بيدعمها بتظهر تحت كشرائح — مفيش لغة اتشالت من المحرر.
  const LANGS = [
    { id: 'py', name: 'Python', ar: 'بايثون — ذكاء اصطناعي', badge: 'Py', c: '#ffd343', c2: '#4b8bbe', run: 'Python 3.12.4', ext: '.py', file: 'main.py', real: 'تنفيذ حقيقي', desc: 'لغة الذكاء الاصطناعي وتحليل البيانات — وكودك هنا بيتنفّذ فعلياً في المتصفح بـ Pyodide. مع دعم input ورسائل خطأ برقم السطر.' },
    { id: 'js', name: 'JavaScript', ar: 'جافا سكريبت — ويب وتفاعل', badge: 'JS', c: '#f7df1e', c2: '#e8a33d', run: 'Node.js 20', ext: '.js', file: 'main.js', real: 'تنفيذ حقيقي', desc: 'لغة الويب والتفاعل — وكودك هنا بيتنفّذ فعلياً في المتصفح لما تضغط تشغيل.' },
    { id: 'ts', name: 'TypeScript', ar: 'تايب سكريبت — أنواع صارمة', badge: 'TS', c: '#3178c6', c2: '#235a9e', run: 'TypeScript 5.5', ext: '.ts', file: 'main.ts', real: '', desc: 'جافا سكريبت بأنواع صارمة — مشاريع أكبر بأخطاء أقل. التشغيل هنا معاينة طباعة فقط مش تنفيذ فعلي.' },
    { id: 'java', name: 'Java', ar: 'جافا — تطبيقات مؤسسية', badge: 'Ja', c: '#f89820', c2: '#c2410c', run: 'Java 21', ext: '.java', file: 'Main.java', real: '', desc: 'لغة التطبيقات الكبيرة والأنظمة المؤسسية — كالسات منظّمة وقوية. التشغيل هنا معاينة طباعة فقط مش تنفيذ فعلي.' },
    { id: 'cpp', name: 'C++', ar: 'سي بلس بلس — أداء عالٍ', badge: 'C+', c: '#659ad2', c2: '#3b6fa0', run: 'C++20', ext: '.cpp', file: 'main.cpp', real: '', desc: 'أقصى أداء وتحكّم كامل في الذاكرة — لغة الألعاب والأنظمة السريعة. التشغيل هنا معاينة طباعة فقط مش تنفيذ فعلي.' },
    { id: 'go', name: 'Go', ar: 'جو — خوادم سريعة', badge: 'Go', c: '#00add8', c2: '#0b7285', run: 'Go 1.22', ext: '.go', file: 'main.go', real: '', desc: 'خوادم سريعة ونزامي بسيط — لغة البنية التحتية الحديثة. التشغيل هنا معاينة طباعة فقط مش تنفيذ فعلي.' },
    { id: 'rust', name: 'Rust', ar: 'رست — أمان وذاكرة', badge: 'Rs', c: '#dea584', c2: '#8a4b2a', run: 'Rust 1.79', ext: '.rs', file: 'main.rs', real: '', desc: 'أمان الذاكرة بدون جامع قمامة — لغة الأنظمة الحديثة عالية الأداء. التشغيل هنا معاينة طباعة فقط مش تنفيذ فعلي.' }
  ];
  // لغات المحرر الزيادة (زي ما هي — مفيش حاجة اتشالت).
  const MORE_LANGS = [
    { id: 'c', name: 'C', ext: '.c' }, { id: 'cs', name: 'C#', ext: '.cs' },
    { id: 'php', name: 'PHP', ext: '.php' }, { id: 'html', name: 'HTML', ext: '.html' },
    { id: 'css', name: 'CSS', ext: '.css' }, { id: 'sql', name: 'SQL', ext: '.sql' }
  ];

  const ALL_LANGS = LANGS.concat(MORE_LANGS.map(function (L) {
    return { id: L.id, name: L.name, ar: L.name, badge: String(L.name).slice(0, 2), c: '#8b93c4', c2: '#5f6a9a', run: L.name, ext: L.ext, file: 'main' + L.ext, real: '', desc: '' };
  }));

  const TPLS = [
    { id: 'nums', name: 'تحليل أرقام سريع', lang: 'py', icon: '📊', cat: 'بيانات', level: 'مبتدئ', color: '#ffd343', color2: '#4b8bbe', desc: 'قائمة أرقام ومتوسطها في سطور.', code: 'nums = [12, 7, 30, 18]\nprint("المتوسط:", sum(nums) / len(nums))' },
    { id: 'map', name: 'دالة تحويل', lang: 'js', icon: '🧩', cat: 'أساسيات', level: 'مبتدئ', color: '#f7df1e', color2: '#e8a33d', desc: 'map وفلترة على مصفوفة.', code: 'const items = [1, 2, 3, 4];\nconsole.log(items.map((n) => n * 2).filter((n) => n > 4));' },
    { id: 'page', name: 'صفحة جاهزة', lang: 'html', icon: '🌐', cat: 'ويب', level: 'مبتدئ', color: '#e34f26', color2: '#b93a1c', desc: 'صفحة HTML بالعربي RTL.', code: '<!doctype html>\n<html lang="ar" dir="rtl">\n<body>\n  <h1>مرحبا</h1>\n</body>\n</html>' },
    { id: 'card', name: 'كارت بتنسيق', lang: 'css', icon: '🎨', cat: 'ويب', level: 'مبتدئ', color: '#264de4', color2: '#1a35a8', desc: 'كارت بحدود وظل.', code: '.card {\n  border-radius: 16px;\n  padding: 14px;\n  background: #101228;\n}' },
    { id: 'q', name: 'استعلام جدول', lang: 'sql', icon: '🗄', cat: 'بيانات', level: 'متوسط', color: '#e38c00', color2: '#b06a00', desc: 'CTE وجمع بسيط.', code: "with items(name, qty) as (values ('tea', 2), ('coffee', 3))\nselect name, qty, qty * 10 as total from items;" },
    { id: 'types', name: 'نموذج بأنواع', lang: 'ts', icon: '🔷', cat: 'أساسيات', level: 'متوسط', color: '#3178c6', color2: '#235a9e', desc: 'type وواجهة بيانات.', code: 'type User = { id: number; name: string };\nconst u: User = { id: 1, name: "محمد" };\nconsole.log(u);' }
  ];

  // مسار محمد زي ما هو كتبه (مش مراحل مخترعة): بايثون ← رياضيات ← ML/DL ← إنجليزي ومشاريع ← منحة.
  const ROAD = [
    { id: 'py', icon: '🐍', title: 'خلّص بايثون', where: 'الأساس اللي عليه كل حاجة', desc: 'المتغيرات والشروط والحلقات والدوال والملفات، وبعدها مشروع صغير كامل.', skills: ['المتغيرات والشروط', 'الحلقات والدوال', 'الملفات والأخطاء', 'مشروع صغير كامل'] },
    { id: 'math', icon: '📐', title: 'رياضيات الذكاء الاصطناعي', where: 'اللي بتخليك تفهم الموديل', desc: 'جبر خطي، تفاضل، احتمالات وإحصاء — بالعملي مش بالحفظ.', skills: ['جبر خطي', 'تفاضل', 'احتمالات وإحصاء'] },
    { id: 'ml', icon: '🧠', title: 'تعلّم الآلة ← تعلّم عميق', where: 'القلب التقني للمسار', desc: 'ML ثم DL ثم NLP/LLMs ورؤية حاسوبية وMLOps والنشر.', skills: ['تعلّم الآلة', 'تعلّم عميق', 'NLP / LLMs', 'رؤية حاسوبية', 'MLOps والنشر'] },
    { id: 'en', icon: '🗣', title: 'إنجليزي + حل مسائل + مشاريع', where: 'اللي بيفتح الباب فعلاً', desc: 'إنجليزي تقني، حل مسائل، مشاريع حقيقية على GitHub، وقراءة أوراق بحثية.', skills: ['إنجليزي تقني', 'حل مسائل', 'مشاريع على GitHub', 'قراءة أوراق بحثية'] },
    { id: 'ms', icon: '🎓', title: 'منحة ماجستير بره', where: 'العقبة الحقيقية اللي سميتها', desc: 'تجهيز الملف، امتحان اللغة، والتقديم على منح.', skills: ['تجهيز الملف', 'امتحان اللغة', 'التقديم على منح'] }
  ];

  // خمس نقط بالظبط زي اللايف؛ أول واحدة هي بنفسجي محمد (#5F17F4) بدل زوج المرجع الأول.
  const ACCENTS = [
    [['#5F17F4', '#a78bfa'], 'بنفسجي'],
    [['#ffd343', '#4b8bbe'], 'ذهبي بايثون'],
    [['#38bdf8', '#818cf8'], 'سماوي'],
    [['#34d399', '#0ea5e9'], 'أخضر زمردي'],
    [['#fb7185', '#f59e0b'], 'غروب']
  ];
  // نفس الثيمات الخمسة اللي في المرجع: بتغيّر الصفحات وتلوين الكود مع بعض.
  const THEMES = [
    ['nexora', 'Nexora Neon', '#0b0d1f', '#ffd343', '#c792ea'],
    ['midnight', 'Midnight', '#05070d', '#7dd3fc', '#f0abfc'],
    ['dracula', 'Dracula', '#1d1729', '#ff79c6', '#50fa7b'],
    ['monokai', 'Monokai', '#1e1f1a', '#f92672', '#a6e22e'],
    ['aurora', 'Aurora', '#06202a', '#5eead4', '#7dd3fc']
  ];

  const PAGES = [
    ['home', 'الرئيسية', '⌂'],
    ['languages', 'اللغات', '</>'],
    ['projects', 'مشاريعي', '▦'],
    ['road', 'مساري', '🐍'],
    ['templates', 'القوالب', '✦'],
    ['settings', 'إعداداتي', '⚙']
  ];

  // ---- حالة الصفحات ----
  let page = 'home';
  let tplCat = 'الكل';
  const PJ = { loaded: false, busy: false, rows: [], needAuth: false, err: '', q: '', lang: 'all', sort: 'recent' };
  const PROF = { loaded: false, user: null };

  // ---- مخزن المشاريع: جدول editor_projects في Supabase (صف لكل مشروع والملفات جوه data) ----
  function sb() { return window.sbClient || null; }
  async function sess() {
    const c = sb();
    if (!c || !c.auth) return null;
    try { const r = await c.auth.getSession(); return (r && r.data && r.data.session) || null; } catch (e) { return null; }
  }
  function jdata(row) {
    let d = row && row.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    return d || {};
  }
  function filesOf(row) {
    const f = Array.isArray(jdata(row).files) ? jdata(row).files : [];
    return f.filter(function (x) { return x && x.path; });
  }
  function linesOf(row) {
    return filesOf(row).reduce(function (n, f) { const c = String(f.value == null ? '' : f.value); return n + (c ? c.split('\n').length : 0); }, 0);
  }
  function langOf(id) { return ALL_LANGS.filter(function (L) { return L.id === id; })[0] || LANGS[0]; }
  function ago(ts) {
    const t = Date.parse(ts || '');
    if (!t) return '';
    const d = Math.max(0, Date.now() - t) / 1000;
    if (d < 90) return 'دلوقتي';
    if (d < 3600) return 'قبل ' + Math.round(d / 60) + ' دقيقة';
    if (d < 86400) return 'قبل ' + Math.round(d / 3600) + ' ساعة';
    if (d < 2592000) return 'قبل ' + Math.round(d / 86400) + ' يوم';
    return new Date(t).toLocaleDateString('ar-EG');
  }
  async function pjLoad(force) {
    if (PJ.busy) return;
    if (PJ.loaded && !force) return;
    PJ.busy = true;
    const s = await sess();
    if (!s) { PJ.busy = false; PJ.loaded = true; PJ.needAuth = true; PJ.rows = []; PJ.err = ''; pjPaint(); return; }
    const c = sb();
    const r = await c.from('editor_projects').select('id,name,language,data,created_at,updated_at').order('updated_at', { ascending: false });
    PJ.busy = false; PJ.loaded = true; PJ.needAuth = false;
    if (r.error) { PJ.err = r.error.message || 'مش قادر أجيب مشاريعك دلوقتي.'; PJ.rows = []; }
    else { PJ.err = ''; PJ.rows = r.data || []; }
    pjPaint();
  }
  function pjFiltered() {
    const q = PJ.q.trim().toLowerCase();
    let list = PJ.rows.slice();
    if (PJ.lang !== 'all') list = list.filter(function (r) { return String(r.language || '') === PJ.lang; });
    if (q) list = list.filter(function (r) { return String(r.name || '').toLowerCase().indexOf(q) >= 0; });
    list.sort(function (a, b) {
      const ta = Date.parse(a.updated_at || a.created_at || '') || 0;
      const tb = Date.parse(b.updated_at || b.created_at || '') || 0;
      if (PJ.sort === 'name') return String(a.name || '').localeCompare(String(b.name || ''), 'ar');
      if (PJ.sort === 'lines') return linesOf(b) - linesOf(a);
      return tb - ta;
    });
    return list;
  }
  function pjLangs() {
    const set = {};
    PJ.rows.forEach(function (r) { const l = String(r.language || ''); if (l) set[l] = 1; });
    return Object.keys(set);
  }
  function pjPaint() {
    const grid = document.getElementById('projectsGrid');
    const chips = document.getElementById('projectFilters');
    const sub = document.getElementById('projectsSub');
    if (grid) grid.innerHTML = projectsGridHTML();
    if (chips) chips.innerHTML = projectsChipsHTML();
    if (sub && PJ.loaded && !PJ.needAuth && !PJ.err) sub.textContent = 'كل مشروع لوحده بملفاته — ' + fmt(PJ.rows.length) + ' مشروع محفوظ في حسابك.';
    const p1 = document.getElementById('statProj');
    const p2 = document.getElementById('statLines');
    if (p1 && PJ.loaded && !PJ.needAuth && !PJ.err) {
      p1.textContent = fmt(PJ.rows.length);
      if (p2) p2.textContent = fmt(PJ.rows.reduce(function (n, r) { return n + linesOf(r); }, 0));
      const lb1 = document.getElementById('statProjL');
      const lb2 = document.getElementById('statLinesL');
      if (lb1) lb1.textContent = 'مشروع محفوظ في حسابك';
      if (lb2) lb2.textContent = 'سطر كود كتبته';
    }
    const rec = document.getElementById('lxRecent');
    if (rec) rec.innerHTML = recentHTML();
    const lg = document.getElementById('languagesInner');
    if (lg && page === 'languages') lg.innerHTML = languagesHTML();
  }
  async function profLoad() {
    const s = await sess();
    PROF.loaded = true;
    PROF.user = (s && s.user) || null;
    const box = document.getElementById('lxProfCard');
    if (box) box.outerHTML = profileHTML();
  }
  function prefGet(k, d) { try { const p = JSON.parse(localStorage.getItem('ed.prefs') || '{}') || {}; return p[k] === undefined ? d : p[k]; } catch (e) { return d; } }
  function prefSet(k, v) {
    try { const p = JSON.parse(localStorage.getItem('ed.prefs') || '{}') || {}; p[k] = v; localStorage.setItem('ed.prefs', JSON.stringify(p)); } catch (e) {}
    try { if (window.__edApplyPrefs) window.__edApplyPrefs(); } catch (e) {}
  }
  function themeId() { return (window.edThemeGet && window.edThemeGet()) || prefGet('theme', 'nexora'); }
  function roadDone() { const v = store.get('lab.road', []); return Array.isArray(v) ? v : []; }
  function roadPct() {
    let total = 0, done = 0;
    ROAD.forEach(function (st) {
      total += st.skills.length;
      const saved = roadDone().filter(function (k) { return String(k).indexOf(st.id + ':') === 0; });
      done += Math.min(st.skills.length, saved.length);
    });
    return total ? Math.round(done / total * 100) : 0;
  }
  function greet() {
    const h = new Date().getHours();
    return h < 12 ? 'صباح الخير' : 'مساء الخير';
  }

  // ---- الصفحة الرئيسية ----
  function heroHTML() {
    return '<section class="hero"><h1 class="hello">أهلاً يا بشمهندس <span>محمد</span> 👋</h1>' +
      '<p>دي <b>Nexora Lab الخاصة بيك انت بس</b> — مساحتك الشخصية للبرمجة والذكاء الاصطناعي. ' +
      'كل مشروع هنا مشروعك، وكل سطر كود بيقربك خطوة من حلمك: <b>مهندس وباحث ذكاء اصطناعي</b>. ' +
      'اختر لغتك، افتح مشروعك، واضغط تشغيل… وخلّي النتيجة تتكلم.</p>' +
      '<div class="heroActions"><button class="bigBtn primary" data-act="newproj">＋ مشروع جديد</button>' +
      '<button class="bigBtn ghost" data-go="languages">&lt;/&gt; اختر لغة البرمجة</button>' +
      '<button class="bigBtn ghost" data-go="projects">▦ مشاريعي (' + fmt(PJ.rows.length) + ')</button></div></section>';
  }
  function statsHTML() {
    return '<div class="statRow">' +
      '<div class="bigStat"><b id="statProj">' + fmt(PJ.rows.length) + '</b><small id="statProjL">' + (PJ.needAuth ? 'مسودة على الجهاز' : 'مشروع محفوظ في حسابك') + '</small></div>' +
      '<div class="bigStat"><b id="statLines">' + fmt(PJ.rows.reduce(function (n, r) { return n + linesOf(r); }, 0)) + '</b><small id="statLinesL">' + (PJ.needAuth ? 'سطر في المسودة' : 'سطر كود كتبته') + '</small></div>' +
      '<div class="bigStat"><b>' + LANGS.length + '</b><small>لغة في مساحتك</small></div>' +
      '<div class="bigStat"><b>' + roadPct() + '%</b><small>من مسارك</small></div></div>';
  }
  function roadCardHTML() {
    const pct = roadPct();
    const doneCount = ROAD.filter(function (st) { return roadDone().indexOf(st.id + ':0') >= 0; }).length;
    const next = ROAD.filter(function (st) {
      const saved = roadDone().filter(function (k) { return String(k).indexOf(st.id + ':') === 0; });
      return saved.length < st.skills.length;
    })[0];
    return '<section class="continueCard" style="width:100%">' +
      '<span class="langBadge" style="--c:#ffd343;--c2:#4b8bbe">🐍</span>' +
      '<div style="flex:1;min-width:0"><h3>مسار البشمهندس · ' + pct + '%</h3>' +
      '<p>' + (next ? 'المرحلة اللي بعدها: ' + esc(next.title) : 'خلّصت المهارات كلها يا هندسة') + ' — ' + doneCount + ' من ' + ROAD.length + ' مراحل بدأت</p>' +
      '<div class="pathBar" style="margin-top:9px"><span style="width:' + pct + '%"></span></div>' +
      '<button class="bigBtn primary pathGo" data-go="road" style="margin-top:11px;width:100%;justify-content:center">افتح مسار البشمهندس</button></div></section>';
  }
  function tplCard(t) {
    const L = langOf(t.lang);
    return '<article class="appCard" style="--c:' + t.color + ';--c2:' + t.color2 + '">' +
      '<div class="cardTop"><span class="tplIco">' + t.icon + '</span><div><h3>' + esc(t.name) + '</h3>' +
      '<div class="sub">' + esc(t.cat) + ' · ' + esc(t.level) + '</div></div></div>' +
      '<p class="desc">' + esc(t.desc) + '</p>' +
      '<div class="metaRow"><span class="metaChip">أنسب لغة: <b>' + esc(L.name) + '</b></span>' +
      '<span class="metaChip">مثال اختياري للبدء</span></div>' +
      '<div class="cardActions"><button class="openBtn" data-tpl="' + t.id + '">استخدم القالب</button></div></article>';
  }
  function recentHTML() {
    if (!PJ.rows.length) return '';
    return PJ.rows.slice(0, 3).map(function (p) {
      const L = langOf(p.language);
      return '<button class="recentRow" data-open="' + esc(p.id) + '" style="--c:' + L.c + '">' +
        '<span class="langBadge" style="--c:' + L.c + ';--c2:' + L.c2 + '">' + esc(L.badge) + '</span>' +
        '<span style="min-width:0"><b>' + esc(p.name || 'مشروع') + '</b><small>' + esc(L.name) + ' · ' + fmt(linesOf(p)) + ' سطر · ' + esc(ago(p.updated_at)) + '</small></span>' +
        '<span class="go">←</span></button>';
    }).join('');
  }
  function homeHTML() {
    return '<div class="pageInner">' + heroHTML() + statsHTML() + roadCardHTML() +
      '<div class="secTitle"><div><h2>ابدأ من الصفر</h2><p>مساحتك فاضية ومستقبلك يا بشمهندس</p></div></div>' +
      '<div class="quickRow">' +
      '<button class="quickBtn" data-act="newproj"><span class="qi">＋</span>مشروع جديد</button>' +
      '<button class="quickBtn" data-go="languages"><span class="qi">&lt;/&gt;</span>اللغات</button>' +
      '<button class="quickBtn" data-go="templates"><span class="qi">✦</span>قوالب جاهزة</button>' +
      '<button class="quickBtn" data-go="settings"><span class="qi">⚙</span>إعداداتي وألواني</button></div>' +
      '<div class="secTitle"><div><h2>قوالب مقترحة ليك</h2><p>اختيارية — لو عايز تبدأ من مثال بدل الصفحة الفاضية</p></div>' +
      '<button class="more" data-go="templates">كل القوالب ←</button></div>' +
      '<div class="grid">' + TPLS.slice(0, 3).map(tplCard).join('') + '</div>' +
      (PJ.rows.length ? '<div class="secTitle"><div><h2>أحدث مشاريعك</h2><p>آخر ما لمسته إيدك</p></div>' +
        '<button class="more" data-go="projects">كل مشاريعي ←</button></div><div id="lxRecent">' + recentHTML() + '</div>'
        : '<div id="lxRecent"></div>') +
      '</div>';
  }

  // ---- اللغات ----
  function languagesHTML() {
    return '<div class="pageInner"><div class="pageHead"><div class="kicker">مساحة البشمهندس محمد الخاصة</div>' +
      '<h1>اختر لغتك يا بشمهندس</h1>' +
      '<p>' + LANGS.length + ' لغة كاملة في مساحتك، كل لغة بهويتها ولونها. اضغط على أي لغة تبدأ مشروعاً جديداً بيها من ملف فارغ على طول.</p></div>' +
      '<div class="grid2">' + LANGS.map(function (L) {
        const mine = PJ.rows.filter(function (p) { return String(p.language) === L.id; });
        const lines = mine.reduce(function (n, p) { return n + linesOf(p); }, 0);
        return '<article class="appCard" style="--c:' + L.c + ';--c2:' + L.c2 + '">' +
          '<div class="cardTop"><span class="langBadge" style="--c:' + L.c + ';--c2:' + L.c2 + '">' + esc(L.badge) + '</span>' +
          '<div><h3>' + esc(L.name) + '</h3><div class="sub">' + esc(L.ar) + ' · <span dir="ltr">' + esc(L.run) + '</span></div></div></div>' +
          '<p class="desc">' + esc(L.desc) + '</p>' +
          '<div class="metaRow"><span class="metaChip"><b>' + mine.length + '</b> مشاريع بتاعتك</span>' +
          '<span class="metaChip"><b>' + fmt(lines) + '</b> سطر كود</span>' +
          '<span class="metaChip" dir="ltr">' + esc(L.ext) + '</span>' +
          (L.real ? '<span class="realBadge">' + esc(L.real) + '</span>' : '<span class="previewBadge">◐ معاينة طباعة فقط</span>') + '</div>' +
          '<div class="cardActions"><button class="openBtn" data-langnew="' + L.id + '">مشروع جديد بـ ' + esc(L.name) + '</button>' +
          '<button class="miniBtn" data-langfilter="' + L.id + '" title="مشاريعي بهذه اللغة" aria-label="مشاريعي بهذه اللغة">▦</button></div></article>';
      }).join('') + '</div>' +
      '<div class="secTitle"><div><h2>لغات تانية في المحرر</h2><p>مدعومة في المحرر زي ما هي</p></div></div>' +
      '<div class="filterChips">' + MORE_LANGS.map(function (L) {
        return '<button class="fChip" data-morelang="' + L.id + '">' + esc(L.name) + ' <b dir="ltr">' + esc(L.ext) + '</b></button>';
      }).join('') + '</div></div>';
  }

  // ---- مشاريعي ----
  function projectsChipsHTML() {
    const chips = [{ id: 'all', name: 'كل مشاريعي (' + PJ.rows.length + ')', c: '#ffd343', c2: '#4b8bbe' }]
      .concat(pjLangs().map(function (id) { const L = langOf(id); return { id: id, name: L.name, c: L.c, c2: L.c2 }; }));
    return chips.map(function (ch) {
      return '<button class="fChip' + (PJ.lang === ch.id ? ' on' : '') + '" data-filter="' + esc(ch.id) + '" style="--c:' + ch.c + ';--c2:' + ch.c2 + '">' + esc(ch.name) + '</button>';
    }).join('');
  }
  function projectsGridHTML() {
    if (PJ.needAuth) {
      return '<section class="setCard" style="grid-column:1/-1"><h3>مشاريعك محتاجة تسجيل دخول</h3>' +
        '<p>سجّل دخولك، وكل مشروع بتحفظه في المحرر هيتحفظ في حسابك ويتفتح من هنا على أي جهاز.</p>' +
        '<button class="bigBtn primary" data-signin="1">تسجيل الدخول</button></section>';
    }
    if (PJ.err) return '<section class="setCard" style="grid-column:1/-1"><h3>مش قادر أجيب مشاريعك</h3><p>' + esc(PJ.err) + '</p><button class="bigBtn ghost" data-reload="1">جرّب تاني</button></section>';
    if (!PJ.loaded) return '<section class="setCard" style="grid-column:1/-1"><p>بجيب مشاريعك…</p></section>';
    if (!PJ.rows.length) {
      return '<section class="setCard" style="grid-column:1/-1"><h3>مفيش مشروع محفوظ لسه</h3>' +
        '<p>أول ما تفتح المحرر وتكتب سطر، المشروع بيتحفظ في حسابك ويظهر هنا بملفاته وآخر تعديل.</p>' +
        '<button class="bigBtn primary" data-act="newproj">＋ اعمل أول مشروع</button></section>';
    }
    const list = pjFiltered();
    if (!list.length) return '<section class="setCard" style="grid-column:1/-1"><p>مفيش مشروع مطابق للبحث.</p></section>';
    return list.map(function (p) {
      const L = langOf(p.language);
      return '<article class="appCard" style="--c:' + L.c + ';--c2:' + L.c2 + '">' +
        '<div class="cardTop"><span class="langBadge" style="--c:' + L.c + ';--c2:' + L.c2 + '">' + esc(L.badge) + '</span>' +
        '<div style="min-width:0"><h3>' + esc(p.name || 'مشروع') + '</h3>' +
        '<div class="sub">' + esc(L.name) + ' · <span dir="ltr">' + esc(L.ext) + '</span></div></div>' +
        '<button class="miniBtn" data-rename="' + esc(p.id) + '" style="margin-inline-start:auto" title="تغيير الاسم" aria-label="تغيير الاسم">✎</button></div>' +
        '<p class="desc">' + filesOf(p).length + ' ملف · ' + fmt(linesOf(p)) + ' سطر</p>' +
        '<div class="metaRow"><span class="metaChip"><b>' + fmt(linesOf(p)) + '</b> سطر</span>' +
        '<span class="metaChip"><b>' + filesOf(p).length + '</b> ملفات</span>' +
        '<span class="metaChip">آخر تعديل: ' + esc(ago(p.updated_at)) + '</span></div>' +
        '<div class="cardActions"><button class="openBtn" data-open="' + esc(p.id) + '">افتح في المحرر</button></div></article>';
    }).join('');
  }
  function projectsHTML() {
    return '<div class="pageInner"><div class="pageHead"><div class="kicker">مساحة البشمهندس محمد الخاصة</div>' +
      '<h1>مشاريعك يا بشمهندس</h1>' +
      '<p id="projectsSub">كل مشروع لوحده، بملفاته وآخر تعديل. افتح أي مشروع وكمل شغلك عليه، أو ابدأ مشروعاً جديداً من الصفر.</p></div>' +
      '<div class="toolbar"><input class="searchBox" id="projectSearch" placeholder="ابحث في مشاريعك بالاسم…" value="' + esc(PJ.q) + '">' +
      '<select class="sortSel" id="projectSort" aria-label="ترتيب المشاريع">' +
      '<option value="recent"' + (PJ.sort === 'recent' ? ' selected' : '') + '>الأحدث أولاً</option>' +
      '<option value="name"' + (PJ.sort === 'name' ? ' selected' : '') + '>حسب الاسم</option>' +
      '<option value="lines"' + (PJ.sort === 'lines' ? ' selected' : '') + '>الأكبر (أسطر)</option></select>' +
      '<button class="bigBtn primary" data-act="newproj" style="min-height:44px;padding:0 18px;font-size:14px">＋ مشروع جديد</button></div>' +
      '<div class="filterChips" id="projectFilters">' + projectsChipsHTML() + '</div>' +
      '<div class="grid2" id="projectsGrid">' + projectsGridHTML() + '</div></div>';
  }

  // ---- القوالب ----
  function templatesHTML() {
    const cats = ['الكل'].concat(TPLS.map(function (t) { return t.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    const list = TPLS.filter(function (t) { return tplCat === 'الكل' || t.cat === tplCat; });
    return '<div class="pageInner"><div class="pageHead"><div class="kicker">مساحة البشمهندس محمد الخاصة</div>' +
      '<h1>قوالب جاهزة لمشاريعك</h1>' +
      '<p>القوالب اختيارية يا بشمهندس — الأصل إنك تبدأ من ملف فارغ وتكتب كودك انت. ولو عايز مثال تبدأ منه، دي ستة قوالب صغيرة شغالة.</p></div>' +
      '<div class="catRow">' + cats.map(function (c) {
        return '<button class="catChip' + (tplCat === c ? ' on' : '') + '" data-tplcat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>' +
      '<div class="grid">' + list.map(tplCard).join('') + '</div></div>';
  }

  // ---- إعداداتي ----
  function profileHTML() {
    const u = PROF.user;
    if (!u) {
      return '<section class="profileCard" id="lxProfCard"><span class="avatar">م</span><div style="flex:1;min-width:200px">' +
        '<h2>البشمهندس محمد</h2><p>مهندس وباحث ذكاء اصطناعي مستقبلي · مساحتك الخاصة للبرمجة ومشاريعك في مكان واحد.<br>' +
        'سجّل دخولك عشان مشاريعك تتحفظ في حسابك وتفتح من أي جهاز.</p></div>' +
        '<button class="bigBtn primary" data-signin="1">تسجيل الدخول</button></section>';
    }
    const md = u.user_metadata || {};
    const name = md.full_name || md.name || md.user_name || (u.email || '').split('@')[0] || 'محمد';
    const since = u.created_at ? new Date(u.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long' }) : '';
    return '<section class="profileCard" id="lxProfCard"><span class="avatar">' + esc(String(name).trim().charAt(0)) + '</span>' +
      '<div style="flex:1;min-width:200px"><h2>' + esc(name) + '</h2>' +
      '<p dir="ltr" style="text-align:start">' + esc(u.email || '') + '</p>' +
      (since ? '<p>عضو من ' + esc(since) + '</p>' : '') + '</div>' +
      '<div class="metaRow"><span class="metaChip"><b>' + fmt(PJ.rows.length) + '</b> مشروع</span>' +
      '<span class="metaChip"><b>' + fmt(PJ.rows.reduce(function (n, r) { return n + linesOf(r); }, 0)) + '</b> سطر كود</span></div>' +
      '<button class="miniBtn" data-act="signout" title="تسجيل الخروج" aria-label="تسجيل الخروج">⏻</button></section>';
  }
  function settingsHTML() {
    const cur = store.get('lab.accent', '#5F17F4');
    const th = themeId();
    const fs = prefGet('fs', 15);
    return '<div class="pageInner"><div class="pageHead"><div class="kicker">Nexora Lab الخاصة بيك</div>' +
      '<h1>ملفك وإعداداتك يا بشمهندس</h1>' +
      '<p>المساحة دي معمولة لشخص واحد بس: انت. ظبط ألوانها وثيمها وخطها على ذوقك، وكل تغيير بيشتغل فوراً.</p></div>' +
      profileHTML() +
      '<section class="setCard"><h3>لون مساحتك</h3><p>اللون الرئيسي لصفحاتك يا بشمهندس.</p>' +
      '<div class="accentRow">' + ACCENTS.map(function (a) {
        const on = a[0][0] === cur;
        return '<button class="accentDot' + (on ? ' on' : '') + '" data-accent="' + a[0][0] + '" title="' + a[1] + '" aria-label="' + a[1] + '" style="background:linear-gradient(135deg,' + a[0][0] + ',' + a[0][1] + ')"></button>';
      }).join('') + '</div></section>' +
      '<section class="setCard"><h3>ثيم التطبيق والمحرر</h3><p>خمسة ثيمات كاملة بتغيّر ألوان الصفحات وتلوين الكود معاً.</p>' +
      '<div class="themeGrid">' + THEMES.map(function (t) {
        return '<button class="themeCard' + (th === t[0] ? ' on' : '') + '" data-theme="' + t[0] + '">' +
          '<span class="sw"><i style="background:' + t[2] + '"></i><i style="background:' + t[3] + '"></i><i style="background:' + t[4] + '"></i></span>' +
          '<b>' + t[1] + '</b></button>';
      }).join('') + '</div></section>' +
      '<section class="setCard"><h3>حجم خط الكود</h3><p>كبّر أو صغّر خط المحرر على راحتك.</p>' +
      '<div class="setRow" style="border:0;padding:0"><div>الحجم الحالي<small id="setFsVal">' + fs + 'px</small></div>' +
      '<input type="range" id="setFs" min="12" max="22" step="1" value="' + fs + '" style="margin-inline-start:auto"></div>' +
      '<div class="fontPreview" style="direction:ltr;text-align:left">def future():\n    return "Anthropic, here I come"</div></section>' +
      '<section class="setCard"><h3>سلوك المحرر</h3><p>مفاتيح بتشتغل فوراً في محرر مشاريعك.</p>' +
      '<div class="setRow"><div>التفاف الأسطر<small>Word Wrap للأسطر الطويلة</small></div><button class="switch' + (prefGet('wrap', true) ? ' on' : '') + '" data-pref="wrap" aria-label="التفاف الأسطر"></button></div>' +
      '<div class="setRow"><div>أرقام الأسطر<small>ترقيم جانب الكود</small></div><button class="switch' + (prefGet('nums', true) ? ' on' : '') + '" data-pref="nums" aria-label="أرقام الأسطر"></button></div>' +
      '<div class="setRow" style="border:0"><div>تمييز السطر الحالي<small>السطر اللي بتكتب فيه بيبان</small></div><button class="switch' + (prefGet('active', true) ? ' on' : '') + '" data-pref="active" aria-label="تمييز السطر"></button></div></section>' +
      '<section class="setCard"><h3>الحفظ</h3><p>الحفظ تلقائي في حسابك بعد ما تسكت عن الكتابة بلحظة — وفي نسخة محلية على الجهاز كمان.</p>' +
      '<div class="cardActions"><button class="bigBtn ghost" data-go="projects">مشاريعي المحفوظة</button>' +
      '<button class="bigBtn ghost" data-act="editor">افتح المحرر</button></div></section></div>';
  }

  // ---- مساري ----
  function roadHTML() {
    const pct = roadPct();
    const doneKeys = roadDone();
    let totalDone = 0, totalAll = 0;
    ROAD.forEach(function (st) {
      totalAll += st.skills.length;
      totalDone += doneKeys.filter(function (k) { return String(k).indexOf(st.id + ':') === 0; }).length;
    });
    const curStage = ROAD.filter(function (st) {
      const d = doneKeys.filter(function (k) { return String(k).indexOf(st.id + ':') === 0; }).length;
      return d < st.skills.length;
    })[0] || ROAD[ROAD.length - 1];
    return '<div class="pageInner"><div class="pageHead"><div class="kicker">مسارك الشخصي يا بشمهندس محمد</div>' +
      '<h1>🐍 مسار البشمهندس: من if/else إلى مهندس AI</h1>' +
      '<p>ده طريقك مرحلة مرحلة زي ما إنت كتبته: بايثون ← رياضيات ← تعلّم الآلة والتعلّم العميق ← إنجليزي ومشاريع ← منحة ماجستير. ' +
      'علّم على كل مهارة خلصتها، والنسبة بتتحسب من علامك انت — مفيش رقم مخترع.</p></div>' +
      '<section class="pathHero"><div class="pathHeroTop"><div><b>تقدم البشمهندس الكلي</b>' +
      '<small>' + totalDone + ' من ' + totalAll + ' مهارة · انت في المرحلة ' + (ROAD.indexOf(curStage) + 1) + ' من ' + ROAD.length + '</small></div>' +
      '<span class="pathPct">' + pct + '%</span></div>' +
      '<div class="pathBar"><span style="width:' + pct + '%"></span></div>' +
      '<p class="pathNote">الهدف: مهندس في واحد من أكبر معامل الذكاء الاصطناعي — والطريق بيبدأ من السطر اللي بتكتبه دلوقتي.</p></section>' +
      ROAD.map(function (st, si) {
        const done = st.skills.filter(function (s, ki) { return doneKeys.indexOf(st.id + ':' + ki) >= 0; }).length;
        const sp = Math.round(done / st.skills.length * 100);
        const isCur = st.id === curStage.id && sp < 100;
        return '<section class="pathStage' + (isCur ? ' current' : '') + (sp === 100 ? ' done' : '') + '">' +
          '<div class="pathStageHead"><span class="pathIcon">' + st.icon + '</span>' +
          '<div style="flex:1;min-width:0"><h2>المرحلة ' + (si + 1) + ' — ' + esc(st.title) + '</h2><small>' + esc(st.where) + '</small></div>' +
          '<span class="pathStagePct">' + (sp === 100 ? '✓ خلصت' : sp + '%') + '</span></div>' +
          '<p class="pathDesc">' + esc(st.desc) + '</p>' +
          '<div class="pathBar sm"><span style="width:' + sp + '%"></span></div>' +
          '<div class="skillList">' + st.skills.map(function (s, ki) {
            const on = doneKeys.indexOf(st.id + ':' + ki) >= 0;
            return '<button type="button" class="skillBtn' + (on ? ' on' : '') + '" data-skill="' + st.id + ':' + ki + '" aria-pressed="' + on + '">' +
              '<span class="skillMark">' + (on ? '✓' : '○') + '</span>' + esc(s) + '</button>';
          }).join('') + '</div></section>';
      }).join('') + '</div>';
  }

  const RENDER = { home: homeHTML, languages: languagesHTML, projects: projectsHTML, templates: templatesHTML, settings: settingsHTML, road: roadHTML };

  function body() {
    return '<style>' + CSS + '</style><div class="lx" id="lxRoot" data-theme="' + esc(themeId()) + '">' +
      '<div id="pages">' + PAGES.map(function (p) {
        return '<section class="page scrollPage' + (p[0] === 'home' ? ' active' : '') + '" id="page-' + p[0] + '">' +
          '<div class="pageInner" id="' + p[0] + 'Inner">' + (RENDER[p[0]] ? RENDER[p[0]]() : '') + '</div></section>';
      }).join('') + '</div>' +
      '<nav class="bottomNav" aria-label="التنقل الرئيسي">' + PAGES.map(function (p) {
        return '<button data-nav="' + p[0] + '"' + (p[0] === 'home' ? ' class="on"' : '') + '><span class="navIco">' + p[2] + '</span>' + p[1] + '</button>';
      }).join('') + '</nav>' +
      '<div id="lxToast"></div></div>';
  }

  function toast(m) {
    const t = document.getElementById('lxToast');
    if (!t) return;
    t.textContent = m; t.style.display = 'block';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.style.display = 'none'; }, 2600);
  }

  function show(id) {
    page = id;
    const inner = document.getElementById(id + 'Inner');
    if (inner && RENDER[id]) inner.innerHTML = RENDER[id]();
    $$('.lx .page').forEach(function (p) { p.classList.toggle('active', p.id === 'page-' + id); });
    $$('.lx .bottomNav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-nav') === id); });
    if (id === 'home' || id === 'projects' || id === 'languages') pjLoad();
    if (id === 'settings') profLoad();
    try { if (window.__lxFixNav) window.__lxFixNav(); } catch (e) {}
    const pg = document.getElementById('page-' + id);
    if (pg && pg.scrollIntoView) { try { pg.scrollIntoView({ block: 'start' }); } catch (e) {} }
  }

  // ---- إنشاء مشروع جديد: نفس شكل مودال المرجع، وبياخد اسم حقيقي من المستخدم ----
  function closeCreate() { const o = document.getElementById('lxCreate'); if (o) o.remove(); }
  function openCreate(langId) {
    closeCreate();
    const root = document.getElementById('lxRoot');
    if (!root) return;
    const ov = document.createElement('div');
    ov.className = 'modalOverlay';
    ov.id = 'lxCreate';
    ov.style.display = 'flex';
    const cur = langId || 'py';
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="إنشاء مشروع جديد">' +
      '<h2>مشروع جديد يا بشمهندس</h2>' +
      '<p class="modalSub">سمّي مشروعك واختر لغته، وهيتفتح لك ملف فارغ تكتب فيه كودك من الصفر.</p>' +
      '<label class="fieldLabel" for="lxNewName">اسم المشروع</label>' +
      '<input class="searchBox" id="lxNewName" placeholder="مثال: لعبة تخمين الرقم" autocomplete="off">' +
      '<label class="fieldLabel" style="margin-top:12px">اللغة</label>' +
      '<div class="filterChips" id="lxNewLangs" style="margin-bottom:6px">' + LANGS.map(function (L) {
        return '<button type="button" class="fChip' + (L.id === cur ? ' on' : '') + '" data-newlang="' + L.id + '" style="--c:' + L.c + ';--c2:' + L.c2 + '">' + esc(L.name) + '</button>';
      }).join('') + '</div>' +
      '<div class="modalActions" style="display:flex;gap:9px;margin-top:16px">' +
      '<button type="button" class="bigBtn primary" data-create="1">＋ اعمل المشروع</button>' +
      '<button type="button" class="bigBtn ghost" data-cancel="1">إلغاء</button></div></div>';
    root.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { closeCreate(); return; }
      const l = e.target.closest ? e.target.closest('[data-newlang]') : null;
      if (l) {
        ov.setAttribute('data-lang', l.getAttribute('data-newlang'));
        ov.querySelectorAll('[data-newlang]').forEach(function (b) { b.classList.toggle('on', b === l); });
        return;
      }
      if (e.target.closest && e.target.closest('[data-cancel]')) { closeCreate(); return; }
      if (e.target.closest && e.target.closest('[data-create]')) {
        const nm = (document.getElementById('lxNewName') || {}).value || '';
        createProject(ov.getAttribute('data-lang') || cur, nm);
      }
    });
    ov.setAttribute('data-lang', cur);
    setTimeout(function () { const n = document.getElementById('lxNewName'); if (n) n.focus(); }, 60);
  }

  async function createProject(langId, name, starter) {
    const s = await sess();
    if (!s) { toast('سجّل دخولك الأول عشان مشروعك يتحفظ في حسابك.'); const a = document.getElementById('authBtn'); if (a) a.click(); return; }
    const L = langOf(langId);
    const nm = String(name || '').trim() || ('مشروع ' + L.name + ' · ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }));
    const data = { v: 1, files: [{ path: 'main' + L.ext, value: String(starter || '') }] };
    const c = sb();
    const r = await c.from('editor_projects').insert({ name: nm, language: L.id, data: data }).select('id,name,language,data,created_at,updated_at').single();
    closeCreate();
    if (r.error || !r.data) { toast('مش قادر أعمل المشروع: ' + ((r.error && r.error.message) || 'خطأ غير معروف')); return; }
    PJ.loaded = false;
    pjLoad(true);
    openLabProject(r.data);
  }

  // ---- فتح مشروع في المحرر الحقيقي، والحفظ بيروح لجدول editor_projects ----
  async function openLabProject(row) {
    for (let i = 0; i < 25 && !window.editorOpen; i++) {
      if (window.loadEditor) { try { await window.loadEditor(); } catch (e) {} }
      if (window.editorOpen) break;
      await new Promise(function (r) { setTimeout(r, 200); });
    }
    if (!window.editorOpen) { toast('المحرر لسه بيحمّل — جرّب تاني بعد لحظة.'); return; }
    try { if (window.editorClose) window.editorClose(); } catch (e) {}
    const L = langOf(row.language);
    let files = filesOf(row).map(function (f) { return { path: f.path, value: String(f.value == null ? '' : f.value) }; });
    if (!files.length) files = [{ path: 'main' + L.ext, value: '' }];
    const id = row.id;
    await window.editorOpen({
      files: files,
      projectId: 'lab:' + id,
      projectName: row.name || 'مشروع',
      onSave: async function (rows) {
        const data = { v: 1, files: rows.map(function (x) { return { path: x.path, value: String(x.content == null ? '' : x.content) }; }) };
        const c = sb();
        if (!c) return { ok: false, error: 'مفيش اتصال بالحساب' };
        const r = await c.from('editor_projects').update({ data: data, updated_at: new Date().toISOString() }).eq('id', id);
        if (r.error) return { ok: false, error: r.error.message };
        return { ok: true, saved: data.files.length };
      },
      // نفس حماية المحرر الرئيسي: قبل أي كتابة بنقرأ نسخة السيرفر ونرفض لو الملف اتغيّر من مكان تاني.
      onRead: async function (path) {
        const c = sb();
        if (!c) return null;
        try {
          const r = await c.from('editor_projects').select('data').eq('id', id).single();
          if (r.error || !r.data) return null;
          const list = (r.data.data && r.data.data.files) || [];
          const f = list.filter(function (x) { return String(x.path) === String(path); })[0];
          return f ? String(f.value == null ? '' : f.value) : null;
        } catch (e) { return null; }
      }
    });
  }

  async function renameProject(id) {
    const row = PJ.rows.filter(function (r) { return String(r.id) === String(id); })[0];
    if (!row) return;
    const nm = window.prompt('اسم المشروع الجديد', row.name || '');
    if (nm == null) return;
    const clean = String(nm).trim();
    if (!clean) { toast('الاسم ما ينفعش يكون فاضي.'); return; }
    const c = sb();
    const r = await c.from('editor_projects').update({ name: clean }).eq('id', id);
    if (r.error) { toast('مش قادر أغيّر الاسم: ' + r.error.message); return; }
    row.name = clean;
    pjPaint();
    toast('الاسم اتغيّر.');
  }

  // الشريط السفلي ثابت: بنحاذيه على عرض البانل (مش الشاشة كلها) وبنسيبه تحت خالص.
  // لو الكيبورد فتح (الشاشة المرئية قصرت بشكل كبير) بنخفيه بدل ما يطلع فوق الكيبورد.
  function fixNav() {
    const root = document.getElementById('lxRoot');
    const nav = root && root.querySelector('.bottomNav');
    if (!root || !nav) return;
    const r = root.getBoundingClientRect();
    nav.style.position = 'fixed';
    nav.style.left = Math.max(0, Math.round(r.left)) + 'px';
    nav.style.width = Math.round(r.width) + 'px';
    nav.style.right = 'auto';
    nav.style.bottom = '0px';
    const vv = window.visualViewport;
    const keyboard = vv && vv.height < window.innerHeight * 0.72;
    nav.style.display = keyboard ? 'none' : '';
  }
  window.__lxFixNav = fixNav;

  function bind() {
    const root = document.getElementById('lxRoot');
    if (!root) return;
    fixNav();
    window.addEventListener('resize', fixNav);
    window.addEventListener('scroll', fixNav, true);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', fixNav);
      window.visualViewport.addEventListener('scroll', fixNav);
    }
    root.setAttribute('data-theme', themeId());
    // لون المساحة بيجي كزوج (أساسي + فاتح) — الاتنين بيتظبطوا مع بعض، وإلا الدرجة التانية
    // تفضل على قيمة الثيمة (كانت بتطلع أزرق مع إن اللون بنفسجي).
    const acc0 = store.get('lab.accent', '#5F17F4');
    const pair0 = (ACCENTS.filter(function (x) { return x[0][0] === acc0; })[0] || [['#5F17F4', '#a78bfa']])[0];
    root.style.setProperty('--accent', pair0[0]);
    root.style.setProperty('--accent2', pair0[1]);
    pjLoad();
    root.addEventListener('click', function (e) {
      const t = e.target.closest ? e.target.closest('[data-nav],[data-go],[data-act],[data-open],[data-langnew],[data-langfilter],[data-tpl],[data-tplcat],[data-filter],[data-accent],[data-theme],[data-skill],[data-signin],[data-rename],[data-reload],[data-pref]') : null;
      if (!t || !root.contains(t)) return;
      const nav = t.getAttribute('data-nav');
      if (nav) { show(nav); return; }
      const go = t.getAttribute('data-go');
      if (go) { show(go); return; }
      const act = t.getAttribute('data-act');
      if (act === 'newproj') { openCreate(); return; }
      if (act === 'editor') { if (window.openCodeEditor) window.openCodeEditor(); return; }
      if (act === 'signout') {
        const c = sb();
        if (c) c.auth.signOut().then(function () {
          PROF.user = null; PJ.loaded = false; PJ.rows = [];
          show('settings'); toast('خرجت من حسابك — مشاريعك المحفوظة على السيرفر في مكانها.');
        });
        return;
      }
      const open = t.getAttribute('data-open');
      if (open) {
        const row = PJ.rows.filter(function (r) { return String(r.id) === String(open); })[0];
        if (row) openLabProject(row);
        return;
      }
      const ln = t.getAttribute('data-langnew');
      if (ln) { openCreate(ln); return; }
      const ml = t.getAttribute('data-morelang');
      if (ml) { openCreate(ml); return; }
      const lf = t.getAttribute('data-langfilter');
      if (lf) { PJ.lang = lf; show('projects'); return; }
      const tp = t.getAttribute('data-tpl');
      if (tp) {
        const tpl = TPLS.filter(function (x) { return x.id === tp; })[0];
        if (tpl) createProject(tpl.lang, tpl.name, tpl.code);
        return;
      }
      const tc = t.getAttribute('data-tplcat');
      if (tc) { tplCat = tc; show('templates'); return; }
      const fl = t.getAttribute('data-filter');
      if (fl) { PJ.lang = fl; const g = document.getElementById('projectsGrid'); const c2 = document.getElementById('projectFilters'); if (g) g.innerHTML = projectsGridHTML(); if (c2) c2.innerHTML = projectsChipsHTML(); return; }
      const ac = t.getAttribute('data-accent');
      if (ac) {
        store.set('lab.accent', ac);
        const pair = (ACCENTS.filter(function (x) { return x[0][0] === ac; })[0] || [['#5F17F4', '#a78bfa']])[0];
        root.style.setProperty('--accent', pair[0]);
        root.style.setProperty('--accent2', pair[1]);
        $$('.lx .accentDot').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-accent') === ac); });
        toast('لون مساحتك بقى ' + ac);
        return;
      }
      const th = t.getAttribute('data-theme');
      if (th) {
        if (window.edThemeSet) window.edThemeSet(th);
        root.setAttribute('data-theme', th);
        show('settings');
        toast('الثيم اتغيّر في الصفحات والمحرر.');
        return;
      }
      const sk = t.getAttribute('data-skill');
      if (sk) {
        let done = roadDone().slice();
        const i = done.indexOf(sk);
        if (i >= 0) done.splice(i, 1); else done.push(sk);
        store.set('lab.road', done);
        show('road');
        return;
      }
      if (t.hasAttribute('data-signin')) {
        const a = document.getElementById('authBtn');
        if (a) a.click();
        return;
      }
      const rn = t.getAttribute('data-rename');
      if (rn) { renameProject(rn); return; }
      if (t.hasAttribute('data-reload')) { pjLoad(true); return; }
      const pf = t.getAttribute('data-pref');
      if (pf) {
        const cur = !!prefGet(pf, true);
        prefSet(pf, !cur);
        t.classList.toggle('on', !cur);
        toast('اتحفظ الاختيار — بيشتغل في المحرر.');
      }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'projectSearch') {
        PJ.q = e.target.value || '';
        const g = document.getElementById('projectsGrid');
        if (g) g.innerHTML = projectsGridHTML();
        return;
      }
      if (e.target && e.target.id === 'setFs') {
        const v = Number(e.target.value) || 15;
        prefSet('fs', v);
        const lab = document.getElementById('setFsVal');
        if (lab) lab.textContent = v + 'px';
      }
    });
    root.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'projectSort') {
        PJ.sort = e.target.value || 'recent';
        const g = document.getElementById('projectsGrid');
        if (g) g.innerHTML = projectsGridHTML();
      }
    });
  }

  if (window.registerTool) window.registerTool('lab', 'Nexora Lab', 'code', { body: body, bind: bind });
  window.openLab = function () { if (window.openToolSafe) window.openToolSafe('lab'); };
})();
