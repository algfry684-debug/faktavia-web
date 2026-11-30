import {send} from './_lib.js';
export default async function handler(req,res){
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 const day=req.query?.date;
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||Date.parse(day)>Date.now()||Date.parse(day)<Date.now()-31*86400000)return send(res,400,{error:'Invalid observation date'});
 const layer=req.query?.layer==='aqua'?'MODIS_Aqua_CorrectedReflectance_TrueColor':'MODIS_Terra_CorrectedReflectance_TrueColor';
 const raw=req.query?.bbox;
 let bbox=[-180,-90,180,90],width=1440,height=720;
 if(raw!==undefined){
  if(typeof raw!=='string'||!/^[-0-9.,]+$/.test(raw))return send(res,400,{error:'Invalid extent'});
  bbox=raw.split(',').map(Number);
  if(bbox.length!==4||!bbox.every(Number.isFinite)||bbox[0]<-180||bbox[2]>180||bbox[1]<-90||bbox[3]>90||bbox[2]-bbox[0]<10||bbox[2]-bbox[0]>120||bbox[3]-bbox[1]<10||bbox[3]-bbox[1]>100)return send(res,400,{error:'Invalid extent'});
  width=1024;height=Math.max(256,Math.min(1024,Math.round(width*(bbox[3]-bbox[1])/(bbox[2]-bbox[0]))));
 }
 try{
 const u=new URL('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi');
 Object.entries({SERVICE:'WMS',VERSION:'1.1.1',REQUEST:'GetMap',LAYERS:layer,STYLES:'',FORMAT:'image/png',TRANSPARENT:'TRUE',SRS:'EPSG:4326',BBOX:bbox.join(','),WIDTH:String(width),HEIGHT:String(height),TIME:day}).forEach(([k,v])=>u.searchParams.set(k,v));
 const r=await fetch(u,{signal:AbortSignal.timeout(15000),redirect:'error'});if(!r.ok||!r.headers.get('content-type')?.startsWith('image/png'))throw Error('Invalid image');
 const b=new Uint8Array(await r.arrayBuffer());if(b.length>4000000||b.length<8||![137,80,78,71,13,10,26,10].every((byte,i)=>b[i]===byte))throw Error('Invalid image');
 res.setHeader('Content-Type','image/png');res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=3600');return res.status(200).send(b);
 }catch{return send(res,503,{error:'Citra NASA GIBS belum tersedia'})}
}