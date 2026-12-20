(()=>{
 // Ensure the install button exists on every page, including pages missing the installer script.
 const ensureInstallButton=()=>{
  if(window.__shababnaInstallScriptLoaded||document.querySelector('script[data-shababna-install]'))return;
  const script=document.createElement('script');script.src='./install.js?v=2';script.dataset.shababnaInstall='1';
  (document.body||document.head||document.documentElement).appendChild(script);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensureInstallButton,{once:true});else ensureInstallButton();
 const ensureAppLoader=()=>{
  let style=document.getElementById('shababna-app-loader-style');
  if(!style){
   style=document.createElement('style');style.id='shababna-app-loader-style';
   style.textContent=`
    #shababna-app-loader{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 34%,rgba(50,91,155,.34),transparent 48%),linear-gradient(145deg,#101f3d,#080f20 72%);color:#fff;opacity:1;visibility:visible;transition:opacity .28s ease,visibility .28s ease;font-family:Arial,Tahoma,sans-serif}
    #shababna-app-loader.is-hidden{opacity:0;visibility:hidden;pointer-events:none}
    #shababna-app-loader .loader-content{width:min(330px,88vw);display:flex;flex-direction:column;align-items:center;text-align:center;gap:18px}
    #shababna-app-loader img{width:94px;height:94px;object-fit:contain;filter:drop-shadow(0 8px 22px rgba(104,169,255,.24));animation:shababnaLoaderPulse 1.8s ease-in-out infinite}
    #shababna-app-loader .loader-title{font-size:17px;font-weight:700;letter-spacing:.2px}
    #shababna-app-loader .loader-subtitle{font-size:12px;color:#b9c9e6;opacity:.88}
    #shababna-app-loader .loader-track{width:100%;height:7px;border-radius:20px;overflow:hidden;background:rgba(255,255,255,.14);box-shadow:inset 0 1px 3px rgba(0,0,0,.28)}
    #shababna-app-loader .loader-progress{height:100%;width:38%;border-radius:20px;background:linear-gradient(90deg,#61a8f5,#a6d9ff,#61a8f5);box-shadow:0 0 14px rgba(111,181,255,.62);animation:shababnaLoaderMove 1.25s ease-in-out infinite}
    #shababna-app-loader .loader-message{font-size:13px;color:#d8e7ff}
    @keyframes shababnaLoaderMove{0%{transform:translateX(260%)}100%{transform:translateX(-290%)}}
    @keyframes shababnaLoaderPulse{0%,100%{transform:scale(1);opacity:.92}50%{transform:scale(1.055);opacity:1}}
    @media(prefers-reduced-motion:reduce){#shababna-app-loader img,#shababna-app-loader .loader-progress{animation:none}}
   `;
   (document.head||document.documentElement).append(style);
  }
  let layer=document.getElementById('shababna-app-loader');
  if(!layer){
   layer=document.createElement('div');layer.id='shababna-app-loader';layer.setAttribute('role','status');layer.setAttribute('aria-live','polite');
   layer.innerHTML='<div class="loader-content"><img src="./Untitled-1.png" alt="شعار الكنيسة"><div class="loader-title">كنيسة العذراء مريم والبابا كيرلس السادس</div><div class="loader-subtitle">باغخان</div><div class="loader-track"><div class="loader-progress"></div></div><div class="loader-message">جاري التحميل...</div></div>';
   (document.body||document.documentElement).append(layer);
  }
  return layer;
 };
 let appLoaderTimer=null;
 window.showAppLoader=(message)=>{
  if(appLoaderTimer)clearTimeout(appLoaderTimer);
  appLoaderTimer=setTimeout(()=>{
   appLoaderTimer=null;
   const layer=ensureAppLoader();const label=layer.querySelector('.loader-message');
   if(label)label.textContent=message||'جاري التحميل...';
   layer.classList.remove('is-hidden');
  },450);
 };
 window.hideAppLoader=()=>{
  if(appLoaderTimer){clearTimeout(appLoaderTimer);appLoaderTimer=null}
  const layer=document.getElementById('shababna-app-loader');if(!layer)return;
  layer.classList.add('is-hidden');
  setTimeout(()=>{if(layer.classList.contains('is-hidden'))layer.remove()},360);
 };
})();

