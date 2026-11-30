import {send} from './_lib.js';
import {slugOK,uuidOK,serializeArticle,coverURL} from './_publication-format.js';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import legacy from '../src/data/newsroom-legacy-index.json' with {type:'json'};
const REPO='https://api.github.com/repos/algfry684-debug/faktavia-web';
const BRANCH='dev/faktavia-genz',DB='https://orxufhuidjlxuimrujns.supabase.co';
const hash=b=>createHash('sha1').update('blob '+Buffer.byteLength(b)+'\0').update(b).digest('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
async function json(url,headers,method='GET',body){
 const r=await fetch(url,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw fail(r.status===401||r.status===403?403:r.status===409||r.status===422?409:502,'Sumber menolak atau gagal merespons');return r.json();
}
export default async function handler(req,res){
 const env=process.env;
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'},'no-store');
 if(req.runtimeEnv||env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!==BRANCH)return send(res,403,{error:'Khusus branch development Vercel'},'no-store');
 const auth=typeof req.headers.authorization==='string'?req.headers.authorization:'';
 if(!/^Bearer [A-Za-z0-9_.-]{50,10000}$/.test(auth))return send(res,401,{error:'Login Newsroom diperlukan'},'no-store');
 let b=req.body;try{if(typeof b==='string'){if(b.length>2000)throw Error();b=JSON.parse(b)}}catch{return send(res,400,{error:'Permintaan tidak valid'},'no-store')}
 const check=b?.action==='check';
 const enabled=env.NEWSROOM_PUBLISH_ENABLED==='true',configured=typeof env.NEWSROOM_GITHUB_TOKEN==='string'&&env.NEWSROOM_GITHUB_TOKEN.length>0;
 if(env.PUBLIC_NEWSROOM_URL!==DB||!env.PUBLIC_NEWSROOM_KEY||(!check&&(!enabled||!configured)))return send(res,503,{error:'Publishing Engine belum diaktifkan. Tidak ada perubahan GitHub.'},'no-store');
 if(!b||JSON.stringify(b).length>2000||(!check&&(!uuidOK(b.id)||!['publish','archive','adopt'].includes(b.action)||typeof b.updatedAt!=='string'||!Number.isFinite(Date.parse(b.updatedAt))||b.confirm!==true)))return send(res,400,{error:'Permintaan tidak valid'},'no-store');
 const sh={apikey:env.PUBLIC_NEWSROOM_KEY,Authorization:auth,Accept:'application/json'};
 const gh={Authorization:'Bearer '+env.NEWSROOM_GITHUB_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Faktavia-Newsroom'};
 const git=(path,method='GET',body)=>json(REPO+path,gh,method,body);
 const assertEditor=async()=>{
  const u=await json(DB+'/auth/v1/user',sh);if(!uuidOK(u.id)||u.is_anonymous)throw fail(403,'Akun tidak valid');
  const roles=await json(DB+'/rest/v1/staff_roles?select=role&user_id=eq.'+u.id,sh);
  if(!Array.isArray(roles)||!roles.some(x=>['admin','editor'].includes(x.role)))throw fail(403,'Akses editor diperlukan');
 };
 const article=async()=>{
  await assertEditor();
  const rows=await json(DB+'/rest/v1/articles?select=id,slug,title,description,category,format,body,body_format,status,publish_at,updated_at,cover_url,cover_path,cover_caption,seo_title,seo_description&id=eq.'+b.id,sh);
  const r=rows?.[0];if(!r||r.id!==b.id||r.updated_at!==b.updatedAt||!slugOK(r.slug))throw fail(409,'Artikel berubah. Muat ulang.');
  if(b.action==='archive'?r.status!=='archived':r.status!=='published'||!Number.isFinite(Date.parse(r.publish_at))||Date.parse(r.publish_at)>Date.now())throw fail(409,'Status artikel belum sesuai');
  return r;
 };
 try{
  if(check){
   await assertEditor();
   if(!configured)return send(res,200,{ready:false,enabled:false,gitRead:false,writeVerified:false,message:'Token GitHub belum dipasang. Publikasi belum aktif.'},'no-store');
   const ref=await git('/git/ref/heads/'+BRANCH);
   if(ref.ref!=='refs/heads/'+BRANCH||!/^[a-f0-9]{40}$/.test(ref.object?.sha||''))throw fail(502,'Branch preview tidak dapat diverifikasi');
   return send(res,200,{ready:enabled,enabled,gitRead:true,writeVerified:false,message:enabled?'Koneksi baca GitHub tersedia; izin tulis dan deployment perlu uji publikasi.':'Koneksi baca GitHub tersedia; pengiriman masih nonaktif.'},'no-store');
  }
  const r=await article(),ref=await git('/git/ref/heads/'+BRANCH),head=ref.object?.sha;
  if(ref.ref!=='refs/heads/'+BRANCH||!/^[a-f0-9]{40}$/.test(head||''))throw fail(502,'Branch preview tidak valid');
  const commit=await git('/git/commits/'+head),base=commit.tree?.sha;
  if(!/^[a-f0-9]{40}$/.test(base||''))throw fail(502,'Tree preview tidak valid');
  const tree=await git('/git/trees/'+base+'?recursive=1');if(tree.truncated||!Array.isArray(tree.tree))throw fail(409,'Inventaris Git belum lengkap');
  const entries=new Map(tree.tree.map(x=>[x.path,x]));
  const path='src/content/berita/'+r.slug+'.md',manifestPath='newsroom-publications/'+r.id+'.json';
  const manifestEntry=entries.get(manifestPath),old=entries.get(path);
  const readBlob=async e=>{if(e.type!=='blob'||e.mode!=='100644'||e.size>1000000)throw fail(409,'File tidak dapat ditinjau');const data=await git('/git/blobs/'+e.sha);if(data.encoding!=='base64')throw fail(409,'Format blob tidak didukung');return Buffer.from(data.content,'base64').toString('utf8')};
  if(manifestEntry){const manifest=JSON.parse(await readBlob(manifestEntry));if(manifest.id!==r.id||manifest.slug!==r.slug||manifest.path!==path||!old||manifest.blob!==old.sha)throw fail(409,'Slug atau file publik berubah di luar Newsroom; perlu rekonsiliasi');if(b.action==='adopt')throw fail(409,'Artikel sudah terhubung')}
  else if(old){if(b.action!=='adopt'||legacy.blobs[r.slug]!==old.sha)throw fail(409,'Slug sudah ada. Gunakan adopsi artikel lama setelah review, atau pilih slug lain')}
  else if(b.action!=='publish')throw fail(409,'Artikel belum pernah dipublikasikan melalui Newsroom');
  const existing=old?await readBlob(old):null;
  if(r.cover_path&&b.action!=='archive'&&!r.cover_caption?.trim())throw fail(400,'Kredit foto wajib diisi sebelum media privat disalin ke repository publik.');
  const changes=[];let cover='';
  if(b.action!=='archive'){
   if(r.cover_path){
    if(!/^[a-f0-9-]{36}\/[a-zA-Z0-9._-]{1,180}$/i.test(r.cover_path)||r.cover_path.includes('..'))throw fail(400,'Path media tidak valid');
    const media=await fetch(DB+'/storage/v1/object/authenticated/newsroom-media/'+r.cover_path.split('/').map(encodeURIComponent).join('/'),{headers:sh,redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!media.ok||!['image/jpeg','image/png','image/webp'].includes((media.headers.get('content-type')||'').split(';')[0])||Number(media.headers.get('content-length'))>5242880)throw fail(400,'Media privat tidak dapat dipublikasikan');
    const reader=media.body.getReader(),parts=[];let size=0;
    try{while(true){const q=await reader.read();if(q.done)break;size+=q.value.length;if(size>5242880){await reader.cancel();throw fail(400,'Media melebihi 5 MB')}parts.push(Buffer.from(q.value))}}finally{reader.releaseLock()}
    const image=await sharp(Buffer.concat(parts),{limitInputPixels:20000000,failOn:'error'}).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer();
    const mediaPath='public/uploads/newsroom/'+r.id+'-'+createHash('sha256').update(image).digest('hex').slice(0,24)+'.jpg';
    cover='/uploads/newsroom/'+mediaPath.split('/').at(-1);
    if(!entries.has(mediaPath)){const blob=await git('/git/blobs','POST',{content:image.toString('base64'),encoding:'base64'});changes.push({path:mediaPath,mode:'100644',type:'blob',sha:blob.sha})}
   }else cover=coverURL(r.cover_url||'');
  }
  let content;try{content=serializeArticle(r,{cover,existing,archived:b.action==='archive'})}catch(e){throw fail(400,e.message)}
  const blobHash=hash(content);
  if(old?.sha===blobHash&&manifestEntry)return send(res,200,{status:'unchanged',commit:head,path:'/berita/'+r.slug+'/',message:'Isi Git sudah sesuai. Cek deployment.'},'no-store');
  changes.push({path,mode:'100644',type:'blob',content},{path:manifestPath,mode:'100644',type:'blob',content:JSON.stringify({schema:1,id:r.id,slug:r.slug,path,blob:blobHash},null,2)+'\n'});
  const nextTree=await git('/git/trees','POST',{base_tree:base,tree:changes});
  if(!/^[a-f0-9]{40}$/.test(nextTree.sha||''))throw fail(502,'Tree publikasi tidak valid');
  const next=await git('/git/commits','POST',{message:'Newsroom preview: '+b.action+' '+r.slug,tree:nextTree.sha,parents:[head]});
  if(!/^[a-f0-9]{40}$/.test(next.sha||''))throw fail(502,'Commit publikasi tidak valid');
  await article();
  await git('/git/refs/heads/'+BRANCH,'PATCH',{sha:next.sha,force:false});
  return send(res,200,{status:'committed',commit:next.sha,path:'/berita/'+r.slug+'/',message:'Commit preview diterima. Build belum terverifikasi.'},'no-store');
 }catch(e){const status=[400,403,409,502].includes(e.status)?e.status:503;return send(res,status,{error:e.status?e.message:'Publikasi belum dapat diselesaikan. Cek kembali status Git sebelum mengulang.'},'no-store')}
}
