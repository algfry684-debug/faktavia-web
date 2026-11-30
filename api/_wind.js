// Fixed regional model grid, no user-supplied coordinates or upstream URL.
import {getJson} from './_lib.js';
const WEST=94,SOUTH=-12,STEP=4,NX=13,NY=6,TTL=3600000;
export const gridPoints=()=>Array.from({length:NX*NY},(_,i)=>[SOUTH+Math.floor(i/NX)*STEP,WEST+i%NX*STEP]);
export function windVector(speed,from){
 if(typeof speed!=='number'||!Number.isFinite(speed)||speed<0||speed>400||typeof from!=='number'||!Number.isFinite(from)||from<0||from>360)return null;
 const a=from*Math.PI/180;
 return [Math.round(-speed*Math.sin(a)*100)/100,Math.round(-speed*Math.cos(a)*100)/100];
}
export function normalizeWind(rows,now=Date.now()){
 const pts=gridPoints();if(!Array.isArray(rows)||rows.length!==pts.length)throw Error('Unexpected grid');
 let times=[],vectors=rows.map((row,i)=>{
  const [lat,lon]=pts[i],c=row?.current,u=row?.current_units;
  if(!Number.isFinite(row?.latitude)||!Number.isFinite(row?.longitude)||Math.abs(row.latitude-lat)>1||Math.abs(row.longitude-lon)>1||u?.wind_speed_10m!=='km/h'||u?.wind_direction_10m!=='°')return null;
  const t=typeof c?.time==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(c.time)?Date.parse(c.time+'Z'):NaN;
  if(!Number.isFinite(t)||t>now+900000||t<now-7200000)return null;
  const v=windVector(c.wind_speed_10m,c.wind_direction_10m);if(v)times.push(t);return v;
 });
 if(times.length<Math.ceil(pts.length*.85)||Math.max(...times)-Math.min(...times)>1800000)throw Error('Incomplete or inconsistent grid');
 return {source:'Open-Meteo',type:'model_estimate',heightM:10,unit:'km/h',west:WEST,south:SOUTH,step:STEP,nx:NX,ny:NY,vectors,validAt:Math.min(...times),fetchedAt:now,coverage:times.length,partial:times.length!==pts.length};
}
let cached=null,pending=null,retryAt=0;
export async function getWind(){
 const now=Date.now();if(cached&&now-cached.fetchedAt<TTL&&now-cached.validAt<7200000)return cached;
 if(now<retryAt)throw Error('Wind cooldown');
 if(!pending)pending=(async()=>{
 const pts=gridPoints(),u=new URL('https://api.open-meteo.com/v1/forecast');
 u.searchParams.set('latitude',pts.map(p=>p[0]).join(','));
 u.searchParams.set('longitude',pts.map(p=>p[1]).join(','));
 u.searchParams.set('current','wind_speed_10m,wind_direction_10m');
 u.searchParams.set('wind_speed_unit','kmh');u.searchParams.set('timezone','GMT');u.searchParams.set('cell_selection','nearest');
 try{cached=normalizeWind(await getJson(u,20000));retryAt=0;return cached}catch(e){retryAt=Date.now()+900000;throw e}
 })().finally(()=>{pending=null});
 return pending;
}
