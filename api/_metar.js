import {getJson} from './_lib.js';
import {airports} from '../src/data/transport.mjs';
const ids=new Set(airports.map(a=>a.icao));
const finite=(n,lo,hi)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi?n:null;
export function normalizeMetar(rows,now=Date.now()){
 if(!Array.isArray(rows))throw Error('Unexpected source response');
 const latest=new Map();
 for(const r of rows){
  const id=r?.icaoId;if(!ids.has(id))continue;
  const t=typeof r.obsTime==='number'?r.obsTime*1000:typeof r.reportTime==='string'?Date.parse(r.reportTime):NaN;
  if(!Number.isFinite(t)||t<now-3*3600000||t>now+300000)continue;
  if(latest.has(id)&&latest.get(id).observedAt>=t)continue;
  latest.set(id,{icao:id,observedAt:t,tempC:finite(r.temp,-90,65),windKt:finite(r.wspd,0,250),windFromDeg:finite(r.wdir,0,360),flightCategory:['VFR','MVFR','IFR','LIFR'].includes(r.fltCat)?r.fltCat:null,raw:typeof r.rawOb==='string'?r.rawOb.slice(0,300):null});
 }
 return {source:'NOAA Aviation Weather Center',kind:'METAR',fetchedAt:now,requested:ids.size,items:[...latest.values()]};
}
let cached=null,pending=null,retryAt=0;
export async function getMetar(){
 const now=Date.now();if(cached&&now-cached.fetchedAt<600000)return cached;
 if(now<retryAt)throw Error('Source cooldown');
 if(!pending)pending=(async()=>{try{
 const u=new URL('https://aviationweather.gov/api/data/metar');u.searchParams.set('ids',[...ids].join(','));u.searchParams.set('format','json');u.searchParams.set('hours','2');
 cached=normalizeMetar(await getJson(u,12000));return cached;
 }catch(e){retryAt=Date.now()+600000;throw e}})().finally(()=>{pending=null});
 return pending;
}
