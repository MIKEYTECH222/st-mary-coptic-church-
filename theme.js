(()=> {
 const themeKey='youth-theme-mode',langKey='youth-language';
 let mode='dark',lang='ar';
 try{mode=localStorage.getItem(themeKey)||'dark';lang=localStorage.getItem(langKey)||'ar'}catch(e){}
 const $=(s,root=document)=>root.querySelector(s);
 const applyTheme=()=>{document.documentElement.dataset.theme=mode};
 const initials=()=>{
  const name=($('#adminName')?.textContent||$('#servantName')?.textContent||$('#memberName')?.textContent||$('#pf_full_name')?.value||'').trim();
  if(!name||name==='...')return '👤';
  const words=name.split(/\s+/).filter(Boolean);
  return words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(''):Array.from(name).slice(0,2).join('');
 };
 const paintAvatar=()=>{
  const target=$('.youth-avatar');if(!target)return;
  const source=['#profileAvatarImage','#roleAvatarImage'].map(s=>$(s)).find(img=>img?.getAttribute('src')&&img.dataset.avatarFailed!=='1');
  const url=source?.getAttribute('src');
  let img=$('img',target);
  if(url){
   if(!img){img=document.createElement('img');img.alt='';target.replaceChildren(img)}
   if(img.dataset.source!==url){img.dataset.source=url;img.onerror=()=>{img.remove();if(source){source.dataset.avatarFailed='1';source.style.display='none'}target.textContent=initials()};img.onload=()=>{target.setAttribute('aria-label','الصورة الشخصية')};img.src=url}
  }else if(img){img.remove();target.textContent=initials()}
  else if(target.textContent!==initials())target.textContent=initials();
 };
 const paint=()=>{
  applyTheme();
  const theme=$('.youth-theme');if(theme){theme.innerHTML=mode==='dark'?'☀️ <span>الوضع الفاتح</span>':'🌙 <span>الوضع الداكن</span>'}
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
  const actions=$('.youth-global-actions',bar);
  const logout=$('#logoutBtn')||$('#logout');
  if(logout&&!bar.contains(logout)){logout.classList.add('youth-logout');actions.append(logout)}
  const theme=$('.youth-theme',bar),language=$('.youth-lang',bar);
  if(theme&&!theme.dataset.bound){theme.dataset.bound='1';theme.addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch(e){}paint()})}
  if(language&&!language.dataset.bound){language.dataset.bound='1';language.addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem(langKey,lang)}catch(e){}paint()})}
  paint();
  if(!document.body.dataset.avatarObserver){
   document.body.dataset.avatarObserver='1';
   const observer=new MutationObserver(()=>paintAvatar());
   observer.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['src','style']});
   window.addEventListener('profile-avatar-updated',paintAvatar);
  }
 };
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBar,{once:true});else addBar();
})();