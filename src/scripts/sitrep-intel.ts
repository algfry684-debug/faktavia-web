
const el = <T extends HTMLElement = HTMLElement>(id:string)=>document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
function button(text:string,fn:()=>void){const b=make('button',text);b.type='button';b.className='btn btn-ghost';b.onclick=fn;return b}
const root=el('intelModules');
if(root){
 // No background calls to the social collector. All new sources load independently.
 const market=el('fxRows'),fxStatus=el('fxStatus');let busy=false;
 async function loadFx(){
 if(busy)return;busy=true;fxStatus.textContent='Memuat kurs referensi…';
 try{const r=await fetch('/api/market-fx',{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP');const j=await r.json();if(!Array.isArray(j.items)||!j.items.length)throw Error('empty');
 const rows=j.items.filter((x:any)=>typeof x.code==='string'&&Number.isFinite(x.idr)).map((x:any)=>{const tr=make('tr');tr.append(make('th',x.code+'/IDR'),make('td',new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:2}).format(x.idr)));return tr});if(!rows.length)throw Error('empty');market.replaceChildren(...rows);fxStatus.textContent='Tanggal referensi: '+j.date+' · ECB melalui Frankfurter';
 }catch{fxStatus.textContent='Sumber tidak tersedia · data terakhir jika ada';}finally{busy=false}
 }
 el('fxRefresh').onclick=()=>void loadFx();void loadFx();
}
