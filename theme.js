(()=>{
 const themeKey='youth-theme-mode';
 let mode='dark';
 try{mode=localStorage.getItem(themeKey)||'dark'}catch(e){}
 const appVersion='1.0.46';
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
  if(path.startsWith('admin-')||['admin.html','quiz-manage.html','activity-log.html','goal-reviews.html','goals-manage.html','member-details.html','points.html'].includes(path))return 'admin';
  if(['servant.html','servant-members.html','attendance.html','lessons.html','essay-review.html','exam-review.html'].includes(path))return 'servant';
  return 'member';
 };
 const dockCatalog={
  admin:[
   ['🏠','الرئيسية','admin.html'],['👥','إدارة الأعضاء','admin-members.html'],['🧑‍🤝‍🧑','المخدومون','servant-members.html'],['📋','الحضور','attendance.html'],['⭐','النقاط','points.html'],['📝','إدارة الامتحانات','quiz-manage.html'],['📚','الامتحانات','quizzes.html'],['✍️','تصحيح الامتحانات','essay-review.html'],['🚌','الرحلات','events.html'],['🎯','إدارة الأهداف','goals-manage.html'],['📖','الأهداف','goals.html'],['📘','الدروس','lessons.html'],['💬','الأسئلة','questions.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🔔','الإشعارات','notifications.html'],['💡','مقترحات التطوير','suggestions.html'],['👤','حسابي','profile.html']
  ],
  servant:[
   ['🏠','الرئيسية','servant.html'],['👥','المخدومون','servant-members.html'],['📋','الحضور','attendance.html'],['📚','الدروس','lessons.html'],['📝','الامتحانات','quizzes.html'],['✍️','تصحيح الامتحانات','essay-review.html'],['💬','الأسئلة','questions.html'],['🎯','الأهداف','goals.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🚌','الرحلات','events.html'],['🔔','الإشعارات','notifications.html'],['💡','مقترحات التطوير','suggestions.html'],['👤','حسابي','profile.html']
  ],
  member:[
   ['🏠','الرئيسية','dashboard.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🎯','الأهداف','goals.html'],['📝','الامتحانات','quizzes.html'],['💬','الأسئلة','questions.html'],['🚌','الرحلات','events.html'],['📔','نوّتي الروحية','spiritual-journal.html'],['🔔','الإشعارات','notifications.html'],['💡','مقترحات التطوير','suggestions.html'],['👤','حسابي','profile.html']
  ]
 };
 const defaultDock={
  admin:['admin.html','admin-members.html','attendance.html','points.html','quiz-manage.html','events.html','suggestions.html','profile.html'],
  servant:['servant.html','servant-members.html','attendance.html','lessons.html','quizzes.html','questions.html','suggestions.html','profile.html'],
  member:['dashboard.html','bible.html','agpeya.html','questions.html','goals.html','quizzes.html','events.html','suggestions.html','profile.html']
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
  if(!document.querySelector('link[data-christmas-theme]')){const seasonal=document.createElement('link');seasonal.rel='stylesheet';seasonal.href='./theme.css?v=34';seasonal.dataset.christmasTheme='1';document.head.append(seasonal)}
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
 const applyHolidayPalette=id=>{
  activeHolidayId=holidayPalettes[id]?id:null;
  let style=document.getElementById('holiday-palette-style');
  if(!style){style=document.createElement('style');style.id='holiday-palette-style';document.head.append(style)}
  const p=holidayPalettes[id],bar=document.querySelector('.youth-globalbar');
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
   ?`radial-gradient(ellipse at 50% -12%,rgba(255,255,255,.98),transparent 56%),radial-gradient(ellipse at 8% 78%,${p.accent}28,transparent 45%),linear-gradient(155deg,${p.light} 0%,#ffffff 54%,${p.lightAlt} 100%)`
   :`radial-gradient(ellipse at 50% -12%,${p.accent}55,transparent 55%),radial-gradient(ellipse at 8% 78%,${p.gold}18,transparent 44%),linear-gradient(155deg,${p.deep} 0%,${p.shade} 100%)`;
  document.body.style.setProperty('background',bg,'important');
  document.body.style.setProperty('color',light?p.deep:p.pale,'important');
  document.body.style.setProperty('--holiday-deep',p.deep);
  document.body.style.setProperty('--holiday-accent',p.accent);
  document.body.style.setProperty('--holiday-gold',p.gold);
  document.body.style.setProperty('--holiday-pale',p.pale);
  if(bar){bar.style.setProperty('background',light?'rgba(255,255,255,.92)':p.deep+'ee','important');bar.style.setProperty('border-color',p.accent+'66','important')}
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
    border-color:${p.accent}66!important;
    box-shadow:0 14px 36px ${p.deep}22,inset 0 1px 0 rgba(255,255,255,.13)!important;
   }
   html body[data-holiday-preset="${id}"] button,
   html body[data-holiday-preset="${id}"] .btn,
   html body[data-holiday-preset="${id}"] .button{
    border-color:${p.accent}88!important;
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
  applyHolidayPalette(holidayId);
  const layer=document.createElement('div');
  layer.className='holiday-elements-layer';layer.setAttribute('aria-hidden','true');
  layer.style.setProperty('z-index','0','important');
  const fallingKeys=holidayId==='christmas'?keys.filter(key=>!['tree','sleigh','reindeer','stars','crystals','snow'].includes(key)):keys;
  if(fallingKeys.length){
   const count=Math.min(30,Math.max(16,fallingKeys.length*3));
   for(let n=0;n<count;n++){
    const key=fallingKeys[n%fallingKeys.length],item=document.createElement('span');
    item.className='holiday-element';item.dataset.element=key;item.textContent=holidayGlyphs[key];
    item.style.left=((n*41+7)%96)+'%';
    item.style.animationDuration=(19+(n%9)*2.1)+'s';
    item.style.animationDelay='-'+((n*2.9)%24)+'s';
    item.style.setProperty('--holiday-sway',(((n%7)-3)*13)+'px');
    item.style.fontSize=(18+(n%5)*5)+'px';
    item.style.opacity=(.34+(n%4)*.08).toFixed(2);
    layer.append(item);
   }
  }
  document.body.append(layer);
  if(holidayId!=='christmas'&&keys.length){
   const backdrop=document.createElement('div');
   backdrop.className='holiday-backdrop';backdrop.setAttribute('aria-hidden','true');
   backdrop.style.setProperty('z-index','0','important');
   const positions=[4,25,70,90,47];
   keys.slice(0,5).forEach((key,index)=>{
    const motif=document.createElement('span');
    motif.className='holiday-scene-motif';motif.dataset.element=key;
    motif.textContent=holidayGlyphs[key];motif.style.left=positions[index]+'%';
    motif.style.animationDelay=(-index*1.7)+'s';
    motif.style.fontSize=(64+(index%3)*22)+'px';
    backdrop.append(motif);
   });
   document.body.append(backdrop);
  }
  const scene=document.querySelector('.christmas-scene');
  const snow=document.querySelector('.christmas-snowfall');
  if(scene){
   scene.style.setProperty('z-index','0','important');
   scene.style.setProperty('display',holidayId==='christmas'&&(keys.includes('tree')||keys.includes('sleigh')||keys.includes('reindeer'))?'block':'none','important');
  }
  if(snow){
   snow.style.setProperty('z-index','0','important');
   snow.style.setProperty('display',holidayId==='christmas'&&(keys.includes('snow')||keys.includes('crystals')||keys.includes('stars'))?'block':'none','important');
  }
 };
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
    document.body.dataset.holidayElements='';document.querySelector('.holiday-elements-layer')?.remove();document.querySelector('.holiday-backdrop')?.remove();applyHolidayPalette(null);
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