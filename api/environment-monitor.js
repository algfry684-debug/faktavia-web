import {getJson,send} from './_lib.js';
import {getWind} from './_wind.js';
import {getMetar} from './_metar.js';
const cities=[['Jakarta',-6.2088,106.8456],['Bandung',-6.9175,107.6191],['Surabaya',-7.2575,112.7521],['Semarang',-6.9667,110.4167],['Medan',3.5952,98.6722],['Makassar',-5.1477,119.4327],['Denpasar',-8.65,115.2167],['Palembang',-2.9761,104.7754]];
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export default async function handler(req,res){
 const env = req.runtimeEnv ?? process.env;
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 if(env.VERCEL_ENV!=='preview')return send(res,403,{error:'Development evaluation only'});
 const kind=req.query?.kind;
 if(kind==='metar'){
  if(req.runtimeEnv)return send(res,403,{error:'METAR evaluation is Vercel preview only'});
  try{return send(res,200,await getMetar(),'public, s-maxage=600, max-age=180')}catch{return send(res,503,{error:'Laporan METAR belum tersedia'})}
 }
 if(kind==='wind'){
  if(req.runtimeEnv)return send(res,403,{error:'Wind evaluation is Vercel preview only'});
  try{return send(res,200,await getWind(),'public, s-maxage=3600, max-age=900')}catch{return send(res,503,{error:'Model angin belum tersedia · coba lagi nanti'})}
 }
 if(kind==='air'){
 try{
 const u=new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
 u.searchParams.set('latitude',cities.map(c=>c[1]).join(','));u.searchParams.set('longitude',cities.map(c=>c[2]).join(','));
 u.searchParams.set('current','pm2_5,pm10,us_aqi');u.searchParams.set('timezone','GMT');
 const j=await getJson(u,10000);if(!Array.isArray(j)||j.length!==cities.length)throw Error('Unexpected response');
 const items=j.flatMap((v,i)=>{const a=v.current||{},t=typeof a.time==='string'?Date.parse(a.time+'Z'):NaN;if(!Number.isFinite(t)||!finite(a.pm2_5))return [];return [{city:cities[i][0],time:t,pm25:a.pm2_5,pm10:finite(a.pm10)?a.pm10:null,aqi:finite(a.us_aqi)?a.us_aqi:null}]});
 if(!items.length)throw Error('empty');
 return send(res,200,{items,source:'Open-Meteo / CAMS',type:'model_estimate',fetchedAt:Date.now()},'private, max-age=1800');
 }catch{return send(res,503,{error:'Data model kualitas udara belum tersedia'})}
 }
 if(kind==='radar'){
 if(env.SITREP_RADAR_LICENSED!=='true')return send(res,403,{error:'Radar native belum diaktifkan: diperlukan izin integrasi RainViewer'});
 try{
 const j=await getJson('https://api.rainviewer.com/public/weather-maps.json',8000);
 if(j.host!=='https://tilecache.rainviewer.com')throw Error('unexpected host');
 const frames=(Array.isArray(j.radar?.past)?j.radar.past:[]).filter(f=>Number.isFinite(f.time)&&/^\/v2\/radar\/[A-Za-z0-9_-]+$/.test(f.path)).slice(-12);
 if(!frames.length)throw Error('empty');
 return send(res,200,{frames,source:'RainViewer',fetchedAt:Date.now()},'private, max-age=300');
 }catch{return send(res,503,{error:'Radar tidak tersedia'})}
 }
 return send(res,400,{error:'Unknown kind'});
}