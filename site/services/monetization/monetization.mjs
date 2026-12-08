/* Donations only (user decision 03/12/2026): «κέρασέ με» by PayPal, fixed amounts. No ads: the user
   dropped site advertising on 03/12/2026. Magenta Pay has no public pay link, so it stays unset.
   The donation row in «Εσύ» appears only when a channel below is set, and never unlocks anything. */
export const PAYPAL_ME='cretapsyy';        // the paypal.me name, e.g. 'ekabspoudi' for https://paypal.me/ekabspoudi
export const MAGENTA_PAY_URL='';  // the Magenta Pay payment link (https://…), if one ever exists
export const TREATS=[['Ένας εσπρέσο',1],['Διπλός εσπρέσο',2],['Ένας φρέντο',3],['Καφές και κουλούρι',5]];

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
