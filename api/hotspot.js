// NASA FIRMS observations, not confirmed fire incidents. Server-only MAP_KEY.
import { getText, send } from './_lib.js';
const BBOX='94.5,-11.5,141.5,6.5';
const SENSORS=[['VIIRS_SNPP_NRT','VIIRS S-NPP'],['VIIRS_NOAA20_NRT','VIIRS NOAA-20'],['VIIRS_NOAA21_NRT','VIIRS NOAA-21'],['MODIS_NRT','MODIS']];
async function readSensor(key,id,label){
 const csv=await getText('https://firms.modaps.eosdis.nasa.gov/api/area/csv/'+encodeURIComponent(key)+'/'+id+'/'+BBOX+'/2',12000);
 const lines=csv.trim().split(/\r?\n/),head=lines[0].replace(/^\uFEFF/,'').split(',').map(x=>x.trim().toLowerCase());
 const required=['latitude','longitude','acq_date','acq_time','confidence','frp'];
 if(!required.every(x=>head.includes(x)))throw Error('invalid response');
 const ix=Object.fromEntries(required.map(x=>[x,head.indexOf(x)]));
 let low=0;const points=[],seen=new Set();
 for(const line of lines.slice(1)){
  const c=line.split(',').map(x=>x.trim());if(!c[ix.latitude]||!c[ix.longitude])continue;
  const lat=Number(c[ix.latitude]),lon=Number(c[ix.longitude]);if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -11.5||lat>6.5||lon<94.5||lon>141.5)continue;
  const raw=(c[ix.confidence]||'').toLowerCase(),numeric=/^\d+$/.test(raw)?Number(raw):null;
  const conf=raw==='l'||raw==='low'||(numeric!==null&&numeric<30)?'l':raw==='h'||raw==='high'||(numeric!==null&&numeric>=80)?'h':raw==='n'||raw==='nominal'||raw==='medium'||(numeric!==null&&numeric<=100)?'n':'unknown';
  if(conf==='l'){low++;continue}
  const time=(c[ix.acq_time]||'').padStart(4,'0'),t=Date.parse(c[ix.acq_date]+'T'+time.slice(0,2)+':'+time.slice(2)+'Z');
  if(!Number.isFinite(t)||!/^\d{1,4}$/.test(c[ix.acq_time]||''))continue;
  const frp=c[ix.frp]&&Number.isFinite(Number(c[ix.frp]))?Math.max(0,Number(c[ix.frp])):null;
  const sig=lat+','+lon+','+t;if(seen.has(sig))continue;seen.add(sig);
  points.push([+lat.toFixed(4),+lon.toFixed(4),frp===null?null:+frp.toFixed(1),t,conf,label]);
 }
 return {id,label,status:'ok',count:points.length,low,points};
}
export default async function handler(req,res){
 const env = req.runtimeEnv ?? process.env;
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 const key=env.FIRMS_MAP_KEY?.trim();if(!key)return send(res,503,{error:'FIRMS_MAP_KEY belum diatur'});
 const results=await Promise.all(SENSORS.map(async ([id,label])=>{try{return await readSensor(key,id,label)}catch{return {id,label,status:'unavailable',count:0,low:0,points:[]}}}));
 if(!results.some(x=>x.status==='ok'))return send(res,502,{error:'Seluruh sumber NASA FIRMS tidak tersedia'});
 const points=results.flatMap(x=>x.points).sort((a,b)=>b[3]-a[3]||(b[2]||0)-(a[2]||0));
 // Preserve observations across sensors; the same fire can be observed multiple times.
 const selected=results.flatMap(x=>x.points.sort((a,b)=>b[3]-a[3]).slice(0,375)).sort((a,b)=>b[3]-a[3]);
 send(res,200,{source:'NASA FIRMS',fetchedAt:Date.now(),total:points.length,lowConfidenceHidden:results.reduce((n,x)=>n+x.low,0),sources:results.map(({id,label,status,count})=>({id,label,status,count})),partial:results.some(x=>x.status!=='ok'),points:selected},'s-maxage=900, stale-while-revalidate=1800');
}