(()=>{
 const themeKey='youth-theme-mode';
 let mode='dark';
 try{mode=localStorage.getItem(themeKey)||'dark'}catch(e){}
 const appVersion='1.0.100';
 const $=(s,r=document)=>r.querySelector(s);
 const initials=()=>{
  const name=($('#adminName')?.textContent||$('#servantName')?.textContent||$('#memberName')?.textContent||$('#pf_full_name')?.value||'').trim();
  if(!name||name==='...')return '👤';
  const words=name.split(/\s+/).filter(Boolean);
  return words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(''):Array.from(name).slice(0,2).join('');
 };
 const applyTheme=()=>{document.documentElement.dataset.theme=mode};
 const paintAvatar=()=>{
  const target=$('.youth-avatar');if(!target)return;
  const candidates=['#profileAvatarImage','#roleAvatarImage'].map(s=>$(s)).filter(img=>img?.getAttribute('src')&&img.dataset.avatarFailed!=='1');
  const source=candidates.find(img=>img.style.display!=='none')||candidates[0];
  const url=source?.getAttribute('src');
  let image=$('img',target);
  if(url){
   if(!image){image=document.createElement('img');image.alt='';target.replaceChildren(image)}
   if(image.dataset.source!==url){image.dataset.source=url;image.onerror=()=>{image.remove();if(source){source.dataset.avatarFailed='1';source.style.display='none'}target.textContent=initials()};image.onload=()=>target.setAttribute('aria-label','الصورة الشخصية');image.src=url}
  }else if(image){image.remove();target.textContent=initials()}
  else if(target.textContent!==initials())target.textContent=initials();
 };
 const roleForPage=()=>{
  const body=document.body;
  if(body.classList.contains('admin-dashboard'))return 'admin';
  if(body.classList.contains('servant-dashboard'))return 'servant';
  if(body.classList.contains('member-dashboard'))return 'member';
  try{const cached=localStorage.getItem('youth-user-role');if(['admin','servant','member'].includes(cached))return cached}catch(e){}
  const path=(location.pathname.split('/').pop()||'').toLowerCase();
  if(path.startsWith('admin-')||['admin.html','quiz-manage.html','goal-reviews.html','goals-manage.html','member-details.html','points.html'].includes(path))return 'admin';
  if(['servant.html','servant-members.html','attendance.html','lessons.html','essay-review.html','exam-review.html'].includes(path))return 'servant';
  return 'member';
 };
 const dockCatalog={
  admin:[
   ['🏠','الرئيسية','admin.html'],['⛪','مواعيد القداسات','liturgy-times.html'],['👥','إدارة الأعضاء','admin-members.html'],['🧑‍🤝‍🧑','المخدومون','servant-members.html'],['📋','الحضور','attendance.html'],['⭐','النقاط','points.html'],['📝','إدارة الامتحانات','quiz-manage.html'],['📚','الامتحانات','quizzes.html'],['✍️','تصحيح الامتحانات','essay-review.html'],['🚌','الرحلات','events.html'],['🎯','إدارة الأهداف','goals-manage.html'],['📖','الأهداف','goals.html'],['📘','الدروس','lessons.html'],['💬','الشات والأسئلة','chat.html?tab=questions'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🔔','الإشعارات','notifications.html'],['💡','مقترحات التطوير','suggestions.html'],['👤','حسابي','profile.html']
  ],
  servant:[
   ['🏠','الرئيسية','servant.html'],['⛪','مواعيد القداسات','liturgy-times.html'],['👥','المخدومون','servant-members.html'],['📋','الحضور','attendance.html'],['📚','الدروس','lessons.html'],['📝','الامتحانات','quizzes.html'],['✍️','تصحيح الامتحانات','essay-review.html'],['💬','الشات والأسئلة','chat.html?tab=questions'],['🎯','الأهداف','goals.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🚌','الرحلات','events.html'],['🔔','الإشعارات','notifications.html'],['💡','مقترحات التطوير','suggestions.html'],['👤','حسابي','profile.html']
  ],
  member:[
   ['🏠','الرئيسية','dashboard.html'],['⛪','مواعيد القداسات','liturgy-times.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🎯','الأهداف','goals.html'],['📝','الامتحانات','quizzes.html'],['💬','الشات والأسئلة','chat.html?tab=questions'],['🚌','الرحلات','events.html'],['📔','نوّتي الروحية','spiritual-journal.html'],['🔔','الإشعارات','notifications.html'],['💡','مقترحات التطوير','suggestions.html'],['👤','حسابي','profile.html']
  ]
 };
 const defaultDock={
  admin:['admin.html','admin-members.html','attendance.html','points.html','quiz-manage.html','events.html','liturgy-times.html','suggestions.html','profile.html'],
  servant:['servant.html','servant-members.html','attendance.html','lessons.html','quizzes.html','questions.html','liturgy-times.html','suggestions.html','profile.html'],
  member:['dashboard.html','bible.html','agpeya.html','questions.html','goals.html','quizzes.html','events.html','liturgy-times.html','suggestions.html','profile.html']
 };
 const getDockLinks=role=>{
  const catalog=dockCatalog[role]||dockCatalog.member,key='youth-dock-links-'+role;
  let selected=defaultDock[role]||defaultDock.member;
  try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(Array.isArray(saved))selected=saved.filter(href=>catalog.some(item=>item[2]===href))}catch(e){}
  const path=(location.pathname.split('/').pop()||'').toLowerCase();
  if(!selected.length)selected=[...(defaultDock[role]||defaultDock.member)];
  if(catalog.some(item=>item[2]===path)&&!selected.includes(path))selected.push(path);
  return catalog.filter(item=>selected.includes(item[2])).map(item=>({icon:item[0],label:item[1],href:item[2],active:item[2]===path}));
 };
 const addDock=()=>{
  const page=(location.pathname.split('/').pop()||'').toLowerCase();
  if(page==='account.html'||page==='index.html'||$('.youth-dock'))return;
  const role=roleForPage(),catalog=dockCatalog[role]||dockCatalog.member;
  const dock=document.createElement('nav');dock.className='youth-dock';dock.setAttribute('aria-label','التنقل السريع');
  const render=()=>{
   dock.querySelectorAll('.youth-dock-item[href]').forEach(el=>el.remove());
   getDockLinks(role).forEach(item=>{
    const a=document.createElement('a');a.className='youth-dock-item';a.href=item.href;a.textContent=item.icon;a.setAttribute('aria-label',item.label);a.title=item.label;
    if(item.active)a.setAttribute('aria-current','page');
    const tip=document.createElement('span');tip.className='dock-tip';tip.textContent=item.label;a.append(tip);dock.insertBefore(a,customize);
   });
  };
  const customize=document.createElement('button');customize.type='button';customize.className='youth-dock-item youth-dock-customize';customize.textContent='⚙️';customize.setAttribute('aria-label','تخصيص الاختصارات');customize.title='تخصيص الاختصارات';
  const tip=document.createElement('span');tip.className='dock-tip';tip.textContent='تخصيص الاختصارات';customize.append(tip);
  const panel=document.createElement('section');panel.className='youth-dock-panel';panel.hidden=true;panel.setAttribute('aria-label','تخصيص شريط الاختصارات');
  const heading=document.createElement('div');heading.className='youth-dock-panel-heading';heading.textContent='اختار الاختصارات اللي تظهر في الشريط';
  const list=document.createElement('div');list.className='youth-dock-options';
  const save=(items)=>{try{localStorage.setItem('youth-dock-links-'+role,JSON.stringify(items))}catch(e){}};
  catalog.forEach(item=>{
   const label=document.createElement('label');label.className='youth-dock-option';
   const check=document.createElement('input');check.type='checkbox';check.value=item[2];check.checked=getDockLinks(role).some(x=>x.href===item[2]);
   check.addEventListener('change',()=>{
    const current=getDockLinks(role).map(x=>x.href),next=check.checked?[...current,item[2]]:current.filter(h=>h!==item[2]);
    if(!next.length){check.checked=true;return}
    save([...new Set(next)]);render();
   });
   const name=document.createElement('span');name.textContent=item[0]+' '+item[1];label.append(check,name);list.append(label);
  });
  const reset=document.createElement('button');reset.type='button';reset.className='youth-dock-reset';reset.textContent='استعادة الاختصارات الافتراضية';
  reset.addEventListener('click',()=>{try{localStorage.removeItem('youth-dock-links-'+role)}catch(e){};panel.hidden=true;render();});
  panel.append(heading,list,reset);
  customize.addEventListener('click',()=>{panel.hidden=!panel.hidden});
  document.addEventListener('click',event=>{if(!panel.contains(event.target)&&!customize.contains(event.target))panel.hidden=true});
  dock.append(customize);document.body.append(dock,panel);render();
  let pointerAtBottom=false;
  const pageIsAtBottom=()=>window.scrollY>120&&window.scrollY+window.innerHeight>=Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)-110;
  const syncDockVisibility=()=>dock.classList.toggle('is-visible',pointerAtBottom||pageIsAtBottom()||dock.contains(document.activeElement));
  window.addEventListener('pointermove',event=>{
   pointerAtBottom=event.pointerType!=='touch'&&event.clientY>=window.innerHeight-34;
   syncDockVisibility();
  },{passive:true});
  window.addEventListener('scroll',syncDockVisibility,{passive:true});
  window.addEventListener('resize',syncDockVisibility,{passive:true});
  window.addEventListener('blur',()=>{pointerAtBottom=false;syncDockVisibility()});
  dock.addEventListener('focusin',syncDockVisibility);
  dock.addEventListener('focusout',()=>requestAnimationFrame(syncDockVisibility));
  syncDockVisibility();
 };
 const paint=()=>{
  applyTheme();
  if(activeHolidayId)applyHolidayPalette(activeHolidayId);
  const theme=$('.youth-theme');if(theme)theme.innerHTML=mode==='dark'?'☀️ <span>الوضع الفاتح</span>':'🌙 <span>الوضع الداكن</span>';
  const logout=$('.youth-logout');if(logout&&!logout.disabled)logout.textContent='تسجيل الخروج';
  document.documentElement.lang='ar';document.documentElement.dir='rtl';
  paintAvatar();
 };
 const addBar=()=>{
  if(!document.querySelector('link[data-christmas-theme]')){const seasonal=document.createElement('link');seasonal.rel='stylesheet';seasonal.href='./theme.css?v=39';seasonal.dataset.christmasTheme='1';document.head.append(seasonal)}
  if(!document.body)return;
  if(!document.getElementById('christmas-runtime-style')){const winterStyle=document.createElement('style');winterStyle.id='christmas-runtime-style';winterStyle.textContent="\n/* Christmas final polish: no overhead garland; bright, coherent light theme; real falling crystals. */\nhtml[data-theme=\"dark\"] body .youth-globalbar::before,\nhtml[data-theme=\"dark\"] body .youth-globalbar::after,\nhtml[data-theme=\"light\"] body .youth-globalbar::before,\nhtml[data-theme=\"light\"] body .youth-globalbar::after,\nhtml:not([data-theme]) body .youth-globalbar::before,\nhtml:not([data-theme]) body .youth-globalbar::after,\nhtml body .youth-globalbar::before,\nhtml body .youth-globalbar::after{\n content:none!important;display:none!important;visibility:hidden!important;\n opacity:0!important;background:none!important;border:0!important;\n box-shadow:none!important;filter:none!important;height:0!important;min-height:0!important;\n}\nhtml[data-theme=\"dark\"] body,html:not([data-theme]) body{\n background:\n  radial-gradient(ellipse at 50% -12%,rgba(79,156,229,.32),transparent 53%),\n  radial-gradient(ellipse at 8% 65%,rgba(58,112,191,.12),transparent 42%),\n  linear-gradient(160deg,#102653 0%,#0a1b40 54%,#07132e 100%)!important;\n color:#f5f9ff!important;\n}\nhtml[data-theme=\"light\"]{\n color-scheme:light!important;\n --ui-bg:#edf7ff!important;--ui-surface:#ffffff!important;--ui-surface2:#eaf4ff!important;\n --ui-text:#17345b!important;--ui-muted:#536d8c!important;--ui-primary:#188fc9!important;\n --ui-border:rgba(59,137,190,.2)!important;\n --bg:#edf7ff!important;--background:#edf7ff!important;--surface:#fff!important;\n --surface-2:#eaf4ff!important;--card:#fff!important;--text:#17345b!important;\n --muted:#536d8c!important;--primary:#188fc9!important;--accent:#4eb8e8!important;\n}\nhtml[data-theme=\"light\"] body{\n background:\n  radial-gradient(ellipse at 50% -12%,rgba(255,255,255,.98),transparent 54%),\n  radial-gradient(ellipse at 9% 75%,rgba(168,211,245,.26),transparent 43%),\n  radial-gradient(ellipse at 93% 31%,rgba(194,225,250,.24),transparent 42%),\n  linear-gradient(155deg,#e1f1ff 0%,#f8fcff 52%,#e9f5ff 100%)!important;\n color:#17345b!important;\n}\nhtml[data-theme=\"light\"] .youth-globalbar{\n background:rgba(247,251,255,.96)!important;\n color:#17345b!important;border-bottom:1px solid rgba(74,148,198,.2)!important;\n box-shadow:0 8px 28px rgba(45,102,151,.12)!important;\n}\nhtml[data-theme=\"light\"] .youth-home,\nhtml[data-theme=\"light\"] .youth-account{color:#17345b!important}\nhtml[data-theme=\"light\"] .panel,html[data-theme=\"light\"] .form-card,\nhtml[data-theme=\"light\"] .glass,html[data-theme=\"light\"] .card,\nhtml[data-theme=\"light\"] .item,html[data-theme=\"light\"] .stat,\nhtml[data-theme=\"light\"] .welcome,html[data-theme=\"light\"] .quiz-question-card,\nhtml[data-theme=\"light\"] .quiz-review-attempt,html[data-theme=\"light\"] .quiz-review-question,\nhtml[data-theme=\"light\"] fieldset,html[data-theme=\"light\"] .auth-container,\nhtml[data-theme=\"light\"] .thread,html[data-theme=\"light\"] .metric,\nhtml[data-theme=\"light\"] .check-card,html[data-theme=\"light\"] .prayer,\nhtml[data-theme=\"light\"] .day,html[data-theme=\"light\"] .member{\n background-color:rgba(255,255,255,.96)!important;\n color:#17345b!important;\n border-color:rgba(78,148,196,.2)!important;\n box-shadow:0 13px 34px rgba(43,101,151,.10),inset 0 1px 0 rgba(255,255,255,.95)!important;\n}\nhtml[data-theme=\"light\"] h1,html[data-theme=\"light\"] h2,\nhtml[data-theme=\"light\"] h3,html[data-theme=\"light\"] h4,\nhtml[data-theme=\"light\"] strong,html[data-theme=\"light\"] label,\nhtml[data-theme=\"light\"] td,html[data-theme=\"light\"] th{color:#173b66!important}\nhtml[data-theme=\"light\"] p,html[data-theme=\"light\"] small,\nhtml[data-theme=\"light\"] .muted,html[data-theme=\"light\"] .meta{color:#536d8c!important}\nhtml[data-theme=\"light\"] input,html[data-theme=\"light\"] select,\nhtml[data-theme=\"light\"] textarea{\n background:#f6fbff!important;color:#17345b!important;\n border-color:rgba(74,145,194,.25)!important;\n}\nhtml[data-theme=\"light\"] button,html[data-theme=\"light\"] .btn,\nhtml[data-theme=\"light\"] .button{\n background:linear-gradient(135deg,#168fc9,#55c4ed)!important;\n color:#fff!important;border-color:rgba(255,255,255,.72)!important;\n box-shadow:0 7px 18px rgba(26,137,191,.17)!important;\n}\nhtml[data-theme=\"light\"] .youth-global-actions .youth-theme{\n background:linear-gradient(135deg,#315f96,#489bd0)!important;color:#fff!important;\n}\n/* A thin settled-snow lip on the upper edge of cards in both modes. */\nhtml[data-theme=\"dark\"] .panel,html[data-theme=\"dark\"] .form-card,\nhtml[data-theme=\"dark\"] .glass,html[data-theme=\"dark\"] .card,\nhtml[data-theme=\"dark\"] .item,html[data-theme=\"dark\"] .stat,\nhtml[data-theme=\"dark\"] .welcome,html[data-theme=\"dark\"] .quiz-question-card,\nhtml[data-theme=\"dark\"] .quiz-review-attempt,html[data-theme=\"dark\"] .quiz-review-question{\n background-image:\n  radial-gradient(ellipse 15px 4px at 8% 0%,rgba(255,255,255,.92) 0 53%,transparent 100%),\n  radial-gradient(ellipse 19px 4px at 36% 0%,rgba(222,242,255,.82) 0 53%,transparent 100%),\n  radial-gradient(ellipse 13px 4px at 65% 0%,rgba(255,255,255,.9) 0 53%,transparent 100%),\n  radial-gradient(ellipse 17px 4px at 91% 0%,rgba(222,242,255,.78) 0 53%,transparent 100%)!important;\n background-repeat:no-repeat!important;\n}\nhtml[data-theme=\"light\"] .panel,html[data-theme=\"light\"] .form-card,\nhtml[data-theme=\"light\"] .glass,html[data-theme=\"light\"] .card,\nhtml[data-theme=\"light\"] .item,html[data-theme=\"light\"] .stat,\nhtml[data-theme=\"light\"] .welcome,html[data-theme=\"light\"] .quiz-question-card,\nhtml[data-theme=\"light\"] .quiz-review-attempt,html[data-theme=\"light\"] .quiz-review-question{\n background-image:\n  radial-gradient(ellipse 15px 4px at 8% 0%,#fff 0 53%,transparent 100%),\n  radial-gradient(ellipse 19px 4px at 36% 0%,#dcefff 0 53%,transparent 100%),\n  radial-gradient(ellipse 13px 4px at 65% 0%,#fff 0 53%,transparent 100%),\n  radial-gradient(ellipse 17px 4px at 91% 0%,#dcefff 0 53%,transparent 100%)!important;\n background-repeat:no-repeat!important;\n border-top:1px solid rgba(255,255,255,.95)!important;\n}\n/* Snow and stars fall continuously from the top edge, not static dots. */\n.christmas-snowfall{\n position:fixed!important;inset:0!important;z-index:99969!important;\n display:block!important;overflow:hidden!important;pointer-events:none!important;\n}\n.christmas-snowfall span{\n position:absolute!important;top:-9vh!important;display:block!important;\n padding:0!important;margin:0!important;font-size:0!important;line-height:0!important;\n opacity:.82!important;color:#eaf7ff!important;\n filter:drop-shadow(0 0 7px rgba(146,208,255,.48))!important;\n animation-name:winterCrystalRain!important;animation-timing-function:linear!important;\n animation-iteration-count:infinite!important;will-change:transform!important;\n}\n.christmas-snowfall span svg{\n display:block!important;width:100%!important;height:100%!important;overflow:visible!important;\n}\n.christmas-snowfall span.star{color:#ffe5a5!important;opacity:.92!important;filter:drop-shadow(0 0 8px rgba(255,220,139,.55))!important}\nhtml[data-theme=\"light\"] .christmas-snowfall span{color:#5c9dca!important;opacity:.62!important;filter:drop-shadow(0 0 5px rgba(69,146,197,.32))!important}\nhtml[data-theme=\"light\"] .christmas-snowfall span.star{color:#d39a39!important;opacity:.84!important}\n@keyframes winterCrystalRain{\n 0%{transform:translate3d(0,-12vh,0) rotate(0deg)}\n 50%{transform:translate3d(var(--sway,24px),52vh,0) rotate(180deg)}\n 100%{transform:translate3d(calc(var(--sway,24px)*-.35),116vh,0) rotate(360deg)}\n}\n.christmas-scene{display:block!important;z-index:2!important}\nhtml[data-theme=\"light\"] .christmas-scene{opacity:.62!important}\nhtml[data-theme=\"light\"] .christmas-scene .snowbank{fill:#fff!important}\nhtml[data-theme=\"light\"] .christmas-scene .snowbank-back{fill:#9fc7e8!important;opacity:.55!important}\nhtml[data-theme=\"light\"] .christmas-scene .tree{fill:#416b91!important;stroke:#deefff!important}\nhtml[data-theme=\"light\"] .christmas-scene .deer,\nhtml[data-theme=\"light\"] .christmas-scene .antler{fill:#315b86!important;stroke:#315b86!important}\nhtml[data-theme=\"light\"] .christmas-scene .window{fill:#e7af4f!important}\n@media(max-width:700px){\n .christmas-snowfall span{opacity:.72!important}\n .christmas-scene{height:92px!important}\n}\n@media(prefers-reduced-motion:reduce){\n .christmas-snowfall span{animation:none!important;top:14vh!important;opacity:.5!important}\n}\n";document.head.append(winterStyle)}
  if(!document.getElementById('christmas-runtime-style')){
   const winterStyle=document.createElement('style');
   winterStyle.id='christmas-runtime-style';
   winterStyle.textContent=`
html[data-theme="dark"] body,html:not([data-theme]) body{
 background:radial-gradient(ellipse at 50% -10%,rgba(76,151,220,.28),transparent 52%),linear-gradient(155deg,#102653 0%,#0a1b40 52%,#07132e 100%)!important;
 color:#f5f9ff!important;
}
html[data-theme="light"] body{
 background:radial-gradient(ellipse at 50% -10%,rgba(255,255,255,.98),transparent 52%),radial-gradient(ellipse at 10% 78%,rgba(145,199,239,.25),transparent 43%),linear-gradient(155deg,#dceeff 0%,#f7fbff 55%,#e8f4ff 100%)!important;
 color:#142b50!important;
}
html[data-theme="dark"] .youth-globalbar,html:not([data-theme]) .youth-globalbar{
 background:rgba(9,25,59,.96)!important;border-bottom:1px solid rgba(130,202,246,.28)!important;
}
html[data-theme="light"] .youth-globalbar{
 background:rgba(244,250,255,.97)!important;border-bottom:1px solid rgba(69,148,197,.2)!important;
}
.youth-globalbar::before,.youth-globalbar::after{display:none!important;content:none!important}
html[data-theme="dark"] .panel,html[data-theme="dark"] .form-card,html[data-theme="dark"] .glass,
html[data-theme="dark"] .card,html[data-theme="dark"] .item,html[data-theme="dark"] .stat,
html[data-theme="dark"] .welcome,html[data-theme="dark"] fieldset,html[data-theme="dark"] .auth-container,
html:not([data-theme]) .panel,html:not([data-theme]) .form-card,html:not([data-theme]) .glass,
html:not([data-theme]) .card,html:not([data-theme]) .item,html:not([data-theme]) .stat,
html:not([data-theme]) .welcome,html:not([data-theme]) fieldset{
 background-color:rgba(16,35,75,.94)!important;color:#f5f9ff!important;
 border:1px solid rgba(133,198,242,.22)!important;
 border-top:2px solid rgba(232,247,255,.72)!important;
 background-image:radial-gradient(ellipse 16px 4px at 8% 0%,#f7fcff 0 52%,transparent 100%),radial-gradient(ellipse 18px 4px at 34% 0%,#dcefff 0 48%,transparent 100%),radial-gradient(ellipse 14px 4px at 61% 0%,#f7fcff 0 50%,transparent 100%),radial-gradient(ellipse 17px 4px at 88% 0%,#dcefff 0 48%,transparent 100%)!important;
 background-repeat:no-repeat!important;
 box-shadow:inset 0 2px 0 rgba(237,248,255,.08),0 14px 34px rgba(0,8,28,.2)!important;
}
html[data-theme="light"] .panel,html[data-theme="light"] .form-card,html[data-theme="light"] .glass,
html[data-theme="light"] .card,html[data-theme="light"] .item,html[data-theme="light"] .stat,
html[data-theme="light"] .welcome,html[data-theme="light"] fieldset,html[data-theme="light"] .auth-container{
 background-color:rgba(255,255,255,.97)!important;color:#142b50!important;
 border:1px solid rgba(76,151,202,.18)!important;
 border-top:2px solid #fff!important;
 background-image:radial-gradient(ellipse 16px 4px at 8% 0%,#fff 0 52%,transparent 100%),radial-gradient(ellipse 18px 4px at 34% 0%,#e3f3ff 0 48%,transparent 100%),radial-gradient(ellipse 14px 4px at 61% 0%,#fff 0 50%,transparent 100%),radial-gradient(ellipse 17px 4px at 88% 0%,#e3f3ff 0 48%,transparent 100%)!important;
 background-repeat:no-repeat!important;
 box-shadow:inset 0 2px 0 rgba(255,255,255,.9),0 14px 34px rgba(57,111,158,.12)!important;
}
html[data-theme="light"] h1,html[data-theme="light"] h2,html[data-theme="light"] h3,
html[data-theme="light"] h4,html[data-theme="light"] label,html[data-theme="light"] strong{color:#17345f!important}
html[data-theme="light"] p,html[data-theme="light"] small,html[data-theme="light"] .muted{color:#526d8e}
html[data-theme="light"] button,html[data-theme="light"] .btn,html[data-theme="light"] .button{
 background:linear-gradient(135deg,#168fc9,#58c7f2)!important;color:#06264a!important;
}
.christmas-snowfall{position:fixed!important;inset:0!important;z-index:99969!important;pointer-events:none!important;overflow:hidden!important;display:block!important}
.christmas-snowfall span{position:absolute!important;top:-8vh!important;display:block!important;width:21px!important;height:21px!important;color:#eaf8ff!important;opacity:.82!important;font-size:0!important;line-height:0!important;filter:drop-shadow(0 0 6px rgba(145,207,245,.65))!important;animation:winterCrystalFall 23s linear infinite!important}
.christmas-snowfall span svg{display:block!important;width:100%!important;height:100%!important}
.christmas-snowfall span:nth-child(1){left:5%!important;width:25px!important;height:25px!important;animation-duration:20s!important}
.christmas-snowfall span:nth-child(2){left:14%!important;top:-18vh!important;animation-duration:27s!important}
.christmas-snowfall span:nth-child(3){left:23%!important;animation-duration:24s!important}
.christmas-snowfall span:nth-child(4){left:34%!important;top:-23vh!important;animation-duration:29s!important}
.christmas-snowfall span:nth-child(5){left:43%!important;width:24px!important;height:24px!important;animation-duration:22s!important}
.christmas-snowfall span:nth-child(6){left:55%!important;top:-14vh!important;animation-duration:28s!important}
.christmas-snowfall span:nth-child(7){left:66%!important;width:25px!important;height:25px!important;animation-duration:21s!important}
.christmas-snowfall span:nth-child(8){left:75%!important;top:-21vh!important;animation-duration:30s!important}
.christmas-snowfall span:nth-child(9){left:85%!important;animation-duration:23s!important}
.christmas-snowfall span:nth-child(10){left:95%!important;top:-12vh!important;animation-duration:27s!important}
.christmas-snowfall span:nth-child(11){left:39%!important;top:-33vh!important;animation-duration:31s!important}
.christmas-snowfall span:nth-child(12){left:91%!important;top:-27vh!important;animation-duration:25s!important}
@keyframes winterCrystalFall{0%{transform:translate3d(0,-8vh,0) rotate(0)}50%{transform:translate3d(28px,52vh,0) rotate(180deg)}100%{transform:translate3d(-12px,116vh,0) rotate(360deg)}}
html[data-theme="light"] .christmas-snowfall span{color:#78afd6!important;opacity:.48!important;filter:drop-shadow(0 0 4px rgba(75,146,194,.25))!important}
.christmas-scene{display:block!important;z-index:3!important;opacity:.92!important;pointer-events:none!important}
html[data-theme="light"] .christmas-scene{opacity:.7!important}
html[data-theme="light"] .christmas-scene .deer,html[data-theme="light"] .christmas-scene .antler{fill:#315b86!important;stroke:#315b86!important}
html[data-theme="light"] .christmas-scene .tree{fill:#315b86!important;stroke:#d3eaff!important}
@media(max-width:700px){.christmas-snowfall span:nth-child(even){display:none!important}.christmas-scene{height:90px!important}}

/* Make every delete control unmistakably red across the whole site. */
html body button.action-danger,
html body button.btn-danger,
html body button.danger,
html body button[class*="delete"],
html body a.action-danger,
html body a.btn-danger,
html body [data-action="delete"],
html body button[aria-label*="حذف"],
html body button[title*="حذف"],
html body input[type="button"][value*="حذف"],
html body input[type="submit"][value*="حذف"]{
 background:linear-gradient(135deg,#b91c1c,#ef4444)!important;
 color:#fff!important;
 border:1px solid #991b1b!important;
 box-shadow:0 6px 18px rgba(185,28,28,.25)!important;
}
html body button.action-danger:hover,
html body button.btn-danger:hover,
html body button.danger:hover,
html body button[class*="delete"]:hover,
html body a.action-danger:hover,
html body a.btn-danger:hover,
html body [data-action="delete"]:hover,
html body button[aria-label*="حذف"]:hover,
html body button[title*="حذف"]:hover{
 background:linear-gradient(135deg,#991b1b,#dc2626)!important;
 border-color:#7f1d1d!important;
}
html body button.action-danger:disabled,
html body button.btn-danger:disabled,
html body button.danger:disabled,
html body button[class*="delete"]:disabled{
 background:linear-gradient(135deg,#b91c1c,#ef4444)!important;
 color:#fff!important;opacity:.55!important;box-shadow:none!important;
}
`;
   document.head.append(winterStyle);
  }
  if(!$('.christmas-snowfall')){
   const snow=document.createElement('div');snow.className='christmas-snowfall';snow.setAttribute('aria-hidden','true');
   const crystalSvg='<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 3V45 M5.8 13L42.2 35 M5.8 35L42.2 13 M24 3l-4.5 5.5M24 3l4.5 5.5M24 45l-4.5-5.5M24 45l4.5-5.5M5.8 13l7 .2M5.8 13l2.2 6.7M42.2 35l-7-.2M42.2 35L40 28.3M5.8 35l7-.2M5.8 35L8 28.3M42.2 13l-7 .2M42.2 13L40 19.7"/></g><path d="M24 20l4 4-4 4-4-4z" fill="currentColor"/></svg>';
   const starSvg='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3V45 M5.8 13L42.2 35 M5.8 35L42.2 13 M24 3l-4.5 5.5M24 3l4.5 5.5M24 45l-4.5-5.5M24 45l4.5-5.5M5.8 13l7 .2M5.8 13l2.2 6.7M42.2 35l-7-.2M42.2 35L40 28.3M5.8 35l7-.2M5.8 35L8 28.3M42.2 13l-7 .2M42.2 13L40 19.7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
   for(let i=0;i<22;i++){const item=document.createElement('span');item.className=i%4===0?'star':'flake';item.innerHTML=i%4===0?starSvg:crystalSvg;item.style.left=((i*43+7)%97)+'%';item.style.animationDuration=(13+(i%7)*2.1)+'s';item.style.animationDelay='-'+((i*3)%21)+'s';item.style.setProperty('--sway',(((i%5)-2)*18)+'px');item.style.width=(i%4===0?14+(i%3)*3:17+(i%4)*3)+'px';item.style.height=item.style.width;snow.append(item)}
   document.body.append(snow);
  }
  if(!$('.christmas-scene')){const scene=document.createElement('div');scene.className='christmas-scene';scene.setAttribute('aria-hidden','true');scene.innerHTML='<svg viewBox="0 0 1440 170" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path class="snowbank-back" d="M0 115 Q120 74 245 112 T500 105 T760 110 T1040 95 T1440 110 V170 H0Z"/><path class="snowbank" d="M0 142 Q150 108 300 137 T600 132 T900 140 T1180 126 T1440 138 V170 H0Z"/><g class="tree"><path d="M86 145 L108 82 L130 145Z M92 125 L108 65 L124 125Z M99 102 L108 47 L117 102Z M196 150 L216 94 L236 150Z M201 130 L216 77 L231 130Z M1250 146 L1274 75 L1298 146Z M1257 122 L1274 57 L1291 122Z M1330 151 L1354 99 L1378 151Z M1336 132 L1354 82 L1372 132Z"/></g><path class="snow-ridge" d="M0 151 Q210 120 420 147 T840 145 T1240 141 T1440 148" fill="none" stroke="#d6edff" stroke-width="2" opacity=".72"/><g class="hill-deer"><g class="hill-deer-body"><ellipse cx="1057" cy="108" rx="32" ry="16"/><path d="M1077 105 Q1088 82 1097 70 L1111 65 L1119 72 L1108 81 Q1099 91 1098 111Z"/><ellipse cx="1111" cy="69" rx="10" ry="8"/><path d="M1026 102 Q1015 91 1010 100" fill="none" stroke-width="4"/></g><g class="hill-deer-legs"><g class="hill-leg leg-front-a"><path d="M1080 119 L1074 151"/></g><g class="hill-leg leg-front-b"><path d="M1092 119 L1097 151"/></g><g class="hill-leg leg-back-a"><path d="M1038 118 L1033 151"/></g><g class="hill-leg leg-back-b"><path d="M1050 119 L1052 151"/></g></g><circle class="hill-deer-eye" cx="1114" cy="68" r="1.8"/></g><g class="hill-antler"><path d="M1110 61 Q1103 49 1107 38 M1107 47 L1098 39 M1107 43 L1116 34 M1117 62 Q1124 49 1120 39 M1121 48 L1131 41 M1120 43 L1113 32"/></g><path class="starshine" d="M1150 28 l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M330 54 l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><g class="background-crystals" fill="none" stroke="#e8f7ff" stroke-linecap="round" stroke-linejoin="round"><g><path d="M170 29V57 M158 36L182 50 M158 50L182 36 M170 29l-3 4m3-4 3 4m-3 28-3-4m3 4 3-4M158 36l5 1m-5-1 2 5m22 9-5-1m5 1-2-5M158 50l5-1m-5 1 2-5m22-9-5 1m5-1-2 5" stroke-width="1.8"/></g><g><path d="M450 61V89 M438 68L462 82 M438 82L462 68 M450 61l-3 4m3-4 3 4m-3 28-3-4m3 4 3-4M438 68l5 1m-5-1 2 5m22 9-5-1m5 1-2-5M438 82l5-1m-5 1 2-5m22-14-5 1m5-1-2 5" stroke-width="1.7"/></g><g><path d="M745 22V48 M734 29L756 41 M734 41L756 29 M745 22l-3 4m3-4 3 4m-3 26-3-4m3 4 3-4" stroke-width="1.6"/></g><g><path d="M940 43V71 M928 50L952 64 M928 64L952 50 M940 43l-3 4m3-4 3 4m-3 24-3-4m3 4 3-4" stroke-width="1.7"/></g><g><path d="M1240 31V59 M1228 38L1252 52 M1228 52L1252 38 M1240 31l-3 4m3-4 3 4m-3 24-3-4m3 4 3-4" stroke-width="1.8"/></g></g><g class="winter-cabin"><path d="M510 146 v-24 l23-20 23 20 v24z" fill="#183867" stroke="#dceeff" stroke-width="2"/><path class="window" d="M521 127 h9 v11 h-9z M537 127 h9 v11 h-9z"/></g><g class="santa-ride" aria-hidden="true"><g class="santa-ride-art"><path class="ride-reins" d="M92 78 Q128 83 156 91 M65 91 Q112 111 158 96"/><g class="ride-deer ride-deer-back"><ellipse cx="48" cy="91" rx="24" ry="11"/><path d="M62 88 Q72 76 73 62 L83 54 L94 57 L90 66 Q81 73 81 94Z"/><ellipse cx="89" cy="57" rx="9" ry="7"/><path class="ride-legs" d="M34 99L31 119 M46 100L48 119 M58 99L61 118 M69 96L73 116"/><path class="ride-antlers" d="M87 50Q80 39 83 31M82 41L74 35M83 37L91 31M94 51Q101 40 97 32M98 42L106 37"/><circle class="ride-nose" cx="97" cy="58" r="3"/></g><g class="ride-deer"><ellipse cx="100" cy="82" rx="25" ry="12"/><path d="M115 79Q127 66 127 51L137 43L148 46L143 55Q135 63 135 85Z"/><ellipse cx="143" cy="46" rx="9" ry="7"/><path class="ride-legs" d="M84 91L81 114 M98 93L100 115 M111 91L114 113 M122 87L127 109"/><path class="ride-antlers" d="M140 39Q133 28 137 20M136 30L128 24M137 26L145 20M150 40Q157 29 153 21M154 31L162 26"/><circle class="ride-nose" cx="151" cy="47" r="3"/></g><g class="sleigh"><path class="sleigh-runner" d="M157 111Q181 121 221 111Q236 107 238 96M162 115Q184 128 224 118"/><path class="sleigh-body" d="M164 86Q191 93 231 81L224 103Q195 112 169 99Z"/><path class="sleigh-rail" d="M171 83L165 65Q164 61 169 60L178 61M223 84L229 67Q231 63 226 61L219 62"/><path class="santa-coat" d="M184 79Q184 65 197 64Q211 66 212 85L205 94L181 91Z"/><circle class="santa-face" cx="198" cy="58" r="10"/><path class="santa-beard" d="M190 62Q198 68 206 61L204 72Q198 79 192 70Z"/><path class="santa-hat" d="M188 52L193 38Q203 34 210 46L205 50Z"/><path class="santa-hat-trim" d="M188 52Q198 48 208 51"/><circle class="santa-hat-tip" cx="210" cy="45" r="4"/><path class="santa-arm" d="M187 71Q177 69 174 78"/><path class="gift gift-blue" d="M211 77H226V91H211Z M217 77V91 M211 81H226"/><path class="gift gift-gold" d="M225 73H237V87H225Z M231 73V87 M225 77H237"/></g></g></g></svg>';document.body.append(scene)}
  let bar=$('.youth-globalbar');
  if(!bar){
   bar=document.createElement('div');bar.className='youth-globalbar';
   bar.innerHTML='<a class="youth-home" href="./dashboard.html" title="الصفحة الرئيسية"><img src="./Untitled-1.png" alt="شعار الكنيسة"><span>كنيسة العذراء مريم والبابا كيرلس السادس – باغخان</span></a><div class="youth-global-actions"><button type="button" class="youth-theme" aria-label="تغيير المظهر"></button></div><a class="youth-account" href="./profile.html" title="الملف الشخصي" aria-label="الملف الشخصي"><span class="youth-avatar">👤</span></a>';
   document.body.prepend(bar);
  }
  const actions=$('.youth-global-actions',bar),logout=$('#logoutBtn')||$('#logout');
  if(logout&&!bar.contains(logout)){logout.classList.add('youth-logout');actions.append(logout)}
  const theme=$('.youth-theme',bar);
  if(theme&&!theme.dataset.bound){theme.dataset.bound='1';theme.addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch(e){}paint()})}
  addDock();
  if(!$('.youth-version')){const version=document.createElement('footer');version.className='youth-version';version.textContent='إصدار '+appVersion;document.body.append(version)}
  paint();
  if(!document.body.dataset.avatarObserver){document.body.dataset.avatarObserver='1';const observer=new MutationObserver(()=>paintAvatar());observer.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['src','style']});window.addEventListener('profile-avatar-updated',paintAvatar)}
 };
 const holidayOrder=["christmas","circumcision","epiphany","cana","annunciation","jonah_fast","great_lent","lazarus_saturday","palm_sunday","holy_week","holy_thursday","good_friday","holy_saturday","resurrection","thomas_sunday","ascension","pentecost","st_mark","apostles","st_mary_fast","virgin_feast","transfiguration","nayrouz","cross_feast","st_george"];
 const holidayGlyphs={"tree":"🎄","stars":"✦","crystals":"❄️","snow":"❅","sleigh":"🛷","reindeer":"🦌","manger":"🐑","gifts":"🎁","bells":"🔔","candles":"🕯️","cross":"✝️","light":"✨","flowers":"🌸","water":"💧","dove":"🕊️","rays":"☀️","river":"🌊","jars":"🏺","grapes":"🍇","lily":"🌷","wings":"🪽","whale":"🐋","waves":"🌊","scroll":"📜","olive":"🌿","curtain":"🟣","tomb":"🪨","stone":"🪨","palm":"🌿","procession":"👣","crown":"👑","dark_curtain":"▪️","chalice":"🍷","bread":"🍞","dawn":"🌅","church":"⛪","bible":"📖","cloud":"☁️","flames":"🔥","lion":"🦁","gospel":"📜","roses":"🌹","mountain":"⛰️","lantern":"🏮","horse":"🐎","star":"⭐"};
 const SUPER_ADMIN_ID='d21bc153-bb7f-4683-85a6-ee623b304be4';
 let activeHolidayId=null;
  const holidayPalettes={
  christmas:{deep:"#163b70",shade:"#0b2347",accent:"#6bc5ef",gold:"#f2c66d",pale:"#eaf6ff",light:"#edf7ff",lightAlt:"#dcefff"},
  circumcision:{deep:"#56402c",shade:"#302317",accent:"#d7b36d",gold:"#f3d99a",pale:"#fff5df",light:"#fffaf0",lightAlt:"#f7e8c7"},
  epiphany:{deep:"#123e67",shade:"#082744",accent:"#55b9d7",gold:"#e7cf83",pale:"#eafaff",light:"#eaf9ff",lightAlt:"#d5f2fa"},
  cana:{deep:"#4b285d",shade:"#2b173a",accent:"#bd80cf",gold:"#d9b66e",pale:"#fff3ff",light:"#fff4ff",lightAlt:"#f0ddf5"},
  annunciation:{deep:"#244c69",shade:"#102c43",accent:"#8fc9df",gold:"#e8c98a",pale:"#f1fbff",light:"#f1faff",lightAlt:"#dcedf8"},
  jonah_fast:{deep:"#123e58",shade:"#08283c",accent:"#43a9bd",gold:"#d5c17b",pale:"#e9fbff",light:"#e9faff",lightAlt:"#ccecf1"},
  great_lent:{deep:"#35254e",shade:"#20152f",accent:"#9d83bd",gold:"#c8ad83",pale:"#f5efff",light:"#f6f0ff",lightAlt:"#e8def5"},
  lazarus_saturday:{deep:"#3c493e",shade:"#202d25",accent:"#9dbb8b",gold:"#d5bd86",pale:"#f3fff0",light:"#f3fff0",lightAlt:"#e1efdb"},
  palm_sunday:{deep:"#254b3d",shade:"#102b21",accent:"#8ebc83",gold:"#e1c77e",pale:"#f3fff1",light:"#f2fff1",lightAlt:"#dcefd7"},
  holy_week:{deep:"#080808",shade:"#000000",accent:"#777777",gold:"#b7b7b7",pale:"#f4f4f4",light:"#f1f1f1",lightAlt:"#d9d9d9"},
  holy_thursday:{deep:"#17131d",shade:"#08070b",accent:"#8b7b97",gold:"#b9a887",pale:"#f4f0f7",light:"#f4f1f6",lightAlt:"#e3dce9"},
  good_friday:{deep:"#050505",shade:"#000000",accent:"#777777",gold:"#aaa29a",pale:"#f2f2f2",light:"#f0f0f0",lightAlt:"#dadada"},
  holy_saturday:{deep:"#253d55",shade:"#102338",accent:"#83b9d8",gold:"#e0c27d",pale:"#effaff",light:"#f0f9ff",lightAlt:"#d9ebf8"},
  resurrection:{deep:"#28513d",shade:"#122d20",accent:"#91c99a",gold:"#e8cf78",pale:"#f2fff3",light:"#f6fff5",lightAlt:"#e2f3df"},
  thomas_sunday:{deep:"#30435e",shade:"#18283e",accent:"#9eb8d8",gold:"#d8c58e",pale:"#f3f7ff",light:"#f3f7ff",lightAlt:"#e0eaf8"},
  ascension:{deep:"#304d78",shade:"#172b4c",accent:"#9ec9e8",gold:"#e6d08d",pale:"#f2f9ff",light:"#f3faff",lightAlt:"#dcecf9"},
  pentecost:{deep:"#632d28",shade:"#351613",accent:"#e28b55",gold:"#e6c878",pale:"#fff5ed",light:"#fff5ed",lightAlt:"#f8dfd1"},
  st_mark:{deep:"#4a3828",shade:"#2a1d12",accent:"#c49b63",gold:"#e0ca91",pale:"#fff8e9",light:"#fff8e9",lightAlt:"#f1e4c8"},
  apostles:{deep:"#3d4857",shade:"#202a37",accent:"#9eafbd",gold:"#ddc58b",pale:"#f7fbff",light:"#f7fbff",lightAlt:"#e1ebf2"},
  st_mary_fast:{deep:"#263b67",shade:"#101d3d",accent:"#91a9df",gold:"#e5c88d",pale:"#f1f5ff",light:"#f3f6ff",lightAlt:"#e0e8fa"},
  virgin_feast:{deep:"#49325f",shade:"#291a3c",accent:"#c69bd7",gold:"#e7cc8d",pale:"#fff5ff",light:"#fff5ff",lightAlt:"#efdef3"},
  transfiguration:{deep:"#4b482b",shade:"#292817",accent:"#d3bf70",gold:"#f1dfa0",pale:"#fffced",light:"#fffced",lightAlt:"#f5edc8"},
  nayrouz:{deep:"#653b32",shade:"#351c18",accent:"#d98d70",gold:"#e5c078",pale:"#fff5ef",light:"#fff5ef",lightAlt:"#f5ded3"},
  cross_feast:{deep:"#56352d",shade:"#301a14",accent:"#c48b70",gold:"#e6c47c",pale:"#fff6ef",light:"#fff6ef",lightAlt:"#f1ddd1"},
  st_george:{deep:"#3f382d",shade:"#211d16",accent:"#b68d58",gold:"#e2c77f",pale:"#fff9ed",light:"#fff9ed",lightAlt:"#eee2c7"}
 };
 const applyHolidayPalette=(id)=>{
  activeHolidayId=holidayPalettes[id]?id:null;
  let style=document.getElementById('holiday-palette-style');
  if(!style){style=document.createElement('style');style.id='holiday-palette-style';document.head.append(style)}
  const p=holidayPalettes[id];
  const bar=document.querySelector('.youth-globalbar');
  if(!p){
   style.textContent='';
   document.body.style.removeProperty('background');
   document.body.style.removeProperty('color');
   ['--holiday-deep','--holiday-accent','--holiday-gold','--holiday-pale'].forEach(k=>document.body.style.removeProperty(k));
   if(bar){bar.style.removeProperty('background');bar.style.removeProperty('border-color')}
   return;
  }
  const light=mode==='light';
  const bg=light
   ?`radial-gradient(ellipse at 50% -12%,rgba(255,255,255,.98),transparent 56%),radial-gradient(ellipse at 8% 78%,${p.accent}14,transparent 45%),linear-gradient(155deg,${p.light} 0%,#ffffff 54%,${p.lightAlt} 100%)`
   :`radial-gradient(ellipse at 50% -12%,${p.accent}2b,transparent 55%),radial-gradient(ellipse at 8% 78%,${p.gold}0c,transparent 44%),linear-gradient(155deg,${p.deep} 0%,${p.shade} 100%)`;
  document.body.style.setProperty('background',bg,'important');
  document.body.style.setProperty('color',light?p.deep:p.pale,'important');
  document.body.style.setProperty('--holiday-deep',p.deep);
  document.body.style.setProperty('--holiday-accent',p.accent);
  document.body.style.setProperty('--holiday-gold',p.gold);
  document.body.style.setProperty('--holiday-pale',p.pale);
  if(bar){bar.style.setProperty('background',light?'rgba(255,255,255,.92)':p.deep+'ee','important');bar.style.setProperty('border-color',p.accent+'44','important')}
  style.textContent=`
   html body[data-holiday-preset="${id}"] .panel,
   html body[data-holiday-preset="${id}"] .form-card,
   html body[data-holiday-preset="${id}"] .glass,
   html body[data-holiday-preset="${id}"] .card,
   html body[data-holiday-preset="${id}"] .item,
   html body[data-holiday-preset="${id}"] .stat,
   html body[data-holiday-preset="${id}"] .welcome,
   html body[data-holiday-preset="${id}"] .metric,
   html body[data-holiday-preset="${id}"] .thread,
   html body[data-holiday-preset="${id}"] .member{
    border-color:${p.accent}44!important;
    box-shadow:0 14px 36px ${p.deep}22,inset 0 1px 0 rgba(255,255,255,.13)!important;
   }
   html body[data-holiday-preset="${id}"] button,
   html body[data-holiday-preset="${id}"] .btn,
   html body[data-holiday-preset="${id}"] .button{
    border-color:${p.accent}55!important;
    background:linear-gradient(135deg,${p.deep},${p.accent})!important;color:#fff!important;
   }
   html[data-theme="light"] body[data-holiday-preset="${id}"] .panel,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .form-card,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .glass,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .card,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .item,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .stat,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .welcome,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .metric,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .thread,
   html[data-theme="light"] body[data-holiday-preset="${id}"] .member{
    background:rgba(255,255,255,.94)!important;color:${p.deep}!important;
   }
   html[data-theme="light"] body[data-holiday-preset="${id}"] h1,
   html[data-theme="light"] body[data-holiday-preset="${id}"] h2,
   html[data-theme="light"] body[data-holiday-preset="${id}"] h3,
   html[data-theme="light"] body[data-holiday-preset="${id}"] strong,
   html[data-theme="light"] body[data-holiday-preset="${id}"] label{color:${p.deep}!important}
   html body[data-holiday-preset="${id}"] .holiday-element,
   html body[data-holiday-preset="${id}"] .holiday-scene-motif{
    color:${light?p.deep:p.pale}!important;filter:drop-shadow(0 0 12px ${p.accent}66)!important;
   }
  `;
 };
 const holidayScenes={
  christmas:{land:"snow",line:"#9ed9f6",symbols:["tree","sleigh","reindeer","gifts","bells"]},
  circumcision:{land:"temple",line:"#d7b36d",symbols:["cross","candles","light","flowers","bells"]},
  epiphany:{land:"water",line:"#55b9d7",symbols:["water","dove","cross","rays","river"]},
  cana:{land:"water",line:"#bd80cf",symbols:["jars","grapes","water","flowers","stars"]},
  annunciation:{land:"garden",line:"#8fc9df",symbols:["dove","lily","wings","rays","flowers"]},
  jonah_fast:{land:"water",line:"#43a9bd",symbols:["whale","waves","water","scroll","stars"]},
  great_lent:{land:"hills",line:"#9d83bd",symbols:["cross","candles","olive","curtain","dove"]},
  lazarus_saturday:{land:"tomb",line:"#9dbb8b",symbols:["tomb","stone","cross","olive","light"]},
  palm_sunday:{land:"palms",line:"#8ebc83",symbols:["palm","procession","cross","dove","flowers"]},
  holy_week:{land:"dark",line:"#777777",symbols:["cross","crown","dark_curtain","candles","olive"]},
  holy_thursday:{land:"temple",line:"#8b7b97",symbols:["chalice","bread","cross","candles","olive"]},
  good_friday:{land:"dark",line:"#777777",symbols:["cross","crown","dark_curtain","candles","olive"]},
  holy_saturday:{land:"tomb",line:"#83b9d8",symbols:["tomb","dawn","candles","church","stars"]},
  resurrection:{land:"sunrise",line:"#91c99a",symbols:["tomb","dawn","lily","dove","flowers"]},
  thomas_sunday:{land:"temple",line:"#9eb8d8",symbols:["cross","bible","candles","light","flowers"]},
  ascension:{land:"clouds",line:"#9ec9e8",symbols:["cloud","dove","rays","cross","stars"]},
  pentecost:{land:"fire",line:"#e28b55",symbols:["flames","dove","rays","light","olive"]},
  st_mark:{land:"hills",line:"#c49b63",symbols:["lion","gospel","church","scroll","cross"]},
  apostles:{land:"water",line:"#9eafbd",symbols:["gospel","olive","dove","church","cross"]},
  st_mary_fast:{land:"garden",line:"#91a9df",symbols:["lily","roses","candles","stars","dove"]},
  virgin_feast:{land:"garden",line:"#c69bd7",symbols:["lily","roses","candles","church","dove"]},
  transfiguration:{land:"mountain",line:"#d3bf70",symbols:["mountain","cloud","rays","light","stars"]},
  nayrouz:{land:"garden",line:"#d98d70",symbols:["roses","cross","lantern","palm","bells"]},
  cross_feast:{land:"hills",line:"#c48b70",symbols:["cross","candles","roses","rays","church"]},
  st_george:{land:"hills",line:"#b68d58",symbols:["horse","cross","roses","church","light"]}
 };
 const buildHolidaySvg=(holidayId,keys,part)=>{
  const profile=holidayScenes[holidayId]||holidayScenes.christmas;
  const picked=profile.symbols.filter(key=>keys.includes(key)&&holidayGlyphs[key]).slice(0,5);
  const symbols=picked.length?picked:keys.filter(key=>holidayGlyphs[key]).slice(0,5);
  const positions=part==='top'?[130,420,720,1020,1310]:[210,470,720,970,1230];
  const sizes=part==='top'?[34,38,46,38,34]:[68,84,104,84,68];
  const baseY=part==='top'?[82,100,112,100,82]:[157,147,137,147,157];
  const iconMarkup=part==='bottom'?'':symbols.map((key,index)=>{
   const x=positions[index],y=baseY[index],size=sizes[index];
   const halo=part==='top'?28:Math.round(size*.72);
   const opacity=part==='top'?0.075:0.10;
   return `<g class="scene-icon scene-icon-${index}"><circle cx="${x}" cy="${y-13}" r="${halo}" fill="currentColor" opacity="${opacity}"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${size}" font-family="Apple Color Emoji,Segoe UI Emoji,sans-serif">${holidayGlyphs[key]}</text></g>`;
  }).join('');
  let ground='';
  switch(profile.land){
   case 'water': ground='<path class="scene-ground far" d="M0 120 Q180 88 360 119 T720 115 T1080 108 T1440 118 V230 H0Z"/><path class="scene-ground near" d="M0 159 Q180 130 360 158 T720 151 T1080 148 T1440 158 V230 H0Z"/><path class="scene-water-line" d="M0 174 Q180 154 360 174 T720 168 T1080 164 T1440 174"/><path class="scene-water-line" d="M0 194 Q180 176 360 194 T720 188 T1080 184 T1440 194"/>';break;
   case 'mountain': ground='<path class="scene-ground far" d="M0 188 L260 76 440 180 690 40 920 183 1150 80 1440 190 V230 H0Z"/><path class="scene-ground near" d="M0 180 Q210 146 400 184 T800 178 T1200 174 T1440 180 V230 H0Z"/>';break;
   case 'tomb': ground='<path class="scene-ground far" d="M0 174 Q240 112 460 168 T900 162 T1440 170 V230 H0Z"/><path class="scene-tomb" d="M590 186 V142 A130 130 0 0 1 850 142 V186Z"/><path class="scene-ground near" d="M0 194 Q240 167 480 191 T960 190 T1440 193 V230 H0Z"/>';break;
   case 'dark': ground='<path class="scene-cross" d="M330 188 V88 H350 V124 H390 V143 H350 V188Z M700 185 V54 H724 V112 H770 V135 H724 V185Z M1060 188 V88 H1080 V124 H1120 V143 H1080 V188Z"/><path class="scene-ground far" d="M0 175 Q220 130 440 174 T880 172 T1320 169 T1440 175 V230 H0Z"/><path class="scene-ground near" d="M0 195 Q220 170 440 194 T880 192 T1320 190 T1440 195 V230 H0Z"/>';break;
   case 'fire': ground='<path class="scene-ground far" d="M0 185 Q240 135 480 180 T960 176 T1440 184 V230 H0Z"/><path class="scene-flame" d="M500 180 Q455 115 520 55 Q510 108 548 113 Q575 73 560 35 Q640 96 606 180Z M830 180 Q795 120 850 76 Q844 122 878 128 Q904 91 893 58 Q962 111 932 180Z"/><path class="scene-ground near" d="M0 204 Q240 184 480 203 T960 201 T1440 204 V230 H0Z"/>';break;
   case 'clouds': ground='<path class="scene-cloud" d="M100 144 Q55 136 68 105 Q78 81 106 87 Q118 45 165 55 Q199 61 204 92 Q243 86 250 119 Q260 151 217 154Z M1120 139 Q1070 129 1086 97 Q1098 72 1127 81 Q1140 42 1184 53 Q1220 60 1225 91 Q1261 85 1274 117 Q1287 147 1240 151Z"/><path class="scene-ground far" d="M0 192 Q240 155 480 190 T960 186 T1440 190 V230 H0Z"/>';break;
   case 'palms': ground='<path class="scene-palm" d="M170 181 V65 M170 68 Q88 10 44 70 Q115 51 166 87 Q90 75 83 130 Q137 101 170 91 Q184 23 254 32 Q218 70 176 88 Q267 74 289 127 Q224 119 174 100"/><path class="scene-palm" d="M1240 181 V60 M1240 65 Q1155 12 1110 70 Q1182 50 1237 85 Q1162 76 1148 130 Q1209 103 1240 92 Q1254 22 1325 33 Q1287 71 1246 89 Q1335 76 1360 128 Q1291 118 1245 100"/><path class="scene-ground near" d="M0 196 Q220 168 440 194 T880 191 T1320 193 T1440 196 V230 H0Z"/>';break;
   case 'garden': ground='<path class="scene-ground far" d="M0 184 Q250 140 500 180 T1000 176 T1440 183 V230 H0Z"/><path class="scene-flower-stem" d="M190 184 Q180 132 210 104 M1250 184 Q1260 132 1230 104 M420 183 Q405 145 430 127 M1020 183 Q1035 145 1010 127"/><path class="scene-ground near" d="M0 199 Q250 173 500 198 T1000 194 T1440 199 V230 H0Z"/>';break;
   case 'temple': ground='<path class="scene-temple" d="M520 184 V105 H920 V184 M490 105 L720 42 950 105Z M555 108 V184 M650 108 V184 M790 108 V184 M885 108 V184"/><path class="scene-ground near" d="M0 198 Q240 170 480 196 T960 194 T1440 198 V230 H0Z"/>';break;
   case 'snow': ground='<path class="scene-ground far" d="M0 166 Q180 117 360 161 T720 154 T1080 151 T1440 164 V230 H0Z"/><path class="scene-ground near" d="M0 191 Q180 155 360 188 T720 181 T1080 178 T1440 190 V230 H0Z"/>';break;
   default: ground='<path class="scene-ground far" d="M0 184 Q220 136 440 179 T880 174 T1320 178 T1440 184 V230 H0Z"/><path class="scene-ground near" d="M0 201 Q220 173 440 199 T880 194 T1320 196 T1440 201 V230 H0Z"/>';
  }
  const ornaments=part==='top'
   ?'<path class="scene-garland" d="M0 18 Q180 112 360 46 T720 42 T1080 46 T1440 18"/><path class="scene-thread" d="M130 0V50 M420 0V70 M720 0V70 M1020 0V70 M1310 0V50"/>'
   :'<path class="scene-horizon" d="M0 190 Q240 158 480 186 T960 181 T1440 190"/>';
  const sun=part==='top'?'<circle class="scene-halo" cx="720" cy="54" r="33"/>':'<circle class="scene-halo" cx="720" cy="66" r="55"/>';
  return `<svg viewBox="0 0 1440 ${part==='top'?145:230}" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${sun}${ornaments}${ground}${iconMarkup}</svg>`;
 };
 const buildHolidayScene=(holidayId,keys)=>{
  document.querySelector('.holiday-top-scene')?.remove();
  document.querySelector('.holiday-bottom-scene')?.remove();
  const top=document.createElement('div');
  top.className='holiday-top-scene';
  top.setAttribute('aria-hidden','true');
  top.innerHTML=buildHolidaySvg(holidayId,keys,'top');
  document.body.append(top);
 };
 const inHolidayPeriod=(cfg,today)=>((!cfg.starts_on||today>=cfg.starts_on)&&(!cfg.ends_on||today<=cfg.ends_on));
 const allowedHolidayAudience=async(cfg,holidayId,uid,supabase)=>{
  if(cfg.audience_scope==='self')return uid===SUPER_ADMIN_ID;
  if(cfg.audience_scope!=='selected')return true;
  if(!uid)return false;
  try{
   const {data,error}=await supabase.from('seasonal_appearance_audience').select('holiday_id').eq('holiday_id',holidayId).eq('user_id',uid).maybeSingle();
   return !error&&!!data;
  }catch{return false}
 };
 const renderHolidayLayer=(holidayId,config)=>{
  document.querySelector('.holiday-elements-layer')?.remove();
  document.querySelector('.holiday-backdrop')?.remove();
  const elements=config?.elements||{};
  const keys=Object.keys(elements).filter(key=>elements[key]&&holidayGlyphs[key]);
  document.body.dataset.holidayPreset=holidayId||'none';
  document.body.dataset.holidayElements=keys.join(' ');
  document.body.dataset.holidayPalette=holidayId||'none';
  applyHolidayPalette(holidayId,config);
  buildHolidayScene(holidayId,keys);
  const layer=document.createElement('div');layer.className='holiday-elements-layer';layer.setAttribute('aria-hidden','true');
  layer.style.setProperty('z-index','0','important');
  const fallingKeys=holidayId==='christmas'?keys.filter(key=>!['tree','sleigh','reindeer','stars','crystals','snow'].includes(key)):keys;
  if(fallingKeys.length){
   const count=Math.min(26,Math.max(12,fallingKeys.length*2));
   for(let n=0;n<count;n++){
    const key=fallingKeys[n%fallingKeys.length],item=document.createElement('span');
    item.className='holiday-element';item.dataset.element=key;item.textContent=holidayGlyphs[key];
    item.style.left=((n*41+7)%96)+'%';item.style.animationDuration=(19+(n%9)*2.1)+'s';
    item.style.animationDelay='-'+((n*2.9)%24)+'s';item.style.setProperty('--holiday-sway',(((n%7)-3)*13)+'px');
    item.style.fontSize=(18+(n%5)*5)+'px';item.style.opacity=(.28+(n%4)*.07).toFixed(2);layer.append(item);
   }
  }
  document.body.append(layer);
  const scene=document.querySelector('.christmas-scene'),snow=document.querySelector('.christmas-snowfall');
  if(scene){scene.style.setProperty('z-index','3','important');scene.style.setProperty('pointer-events','none','important');scene.style.setProperty('display',holidayId==='christmas'&&(keys.includes('tree')||keys.includes('sleigh')||keys.includes('reindeer'))?'block':'none','important')}
  if(snow){snow.style.setProperty('z-index','4','important');snow.style.setProperty('pointer-events','none','important');snow.style.setProperty('display',holidayId==='christmas'&&(keys.includes('snow')||keys.includes('crystals')||keys.includes('stars'))?'block':'none','important')}
 };
 window.previewChurchHoliday=(holidayId,config)=>{document.body.dataset.seasonalEffect=holidayId;renderHolidayLayer(holidayId,config||{elements:{}});};
 const syncSeasonalAppearance=async()=>{
  try{
   const {supabase}=await import('./supabase.js');
   const [{data,error},{data:{session}}]=await Promise.all([
    supabase.from('seasonal_appearance_settings').select('enabled,preset,starts_on,ends_on,holiday_configs').eq('id',true).maybeSingle(),
    supabase.auth.getSession()
   ]);
   if(error)throw error;
   if(!data){document.body.dataset.seasonalEffect='christmas';return}
   const configs=data.holiday_configs&&typeof data.holiday_configs==='object'?data.holiday_configs:{};
   const uid=session?.user?.id||null;
   const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
   let active=[];
   for(const id of holidayOrder){
    const cfg=configs[id];
    if(cfg&&cfg.enabled&&inHolidayPeriod(cfg,today)&&await allowedHolidayAudience(cfg,id,uid,supabase))active.push({id,cfg});
   }
   active.sort((a,b)=>{
    const aDate=a.cfg.starts_on||'',bDate=b.cfg.starts_on||'';
    if(aDate!==bDate)return bDate.localeCompare(aDate);
    return (b.cfg.updated_at||'').localeCompare(a.cfg.updated_at||'');
   });
   if(!active.length&&Object.keys(configs).length===0&&data.enabled&&inHolidayPeriod(data,today)&&await allowedHolidayAudience({audience_scope:'all'},data.preset||'christmas',uid,supabase)){
    const legacy={elements:{tree:true,stars:true,crystals:true,snow:true,sleigh:true,reindeer:true,gifts:true,bells:true}};
    active=[{id:data.preset||'christmas',cfg:legacy}];
   }
   if(!active.length){
    document.body.dataset.seasonalEffect='none';document.body.dataset.holidayPreset='none';applyHolidayPalette(null);
    document.body.dataset.holidayElements='';document.querySelector('.holiday-elements-layer')?.remove();document.querySelector('.holiday-backdrop')?.remove();document.querySelector('.holiday-top-scene')?.remove();document.querySelector('.holiday-bottom-scene')?.remove();applyHolidayPalette(null);
    document.querySelector('.christmas-scene')?.style.setProperty('display','none','important');
    document.querySelector('.christmas-snowfall')?.style.setProperty('display','none','important');
    return;
   }
   const chosen=active[0];document.body.dataset.seasonalEffect=chosen.id;
   renderHolidayLayer(chosen.id,chosen.cfg);
  }catch(error){
   document.body.dataset.seasonalEffect='christmas';
   console.warn('Seasonal appearance settings unavailable:',error?.message||error);
  }
 };
 const bindSeasonalAppearanceUpdates=async()=>{
  try{
   const {supabase}=await import('./supabase.js');
   if(!window.__holidayAppearanceChannel){
    window.__holidayAppearanceChannel=supabase.channel('seasonal-appearance-live')
     .on('postgres_changes',{event:'*',schema:'public',table:'seasonal_appearance_settings'},()=>syncSeasonalAppearance())
     .subscribe();
    window.addEventListener('focus',()=>syncSeasonalAppearance());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSeasonalAppearance()});
   }
  }catch(error){console.warn('Seasonal live refresh unavailable:',error?.message||error)}
 };
 const startTheme=()=>{addBar();syncSeasonalAppearance();bindSeasonalAppearanceUpdates()};
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startTheme,{once:true});else startTheme();
})();
// Ensure activity tracking is active on every page that loads the shared theme engine.
if (!window.__shababnaActivityTrackerRequested) {
 window.__shababnaActivityTrackerRequested = true;
 import('./activity-tracker.js?v=3').catch(error => console.warn('Activity tracking unavailable:', error?.message || error));
}

