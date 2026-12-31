(function(){'use strict';
// Only this public host is measured. Never install on CRM, Executive OS or client sites.
const ID='G-5HQFFW1XS9',PREF='compass-analytics-consent-v1',TTL=180*86400000;
const panel=document.getElementById('compassAnalyticsChoice'),settings=document.getElementById('compassAnalyticsSettings');
if(!panel||!settings)return;
const allow=document.getElementById('compassAnalyticsAllow'),decline=document.getElementById('compassAnalyticsDecline'),message=document.getElementById('compassAnalyticsStatus');
const onHome=location.pathname==='/'||location.pathname==='/index.html';
let enabled=false,started=false,script=null,refreshRequired=false;
function gpc(){return navigator.globalPrivacyControl===true;}
function read(){
 try{const p=JSON.parse(localStorage.getItem(PREF)||'null');return p&&['allow','deny'].includes(p.choice)&&Number.isSafeInteger(p.at)&&p.at<=Date.now()&&Date.now()-p.at<TTL?p.choice:null;}catch{return null;}
}
function remember(choice){try{localStorage.setItem(PREF,JSON.stringify({choice,at:Date.now()}));}catch{}}
function clearCookies(){try{for(const c of document.cookie.split(';')){const n=c.split('=')[0].trim();if(/^_ga(?:_|$)/.test(n)){document.cookie=n+'=; Max-Age=0; Path=/; Secure; SameSite=Lax';document.cookie=n+'=; Max-Age=0; Path=/; Domain=www.compassmarketing.ai; Secure; SameSite=Lax';}}}catch{}}
function send(name,params={}){if(!enabled||!started||gpc()||typeof window.gtag!=='function')return;try{window.gtag('event',name,{...params,send_to:ID});}catch{}}
function safeReferrer(){try{const u=new URL(document.referrer);return ['https:','http:'].includes(u.protocol)?u.origin+'/':'';}catch{return '';}}
function start(){
 if(!enabled||started||refreshRequired||gpc()||!onHome)return;
 if(location.origin!=='https://www.compassmarketing.ai'&&location.origin!=='https://compassmarketing.ai')return;
 started=true;window['ga-disable-'+ID]=false;window.dataLayer=window.dataLayer||[];
 window.gtag=function(){window.dataLayer.push(arguments);};
 const ads={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
 window.gtag('consent','default',{...ads,analytics_storage:'denied'});
 window.gtag('consent','update',{...ads,analytics_storage:'granted'});
 window.gtag('js',new Date());
 const safeLocation='https://www.compassmarketing.ai/';
 window.gtag('set',{page_location:safeLocation,page_referrer:safeReferrer(),page_title:'Compass Marketing'});
 window.gtag('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_domain:'none',cookie_expires:180*86400,cookie_update:false,linker:{domains:[],accept_incoming:false},page_location:safeLocation,page_referrer:safeReferrer()});
 script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+ID;script.referrerPolicy='no-referrer';script.onerror=function(){/* Optional analytics failure never interrupts website or inquiry. */};
 document.head.appendChild(script);
 send('page_view',{page_location:safeLocation,page_referrer:safeReferrer(),page_title:'Compass Marketing'});
}
function status(text){if(message)message.textContent=text;}
function apply(choice,{showStatus=true,persist=true}={}){
 if(gpc())choice='deny';
 if(persist)remember(choice);
 if(choice==='allow'){
   enabled=true;
   // Revocation disables the existing instance for the current document.
   // A fresh explicitly consented page load starts a new session safely.
   if(refreshRequired){status('Analytics selected. Reload the page to begin measuring again.');}
   else{start();if(showStatus)status('Optional analytics allowed.');}
 } else {
   enabled=false;window['ga-disable-'+ID]=true;
   if(started){refreshRequired=true;try{window.gtag('consent','update',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});}catch{}}
   clearCookies();
   if(showStatus)status(gpc()?'Privacy signal recognized. Optional analytics are blocked.':'Optional analytics declined.');
 }
 panel.hidden=true;
}
allow.addEventListener('click',()=>apply('allow'));
decline.addEventListener('click',()=>apply('deny'));
settings.addEventListener('click',()=>{panel.hidden=false;status(gpc()?'Your Global Privacy Control signal is active; analytics will remain off.':'Choose whether Compass may use optional analytics.');if(gpc())allow.disabled=true;decline.focus();});
window.addEventListener('storage',e=>{if(e.key===PREF){const choice=read();if(choice==='deny'||!choice){apply('deny',{persist:false,showStatus:false});}else if(choice==='allow'&&!gpc()){apply('allow',{persist:false,showStatus:false});}}});
const saved=read();
if(gpc()){allow.disabled=true;apply('deny',{persist:false});}
else if(saved){apply(saved,{persist:false,showStatus:false});}
else if(onHome){window['ga-disable-'+ID]=true;panel.hidden=false;}
else{window['ga-disable-'+ID]=true;}
settings.hidden=false;
document.addEventListener('click',e=>{const a=e.target?.closest?.('a[href]');if(!a||!onHome)return;const h=a.getAttribute('href')||'';if(h.startsWith('tel:'))send('compass_contact_click',{contact_method:'phone'});else if(h.startsWith('mailto:'))send('compass_contact_click',{contact_method:'email'});},true);
window.addEventListener('compass:inquiry-received',()=>{send('compass_inquiry_received');});
})();
