(()=> {
 const themeKey='youth-theme-mode',langKey='youth-language';
 let mode='dark',lang='ar';
 try{mode=localStorage.getItem(themeKey)||'dark';lang=localStorage.getItem(langKey)||'ar'}catch(e){}
 const applyTheme=()=>{document.documentElement.dataset.theme=mode};
 const getInitials=()=>{
   const el=document.querySelector('#adminName,#servantName,#memberName,#pf_full_name');
   const name=(el?.value||el?.textContent||'').trim();
   if(!name)return '👤';
   const words=name.split(' ').filter(Boolean);
   return words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(''):Array.from(name).slice(0,2).join('');
 };
 const create=(tag,cls,html)=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e};
 const paintAvatar=()=>{
   const target=document.querySelector('.youth-avatar');
   if(!target)return;
   const candidates=['#profileAvatarImage','#roleAvatarImage'];
   const source=candidates.map(s=>document.querySelector(s)).find(img=>img?.getAttribute('src')&&getComputedStyle(img).display!=='none');
   const url=source?.getAttribute('src');
   if(url&&target.dataset.failedUrl!==url){
     let img=target.querySelector('img');
     if(!img){img=document.createElement('img');img.alt='';img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:50%';target.replaceChildren(img)}
     if(img.dataset.source!==url){img.dataset.source=url;img.onerror=()=>{target.dataset.failedUrl=url;target.textContent=getInitials()};img.src=url}
   }else if(!target.querySelector('img')&&target.textContent!==getInitials())target.textContent=getInitials();
 };
 const paint=()=>{
   applyTheme();
   const b=document.querySelector('.youth-theme');
   if(b&&b.dataset.mode!==mode){b.innerHTML=mode==='dark'?'☀️ <span>الوضع الفاتح</span>':'🌙 <span>الوضع الداكن</span>';b.dataset.mode=mode}
   const l=document.querySelector('.youth-lang span');
   if(l)l.textContent=lang==='en'?'English':'العربية';
   const out=document.querySelector('.youth-logout');
   if(out&&!out.disabled)out.textContent=lang==='en'?'Log out':'تسجيل الخروج';
   document.documentElement.lang=lang;document.documentElement.dir=lang==='en'?'ltr':'rtl';
   paintAvatar();
 };
 const addBar=()=>{
   let bar=document.querySelector('.youth-globalbar');
   if(!bar){
     bar=create('div','youth-globalbar','<a class="youth-home" href="./dashboard.html" title="الصفحة الرئيسية"><img src="./Untitled-1.png" alt="شعار الكنيسة"><span>كنيسة العذراء مريم والبابا كيرلس السادس – باغخان</span></a><div class="youth-global-actions"><button type="button" class="youth-lang" aria-label="تغيير اللغة">🌐 <span>العربية</span></button><button type="button" class="youth-theme" aria-label="تغيير المظهر"></button></div><a class="youth-account" href="./profile.html" title="الملف الشخصي" aria-label="الملف الشخصي"><span class="youth-avatar">👤</span></a>');
     document.body.prepend(bar);
     bar.querySelector('.youth-theme').addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch(e){}paint()});
     bar.querySelector('.youth-lang').addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem(langKey,lang)}catch(e){}paint()});
   }
   const logout=document.querySelector('#logoutBtn,#logout');
   if(logout&&!bar.contains(logout)){logout.classList.add('youth-logout');bar.querySelector('.youth-global-actions').append(logout)}
   document.querySelectorAll('.youth-dock').forEach(e=>e.remove());
   paint();
   const observer=new MutationObserver(()=>paintAvatar());
   observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src','style']});
   window.addEventListener('profile-avatar-updated',paintAvatar);
 };
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBar);else addBar();
})();