// Live notifications across the app for the signed-in recipient.
// The notifications page has its own renderer, so avoid subscribing twice there.
if (!window.__shababnaPersonalNotificationsRequested &&
    !/notifications\.html$/i.test(location.pathname)) {
 window.__shababnaPersonalNotificationsRequested = true;
 (async () => {
  try {
   const { supabase } = await import('./supabase.js');
   const { data: { user } } = await supabase.auth.getUser();
   if (!user) return;
   supabase.channel('personal-notifications-' + user.id)
    .on('postgres_changes', {
     event: 'INSERT', schema: 'public', table: 'servant_notifications',
     filter: 'servant_id=eq.' + user.id
    }, payload => {
     const n = payload.new || {};
     const toast = document.createElement('button');
     toast.type = 'button';
     toast.setAttribute('role', 'status');
     toast.textContent = '🔔 ' + (n.message || 'لديك إشعار جديد');
     Object.assign(toast.style, {
      position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))',
      right: '16px', zIndex: '1000000', width: 'min(390px,calc(100vw - 32px))',
      padding: '15px 18px', borderRadius: '16px',
      border: '1px solid rgba(255,255,255,.22)',
      background: 'linear-gradient(135deg,#263d70,#17243f)',
      color: '#fff', textAlign: 'right', lineHeight: '1.7',
      boxShadow: '0 12px 36px rgba(0,0,0,.3)', cursor: 'pointer',
      font: 'bold 14px Arial,Tahoma,sans-serif'
     });
     toast.addEventListener('click', () => { location.href = './notifications.html'; });
     document.body.append(toast);
     setTimeout(() => toast.remove(), 9000);
     if ('Notification' in window && Notification.permission === 'granted' &&
         'serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification(
       'كنيسة العذراء مريم والبابا كيرلس السادس – باغخان | تنبيه جديد',
       { body: n.message || 'لديك إشعار جديد', icon: './Untitled-1.png',
         badge: './Untitled-1.png', tag: 'shababna-' + n.id,
         data: { url: './notifications.html' } }
      )).catch(() => {});
     }
    }).subscribe();
  } catch (error) {
   console.warn('Live notifications unavailable:', error?.message || error);
  }
 })();
}



