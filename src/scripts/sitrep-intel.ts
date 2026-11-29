const el = <T extends HTMLElement = HTMLElement>(id:string)=>document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
type Point={date:string;idr:number};
type Rate={code:string;idr:number;history?:Point[];changePct?:number|null;previousDate?:string|null};
const fmt=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:2});
const root=el('intelModules');
if(root){
 const market=el('fxRows'),fxStatus=el('fxStatus'),refresh=el<HTMLButtonElement>('fxRefresh');
 let busy=false,items:Rate[]=[],selected='USD';
 const chart=make('section');chart.style.cssText='padding:12px 16px;display:grid;gap:10px;';
 const label=make('label','Grafik kurs referensi');label.htmlFor='fxCurrency';
 const select=make('select');select.id='fxCurrency';select.style.cssText='width:100%;padding:8px;border:1px solid var(--line);border-radius:8px;color:inherit;background:var(--surface);';
 const period=make('select');period.setAttribute('aria-label','Periode grafik');
 for(const n of [7,14,30]){const o=make('option',n+' hari');o.value=String(n);period.append(o)}period.value='30';
 const summary=make('p');summary.className='note';summary.setAttribute('role','status');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 600 210');svg.setAttribute('role','img');svg.style.cssText='width:100%;height:auto;display:block;';
 chart.append(label,select,period,summary,svg);market.closest('table')?.before(chart);
 function renderChart(){
 const rate=items.find(x=>x.code===selected);svg.replaceChildren();
 const series=(rate?.history||[]).filter(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(p.idr)&&p.idr>0).sort((a,b)=>a.date.localeCompare(b.date));
 const end=Date.parse(series.at(-1)?.date||'');const span=Number(period.value)*86400000;
 const points=series.filter(p=>Date.parse(p.date)>=end-span);
 if(!rate||points.length<2){summary.textContent='Histori belum tersedia untuk periode ini.';svg.setAttribute('aria-label',summary.textContent);return}
 const values=points.map(p=>p.idr),lo=Math.min(...values),hi=Math.max(...values),pad=Math.max((hi-lo)*.12,hi*.0005),min=lo-pad,max=hi+pad;
 const first=Date.parse(points[0].date),last=Date.parse(points[points.length-1].date);
 const x=(p:Point)=>78+(Date.parse(p.date)-first)/Math.max(1,last-first)*502;
 const y=(v:number)=>170-(v-min)/(max-min)*150;
 const node=(tag:string,attrs:Record<string,string|number>,text='')=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text)e.textContent=text;svg.append(e);return e};
 for(let i=0;i<4;i++){const v=min+(max-min)*i/3,yy=y(v);node('line',{x1:78,x2:580,y1:yy,y2:yy,stroke:'currentColor',opacity:.14});node('text',{x:70,y:yy+4,'text-anchor':'end',fill:'currentColor','font-size':11},new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(v))}
 node('polyline',{points:points.map(p=>x(p)+','+y(p.idr)).join(' '),fill:'none',stroke:'#168bb0','stroke-width':2.5,'stroke-linejoin':'round','stroke-linecap':'round'});
 for(const p of points){const dot=node('circle',{cx:x(p),cy:y(p.idr),r:3,fill:'#168bb0'});const tip=document.createElementNS('http://www.w3.org/2000/svg','title');tip.textContent=p.date+' · '+fmt.format(p.idr);dot.append(tip)}
 node('text',{x:78,y:194,fill:'currentColor','font-size':12},points[0].date);node('text',{x:580,y:194,fill:'currentColor','font-size':12,'text-anchor':'end'},points[points.length-1].date);
 summary.textContent=selected+'/IDR · '+fmt.format(rate.idr)+' · '+points.length+' observasi · Min '+fmt.format(lo)+' / Maks '+fmt.format(hi);
 svg.setAttribute('aria-label',summary.textContent);
 }
 select.onchange=()=>{selected=select.value;renderChart()};period.onchange=renderChart;
 async function loadFx(){
 if(busy)return;busy=true;refresh.disabled=true;fxStatus.textContent='Memuat kurs referensi…';
 try{const r=await fetch('/api/market-fx',{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP');const j=await r.json();if(!Array.isArray(j.items))throw Error('empty');
 const next:Rate[]=j.items.filter((x:any)=>typeof x.code==='string'&&Number.isFinite(x.idr)&&x.idr>0);if(!next.length)throw Error('empty');items=next;
 const rows=items.map(x=>{const tr=make('tr'),name=make('th',x.code+'/IDR'),value=make('td',fmt.format(x.idr));
 const change=x.changePct;if(typeof change==='number'&&Number.isFinite(change)){const small=make('small',(change>0?'▲ +':change<0?'▼ ':'• ')+change.toFixed(2)+'%');small.style.cssText='display:block;font-size:.75rem;';small.style.color=change>0?'#b45309':change<0?'#168b70':'inherit';small.title='Perubahan rupiah per unit terhadap '+(x.previousDate||'referensi sebelumnya');value.append(small)}
 tr.append(name,value);return tr});market.replaceChildren(...rows);
 select.replaceChildren(...items.map(x=>{const o=make('option',x.code+'/IDR');o.value=x.code;return o}));if(!items.some(x=>x.code===selected))selected=items[0].code;select.value=selected;renderChart();
 fxStatus.textContent='Tanggal referensi: '+j.date+' · ECB melalui Frankfurter · perubahan dibanding referensi sebelumnya';
 }catch{fxStatus.textContent='Sumber tidak tersedia · data terakhir jika ada';if(!items.length)summary.textContent='Data kurs belum tersedia.';}finally{busy=false;refresh.disabled=false}
 }
 refresh.onclick=()=>void loadFx();void loadFx();
}
