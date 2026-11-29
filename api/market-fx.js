import {getJson,send} from './_lib.js';
const codes=['USD','EUR','SGD','JPY','CNY','AUD','GBP','MYR'];
const dateKey=d=>d.toISOString().slice(0,10);
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
function normalize(rates,code){const n=code==='EUR'?1:rates?.[code];return valid(n)&&valid(rates?.IDR)?rates.IDR/n:null;}
export default async function handler(req,res){
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 try{
 const end=new Date(),start=new Date(end);start.setUTCDate(start.getUTCDate()-45);
 const base='https://api.frankfurter.dev/v1/';
 const symbols='?base=EUR&symbols=IDR,USD,SGD,JPY,CNY,AUD,GBP,MYR';
 let history={};
 try{const h=await getJson(base+dateKey(start)+'..'+dateKey(end)+symbols,8000);history=h.rates||{};}catch{}
 const dates=Object.keys(history).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&valid(history[d]?.IDR)).sort();
 let date=dates.at(-1),rates=history[date];
 if(!date){const j=await getJson(base+'latest'+symbols,8000);date=j.date;rates=j.rates;}
 const items=codes.flatMap(code=>{
 const idr=normalize(rates,code);if(idr===null)return [];
 const series=dates.flatMap(d=>{const value=normalize(history[d],code);return value===null?[]:[{date:d,idr:value}];});
 const previous=series.filter(p=>p.date<date).at(-1);
 return [{code,idr,history:series,changePct:previous?(idr/previous.idr-1)*100:null,previousDate:previous?.date||null}];
 });
 if(!items.length||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('No valid data');
 return send(res,200,{items,date,source:'Frankfurter / ECB reference rates',fetchedAt:Date.now()},'public, s-maxage=3600, stale-while-revalidate=3600');
 }catch{return send(res,503,{error:'Data kurs belum tersedia'})}
}