// Birthday greetings: persistent delivery plus a once-per-day welcome toast.
if (!window.__shababnaBirthdayGreetingCheck) {
 window.__shababnaBirthdayGreetingCheck = true;
 (async () => {
  try {
   if (!navigator.onLine) return;
   const { supabase } = await import('./supabase.js');
   const { data: { user }, error: userError } = await supabase.auth.getUser();
   if (userError || !user) return;

   // Fallback for a user who opens the site before the scheduled hourly job runs.
   const { error: sendError } = await supabase.rpc('send_own_birthday_greeting');
   if (sendError) console.warn('Birthday greeting check unavailable:', sendError.message || sendError);

   const { data: notice, error: noticeError } = await supabase
    .from('servant_notifications')
    .select('message,created_at,read_at')
    .eq('servant_id', user.id)
    .eq('notification_type', 'birthday')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
   if (noticeError || !notice || notice.read_at) return;

   const cairoDate = value => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'
   }).format(value);
   const today = cairoDate(new Date());
   if (cairoDate(new Date(notice.created_at)) !== today) return;

   const toastKey = 'shababna-birthday-toast-' + user.id + '-' + today;
   try { if (localStorage.getItem(toastKey) === '1') return; } catch (_) {}
   try { localStorage.setItem(toastKey, '1'); } catch (_) {}

   const message = notice.message || '🎂 عيد ميلاد سعيد! ربنا يبارك حياتك ويفرح قلبك. ❤️';
   const toast = document.createElement('button');
   toast.type = 'button';
   toast.setAttribute('role', 'status');
   toast.textContent = message;
   Object.assign(toast.style, {
    position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))',
    right: '16px', zIndex: '1000001', width: 'min(440px,calc(100vw - 32px))',
    padding: '17px 19px', borderRadius: '18px',
    border: '1px solid rgba(255,255,255,.28)',
    background: 'linear-gradient(135deg,#7651a8,#293c70)',
    color: '#fff', textAlign: 'right', lineHeight: '1.9',
    boxShadow: '0 14px 40px rgba(0,0,0,.32)', cursor: 'pointer',
    font: 'bold 14px Arial,Tahoma,sans-serif'
   });
   toast.addEventListener('click', () => { location.href = './notifications.html'; });
   document.body.append(toast);
   setTimeout(() => toast.remove(), 14000);

   if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(reg => reg.showNotification(
     '🎂 عيد ميلاد سعيد من أسرة الكنيسة',
     { body: message, icon: './Untitled-1.png', badge: './Untitled-1.png',
       tag: 'shababna-birthday-' + user.id,
       data: { url: './notifications.html' } }
    )).catch(() => {});
   }
  } catch (error) {
   console.warn('Birthday greeting unavailable:', error?.message || error);
  }
 })();
}

