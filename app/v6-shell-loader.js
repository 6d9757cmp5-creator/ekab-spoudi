(()=>{
 // Paths are relative to this script (the site root), so pages in subfolders work too.
 const base=document.currentScript?.src,url=p=>base?new URL(p,base).href:p;
 const settled=el=>new Promise(r=>{el.addEventListener('load',r,{once:true});el.addEventListener('error',r,{once:true});});
 const mount=()=>{
  if(document.querySelector('[data-v6-global-shell="css"]'))return;
  const css=document.createElement('link');css.rel='stylesheet';css.href=url('styles/v6-shell.css?v=68.1.180');css.dataset.v6GlobalShell='css';
  const js=document.createElement('script');js.src=url('app/v6-shell.js?v=75.1.208');js.dataset.v6GlobalShell='js';
  // Reveal the page once the shell is built and its styles and the shared palette have loaded.
  const waits=[settled(css),new Promise(r=>document.addEventListener('ekab:v6-shell-ready',r,{once:true}))];
  // The palette link is added by theme-init.js at DOMContentLoaded, which can come after this runs.
  waits.push(new Promise(r=>{const t0=Date.now();const look=()=>{const l=document.querySelector('link[data-ekab-v6-subsections]');if(l){if(l.sheet)r();else settled(l).then(r,r);return;}if(Date.now()-t0>2500){r();return;}setTimeout(look,25);};look();}));
  // Keep the shared palette last so page-specific legacy rules cannot repaint shared controls.
  const palette=document.querySelector('link[data-ekab-theme-system]');
  if(palette){document.head.appendChild(palette);waits.push(palette.sheet?Promise.resolve():settled(palette));}
  Promise.all(waits).then(()=>requestAnimationFrame(()=>window.__ekabV6Reveal?.()),()=>window.__ekabV6Reveal?.());
  document.head.append(css,js);
 };
 if(document.readyState!=='loading')mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
