/* Pages in the new shell skip the old V6 shell and side menu entirely (no second shell, no flash). */
(function(){const base=document.currentScript?.src||location.href,root=new URL('./',base).pathname,file=location.pathname.startsWith(root)?location.pathname.slice(root.length):location.pathname.split('/').pop()||'';window.__ekabNewShell=/^(saek-course-\d\d|saek|saek-videos|saek-images|anatomia|fysiologia|diasostis|dimosia_ygeia|ektimisi|agglika|theory|practical_exam|written_exam|exam_focus|study_map|apantiseis|eoppep|seminar-prep|profession-law|mentor-library|pdf-library|piges|eclass|manual|legal|ui-tools\/anatomy-3d\/index|saek-exams|supplementary_practice|mentor-oral|mentor-airway|mentor-vitals|mentor-auscultation|mentor-equipment|mentor-handover|mentor-media-credits|farmaka|protocols|contacts|mentor-ecg|study-plan|repair|search|subscription|exam-sim|algorithms|leaderboard).html$/.test(file)})();
/* Applies the theme chosen on the site (key ekab.theme.v1) on pages that do not load theme-init.js, before they paint. */
(function(){var value=null;try{value=localStorage.getItem('ekab.theme.v1')}catch(e){}if(value!=='dark'&&value!=='light'){try{var item=document.cookie.split(';').map(function(part){return part.trim()}).find(function(part){return part.indexOf('ekab.theme.v1=')===0});value=item?item.slice(14):null}catch(e){value=null}}document.documentElement.dataset.theme=value==='light'?'light':'dark'})();;

(function(){const base=document.currentScript?.src||location.href;if(document.querySelector('[data-ekab-theme-system]'))return;const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('styles/theme-system.css?v=20261127-7',base).href;link.dataset.ekabThemeSystem='';document.head.appendChild(link)})();

/* Side navigation drawer (same as pages that load theme-init.js). */
(function(){if(window.__ekabNewShell||document.querySelector('script[src*="sidebar-beta.js"]'))return;document.documentElement.dataset.sidebarBeta='true';const s=document.createElement('script');s.src=new URL('sidebar-beta.js?v=20261127-5',document.currentScript?.src||location.href).href;document.head.appendChild(s)})();

/* Apply V6's shared palette after page-specific styles so every section stays visually consistent. */
(function(){
 const base=document.currentScript?.src||location.href;
 const mount=()=>{
  if(document.querySelector('link[data-ekab-v6-subsections]'))return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href=new URL('styles/v6-subsections.css?v=27.1.208',base).href;
  link.dataset.ekabV6Subsections='';
  document.head.appendChild(link);
 };
 // As soon as the page is parsed (not after every image has loaded), so the colours do not jump.
 if(document.readyState!=='loading')mount();
 else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();

/* V6 academic shell for the existing learning pages. */
(function(){
 // Keep the page hidden (on the V6 background) until the shell and palette are in place, so the
 // old layout never flashes; v6-shell-loader.js reveals it, and a 6 s fallback always does (large chapters on a slow phone network need about 4 s).
 // Paths are relative to this script (the site root), so pages in subfolders work too.
 const base=document.currentScript?.src,url=p=>base?new URL(p,base).href:p;
 const rootPath=base?new URL('./',base).pathname:'/';
 const isHome=['','index.html'].includes(location.pathname.startsWith(rootPath)?location.pathname.slice(rootPath.length):'x');
 if(window.__ekabNewShell)return;
 if(!isHome){
  const root=document.documentElement;root.classList.add('v6-booting');
  const style=document.createElement('style');
  style.textContent='html.v6-booting body{visibility:hidden}html.v6-booting{background:#f7f6ef}html.v6-booting[data-theme="dark"]{background:#191e19}';
  document.head.appendChild(style);
  window.__ekabV6Reveal=()=>root.classList.remove('v6-booting');
  setTimeout(window.__ekabV6Reveal,6000);
  // Start fetching the shell files now instead of one after another.
  for(const [href,as] of [['styles/v6-shell.css?v=69.1.177','style'],['styles/v6-subsections.css?v=27.1.208','style'],['v6-shell.js?v=20261208-2','script']]){
   const l=document.createElement('link');l.rel='preload';l.as=as;l.href=url(href);document.head.appendChild(l);
  }
 }
 const s=document.createElement('script');s.src=url('v6-shell-loader.js?v=20261208-2');document.head.appendChild(s);
})();

/* Anonymous presence heartbeat for the home "Βάρδια τώρα" strip, from every page. */
(function(){if(document.querySelector('script[src*="app/radio/shift-presence.js"]'))return;const s=document.createElement('script');s.src=new URL('app/radio/shift-presence.js?v=20261204-1',document.currentScript?.src||location.href).href;s.defer=true;document.head.appendChild(s)})();

/* Pages already moved to the new shell: top bar, side menu, tab bar and look from shell.js, everything else unchanged. */
(function(){if(window.__ekabLegacyShell)return;window.__ekabLegacyShell=1;const base=document.currentScript?.src||location.href,root=new URL('./',base).pathname,file=location.pathname.startsWith(root)?location.pathname.slice(root.length):location.pathname.split('/').pop()||'';if(!/^(saek-course-\d\d|saek|saek-videos|saek-images|anatomia|fysiologia|diasostis|dimosia_ygeia|ektimisi|agglika|theory|practical_exam|written_exam|exam_focus|study_map|apantiseis|eoppep|seminar-prep|profession-law|mentor-library|pdf-library|piges|eclass|manual|legal|ui-tools\/anatomy-3d\/index|saek-exams|supplementary_practice|mentor-oral|mentor-airway|mentor-vitals|mentor-auscultation|mentor-equipment|mentor-handover|mentor-media-credits|farmaka|protocols|contacts|mentor-ecg|study-plan|repair|search|subscription|exam-sim|algorithms|leaderboard).html$/.test(file))return;document.documentElement.classList.add('b-legacy');const ready=[];for(const f of ['styles/shell.css?v=69','styles/legacy.css?v=134']){const l=document.createElement('link');l.rel='stylesheet';l.href=new URL(f,base).href;ready.push(new Promise(r=>{l.onload=l.onerror=r}));document.head.append(l)}const wait=document.createElement('style');wait.textContent='html.b-legacy body{visibility:hidden}';document.head.append(wait);const shown=()=>wait.remove();setTimeout(shown,3000);const go=()=>{ready.push(import(new URL('shell.js?v=20261209-1',base).href).then(m=>m.legacy()).catch(()=>document.documentElement.classList.remove('b-legacy')));Promise.all(ready).finally(()=>requestAnimationFrame(shown))};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go,{once:true});else go()})();

/* Telegram Mini App: only when the page really is inside Telegram. In a plain browser the import
   never happens, so nothing extra is loaded for ordinary visitors. */
(function(){var base=document.currentScript&&document.currentScript.src||location.href;var tg=window.Telegram&&window.Telegram.WebApp;var inside=(tg&&tg.initData)||/(^|[&?])tgWebApp(Data|Platform|Version|ThemeParams)=/.test(location.hash.slice(1));if(!inside)return;import(new URL('app/ui/telegram-miniapp.mjs?v=2',new URL('./',base)).href).then(function(m){return m.loadTelegramSdk().then(function(){return m.setUpMiniApp()})}).catch(function(){})})();