// Profile avatar menu: actions are rendered outside the clipped avatar circle.
(()=>{
 const installProfileMenu=()=>{
  const avatar=document.querySelector('.role-avatar, #profileAvatarLink, .youth-avatar');
  if(!avatar||document.getElementById('profileAvatarMenu'))return;
  const oldLogout=document.querySelector('#logoutBtn, #logout');
  if(oldLogout)oldLogout.style.display='none';
  avatar.setAttribute('aria-haspopup','menu');
  avatar.setAttribute('aria-expanded','false');
  avatar.title='القائمة الشخصية';
  const menu=document.createElement('div');
  menu.id='profileAvatarMenu';
  menu.setAttribute('role','menu');
  Object.assign(menu.style,{
   position:'fixed',top:'0px',left:'0px',zIndex:'1000001',
   display:'none',minWidth:'190px',padding:'8px',borderRadius:'16px',
   border:'1px solid var(--ui-border, rgba(150,170,220,.24))',
   background:'var(--ui-surface, #182238)',color:'var(--ui-text, #f5f6ff)',
   boxShadow:'0 16px 42px rgba(0,0,0,.28)',backdropFilter:'blur(18px)',
   WebkitBackdropFilter:'blur(18px)',direction:'rtl'
  });
  const makeItem=(label,action,kind='normal')=>{
   const button=document.createElement('button');
   button.type='button';button.textContent=label;button.setAttribute('role','menuitem');
   Object.assign(button.style,{
    display:'block',width:'100%',padding:'11px 13px',margin:'2px 0',
    border:0,borderRadius:'10px',
    background:kind==='danger'?'rgba(190,65,75,.12)':'transparent',
    color:kind==='danger'?'#ef858b':'inherit',textAlign:'right',
    font:'600 14px Arial,Tahoma,sans-serif',cursor:'pointer'
   });
   button.addEventListener('click',action);menu.append(button);
  };
  makeItem('👤  الملف الشخصي',()=>location.href='./profile.html');
  const separator=document.createElement('div');
  Object.assign(separator.style,{height:'1px',margin:'7px 4px',background:'var(--ui-border, rgba(150,170,220,.2))'});
  menu.append(separator);
  const accountsHeading=document.createElement('div');
  accountsHeading.textContent='التبديل بين الحسابات';
  Object.assign(accountsHeading.style,{padding:'7px 12px 4px',font:'bold 12px Arial,Tahoma,sans-serif',opacity:'.72'});
  menu.append(accountsHeading);
  const accountsList=document.createElement('div');
  accountsList.id='profileAvatarAccounts';
  menu.append(accountsList);
  const loadAccounts=async()=>{
   accountsList.replaceChildren();
   try{
    const {supabase,getRememberedAccounts}=await import('./supabase.js');
    const [{data:{session}}]=await Promise.all([supabase.auth.getSession()]);
    const accounts=getRememberedAccounts();
    if(!accounts.length){
     const empty=document.createElement('div');
     empty.textContent='سجّل الدخول بالحسابات أول مرة لتظهر هنا';
     Object.assign(empty.style,{padding:'9px 12px',font:'12px Arial,Tahoma,sans-serif',opacity:'.7',lineHeight:'1.6'});
     accountsList.append(empty);
    }
    accounts.forEach(account=>{
     const button=document.createElement('button');
     button.type='button';
     button.textContent=(account.userId===session?.user?.id?'✓ ':'')+(account.fullName&&account.fullName!==account.email?account.fullName+' · ':'')+account.email;
     button.setAttribute('role','menuitem');
     Object.assign(button.style,{display:'block',width:'100%',padding:'10px 12px',margin:'3px 0',border:0,borderRadius:'10px',background:account.userId===session?.user?.id?'rgba(100,140,220,.2)':'transparent',color:'inherit',textAlign:'right',font:'600 12px Arial,Tahoma,sans-serif',cursor:'pointer',overflowWrap:'anywhere'});
     button.disabled=account.userId===session?.user?.id;
     button.addEventListener('click',async()=>{
      accountsList.querySelectorAll('button').forEach(item=>item.disabled=true);
      button.textContent='جاري فتح الحساب...';
      try{
       if(!navigator.onLine)throw new Error('تبديل الحساب يحتاج اتصالًا بالإنترنت.');
       const {activateRememberedAccount}=await import('./supabase.js');
       await activateRememberedAccount(account.userId);
       location.reload();
      }catch(error){
       alert('تعذر فتح الحساب: '+(error?.message||'خطأ غير متوقع'));
       await loadAccounts();
      }
     });
     accountsList.append(button);
    });
   }catch(error){
    const failed=document.createElement('div');
    failed.textContent='تعذر تحميل الحسابات المحفوظة';
    Object.assign(failed.style,{padding:'9px 12px',font:'12px Arial,Tahoma,sans-serif'});
    accountsList.append(failed);
   }
  };
  makeItem('↪  تسجيل الخروج',async()=>{
   try{
    const {supabase}=await import('./supabase.js');
    const {error}=await supabase.auth.signOut({scope:'local'});
    if(error)throw error;
    location.replace('./index.html?logged_out=1');
   }catch(error){alert('تعذر تسجيل الخروج: '+(error?.message||'خطأ غير متوقع'));}
  },'danger');
  document.body.append(menu);
  const placeMenu=()=>{
   const r=avatar.getBoundingClientRect(),width=menu.offsetWidth||240,height=menu.offsetHeight||220;
   menu.style.left=Math.max(8,Math.min(r.left+r.width-width,window.innerWidth-width-8))+'px';
   menu.style.top=Math.max(8,Math.min(r.bottom+10,window.innerHeight-height-8))+'px';
  };
  avatar.addEventListener('click',async event=>{
   if(event.target.closest('#profileAvatarMenu'))return;
   event.preventDefault();event.stopPropagation();
   const open=menu.style.display!=='block';
   if(open){menu.style.display='block';await loadAccounts();placeMenu();}
   else menu.style.display='none';
   avatar.setAttribute('aria-expanded',String(open));
  });
  document.addEventListener('click',event=>{
   if(!avatar.contains(event.target)&&!menu.contains(event.target)){
    menu.style.display='none';avatar.setAttribute('aria-expanded','false');
   }
  });
  document.addEventListener('keydown',event=>{
   if(event.key==='Escape'){menu.style.display='none';avatar.setAttribute('aria-expanded','false');}
  });
  window.addEventListener('resize',()=>{if(menu.style.display==='block')placeMenu();});
  window.addEventListener('scroll',()=>{if(menu.style.display==='block')placeMenu();},true);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installProfileMenu,{once:true});
 else installProfileMenu();
})();;



