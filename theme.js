(()=> {
 const themeKey='youth-theme-mode',langKey='youth-language';
 let mode='dark',lang='ar';
 try{mode=localStorage.getItem(themeKey)||'dark';lang=localStorage.getItem(langKey)||'ar'}catch(e){}
 const applyTheme=()=>{document.documentElement.dataset.theme=mode};
 const initials=()=>{
   const el=document.querySelector('#adminName,#servantName,#memberName,#pf_full_name');
   const name=(el?.value||el?.textContent||'').trim();
   return Array.from(name).slice(0,2).join('')||'👤';
 };
 const make=(tag,cls,html)=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e};
 const paint=()=>{
   applyTheme();
   const bar=document.querySelector('.youth-globalbar');
   const target=bar?.querySelector('.youth-avatar');
   if(target){
     const sources=['#profileAvatarImage','#roleAvatarImage'];
     const source=sources.map(s=>document.querySelector(s)).find(x=>x?.getAttribute('src')&&x.style.display!=='none');
     if(source){
       let img=target.querySelector('img');
       if(!img){img=document.createElement('img');img.alt='';img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:50%';target.replaceChildren(img)}
       if(img.getAttribute('src')!==source.getAttribute('src'))img.src=source.src;
       img.onerror=()=>{target.replaceChildren(document.createTextNode(initials()))};
     }else if(!target.querySelector('img')&&target.textContent!==initials())target.textContent=initials();
   }
   const b=document.querySelector('.youth-theme');if(b&&b.dataset.mode!==mode){b.innerHTML=mode==='dark'?'☀️ <span>الوضع الفاتح</span>':'🌙 <span>الوضع الداكن</span>';b.dataset.mode=mode;}
   const l=document.querySelector('.youth-lang span');if(l&&l.textContent!==(lang==='en'?'English':'العربية'))l.textContent=lang==='en'?'English':'العربية';
   const out=document.querySelector('.youth-logout');if(out&&!out.disabled&&out.textContent!==(lang==='en'?'Log out':'تسجيل الخروج'))out.textContent=lang==='en'?'Log out':'تسجيل الخروج';
   document.documentElement.lang=lang;document.documentElement.dir=lang==='en'?'ltr':'rtl';
 };
 const addBar=()=>{
   let bar=document.querySelector('.youth-globalbar');
   if(!bar){
     bar=make('div','youth-globalbar','<a class="youth-home" href="./dashboard.html" title="الصفحة الرئيسية"><img src="./Untitled-1.png" alt="شعار الكنيسة"><span>كنيسة العذراء مريم والبابا كيرلس السادس – باغخان</span></a><div class="youth-global-actions"><button type="button" class="youth-lang" aria-label="تغيير اللغة">🌐 <span>العربية</span></button><button type="button" class="youth-theme" aria-label="تغيير المظهر"></button></div><a class="youth-account" href="./profile.html" title="الملف الشخصي" aria-label="الملف الشخصي"><span class="youth-avatar">👤</span></a>');
     document.body.prepend(bar);
     bar.querySelector('.youth-theme').addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch(e){}paint()});
     bar.querySelector('.youth-lang').addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem(langKey,lang)}catch(e){}paint()});
   }
   const logout=document.querySelector('#logoutBtn,#logout');
   if(logout&&!bar.contains(logout)){logout.classList.add('youth-logout');bar.querySelector('.youth-global-actions').append(logout)}
   document.querySelectorAll('.youth-dock').forEach(e=>e.remove());
   paint();
   const observer=new MutationObserver(()=>paint());
   observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src','style']});
 };
 applyTheme();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBar);else addBar();
})();