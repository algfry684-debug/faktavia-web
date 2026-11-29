import {getJson,send} from './_lib.js';
export default async function handler(req,res){
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 try{
 const j=await getJson('https://api.frankfurter.dev/v1/latest?base=IDR&symbols=USD,EUR,SGD,JPY,CNY,AUD,GBP,MYR',8000);
 const items=['USD','EUR','SGD','JPY','CNY','AUD','GBP','MYR'].flatMap(code=>{const n=j.rates?.[code];return typeof n==='number'&&Number.isFinite(n)&&n>0?[{code,idr:1/n}]:[]});
 if(!items.length||!/^\d{4}-\d{2}-\d{2}$/.test(j.date))throw Error('No valid data');
 return send(res,200,{items,date:j.date,source:'Frankfurter / ECB reference rates',fetchedAt:Date.now()},'public, s-maxage=3600, stale-while-revalidate=3600');
 }catch{return send(res,503,{error:'Data kurs belum tersedia'})}
}