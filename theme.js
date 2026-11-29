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
 const linksForPage=()=>{
  const path=(location.pathname.split('/').pop()||'dashboard.html').toLowerCase();
  const admin=document.body.classList.contains('admin-dashboard');
  const servant=document.body.classList.contains('servant-dashboard');
  const member=document.body.classList.contains('member-dashboard');
  const common=[['🏠','الرئيسية','./'+(admin?'admin.html':servant?'servant.html':'dashboard.html')],['👤','الملف الشخصي','profile.html']];
  let links=common;
  if(admin)links=[['🏠','الرئيسية','admin.html'],['👥','الأعضاء','admin-members.html'],['📋','الحضور','attendance.html'],['⭐','النقاط','points.html'],['📝','الامتحانات','quiz-manage.html'],['🚌','الرحلات','events.html'],['👤','حسابي','profile.html']];
  else if(servant)links=[['🏠','الرئيسية','servant.html'],['👥','المخدومين','servant-members.html'],['📋','الحضور','attendance.html'],['📚','الدروس','lessons.html'],['📝','الامتحانات','quizzes.html'],['💬','الأسئلة','questions.html'],['👤','حسابي','profile.html']];
  else if(member)links=[['🏠','الرئيسية','dashboard.html'],['✝️','الكتاب المقدس','bible.html'],['📖','الأجبية','agpeya.html'],['💬','الأسئلة','questions.html'],['🎯','الأهداف','goals.html'],['📝','الامتحانات','quizzes.html'],['🚌','الرحلات','events.html'],['👤','حسابي','profile.html']];
  else links=[['🏠','الرئيسية','dashboard.html'],['👥','الأعضاء','admin-members.html'],['📋','الحضور','attendance.html'],['📚','الدروس','lessons.html'],['✝️','الكتاب المقدس','bible.html'],['👤','حسابي','profile.html']];
  return links.filter((item,i)=>links.findIndex(x=>x[2]===item[2])===i).map(item=>({...{icon:item[0],label:item[1],href:item[2]},active:item[2].split('/').pop()===path}));
 };
 const addDock=()=>{
  if($('.youth-dock'))return;
  const dock=document.createElement('nav');dock.className='youth-dock';dock.setAttribute('aria-label','التنقل السريع');
  linksForPage().forEach(item=>{
   const a=document.createElement('a');a.className='youth-dock-item';a.href=item.href;a.textContent=item.icon;a.setAttribute('aria-label',item.label);a.title=item.label;
   if(item.active)a.setAttribute('aria-current','page');
   const tip=document.createElement('span');tip.className='dock-tip';tip.textContent=item.label;a.append(tip);dock.append(a);
  });
  document.body.append(dock);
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
   bar.innerHTML='<a class="youth-home" href="./dashboard.html" title="الصفحة الرئيسية"><img src="./Untitled-1.png" alt="شعار الكنيسة"><span>كنيسة العذراء مريم والبابا كيرلس السادس – باغخان</span></a><div class="youth-global-actions"><button type="button" class="youth-lang" aria-label="تغيير اللغة">🌐 <span>العربية</span></button><button type="button" class="youth-theme" aria-label="تغيير المظهر"></button></div><a class="youth-account" href="./profile.html" title="الملف الشخصي" aria-label="الملف الشخصي"><span class="youth-avatar">👤</span></a>';
   document.body.prepend(bar);
  }
  const actions=$('.youth-global-actions',bar),logout=$('#logoutBtn')||$('#logout');
  if(logout&&!bar.contains(logout)){logout.classList.add('youth-logout');actions.append(logout)}
  const theme=$('.youth-theme',bar),language=$('.youth-lang',bar);
  if(theme&&!theme.dataset.bound){theme.dataset.bound='1';theme.addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch(e){}paint()})}
  if(language&&!language.dataset.bound){language.dataset.bound='1';language.addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem(langKey,lang)}catch(e){}paint()})}
  addDock();paint();
  if(!document.body.dataset.avatarObserver){document.body.dataset.avatarObserver='1';const observer=new MutationObserver(()=>paintAvatar());observer.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['src','style']});window.addEventListener('profile-avatar-updated',paintAvatar)}
 };
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBar,{once:true});else addBar();
})();