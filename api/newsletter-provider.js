import {send} from './_lib.js';
// Preview-only read-only connection test. No subscriber records or token leave server.
export default async function handler(req,res){
 const reply=(status,data)=>send(res,status,data,'no-store');
 if(req.method!=='GET')return reply(405,{error:'Method not allowed'});
 if(process.env.VERCEL_ENV!=='preview')return reply(404,{error:'Preview only'});
 const url=process.env.PUBLIC_NEWSROOM_URL?.replace(/\/$/,'');
 const key=process.env.PUBLIC_NEWSROOM_KEY;
 const bearer=req.headers.authorization;
 if(url!=='https://orxufhuidjlxuimrujns.supabase.co'||!key)return reply(503,{error:'Konfigurasi development belum tersedia'});
 if(typeof bearer!=='string'||!/^Bearer [A-Za-z0-9._-]+$/.test(bearer)||bearer.length>8192)return reply(401,{error:'Masuk Newsroom terlebih dahulu'});
 try{
 const headers={apikey:key,Authorization:bearer};
 const auth=await fetch(url+'/auth/v1/user',{headers,signal:AbortSignal.timeout(5000)});
 if(!auth.ok)return reply(401,{error:'Sesi tidak valid'});
 const user=await auth.json();if(!user.id)return reply(401,{error:'Sesi tidak valid'});
 const roles=await fetch(url+'/rest/v1/staff_roles?select=role&user_id=eq.'+encodeURIComponent(user.id),{headers,signal:AbortSignal.timeout(5000)});
 if(!roles.ok)return reply(403,{error:'Akses staf tidak tersedia'});
 const list=await roles.json();if(!Array.isArray(list)||!list.some(x=>['admin','editor'].includes(x.role)))return reply(403,{error:'Akses Newsletter Desk diperlukan'});
 const secret=process.env.SENDER_API_TOKEN?.trim();
 if(!secret)return reply(200,{provider:'Sender.net',state:'not_configured',sendingEnabled:false});
 const upstream=await fetch('https://api.sender.net/v2/groups?limit=1',{headers:{Authorization:'Bearer '+secret,Accept:'application/json'},signal:AbortSignal.timeout(8000),redirect:'error'});
 if(!upstream.ok)return reply(upstream.status===429?429:502,{error:upstream.status===401||upstream.status===403?'Token Sender tidak valid atau tidak memiliki izin':'Sender belum dapat dihubungi',sendingEnabled:false});
 const result=await upstream.json();
 if(!Array.isArray(result.data))return reply(502,{error:'Format respons Sender tidak dikenali',sendingEnabled:false});
 return reply(200,{provider:'Sender.net',state:'connected',sendingEnabled:false});
 }catch{return reply(503,{error:'Koneksi belum tersedia atau waktu permintaan habis',sendingEnabled:false})}
}
