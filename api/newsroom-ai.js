import {send} from './_lib.js';
export default async function handler(req,res){return send(res,503,{status:'not_configured',error:'Integrasi belum diaktifkan pada rilis tahap 1'},'no-store')}
