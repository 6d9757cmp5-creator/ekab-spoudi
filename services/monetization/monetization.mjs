/* Donations and site ads (user decision 03/12/2026). Both stay off until the values below are set.
   Ads: Google AdSense, one unit at the end of the reading pages of «Μελέτη» only; never in tests, questions,
   labs, tools, the book library or the account pages, so they never sit beside an exercise. Consent for ads
   is asked by Google's own certified message (AdSense › Privacy & messaging › GDPR), which shows before any
   ad loads. Our statistics stay separate and never feed advertising (services/analytics). */
export const DONATE_URL='';      // e.g. https://buymeacoffee.com/<name> or https://github.com/sponsors/<name>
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

/** «Εσύ» › the donation row appears only when DONATE_URL is set. */
export function linkDonate(root=document){
 const a=root.querySelector('[data-donate]');if(!a||!/^https:\/\//.test(DONATE_URL))return;
 a.href=DONATE_URL;a.target='_blank';a.rel='noopener';a.hidden=false;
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
