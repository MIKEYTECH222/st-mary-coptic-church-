(()=>{
 const themeKey='youth-theme-mode',langKey='youth-language';
 let mode='dark',lang='ar';
 try{mode=localStorage.getItem(themeKey)||'dark';lang=localStorage.getItem(langKey)||'ar'}catch(e){}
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
   ['🏠','الرئيسية','admin.html'],['👥','إدارة الأعضاء','admin-members.html'],['🧑‍🤝‍🧑','المخدومون','servant-members.html'],['📋','الحضور','attendance.html'],['⭐','النقاط','points.html'],['📝','إدارة الامتحانات','quiz-manage.html'],['📚','الامتحانات','quizzes.html'],['✍️','تصحيح الامتحانات','essay-review.html'],['🚌','الرحلات','events.html'],['🎯','إدارة الأهداف','goals-manage.html'],['📖','الأهداف','goals.html'],['📘','الدروس','lessons.html'],['💬','الأسئلة','questions.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🔔','الإشعارات','notifications.html'],['👤','حسابي','profile.html']
  ],
  servant:[
   ['🏠','الرئيسية','servant.html'],['👥','المخدومون','servant-members.html'],['📋','الحضور','attendance.html'],['📚','الدروس','lessons.html'],['📝','الامتحانات','quizzes.html'],['✍️','تصحيح الامتحانات','essay-review.html'],['💬','الأسئلة','questions.html'],['🎯','الأهداف','goals.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🚌','الرحلات','events.html'],['🔔','الإشعارات','notifications.html'],['👤','حسابي','profile.html']
  ],
  member:[
   ['🏠','الرئيسية','dashboard.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['🎯','الأهداف','goals.html'],['📝','الامتحانات','quizzes.html'],['💬','الأسئلة','questions.html'],['🚌','الرحلات','events.html'],['📔','نوّتي الروحية','spiritual-journal.html'],['🔔','الإشعارات','notifications.html'],['👤','حسابي','profile.html']
  ]
 };
 const defaultDock={
  admin:['admin.html','admin-members.html','attendance.html','points.html','quiz-manage.html','events.html','profile.html'],
  servant:['servant.html','servant-members.html','attendance.html','lessons.html','quizzes.html','questions.html','profile.html'],
  member:['dashboard.html','bible.html','agpeya.html','questions.html','goals.html','quizzes.html','events.html','profile.html']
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
  const language=$('.youth-lang span');if(language)language.textContent=lang==='en'?'English':'العربية';
  const logout=$('.youth-logout');if(logout&&!logout.disabled)logout.textContent=lang==='en'?'Log out':'تسجيل الخروج';
  document.documentElement.lang=lang;document.documentElement.dir=lang==='en'?'ltr':'rtl';
  paintAvatar();
 };
 const addBar=()=>{
  if(!document.body)return;
  let bar=$('.youth-globalbar');
  if(!bar){
   bar=document.createElement('div');bar.className='youth-globalbar';
   bar.innerHTML='<a class="youth-home" href="./dashboard.html" title="الصفحة الرئيسية"><img src="./Untitled-1.png" alt="شعار الكنيسة"><span>كنيسة العذراء مريم والبابا كيرلس السادس – باغخان</span></a><div class="youth-global-actions"><button type="button" class="youth-tour-replay" aria-label="شرح الموقع">✨ شرح الموقع</button><button type="button" class="youth-lang" aria-label="تغيير اللغة">🌐 <span>العربية</span></button><button type="button" class="youth-theme" aria-label="تغيير المظهر"></button></div><a class="youth-account" href="./profile.html" title="الملف الشخصي" aria-label="الملف الشخصي"><span class="youth-avatar">👤</span></a>';
   document.body.prepend(bar);
  }
  const actions=$('.youth-global-actions',bar),logout=$('#logoutBtn')||$('#logout');
  let replay=$('.youth-tour-replay',bar);
  if(!replay&&actions){replay=document.createElement('button');replay.type='button';replay.className='youth-tour-replay';replay.textContent='✨ شرح الموقع';replay.setAttribute('aria-label','شرح الموقع');actions.prepend(replay)}
  if(replay&&!replay.dataset.bound){replay.dataset.bound='1';replay.addEventListener('click',()=>{const key=getTourKey();if(key){try{localStorage.removeItem(key)}catch(e){}};addWelcomeTour(true)})}
  if(replay){replay.style.cssText='padding:9px 12px;border-radius:999px;border:1px solid var(--ui-border);background:var(--ui-surface)!important;color:var(--ui-text)!important;font-weight:700;cursor:pointer;font-size:12px';}
  if(logout&&!bar.contains(logout)){logout.classList.add('youth-logout');actions.append(logout)}
  const theme=$('.youth-theme',bar),language=$('.youth-lang',bar);
  if(theme&&!theme.dataset.bound){theme.dataset.bound='1';theme.addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch(e){}paint()})}
  if(language&&!language.dataset.bound){language.dataset.bound='1';language.addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem(langKey,lang)}catch(e){}paint()})}
  addDock();paint();
  if(!document.body.dataset.avatarObserver){document.body.dataset.avatarObserver='1';const observer=new MutationObserver(()=>paintAvatar());observer.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['src','style']});window.addEventListener('profile-avatar-updated',paintAvatar)}
 };
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBar,{once:true});else addBar();

 /* Interactive spotlight tour for first-time and existing visitors */
 const getTourKey=()=>{
  try{
   for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);if(!k||!k.endsWith('-auth-token'))continue;
    const raw=localStorage.getItem(k);if(!raw)continue;
    const data=JSON.parse(raw);const uid=data?.currentSession?.user?.id||data?.user?.id;
    if(uid)return 'shababna-welcome-tour-v4-'+uid;
   }
  }catch(e){}
  return null;
 };
 const addWelcomeTour=(force=false)=>{
  const page=(location.pathname.split('/').pop()||'').toLowerCase();
  if(['index.html','account.html','offline.html'].includes(page))return;
  const tourKey=getTourKey();
  if(!tourKey){if(!force){const tries=Number(document.body.dataset.tourAuthRetries||0);if(tries<12){document.body.dataset.tourAuthRetries=String(tries+1);setTimeout(()=>addWelcomeTour(),700)}}return}
  try{if(!force&&localStorage.getItem(tourKey)==='done')return}catch(e){}
  if(document.querySelector('.shababna-tour'))return;
  const steps=[
   {selector:'.youth-globalbar',icon:'🧭',title:'شريط الموقع',body:'من هنا تقدر تتحكم في اللغة والمظهر، وتوصل للبروفايل بتاعك من صورة الحساب.'},
   {selector:'.youth-account',icon:'👤',title:'حسابك الشخصي',body:'اضغط على صورة الحساب علشان تدخل البروفايل، تشوف بياناتك وتكمل أي بيانات ناقصة.'},
   {selector:'.youth-dock',icon:'🚀',title:'شريط التنقل السريع',body:'الشريط ده اختصارات لأهم صفحات الموقع. دوس على علامة ⚙️ لتختار الصفحات اللي تحب تظهر هنا.'},
   {selector:'.youth-dock-customize',icon:'⚙️',title:'تخصيص الاختصارات',body:'تقدر تختار بنفسك الاختصارات اللي تظهر في الشريط، وتغيرها في أي وقت.'},
   {selector:'main',icon:'🏠',title:'محتوى الصفحة',body:'هنا بتظهر الصفحة الأساسية والمحتوى الخاص بدورك: مخدوم أو خادم أو أدمن. كل حساب له الأدوات المناسبة.'},
   {selector:'#downloadOfflineVersion',icon:'⬇️',title:'النسخة الأوفلاين',body:'من زر النسخة أوفلاين تقدر تحمل الصفحات والمحتوى المدعوم مسبقًا، علشان تفتحه بعدين من غير إنترنت.'},
   {selector:'.youth-dock',icon:'✨',title:'جاهز تبدأ!',body:'دي كانت الجولة. جرّب الاختصارات، افتح حسابك، واكتشف صفحات الخدمة. تقدر ترجع للجولة من زر «شرح الموقع» لو احتجت.'}
  ];
  let current=0,target=null;
  const overlay=document.createElement('div');overlay.className='shababna-tour';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  overlay.innerHTML='<div class="shababna-tour-dimmer"></div><div class="shababna-tour-card"><button class="shababna-tour-close" type="button" aria-label="إغلاق">×</button><div class="shababna-tour-icon"></div><div class="shababna-tour-progress"><span></span></div><h2 class="shababna-tour-title"></h2><p class="shababna-tour-body"></p><div class="shababna-tour-actions"><button type="button" class="shababna-tour-skip">تخطي الجولة</button><button type="button" class="shababna-tour-next">التالي ←</button></div></div>';
  const style=document.createElement('style');style.textContent='.shababna-tour{position:fixed;inset:0;z-index:1000000;font-family:Arial,sans-serif;color:#f5f7ff}.shababna-tour-dimmer{position:absolute;inset:0;background:rgba(2,5,13,.12);backdrop-filter:blur(1px);pointer-events:none}.shababna-tour-card{position:fixed;z-index:1000003;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100vw - 28px));padding:25px 22px 20px;border-radius:23px;border:1px solid rgba(165,180,225,.28);background:linear-gradient(145deg,#19243d,#101728);box-shadow:0 26px 85px rgba(0,0,0,.48);text-align:center}.shababna-tour-close{position:absolute;top:9px;left:10px;border:0;background:transparent!important;color:#d4def5!important;font-size:26px;cursor:pointer}.shababna-tour-icon{font-size:43px;margin:2px 0 10px}.shababna-tour-progress{height:4px;background:rgba(255,255,255,.13);border-radius:99px;overflow:hidden;margin-bottom:16px}.shababna-tour-progress span{display:block;height:100%;width:0;background:linear-gradient(90deg,#9386ff,#64baff);transition:width .25s}.shababna-tour-title{margin:0 0 9px;color:#fff;font-size:21px}.shababna-tour-body{min-height:72px;margin:0 0 18px;color:#c8d3e9;line-height:1.85;font-size:14px}.shababna-tour-actions{display:flex;justify-content:space-between;gap:9px}.shababna-tour-actions button{padding:10px 15px;border-radius:12px;border:1px solid rgba(160,175,220,.2);font-weight:700;cursor:pointer}.shababna-tour-skip{background:transparent!important;color:#bdc9e3!important}.shababna-tour-next{background:#6558cb!important;color:#fff!important}.shababna-tour-highlight{position:relative!important;z-index:1000002!important;isolation:isolate;outline:2px solid #b8aaff!important;border-radius:15px!important;box-shadow:0 0 0 5px rgba(150,135,255,.38),0 0 28px 9px rgba(120,150,255,.5),0 0 0 100vmax rgba(2,5,13,.78)!important;transition:box-shadow .2s,outline .2s}html[data-theme="light"] .shababna-tour-card{background:linear-gradient(145deg,#fff,#f0f3ff);color:#20263a}html[data-theme="light"] .shababna-tour-title{color:#20263a}html[data-theme="light"] .shababna-tour-body{color:#5d6680}@media(max-width:480px){.shababna-tour-card{padding:22px 17px 17px}.shababna-tour-title{font-size:19px}.shababna-tour-body{min-height:85px}}';
  document.head.append(style);document.body.append(overlay);
  const icon=overlay.querySelector('.shababna-tour-icon'),bar=overlay.querySelector('.shababna-tour-progress span'),title=overlay.querySelector('.shababna-tour-title'),body=overlay.querySelector('.shababna-tour-body'),next=overlay.querySelector('.shababna-tour-next'),card=overlay.querySelector('.shababna-tour-card');
  const clearTarget=()=>{if(target){target.classList.remove('shababna-tour-highlight');target=null}};
  const finish=()=>{clearTarget();try{localStorage.setItem(tourKey,'done')}catch(e){}overlay.remove();style.remove()};
  const render=()=>{
   clearTarget();const s=steps[current];icon.textContent=s.icon;title.textContent=s.title;body.textContent=s.body;bar.style.width=((current+1)/steps.length*100)+'%';next.textContent=current===steps.length-1?'إنهاء الجولة ✓':'التالي ←';
   target=document.querySelector(s.selector)||document.querySelector('.youth-globalbar')||document.querySelector('main')||document.body;
   if(target){target.classList.add('shababna-tour-highlight');target.scrollIntoView({behavior:'smooth',block:'center'});card.style.top='';card.style.bottom='';card.style.left='50%';card.style.transform='translate(-50%,-50%)';}
  };
  next.addEventListener('click',()=>{if(current===steps.length-1){finish();return}current++;render()});
  overlay.querySelector('.shababna-tour-skip').addEventListener('click',finish);overlay.querySelector('.shababna-tour-close').addEventListener('click',finish);
  render();
 };
 setTimeout(()=>addWelcomeTour(),1400);
