/* Donations and site ads (user decision 03/12/2026). Both stay off until the values below are set.
   Ads: Google AdSense, one unit at the end of the reading pages of «Μελέτη» only; never in tests, questions,
   labs, tools, the book library or the account pages, so they never sit beside an exercise. Consent for ads
   is asked by Google's own certified message (AdSense › Privacy & messaging › GDPR), which shows before any
   ad loads. Our statistics stay separate and never feed advertising (services/analytics). */
// Donations (user decision 03/12/2026): «κέρασέ με» by PayPal (fixed amounts) and Magenta Pay.
export const PAYPAL_ME='cretapsyy';        // the paypal.me name, e.g. 'ekabspoudi' for https://paypal.me/ekabspoudi
export const MAGENTA_PAY_URL='';  // the Magenta Pay payment link (https://…)
export const TREATS=[['Ένας εσπρέσο',1],['Διπλός εσπρέσο',2],['Ένας φρέντο',3],['Καφές και κουλούρι',5]];
export const ADSENSE_CLIENT='';  // ca-pub-XXXXXXXXXXXXXXXX
export const ADSENSE_SLOT='';    // id of one responsive display unit

const READING=/^(study|theory|study_map|eoppep|courses|chapter|saek|saek-course-\d\d|seminar-prep)\.html$/;

/** Pages that may carry the ad: reading pages, not their exam or practice modes. */
export function adPage(path=location.pathname,search=location.search){
 const here=(path.split('/').pop()||'index.html');
 if(!READING.test(here))return false;
 if(/(^|[?&])(mode=exam|section=practice)/.test(search))return false;
 return true;
}

export const paypalLink=(amount,name=PAYPAL_ME)=>'https://paypal.me/'+encodeURIComponent(name)+(amount?'/'+amount+'EUR':'');
const magentaOk=()=>/^https:\/\/[^\s]+$/.test(MAGENTA_PAY_URL);
export const donationsOn=()=>/^[A-Za-z0-9]{1,40}$/.test(PAYPAL_ME)||magentaOk();

/** «Εσύ» › «Στήριξε την εφαρμογή»: the row appears only when a donation channel is set, and opens the treats. */
export function linkDonate(root=document){
 const a=root.querySelector('[data-donate]');if(!a||!donationsOn())return;
 a.hidden=false;a.setAttribute('role','button');a.addEventListener('click',e=>{e.preventDefault();openDonate()});
}

function openDonate(){
 let d=document.getElementById('donateDialog');
 if(!d){
  d=document.createElement('dialog');d.id='donateDialog';d.className='ekab-quick-dialog';d.setAttribute('aria-labelledby','donateTitle');
  const btn=(text,href)=>{const x=document.createElement('a');x.className='b-btn ghost';x.textContent=text;x.href=href;x.target='_blank';x.rel='noopener';return x};
  const inner=document.createElement('div');inner.style.cssText='padding:20px;display:grid;gap:12px';
  const head=document.createElement('div');head.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px';
  const h=document.createElement('h2');h.id='donateTitle';h.textContent='Κέρασέ με έναν καφέ';h.style.cssText='margin:0;font-size:20px';
  const close=document.createElement('button');close.type='button';close.className='b-btn ghost';close.textContent='Κλείσιμο';close.style.margin='0';close.onclick=()=>d.close();
  head.append(h,close);inner.append(head);
  if(/^[A-Za-z0-9]{1,40}$/.test(PAYPAL_ME)){
   const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px';
   for(const [t,a] of TREATS)grid.append(btn(t+' · '+a+' €',paypalLink(a)));
   grid.append(btn('Άλλο ποσό',paypalLink(0)));
   const l=document.createElement('h3');l.textContent='Με PayPal ή κάρτα';l.style.cssText='margin:4px 0 0;font-size:15px';
   inner.append(l,grid);
  }
  if(magentaOk()){const l=document.createElement('h3');l.textContent='Με Magenta Pay';l.style.cssText='margin:4px 0 0;font-size:15px';inner.append(l,btn('Magenta Pay',MAGENTA_PAY_URL))}
  const foot=document.createElement('p');foot.textContent='Προαιρετικό. Η εφαρμογή μένει ίδια και δωρεάν για όλους· ό,τι μαζευτεί πηγαίνει στη φιλοξενία και στην AI.';
  foot.style.cssText='margin:4px 0 0;font-size:13px;color:var(--muted)';inner.append(foot);
  d.append(inner);d.addEventListener('click',e=>{if(e.target===d)d.close()});document.body.append(d);
 }
 d.showModal();
}

export function startAds(){
 if(!/^ca-pub-\d{10,20}$/.test(ADSENSE_CLIENT)||!/^\d{5,20}$/.test(ADSENSE_SLOT)||!adPage())return;
 const main=document.querySelector('main');if(!main||main.querySelector('.b-ad'))return;
 const box=document.createElement('aside');box.className='b-ad';box.setAttribute('aria-label','Διαφήμιση');
 box.style.cssText='margin:32px auto 8px;max-width:728px;text-align:center';
 const label=document.createElement('p');label.textContent='Διαφήμιση';label.style.cssText='margin:0 0 6px;font-size:12px;color:var(--muted,#6e6e73)';
 const ins=document.createElement('ins');ins.className='adsbygoogle';ins.style.display='block';
 ins.dataset.adClient=ADSENSE_CLIENT;ins.dataset.adSlot=ADSENSE_SLOT;ins.dataset.adFormat='auto';ins.dataset.fullWidthResponsive='true';
 box.append(label,ins);main.append(box);
 if(!document.querySelector('script[src*="adsbygoogle.js"]')){const s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';
  s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+encodeURIComponent(ADSENSE_CLIENT);document.head.append(s)}
 (window.adsbygoogle=window.adsbygoogle||[]).push({});
}
