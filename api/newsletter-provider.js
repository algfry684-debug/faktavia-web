import {send} from './_lib.js';
// Preview-only: aggregated group counts and explicitly requested reviewed campaign drafts. Never sends.
export default async function handler(req,res){
 const env = req.runtimeEnv ?? process.env;
 const reply=(status,data)=>send(res,status,data,'no-store');
 if(!['GET','POST'].includes(req.method))return reply(405,{error:'Method not allowed'});
 if(env.VERCEL_ENV!=='preview')return reply(404,{error:'Preview only'});
 const url=env.PUBLIC_NEWSROOM_URL?.replace(/\/$/,'');
 const key=env.PUBLIC_NEWSROOM_KEY;
 const bearer=req.headers.authorization;
 if(url!=='https://orxufhuidjlxuimrujns.supabase.co'||!key)return reply(503,{error:'Konfigurasi development belum tersedia'});
 if(typeof bearer!=='string'||!/^Bearer [A-Za-z0-9._-]+$/.test(bearer)||bearer.length>8192)return reply(401,{error:'Masuk Newsroom terlebih dahulu'});
 let stage = 'Verifikasi sesi Supabase';
 try{
 const headers={apikey:key,Authorization:bearer};
 const auth=await fetch(url+'/auth/v1/user',{headers,signal:AbortSignal.timeout(5000)});
 if(!auth.ok)return reply(401,{error:'Sesi tidak valid'});
 const user=await auth.json();if(!user.id)return reply(401,{error:'Sesi tidak valid'});
 stage = 'Pemeriksaan peran staf Supabase';
 const roles=await fetch(url+'/rest/v1/staff_roles?select=role&user_id=eq.'+encodeURIComponent(user.id),{headers,signal:AbortSignal.timeout(5000)});
 if(!roles.ok)return reply(403,{error:'Akses staf tidak tersedia'});
 const list=await roles.json();if(!Array.isArray(list)||!list.some(x=>['admin','editor'].includes(x.role)))return reply(403,{error:'Akses Newsletter Desk diperlukan'});
 const secret=env.SENDER_API_TOKEN?.trim();
 if(!secret)return reply(200,{provider:'Sender.net',state:'not_configured',sendingEnabled:false});
 stage = 'Pemeriksaan grup Sender.net';
 if(req.method==='POST'){
 stage = 'Pemeriksaan edisi dan draf';
 if(!list.some(x=>x.role==='admin'))return reply(403,{error:'Hanya admin dapat membuat draf di Sender'});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{return reply(400,{error:'JSON tidak valid'})}}
 if(body?.confirmDraft!==true||typeof body.editionId!=='string'||!(/^[a-f0-9-]{36}$/i.test(body.editionId)))return reply(400,{error:'Pilih edisi yang sudah direview dan konfirmasi pembuatan draf'});
 const ed=await fetch(url+'/rest/v1/newsletter_editions?select=id,subject,preheader,body,status&id=eq.'+encodeURIComponent(body.editionId)+'&status=eq.reviewed',{headers,signal:AbortSignal.timeout(5000)});
 if(!ed.ok)return reply(403,{error:'Edisi tidak dapat dibaca'});
 const rows=await ed.json(),edition=Array.isArray(rows)?rows[0]:null;
 if(!edition)return reply(409,{error:'Edisi belum direview atau tidak ditemukan'});
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const title='[DEV] Faktavia '+edition.id;
 const content='<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#edf1f5;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" style="max-width:600px;background:white" cellspacing="0" cellpadding="0"><tr><td style="padding:28px;background:#0e355e;color:white"><img src="https://faktavia.web.id/assets/logo-horizontal-white.png" width="170" alt="Faktavia.id"><p style="color:#f5ae32">FAKTAVIA NEWSLETTER / DRAF DEVELOPMENT</p><h1>'+esc(edition.subject)+'</h1><p>'+esc(edition.preheader)+'</p></td></tr><tr><td style="padding:28px;color:#334155;line-height:1.7">'+esc(edition.body).replace(/\r?\n/g,'<br>')+'<p><a href="https://faktavia.web.id/">Baca Faktavia</a></p></td></tr><tr><td style="padding:22px;background:#0e355e;color:#dce7f2;font-size:12px">DRAF UJI — jangan kirim massal sebelum pengecekan penerima, alamat pengirim dan izin berlangganan.<br>newsletter@faktavia.web.id<br><a style="color:#f5ae32" href="{$unsubscribe_link}">Berhenti berlangganan</a></td></tr></table></td></tr></table></body></html>';
 // Check existing draft ID in bounded campaign pages. Never auto-retry an ambiguous mutation.
 const providerHeaders={Authorization:'Bearer '+secret,Accept:'application/json','Content-Type':'application/json'};
 for(let page=1;page<=5;page++){
 const lookup=await fetch('https://api.sender.net/v2/campaigns?limit=50&page='+page,{headers:providerHeaders,signal:AbortSignal.timeout(5000),redirect:'error'});
 if(!lookup.ok)return reply(502,{error:'Tidak dapat memeriksa draf sebelumnya. Coba lihat dashboard Sender.'});
 const data=await lookup.json();const campaigns=Array.isArray(data.data)?data.data:data.data?.id?[data.data]:null;
 if(!campaigns)return reply(502,{error:'Format daftar kampanye tidak dikenali'});
 const existing=campaigns.find(x=>x.title===title);
 if(existing)return reply(409,{error:'Edisi ini sudah ada di Sender. Periksa kampanye yang sudah dibuat, jangan duplikasi.'});
 if(!data.links?.next&&!data.has_more_resources)break;
 if(page===5)return reply(409,{error:'Daftar kampanye terlalu panjang untuk pemeriksaan duplikasi otomatis.'});
 }
 stage = 'Pembuatan draf Sender.net';
 const created=await fetch('https://api.sender.net/v2/campaigns',{method:'POST',headers:providerHeaders,redirect:'error',signal:AbortSignal.timeout(8000),body:JSON.stringify({title,subject:edition.subject,from:'Faktavia',reply_to:'newsletter@faktavia.web.id',preheader:edition.preheader,content_type:'html',content,groups:[],segments:[],google_analytics:0,auto_followup_active:false})});
 if(!created.ok)return reply(502,{error:'Sender menolak pembuatan draf (HTTP '+created.status+'). Periksa dashboard; jangan mencoba ulang otomatis.'});
 const result=await created.json(),draft=result.data;
 if(!draft||draft.status!=='DRAFT'||typeof draft.id!=='string')return reply(502,{error:'Status draf tidak dapat dipastikan. Periksa dashboard Sender sebelum mencoba ulang.'});
 return reply(201,{provider:'Sender.net',state:'draft_created',campaignId:draft.id,sendingEnabled:false});
 }
 const upstream=await fetch('https://api.sender.net/v2/groups?limit=50',{headers:{Authorization:'Bearer '+secret,Accept:'application/json'},signal:AbortSignal.timeout(10000),redirect:'manual'});
 if(upstream.status>=300&&upstream.status<400)return reply(502,{error:'Sender.net mengalihkan permintaan API (HTTP '+upstream.status+'). Periksa akses token development.',sendingEnabled:false});
 if(!upstream.ok)return reply(upstream.status===429?429:502,{error:upstream.status===401||upstream.status===403?'Token Sender tidak valid atau tidak memiliki izin':'Sender belum dapat dihubungi',sendingEnabled:false});
 const result=await upstream.json();
 if(!Array.isArray(result.data))return reply(502,{error:'Format respons Sender tidak dikenali',sendingEnabled:false});
 const groups=result.data.slice(0,50).map(g=>({title:String(g.title||'Grup').slice(0,150),active:Number.isSafeInteger(g.active_subscribers)?g.active_subscribers:null,unsubscribed:Number.isSafeInteger(g.unsubscribed_count)?g.unsubscribed_count:null,bounced:Number.isSafeInteger(g.bounced_count)?g.bounced_count:null}));
 return reply(200,{provider:'Sender.net',state:'connected',groups,partial:Boolean(result.links?.next||result.has_more_resources),sendingEnabled:false});
 }catch(error){
   const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
   const reason = timedOut ? 'waktu permintaan habis' : error instanceof SyntaxError ? 'respons layanan tidak berupa JSON yang valid' : 'koneksi atau respons layanan bermasalah';
   return reply(timedOut ? 504 : 502,{error:stage+' gagal — '+reason+'.',sendingEnabled:false});
 }
}
