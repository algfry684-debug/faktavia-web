// SiPongi Opsroom, using the public request shape in sitrep-osint geo-sensors.js.
import {send,UA,upstreamDiagnostic} from './_lib.js';
const BASE='https://opsroom.sipongidata.my.id/api/opsroom/indoHotspot';
const SAT=['NASA-MODIS','NASA-SNPP','NASA-NOAA20','NASA-NOAA21','LPN-MODIS','LPN-NPP','LPN-NOAA20','LPN-LANDSAT8'];
const label=v=>typeof v==='string'?v.trim().slice(0,120):'';
let last=null,pending=null,retryAt=0,failureStatus='unavailable',failureDiagnostic=null;
async function collect(){
 const u=new URL(BASE);
 for(const [k,v] of Object.entries({wilayah:'IN',filterperiode:'false',from:'',to:'',late:'24',provinsi:'',kabkota:''}))u.searchParams.set(k,v);
 for(const sat of SAT)u.searchParams.append('satelit[]',sat);
 for(const level of ['low','medium','high'])u.searchParams.append('confidence[]',level);
 const r=await fetch(u,{headers:{'User-Agent':UA,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Object.assign(Error('upstream unavailable'),{status:r.status});
 const j=await r.json();if(!Array.isArray(j.features))throw Object.assign(Error('Invalid GeoJSON'),{code:'INVALID_UPSTREAM'});
 const seen=new Set(),points=[];
 for(const f of j.features){
  if(f?.geometry?.type!=='Point')continue;
  const [lon,lat]=f.geometry.coordinates||[];if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -12||lat>7||lon<94||lon>142)continue;
  const p=f.properties||{},sensor=label(p.sumber),raw=label(p.confidence_level).toLowerCase();
  const confidence=['low','medium','high'].includes(raw)?raw:'unknown';
  const date=label(p.date_hotspot_ori||p.hs_id);
  // Preserve source timestamp; do not infer timezone for ambiguous local times.
  const time=/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(date)?Date.parse(date):NaN;
  const sig=[lat,lon,date,sensor].join('|');if(seen.has(sig))continue;seen.add(sig);
  points.push({lat,lon,time:Number.isFinite(time)?time:null,sourceTime:date,sensor,confidence,desa:label(p.desa),kecamatan:label(p.kecamatan),kabkota:label(p.kabkota),provinsi:label(p.nama_provinsi)});
 }
 points.sort((a,b)=>(b.time||0)-(a.time||0));
 return {source:'SIPONGI KEMENHUT',fetchedAt:Date.now(),periodHours:24,total:points.length,points:points.slice(0,500),truncated:points.length>500};
}
export default async function handler(req,res){
 const env = req.runtimeEnv ?? process.env;
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 if(env.VERCEL_ENV!=='preview')return send(res,404,{error:'Preview only'});
 if(last&&Date.now()-last.fetchedAt<600000)return send(res,200,last,'s-maxage=600, stale-while-revalidate=600');
 if(Date.now()<retryAt){
  if(last)return send(res,200,{...last,stale:true,status:failureStatus},'s-maxage=600');
  res.setHeader('Retry-After',String(Math.ceil((retryAt-Date.now())/1000)));
  return send(res,503,{source:'SIPONGI KEMENHUT',status:failureStatus,error:'Data SiPongi belum tersedia',diagnostics:failureDiagnostic},'s-maxage=600');
 }
 try{
  const run=()=>collect().then(x=>{retryAt=0;failureDiagnostic=null;return last=x}).catch(e=>{failureStatus=e.status===403||e.status===429?'restricted':'unavailable';failureDiagnostic=upstreamDiagnostic(e);retryAt=Date.now()+(failureStatus==='restricted'?3600000:600000);throw e});
  // Pages fetches must remain in their originating request context. Cache only parsed data.
  if(req.runtimeEnv)return send(res,200,await run(),'s-maxage=600, stale-while-revalidate=600');
  if(!pending)pending=run().finally(()=>{pending=null});
  return send(res,200,await pending,'s-maxage=600, stale-while-revalidate=600');
 }catch(e){
  const status=e.status===403||e.status===429?'restricted':'unavailable';
  if(last)return send(res,200,{...last,stale:true,status},'s-maxage=600');
  res.setHeader('Retry-After',String(Math.max(1,Math.ceil((retryAt-Date.now())/1000))));
  return send(res,503,{source:'SIPONGI KEMENHUT',status,error:'Data SiPongi belum tersedia',diagnostics:upstreamDiagnostic(e)},'s-maxage=600');
 }
}