// Register this browser/device for real background Web Push delivery.
(()=>{
 const VAPID_PUBLIC_KEY='BFaU-p-vTQy56yXvp_VbvXu7zO2s1vgzWwyuAyIodlP7Imthc7hLKPQTbwqcsH_x-0MS1zHHqdqnIcJH0KWkWcU';
 const decodeKey=value=>{
  const padding='='.repeat((4-value.length%4)%4);
  const raw=atob((value+padding).replace(/-/g,'+').replace(/_/g,'/'));
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
 };
 window.enableShababnaPush=async()=>{
  if(!('Notification'in window)||!('serviceWorker'in navigator)||!('PushManager'in window))
   throw new Error('المتصفح لا يدعم إشعارات Push. جرّب Chrome أو ثبّت الموقع كتطبيق.');
  let permission=Notification.permission;
  if(permission!=='granted')permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error('اسمح بالإشعارات من إعدادات المتصفح.');
  const registration=await navigator.serviceWorker.register('./sw.js');
  await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(VAPID_PUBLIC_KEY)});
  const json=subscription.toJSON();
  if(!json.keys?.p256dh||!json.keys?.auth)throw new Error('تعذر تجهيز مفاتيح اشتراك الإشعارات.');
  const {supabase}=await import('./supabase.js');
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)throw new Error('سجّل الدخول أولًا لتفعيل إشعارات حسابك.');
  const {error}=await supabase.from('push_subscriptions').upsert({
   user_id:user.id,endpoint:subscription.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth,
   user_agent:(navigator.userAgent||'').slice(0,500),updated_at:new Date().toISOString()
  },{onConflict:'user_id,endpoint'});
  if(error)throw error;
  return {registration,subscription};
 };
})();

