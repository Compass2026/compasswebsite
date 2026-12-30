import { createHash } from 'node:crypto';
const ORIGINS=new Set(['https://compassmarketing.ai','https://www.compassmarketing.ai']);
const UPSTREAM='https://iokcopiyzajigvhwexhe.supabase.co/functions/v1/inquiry-intake';
const MAX_BODY=24000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RECEIPT=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const fields={name:200,email:254,company:200,phone:60,goal:3000,website:200};
const allowed=new Set([...Object.keys(fields),'submission_id']);
const json=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra}});
function clean(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!allowed.has(k))||typeof b.submission_id!=='string'||!UUID.test(b.submission_id))return null;
 const c={submission_id:b.submission_id};
 for(const [k,n] of Object.entries(fields)){const v=b[k]??'';if(typeof v!=='string'||v.length>n||/\u0000/.test(v))return null;c[k]=v.trim();}
 if(!c.name||!EMAIL.test(c.email)||c.website||(c.phone&&(!/^[+0-9(). xX-]+$/.test(c.phone)||c.phone.replace(/\D/g,'').length<7)))return null;
 return c;
}
async function readBounded(req){
 const n=req.headers.get('content-length');if(n&&(!/^\d+$/.test(n)||Number(n)>MAX_BODY))return {status:413};
 if(!req.body)return {status:400};const reader=req.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let count=0,raw='';
 try{while(true){const next=await reader.read();if(next.done)break;count+=next.value.byteLength;if(count>MAX_BODY){await reader.cancel().catch(()=>{});return{status:413};}raw+=decoder.decode(next.value,{stream:true});}raw+=decoder.decode();return {value:JSON.parse(raw)};}catch{return {status:400};}
}
// Per hot process only; deployment requires separately verified path-level WAF rate guard.
export function makeRateGuard(now=Date.now){const ipCounts=new Map();let global={start:now(),n:0};return ip=>{const t=now();if(t-global.start>=60000)global={start:t,n:0};if(++global.n>60)return false;for(const [key,value] of ipCounts)if(t-value.start>=60000)ipCounts.delete(key);const key=ip||'unknown';if(!ipCounts.has(key))ipCounts.set(key,{start:t,n:0});return ++ipCounts.get(key).n<=6;};}
const rate=makeRateGuard();const unavailable=()=>json(503,{ok:false,error:'receipt_unconfirmed'});
export function makeHandler({env,send=fetch,limit=rate,now=()=>new Date(),timeout=ms=>AbortSignal.timeout(ms)}){return async req=>{
 if(req.method!=='POST')return json(405,{ok:false,error:'post_only'},{Allow:'POST'});
 const origin=req.headers.get('origin'),targetOrigin=new URL(req.url).origin,fetchSite=req.headers.get('sec-fetch-site');if(!ORIGINS.has(origin)||origin!==targetOrigin||(fetchSite&&fetchSite!=='same-origin'))return json(403,{ok:false,error:'forbidden'});
 if(!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/i.test(req.headers.get('content-type')??''))return json(415,{ok:false,error:'json_only'});
 if(env.COMPASS_WEB_INTAKE_ENABLED!=='1'||env.COMPASS_WEB_RATE_GATE_VERIFIED!=='1'||env.COMPASS_WEB_INTAKE_URL!==UPSTREAM||env.COMPASS_WEB_INTAKE_SOURCE!=='compass-internal-website'||!/^[A-Za-z0-9._~+/=-]{32,512}$/.test(env.COMPASS_WEB_INTAKE_TOKEN??''))return unavailable();
 if(!limit(req.headers.get('x-vercel-forwarded-for')?.slice(0,128)))return json(429,{ok:false,error:'rate_limited'},{'Retry-After':'60'});
 const raw=await readBounded(req);if(raw.status)return json(raw.status,{ok:false,error:'invalid'});const v=clean(raw.value);if(!v)return json(400,{ok:false,error:'invalid'});
 const message=['Free Growth Plan consultation requested.',v.company&&'Company: '+v.company,v.goal&&'Goals: '+v.goal].filter(Boolean).join('\n');
 const canonicalId='compass-web-'+createHash('sha256').update(JSON.stringify([v.submission_id,v.name,v.email,v.company,v.phone,v.goal,origin])).digest('hex');
 const payload={submission_id:canonicalId,name:v.name,email:v.email,phone:v.phone||null,message,page_url:origin+'/#contact',submitted_at:now().toISOString(),email_status:'not_reported'};
 try{const saved=await send(UPSTREAM,{method:'POST',redirect:'error',signal:timeout(8000),headers:{'Content-Type':'application/json','X-Compass-Source':env.COMPASS_WEB_INTAKE_SOURCE,Authorization:'Bearer '+env.COMPASS_WEB_INTAKE_TOKEN},body:JSON.stringify(payload)});if(saved.status!==200)return unavailable();const result=await saved.json();if(result?.ok!==true||typeof result.inquiry_id!=='string'||!RECEIPT.test(result.inquiry_id)||typeof result.duplicate!=='boolean')return unavailable();return json(200,{ok:true,inquiry_id:result.inquiry_id,duplicate:result.duplicate});}catch{return unavailable();}
};}
