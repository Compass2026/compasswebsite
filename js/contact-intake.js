(function(){'use strict';
const form=document.getElementById('growthInquiryForm'),fields=document.getElementById('growthInquiryFields'),status=document.getElementById('growthInquiryStatus'),submit=document.getElementById('growthInquirySubmit'),unavailable=document.getElementById('growthInquiryUnavailable');
if(!form||!fields||!status||!submit||!unavailable||!window.fetch||!window.crypto?.randomUUID||!window.crypto?.subtle||!window.TextEncoder||!window.AbortController)return;
const keys=['name','company','email','phone','goal','website'],storageKey='compass-growth-inquiry-v1',TTL=30*60*1000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,receipt=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let busy=false,attempt=null;
function show(message,focus){status.textContent=message;if(focus)status.focus();}
function getSaved(){try{const entry=JSON.parse(sessionStorage.getItem(storageKey)||'null');return entry&&uuid.test(entry.id)&&/^[a-f0-9]{64}$/.test(entry.digest)&&Number.isFinite(entry.at)&&entry.at<=Date.now()&&Date.now()-entry.at<TTL?entry:null;}catch{return null;}}
function setSaved(v){try{sessionStorage.setItem(storageKey,JSON.stringify(v));}catch{}}
function clearSaved(){try{sessionStorage.removeItem(storageKey);}catch{}}
async function fingerprint(id,payload){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+'\n'+JSON.stringify(payload)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
function lock(v){for(const k of keys){const item=form.elements.namedItem(k);if(item)item.readOnly=v;}}
form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;if(!form.checkValidity()){form.reportValidity();return;}const payload=Object.fromEntries(keys.map(k=>[k,form.elements.namedItem(k).value.trim()]));if(!payload.name||!payload.email){show('Please enter your name and work email.',true);return;}
 busy=true;submit.disabled=true;form.setAttribute('aria-busy','true');lock(true);show('Sending your request…',false);let timer,controller;
 try{const previous=attempt||getSaved();let id=previous?.id||crypto.randomUUID();let digest=await fingerprint(id,payload);if(previous&&previous.digest!==digest){
   if(!window.confirm('A previous request may already have been received. Start a separate request with these changed details?')){lock(false);show('Your earlier receipt remains unconfirmed. Retry its original details, or email us directly.',true);return;}
   id=crypto.randomUUID();digest=await fingerprint(id,payload);
 }attempt={id,digest,at:Date.now()};setSaved(attempt);controller=new AbortController();timer=setTimeout(()=>controller.abort(),12000);
 const response=await fetch('/api/lead',{method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,submission_id:id}),signal:controller.signal});const result=await response.json().catch(()=>null);
 if(response.status===200&&result?.ok===true&&typeof result.inquiry_id==='string'&&receipt.test(result.inquiry_id)&&typeof result.duplicate==='boolean'){clearSaved();attempt=null;lock(false);form.reset();show('Your request was received. Expect a reply within one business day.',true);if(result.duplicate===false){try{window.dispatchEvent(new Event('compass:inquiry-received'));}catch{}}}
 else if(response.status===400&&result?.error==='invalid'){clearSaved();attempt=null;lock(false);show('Please check your contact information and try again. Your request was not accepted.',true);}
 else if(response.status===429){show('Too many attempts. Wait a minute and retry without changing the details, or email us directly.',true);}
 else{show('We could not confirm whether your request was received. Your details are retained here. Retry the same request, or email us directly instead.',true);}
 }catch{show('We could not confirm whether your request was received. Your details are retained here. Retry the same request, or email us directly instead.',true);}finally{if(timer)clearTimeout(timer);form.removeAttribute('aria-busy');submit.disabled=false;busy=false;}});
fields.disabled=false;fields.hidden=false;unavailable.hidden=true;
})();
