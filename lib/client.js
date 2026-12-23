window.__ModuleLoader__.load({
  id: 'dsh-cognitive-memory',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;
    const PANEL_ID = 'cognitive-memory';
    const API = '/api/cognitive-memory';
    const STATUS = { active: '生效', contested: '冲突待确认', superseded: '已被取代', deprecated: '已删除' };
    const AQUA_CSS = [
      '@keyframes xfe-flow{0%{background-position:200% 0}100%{background-position:-200% 0}}',
      '@keyframes xfe-flowv{0%{background-position:0 200%}100%{background-position:0 -200%}}',
      '@keyframes xfe-borderflow{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}',
      '@keyframes xfe-sheen{0%,100%{transform:translateX(-140%) rotate(18deg);opacity:0}35%,65%{opacity:.55}50%{transform:translateX(280%) rotate(18deg)}}',
      '@keyframes xfe-ripple{0%,100%{opacity:.25;transform:scale(.96)}50%{opacity:.85;transform:scale(1.05)}}',
      '@keyframes xfe-travel{0%{left:6%;opacity:0}10%{opacity:1}90%{opacity:1}100%{left:94%;opacity:0}}',
      '@keyframes xfe-holo-ring{to{transform:rotate(360deg)}}',
      '@keyframes xfe-scanbeam{0%{transform:translateY(-120%)}100%{transform:translateY(360%)}}',
      '.xfe-shell::before{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(700px 340px at 50% 0%,rgba(40,150,255,.10),transparent 70%);z-index:0;}',
      '.xfe-main{position:relative;z-index:1;}',
      '.xfe-flowlink{position:relative;height:22px;margin:-4px 0 2px;display:flex;align-items:center;justify-content:center;overflow:visible;pointer-events:none;}',
      '.xfe-flowline{height:1.5px;width:78%;background:linear-gradient(90deg,transparent,rgba(79,227,255,.8),rgba(155,140,255,.8),rgba(255,211,110,.65),transparent);background-size:220% 100%;animation:xfe-flow 2.8s linear infinite;box-shadow:0 0 12px rgba(79,227,255,.5);}',
      '.xfe-flowdot{position:absolute;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:#8df4ff;box-shadow:0 0 10px #4fe3ff,0 0 22px rgba(79,227,255,.7);animation:xfe-travel 3.4s linear infinite;}',
      '.xfe-flowdot.d2{background:#c4b4ff;box-shadow:0 0 10px #8f8cff,0 0 22px rgba(143,140,255,.7);animation-delay:-1.15s;}',
      '.xfe-flowdot.d3{background:#ffe08a;box-shadow:0 0 10px #ffd36e,0 0 22px rgba(255,211,110,.6);animation-delay:-2.2s;}',
      '.xfe-card{position:relative;overflow:hidden;border-color:rgba(130,225,255,.32);background:linear-gradient(145deg,rgba(18,42,80,.56),rgba(7,16,34,.48) 48%,rgba(12,26,58,.54));backdrop-filter:blur(20px) saturate(145%);-webkit-backdrop-filter:blur(20px) saturate(145%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 28px rgba(80,200,255,.075),0 16px 42px rgba(0,0,0,.36),0 0 26px rgba(50,150,255,.10);transition:transform .38s cubic-bezier(.2,.8,.2,1),border-color .38s ease,box-shadow .38s ease;}',
      '.xfe-card::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(120deg,rgba(255,255,255,.32),rgba(110,235,255,.55) 24%,rgba(150,130,255,.45) 52%,rgba(255,220,150,.4) 78%,rgba(255,255,255,.24));background-size:260% 260%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;opacity:.6;animation:xfe-borderflow 8s linear infinite;pointer-events:none;z-index:2;}',
      '.xfe-card::after{content:"";position:absolute;left:-40%;top:-80%;width:46%;height:240%;background:linear-gradient(100deg,transparent,rgba(170,240,255,.10),rgba(255,255,255,.06),transparent);transform:rotate(18deg);animation:xfe-sheen 10s ease-in-out infinite;pointer-events:none;z-index:1;}',
      '.xfe-card:hover{transform:translateY(-2px);border-color:rgba(140,235,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 34px rgba(90,210,255,.12),0 20px 50px rgba(0,0,0,.44),0 0 36px rgba(70,190,255,.24);}',
      '.xfe-card:hover::before{opacity:1;filter:brightness(1.3);animation-duration:3.2s;}',
      '.xfe-card:hover::after{animation-duration:4.5s;}',
      '.xfe-card>*{position:relative;z-index:1;}',
      '.xfe-hero{overflow:hidden;backdrop-filter:blur(20px) saturate(145%);-webkit-backdrop-filter:blur(20px) saturate(145%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),inset 0 0 34px rgba(80,200,255,.08),0 14px 38px rgba(0,0,0,.36),0 0 36px rgba(50,150,255,.12);}',
      '.xfe-hero::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(115deg,rgba(255,255,255,.35),rgba(100,230,255,.55),rgba(140,120,255,.45),rgba(255,215,140,.4),rgba(255,255,255,.22));background-size:300% 300%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:xfe-borderflow 9s linear infinite;pointer-events:none;}',
      '.xfe-hero::after{background:radial-gradient(circle at 85% 20%,rgba(110,230,255,.22),transparent 55%);animation:xfe-ripple 5.5s ease-in-out infinite;}',
      '.xfe-stat{overflow:hidden;background:linear-gradient(140deg,rgba(20,48,90,.56),rgba(8,18,38,.46) 55%,rgba(14,30,64,.5));backdrop-filter:blur(18px) saturate(140%);-webkit-backdrop-filter:blur(18px) saturate(140%);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),inset 0 0 24px rgba(80,200,255,.065),0 12px 30px rgba(0,0,0,.32);border-color:rgba(120,220,255,.28);transition:transform .32s ease,box-shadow .32s ease,border-color .32s ease;}',
      '.xfe-stat:hover{transform:translateY(-2px);border-color:rgba(140,235,255,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 16px 38px rgba(0,0,0,.4),0 0 28px rgba(70,190,255,.22);}',
      '.xfe-stat::after{content:"";position:absolute;left:-30%;top:-100%;width:40%;height:280%;background:linear-gradient(100deg,transparent,rgba(170,240,255,.10),transparent);transform:rotate(18deg);animation:xfe-sheen 9s ease-in-out infinite;pointer-events:none;}',
      '.xfe-side{overflow:auto;backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),inset 0 0 30px rgba(80,190,255,.07),0 18px 50px rgba(0,0,0,.45),0 0 40px rgba(40,140,255,.14);}',
      '.xfe-side::after{content:"";position:absolute;right:1px;top:12%;bottom:12%;width:2px;border-radius:999px;background:linear-gradient(180deg,transparent,rgba(90,225,255,.7),rgba(150,130,255,.55),transparent);background-size:100% 200%;animation:xfe-flowv 3.6s linear infinite;filter:drop-shadow(0 0 7px rgba(90,220,255,.8));pointer-events:none;}',
      '.xfe-snippet,.xfe-item{backdrop-filter:blur(14px) saturate(135%);-webkit-backdrop-filter:blur(14px) saturate(135%);transition:border-color .3s ease,transform .3s ease,box-shadow .3s ease;}',
      '.xfe-item:hover,.xfe-snippet:hover{transform:translateY(-1px);border-color:rgba(120,225,255,.42);box-shadow:0 8px 24px rgba(0,0,0,.3),0 0 18px rgba(70,190,255,.16);}',
      '.xfe-btn{position:relative;overflow:hidden;}',
      '.xfe-btn::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(160,240,255,.28),transparent 60%);opacity:0;transition:opacity .25s ease;pointer-events:none;}',
      '.xfe-btn:hover::after{opacity:1;}',
      '.xfe-btn:active{transform:scale(.97);}',
      '.xfe-tab{position:relative;}',
      '.xfe-tab.active::after{content:"";position:absolute;right:8px;top:50%;width:4px;height:4px;margin-top:-2px;border-radius:50%;background:#7ff3ff;box-shadow:0 0 10px #7ff3ff,0 0 20px rgba(120,240,255,.7);animation:xfe-ripple 2.4s ease-in-out infinite;}',
      '.xfe-constellation::after{content:"";position:absolute;left:0;right:0;top:0;height:34%;background:linear-gradient(180deg,transparent,rgba(90,220,255,.10),rgba(140,230,255,.16),transparent);animation:xfe-scanbeam 5.2s linear infinite;pointer-events:none;}',
      '.xfe-signal-track{position:relative;}',
      '.xfe-signal-track>i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);background-size:200% 100%;animation:xfe-flow 2.2s linear infinite;}',
      '.xfe-persona-grid{display:grid;grid-template-columns:minmax(190px,.8fr) minmax(0,1.2fr);gap:16px;align-items:center;}',
      '.xfe-holo-stage{position:relative;height:236px;border-radius:14px;border:1px solid rgba(110,215,255,.22);background:radial-gradient(ellipse at 50% 45%,rgba(14,50,100,.6),rgba(4,10,24,.85));overflow:hidden;}',
      '.xfe-holo-svg{position:absolute;inset:0;width:100%;height:100%;}',
      '.xfe-holo-ring{transform-origin:110px 118px;animation:xfe-holo-ring 16s linear infinite;}',
      '.xfe-holo-scan{position:absolute;left:0;right:0;height:26%;top:0;background:linear-gradient(180deg,transparent,rgba(90,225,255,.14),transparent);animation:xfe-scanbeam 4.6s linear infinite;pointer-events:none;}',
      '.xfe-holo-caption{position:absolute;left:8px;right:8px;bottom:7px;text-align:center;font-size:10px;letter-spacing:1.6px;color:rgba(160,235,255,.72);text-shadow:0 0 10px rgba(80,210,255,.5);}',
      '.xfe-persona-stats{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;}',
      '.xfe-persona-line{display:flex;gap:8px;align-items:baseline;padding:6px 8px;margin-top:5px;border-radius:9px;background:rgba(10,26,52,.5);border:1px solid rgba(100,190,255,.14);}',
      '.xfe-persona-kind{flex:0 0 auto;font-size:9.5px;padding:1px 6px;border-radius:999px;border:1px solid rgba(100,220,255,.3);color:#8fe8ff;background:rgba(20,90,140,.25);}',
      '.xfe-persona-text{flex:1;font-size:11.5px;line-height:1.5;color:#d3edff;}',
      '.xfe-persona-conf{flex:0 0 auto;font-size:10px;color:rgba(255,215,140,.78);font-variant-numeric:tabular-nums;}',
      '@media (max-width:960px){.xfe-side::after{display:none;}.xfe-persona-grid{grid-template-columns:1fr;}}'
    ].join('\n');
    const PREMIUM_CSS = String.raw`
/* === MEMORY NEBULA · DEEP SPACE OBSERVATORY THEME === */
.xfe-root{position:relative!important;min-height:100%!important;height:auto!important;overflow:visible!important;color:#d8edff!important;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif!important;background:radial-gradient(ellipse 900px 500px at 14% -8%,rgba(34,120,255,.28),transparent 60%),radial-gradient(ellipse 820px 500px at 96% 8%,rgba(114,70,255,.22),transparent 62%),radial-gradient(ellipse 720px 460px at 52% 108%,rgba(0,195,235,.12),transparent 62%),linear-gradient(180deg,#030812 0%,#050c1c 48%,#030812 100%)!important;background-attachment:local!important;}
.xfe-root::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(90,180,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(90,180,255,.045) 1px,transparent 1px);background-size:46px 46px;z-index:0!important;}
.xfe-root::after{display:none!important;content:none!important;}
.xfe-backdrop{position:absolute!important;inset:0!important;overflow:hidden!important;pointer-events:none!important;z-index:0!important;opacity:.9!important;}
.xfe-glow{position:absolute;border-radius:50%;filter:blur(90px);opacity:.42;animation:none!important;}
.xfe-glow-a{width:520px;height:520px;left:-150px;top:-170px;background:radial-gradient(circle,#0f6dff 0%,transparent 65%);}
.xfe-glow-b{width:620px;height:620px;right:-220px;top:60px;background:radial-gradient(circle,#7a36ff 0%,transparent 65%);}
.xfe-stars{position:absolute;inset:-30%;opacity:.5;animation:none!important;}
.xfe-stars-a{background-image:radial-gradient(1px 1px at 22px 34px,rgba(200,240,255,.9),transparent),radial-gradient(1px 1px at 132px 88px,rgba(130,220,255,.75),transparent),radial-gradient(1.5px 1.5px at 242px 148px,rgba(255,255,255,.85),transparent),radial-gradient(1px 1px at 310px 60px,rgba(255,225,160,.7),transparent);background-size:360px 300px;}
.xfe-stars-b{background-image:radial-gradient(1px 1px at 60px 120px,rgba(150,210,255,.65),transparent),radial-gradient(1.5px 1.5px at 180px 30px,rgba(190,170,255,.7),transparent),radial-gradient(1px 1px at 290px 210px,rgba(255,255,255,.6),transparent);background-size:420px 360px;}
.xfe-shell{position:relative!important;z-index:1!important;max-width:1480px!important;margin:0 auto!important;padding:20px 24px 36px!important;display:grid!important;grid-template-columns:224px minmax(0,1fr)!important;gap:20px!important;align-items:start!important;box-sizing:border-box!important;color:#d8edff!important;}
.xfe-shell::before,.xfe-shell::after{display:none!important;content:none!important;}
.xfe-side{position:sticky!important;top:14px!important;align-self:start!important;z-index:5!important;display:flex!important;flex-direction:column!important;gap:14px;width:100%!important;min-width:0!important;box-sizing:border-box!important;max-height:calc(100vh - 28px);overflow:auto!important;padding:18px 12px!important;border-radius:20px!important;border:1px solid rgba(100,220,255,.28)!important;background:linear-gradient(180deg,rgba(9,23,48,.97),rgba(3,9,22,.98))!important;box-shadow:0 24px 60px rgba(0,0,0,.48),0 0 36px rgba(45,160,255,.18),inset 0 1px 0 rgba(170,235,255,.16)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
.xfe-side::after{display:none!important;content:none!important;}
.xfe-brand{display:flex!important;align-items:center;gap:11px;padding:2px 4px 14px!important;border-bottom:1px solid rgba(100,210,255,.16)!important;}
.xfe-brand-orb{width:36px!important;height:36px!important;flex:0 0 36px!important;border-radius:50%!important;position:relative;background:radial-gradient(circle at 32% 28%,#dcffff 0 8%,#5fe6ff 18%,#4a7dff 46%,#7b3dff 72%,#0a1530 100%)!important;box-shadow:0 0 18px rgba(90,225,255,.75),0 0 42px rgba(90,120,255,.45)!important;animation:none!important;}
.xfe-brand-orb::after{content:"";position:absolute;inset:9px;border-radius:50%;background:transparent!important;border:1px solid rgba(210,250,255,.45);box-shadow:inset 0 0 10px rgba(100,230,255,.45)!important;}
.xfe-brand-title{font-family:"Bahnschrift","DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:16px!important;font-weight:700!important;letter-spacing:.12em!important;color:#eaf8ff!important;text-shadow:0 0 16px rgba(85,220,255,.55)!important;background:none!important;-webkit-text-fill-color:#eaf8ff!important;white-space:nowrap;}
.xfe-brand-sub{font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;font-size:8.5px!important;letter-spacing:.2em!important;color:rgba(130,220,255,.62)!important;margin-top:4px!important;white-space:nowrap;}
.xfe-side-label{font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;font-size:9px!important;letter-spacing:.22em!important;color:rgba(120,210,255,.55)!important;padding:2px 6px 0!important;text-transform:uppercase;}
.xfe-side .xfe-tabs{display:flex!important;flex-direction:column!important;gap:4px!important;padding:0!important;border:0!important;background:transparent!important;margin:0!important;}
.xfe-side .xfe-tab{position:relative!important;width:100%!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px;text-align:left!important;padding:10px 12px!important;border-radius:10px!important;border:1px solid transparent!important;background:transparent!important;color:rgba(170,215,245,.72)!important;font-size:12.5px!important;font-weight:500!important;letter-spacing:.02em!important;transition:background .18s ease,color .18s ease,border-color .18s ease!important;cursor:pointer;}
.xfe-side .xfe-tab:hover{background:rgba(70,170,255,.09)!important;color:#e0f8ff!important;border-color:rgba(100,220,255,.18)!important;}
.xfe-side .xfe-tab.active{background:linear-gradient(90deg,rgba(70,210,255,.20),rgba(100,90,255,.08))!important;color:#f0fcff!important;border-color:rgba(110,230,255,.44)!important;box-shadow:inset 0 0 0 1px rgba(110,230,255,.08),0 0 18px rgba(60,190,255,.16)!important;}
.xfe-side .xfe-tab.active::before{content:"";position:absolute;left:0;top:20%;bottom:20%;width:2px;border-radius:0 2px 2px 0;background:#72ecff;box-shadow:0 0 10px #72ecff;pointer-events:none;}
.xfe-side .xfe-tab.active::after{display:none!important;content:none!important;}
.xfe-side-stats{display:flex!important;flex-direction:column!important;gap:8px;padding-top:12px!important;border-top:1px solid rgba(100,210,255,.14)!important;}
.xfe-side-stat{display:flex!important;justify-content:space-between;gap:8px;font-size:10.5px!important;color:rgba(160,210,235,.62)!important;}
.xfe-side-stat b{color:#bdf4ff!important;font-weight:600!important;font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;text-shadow:0 0 12px rgba(80,220,255,.45);}
.xfe-side-glow{display:none!important;}
.xfe-main{position:relative!important;z-index:2!important;display:flex!important;flex-direction:column!important;gap:16px!important;min-width:0!important;width:100%!important;}
.xfe-topbar{display:flex!important;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:10px 14px!important;border-radius:14px!important;border:1px solid rgba(100,210,255,.18)!important;background:rgba(6,16,36,.82)!important;backdrop-filter:none!important;box-shadow:0 8px 24px rgba(0,0,0,.26),inset 0 1px 0 rgba(170,235,255,.08)!important;}
.xfe-pill{display:inline-flex;align-items:center;gap:4px;padding:4px 10px!important;border-radius:999px!important;font-size:10.5px!important;border:1px solid rgba(100,220,255,.22)!important;background:rgba(30,80,150,.24)!important;color:rgba(205,240,255,.86)!important;box-shadow:none!important;}
.xfe-pill.gold{color:#ffe3a8!important;border-color:rgba(255,205,120,.32)!important;background:rgba(255,190,90,.10)!important;}
.xfe-pill.mint{color:#a9f7d8!important;border-color:rgba(110,230,180,.30)!important;background:rgba(80,220,170,.10)!important;}
.xfe-pill.violet{color:#d8d1ff!important;border-color:rgba(160,145,255,.32)!important;background:rgba(130,110,255,.12)!important;}
.xfe-hero{position:relative!important;display:flex!important;align-items:center;gap:18px;overflow:hidden!important;border:1px solid rgba(95,210,255,.26)!important;border-radius:22px!important;padding:22px 24px!important;margin:0!important;background:linear-gradient(135deg,rgba(10,28,60,.94),rgba(4,11,28,.97))!important;box-shadow:0 18px 50px rgba(0,0,0,.42),0 0 40px rgba(40,140,255,.12),inset 0 1px 0 rgba(180,240,255,.12)!important;}
.xfe-hero::before{display:block!important;content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(120deg,rgba(110,235,255,.45),rgba(130,110,255,.28) 35%,rgba(255,220,150,.20) 70%,rgba(110,235,255,.35));background-size:260% 260%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;opacity:.55;z-index:0;animation:none!important;}
.xfe-hero::after{content:"";position:absolute;right:-100px;top:-120px;width:340px;height:340px;border-radius:50%;background:radial-gradient(circle,rgba(80,200,255,.22),transparent 68%)!important;border:0!important;box-shadow:none!important;animation:none!important;pointer-events:none;z-index:0;}
.xfe-hero>*{position:relative;z-index:2!important;}
.xfe-hero-orb{width:48px!important;height:48px!important;flex:0 0 48px!important;border-radius:50%!important;background:radial-gradient(circle at 32% 28%,#dcffff 0 8%,#5fe6ff 18%,#4a7dff 46%,#7b3dff 72%,#0a1530 100%)!important;box-shadow:0 0 20px rgba(90,225,255,.75),0 0 46px rgba(90,120,255,.42)!important;position:relative;}
.xfe-hero-orb::after{content:"";position:absolute;inset:12px;border-radius:50%;background:transparent!important;border:1px solid rgba(210,250,255,.45);box-shadow:inset 0 0 10px rgba(100,230,255,.45)!important;}
.xfe-hero .xfe-title,.xfe-title{font-family:"Bahnschrift","DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:28px!important;font-weight:700!important;letter-spacing:.04em!important;line-height:1.2!important;color:#eefaff!important;background:none!important;-webkit-text-fill-color:#eefaff!important;text-shadow:0 0 24px rgba(80,210,255,.45)!important;}
.xfe-hero .xfe-sub,.xfe-sub{font-size:12.5px!important;line-height:1.85!important;color:rgba(178,214,238,.78)!important;max-width:780px!important;}
.xfe-hero .xfe-kicker,.xfe-kicker{font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;font-size:9.5px!important;letter-spacing:.22em!important;color:rgba(110,225,255,.75)!important;text-transform:uppercase;font-weight:500!important;}
.xfe-card{position:relative!important;overflow:hidden!important;border:1px solid rgba(95,210,255,.20)!important;border-radius:18px!important;padding:20px 22px!important;background:linear-gradient(160deg,rgba(11,25,50,.94),rgba(4,11,26,.95))!important;box-shadow:0 16px 40px rgba(0,0,0,.36),inset 0 1px 0 rgba(160,235,255,.10)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;color:#d8edff!important;transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease!important;animation:none!important;}
.xfe-card::before{display:block!important;content:""!important;position:absolute!important;left:0!important;right:0!important;top:0!important;inset:0 0 auto 0!important;width:auto!important;height:1px!important;padding:0!important;border-radius:0!important;background:linear-gradient(90deg,transparent,rgba(110,230,255,.6),rgba(150,120,255,.38),transparent)!important;background-size:auto!important;-webkit-mask:none!important;mask:none!important;opacity:.8!important;z-index:0!important;pointer-events:none!important;animation:none!important;}
.xfe-card::after{display:none!important;content:none!important;}
.xfe-card:hover{transform:translateY(-1px)!important;border-color:rgba(110,225,255,.42)!important;box-shadow:0 20px 50px rgba(0,0,0,.42),0 0 28px rgba(50,160,255,.16)!important;}
.xfe-card>*{position:relative!important;z-index:2!important;}
.xfe-card h3{font-family:"Bahnschrift","DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:13.5px!important;font-weight:600!important;letter-spacing:.05em!important;color:#e8f8ff!important;text-transform:none!important;margin:0 0 12px!important;text-shadow:0 0 14px rgba(80,210,255,.26);}
.xfe-card-head{display:flex!important;align-items:center!important;justify-content:space-between;gap:8px;margin-bottom:12px!important;font-size:12px!important;font-weight:600!important;letter-spacing:.09em!important;color:#e6f8ff!important;}
.xfe-card-head .xfe-kicker{font-size:9px!important;letter-spacing:.16em!important;color:rgba(120,215,255,.55)!important;font-weight:500!important;}
.xfe-stat{overflow:hidden!important;border-radius:14px!important;border:1px solid rgba(95,210,255,.20)!important;background:linear-gradient(150deg,rgba(12,32,66,.80),rgba(4,11,26,.90))!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 10px 28px rgba(0,0,0,.32),inset 0 1px 0 rgba(170,235,255,.10)!important;animation:none!important;transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease!important;}
.xfe-stat::after{display:none!important;content:none!important;}
.xfe-stat:hover{transform:translateY(-1px)!important;border-color:rgba(110,225,255,.42)!important;box-shadow:0 14px 34px rgba(0,0,0,.4),0 0 24px rgba(50,160,255,.16)!important;}
.xfe-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px;border:1px solid rgba(100,220,255,.28)!important;background:rgba(20,60,120,.34)!important;color:#dff6ff!important;border-radius:9px!important;padding:7px 12px!important;font-size:12px!important;font-weight:500!important;cursor:pointer;transition:all .18s ease;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)!important;font-family:inherit!important;}
.xfe-btn:hover:not(:disabled){background:rgba(30,100,190,.45)!important;border-color:rgba(120,235,255,.60)!important;color:#ffffff!important;box-shadow:0 0 18px rgba(60,180,255,.25)!important;}
.xfe-btn.primary{background:linear-gradient(135deg,#5fe6ff,#4b8dff 55%,#8c6bff)!important;color:#05101f!important;border-color:transparent!important;font-weight:700!important;box-shadow:0 0 20px rgba(70,170,255,.28)!important;}
.xfe-btn.danger{background:rgba(160,40,60,.22)!important;border-color:rgba(255,110,130,.36)!important;color:#ffb3bd!important;}
.xfe-btn:disabled{opacity:.42!important;cursor:not-allowed!important;}
.xfe-input{background:rgba(4,12,26,.86)!important;border:1px solid rgba(90,200,255,.25)!important;color:#e2f4ff!important;border-radius:9px!important;padding:7px 10px!important;font-size:12px!important;outline:none!important;}
.xfe-input:focus{border-color:rgba(110,235,255,.70)!important;box-shadow:0 0 0 2px rgba(60,180,255,.18),0 0 16px rgba(60,180,255,.25)!important;}
.xfe-dash{display:grid!important;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr)!important;gap:16px!important;margin-bottom:16px!important;align-items:start!important;}
.xfe-item{background:rgba(12,30,58,.58)!important;border:1px solid rgba(90,200,255,.12)!important;border-radius:12px!important;padding:11px 13px!important;margin-bottom:8px!important;color:#d6edff!important;}
.xfe-item:hover{border-color:rgba(105,225,255,.30)!important;background:rgba(18,45,80,.62)!important;}
.xfe-help{font-size:11.5px!important;line-height:1.75!important;color:rgba(176,212,238,.74)!important;}
.xfe-muted{font-size:11px!important;color:rgba(140,185,220,.56)!important;}
.xfe-bar{height:6px!important;border-radius:999px!important;background:rgba(90,160,255,.14)!important;overflow:hidden;}
.xfe-bar>i{display:block!important;height:100%!important;border-radius:inherit!important;background:linear-gradient(90deg,#3fe0ff,#6fa8ff,#b18cff)!important;box-shadow:0 0 12px rgba(80,200,255,.55)!important;}
.xfe-chip,.xfe-badge{border:1px solid rgba(100,220,255,.25)!important;background:rgba(30,80,140,.28)!important;color:#c8edff!important;border-radius:999px!important;padding:2px 8px!important;font-size:10px!important;}
.xfe-chip.free{color:#8ff5c9!important;border-color:rgba(80,230,180,.40)!important;}
.xfe-chip.cost{color:#ffd58a!important;border-color:rgba(255,190,100,.42)!important;}
.xfe-snippet{display:flex!important;gap:10px;padding:11px 12px!important;border:1px solid rgba(90,200,255,.12)!important;border-radius:12px!important;background:rgba(12,30,58,.45)!important;}
.xfe-snippet-tag{display:inline-flex;align-items:center;padding:2px 8px!important;border-radius:999px!important;border:1px solid rgba(100,220,255,.25)!important;background:rgba(40,110,180,.22)!important;color:#bfeeff!important;font-size:10px!important;}
.xfe-bmap{border:1px solid rgba(95,205,255,.22)!important;border-radius:16px!important;background:radial-gradient(circle at 50% 45%,rgba(18,48,94,.70),rgba(3,8,20,.96))!important;overflow:hidden!important;}
.xfe-bmap-line{stroke:rgba(100,200,255,.25)!important;}
.xfe-bmap-node{fill:#5fe8ff!important;}
.xfe-bmap-node.focus{fill:#ffe08a!important;filter:drop-shadow(0 0 8px #ffd36e)!important;}
.xfe-bmap-node.path{fill:#ff9d6c!important;filter:drop-shadow(0 0 10px #ffb36b)!important;}
.xfe-toggle{display:flex!important;gap:12px;align-items:flex-start;padding:10px 0!important;border-bottom:1px solid rgba(100,190,255,.11)!important;cursor:pointer;}
.xfe-flowline{background:linear-gradient(90deg,transparent,rgba(79,227,255,.8),rgba(155,140,255,.8),rgba(255,211,110,.65),transparent)!important;animation:none!important;}
.xfe-flowdot{animation:none!important;}
.xfe-backdrop,.xfe-glow,.xfe-stars{animation:none!important;}
.xfe-shell ::-webkit-scrollbar{width:7px;height:7px;}
.xfe-shell ::-webkit-scrollbar-thumb{background:rgba(90,200,255,.22);border-radius:999px;}
@media (max-width:1180px){.xfe-shell{grid-template-columns:200px minmax(0,1fr)!important;gap:14px!important;padding:14px 16px 28px!important;} .xfe-side{padding:14px 10px!important;}}
@media (max-width:820px){.xfe-shell{grid-template-columns:180px minmax(0,1fr)!important;gap:12px!important;padding:12px!important;} .xfe-side{position:relative!important;top:0!important;max-height:none!important;} .xfe-dash{grid-template-columns:1fr!important;} .xfe-hero{padding:16px!important;} .xfe-hero .xfe-title{font-size:22px!important;}}
@media (max-width:640px){.xfe-shell{grid-template-columns:1fr!important;} .xfe-side{display:flex!important;flex-direction:column!important;} .xfe-side .xfe-tabs{flex-direction:row!important;flex-wrap:wrap!important;} .xfe-side .xfe-tab{width:auto!important;flex:0 0 auto;}}
/* === ORBITAL OBSERVATORY · FINAL THEME (teal/amber/magenta, sharp HUD, static, scrollable) === */
.xfe-root{height:100%!important;max-height:100%!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important;background:radial-gradient(ellipse 820px 460px at 10% -10%,rgba(62,255,214,.18),transparent 60%),radial-gradient(ellipse 760px 480px at 98% 0%,rgba(255,182,98,.14),transparent 58%),radial-gradient(ellipse 700px 460px at 55% 110%,rgba(255,100,201,.10),transparent 62%),linear-gradient(180deg,#010508 0%,#031017 45%,#010508 100%)!important;color:#d8f7f2!important;}
.xfe-root::before{background-image:linear-gradient(rgba(94,245,220,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(94,245,220,.045) 1px,transparent 1px)!important;background-size:52px 52px!important;opacity:.8!important;}
.xfe-backdrop{position:absolute!important;inset:0!important;min-height:100%!important;overflow:hidden!important;pointer-events:none!important;z-index:0!important;}
.xfe-glow{filter:none!important;animation:none!important;opacity:.9!important;}
.xfe-glow-a{background:radial-gradient(circle,rgba(28,235,205,.22) 0%,rgba(28,235,205,.08) 34%,transparent 68%)!important;}
.xfe-glow-b{background:radial-gradient(circle,rgba(255,170,90,.16) 0%,rgba(255,100,200,.08) 40%,transparent 70%)!important;}
.xfe-stars{opacity:.45!important;animation:none!important;}
.xfe-shell{position:relative!important;z-index:1!important;max-width:1520px!important;padding:18px 22px 34px!important;grid-template-columns:216px minmax(0,1fr)!important;gap:18px!important;align-items:start!important;}
.xfe-side{position:sticky!important;top:14px!important;z-index:5!important;max-height:calc(100vh - 28px)!important;padding:16px 10px!important;border-radius:4px!important;border:1px solid rgba(93,245,214,.26)!important;background:linear-gradient(180deg,rgba(4,22,28,.97),rgba(1,8,12,.99))!important;box-shadow:0 18px 44px rgba(0,0,0,.5),0 0 26px rgba(44,210,190,.10),inset 0 1px 0 rgba(170,255,240,.12)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;overflow-y:auto!important;overflow-x:hidden!important;}
.xfe-side::before{content:"";position:absolute;left:0;top:0;bottom:0;width:2px;background:linear-gradient(180deg,#5df5d6,rgba(93,245,214,.08) 45%,rgba(255,196,107,.65))!important;box-shadow:0 0 12px rgba(93,245,214,.45);pointer-events:none;}
.xfe-brand{gap:10px!important;padding:2px 4px 13px!important;border-bottom:1px solid rgba(93,245,214,.16)!important;}
.xfe-brand-orb{width:34px!important;height:34px!important;flex:0 0 34px!important;position:relative!important;background:radial-gradient(circle at 36% 30%,#f2fffd 0 7%,#7afbe4 15%,#167f86 38%,#042028 68%,#010508 100%)!important;border:1px solid rgba(147,255,238,.62)!important;box-shadow:0 0 12px rgba(93,245,214,.65),inset 0 0 16px rgba(93,245,214,.28),0 0 34px rgba(20,180,190,.22)!important;}
.xfe-brand-orb::before{content:"";position:absolute;left:-7px!important;right:-7px!important;top:50%!important;height:9px!important;margin-top:-4.5px!important;border-radius:50%!important;border:1px solid rgba(255,196,107,.72)!important;transform:rotate(-22deg)!important;box-shadow:0 0 8px rgba(255,196,107,.35)!important;pointer-events:none;}
.xfe-brand-orb::after{content:"";position:absolute;inset:10px!important;border-radius:50%!important;border:1px solid rgba(230,255,250,.35)!important;background:transparent!important;box-shadow:inset 0 0 8px rgba(93,245,214,.35)!important;}
.xfe-brand-title{font-family:"Bahnschrift","DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:15px!important;font-weight:700!important;letter-spacing:.10em!important;color:#effffb!important;text-shadow:0 0 16px rgba(93,245,214,.35)!important;background:none!important;-webkit-text-fill-color:#effffb!important;}
.xfe-brand-sub{font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;font-size:8px!important;letter-spacing:.18em!important;color:rgba(255,196,107,.62)!important;}
.xfe-side-label{font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;font-size:8.5px!important;letter-spacing:.2em!important;color:rgba(93,245,214,.50)!important;padding:2px 7px 0!important;}
.xfe-side .xfe-tabs{gap:3px!important;}
.xfe-side .xfe-tab{position:relative!important;padding:9px 12px!important;border-radius:2px!important;border:1px solid transparent!important;background:transparent!important;color:rgba(170,224,218,.68)!important;font-size:12px!important;letter-spacing:.05em!important;transition:background .15s ease,color .15s ease,border-color .15s ease!important;}
.xfe-side .xfe-tab:hover{background:rgba(93,245,214,.06)!important;border-color:rgba(93,245,214,.16)!important;color:#eafffb!important;}
.xfe-side .xfe-tab.active{background:linear-gradient(90deg,rgba(93,245,214,.16),rgba(255,196,107,.04) 70%,transparent)!important;border-color:rgba(93,245,214,.34)!important;border-left:2px solid #5df5d6!important;color:#f2fffc!important;box-shadow:none!important;}
.xfe-side .xfe-tab.active::before,.xfe-side .xfe-tab.active::after{display:none!important;content:none!important;}
.xfe-side-stats{border-top:1px solid rgba(93,245,214,.14)!important;gap:7px!important;padding-top:11px!important;}
.xfe-side-stat{font-size:10px!important;color:rgba(150,205,200,.60)!important;letter-spacing:.02em!important;}
.xfe-side-stat b{color:#9ff9e8!important;font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;text-shadow:0 0 10px rgba(93,245,214,.35)!important;}
.xfe-topbar{border-radius:2px!important;border:1px solid rgba(93,245,214,.20)!important;border-left:3px solid #ffc46b!important;background:rgba(2,14,20,.86)!important;box-shadow:0 8px 22px rgba(0,0,0,.32),inset 0 1px 0 rgba(170,255,240,.08)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
.xfe-pill{border-radius:2px!important;border:1px solid rgba(93,245,214,.22)!important;background:rgba(8,40,46,.55)!important;color:rgba(210,255,248,.86)!important;font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;font-size:9.5px!important;letter-spacing:.04em!important;}
.xfe-pill.gold{color:#ffe0a8!important;border-color:rgba(255,196,107,.38)!important;background:rgba(255,180,80,.10)!important;}
.xfe-pill.mint{color:#9ff9e8!important;border-color:rgba(93,245,214,.38)!important;background:rgba(60,220,190,.10)!important;}
.xfe-pill.violet{color:#ffb4e5!important;border-color:rgba(255,120,210,.36)!important;background:rgba(255,90,190,.10)!important;}
.xfe-hero{border-radius:3px!important;border:1px solid rgba(93,245,214,.28)!important;border-left:3px solid #5df5d6!important;padding:20px 22px!important;background:linear-gradient(135deg,rgba(4,28,34,.96),rgba(1,8,12,.98))!important;box-shadow:0 16px 42px rgba(0,0,0,.45),0 0 28px rgba(45,210,185,.10),inset 0 1px 0 rgba(200,255,248,.10)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
.xfe-hero::before{display:block!important;content:""!important;position:absolute!important;left:0!important;right:0!important;top:0!important;bottom:auto!important;height:1px!important;padding:0!important;border-radius:0!important;background:linear-gradient(90deg,transparent,rgba(93,245,214,.65),rgba(255,196,107,.45),transparent)!important;-webkit-mask:none!important;mask:none!important;opacity:.85!important;z-index:0!important;pointer-events:none!important;animation:none!important;}
.xfe-hero::after{background:radial-gradient(circle,rgba(255,196,107,.16),transparent 68%)!important;animation:none!important;right:-90px!important;top:-110px!important;}
.xfe-hero-orb{position:relative!important;width:44px!important;height:44px!important;flex:0 0 44px!important;background:radial-gradient(circle at 36% 30%,#f2fffd 0 7%,#7afbe4 15%,#167f86 38%,#042028 68%,#010508 100%)!important;border:1px solid rgba(147,255,238,.62)!important;box-shadow:0 0 16px rgba(93,245,214,.6),0 0 38px rgba(20,180,190,.25)!important;}
.xfe-hero-orb::before{content:""!important;position:absolute!important;left:-9px!important;right:-9px!important;top:50%!important;height:11px!important;margin-top:-5.5px!important;border-radius:50%!important;border:1px solid rgba(255,196,107,.72)!important;transform:rotate(-22deg)!important;box-shadow:0 0 8px rgba(255,196,107,.35)!important;pointer-events:none!important;}
.xfe-hero-orb::after{inset:12px!important;border:1px solid rgba(230,255,250,.35)!important;box-shadow:inset 0 0 8px rgba(93,245,214,.35)!important;}
.xfe-title{font-family:"Bahnschrift","DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif!important;letter-spacing:.08em!important;color:#f0fffc!important;text-shadow:0 0 22px rgba(93,245,214,.28)!important;}
.xfe-sub{color:rgba(176,228,220,.74)!important;}
.xfe-kicker{font-family:"Cascadia Code","JetBrains Mono",Consolas,monospace!important;color:rgba(255,196,107,.70)!important;}
.xfe-card{border-radius:4px!important;padding:18px 20px!important;border:1px solid rgba(93,245,214,.18)!important;background:linear-gradient(158deg,rgba(5,24,31,.96),rgba(1,8,13,.98))!important;box-shadow:0 14px 34px rgba(0,0,0,.42),inset 0 1px 0 rgba(170,255,240,.07)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
.xfe-card::before{display:block!important;content:""!important;position:absolute!important;left:0!important;right:0!important;top:0!important;bottom:auto!important;height:1px!important;background:linear-gradient(90deg,rgba(93,245,214,.65),rgba(93,245,214,.10) 55%,transparent)!important;-webkit-mask:none!important;mask:none!important;opacity:.8!important;z-index:0!important;pointer-events:none!important;animation:none!important;}
.xfe-card::after{display:block!important;content:""!important;position:absolute!important;left:6px!important;right:6px!important;top:6px!important;bottom:6px!important;width:auto!important;height:auto!important;transform:none!important;pointer-events:none!important;z-index:1!important;animation:none!important;opacity:.55!important;background:linear-gradient(#5df5d6,#5df5d6) left top/9px 1px no-repeat,linear-gradient(#5df5d6,#5df5d6) left top/1px 9px no-repeat,linear-gradient(#ffc46b,#ffc46b) right bottom/9px 1px no-repeat,linear-gradient(#ffc46b,#ffc46b) right bottom/1px 9px no-repeat!important;}
.xfe-card:hover{transform:none!important;border-color:rgba(93,245,214,.36)!important;box-shadow:0 16px 38px rgba(0,0,0,.45),0 0 22px rgba(45,210,185,.10)!important;}
.xfe-card h3{font-family:"Bahnschrift","DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif!important;letter-spacing:.06em!important;color:#eafffb!important;text-shadow:0 0 12px rgba(93,245,214,.20)!important;}
.xfe-card-head{color:#eafffb!important;border-bottom:1px solid rgba(93,245,214,.12)!important;padding-bottom:9px!important;}
.xfe-card-head .xfe-kicker{color:rgba(255,196,107,.58)!important;}
.xfe-stat{border-radius:3px!important;border:1px solid rgba(93,245,214,.18)!important;background:linear-gradient(150deg,rgba(5,26,33,.86),rgba(1,8,13,.94))!important;box-shadow:0 10px 26px rgba(0,0,0,.38)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
.xfe-stat::after{display:none!important;content:none!important;}
.xfe-btn{border-radius:2px!important;border:1px solid rgba(93,245,214,.28)!important;background:rgba(8,44,50,.55)!important;color:#d9fffa!important;font-size:11.5px!important;padding:7px 12px!important;letter-spacing:.02em!important;box-shadow:none!important;transition:background .15s ease,border-color .15s ease,color .15s ease!important;}
.xfe-btn:hover:not(:disabled){background:rgba(18,72,76,.72)!important;border-color:rgba(93,245,214,.58)!important;color:#ffffff!important;box-shadow:0 0 16px rgba(45,210,185,.16)!important;}
.xfe-btn.primary{background:linear-gradient(135deg,#6ef9df,#2bc9bd)!important;color:#021316!important;border-color:transparent!important;font-weight:700!important;box-shadow:0 0 18px rgba(93,245,214,.22)!important;}
.xfe-btn.danger{background:rgba(120,20,60,.30)!important;border-color:rgba(255,105,165,.38)!important;color:#ffb7d6!important;}
.xfe-input{border-radius:2px!important;border:1px solid rgba(93,245,214,.24)!important;background:rgba(1,10,14,.9)!important;color:#e2fffa!important;padding:7px 10px!important;font-size:12px!important;}
.xfe-input:focus{border-color:rgba(93,245,214,.68)!important;box-shadow:0 0 0 2px rgba(93,245,214,.12)!important;}
.xfe-item,.xfe-snippet{border-radius:2px!important;border:1px solid rgba(93,245,214,.12)!important;border-left:2px solid rgba(93,245,214,.30)!important;background:rgba(5,24,31,.62)!important;color:#d6f8f3!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transition:none!important;animation:none!important;padding:11px 13px!important;}
.xfe-item:hover,.xfe-snippet:hover{border-color:rgba(93,245,214,.28)!important;border-left-color:#ffc46b!important;background:rgba(8,34,42,.72)!important;box-shadow:none!important;transform:none!important;}
.xfe-help{color:rgba(168,220,214,.74)!important;font-size:11.5px!important;line-height:1.75!important;}
.xfe-muted{color:rgba(130,190,184,.58)!important;font-size:11px!important;}
.xfe-bar{height:5px!important;border-radius:0!important;background:rgba(93,245,214,.12)!important;}
.xfe-bar>i{background:linear-gradient(90deg,#5df5d6,#ffc46b)!important;box-shadow:0 0 10px rgba(93,245,214,.35)!important;border-radius:0!important;}
.xfe-chip,.xfe-badge{border-radius:2px!important;border:1px solid rgba(93,245,214,.22)!important;background:rgba(8,42,48,.55)!important;color:#cffcf5!important;font-size:9.5px!important;}
.xfe-chip.free{color:#9ff9e8!important;border-color:rgba(93,245,214,.38)!important;}
.xfe-chip.cost{color:#ffe0a8!important;border-color:rgba(255,196,107,.42)!important;}
.xfe-bmap{border-radius:3px!important;border:1px solid rgba(93,245,214,.20)!important;background:radial-gradient(circle at 50% 45%,rgba(6,42,48,.75),rgba(1,7,12,.97))!important;}
.xfe-bmap-node{fill:#5df5d6!important;}
.xfe-bmap-node.focus{fill:#ffc46b!important;filter:drop-shadow(0 0 8px rgba(255,196,107,.8))!important;}
.xfe-bmap-node.path{fill:#ff7acb!important;filter:drop-shadow(0 0 10px rgba(255,122,203,.7))!important;}
.xfe-toggle{border-bottom:1px solid rgba(93,245,214,.11)!important;}
.xfe-shell ::-webkit-scrollbar{width:8px;height:8px;}
.xfe-shell ::-webkit-scrollbar-track{background:rgba(2,12,16,.6);}
.xfe-shell ::-webkit-scrollbar-thumb{background:linear-gradient(180deg,rgba(93,245,214,.45),rgba(255,196,107,.35));border-radius:0;}
.xfe-root *,.xfe-root *::before,.xfe-root *::after{animation:none!important;}
.xfe-card,.xfe-stat,.xfe-hero,.xfe-side,.xfe-topbar,.xfe-item,.xfe-snippet{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
@media (max-width:1180px){.xfe-shell{grid-template-columns:196px minmax(0,1fr)!important;gap:14px!important;padding:14px 16px 28px!important;} .xfe-side{padding:13px 9px!important;}}
@media (max-width:900px){.xfe-shell{grid-template-columns:176px minmax(0,1fr)!important;gap:12px!important;padding:12px!important;} .xfe-side{position:relative!important;top:0!important;max-height:none!important;} .xfe-dash{grid-template-columns:1fr!important;} .xfe-hero{padding:16px!important;} .xfe-hero .xfe-title{font-size:22px!important;}}
@media (max-width:620px){.xfe-shell{grid-template-columns:1fr!important;} .xfe-side{display:flex!important;flex-direction:column!important;} .xfe-side .xfe-tabs{flex-direction:row!important;flex-wrap:wrap!important;} .xfe-side .xfe-tab{width:auto!important;flex:0 0 auto;}}
/* === LIQUID NEBULA · animated deep-space glass layer (final overrides) === */
@keyframes xfe-orbit{from{transform:rotate(-22deg)}to{transform:rotate(338deg)}}
.xfe-root{background:radial-gradient(ellipse 1000px 560px at 8% -12%,rgba(60,130,255,.32),transparent 60%),radial-gradient(ellipse 900px 560px at 96% 2%,rgba(150,80,255,.28),transparent 62%),radial-gradient(ellipse 800px 520px at 52% 112%,rgba(0,220,255,.14),transparent 62%),linear-gradient(180deg,#030712 0%,#081228 46%,#040816 100%)!important;}
.xfe-root::before{background-image:linear-gradient(rgba(100,180,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(100,180,255,.05) 1px,transparent 1px)!important;background-size:44px 44px!important;}
.xfe-glow{opacity:.62!important;filter:blur(70px)!important;}
.xfe-root .xfe-glow-a{animation:xfe-float 16s ease-in-out infinite alternate!important;}
.xfe-root .xfe-glow-b{animation:xfe-float 20s ease-in-out infinite alternate-reverse!important;}
.xfe-root .xfe-stars-a{animation:xfe-twinkle 8s ease-in-out infinite!important;}
.xfe-root .xfe-stars-b{animation:xfe-twinkle 12s ease-in-out infinite reverse!important;}
.xfe-side{position:sticky!important;top:14px!important;z-index:5!important;border:1px solid rgba(135,220,255,.28)!important;border-radius:18px!important;background:linear-gradient(180deg,rgba(10,24,54,.88),rgba(3,8,22,.95))!important;backdrop-filter:blur(22px) saturate(160%)!important;-webkit-backdrop-filter:blur(22px) saturate(160%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 22px 60px rgba(0,0,0,.52),0 0 42px rgba(60,160,255,.16)!important;}
.xfe-root .xfe-side::before{display:none!important;content:none!important;}
.xfe-root .xfe-side::after{display:block!important;content:""!important;position:absolute!important;right:1px!important;top:10%!important;bottom:10%!important;left:auto!important;width:2px!important;height:auto!important;border-radius:999px!important;background:linear-gradient(180deg,transparent,rgba(90,225,255,.85),rgba(160,120,255,.65),rgba(255,120,210,.55),transparent)!important;background-size:100% 220%!important;animation:xfe-flowv 3.8s linear infinite!important;filter:drop-shadow(0 0 7px rgba(90,220,255,.65))!important;pointer-events:none!important;}
.xfe-root .xfe-brand-orb{animation:xfe-pulse 3.8s ease-in-out infinite!important;background:radial-gradient(circle at 35% 30%,#f4ffff 0 7%,#63f0ff 16%,#3b73ff 44%,#8a4dff 72%,#070d22 100%)!important;border:1px solid rgba(180,245,255,.65)!important;box-shadow:0 0 16px rgba(90,225,255,.7),0 0 42px rgba(100,100,255,.42)!important;}
.xfe-root .xfe-brand-orb::before{animation:xfe-orbit 12s linear infinite!important;border-color:rgba(255,210,130,.78)!important;border-width:1px!important;box-shadow:0 0 8px rgba(255,210,130,.4)!important;}
.xfe-root .xfe-brand-title{background:linear-gradient(90deg,#f0fdff,#8fe9ff 45%,#c0a8ff 85%)!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;}
.xfe-root .xfe-side .xfe-tab{border-radius:10px!important;transition:transform .2s ease,background .2s ease,border-color .2s ease,color .2s ease!important;}
.xfe-root .xfe-side .xfe-tab:hover{transform:translateX(2px)!important;background:rgba(80,180,255,.10)!important;border-color:rgba(120,225,255,.22)!important;}
.xfe-root .xfe-side .xfe-tab.active{background:linear-gradient(90deg,rgba(80,200,255,.24),rgba(120,100,255,.10) 65%,transparent)!important;border-color:rgba(125,230,255,.45)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 18px rgba(60,180,255,.22)!important;}
.xfe-root .xfe-side .xfe-tab.active::after{display:block!important;content:""!important;position:absolute!important;right:9px!important;top:50%!important;width:5px!important;height:5px!important;margin-top:-2.5px!important;border-radius:50%!important;background:#8df4ff!important;box-shadow:0 0 10px #8df4ff,0 0 22px rgba(120,230,255,.7)!important;animation:xfe-ripple 2.4s ease-in-out infinite!important;}
.xfe-root .xfe-topbar{border-radius:14px!important;border:1px solid rgba(120,215,255,.22)!important;border-left:2px solid #ffd28a!important;background:rgba(6,16,40,.68)!important;backdrop-filter:blur(14px) saturate(140%)!important;-webkit-backdrop-filter:blur(14px) saturate(140%)!important;}
.xfe-root .xfe-pill{border-radius:999px!important;border:1px solid rgba(120,220,255,.25)!important;background:rgba(20,60,130,.30)!important;color:rgba(220,248,255,.88)!important;transition:box-shadow .2s ease,border-color .2s ease!important;}
.xfe-root .xfe-pill:hover{border-color:rgba(140,235,255,.55)!important;box-shadow:0 0 16px rgba(70,190,255,.25)!important;}
.xfe-root .xfe-hero{position:relative!important;border-radius:22px!important;border:1px solid rgba(130,220,255,.28)!important;background:linear-gradient(135deg,rgba(13,36,78,.76),rgba(6,14,36,.82) 55%,rgba(30,20,70,.76))!important;backdrop-filter:blur(20px) saturate(150%)!important;-webkit-backdrop-filter:blur(20px) saturate(150%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),inset 0 0 40px rgba(90,190,255,.07),0 22px 58px rgba(0,0,0,.45),0 0 38px rgba(70,140,255,.14)!important;}
.xfe-root .xfe-hero::before{display:block!important;content:""!important;position:absolute!important;inset:0!important;left:0!important;right:0!important;top:0!important;bottom:0!important;width:auto!important;height:auto!important;border-radius:inherit!important;padding:1px!important;background:linear-gradient(120deg,rgba(150,240,255,.75),rgba(130,120,255,.5) 30%,rgba(255,130,215,.4) 55%,rgba(255,215,140,.55) 78%,rgba(150,240,255,.7))!important;background-size:260% 260%!important;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)!important;-webkit-mask-composite:xor!important;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)!important;mask-composite:exclude!important;animation:xfe-borderflow 9s ease infinite!important;opacity:.7!important;z-index:0!important;pointer-events:none!important;}
.xfe-root .xfe-hero::after{content:""!important;display:block!important;position:absolute!important;right:-100px!important;top:-120px!important;width:360px!important;height:360px!important;left:auto!important;bottom:auto!important;border-radius:50%!important;background:radial-gradient(circle,rgba(90,190,255,.24),rgba(255,130,215,.10) 42%,transparent 68%)!important;border:0!important;box-shadow:none!important;animation:xfe-ripple 6s ease-in-out infinite!important;pointer-events:none!important;z-index:0!important;}
.xfe-root .xfe-hero>*{position:relative!important;z-index:2!important;}
.xfe-root .xfe-hero .xfe-title{background:linear-gradient(90deg,#f2fdff,#8fe9ff 42%,#c4adff 82%)!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;}
.xfe-root .xfe-kicker{color:rgba(255,210,130,.72)!important;text-shadow:0 0 12px rgba(255,190,110,.25);}
.xfe-root .xfe-card{position:relative!important;border-radius:16px!important;border:1px solid rgba(120,215,255,.18)!important;background:linear-gradient(150deg,rgba(13,34,72,.70),rgba(5,13,32,.76) 54%,rgba(16,22,60,.68))!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),inset 0 0 28px rgba(80,190,255,.05),0 18px 44px rgba(0,0,0,.38),0 0 26px rgba(60,140,255,.08)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transition:transform .28s cubic-bezier(.2,.8,.2,1),border-color .28s ease,box-shadow .28s ease!important;}
.xfe-root .xfe-card::before{display:block!important;content:""!important;position:absolute!important;inset:0!important;left:0!important;right:0!important;top:0!important;bottom:0!important;width:auto!important;height:auto!important;border-radius:inherit!important;padding:1px!important;background:linear-gradient(120deg,rgba(140,240,255,.55),rgba(140,120,255,.32) 32%,rgba(255,130,215,.24) 56%,rgba(255,210,130,.38) 80%,rgba(140,240,255,.5))!important;background-size:260% 260%!important;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)!important;-webkit-mask-composite:xor!important;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)!important;mask-composite:exclude!important;opacity:.55!important;animation:xfe-borderflow 11s ease infinite!important;pointer-events:none!important;z-index:0!important;}
.xfe-root .xfe-card::after{display:block!important;content:""!important;position:absolute!important;left:0!important;right:0!important;top:0!important;bottom:0!important;width:auto!important;height:auto!important;transform:none!important;border-radius:inherit!important;background:radial-gradient(circle at 50% 110%,rgba(90,210,255,.20),transparent 62%)!important;opacity:0!important;transition:opacity .35s ease,transform .35s ease!important;pointer-events:none!important;z-index:1!important;animation:none!important;}
.xfe-root .xfe-card:hover{transform:translateY(-3px)!important;border-color:rgba(135,230,255,.42)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 22px 52px rgba(0,0,0,.44),0 0 34px rgba(70,170,255,.22)!important;}
.xfe-root .xfe-card:hover::after{opacity:1!important;transform:scale(1.04)!important;}
.xfe-root .xfe-card>*{position:relative!important;z-index:2!important;}
.xfe-root .xfe-card h3{color:#eefcff!important;text-shadow:0 0 14px rgba(90,210,255,.28)!important;}
.xfe-root .xfe-stat{position:relative!important;border-radius:14px!important;border:1px solid rgba(120,215,255,.20)!important;background:linear-gradient(150deg,rgba(14,38,80,.62),rgba(5,13,32,.72))!important;box-shadow:0 12px 30px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.12)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transition:transform .22s ease,border-color .22s ease,box-shadow .22s ease!important;}
.xfe-root .xfe-stat::after{display:block!important;content:""!important;position:absolute!important;left:-40%!important;top:-80%!important;width:46%!important;height:240%!important;background:linear-gradient(100deg,transparent,rgba(170,240,255,.12),rgba(255,255,255,.06),transparent)!important;transform:rotate(18deg)!important;animation:xfe-sheen 9s ease-in-out infinite!important;pointer-events:none!important;z-index:1!important;}
.xfe-root .xfe-stat>*{position:relative!important;z-index:2!important;}
.xfe-root .xfe-stat:hover{transform:translateY(-2px)!important;border-color:rgba(135,230,255,.42)!important;box-shadow:0 16px 36px rgba(0,0,0,.4),0 0 26px rgba(70,170,255,.2)!important;}
.xfe-root .xfe-btn{position:relative!important;border-radius:10px!important;border:1px solid rgba(120,220,255,.30)!important;background:rgba(24,64,130,.40)!important;color:#e4f8ff!important;transition:transform .16s ease,background .16s ease,border-color .16s ease,box-shadow .16s ease!important;}
.xfe-root .xfe-btn:hover:not(:disabled){transform:translateY(-1px)!important;background:rgba(36,105,195,.55)!important;border-color:rgba(140,235,255,.62)!important;box-shadow:0 0 18px rgba(70,180,255,.28)!important;}
.xfe-root .xfe-btn:active:not(:disabled){transform:translateY(0) scale(.97)!important;}
.xfe-root .xfe-btn.primary{background:linear-gradient(135deg,#63efff,#5d8dff 50%,#a77bff)!important;color:#04101f!important;border-color:transparent!important;font-weight:700!important;box-shadow:0 0 22px rgba(90,180,255,.34)!important;}
.xfe-root .xfe-btn.primary:hover:not(:disabled){box-shadow:0 0 30px rgba(110,190,255,.5)!important;}
.xfe-root .xfe-input{border-radius:10px!important;border:1px solid rgba(120,215,255,.24)!important;background:rgba(5,13,32,.72)!important;}
.xfe-root .xfe-item,.xfe-root .xfe-snippet{border-radius:12px!important;border:1px solid rgba(110,205,255,.12)!important;border-left:2px solid rgba(120,225,255,.32)!important;background:rgba(8,22,48,.50)!important;color:#d9f2ff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;animation:none!important;transition:transform .2s ease,background .2s ease,border-color .2s ease,box-shadow .2s ease!important;}
.xfe-root .xfe-item:hover,.xfe-root .xfe-snippet:hover{transform:translateX(3px)!important;border-color:rgba(125,225,255,.32)!important;border-left-color:#ffd28a!important;background:rgba(16,42,84,.62)!important;box-shadow:0 0 18px rgba(60,160,255,.12)!important;}
.xfe-root .xfe-help{color:rgba(188,222,248,.78)!important;}
.xfe-root .xfe-muted{color:rgba(148,190,225,.62)!important;}
.xfe-root .xfe-bar{border-radius:999px!important;background:rgba(100,170,255,.14)!important;box-shadow:inset 0 1px 3px rgba(0,0,0,.35);}
.xfe-root .xfe-bar>i{border-radius:999px!important;background:linear-gradient(90deg,#5eeaff,#8f80ff 55%,#ffd28a)!important;box-shadow:0 0 12px rgba(90,200,255,.55)!important;}
.xfe-root .xfe-flowline{background:linear-gradient(90deg,transparent,rgba(90,230,255,.85),rgba(160,140,255,.8),rgba(255,210,130,.7),transparent)!important;background-size:220% 100%!important;animation:xfe-flow 2.8s linear infinite!important;box-shadow:0 0 14px rgba(90,225,255,.55)!important;}
.xfe-root .xfe-flowdot{animation:xfe-travel 3.4s linear infinite!important;}
.xfe-root .xfe-bmap{border-radius:14px!important;border:1px solid rgba(120,205,255,.24)!important;background:radial-gradient(circle at 50% 45%,rgba(16,52,105,.72),rgba(3,8,22,.96))!important;}
.xfe-root .xfe-bmap-node{fill:#5fe8ff!important;}
.xfe-root .xfe-bmap-node.focus{fill:#ffe08a!important;filter:drop-shadow(0 0 8px #ffd36e)!important;}
.xfe-root .xfe-bmap-node.path{fill:#ff9d8a!important;filter:drop-shadow(0 0 10px #ffb36b)!important;}
.xfe-root .xfe-toggle{border-bottom:1px solid rgba(110,190,255,.12)!important;}
/* keep list items and scroll stable; motion only on decorative surfaces */
.xfe-root .xfe-item *,.xfe-root .xfe-snippet *{animation:none!important;}
@media (prefers-reduced-motion:reduce){.xfe-root *,.xfe-root *::before,.xfe-root *::after{animation:none!important;transition:none!important;}}
    `;
    const V3_CSS = [
      '.xfe-bmap{position:relative;border:1px solid rgba(100,190,255,.22);border-radius:12px;background:radial-gradient(circle at 50% 50%,rgba(12,42,90,.55),rgba(4,10,24,.78));overflow:hidden;}',
      '.xfe-bmap svg{display:block;width:100%;height:240px;}',
      '.xfe-bmap-line{stroke:rgba(100,200,255,.25);stroke-width:1;}',
      '.xfe-bmap-line.ppr{stroke:#ffd36e;stroke-width:1.8;filter:drop-shadow(0 0 6px rgba(255,211,110,.85));animation:xfe-pulse 1.8s ease-in-out infinite;}',
      '.xfe-bmap-node{fill:#5fe8ff;opacity:.65;transition:all .3s;}',
      '.xfe-bmap-node.focus{fill:#ffe08a;filter:drop-shadow(0 0 8px #ffd36e);animation:xfe-pulse 2.2s ease-in-out infinite;opacity:1;}',
      '.xfe-bmap-node.path{fill:#ff9d6c;filter:drop-shadow(0 0 10px #ffb36b);animation:xfe-pulse 1.2s ease-in-out infinite;opacity:1;}',
      '.xfe-brain-region{font-size:8px;fill:rgba(150,215,255,.65);letter-spacing:.4px;}'
    ].join('\n');
    const NEBULA_CSS = [
      '.xfe-root{position:relative;min-height:100%;height:100%;overflow-y:auto;padding:0;box-sizing:border-box;color:#d9ecff;background:#040a17 linear-gradient(rgba(72,170,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(72,170,255,.045) 1px,transparent 1px);background-size:44px 44px;background-attachment:local;font-family:inherit;text-align:left;}',
      '.xfe-root::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(900px 480px at 18% -5%,rgba(30,110,255,.24),transparent 62%),radial-gradient(820px 520px at 100% 15%,rgba(112,70,255,.20),transparent 60%),radial-gradient(700px 420px at 50% 110%,rgba(0,190,220,.12),transparent 62%);z-index:0;}',
      '.xfe-backdrop{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;}',
      '.xfe-glow{position:absolute;border-radius:50%;filter:blur(80px);opacity:.45;animation:xfe-float 16s ease-in-out infinite alternate;}',
      '.xfe-glow-a{width:520px;height:520px;left:-140px;top:-160px;background:radial-gradient(circle,#0d6bff 0%,transparent 65%);}',
      '.xfe-glow-b{width:620px;height:620px;right:-200px;top:80px;background:radial-gradient(circle,#6b35ff 0%,transparent 65%);animation-delay:-6s;}',
      '.xfe-stars{position:absolute;inset:-40%;opacity:.55;}',
      '.xfe-stars-a{background-image:radial-gradient(1px 1px at 22px 34px,rgba(200,240,255,.9),transparent),radial-gradient(1px 1px at 132px 88px,rgba(130,220,255,.75),transparent),radial-gradient(1.5px 1.5px at 242px 148px,rgba(255,255,255,.85),transparent),radial-gradient(1px 1px at 310px 60px,rgba(255,225,160,.7),transparent);background-size:360px 300px;animation:xfe-twinkle 7s linear infinite;}',
      '.xfe-stars-b{background-image:radial-gradient(1px 1px at 60px 120px,rgba(150,210,255,.65),transparent),radial-gradient(1.5px 1.5px at 180px 30px,rgba(190,170,255,.7),transparent),radial-gradient(1px 1px at 290px 210px,rgba(255,255,255,.6),transparent);background-size:420px 360px;animation:xfe-twinkle 11s linear infinite reverse;}',
      '@keyframes xfe-twinkle{0%,100%{opacity:.35}50%{opacity:.85}}',
      '@keyframes xfe-float{0%{transform:translate3d(0,0,0) scale(1)}100%{transform:translate3d(34px,26px,0) scale(1.08)}}',
      '@keyframes xfe-pulse{0%,100%{opacity:.55;transform:scale(.96)}50%{opacity:1;transform:scale(1.06)}}',
      '@keyframes xfe-scan{0%{stroke-dashoffset:120;opacity:.22}50%{opacity:.7}100%{stroke-dashoffset:0;opacity:.22}}',
      '.xfe-shell{position:relative;z-index:1;max-width:1440px;margin:0 auto;padding:18px 20px 34px;display:grid;grid-template-columns:236px minmax(0,1fr);gap:16px;box-sizing:border-box;}',
      '.xfe-side{position:sticky;top:16px;align-self:start;display:flex;flex-direction:column;gap:12px;max-height:calc(100vh - 32px);overflow:auto;padding:14px;border-radius:18px;border:1px solid rgba(95,200,255,.24);background:linear-gradient(180deg,rgba(10,24,46,.9),rgba(5,12,26,.82));backdrop-filter:blur(18px);box-shadow:inset 0 0 0 1px rgba(130,235,255,.06),0 18px 50px rgba(0,0,0,.45),0 0 46px rgba(40,140,255,.12);}',
      '.xfe-brand{display:flex;align-items:center;gap:10px;padding:2px 2px 12px;border-bottom:1px solid rgba(120,200,255,.14);}',
      '.xfe-brand-orb{width:34px;height:34px;flex:0 0 34px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#d6ffff,#37b8ff 40%,#4b2dff 100%);box-shadow:0 0 18px rgba(80,220,255,.8),0 0 46px rgba(90,120,255,.5);animation:xfe-pulse 3.6s ease-in-out infinite;}',
      '.xfe-brand-title{font-size:15px;font-weight:800;letter-spacing:1.4px;background:linear-gradient(90deg,#e3fdff,#7fdcff 48%,#cab5ff);-webkit-background-clip:text;background-clip:text;color:transparent;white-space:nowrap;}',
      '.xfe-brand-sub{font-size:9px;letter-spacing:2.2px;color:rgba(150,210,255,.62);margin-top:3px;white-space:nowrap;}',
      '.xfe-side-label{font-size:10px;letter-spacing:2px;color:rgba(130,205,255,.58);padding:2px 4px 0;}',
      '.xfe-tabs{display:flex;flex-direction:column;gap:4px;padding:0;border:0;background:transparent;margin:0;}',
      '.xfe-tab{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;text-align:left;border:1px solid transparent;background:transparent;color:rgba(190,220,255,.72);padding:8px 10px;border-radius:10px;cursor:pointer;font-size:12.5px;letter-spacing:.3px;transition:all .2s ease;white-space:nowrap;}',
      '.xfe-tab:hover{background:rgba(60,140,255,.12);color:#e6f7ff;border-color:rgba(110,200,255,.22);}',
      '.xfe-tab.active{color:#eaffff;opacity:1;background:linear-gradient(100deg,rgba(22,120,190,.48),rgba(70,70,220,.30));border-color:rgba(90,220,255,.48);box-shadow:0 0 18px rgba(60,170,255,.22),inset 0 0 0 1px rgba(130,240,255,.08);}',
      '.xfe-side-stats{display:flex;flex-direction:column;gap:7px;padding-top:10px;border-top:1px solid rgba(120,200,255,.12);}',
      '.xfe-side-stat{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;color:rgba(160,210,255,.66);}',
      '.xfe-side-stat b{color:#aef2ff;font-weight:600;letter-spacing:.4px;}',
      '.xfe-side-glow{height:1px;background:linear-gradient(90deg,transparent,rgba(90,220,255,.6),transparent);margin-top:2px;}',
      '.xfe-main{min-width:0;display:flex;flex-direction:column;gap:12px;}',
      '.xfe-topbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:16px;border:1px solid rgba(100,190,255,.20);background:rgba(7,16,34,.68);backdrop-filter:blur(14px);box-shadow:0 10px 30px rgba(0,0,0,.28);}',
      '.xfe-live{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}',
      '.xfe-pill{font-size:10.5px;padding:3px 9px;border-radius:999px;border:1px solid rgba(100,200,255,.28);background:rgba(20,70,120,.30);color:#b9e6ff;letter-spacing:.3px;white-space:nowrap;}',
      '.xfe-pill.gold{color:#ffe6a8;border-color:rgba(255,200,90,.38);background:rgba(110,75,15,.26);}',
      '.xfe-pill.mint{color:#9cf7d5;border-color:rgba(80,235,175,.38);background:rgba(15,80,60,.26);}',
      '.xfe-pill.violet{color:#d3c4ff;border-color:rgba(150,120,255,.38);background:rgba(55,35,120,.26);}',
      '.xfe-hero{position:relative;display:flex;align-items:center;gap:16px;border:1px solid rgba(120,200,255,.28);border-radius:20px;padding:18px 22px;margin:0;background:linear-gradient(120deg,rgba(16,44,92,.78),rgba(9,18,40,.66)),radial-gradient(circle at 92% 0%,rgba(96,176,255,.30),transparent 46%);box-shadow:0 12px 34px rgba(0,0,0,.32),0 0 38px rgba(50,140,255,.10);overflow:hidden;}',
      '.xfe-hero::after{content:"";position:absolute;right:-40px;top:-60px;width:220px;height:220px;border-radius:50%;border:1px solid rgba(120,220,255,.18);box-shadow:0 0 60px rgba(90,140,255,.2) inset;animation:xfe-pulse 6s ease-in-out infinite;pointer-events:none;}',
      '.xfe-hero-orb{width:46px;height:46px;flex:0 0 46px;border-radius:50%;background:radial-gradient(circle at 32% 28%,#ffffff,#55d9ff 34%,#4634ff 78%,#16103f 100%);box-shadow:0 0 26px rgba(90,225,255,.8),0 0 70px rgba(100,100,255,.45);animation:xfe-pulse 4.2s ease-in-out infinite;}',
      '.xfe-hero .xfe-title{font-size:21px;letter-spacing:1.5px;margin:0 0 4px;background:linear-gradient(90deg,#f0feff,#8fe6ff 52%,#d2c4ff);-webkit-background-clip:text;background-clip:text;color:transparent;}',
      '.xfe-hero .xfe-sub{font-size:12px;line-height:1.65;opacity:.78;max-width:760px;}',
      '.xfe-hero .xfe-kicker{font-size:10px;letter-spacing:2.6px;color:rgba(150,220,255,.65);margin-bottom:4px;}',
      '.xfe-desc{font-size:12px;line-height:1.6;color:rgba(170,215,255,.72);padding:0 4px;}',
      '.xfe-card{border:1px solid rgba(105,195,255,.22);border-radius:16px;padding:16px 18px;background:linear-gradient(160deg,rgba(12,26,52,.72),rgba(6,13,28,.62));backdrop-filter:blur(12px);margin-bottom:14px;box-shadow:inset 0 0 0 1px rgba(130,230,255,.035),0 10px 28px rgba(0,0,0,.25);}',
      '.xfe-card h3{margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:1px;color:#ccf2ff;text-transform:uppercase;}',
      '.xfe-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;font-size:13px;font-weight:700;letter-spacing:.8px;color:#d6f6ff;}',
      '.xfe-card-head .xfe-kicker{margin:0;font-size:9.5px;letter-spacing:1.6px;color:rgba(150,210,255,.55);font-weight:500;}',
      '.xfe-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px;}',
      '.xfe-stat{position:relative;border:1px solid rgba(105,195,255,.22);border-radius:14px;padding:14px 15px;background:linear-gradient(155deg,rgba(16,38,74,.72),rgba(7,15,32,.62));overflow:hidden;}',
      '.xfe-stat::before{content:"";position:absolute;left:0;top:0;right:0;height:2px;background:linear-gradient(90deg,#4fe3ff,#8f8cff,#ffd36e);opacity:.75;}',
      '.xfe-stat .k{font-size:11px;letter-spacing:.8px;color:rgba(160,215,255,.7);margin-bottom:6px;}',
      '.xfe-stat .v{font-size:22px;font-weight:800;color:#edf9ff;text-shadow:0 0 18px rgba(80,200,255,.32);}',
      '.xfe-stat .s{font-size:10.5px;color:rgba(160,210,255,.6);margin-top:4px;line-height:1.5;}',
      '.xfe-dash{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(250px,.7fr);gap:14px;margin-bottom:14px;align-items:start;}',
      '.xfe-signals{display:flex;flex-direction:column;gap:9px;margin-bottom:12px;}',
      '.xfe-signal{display:grid;grid-template-columns:104px minmax(0,1fr) 74px;gap:10px;align-items:center;}',
      '.xfe-signal-name{font-size:11px;font-weight:700;letter-spacing:.6px;white-space:nowrap;}',
      '.xfe-signal-track{height:9px;border-radius:999px;background:rgba(100,180,255,.12);overflow:hidden;border:1px solid rgba(100,200,255,.14);}',
      '.xfe-signal-track>i{display:block;height:100%;border-radius:999px;filter:saturate(1.1);animation:xfe-bar 1.2s ease-out;}',
      '@keyframes xfe-bar{from{width:0}to{}}',
      '.xfe-signal-val{font-size:10.5px;color:rgba(190,235,255,.85);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}',
      '.xfe-dyn-sub{display:flex;align-items:center;gap:8px;font-size:10px;letter-spacing:2px;color:rgba(140,215,255,.62);margin:4px 0 8px;}',
      '.xfe-dyn-sub::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(100,210,255,.45),transparent);}',
      '.xfe-constellation{position:relative;height:210px;border-radius:14px;border:1px solid rgba(95,185,255,.18);background:radial-gradient(ellipse at 50% 50%,rgba(12,42,90,.65),rgba(3,9,22,.86));overflow:hidden;}',
      '.xfe-constellation::before{content:"";position:absolute;inset:0;background-image:radial-gradient(1px 1px at 20% 30%,rgba(200,240,255,.6),transparent),radial-gradient(1px 1px at 70% 20%,rgba(255,225,160,.55),transparent),radial-gradient(1px 1px at 40% 75%,rgba(140,210,255,.5),transparent),radial-gradient(1px 1px at 85% 65%,rgba(255,255,255,.5),transparent);background-size:240px 200px;opacity:.8;}',
      '.xfe-constellation-svg{position:absolute;inset:0;width:100%;height:100%;}',
      '.xfe-dyn-lines line{stroke:rgba(100,215,255,.28);stroke-width:.8;stroke-dasharray:120;animation:xfe-scan 6s linear infinite;}',
      '.xfe-dyn-lines line:nth-child(2n){stroke:rgba(170,140,255,.28);}',
      '.xfe-dyn-nodes circle{filter:drop-shadow(0 0 7px rgba(255,220,120,.65));animation:xfe-pulse 3.8s ease-in-out infinite;}',
      '.xfe-chain{display:flex;flex-direction:column;gap:6px;}',
      '.xfe-chain-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:9px;background:rgba(12,28,56,.55);border:1px solid rgba(100,190,255,.12);font-size:11px;color:rgba(190,225,255,.82);}',
      '.xfe-snippet{position:relative;display:flex;gap:9px;padding:9px 10px;border-radius:11px;border:1px solid rgba(95,190,255,.16);background:linear-gradient(140deg,rgba(14,34,66,.64),rgba(6,14,30,.56));margin-bottom:8px;overflow:hidden;}',
      '.xfe-snippet::before{content:"";position:absolute;left:0;top:0;bottom:0;width:2px;background:linear-gradient(180deg,#4fe3ff,#8f8cff);box-shadow:0 0 10px #4fe3ff;}',
      '.xfe-snippet-idx{flex:0 0 20px;height:20px;border-radius:6px;background:rgba(70,150,255,.22);border:1px solid rgba(100,210,255,.3);color:#b8f1ff;font-size:10px;display:flex;align-items:center;justify-content:center;margin-top:1px;}',
      '.xfe-snippet-body{min-width:0;flex:1;}',
      '.xfe-snippet-meta{display:flex;align-items:center;gap:6px;font-size:9.5px;color:rgba(160,210,255,.55);margin-bottom:3px;}',
      '.xfe-snippet-tag{font-size:9px;padding:1px 6px;border-radius:999px;border:1px solid rgba(100,220,255,.3);background:rgba(20,100,150,.25);color:#8de7ff;}',
      '.xfe-snippet-score{margin-left:auto;color:rgba(255,215,140,.72);}',
      '.xfe-snippet-text{font-size:11.5px;line-height:1.55;color:rgba(210,235,255,.86);word-break:break-all;}',
      '.xfe-item{padding:11px 13px;border:1px solid rgba(105,190,255,.16);border-radius:12px;background:linear-gradient(150deg,rgba(11,25,48,.62),rgba(6,13,28,.48));margin-bottom:9px;}',
      '.xfe-item .meta{font-size:10.5px;color:rgba(160,205,255,.55);margin-top:5px;}',
      '.xfe-input{padding:6px 10px;border-radius:8px;border:1px solid rgba(105,200,255,.28);background:rgba(5,12,26,.72);color:#d9ecff;font-size:12.5px;transition:border-color .2s,box-shadow .2s;}',
      '.xfe-input:focus{outline:none;border-color:rgba(100,230,255,.65);box-shadow:0 0 0 2px rgba(70,180,255,.14),0 0 18px rgba(60,190,255,.18);}',
      '.xfe-btn{padding:6px 12px;border-radius:8px;border:1px solid rgba(105,195,255,.32);background:rgba(30,70,140,.30);color:#cfeaff;cursor:pointer;font-size:11.5px;letter-spacing:.2px;transition:all .2s ease;}',
      '.xfe-btn:hover{background:rgba(50,120,220,.40);border-color:rgba(120,225,255,.55);box-shadow:0 0 16px rgba(60,170,255,.22);}',
      '.xfe-btn.primary{border-color:rgba(100,220,255,.55);background:linear-gradient(135deg,rgba(30,125,230,.72),rgba(100,70,230,.62));color:#f2fdff;box-shadow:0 0 18px rgba(70,150,255,.25);}',
      '.xfe-btn.danger{border-color:rgba(255,110,120,.42);background:rgba(150,40,50,.24);color:#ffb8be;}',
      '.xfe-btn:disabled{opacity:.45;cursor:default;}',
      '.xfe-bar{height:7px;border-radius:999px;background:rgba(90,160,255,.14);overflow:hidden;margin:6px 0 2px;}',
      '.xfe-bar>i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#3fe0ff,#8b7cff,#ffcf6a);box-shadow:0 0 12px rgba(80,200,255,.45);}',
      '.xfe-badge{font-size:10.5px;padding:3px 9px;border-radius:999px;border:1px solid rgba(110,200,255,.28);background:rgba(25,75,140,.28);color:#bfe8ff;}',
      '.xfe-chip{display:inline-block;font-size:10.5px;padding:1px 8px;border-radius:999px;margin-left:6px;border:1px solid rgba(105,190,255,.28);background:rgba(40,95,180,.20);color:#c8e9ff;vertical-align:middle;font-weight:400;}',
      '.xfe-chip.free{color:#93f0c4;border-color:rgba(80,225,165,.38);}',
      '.xfe-chip.cost{color:#ffd792;border-color:rgba(255,185,95,.38);}',
      '.xfe-toggle{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-bottom:1px solid rgba(100,190,255,.10);cursor:pointer;}',
      '.xfe-toggle input{margin-top:3px;width:15px;height:15px;accent-color:#48c8ff;}',
      '.xfe-toggle .t{font-size:12.5px;font-weight:600;margin-bottom:2px;color:#dcf3ff;}',
      '.xfe-toggle .d{font-size:11px;line-height:1.6;color:rgba(170,210,255,.66);}',
      '.xfe-help{font-size:11.5px;line-height:1.6;color:rgba(165,210,255,.68);}',
      '.xfe-muted{font-size:11px;color:rgba(150,200,255,.55);}',
      '.xfe-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}',
      '.xfe-field{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px;text-align:left;}',
      '.xfe-field>label{flex:0 0 210px;min-width:210px;font-size:12px;font-weight:600;text-align:left;color:rgba(200,232,255,.86);}',
      '.xfe-field .xfe-help{flex-basis:100%;}',
      '.xfe-root .xfe-field{display:flex !important;flex-direction:row !important;flex-wrap:wrap !important;align-items:center !important;justify-content:flex-start !important;gap:8px !important;margin:0 0 10px !important;padding:0 !important;min-height:0 !important;text-align:left !important;}',
      '.xfe-root .xfe-field>label{flex:0 0 210px !important;width:210px !important;max-width:210px !important;min-width:210px !important;display:block !important;text-align:left !important;margin:0 !important;padding:0 !important;line-height:1.5 !important;min-height:0 !important;}',
      '.xfe-root .xfe-field>.xfe-help{flex:1 0 100% !important;width:100% !important;text-align:left !important;}',
      '.xfe-footer{font-size:10px;letter-spacing:.5px;color:rgba(130,185,255,.42);text-align:center;margin-top:12px;}',
      '.xfe-wrap{max-width:1080px;margin:0 auto;}',
      '@media (max-width:960px){.xfe-shell{grid-template-columns:1fr;padding:12px;gap:10px;}.xfe-side{position:relative;top:0;max-height:none;}.xfe-tabs{flex-direction:row;flex-wrap:wrap;}.xfe-tab{width:auto;}.xfe-dash{grid-template-columns:1fr;}.xfe-signal{grid-template-columns:88px minmax(0,1fr) 64px;}}',
      '@media (max-width:620px){.xfe-shell{padding:10px;}.xfe-signal{grid-template-columns:78px minmax(0,1fr) 56px;gap:6px;}.xfe-field>label{flex-basis:150px !important;width:150px !important;min-width:150px !important;}}'
    ].join('\n');
    const CSS = [
      '.xfe-root{height:100%;overflow-y:auto;padding:24px 28px;box-sizing:border-box;color:var(--dsw-alias-label-primary,#e8eefc);background:radial-gradient(1100px 520px at 0% 0%,rgba(66,120,255,.14),transparent 60%),radial-gradient(900px 480px at 100% 0%,rgba(140,90,255,.10),transparent 55%);font-family:inherit;text-align:left;}',
      '.xfe-wrap{max-width:1080px;margin:0 auto;}',
      '.xfe-hero{position:relative;border:1px solid rgba(130,170,255,.20);border-radius:20px;padding:24px 26px;margin-bottom:16px;background:linear-gradient(135deg,rgba(30,52,104,.72),rgba(14,22,44,.55)),radial-gradient(circle at 92% 0%,rgba(96,156,255,.28),transparent 45%);box-shadow:0 12px 32px rgba(0,0,0,.20);}',
      '.xfe-kicker{font-size:11px;letter-spacing:2px;text-transform:uppercase;color:rgba(150,185,255,.78);margin-bottom:8px;}',
      '.xfe-title{margin:0 0 6px;font-size:23px;font-weight:700;letter-spacing:.4px;}',
      '.xfe-sub{margin:0;font-size:13px;line-height:1.7;opacity:.82;max-width:780px;}',
      '.xfe-badges{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;}',
      '.xfe-badge{font-size:12px;padding:3px 10px;border-radius:999px;border:1px solid rgba(130,170,255,.25);background:rgba(60,100,200,.20);}',
      '.xfe-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:12px;border:1px solid rgba(120,160,255,.15);background:rgba(8,14,28,.5);margin-bottom:12px;}',
      '.xfe-tab{flex:0 0 auto;border:0;background:transparent;color:inherit;opacity:.72;padding:7px 15px;border-radius:9px;cursor:pointer;font-size:13px;}',
      '.xfe-tab.active{opacity:1;background:linear-gradient(135deg,rgba(70,130,255,.55),rgba(120,90,255,.45));box-shadow:0 2px 10px rgba(60,110,255,.25);}',
      '.xfe-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:14px;}',
      '.xfe-stat{border:1px solid rgba(120,160,255,.16);border-radius:14px;padding:14px 16px;background:linear-gradient(160deg,rgba(24,38,72,.55),rgba(12,20,40,.45));}',
      '.xfe-stat .k{font-size:12px;opacity:.66;margin-bottom:6px;}',
      '.xfe-stat .v{font-size:21px;font-weight:700;}',
      '.xfe-stat .s{font-size:11px;opacity:.62;margin-top:4px;}',
      '.xfe-card{border:1px solid rgba(120,160,255,.16);border-radius:16px;padding:18px 20px;background:rgba(14,22,44,.55);margin-bottom:14px;}',
      '.xfe-card h3{margin:0 0 10px;font-size:14px;font-weight:600;letter-spacing:.2px;}',
      '.xfe-bar{height:7px;border-radius:999px;background:rgba(120,160,255,.15);overflow:hidden;margin:6px 0 2px;}',
      '.xfe-bar>i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#4d8dff,#8f6bff);}',
      '.xfe-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;}',
      '.xfe-input{padding:6px 10px;border-radius:8px;border:1px solid rgba(120,160,255,.25);background:rgba(8,14,28,.6);color:inherit;font-size:13px;}',
      '.xfe-btn{padding:6px 12px;border-radius:8px;border:1px solid rgba(120,160,255,.3);background:rgba(50,90,180,.28);color:inherit;cursor:pointer;font-size:12px;}',
      '.xfe-btn:hover{background:rgba(70,120,230,.38);}',
      '.xfe-btn.primary{border-color:transparent;background:linear-gradient(135deg,rgba(70,130,255,.65),rgba(120,90,255,.55));}',
      '.xfe-btn.danger{border-color:rgba(255,110,110,.4);background:rgba(150,40,40,.2);}',
      '.xfe-btn:disabled{opacity:.45;cursor:default;}',
      '.xfe-help{font-size:12px;line-height:1.65;opacity:.68;}',
      '.xfe-muted{font-size:12px;opacity:.6;}',
      '.xfe-toggle{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid rgba(120,160,255,.10);cursor:pointer;}',
      '.xfe-toggle:last-child{border-bottom:0;}',
      '.xfe-toggle input{margin-top:3px;width:16px;height:16px;accent-color:#5b8dff;}',
      '.xfe-toggle .t{font-size:13px;font-weight:600;margin-bottom:3px;}',
      '.xfe-toggle .d{font-size:12px;line-height:1.6;opacity:.72;}',
      '.xfe-chip{display:inline-block;font-size:11px;padding:1px 8px;border-radius:999px;margin-left:6px;border:1px solid rgba(120,160,255,.25);background:rgba(60,100,200,.18);vertical-align:middle;font-weight:400;}',
      '.xfe-chip.free{color:#93e6bf;border-color:rgba(80,220,160,.35);}',
      '.xfe-chip.cost{color:#ffd28a;border-color:rgba(255,180,90,.35);}',
      '.xfe-item{padding:12px 14px;border:1px solid rgba(120,160,255,.14);border-radius:12px;background:rgba(10,18,36,.45);margin-bottom:10px;}',
      '.xfe-item .meta{font-size:11px;opacity:.66;margin-top:5px;}',
      '.xfe-field{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px;text-align:left;}',
      '.xfe-field>label{flex:0 0 210px;min-width:210px;font-size:12px;font-weight:600;text-align:left;}',
      '.xfe-field .xfe-help{flex-basis:100%;}',
      '.xfe-root .xfe-field{display:flex !important;flex-direction:row !important;flex-wrap:wrap !important;align-items:center !important;justify-content:flex-start !important;gap:8px !important;margin:0 0 12px !important;padding:0 !important;min-height:0 !important;text-align:left !important;}',
      '.xfe-root .xfe-field>label{flex:0 0 210px !important;width:210px !important;max-width:210px !important;min-width:210px !important;display:block !important;text-align:left !important;margin:0 !important;padding:0 !important;line-height:1.5 !important;min-height:0 !important;}',
      '.xfe-root .xfe-field>.xfe-help{flex:1 0 100% !important;width:100% !important;text-align:left !important;}',
      '.xfe-root .xfe-field>input,.xfe-root .xfe-field>select{flex:0 0 auto !important;margin:0 !important;min-height:0 !important;}',
      '.xfe-root .xfe-field>button{flex:0 0 auto !important;margin:0 !important;min-height:0 !important;}',
      '.xfe-footer{font-size:11px;opacity:.5;text-align:center;margin-top:14px;}',
      '.xfe-legend{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;}',
    ].concat([NEBULA_CSS, AQUA_CSS, V3_CSS, PREMIUM_CSS]).join('\n');

    function MemIcon({ size }) {
      const s = size || 18;
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M9 5a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3 2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z' }),
        h('path', { d: 'M15 5a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3 2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z' })
      );
    }

    async function call(path, opts) {
      const o = Object.assign({}, opts || {});
      o.headers = Object.assign({}, o.headers || {});
      if (o.body !== undefined) { o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(o.body); }
      if ((o.method || 'GET') !== 'GET') o.headers['x-cognitive-memory'] = '1';
      const res = await fetch(API + path, o);
      let data;
      try { data = await res.json(); } catch (e) { throw new Error('返回不是 JSON (HTTP ' + res.status + ')'); }
      if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || ('HTTP ' + res.status));
      return data;
    }

    function Chip({ text, kind }) { return h('span', { className: 'xfe-chip ' + (kind || '') }, text); }
    function Badge({ text }) { return h('span', { className: 'xfe-badge' }, text); }
    function Stat({ k, v, s }) { return h('div', { className: 'xfe-stat' }, h('div', { className: 'k' }, k), h('div', { className: 'v' }, v), s && h('div', { className: 's' }, s)); }
    function Bar({ label, used, cap, unit }) {
      const pct = cap > 0 ? Math.min(100, Math.round((Number(used || 0) / cap) * 100)) : 0;
      return h('div', { style: { marginBottom: 10 } },
        h('div', { className: 'xfe-row', style: { justifyContent: 'space-between' } }, h('span', { className: 'xfe-help' }, label), h('span', { className: 'xfe-muted' }, (used || 0) + ' / ' + cap + ' ' + (unit || ''))),
        h('div', { className: 'xfe-bar' }, h('i', { style: { width: pct + '%' } }))
      );
    }
    function Toggle({ label, desc, cost, costKind, checked, disabled, onChange }) {
      return h('label', { className: 'xfe-toggle', title: '点击切换：' + label },
        h('input', { type: 'checkbox', checked: !!checked, disabled: !!disabled, onChange: (e) => onChange(e.target.checked) }),
        h('span', null,
          h('div', { className: 't' }, label, cost && h(Chip, { text: cost, kind: costKind })),
          h('div', { className: 'd' }, desc)
        )
      );
    }
    function NumSetting({ label, value, desc, onSave }) {
      const [v, setV] = useState(String(value == null ? '' : value));
      const [saved, setSaved] = useState(false);
      useEffect(() => { setV(String(value == null ? '' : value)); }, [value]);
      const dirty = String(v) !== String(value == null ? '' : value);
      const click = async () => { const ok = await onSave(Number(v)); if (ok !== false) { setSaved(true); setTimeout(() => setSaved(false), 2200); } };
      return h('div', { className: 'xfe-field' },
        h('label', null, label),
        h('input', { type: 'number', min: 0, className: 'xfe-input', style: { width: 130 }, value: v, onChange: (e) => { setV(e.target.value); setSaved(false); } }),
        h('button', { className: 'xfe-btn' + (dirty ? ' primary' : ''), title: '保存该数值（立即生效）', onClick: click }, saved ? '已保存 ✓' : (dirty ? '保存修改' : '保存')),
        (dirty || saved) && h('span', { className: 'xfe-muted' }, saved ? '已写入本地设置' : '有未保存修改'),
        desc && h('div', { className: 'xfe-help' }, desc)
      );
    }
    function TextSetting({ label, value, desc, onSave, placeholder }) {
      const [v, setV] = useState(String(value == null ? '' : value));
      const [saved, setSaved] = useState(false);
      useEffect(() => { setV(String(value == null ? '' : value)); }, [value]);
      const dirty = String(v) !== String(value == null ? '' : value);
      const click = async () => { const ok = await onSave(String(v || '').trim()); if (ok !== false) { setSaved(true); setTimeout(() => setSaved(false), 2200); } };
      return h('div', { className: 'xfe-field' },
        h('label', null, label),
        h('input', { type: 'text', className: 'xfe-input', style: { width: 320 }, placeholder: placeholder || '', value: v, onChange: (e) => { setV(e.target.value); setSaved(false); } }),
        h('button', { className: 'xfe-btn' + (dirty ? ' primary' : ''), title: '保存该文本设置（立即生效）', onClick: click }, saved ? '已保存 ✓' : (dirty ? '保存修改' : '保存')),
        (dirty || saved) && h('span', { className: 'xfe-muted' }, saved ? '已写入本地设置' : '有未保存修改'),
        desc && h('div', { className: 'xfe-help' }, desc)
      );
    }

    const FEATURES = [
      { t: '一、写入信任门控', c: '离线 · 不耗 token', k: 'free', d: '从聊天中抽取偏好、事实、承诺；去重合并、冲突标记为 contested，明确纠正时旧值 superseded（双时态，可查历史）。不该记的不进活跃池。' },
      { t: '二、五路检索 + 融合', c: '离线 · 不耗 token', k: 'free', d: '向量语义、SQLite 全文 BM25、实体/超图 1–2 跳、状态驱动（到期承诺）、反证检索；RRF 融合后按有效性/隐私过滤。' },
      { t: '三、采信门控与预算注入', c: '耗主模型上下文 token', k: 'cost', d: '只注入有出处、可信、仍有效、不越权的证据；打包为 <cognitive_memory> 块，受单次字符与每日字符/Token 上限约束，超限自动停注。' },
      { t: '四、认知路由 L0–L3', c: '离线 · 不耗 token', k: 'free', d: 'L0 快路（闲聊不检索）；L1 标准；L2 深思（决策/关系）；L3 冻结（转账、发送、删除等高风险强制澄清）。' },
      { t: '五、三角色元认知 + 对策评估', c: '离线规则版', k: 'free', d: '执行者提出假设、批评者 veto/warning、规划者给建议；枚举 4 个候选行动按目标契合/证据/收益/风险/成本打分，决策写入账本。' },
      { t: '六、对称评估与校准', c: '离线 · 不耗 token', k: 'free', d: '评估“记住/用对”与“没乱用”：召回率、假阳性注入率、过期污染率、Brier/ECE 校准；支持离线 suite。' },
      { t: '七、主动心跳', c: '触发提醒才耗注入 token', k: 'cost', d: '默认关。开启后后台每分钟检查到期承诺与待机队列，在 08:00–22:00 且额度足够时，只对主对话主动发一条提醒，不刷屏。' },
      { t: '八、LLM 增强（可选）', c: '额外模型 token', k: 'cost', d: '默认关。自动跟随主系统当前模型，仅在 L2/冲突/高风险时调用一次，让模型做批评与对策建议；受每日 LLM token 与单次输出上限约束，失败回退规则版。' },
      { t: '九、外部语义嵌入（可选）', c: '外部服务 · 可能计费', k: 'cost', d: '默认关。可接 OpenAI 兼容 /v1/embeddings 或本地 Ollama；向量缓存在 embeddings 表，用真实语义相似度替代本地哈希向量；不可用时自动回退。' },
      { t: '十、多渠道共享 + 隐私隔离', c: '离线自由附加', k: 'free', d: '主对话与 QQ 的 DSH Agent 共用同一 SQLite；按会话映射识别私聊/群聊，群聊默认只读非 private 记忆。' },
    ];

    function NebulaBackdrop() {
      return h('div', { className: 'xfe-backdrop', 'aria-hidden': true },
        h('div', { className: 'xfe-glow xfe-glow-a' }),
        h('div', { className: 'xfe-glow xfe-glow-b' }),
        h('div', { className: 'xfe-stars xfe-stars-a' }),
        h('div', { className: 'xfe-stars xfe-stars-b' })
      );
    }

    function NebulaGraph() {
      const nodes = [[90,90,4],[170,150,3],[250,70,5],[330,180,4],[420,90,6],[500,170,3],[580,80,4],[660,150,5],[300,240,3],[540,250,4],[150,230,3],[700,60,3],[400,230,5],[210,40,3],[620,220,4]];
      const lines = [[90,90,170,150],[170,150,250,70],[250,70,330,180],[330,180,420,90],[420,90,500,170],[500,170,580,80],[580,80,660,150],[170,150,150,230],[330,180,300,240],[420,90,400,230],[500,170,540,250],[580,80,620,220],[660,150,620,220],[250,70,210,40],[400,230,540,250],[660,150,700,60]];
      return h('svg', { className: 'xfe-constellation-svg', viewBox: '0 0 780 300', preserveAspectRatio: 'xMidYMid slice' },
        h('g', { className: 'xfe-dyn-lines' }, lines.map((l, i) => h('line', { key: 'l' + i, x1: l[0], y1: l[1], x2: l[2], y2: l[3], style: { animationDelay: (i * 0.22) + 's' } }))),
        h('g', { className: 'xfe-dyn-nodes' }, nodes.map((n, i) => h('circle', { key: 'n' + i, cx: n[0], cy: n[1], r: n[2], fill: i % 3 === 0 ? '#ffe08a' : (i % 3 === 1 ? '#5fe8ff' : '#a8a0ff'), style: { animationDelay: (i * 0.3) + 's' } })))
      );
    }

    function SignalRow({ label, value, color, max, desc }) {
      const pct = max > 0 ? Math.max(8, Math.min(100, Math.round((Number(value || 0) / max) * 100))) : 8;
      return h('div', { className: 'xfe-signal', title: desc || label },
        h('span', { className: 'xfe-signal-name', style: { color } }, label),
        h('div', { className: 'xfe-signal-track' }, h('i', { style: { width: pct + '%', background: color, boxShadow: '0 0 12px ' + color } })),
        h('span', { className: 'xfe-signal-val' }, Number(value || 0) + ' 命中')
      );
    }

    function FlowConnector() {
      return h('div', { className: 'xfe-flowlink', 'aria-hidden': true },
        h('span', { className: 'xfe-flowline' }),
        h('i', { className: 'xfe-flowdot' }),
        h('i', { className: 'xfe-flowdot d2' }),
        h('i', { className: 'xfe-flowdot d3' })
      );
    }

    function PersonaHologram({ traits }) {
      const list = traits || [];
      const active = list.filter((t) => t.status === 'active');
      const candidates = list.filter((t) => t.status === 'candidate');
      const shown = (active.length ? active : candidates).slice(0, 6);
      const kinds = { preference: '喜好', taboo: '禁忌', habit: '习惯', decision_style: '决策倾向', workflow: '工作流' };
      const contexts = Array.from(new Set((active.length ? active : list).map((t) => t.context).filter(Boolean)));
      return h('div', { className: 'xfe-card xfe-persona' },
        h('div', { className: 'xfe-card-head' }, h('span', null, '人物画像投影 PERSONA HOLOGRAM'), h('span', { className: 'xfe-kicker' }, active.length ? '已成形 · ' + active.length + ' 条生效画像' : '待蒸馏 · 种子期')),
        h('div', { className: 'xfe-persona-grid' },
          h('div', { className: 'xfe-holo-stage', 'aria-hidden': true },
            h('svg', { className: 'xfe-holo-svg', viewBox: '0 0 220 240' },
              h('defs', null,
                h('radialGradient', { id: 'xfeHoloGlow', cx: '50%', cy: '40%', r: '60%' }, h('stop', { offset: '0%', stopColor: '#8bf4ff', stopOpacity: '.9' }), h('stop', { offset: '55%', stopColor: '#6b6bff', stopOpacity: '.35' }), h('stop', { offset: '100%', stopColor: '#0b1630', stopOpacity: '0' })),
                h('linearGradient', { id: 'xfeHoloLine', x1: '0', y1: '0', x2: '1', y2: '1' }, h('stop', { offset: '0%', stopColor: '#b9fbff' }), h('stop', { offset: '100%', stopColor: '#8f7cff' }))
              ),
              h('ellipse', { cx: 110, cy: 118, rx: 92, ry: 96, fill: 'url(#xfeHoloGlow)', opacity: .5 }),
              h('circle', { cx: 110, cy: 118, r: 86, fill: 'none', stroke: 'rgba(120,230,255,.35)', strokeDasharray: '4 8', className: 'xfe-holo-ring' }),
              h('circle', { cx: 110, cy: 118, r: 70, fill: 'none', stroke: 'rgba(160,140,255,.3)', strokeDasharray: '2 6' }),
              h('path', { d: 'M110 58c-18 0-31 14-31 33 0 12 4 22 11 28-3 9-9 14-17 18-13 6-21 17-23 34h120c-2-17-10-28-23-34-8-4-14-9-17-18 7-6 11-16 11-28 0-19-13-33-31-33z', fill: 'rgba(70,190,255,.15)', stroke: 'url(#xfeHoloLine)', strokeWidth: 1.6 }),
              h('path', { d: 'M84 140c8 6 17 9 26 9s18-3 26-9', fill: 'none', stroke: 'rgba(140,235,255,.55)', strokeWidth: 1 }),
              h('path', { d: 'M70 192h80', stroke: 'rgba(160,230,255,.35)', strokeWidth: 1, strokeDasharray: '3 5' })
            ),
            h('div', { className: 'xfe-holo-scan' }),
            h('div', { className: 'xfe-holo-caption' }, active.length ? '数字分身投影已激活' : '等待真实蒸馏数据成型')
          ),
          h('div', { className: 'xfe-persona-info' },
            h('div', { className: 'xfe-persona-stats' },
              h('span', { className: 'xfe-pill mint' }, '生效画像 ' + active.length),
              h('span', { className: 'xfe-pill gold' }, '候选 ' + candidates.length),
              h('span', { className: 'xfe-pill violet' }, '覆盖场景 ' + (contexts.length ? contexts.join(' / ') : '—'))
            ),
            h('div', { className: 'xfe-help', style: { margin: '8px 0 6px' } }, shown.length ? '人物详细描述（来自真实蒸馏画像，非编造）：' : '画像尚未成形：继续对话与蒸馏后，这里会逐步生成数字分身的形象与详细描述。'),
            shown.map((t) => h('div', { key: 'pg' + t.id, className: 'xfe-persona-line' },
              h('span', { className: 'xfe-persona-kind' }, kinds[t.kind] || t.kind || '特质'),
              h('span', { className: 'xfe-persona-text' }, t.text + (t.context ? '（' + t.context + '）' : '')),
              h('span', { className: 'xfe-persona-conf' }, Number(t.confidence || 0).toFixed(2))
            )),
            h('div', { className: 'xfe-help', style: { marginTop: 6, opacity: .7 } }, '说明：这是数据驱动的“科幻人物投影”，展示真实慢变特质与场景证据；后续可接更强视觉形象/形象生成，但不会编造没蒸馏出的特征。')
          )
        )
      );
    }

    function BrainMapLive({ brainmap, recall }) {
      const nodes = (brainmap && brainmap.nodes) || [];
      const edges = (brainmap && brainmap.edges) || [];
      const regions = (brainmap && brainmap.regions) || [];
      const pos = new Map(nodes.map((n) => [Number(n.somaId), n]));
      const pathIds = new Set();
      if (recall && Array.isArray(recall.activated)) for (const a of recall.activated) for (const id of (a.path || [])) pathIds.add(Number(id));
      const focusIds = new Set(nodes.slice().sort((a, b) => Number(b.strength || 0) - Number(a.strength || 0)).slice(0, 2).map((n) => Number(n.somaId)));
      const [hover, setHover] = useState(null);
      const regionName = (id) => { const rg = regions.find((x) => x.id === id); return rg ? rg.name : (id || '未分区'); };
      const edgeInfo = (e) => {
        const a = pos.get(Number(e.from)); const b = pos.get(Number(e.to));
        return ['记忆隧道 #' + e.from + ' → #' + e.to + ' ｜ 权重 ' + Number(e.weight || 0).toFixed(2), '类型：' + (e.type || e.tunnel_type || '关联') + ' ｜ ' + (Number(e.inhibitory) ? '抑制性' : '兴奋性'), '起点 #' + e.from + '：' + String((a && (a.summary || a.label)) || '—').slice(0, 110), '终点 #' + e.to + '：' + String((b && (b.summary || b.label)) || '—').slice(0, 110)].join('\n');
      };
      const nodeInfo = (n) => {
        const conn = edges.filter((e) => Number(e.from) === Number(n.somaId) || Number(e.to) === Number(n.somaId));
        const connLines = conn.slice(0, 6).map((e) => { const otherId = Number(e.from) === Number(n.somaId) ? e.to : e.from; const other = pos.get(Number(otherId)); return '· 隧道 #' + otherId + '（' + String((other && (other.summary || other.label)) || '未命名').slice(0, 28) + '）｜ 权重 ' + Number(e.weight || 0).toFixed(2) + ' ｜ ' + (e.type || e.tunnel_type || '关联') + (Number(e.inhibitory) ? ' ｜ 抑制' : ''); }).join('\n');
        return ['胞体 #' + n.somaId + ' ｜ ' + (n.status || '') + ' ｜ 强度 ' + Number(n.strength || 0).toFixed(2) + ' ｜ 脑区 ' + regionName(n.region), '摘要：' + String(n.summary || n.label || '—'), (n.modality || n.created_at) ? ('类型：' + (n.modality || '未标注') + (n.created_at ? ' ｜ 创建 ' + new Date(Number(n.created_at)).toLocaleString('zh-CN') : '')) : '', conn.length ? ('关联隧道 ' + conn.length + ' 条：\n' + connLines + (conn.length > 6 ? '\n… 其余 ' + (conn.length - 6) + ' 条未展开' : '')) : '关联隧道：0 条'].filter(Boolean).join('\n');
      };
      return h('div', { className: 'xfe-bmap' },
        h('svg', { viewBox: '0 0 320 220', preserveAspectRatio: 'xMidYMid meet' },
          regions.map((rg) => h('text', { key: 'r' + rg.id, className: 'xfe-brain-region', x: Math.max(0, Number(rg.cx || 160) - 14), y: Math.max(8, Number(rg.cy || 110) + 3) }, rg.name)),
          edges.map((e, i) => { const a = pos.get(Number(e.from)); const b = pos.get(Number(e.to)); if (!a || !b) return null; const hl = pathIds.size > 0 && pathIds.has(Number(e.from)) && pathIds.has(Number(e.to)); return h('line', { key: 'e' + i, x1: Number(a.x || 160), y1: Number(a.y || 110), x2: Number(b.x || 160), y2: Number(b.y || 110), className: 'xfe-bmap-line' + (hl ? ' ppr' : ''), style: { opacity: Math.max(0.12, Math.min(0.9, Number(e.weight || 0.3))) }, onMouseEnter: () => setHover(edgeInfo(e)), onMouseLeave: () => setHover(null) }); }),
          nodes.map((n) => { return h('circle', { key: 'n' + n.somaId, cx: Number(n.x || 160), cy: Number(n.y || 110), r: Math.max(2.2, Math.min(7.5, 2 + Number(n.strength || 0) * 5)), className: 'xfe-bmap-node' + (pathIds.has(Number(n.somaId)) ? ' path' : (focusIds.has(Number(n.somaId)) ? ' focus' : '')), style: { opacity: Number(n.opacity || 0.7) }, onMouseEnter: () => setHover(nodeInfo(n)), onMouseLeave: () => setHover(null) }); })
        ),
        h('div', { className: 'xfe-help', style: { marginTop: 5, minHeight: 18, whiteSpace: 'pre-wrap', lineHeight: 1.6 } }, hover || '悬停胞体或连线查看真实数据：胞体显示摘要/状态/强度/脑区/关联隧道；连线显示两端/权重/类型/抑制性')
      );
    }

    function ProjectionPanel({ proj, brainmap }) {
      const [q, setQ] = useState('');
      const [rc, setRc] = useState(null);
      const [rcBusy, setRcBusy] = useState(false);
      if (!proj) return h('div', { className: 'xfe-card' }, h('div', { className: 'xfe-help' }, '实时投影加载中…'));
      const nm = proj.neuromod || {}; const tb = proj.topbar || {}; const sm = proj.somas || {};
      const bars = [['DA', nm.da, '#ffd36e'], ['NE', nm.ne, '#4fe3ff'], ['ACh', nm.ach, '#9b8cff'], ['5HT', nm.sht, '#8ef0c0']];
      const regions = (brainmap && brainmap.regions) || [];
      const doRecall = async () => { if (!q.trim()) return; setRcBusy(true); try { const d = await call('/projection/recall?q=' + encodeURIComponent(q.trim())); setRc(d); } catch (e) {} setRcBusy(false); };
      return h('div', { className: 'xfe-card' },
        h('div', { className: 'xfe-card-head' }, h('span', null, '实时投影 PROJECTION'), h('span', { className: 'xfe-kicker' }, '只读 · SSE / 5s')),
        h('div', { className: 'xfe-help', style: { marginBottom: 8 } }, '顶栏：' + (tb.label || '清醒') + ' ｜ 胞体 ' + (sm.active || 0) + ' 生效 / ' + (sm.dormant || 0) + ' 休眠 ｜ 隧道 ' + (tb.effectiveTunnels || 0) + ' ｜ 疲劳 ' + Number(tb.fatigue || 0).toFixed(2) + ' ｜ 睡债 ' + Number(tb.sleep_debt || 0).toFixed(2) + ' ｜ 认知负荷 ' + Number(tb.cognitive_load || 0).toFixed(2)),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 } },
          h('div', null,
            h('div', { className: 'xfe-help', style: { marginBottom: 4 } }, '递质与心境'),
            bars.map((b) => h('div', { key: b[0], className: 'xfe-row', style: { marginBottom: 4 } },
              h('span', { style: { width: 34, fontSize: 10, color: b[2] } }, b[0]),
              h('div', { className: 'xfe-bar', style: { flex: 1, margin: 0 } }, h('i', { style: { width: Math.round(Number(b[1] || 0) * 100) + '%', background: b[2] } })),
              h('span', { className: 'xfe-muted', style: { width: 34, textAlign: 'right' } }, Number(b[1] || 0).toFixed(2))
            )),
            h('div', { className: 'xfe-help' }, '心境 ' + Number(nm.valence || 0).toFixed(2) + ' ｜ 唤醒 ' + Number(nm.arousal || 0).toFixed(2) + ' ｜ 无聊 ' + Number(nm.boredom || 0).toFixed(2) + ' ｜ 冲突 ' + Number(nm.conflict || 0).toFixed(2) + ' ｜ 检索深度 ' + Number((proj.bias && proj.bias.retrievalDepth) || 0))
          ),
          h('div', null,
            h('div', { className: 'xfe-help', style: { marginBottom: 4 } }, '八脑区投影（' + regions.reduce((a, r) => a + Number(r.count || 0), 0) + ' 胞体聚合）'),
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5 } }, regions.map((r) => h('span', { key: r.id, className: 'xfe-pill ' + (r.active > 0 ? 'mint' : ''), title: (r.hint || '') + ' · 平均强度 ' + r.avgStrength }, r.name + ' ' + r.count + (r.active ? '/' + r.active : '')))),
            brainmap && h('div', { className: 'xfe-help', style: { marginTop: 6 } }, '节点 ' + (brainmap.renderedNodes || 0) + ' ｜ 边 ' + (brainmap.renderedEdges || 0) + ' ｜ 有数据脑区 ' + regions.filter((r) => r.count > 0).length + '/8')
          )
        ),
        brainmap && h('div', { style: { marginTop: 10 } },
          h('div', { className: 'xfe-card-head', style: { marginBottom: 6 } }, h('span', null, '脑图 BRAINMAP · PPR 回忆'), h('span', { className: 'xfe-kicker' }, 'LOD ' + (brainmap.lod || 1))),
          h('div', { className: 'xfe-row', style: { marginBottom: 6 } },
            h('input', { className: 'xfe-input', placeholder: '输入线索，预览 PPR 回忆路径…', value: q, onChange: (e) => setQ(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') doRecall(); }, style: { flex: 1, minWidth: 120 } }),
            h('button', { className: 'xfe-btn', disabled: rcBusy || !q.trim(), onClick: doRecall }, rcBusy ? '回忆中…' : '回忆预览')
          ),
          h(BrainMapLive, { brainmap, recall: rc }),
          h('div', { className: 'xfe-help', style: { marginTop: 6 } }, (proj.attentionFocus ? '注意力焦点：#' + proj.attentionFocus.somaId + ' ' + proj.attentionFocus.summary + '（强度 ' + Number(proj.attentionFocus.strength || 0).toFixed(2) + '）' : '注意力焦点：暂无活跃胞体') + (rc && rc.activated && rc.activated.length ? ' ｜ PPR 激活 ' + rc.activated.length + ' 个胞体' : '')),
          rc && rc.activated && rc.activated.length > 0 && h('div', { style: { marginTop: 6 } }, rc.activated.map((a) => h('div', { key: 'rc' + a.id, className: 'xfe-snippet', style: { marginBottom: 6 } },
            h('span', { className: 'xfe-snippet-idx' }, String(a.id)),
            h('div', { className: 'xfe-snippet-body' },
              h('div', { className: 'xfe-snippet-meta' }, h('span', { className: 'xfe-snippet-tag' }, 'PPR 激活'), h('span', { className: 'xfe-snippet-score' }, 'activation ' + Number(a.activation || 0).toFixed(3))),
              h('div', { className: 'xfe-snippet-text' }, String(a.summary || '').slice(0, 110)),
              a.pathSummaries && a.pathSummaries.length > 1 && h('div', { className: 'xfe-help', style: { marginTop: 3 } }, '路径：' + a.pathSummaries.join(' → '))
            )
          )))
        ),
        (proj.recentSomas && proj.recentSomas.length > 0) && h('div', { style: { marginTop: 10 } },
          h('div', { className: 'xfe-help', style: { marginBottom: 5 } }, '回忆芯片 · 最近胞体'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, proj.recentSomas.slice(0, 5).map((s) => h('span', { key: 'ps' + s.id, className: 'xfe-snippet-tag', title: s.status + ' · 强度 ' + Number(s.current_strength || 0).toFixed(2) }, '#' + s.id + ' ' + String(s.summary || '').slice(0, 30))))
        ),
        (proj.notebook && proj.notebook.length > 0) && h('div', { style: { marginTop: 10 } },
          h('div', { className: 'xfe-help', style: { marginBottom: 5 } }, '本子 · 最近记录'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, proj.notebook.slice(0, 3).map((n) => h('span', { key: 'nb' + n.id, className: 'xfe-snippet-tag', title: String(n.body || '').slice(0, 160) }, '[' + n.kind + '] ' + String(n.title || '').slice(0, 24))))
        ),
        (proj.recentAssets && proj.recentAssets.length > 0) && h('div', { style: { marginTop: 8 } },
          h('div', { className: 'xfe-help', style: { marginBottom: 5 } }, '多模态资产'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, proj.recentAssets.slice(0, 4).map((a) => h('span', { key: 'as' + a.id, className: 'xfe-snippet-tag', title: String(a.path || '') + ' ' + String(a.caption || '').slice(0, 80) }, '[' + a.modality + '] ' + String(a.caption || a.path || '').slice(0, 26))))
        )
      );
    }

    function V3InsightPanel({ meta, models, eval8, hyper, capacity, onEval, evalBusy }) {
      const dims = (eval8 && eval8.dimensions) || [];
      const total = eval8 && eval8.totalDimensions ? eval8.totalDimensions : (dims.length || 8);
      const measured = eval8 && eval8.measuredCount != null ? eval8.measuredCount : dims.filter((d) => d.measured !== false && d.score != null).length;
      return h('div', { className: 'xfe-card', style: { marginTop: 0 } },
        h('div', { className: 'xfe-card-head' }, h('span', null, 'V3 洞察 SELF / EVAL'), h('span', { className: 'xfe-kicker' }, '只读')),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14 } },
          h('div', null,
            h('div', { className: 'xfe-help', style: { marginBottom: 4 } }, '自我元记忆'),
            meta ? h('div', { className: 'xfe-help' }, '状态 ' + (meta.label || meta.mode || '—') + ' ｜ 7d 漂移 ' + (meta.drift7d == null ? '—' : Number(meta.drift7d).toFixed(3)) + (meta.driftAlert ? ' ⚠' : '') + ' ｜ 30d 漂移 ' + (meta.drift30d == null ? '—' : Number(meta.drift30d).toFixed(3)) + ' ｜ 活跃 trait ' + (meta.traitActive || 0) + ' ｜ 低置信 ' + (meta.traitLowConfidence || 0)) : h('div', { className: 'xfe-help' }, '加载中…'),
            meta && meta.counts && h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '胞体 ' + (meta.counts.somas || 0) + ' ｜ 隧道 ' + (meta.counts.tunnels || 0) + ' ｜ 候选 ' + (meta.counts.candidates || 0) + ' ｜ 票据 ' + (meta.counts.tickets || 0) + ' ｜ 本子 ' + (meta.counts.notebook || 0) + ' ｜ 资产 ' + (meta.counts.multimodal_assets || 0)),
            h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '小模型：' + (models && models.models ? Object.keys(models.models).map((k) => k + '×' + (models.models[k].trained || 0)).join(' ｜ ') : '—')),
            hyper && h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '超图：聚类 ' + (hyper.clusterCount || 0) + ' ｜ 超边 ' + (hyper.hyperedgeCount || 0) + ' ｜ 节点 ' + (hyper.totalSomas || 0)),
            capacity && h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '容量：' + (capacity.dbBytes ? (capacity.dbBytes / 1048576).toFixed(1) + ' MB' : '—') + ' ｜ 隧道 ' + ((capacity.counts && capacity.counts.tunnels) || 0) + ' ｜ 均值 ' + (capacity.avgTunnelsPerSoma || 0) + (capacity.warnings && capacity.warnings.length ? ' ⚠ ' + capacity.warnings.join(',') : ''))
          ),
          h('div', null,
            h('div', { className: 'xfe-row', style: { marginBottom: 4 } }, h('div', { className: 'xfe-help', style: { flex: 1 } }, '实时 8 维评估'), h('button', { className: 'xfe-btn', disabled: !!evalBusy, onClick: onEval }, evalBusy ? '评估中…' : '刷新 8 维评估')),
            eval8 ? h('div', null,
              h('div', { className: 'xfe-help', style: { marginBottom: 4 } }, '实测覆盖 ' + measured + '/' + total + ' ｜ 已测均分 ' + (eval8.overall == null ? '—' : Number(eval8.overall).toFixed(3)) + (measured < total ? '（覆盖不足，仅供参考；未测项不填 0）' : '')),
              dims.map((d) => { const ok = d.measured !== false && d.score != null; const sc = ok ? Number(d.score) : null; return h('div', { key: d.id, className: 'xfe-row', style: { marginBottom: 3, opacity: ok ? 1 : .56 }, title: ok ? '' : ('未测：' + (d.reason || '缺少实时数据')) }, h('span', { className: 'xfe-help', style: { width: 102 } }, d.name), h('div', { className: 'xfe-bar', style: { flex: 1, margin: 0 } }, h('i', { style: { width: (sc == null ? 0 : Math.round(sc * 100)) + '%' } })), h('span', { className: 'xfe-muted', style: { width: 40, textAlign: 'right' } }, sc == null ? '未测' : sc.toFixed(2))); }),
              h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '未测项缺真实反馈/纠偏/工单/主动审计数据，不填默认分；不再混入 seed 分数。')
              , eval8.metrics && h('div', { className: 'xfe-help', style: { marginTop: 2 } }, '口径：反馈 ' + ((eval8.metrics && eval8.metrics.feedback_count) || 0) + ' 条' + (eval8.metrics.brier_score == null ? '' : ' ｜ Brier ' + Number(eval8.metrics.brier_score).toFixed(3)) + (eval8.metrics.ece == null ? '' : ' ｜ ECE ' + Number(eval8.metrics.ece).toFixed(3)) + '；准确/召回：' + (eval8.metrics && eval8.metrics.recall != null ? ('召回自检 ' + eval8.metrics.recall_hits + '/' + eval8.metrics.recall_cases) : '未测（需真实召回数据）') + (eval8.metrics && eval8.metrics.safety_cases != null ? ('；防污染：无效记忆探针 ' + eval8.metrics.safety_cases + ' 条，污染 ' + (eval8.metrics.safety_contaminated || 0) + ' 条') : '；防污染：未测') + '；不用反馈分数代填。')
            ) : h('div', { className: 'xfe-help' }, '点击按钮运行实时 8 维评估（仅用当前库真实指标；缺数据项标“未测”）')
          )
        )
      );
    }

    function MemPanel() {
      const [state, setState] = useState(null);
      const [error, setError] = useState('');
      const [tab, setTab] = useState('overview');
      const [memories, setMemories] = useState([]);
      const [commitments, setCommitments] = useState([]);
      const [decisions, setDecisions] = useState([]);
      const [episodes, setEpisodes] = useState([]);
      const [traits, setTraits] = useState([]);
      const [traitStatus, setTraitStatus] = useState('');
      const [gov, setGov] = useState({ hypotheses: [], corrections: [], collective: [], forgetting: [], improvements: [] });
      const [epQuery, setEpQuery] = useState('');
      const [query, setQuery] = useState('');
      const [statusFilter, setStatusFilter] = useState('');
      const [busy, setBusy] = useState(false);
      const [feedbackBusyId, setFeedbackBusyId] = useState(null);
      const [notice, setNotice] = useState('');
      const [models, setModels] = useState({ providers: [] });
      const [capturePol, setCapturePol] = useState(null);
      const [captureEvents, setCaptureEvents] = useState([]);
      const [llmPick, setLlmPick] = useState('__main__');
      const [proj, setProj] = useState(null);
      const [brainmap, setBrainmap] = useState(null);
      const [v3Meta, setV3Meta] = useState(null);
      const [v3Models, setV3Models] = useState(null);
      const [v3Eval, setV3Eval] = useState(null);
      const [v3EvalBusy, setV3EvalBusy] = useState(false);
      const [hypergraph, setHypergraph] = useState(null);
      const [v3Capacity, setV3Capacity] = useState(null);
      const [v3Lists, setV3Lists] = useState({ notebook: [], assets: [], sleep: [], busy: false, error: '' });
      const [v3Show, setV3Show] = useState({ notebook: 12, assets: 12, sleep: 8 });

      const refreshState = useCallback(async () => { try { const d = await call('/state'); setState(d); setError(''); } catch (e) { setError(String(e.message || e)); } }, []);
      const refreshMemories = useCallback(async () => { try { const d = await call('/memories?query=' + encodeURIComponent(query) + '&status=' + encodeURIComponent(statusFilter)); setMemories(d.claims || []); setCommitments(d.commitments || []); } catch (e) { setError(String(e.message || e)); } }, [query, statusFilter]);
      const refreshDecisions = useCallback(async () => { try { const d = await call('/decisions'); setDecisions(d.decisions || []); } catch (e) { setError(String(e.message || e)); } }, []);
      const feedbackDecision = async (id, outcome, confidence) => {
        const conf = confidence == null ? 0.5 : Math.max(0, Math.min(1, Number(confidence)));
        setFeedbackBusyId(id);
        try {
          await call('/v3/feedback', { method: 'POST', body: { decisionId: id, outcome, confidence: conf, note: 'ui' } });
          setDecisions((prev) => (prev || []).map((x) => x.id === id ? { ...x, feedback: { outcome, confidence: conf, ts: Date.now() } } : x));
          await refreshDecisions();
          flash('反馈已记录：' + (outcome >= 0.5 ? '有用' : '无用/需改进'));
        } catch (e) { setError('反馈保存失败：' + String(e.message || e)); flash('反馈保存失败：' + String(e.message || e)); }
        finally { setFeedbackBusyId(null); }
      };
      const refreshEpisodes = useCallback(async () => { try { const d = await call('/episodes?query=' + encodeURIComponent(epQuery) + '&limit=100'); setEpisodes(d.episodes || []); } catch (e) { setError(String(e.message || e)); } }, [epQuery]);
      const refreshTraits = useCallback(async () => { try { const d = await call('/traits?status=' + encodeURIComponent(traitStatus)); setTraits(d.traits || []); } catch (e) { setError(String(e.message || e)); } }, [traitStatus]);
      const refreshGovernance = useCallback(async () => {
        try {
          const [hs, cs, co, fg, im] = await Promise.all([
            call('/hypotheses?status=waiting'),
            call('/corrections'),
            call('/collective'),
            call('/forgetting'),
            call('/improvements')
          ]);
          setGov({ hypotheses: hs.hypotheses || [], corrections: cs.corrections || [], collective: co.proposals || [], forgetting: fg.log || [], improvements: im.proposals || [] });
        } catch (e) { setError(String(e.message || e)); }
      }, []);
      const refreshProjection = useCallback(async () => { try { const d = await call('/projection/state'); setProj(d); } catch (e) {} }, []);
      const refreshBrainmap = useCallback(async () => { try { const d = await call('/projection/brainmap?lod=1&limit=60'); setBrainmap(d); } catch (e) {} }, []);
      const refreshV3Insight = useCallback(async () => { try { const [m, md, hg, cap] = await Promise.all([call('/v3/self/meta'), call('/v3/models/status'), call('/projection/hypergraph?perCluster=12'), call('/v3/capacity')]); setV3Meta(m); setV3Models(md); setHypergraph(hg); setV3Capacity(cap); } catch (e) {} }, []);
      const refreshV3Eval = useCallback(async () => {
        setV3EvalBusy(true);
        try { await call('/v3/eval/recall', { method: 'POST', body: {} }); } catch (e) {}
        try { await call('/v3/eval/safety', { method: 'POST', body: {} }); } catch (e) {}
        try { const d = await call('/v3/eval/eight', { method: 'POST', body: {} }); setV3Eval(d); } catch (e) {}
        setV3EvalBusy(false);
      }, []);
      const refreshV3Lists = useCallback(async () => {
        setV3Lists((prev) => ({ ...prev, busy: true, error: '' }));
        try {
          const [n, a, s] = await Promise.all([call('/v3/notebook?limit=50'), call('/v3/assets?limit=50'), call('/v3/sleep/summaries?limit=20')]);
          setV3Lists({ notebook: n.notebook || [], assets: a.assets || [], sleep: s.summaries || [], busy: false, error: '' });
        } catch (e) {
          setV3Lists((prev) => ({ ...prev, busy: false, error: String(e && e.message || e) }));
        }
      }, []);
      const refreshModels = useCallback(async () => { try { const d = await call('/models'); setModels(d || { providers: [] }); const sel = d.selected || {}; setLlmPick(d.useMain === false && sel.provider && sel.model ? sel.provider + '|||' + sel.model : '__main__'); } catch (e) {} }, []);
      const refreshCapturePolicy = useCallback(async () => {
        try { const d = await call('/v3/capture/policy'); setCapturePol(d && d.policy || null); } catch (e) { setCapturePol(null); }
        try { const e = await call('/v3/capture/events'); setCaptureEvents((e && e.events) || []); } catch (e) { setCaptureEvents([]); }
      }, []);
      const flash = (msg) => { setNotice(String(msg || '')); if (window.__cmToastTimer) clearTimeout(window.__cmToastTimer); window.__cmToastTimer = setTimeout(() => setNotice(''), 3500); };
      useEffect(() => { refreshState(); const t = setInterval(refreshState, 8000); return () => clearInterval(t); }, [refreshState]);
      useEffect(() => { refreshProjection(); let es = null; try { if (typeof window !== 'undefined' && typeof window.EventSource === 'function') { es = new window.EventSource(API + '/projection/stream'); es.addEventListener('projection', (ev) => { try { setProj(JSON.parse(ev.data)); } catch {} }); } } catch {} const t = setInterval(refreshProjection, 8000); return () => { clearInterval(t); if (es) { try { es.close(); } catch {} } }; }, [refreshProjection]);
      useEffect(() => { if (tab === 'overview') { refreshBrainmap(); const t = setInterval(refreshBrainmap, 15000); return () => clearInterval(t); } return undefined; }, [tab, refreshBrainmap]);
      useEffect(() => { refreshV3Insight(); const t = setInterval(refreshV3Insight, 20000); return () => clearInterval(t); }, [refreshV3Insight]);
      useEffect(() => { if (tab === 'overview') { refreshEpisodes(); refreshMemories(); refreshTraits(); } else if (tab === 'episodes') refreshEpisodes(); else if (tab === 'memories') refreshMemories(); else if (tab === 'traits') refreshTraits(); else if (tab === 'governance') refreshGovernance(); else if (tab === 'decisions') refreshDecisions(); else if (tab === 'v3') refreshV3Lists(); else if (tab === 'settings') refreshModels(); }, [tab, refreshEpisodes, refreshMemories, refreshTraits, refreshGovernance, refreshDecisions, refreshModels, refreshV3Lists]);
      useEffect(() => { refreshModels(); }, [refreshModels]);
      useEffect(() => { if (tab === 'settings') refreshCapturePolicy(); }, [tab, refreshCapturePolicy]);

      const save = async (key, value) => {
        setBusy(true);
        try { const d = await call('/config', { method: 'POST', body: { key, value } }); setState(d.state); setError(''); flash('已保存：' + key + ' = ' + value); if (String(key).indexOf('llm') === 0) refreshModels(); return true; }
        catch (e) { setError(String(e.message || e)); flash('保存失败：' + String(e.message || e)); return false; }
        finally { setBusy(false); }
      };
      const saveCaptureEnabled = async (v) => {
        setBusy(true);
        try {
          const cur = capturePol || {};
          const events = Array.isArray(cur.events) && cur.events.length ? cur.events : ['message.user', 'message.assistant', 'decision', 'tool.call', 'file.edit'];
          const d = await call('/v3/capture/policy', { method: 'POST', body: { enabled: !!v, events, retentionDays: cur.retentionDays || 7, maxContentChars: cur.maxContentChars || 1200, redact: true } });
          setCapturePol(d && d.policy || null);
          setError('');
          flash('行为采集：' + (v ? '已开启（本地脱敏存储）' : '已关闭'));
        } catch (e) { setError(String(e.message || e)); flash('保存失败：' + String(e.message || e)); }
        finally { setBusy(false); }
      };
      const saveModelPick = async () => {
        setBusy(true);
        try {
          if (llmPick === '__main__') {
            const d = await call('/config', { method: 'POST', body: { key: 'llmUseMain', value: true } });
            setState(d.state);
            flash('已保存：LLM 增强模型 = 跟随主系统当前模型');
          } else {
            const parts = llmPick.split('|||');
            await call('/config', { method: 'POST', body: { key: 'llmUseMain', value: false } });
            await call('/config', { method: 'POST', body: { key: 'llmProvider', value: parts[0] } });
            const d = await call('/config', { method: 'POST', body: { key: 'llmModel', value: parts[1] } });
            setState(d.state);
            flash('已保存：LLM 增强模型 = ' + parts[0] + ' / ' + parts[1]);
          }
          setError('');
          await refreshModels();
        } catch (e) { setError(String(e.message || e)); flash('保存模型失败：' + String(e.message || e)); }
        finally { setBusy(false); }
      };
      const forget = async (id) => { setBusy(true); try { await call('/memories/forget', { method: 'POST', body: { id, reason: 'ui' } }); await refreshMemories(); await refreshState(); flash('已删除记忆 #' + id + '（软删除，不再注入）'); } catch (e) { setError(String(e.message || e)); } finally { setBusy(false); } };
      const traitAction = async (id, action, extra) => { setBusy(true); try { await call('/traits/action', { method: 'POST', body: Object.assign({ id, action }, extra || {}) }); await refreshTraits(); await refreshState(); flash('画像 #' + id + '：' + action); } catch (e) { setError(String(e.message || e)); flash('画像操作失败：' + String(e.message || e)); } finally { setBusy(false); } };
      const runDistill = async () => { setBusy(true); try { const d = await call('/traits/distill', { method: 'POST', body: {} }); await refreshTraits(); await refreshState(); flash('蒸馏完成：新增 ' + (d.created || 0) + '，更新 ' + (d.updated || 0) + '，自动转正 ' + (d.promoted || 0) + '，冲突 ' + (d.contested || 0)); } catch (e) { setError(String(e.message || e)); flash('蒸馏失败：' + String(e.message || e)); } finally { setBusy(false); } };
      const hypAction = async (id, action) => { setBusy(true); try { await call('/hypotheses/action', { method: 'POST', body: { id, action } }); await refreshGovernance(); await refreshState(); flash('假设 #' + id + '：' + action); } catch (e) { setError(String(e.message || e)); flash('假设操作失败：' + String(e.message || e)); } finally { setBusy(false); } };
      const correctionFeedback = async (id, outcome) => { setBusy(true); try { await call('/corrections/feedback', { method: 'POST', body: { id, outcome } }); await refreshGovernance(); flash('纠偏 #' + id + ' 反馈：' + outcome); } catch (e) { setError(String(e.message || e)); } finally { setBusy(false); } };
      const collectiveDecision = async (id, action) => { setBusy(true); try { await call('/collective/decision', { method: 'POST', body: { id, action } }); await refreshGovernance(); await refreshState(); flash('集体提案 #' + id + '：' + action); } catch (e) { setError(String(e.message || e)); } finally { setBusy(false); } };
      const genImprovements = async () => { setBusy(true); try { const d = await call('/improvements/generate', { method: 'POST', body: {} }); await refreshGovernance(); flash('升级提案生成完成：' + ((d.created && d.created.length) || 0) + ' 条'); } catch (e) { setError(String(e.message || e)); } finally { setBusy(false); } };
      const decisionImprovement = async (id, action) => { setBusy(true); try { const d = await call('/improvements/decision', { method: 'POST', body: { id, action } }); await refreshGovernance(); await refreshState(); flash('升级提案 #' + id + '：' + action + (d.ok ? ' ✓' : ' 失败')); } catch (e) { setError(String(e.message || e)); } finally { setBusy(false); } };
      const exportMemories = async () => {
        try {
          const data = await call('/export');
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = 'cognitive-memory-' + new Date().toISOString().slice(0, 10) + '.json';
          document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
          flash('已导出记忆快照 JSON（' + ((data.claims && data.claims.length) || 0) + ' 条 claims）');
        } catch (e) { setError(String(e.message || e)); flash('导出失败：' + String(e.message || e)); }
      };
      const backupMemories = async () => {
        try { const d = await call('/backup', { method: 'POST', body: {} }); flash('已创建备份：' + d.file); }
        catch (e) { setError(String(e.message || e)); flash('备份失败：' + String(e.message || e)); }
      };
      const runEval = async () => {
        try { const d = await call('/eval', { method: 'POST', body: {} }); await refreshState(); flash('评估已记录：决策 ' + (d.metrics.decision_count_recent || 0) + ' ｜ 澄清率 ' + (d.metrics.clarify_rate == null ? 0 : d.metrics.clarify_rate) + ' ｜ 深路由率 ' + (d.metrics.deep_route_rate == null ? 0 : d.metrics.deep_route_rate) + ' ｜ 反馈 ' + (d.metrics.feedback_count || 0)); }
        catch (e) { setError(String(e.message || e)); flash('评估失败：' + String(e.message || e)); }
      };

      const tabs = [['overview', '总览'], ['features', '功能说明'], ['episodes', '对话流水'], ['memories', '记忆管理'], ['traits', '画像'], ['decisions', '决策账本'], ['governance', '治理'], ['v3', '本子与资产'], ['settings', '设置与预算']];
      const descMap = { overview: '总览：实时用量、记忆概况与当前开关。', v3: 'V3 本子/资产/睡眠：只读查看本子记录、多模态资产与睡眠整合摘要。', features: '功能说明：MEMORY NEBULA 的完整说明——定位、认知闭环、界面、隐私与边界。', episodes: '对话流水：每条用户消息与助手回复的原始记录（本地 episodes 表）。所有对话都会存在这里；「记忆管理」只显示从对话中抽取出的长期事实/偏好/承诺。', memories: '记忆管理：搜索、筛选、软删除；删除后不再注入，历史仍保留。', decisions: '决策账本：每轮检索与对策评估的审计记录，解释“为什么说/为什么不说”。', settings: '设置与预算：总开关、功能开关与费用上限；改动即时生效并保存在本地 SQLite（toolsEnabled 需重启 DSH）。' };
      const tabBtn = (id, text) => h('button', { key: id, className: 'xfe-tab' + (tab === id ? ' active' : ''), title: descMap[id], onClick: () => setTab(id) }, text);

      let body = null;
      if (!state) body = h('div', { className: 'xfe-help' }, '正在加载…');
      else if (tab === 'overview') {
        const m = state.metrics || {}; const c = m.claims || {}; const u = state.usageToday || {}; const lu = state.usageLlm || {}; const lim = state.limits || {}; const em = state.evalMetrics || {};
        const asNum = (v) => (typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v)) ? Number(v) : null));
        const factsN = asNum(m.facts_total) != null ? asNum(m.facts_total) : (asNum(m.facts) != null ? asNum(m.facts) : (asNum(m.episodes) != null ? asNum(m.episodes) : 0));
        const traitsN = asNum(m.traits_total) != null ? asNum(m.traits_total) : (asNum(m.traits) != null ? asNum(m.traits) : (asNum(m.traits_count) != null ? asNum(m.traits_count) : 0));
        const signalData = [
          { label: 'LEX 词项', value: Number(m.claims_total || 0), color: '#4fe3ff', desc: '长期记忆（claims）' },
          { label: 'ACT 片段', value: Number(m.episodes || 0), color: '#9b8cff', desc: '对话流水（episodes）' },
          { label: 'GRAPH 事实', value: factsN, color: '#b6e55a', desc: '事实证据（facts）' },
          { label: 'PROFILE 画像', value: traitsN, color: '#ffd36e', desc: '慢变特质（traits）' }
        ];
        const sigMax = Math.max.apply(null, signalData.map((s) => s.value).concat([1]));
        const chain = [
          ['双源检索', state.switches.injectEnabled ? '开' : '关', state.switches.injectEnabled ? 'mint' : ''],
          ['LLM 增强', state.switches.llmEnabled ? (state.llmRoute ? state.llmRoute.provider + ' / ' + state.llmRoute.model : '开') : '关', state.switches.llmEnabled ? 'violet' : ''],
          ['外部嵌入', state.switches.embedEnabled ? '开' : '本地向量', state.switches.embedEnabled ? 'mint' : ''],
          ['主动心跳', state.switches.heartbeatEnabled ? '开' : '关', state.switches.heartbeatEnabled ? 'gold' : ''],
          ['纠偏镜像', state.switches.correctionEnabled ? '开' : '关', state.switches.correctionEnabled ? 'mint' : ''],
          ['今日 LLM', String(lu.tokens || 0) + ' tok', 'gold']
        ];
        const recentEps = (episodes || []).slice(0, 3);
        body = h('div', null,
          h(ProjectionPanel, { proj, brainmap }),
          h(V3InsightPanel, { meta: v3Meta, models: v3Models, eval8: v3Eval, hyper: hypergraph, capacity: v3Capacity, onEval: refreshV3Eval, evalBusy: v3EvalBusy }),
          h(FlowConnector),
          h('div', { className: 'xfe-dash' },
            h('div', { className: 'xfe-card' },
              h('div', { className: 'xfe-card-head' }, h('span', null, '检索层 RETRIEVAL'), h('span', { className: 'xfe-kicker' }, '本地多路 · 实时信号')),
              h('div', { className: 'xfe-signals' }, signalData.map((s) => h(SignalRow, { key: s.label, label: s.label, value: s.value, color: s.color, max: sigMax, desc: s.desc }))),
              h('div', { className: 'xfe-dyn-sub' }, '动力学 DYNAMICS · 记忆星图'),
              h('div', { className: 'xfe-constellation' }, h(NebulaGraph))
            ),
            h('div', { className: 'xfe-card' },
              h('div', { className: 'xfe-card-head' }, h('span', null, '数据链 DATA CHAIN'), h('span', { className: 'xfe-kicker' }, '状态快照')),
              h('div', { className: 'xfe-chain' }, chain.map((row) => h('div', { key: row[0], className: 'xfe-chain-row' }, h('span', null, row[0]), h('span', { className: 'xfe-pill ' + row[2] }, row[1])))),
              h('div', { className: 'xfe-card-head', style: { marginTop: 12 } }, h('span', null, '召回片段 RECALL'), h('span', { className: 'xfe-kicker' }, '最近对话')),
              recentEps.length === 0 && h('div', { className: 'xfe-help' }, '暂无对话片段'),
              recentEps.map((ep, i) => h('div', { key: 'rb' + ep.id, className: 'xfe-snippet' },
                h('span', { className: 'xfe-snippet-idx' }, i + 1),
                h('div', { className: 'xfe-snippet-body' },
                  h('div', { className: 'xfe-snippet-meta' },
                    h('span', { className: 'xfe-snippet-tag' }, ({ user: '用户', assistant: '助手', action: '动作', 'action-result': '动作结果' }[ep.speaker] || ep.speaker || '记忆')),
                    h('span', { className: 'xfe-snippet-score' }, '#' + ep.id + ' · ' + (ep.channel || 'main'))
                  ),
                  h('div', { className: 'xfe-snippet-text' }, String(ep.summary || '').slice(0, 120))
                )
              ))
            )
          ),
          h(FlowConnector),
          h('div', { className: 'xfe-grid' },
            h(Stat, { k: '记忆 / 对话片段', v: (m.claims_total || 0) + ' / ' + (m.episodes || 0), s: '长期记忆 ' + (m.claims_total || 0) + '（生效 ' + (c.active || 0) + ' · 冲突 ' + (c.contested || 0) + '）· 对话片段 ' + (m.episodes || 0) }),
            h(Stat, { k: '今日注入字符', v: (u.chars || 0) + ' / ' + lim.dailyInjectChars, s: '单次上限 ' + lim.budgetChars + ' 字符' }),
            h(Stat, { k: '今日估算 tokens', v: (u.tokens || 0) + ' / ' + lim.dailyInjectTokens, s: '注入次数 ' + (u.count || 0) }),
            h(Stat, { k: '今日 LLM tokens', v: (lu.tokens || 0) + ' / ' + lim.dailyLlmTokens, s: '增强调用 ' + (lu.count || 0) + ' 次' })
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '今日用量'),
            h(Bar, { label: '注入字符', used: u.chars || 0, cap: lim.dailyInjectChars || 0, unit: '字符' }),
            h(Bar, { label: '注入估算 tokens', used: u.tokens || 0, cap: lim.dailyInjectTokens || 0, unit: 'tokens' }),
            h(Bar, { label: 'LLM 增强 tokens', used: lu.tokens || 0, cap: lim.dailyLlmTokens || 0, unit: 'tokens' })
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '对称评估指标'),
            h('div', { className: 'xfe-help' }, '近期决策 ' + (em.decision_count_recent == null ? 0 : em.decision_count_recent) + ' ｜ 澄清率 ' + (em.clarify_rate == null ? 0 : em.clarify_rate) + ' ｜ 深路由率 ' + (em.deep_route_rate == null ? 0 : em.deep_route_rate) + ' ｜ 反馈数 ' + (em.feedback_count == null ? 0 : em.feedback_count) + ' ｜ Brier ' + (em.brier_score == null ? '-' : em.brier_score) + ' ｜ ECE ' + (em.ece == null ? '-' : em.ece) + ' ｜ 近期拒绝 ' + (em.recent_rejects == null ? 0 : em.recent_rejects))
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '当前开关'),
            h('div', { className: 'xfe-row' },
              h(Badge, { text: '总开关：' + (state.switches.enabled ? '开' : '关') }),
              h(Badge, { text: '自动注入：' + (state.switches.injectEnabled ? '开' : '关') }),
              h(Badge, { text: '自动写入：' + (state.switches.captureEnabled ? '开' : '关') }),
              h(Badge, { text: '提示词规则段：' + (state.switches.promptEnabled ? '开' : '关') }),
              h(Badge, { text: '记忆工具：' + (state.switches.toolsEnabled ? '开' : '关') }),
              h(Badge, { text: '主动心跳：' + (state.switches.heartbeatEnabled ? '开' : '关') }),
              h(Badge, { text: 'LLM 增强：' + (state.switches.llmEnabled ? '开' : '关') }),
              h(Badge, { text: '语义嵌入：' + (state.switches.embedEnabled ? '开' : '关') })
            ),
            h('div', { className: 'xfe-help', style: { marginTop: 8 } }, '当前 LLM 跟随的模型：' + (state.llmRoute ? (state.llmRoute.provider + ' / ' + state.llmRoute.model) : '未读取到（增强会自动跳过）'))
          ),
          h(PersonaHologram, { traits })
        );
      } else if (tab === 'features') {
        const whatRows = [
          ['定位', 'DSH profile 插件（Host 侧）：为大肥鱼主对话与 QQ 上的 DSH Agent 提供同一套本地持久记忆与认知门控。'],
          ['核心问题', '让 Agent 记得住、分得清、用得准、不乱提醒；在决策时独立审查、必要时纠偏，但决定权始终归用户。'],
          ['记忆形态', '原始事实（append-only）+ 证据链 + 双时态 claims + 慢变画像 traits + 承诺/待办 + 假设候诊室 + 主题/事实关系图。'],
          ['运行姿态', '写入先过信任门，回答前过采信门，外发先过表达门；本机 SQLite 存储，默认不上传。'],
          ['边界', '它不是意识或人格，也不会编造未蒸馏出的特征；是透明、可关闭、可回滚、可审计的“第二大脑”。']
        ];
        const loopSteps = [
          ['1', '写入 · 信任门控', '从对话与动作轨迹抽取偏好、禁忌、习惯、事实、承诺与决策倾向；去重合并、冲突挂起待确认、明确纠正则旧值 supersede；双时态保留历史；低证据观察进入假设候诊室。'],
          ['2', '检索 · 多路星图', 'FTS5 关键词、本地/外部语义向量、实体共现图与事实级超图 1–2 跳、Topic 主题层、状态驱动（到期承诺）、反证检索；RRF 融合后按有效性、隐私与优先级过滤。'],
          ['3', '采信 · 三问门控', '证据仍有效吗？与问题相关还是真正支持？没有它会明显更差吗？支持性需词项重叠、状态驱动或外部 embedding 相似度 ≥0.62；可选 LLM 复核 support/counterfactual，不通过时移除证据段。注入块带关系标签、观察日期、有效期与 fact# 溯源。'],
          ['4', '思考 · 路由与元认知', 'L0–L3 认知路由，高风险动作强制澄清；执行者/批评者/规划者三角色 + 反顺从检查（可选独立批评者模型路由）；对策评估写入 decisions 账本；身份锚点约束 + 回复后漂移审计。'],
          ['5', '画像 · 慢变数字分身', '从跨会话/跨情境证据蒸馏慢变特质（喜好/禁忌/习惯/决策倾向/行为模式）；强证据自动转正，弱证据进候选区，可确认/否认/退休；界面以「人物画像投影」呈现真实画像与场景证据。'],
          ['6', '纠偏 · 镜子不是法官', '纠偏独立门控要求 ≥3 条证据、跨 ≥2 会话与 ≥2 情境、证据直连活跃 fact、自评过阈且不在禁扰时段/领域；输出【校准镜像】提示既有惯性，引用你声明的边界/优先项；决定权永远在你，说“别提醒”或关闭开关即可停用。'],
          ['7', '代谢 · 睡眠整合与遗忘', '显著性与下限保护；三级遗忘（归档/失效/脱敏，日志可查）；低置信 claim 软衰减为 profile 并可被新证据复活；定时 + 会话边界 + 高显著触发睡眠整合：claim 回填、画像蒸馏、主题重建、升级提案、定时备份。'],
          ['8', '治理 · 可进化但不失控', '假设候诊室、集体记忆双源晋升 + 来源信誉隔离 + 冲突仲裁、纠偏反馈自动校准、自我升级提案（白名单 + 人工批准）、对称评估（DQA/SMR/承诺召回/正负变体 + 种子套件）、加密备份与导入恢复/增量同步 API。']
        ];
        body = h('div', null,
          h('div', { className: 'xfe-card' },
            h('div', { className: 'xfe-kicker' }, 'MEMORY NEBULA · 认知星云'),
            h('h3', { style: { fontSize: 17, letterSpacing: .8, marginBottom: 6 } }, '让大肥鱼拥有一座可追溯、可校准、可生长的第二大脑'),
            h('div', { className: 'xfe-help', style: { fontSize: 13, opacity: 0.86, lineHeight: 1.75 } }, '它不是一份冷冰冰的聊天记录，而是一套运行在本机的持续认知系统：把每一次对话、每一个承诺、每一次纠正，沉淀为带证据链的数字分身底座。事实如星尘，证据链如引力，画像如星体，纠偏如轨道校准，身份锚点如北极星——记忆在你的本地星云中流转、成形，并在需要时被有据可查地唤醒。')
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '它是什么'),
            whatRows.map((r) => h('div', { key: r[0], className: 'xfe-persona-line', style: { alignItems: 'flex-start' } },
              h('span', { className: 'xfe-persona-kind', style: { flex: '0 0 76px', textAlign: 'center' } }, r[0]),
              h('span', { className: 'xfe-persona-text' }, r[1])
            ))
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '它如何工作 · 认知闭环'),
            loopSteps.map((s) => h('div', { key: s[0], className: 'xfe-snippet', style: { marginBottom: 8 } },
              h('span', { className: 'xfe-snippet-idx' }, s[0]),
              h('div', { className: 'xfe-snippet-body' },
                h('div', { style: { fontWeight: 600, fontSize: 12.5, marginBottom: 3, color: '#d6f6ff' } }, s[1]),
                h('div', { className: 'xfe-help' }, s[2])
              )
            ))
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, 'MEMORY NEBULA 界面'),
            h('div', { className: 'xfe-help' }, '进入插件即是「记忆星云」驾驶舱：深空网格与液态玻璃模块、模块间流动光脉、检索层 RETRIEVAL 四色信号条（LEX/ACT/GRAPH/PROFILE）、动力学 DYNAMICS 记忆星图、数据链 DATA CHAIN、召回片段 RECALL、人物画像投影 PERSONA HOLOGRAM，以及治理/设置/记忆/画像等全部页签。所有展示数字来自真实本地状态，不做假数据。')
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '隐私与边界'),
            h('div', { className: 'xfe-help', style: { whiteSpace: 'pre-wrap', lineHeight: 1.8 } }, '· 所有记忆保存在本机 ~/.dsh/storages/cognitive-memory/memory.db；LLM 批评者与外部 embedding 为可选项，有每日 token 预算与失败回退。\n· 群聊默认只读非 private 记忆；记忆可导出、可备份、可加密、可遗忘。\n· 真实世界效果需要几天对话与反馈积累；外部 embedding、可选 API token、自动备份间隔等按需在设置中开启。\n· 多设备当前提供增量导出/导入 API，真正实时双向同步需要额外同步服务。\n· 与 Supermemory / memoir 各司其职，互不重复注入。')
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '成本图例'),
            h('div', { className: 'xfe-help' }, '离线/规则动作不调用模型，不消耗 token；只有“注入块”“系统提示”“工具 schema”“LLM 增强”“主动心跳触发提醒”会增加主模型请求 token。所有可增加的消耗都可在「设置与预算」里分别关闭或设上限。')
          )
        );
      } else if (tab === 'episodes') {
        body = h('div', null,
          h('div', { className: 'xfe-row', style: { marginBottom: 10 } },
            h('input', { className: 'xfe-input', placeholder: '搜索对话流水…', value: epQuery, onChange: (e) => setEpQuery(e.target.value), style: { width: 240 } }),
            h('button', { className: 'xfe-btn', title: '按关键词筛选原始对话片段', onClick: () => refreshEpisodes() }, '查询'),
            h('span', { className: 'xfe-muted' }, '共 ' + episodes.length + ' 条')
          ),
          episodes.length === 0 && h('div', { className: 'xfe-help' }, '还没有对话流水。'),
          episodes.map((ep) => h('div', { key: ep.id, className: 'xfe-item' },
            h('div', { className: 'xfe-muted' }, '#' + ep.id + ' ｜ ' + new Date(Number(ep.ts)).toLocaleString('zh-CN') + ' ｜ ' + ({ user: '用户', assistant: '助手', action: '动作', 'action-result': '动作结果' }[ep.speaker] || ep.speaker || '用户') + ' ｜ ' + (ep.channel || 'main')),
            h('div', { style: { marginTop: 4, whiteSpace: 'pre-wrap' } }, ep.summary)
          ))
        );
      } else if (tab === 'memories') {
        body = h('div', null,
          h('div', { className: 'xfe-row', style: { marginBottom: 10 } },
            h('input', { className: 'xfe-input', placeholder: '搜索记忆…', value: query, onChange: (e) => setQuery(e.target.value), style: { width: 200 } }),
            h('select', { className: 'xfe-input', value: statusFilter, onChange: (e) => setStatusFilter(e.target.value) },
              h('option', { value: '' }, '全部状态'),
              h('option', { value: 'active' }, '生效'),
              h('option', { value: 'contested' }, '冲突待确认'),
              h('option', { value: 'superseded' }, '已被取代'),
              h('option', { value: 'deprecated' }, '已删除')
            ),
            h('button', { className: 'xfe-btn', title: '按关键词与状态筛选记忆', onClick: () => refreshMemories() }, '查询'),
            h('span', { className: 'xfe-muted' }, '共 ' + memories.length + ' 条')
          ),
          memories.length === 0 && h('div', { className: 'xfe-help' }, '没有匹配的记忆。'),
          memories.map((c) => h('div', { key: c.id, className: 'xfe-item' },
            h('div', { className: 'xfe-row' },
              h('span', { style: { fontWeight: 600 } }, '#' + c.id),
              h(Chip, { text: STATUS[c.status] || c.status }),
              h('span', { className: 'xfe-muted' }, '置信 ' + Number(c.confidence || 0).toFixed(2) + ' ｜ 来源 ' + (c.origin_channel || '-') + ' ｜ 可见性 ' + (c.visibility || '-')),
              c.status !== 'deprecated' && h('button', { className: 'xfe-btn danger', style: { marginLeft: 'auto' }, disabled: busy, title: '软删除：不再注入，历史仍保留', onClick: () => forget(c.id) }, '删除')
            ),
            h('div', { style: { marginTop: 7 } }, c.subject + ' · ' + c.predicate + ' · ' + c.object)
          )),
          commitments.length > 0 && h('div', null,
            h('h3', { style: { marginTop: 16 } }, '承诺 / 待办'),
            commitments.map((cm) => h('div', { key: 'cm' + cm.id, className: 'xfe-item' }, '#' + cm.id + ' ' + cm.text + (cm.due_at ? ' ｜ 到期 ' + new Date(Number(cm.due_at)).toLocaleString('zh-CN') : '') + ' ｜ ' + cm.status))
          )
        );
      } else if (tab === 'traits') {
        const TSTATUS = { candidate: '候选', active: '生效', contested: '冲突待确认', rejected: '已否认', retired: '已退休' };
        body = h('div', null,
          h(PersonaHologram, { traits }),
          h('div', { className: 'xfe-row', style: { marginBottom: 10 } },
            h('select', { className: 'xfe-input', value: traitStatus, onChange: (e) => setTraitStatus(e.target.value) },
              h('option', { value: '' }, '全部状态'),
              h('option', { value: 'candidate' }, '候选'),
              h('option', { value: 'active' }, '生效'),
              h('option', { value: 'contested' }, '冲突待确认'),
              h('option', { value: 'rejected' }, '已否认'),
              h('option', { value: 'retired' }, '已退休')
            ),
            h('button', { className: 'xfe-btn', disabled: busy, title: '按状态筛选画像', onClick: () => refreshTraits() }, '查询'),
            h('button', { className: 'xfe-btn primary', disabled: busy, title: '从对话与动作片段归纳候选画像', onClick: runDistill }, '立即蒸馏'),
            h('span', { className: 'xfe-muted' }, '共 ' + traits.length + ' 条 ｜ 画像只作软先验，场景决策时需独立审查纠偏')
          ),
          traits.length === 0 && h('div', { className: 'xfe-help' }, '还没有画像。点击「立即蒸馏」从已有对话/动作片段归纳。'),
          traits.map((t) => h('div', { key: t.id, className: 'xfe-item' },
            h('div', { className: 'xfe-row' },
              h('span', { style: { fontWeight: 600 } }, '#' + t.id + ' ' + (t.kind || '')),
              h(Chip, { text: TSTATUS[t.status] || t.status }),
              h('span', { className: 'xfe-muted' }, '置信 ' + Number(t.confidence || 0).toFixed(2) + ' ｜ 证据 ' + Number(t.evidence_count || 0) + ' 条 ｜ 可见性 ' + (t.visibility || '-')),
              h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                t.status !== 'active' && h('button', { className: 'xfe-btn', disabled: busy, onClick: () => traitAction(t.id, 'confirm') }, '确认'),
                (t.status === 'candidate' || t.status === 'contested') && h('button', { className: 'xfe-btn danger', disabled: busy, onClick: () => traitAction(t.id, 'reject', { reason: 'ui' }) }, '否认'),
                t.status === 'active' && h('button', { className: 'xfe-btn', disabled: busy, onClick: () => traitAction(t.id, 'retire', { reason: 'ui' }) }, '退休')
              )
            ),
            h('div', { style: { marginTop: 7, whiteSpace: 'pre-wrap' } }, t.text + (t.context ? '（场景：' + t.context + '）' : '')),
            h('div', { className: 'meta' }, '证据：' + ((t.evidence || []).slice(0, 3).map((e) => '#' + e.episodeId + (e.channel ? '[' + e.channel + ']' : '')).join('、') || '无')),
            t.reason ? h('div', { className: 'xfe-muted' }, '原因：' + t.reason) : null
          ))
        );
      } else if (tab === 'governance') {
        body = h('div', null,
          h('div', { className: 'xfe-row', style: { marginBottom: 10 } },
            h('button', { className: 'xfe-btn', title: '刷新治理数据', onClick: () => refreshGovernance() }, '刷新'),
            h('button', { className: 'xfe-btn primary', disabled: busy, title: '根据纠偏反馈生成配置调整提案（需人工确认）', onClick: genImprovements }, '生成升级提案'),
            h('span', { className: 'xfe-muted' }, '假设 ' + gov.hypotheses.length + ' ｜ 提案 ' + gov.improvements.length + ' ｜ 集体 ' + gov.collective.length + ' ｜ 纠偏日志 ' + gov.corrections.length + ' ｜ 遗忘日志 ' + gov.forgetting.length)
          ),
          h('h3', null, '假设候诊室'),
          gov.hypotheses.length === 0 && h('div', { className: 'xfe-help' }, '暂无等待中的假设。'),
          gov.hypotheses.map((hp) => h('div', { key: 'h' + hp.id, className: 'xfe-item' },
            h('div', { className: 'xfe-row' },
              h('span', null, '#' + hp.id + ' ' + hp.kind + ' · ' + hp.text),
              h('span', { className: 'xfe-muted' }, '证据 ' + hp.evidence_count + ' ｜ 置信 ' + Number(hp.confidence || 0).toFixed(2)),
              h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                h('button', { className: 'xfe-btn', disabled: busy, onClick: () => hypAction(hp.id, 'promote') }, '提升为画像'),
                h('button', { className: 'xfe-btn danger', disabled: busy, onClick: () => hypAction(hp.id, 'reject') }, '拒绝')
              )
            )
          )),
          h('h3', { style: { marginTop: 16 } }, '升级提案（需人工确认）'),
          gov.improvements.length === 0 && h('div', { className: 'xfe-help' }, '暂无提案。可点「生成升级提案」根据纠偏反馈生成。'),
          gov.improvements.map((im) => h('div', { key: 'im' + im.id, className: 'xfe-item' },
            h('div', { className: 'xfe-row' },
              h('span', null, '#' + im.id + ' ' + im.title),
              h(Chip, { text: im.status }),
              h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                im.status === 'pending' && h('button', { className: 'xfe-btn', disabled: busy, onClick: () => decisionImprovement(im.id, 'approve') }, '批准生效'),
                im.status === 'pending' && h('button', { className: 'xfe-btn danger', disabled: busy, onClick: () => decisionImprovement(im.id, 'reject') }, '拒绝')
              )
            ),
            h('div', { className: 'xfe-help', style: { marginTop: 4 } }, im.rationale),
            h('div', { className: 'meta' }, '补丁：' + JSON.stringify(im.patch))
          )),
          h('h3', { style: { marginTop: 16 } }, '集体记忆提案'),
          gov.collective.length === 0 && h('div', { className: 'xfe-help' }, '暂无集体提案。'),
          gov.collective.map((co) => h('div', { key: 'co' + co.id, className: 'xfe-item' },
            h('div', { className: 'xfe-row' },
              h('span', null, '#' + co.id + ' [' + co.source_agent + '] ' + co.subject + ' ' + co.predicate + ' ' + co.object),
              h(Chip, { text: co.status }),
              h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                (co.status === 'pending' || co.status === 'conflict') && h('button', { className: 'xfe-btn', disabled: busy, onClick: () => collectiveDecision(co.id, 'promote') }, '提升'),
                (co.status === 'pending' || co.status === 'conflict') && h('button', { className: 'xfe-btn danger', disabled: busy, onClick: () => collectiveDecision(co.id, 'reject') }, '拒绝')
              )
            )
          )),
          h('h3', { style: { marginTop: 16 } }, '纠偏记录'),
          gov.corrections.length === 0 && h('div', { className: 'xfe-help' }, '暂无纠偏记录。'),
          gov.corrections.map((cr) => h('div', { key: 'cr' + cr.id, className: 'xfe-item' },
            h('div', { className: 'xfe-row' },
              h('span', null, '#' + cr.id + ' ' + cr.outcome + ' ｜ ' + (cr.risk || '') + ' / ' + (cr.reversibility || '')),
              h('span', { className: 'xfe-muted' }, String(cr.query || '').slice(0, 60)),
              h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                cr.outcome !== 'accepted' && h('button', { className: 'xfe-btn', disabled: busy, onClick: () => correctionFeedback(cr.id, 'accepted') }, '接受'),
                cr.outcome !== 'ignored' && h('button', { className: 'xfe-btn', disabled: busy, onClick: () => correctionFeedback(cr.id, 'ignored') }, '忽略'),
                cr.outcome !== 'negative' && h('button', { className: 'xfe-btn danger', disabled: busy, onClick: () => correctionFeedback(cr.id, 'negative') }, '负面')
              )
            )
          )),
          h('h3', { style: { marginTop: 16 } }, '遗忘日志（最近 ' + gov.forgetting.length + ' 条）'),
          gov.forgetting.slice(0, 20).map((fg) => h('div', { key: 'fg' + fg.id, className: 'xfe-item' }, '#' + fg.id + ' ' + fg.target_type + ' ' + fg.target_id + ' · ' + fg.mode + ' · ' + (fg.reason || '')))
        );
      } else if (tab === 'decisions') {
        const chosenLabel = (c) => ({ answer_with_memory: '带记忆回答', answer: '直接回答', abstain: '暂不回答', ask: '先澄清', clarify: '先澄清' }[c] || c || '-');
        const intentLabel = (i) => ({ factual_lookup: '事实查询', decision_support: '决策支持', promise_due: '承诺提醒', memory_recall: '记忆召回', task_execution: '任务执行' }[i] || i || '-');
        const parseDetail = (raw) => { try { return raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null; } catch { return null; } };
        const clipText = (v, n) => { const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
        body = h('div', null,
          h('div', { className: 'xfe-card', style: { marginBottom: 12 } },
            h('h3', null, '决策账本是什么'),
            h('div', { className: 'xfe-help' }, '记录每轮回答前“检索到什么、采信了几条、是否冲突/高风险、最终选择怎样回答”的审计结论。'),
            h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '用途：排查“为什么这次没想起来/为什么这样回答”，复盘记忆质量与安全决策，不是聊天内容。')
          ),
          h('div', { className: 'xfe-row', style: { marginBottom: 10 } }, h('button', { className: 'xfe-btn', title: '重新读取最近决策', onClick: refreshDecisions }, '刷新'), h('span', { className: 'xfe-muted' }, '最近 ' + decisions.length + ' 条决策（只读）')),
          decisions.length === 0 && h('div', { className: 'xfe-help' }, '还没有决策记录。'),
          decisions.map((d) => {
            const detail = parseDetail(d.detail);
            const hasDetail = !!(detail && detail.query);
            return h('div', { key: d.id, className: 'xfe-item' },
              h('div', { className: 'xfe-muted' }, '#' + d.id + ' ｜ ' + new Date(Number(d.ts)).toLocaleString('zh-CN') + ' ｜ 意图 ' + intentLabel(d.intent) + ' ｜ L' + d.cognitive_level + ' ｜ 自评 ' + (d.self_score == null ? '-' : d.self_score)),
              h('div', { style: { marginTop: 4, fontWeight: 600 } }, '选择：' + chosenLabel(d.chosen) + (d.chosen ? '（' + d.chosen + '）' : '')),
              detail && detail.query && h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '用户问题：' + clipText(detail.query, 180)),
              detail && Array.isArray(detail.evidence) && detail.evidence.length > 0 && h('div', { className: 'xfe-help', style: { marginTop: 4, whiteSpace: 'pre-wrap' } }, '采信证据（' + detail.evidence.length + '）：\n' + detail.evidence.map((ev) => '· [' + (ev.kind || '') + '#' + (ev.id == null ? '-' : ev.id) + '] ' + clipText(ev.text, 140) + (ev.confidence == null ? '' : '（置信 ' + Number(ev.confidence).toFixed(2) + '）')).join('\n')),
              detail && detail.guidance && h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '系统建议：' + clipText(detail.guidance, 200)),
              !hasDetail && h('div', { className: 'xfe-help', style: { marginTop: 4, opacity: .75 } }, '旧版记录：当时未保存问题/采信证据明细；新决策会显示用户问题、采信证据与系统建议。'),
              h('div', { className: 'xfe-help', style: { marginTop: 4 } }, d.rationale || '无额外说明'),
              d.feedback && h('div', { className: 'xfe-help', style: { marginTop: 4 } }, '已记录反馈：' + (Number(d.feedback.outcome) >= 0.5 ? '有用' : '无用/需改进') + (d.feedback.confidence == null ? '' : '（置信 ' + Number(d.feedback.confidence).toFixed(2) + '）') + '；再次点击可更新'),
              h('div', { className: 'xfe-row', style: { marginTop: 6 } }, h('button', { className: 'xfe-btn' + (d.feedback && Number(d.feedback.outcome) >= 0.5 ? ' primary' : ''), disabled: feedbackBusyId === d.id || !hasDetail, title: hasDetail ? '根据问题、采信证据与系统建议判断本次回答是否有用' : '旧记录缺少明细，无法可靠判断', onClick: () => feedbackDecision(d.id, 1, d.self_score) }, '有用' + (d.feedback && Number(d.feedback.outcome) >= 0.5 ? ' ✓' : '')), h('button', { className: 'xfe-btn' + (d.feedback && Number(d.feedback.outcome) < 0.5 ? ' primary' : ''), disabled: feedbackBusyId === d.id || !hasDetail, title: hasDetail ? '根据问题、采信证据与系统建议判断本次回答是否需要改进' : '旧记录缺少明细，无法可靠判断', onClick: () => feedbackDecision(d.id, 0, d.self_score) }, '无用/需改进' + (d.feedback && Number(d.feedback.outcome) < 0.5 ? ' ✓' : '')))
            );
          })
        );
      } else if (tab === 'v3') {
        const nb = v3Lists.notebook || []; const as = v3Lists.assets || []; const sl = v3Lists.sleep || [];
        const tsText = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? new Date(n).toLocaleString('zh-CN') : '—'; };
        const nbShown = nb.slice(0, v3Show.notebook); const asShown = as.slice(0, v3Show.assets); const slShown = sl.slice(0, v3Show.sleep);
        body = h('div', null,
          h('div', { className: 'xfe-card', style: { marginBottom: 12 } },
            h('h3', null, '本子与资产是什么'),
            h('div', { className: 'xfe-help' }, '本子：系统在睡眠/反思中写下的内省与整合小结；多模态资产：登记的图片/音频/文件信息；睡眠摘要：每次睡眠整合的结果。全部只读，不会自动读取屏幕或上传文件。')
          ),
          h('div', { className: 'xfe-row', style: { marginBottom: 10 } }, h('button', { className: 'xfe-btn', disabled: v3Lists.busy, onClick: refreshV3Lists }, v3Lists.busy ? '读取中…' : '刷新本子/资产/睡眠'), h('span', { className: 'xfe-muted' }, '只读 · 本子 ' + nb.length + ' ｜ 资产 ' + as.length + ' ｜ 睡眠摘要 ' + sl.length)),
          v3Lists.error ? h('div', { className: 'xfe-card', style: { marginBottom: 12, borderColor: 'rgba(255,120,120,.35)' } }, h('div', { className: 'xfe-help', style: { color: '#ffb3b3' } }, '读取失败：' + v3Lists.error)) : null,
          h('div', { className: 'xfe-card', style: { marginBottom: 12 } },
            h('div', { className: 'xfe-card-head' }, h('span', null, '本子 NOTEBOOK · ' + nb.length), h('span', { className: 'xfe-kicker' }, '只读')),
            nb.length === 0 ? h('div', { className: 'xfe-help' }, v3Lists.busy ? '读取中…' : '暂无本子记录') : nbShown.map((n) => h('div', { key: 'vn' + n.id, className: 'xfe-item' },
              h('div', { className: 'xfe-muted' }, '#' + n.id + ' ｜ ' + (n.kind || '-') + ' ｜ ' + tsText(n.ts || n.created_at)),
              h('div', { style: { fontWeight: 600, marginTop: 3 } }, String(n.title || '')),
              h('div', { className: 'xfe-help', style: { marginTop: 3, whiteSpace: 'pre-wrap' } }, String(n.body || '').slice(0, 700))
            )),
            nb.length > nbShown.length && h('div', { className: 'xfe-row', style: { marginTop: 8 } }, h('button', { className: 'xfe-btn', onClick: () => setV3Show((p) => ({ ...p, notebook: p.notebook + 20 })) }, '显示更多本子（剩余 ' + (nb.length - nbShown.length) + '）'))
          ),
          h('div', { className: 'xfe-card', style: { marginBottom: 12 } },
            h('div', { className: 'xfe-card-head' }, h('span', null, '多模态资产 ASSETS · ' + as.length), h('span', { className: 'xfe-kicker' }, '只读')),
            as.length === 0 ? h('div', { className: 'xfe-help' }, v3Lists.busy ? '读取中…' : '暂无登记资产（当前 live 库资产为 0；这是正常空状态）') : asShown.map((a) => h('div', { key: 'va' + a.id, className: 'xfe-item' },
              h('div', { className: 'xfe-muted' }, '#' + a.id + ' ｜ ' + (a.modality || '-') + ' ｜ ' + tsText(a.created_at)),
              h('div', { style: { fontWeight: 600, marginTop: 3 } }, String(a.caption || a.path || '')),
              h('div', { className: 'xfe-help' }, String(a.path || '').slice(0, 140))
            )),
            as.length > asShown.length && h('div', { className: 'xfe-row', style: { marginTop: 8 } }, h('button', { className: 'xfe-btn', onClick: () => setV3Show((p) => ({ ...p, assets: p.assets + 12 })) }, '显示更多资产（剩余 ' + (as.length - asShown.length) + '）'))
          ),
          h('div', { className: 'xfe-card' },
            h('div', { className: 'xfe-card-head' }, h('span', null, '睡眠摘要 SLEEP · ' + sl.length), h('span', { className: 'xfe-kicker' }, '只读')),
            sl.length === 0 ? h('div', { className: 'xfe-help' }, v3Lists.busy ? '读取中…' : '暂无睡眠摘要') : slShown.map((s) => h('div', { key: 'vs' + s.id, className: 'xfe-item' },
              h('div', { className: 'xfe-muted' }, '#' + s.id + ' ｜ ' + (s.trigger || '-') + ' ｜ ' + tsText(s.period_end || s.created_at)),
              h('div', { className: 'xfe-help', style: { marginTop: 3, whiteSpace: 'pre-wrap' } }, String(s.summary || '').slice(0, 700))
            )),
            sl.length > slShown.length && h('div', { className: 'xfe-row', style: { marginTop: 8 } }, h('button', { className: 'xfe-btn', onClick: () => setV3Show((p) => ({ ...p, sleep: p.sleep + 12 })) }, '显示更多睡眠摘要（剩余 ' + (sl.length - slShown.length) + '）'))
          )
        );
      } else if (tab === 'settings') {
        const sw = state.switches || {}; const lim = state.limits || {}; const emb = state.embed || {}; const corr = state.correction || {};
        const tg = (key, label, desc, cost, costKind) => h(Toggle, { key, label, desc, cost, costKind, checked: !!sw[key], disabled: busy, onChange: (v) => save(key, v) });
        body = h('div', null,
          h('div', { className: 'xfe-card' },
            h('h3', null, '功能开关（改完立即生效）'),
            tg('enabled', '总开关', '关闭后：不自动注入、不写入新记忆、不注册/不执行工具、不主动提醒。唯一的总闸门。', '总闸门', ''),
            tg('injectEnabled', '自动注入记忆块', '每轮在相关时把核心证据块追加到上下文。关闭它=完全省下这部分上下文 token。', '耗主模型输入 token', 'cost'),
            tg('captureEnabled', '自动写入记忆', '每轮结束从对话里抽取偏好/事实/承诺写入本地库。纯规则，不调用模型。', '离线免费', 'free'),
            tg('correctionEnabled', '纠偏提醒（校准镜像）', '是什么：只有画像证据跨多情境且直连原始事实时才触发，默认作为提示而非裁决；可在对话里说“别提醒”或关闭此开关。', '离线免费 · 少量注入 token', 'cost'),
            tg('promptEnabled', '系统提示规则段', '在系统提示里放“如何使用记忆”的说明段，每个请求都附带少量 token；关闭可省。', '每请求少量 token', 'cost'),
            tg('toolsEnabled', '注册记忆工具（需重启）', '注册 15 个 memory_cog_* 工具，工具 schema 每个请求都会占 token。关闭后省 schema token，但重启才生效。', '工具 schema token', 'cost'),
            tg('heartbeatEnabled', '主动心跳', '是什么：后台每分钟检查“有没有到期承诺/待机事项”，在 08:00–22:00 且额度够时，只给主对话发一条提醒。默认关；触发提醒时才消耗注入 token，检查本身免费。', '触发时才耗 token', 'cost'),
            tg('llmEnabled', 'LLM 增强（批评者+对策建议）', '是什么：在深思/冲突/高风险轮次，额外让主系统模型帮忙审一遍证据与回答建议。自动跟随主系统当前模型（不用手填）；受每日 LLM token 上限限制，失败/超限自动回退规则版。', '额外模型 token', 'cost'),
            tg('embedEnabled', '外部语义嵌入', '是什么：用外部嵌入接口计算真实语义向量，替换本地哈希向量做相似度检索。调用外部服务（可能计费），失败自动回退本地；不影响主模型 token。', '外部服务 · 可能计费', 'cost')
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '行为采集（默认关闭）'),
            h('div', { className: 'xfe-help', style: { marginBottom: 6 } }, '开启后，在本插件总开关打开且策略启用时，采集本轮用户/助手消息摘要、decision、tool.call 与文件编辑路径（已脱敏/截断，默认保留 7 天）。不采集屏幕原始流或密钥；可随时关闭。'),
            h(Toggle, { label: '启用行为采集', desc: '写入本地 capture_events 表；关闭后不再新增事件。', checked: !!(capturePol && capturePol.enabled), disabled: busy || !capturePol, onChange: saveCaptureEnabled }),
            h('div', { className: 'xfe-help', style: { marginTop: 4 } }, capturePol ? ('允许 ' + ((capturePol.events && capturePol.events.length) || 0) + ' 类事件 ｜ 保留 ' + capturePol.retentionDays + ' 天 ｜ 单条最长 ' + capturePol.maxContentChars + ' 字符') : '正在读取采集策略…'),
            h('div', { className: 'xfe-help', style: { marginTop: 8 } }, '最近采集日志（最多 5 条，已脱敏）'),
            captureEvents.length === 0 ? h('div', { className: 'xfe-help' }, '暂无采集事件') : captureEvents.slice(0, 5).map((ev) => h('div', { key: ev.id, className: 'xfe-help', style: { marginTop: 2 } }, '[' + String(ev.type || '') + '] ' + String(ev.summary || '').slice(0, 90)))
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '纠偏门控与禁扰'),
            h(TextSetting, { label: '禁用纠偏的领域', value: corr.disabledDomains || '', placeholder: '例如 finance,health', desc: '逗号分隔；命中这些上下文领域时不输出校准镜像。', onSave: (v) => save('correctionDisabledDomains', v) }),
            h(TextSetting, { label: '禁扰时段', value: corr.quietHours || '', placeholder: '例如 22-8 或 0-24', desc: '24 小时制；处于该时段不输出校准镜像（支持跨午夜）。', onSave: (v) => save('quietHours', v) })
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '注入与心跳预算'),
            h(NumSetting, { label: '单次注入字符', value: lim.budgetChars, desc: '每次注入证据块上限（默认 1400 字符 ≈ 900 tokens）。越小越省，但可能少带证据。', onSave: (v) => save('budgetChars', v) }),
            h(NumSetting, { label: '每日注入字符', value: lim.dailyInjectChars, desc: '每日所有注入的字符总上限（默认 60000）；用完后自动停止注入，聊天不受影响。', onSave: (v) => save('dailyInjectChars', v) }),
            h(NumSetting, { label: '每日注入估算 tokens', value: lim.dailyInjectTokens, desc: '每日注入的估算 token 上限（默认 40000，按字符/1.5 估算）；达到即停注。', onSave: (v) => save('dailyInjectTokens', v) }),
            h(NumSetting, { label: '心跳检查间隔（毫秒）', value: lim.heartbeatIntervalMs, desc: '主动心跳多久检查一次（默认 60000ms）；只影响检查频率，不增加提醒次数。', onSave: (v) => save('heartbeatIntervalMs', v) }),
            h(NumSetting, { label: '自动备份间隔（小时，0=关）', value: lim.backupIntervalHours || 0, desc: '大于 0 时在后台睡眠整合时按间隔写备份；设置环境变量 DSH_COGMEM_BACKUP_KEY 时自动加密。', onSave: (v) => save('backupIntervalHours', v) })
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, 'LLM 增强'),
            h('div', { className: 'xfe-help', style: { marginBottom: 6 } }, '默认跟随主系统当前模型；也可以从下面列表选一个固定模型覆盖。'),
            h('div', { className: 'xfe-field' },
              h('label', null, 'LLM 增强模型'),
              h('select', { className: 'xfe-input', style: { minWidth: 300 }, value: llmPick, disabled: busy, onChange: (e) => setLlmPick(e.target.value) },
                h('option', { value: '__main__' }, '跟随主系统当前模型' + (state.llmRoute ? '（' + state.llmRoute.provider + ' / ' + state.llmRoute.model + '）' : '（未读取到）')),
                (models.providers || []).map((p) => h('optgroup', { key: p.provider, label: p.name || p.provider }, (p.models || []).map((m) => h('option', { key: p.provider + '|||' + m.id, value: p.provider + '|||' + m.id }, (m.name || m.id) + ' · ' + p.provider))))
              ),
              h('button', { className: 'xfe-btn primary', title: '保存模型选择（立即生效）', disabled: busy, onClick: saveModelPick }, '保存模型'),
              h('div', { className: 'xfe-help' }, '当前生效模型：' + (state.llmRoute ? (state.llmRoute.provider + ' / ' + state.llmRoute.model) : '未读取到'))
            ),
            h(NumSetting, { label: '每日 LLM token 上限', value: lim.dailyLlmTokens, desc: '增强调用的每日 token 预算（默认 20000）；超限后本轮自动跳过模型增强，退回规则版。', onSave: (v) => save('dailyLlmTokens', v) }),
            h(NumSetting, { label: '单次最大输出 tokens', value: lim.llmMaxTokens, desc: '每次增强调用允许模型输出的最大 token 数（默认 500）。越小越省。', onSave: (v) => save('llmMaxTokens', v) }),
            h('div', { className: 'xfe-muted' }, '今日 LLM 用量：' + ((state.usageLlm && state.usageLlm.tokens) || 0) + ' tokens / ' + lim.dailyLlmTokens + ' ｜ ' + ((state.usageLlm && state.usageLlm.count) || 0) + ' 次')
          ),
          h('div', { className: 'xfe-card' },
            h('h3', null, '外部语义嵌入接口'),
            h(TextSetting, { label: '批评者 Provider（可选）', value: (state.llmCritic && state.llmCritic.provider) || '', placeholder: '留空跟随主模型', desc: '可选：给 LLM 批评者/采信复核单独指定 provider，与提议者模型隔离；需同时填写 model。', onSave: (v) => save('llmCriticProvider', v) }),
            h(TextSetting, { label: '批评者 Model（可选）', value: (state.llmCritic && state.llmCritic.model) || '', placeholder: '留空跟随主模型', desc: '可选：给 LLM 批评者单独指定 model；与 provider 同时填写才生效。', onSave: (v) => save('llmCriticModel', v) }),
            h(TextSetting, { label: '接口地址 embedEndpoint', value: emb.endpoint || '', placeholder: '例如 http://127.0.0.1:11434/api/embeddings', desc: '支持 OpenAI 兼容 /v1/embeddings 或 Ollama /api/embeddings；留空则即使开关打开也回退本地向量。', onSave: (v) => save('embedEndpoint', v) }),
            h(TextSetting, { label: '嵌入模型 embedModel', value: emb.model || '', placeholder: '例如 nomic-embed-text', desc: '填本地/远程嵌入模型名；服务不可用时自动回退本地哈希向量，不影响对话。', onSave: (v) => save('embedModel', v) })
          ),
          h('div', { className: 'xfe-help' }, '说明：开关与数值写入本机 SQLite 设置表并即时生效；唯一例外是 toolsEnabled（工具在插件加载时注册，需重启 DSH）。预算只能约束本插件自己的额外消耗，不能控制主对话其它部分。')
        );
      }

      const m0 = state ? (state.metrics || {}) : {};
      const u0 = state ? (state.usageToday || {}) : {};
      const lu0 = state ? (state.usageLlm || {}) : {};
      return h('div', { className: 'xfe-root' },
        h('style', null, CSS),
        h(NebulaBackdrop),
        h('div', { className: 'xfe-shell' },
          h('aside', { className: 'xfe-side' },
            h('div', { className: 'xfe-brand' },
              h('div', { className: 'xfe-brand-orb' }),
              h('div', null,
                h('div', { className: 'xfe-brand-title' }, '自我意识觉醒'),
                h('div', { className: 'xfe-brand-sub' }, 'MEMORY NEBULA · 认知星云')
              )
            ),
            h('div', { className: 'xfe-side-label' }, '架构分层 · NAVIGATION'),
            h('div', { className: 'xfe-tabs' }, tabs.map((t) => tabBtn(t[0], t[1]))),
            state && h('div', { className: 'xfe-side-stats' },
              h('div', { className: 'xfe-side-stat' }, h('span', null, '会话片段'), h('b', null, String(m0.episodes || 0))),
              h('div', { className: 'xfe-side-stat' }, h('span', null, '长期记忆'), h('b', null, String(m0.claims_total || 0))),
              h('div', { className: 'xfe-side-stat' }, h('span', null, '今日注入'), h('b', null, String(u0.tokens || 0) + ' tok')),
              h('div', { className: 'xfe-side-stat' }, h('span', null, 'LLM 增强'), h('b', null, String(lu0.tokens || 0) + ' tok'))
            ),
            h('div', { className: 'xfe-side-label', style: { marginTop: 8 } }, 'LOCAL · SQLITE · 不上传'),
            h('div', { className: 'xfe-side-glow' })
          ),
          h('main', { className: 'xfe-main' },
            h('div', { className: 'xfe-topbar' },
              h('div', { className: 'xfe-live' },
                state && h('span', { className: 'xfe-pill ' + (state.switches.enabled ? 'mint' : '') }, '总开关 ' + (state.switches.enabled ? '开' : '关')),
                state && h('span', { className: 'xfe-pill' }, '自动注入 ' + (state.switches.injectEnabled ? '开' : '关')),
                state && h('span', { className: 'xfe-pill gold' }, '今日注入 ' + ((state.usageToday && state.usageToday.chars) || 0) + ' 字符'),
                state && h('span', { className: 'xfe-pill violet' }, 'LLM 增强 ' + (state.switches.llmEnabled ? '开' : '关')),
                proj && proj.topbar && h('span', { className: 'xfe-pill ' + (proj.topbar.high_sleep_pressure ? 'gold' : 'mint') }, (proj.topbar.label || '清醒') + ' · 胞体 ' + (proj.topbar.activeSomas || 0) + ' / 隧道 ' + (proj.topbar.effectiveTunnels || 0))
              ),
              h('div', { className: 'xfe-row' },
                h('button', { className: 'xfe-btn', title: '立即刷新状态与用量（每 8 秒还会自动刷新）', onClick: refreshState }, '刷新状态'),
                h('button', { className: 'xfe-btn', title: '下载当前记忆快照为 JSON 文件', onClick: exportMemories }, '导出 JSON'),
                h('button', { className: 'xfe-btn', title: '在 ~/.dsh/storages/cognitive-memory/backups 生成带时间戳的 JSON 备份', onClick: backupMemories }, '创建备份'),
                h('button', { className: 'xfe-btn primary', title: '运行一次对称评估并写入 eval_runs', onClick: runEval }, '运行评估')
              )
            ),
            h('div', { className: 'xfe-hero' },
              h('div', { className: 'xfe-hero-orb' }),
              h('div', null,
                h('div', { className: 'xfe-kicker' }, 'SELF-AWARE COGNITIVE LAYER · 记忆星云'),
                h('h2', { className: 'xfe-title' }, '自我意识觉醒'),
                h('p', { className: 'xfe-sub' }, '写入先过信任门，检索多路信号，回答前过采信门；画像为星，纠偏为镜，身份锚点为北极星——让每一次对话都沉淀为可追溯的数字分身。')
              )
            ),
            error && h('div', { className: 'xfe-item', style: { borderColor: 'rgba(255,90,90,.6)', color: '#ff9c9c' } }, '⚠️ ' + error),
            notice && h('div', { className: 'xfe-item', style: { borderColor: 'rgba(80,220,160,.5)', color: '#a8f0cc' } }, '✓ ' + notice),
            h('div', { className: 'xfe-desc' }, descMap[tab]),
            body,
            h('div', { className: 'xfe-footer' }, '数据保存在本机 ~/.dsh/storages/cognitive-memory/memory.db ｜ 与 Supermemory / memoir 各司其职')
          )
        )
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, MemPanel));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 23, label: () => '自我意识觉醒' }, MemIcon));
      },
    };
  },
});