// Ask signed-in users to enable browser notifications when they have not enabled them yet.
(()=>{
 const run=async()=>{
  try{
   if(!('Notification' in window))return;
   const {supabase}=await import('./supabase.js');
   const {data:{user},error}=await supabase.auth.getUser();
   if(error||!user)return;
   const key='shababna-notification-prompt-dismissed-'+user.id;
   if(Notification.permission==='granted'&&'serviceWorker'in navigator){try{const reg=await navigator.serviceWorker.register('./sw.js');const existing=await reg.pushManager.getSubscription();if(existing){const {supabase}=await import('./supabase.js');const j=existing.toJSON();await supabase.from('push_subscriptions').upsert({user_id:user.id,endpoint:existing.endpoint,p256dh:j.keys?.p256dh,auth:j.keys?.auth,user_agent:(navigator.userAgent||'').slice(0,500),updated_at:new Date().toISOString()},{onConflict:'user_id,endpoint'});return}}catch(e){console.warn('Push subscription refresh failed:',e?.message||e)}}
   try{if(sessionStorage.getItem(key)==='1')return}catch(_){}
   const show=()=>{
    if(document.getElementById('shababna-notification-prompt'))return;
    const overlay=document.createElement('div');overlay.id='shababna-notification-prompt';
    Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'2147482500',display:'grid',placeItems:'center',padding:'20px',background:'rgba(3,8,20,.72)',backdropFilter:'blur(8px)',fontFamily:'Arial,Tahoma,sans-serif',direction:'rtl'});
    const card=document.createElement('section');
    Object.assign(card.style,{width:'min(440px,100%)',padding:'24px',borderRadius:'22px',border:'1px solid rgba(150,180,230,.28)',background:'var(--ui-surface,#172238)',color:'var(--ui-text,#f5f6ff)',boxShadow:'0 22px 70px rgba(0,0,0,.4)',textAlign:'center'});
    const title=document.createElement('h2');title.textContent='🔔 فعّل إشعارات الكنيسة';
    Object.assign(title.style,{margin:'0 0 12px',fontSize:'21px'});
    const desc=document.createElement('p');
    desc.textContent=Notification.permission==='denied'
      ?'إشعارات الموقع مقفولة من إعدادات المتصفح. افتح إعدادات الموقع واسمح بالإشعارات، وبعدها ارجع للموقع.'
      :'فعّل إشعارات الكنيسة على الجهاز ده علشان توصلك الرسائل والتهاني ومواعيد القداسات حتى لو قفلت الموقع.';
    Object.assign(desc.style,{lineHeight:'1.9',fontSize:'14px',opacity:'.86',margin:'0 0 18px'});
    const enable=document.createElement('button');enable.type='button';enable.textContent=Notification.permission==='denied'?'طريقة تفعيل الإشعارات':Notification.permission==='granted'?'ربط الجهاز بالإشعارات':'تفعيل الإشعارات';
    Object.assign(enable.style,{width:'100%',padding:'13px',border:0,borderRadius:'12px',background:'linear-gradient(135deg,#647ee8,#465bb4)',color:'#fff',fontWeight:'bold',fontSize:'15px',cursor:'pointer'});
    const later=document.createElement('button');later.type='button';later.textContent='لاحقًا';
    Object.assign(later.style,{marginTop:'10px',padding:'10px 18px',border:0,background:'transparent',color:'inherit',opacity:'.75',cursor:'pointer'});
    const close=()=>{try{sessionStorage.setItem(key,'1')}catch(_){};overlay.remove()};
    later.addEventListener('click',close);
    enable.addEventListener('click',async()=>{
     if(Notification.permission==='denied'){
      desc.textContent='من إعدادات المتصفح اضغط على علامة القفل بجوار عنوان الموقع، ثم إعدادات الموقع ← الإشعارات ← سماح، وبعدها حدّث الصفحة.';
      enable.textContent='فهمت';
      enable.onclick=close;
      return;
     }
     enable.disabled=true;enable.textContent='جاري التفعيل...';
     try{
      const permission=await Notification.requestPermission();
      if(permission==='granted'){
       await window.enableShababnaPush();
       overlay.remove();
      }else{
       desc.textContent='لم يتم السماح بالإشعارات. تقدر تفعّلها لاحقًا من إعدادات الموقع في المتصفح.';
       enable.disabled=false;enable.textContent='حاول مرة أخرى';
      }
     }catch(e){desc.textContent='تعذر تفعيل الإشعارات: '+(e?.message||e);enable.disabled=false;enable.textContent='حاول مرة أخرى'}
    });
    card.append(title,desc,enable,later);overlay.append(card);document.body.append(overlay);
   };
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});else show();
  }catch(e){console.warn('Notification setup prompt unavailable:',e?.message||e)}
 };
 run();
})();
