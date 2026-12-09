(()=>{
 const themeKey='youth-theme-mode';
 let mode='dark';
 try{mode=localStorage.getItem(themeKey)||'dark'}catch(e){}
 const appVersion='1.0.32';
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
  const theme=$('.youth-theme');if(theme)theme.innerHTML=mode==='dark'?'☀️ <span>الوضع الفاتح</span>':'🌙 <span>الوضع الداكن</span>';
  const logout=$('.youth-logout');if(logout&&!logout.disabled)logout.textContent='تسجيل الخروج';
  document.documentElement.lang='ar';document.documentElement.dir='rtl';
  paintAvatar();
 };
 const addBar=()=>{
  if(!document.querySelector('link[data-christmas-theme]')){const seasonal=document.createElement('link');seasonal.rel='stylesheet';seasonal.href='./theme.css?v=26';seasonal.dataset.christmasTheme='1';document.head.append(seasonal)}
  if(!document.body)return;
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
  if(!$('.christmas-snowfall')){const snow=document.createElement('div');snow.className='christmas-snowfall';snow.setAttribute('aria-hidden','true');snow.innerHTML='<span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(0 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(15 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-12 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(22 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-18 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(8 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(0 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(17 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-8 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(25 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-20 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span><span class="flake"><svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(10 24 24)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4V44 M6.7 14L41.3 34 M6.7 34L41.3 14 M24 4l-4 5m4-5 4 5 M24 44l-4-5m4 5 4-5 M6.7 14l6 0m-6 0 2 6 M41.3 34l-6 0m6 0-2-6 M6.7 34l6 0m-6 0 2-6 M41.3 14l-6 0m6 0-2 6"/></g><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg></span>';document.body.append(snow)}
  if(!$('.christmas-scene')){const scene=document.createElement('div');scene.className='christmas-scene';scene.setAttribute('aria-hidden','true');scene.innerHTML='<svg viewBox="0 0 1440 170" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path class="snowbank-back" d="M0 115 Q120 74 245 112 T500 105 T760 110 T1040 95 T1440 110 V170 H0Z"/><path class="snowbank" d="M0 142 Q150 108 300 137 T600 132 T900 140 T1180 126 T1440 138 V170 H0Z"/><g class="tree"><path d="M86 145 L108 82 L130 145Z M92 125 L108 65 L124 125Z M99 102 L108 47 L117 102Z M196 150 L216 94 L236 150Z M201 130 L216 77 L231 130Z M1250 146 L1274 75 L1298 146Z M1257 122 L1274 57 L1291 122Z M1330 151 L1354 99 L1378 151Z M1336 132 L1354 82 L1372 132Z"/></g><path d="M0 151 Q210 120 420 147 T840 145 T1240 141 T1440 148" fill="none" stroke="#d6edff" stroke-width="2" opacity=".72"/><g class="deer"><ellipse cx="1057" cy="108" rx="32" ry="16"/><path d="M1077 105 Q1088 82 1097 70 L1111 65 L1119 72 L1108 81 Q1099 91 1098 111Z"/><ellipse cx="1111" cy="69" rx="10" ry="8"/><path d="M1080 119 L1074 151 M1092 119 L1097 151 M1038 118 L1033 151 M1050 119 L1052 151 M1026 102 Q1015 91 1010 100" fill="none" stroke-width="4"/><circle cx="1114" cy="68" r="1.8" fill="#14345f" stroke="none"/></g><g class="antler"><path d="M1110 61 Q1103 49 1107 38 M1107 47 L1098 39 M1107 43 L1116 34 M1117 62 Q1124 49 1120 39 M1121 48 L1131 41 M1120 43 L1113 32"/></g><path class="starshine" d="M1150 28 l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M330 54 l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><g fill="#fff" opacity=".86"><circle cx="170" cy="43" r="2"/><circle cx="450" cy="76" r="2.5"/><circle cx="745" cy="35" r="2"/><circle cx="940" cy="57" r="2.3"/><circle cx="1240" cy="45" r="2"/></g><g><path d="M510 146 v-24 l23-20 23 20 v24z" fill="#183867" stroke="#dceeff" stroke-width="2"/><path class="window" d="M521 127 h9 v11 h-9z M537 127 h9 v11 h-9z"/></g></svg>';document.body.append(scene)}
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
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBar,{once:true});else addBar();
})();