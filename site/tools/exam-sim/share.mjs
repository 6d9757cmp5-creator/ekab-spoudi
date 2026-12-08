/* «Κοινοποίηση»: the result as one line of text and the app's address, through the device's share sheet,
   or copied when there is none. Only the score is shared, nothing else about the student. */
export async function shareResult(text){
 const url=new URL('./',location.href).href;
 if(navigator.share){try{await navigator.share({title:'ΕΚΑΒ Σπουδή',text,url});return 'shared'}catch(e){if(e?.name==='AbortError')return 'cancel'}}
 try{await navigator.clipboard.writeText(text+' '+url);return 'copied'}catch{return 'fail'}
}
/** Wires a button: shares, then says «Αντιγράφηκε» when the text went to the clipboard. */
export function shareButton(btn,text){
 if(!btn)return;
 btn.addEventListener('click',async()=>{const r=await shareResult(text);if(r==='copied'){const t=btn.textContent;btn.textContent='Αντιγράφηκε';setTimeout(()=>btn.textContent=t,2000)}else if(r==='fail')btn.textContent='Δεν έγινε'});
}
