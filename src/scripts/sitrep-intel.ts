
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
 // On-demand weather products: keep original complete images and source logo.
 const product=el<HTMLSelectElement>('satProduct'),img=el<HTMLImageElement>('satImage'),satStatus=el('satStatus');
 const sat:Record<string,string>={ir:'https://inderaja.bmkg.go.id/IMAGE/HIMA/H08_EH_Indonesia.png',natural:'https://inderaja.bmkg.go.id/IMAGE/HIMA/H08_NC_Indonesia.png',water:'https://inderaja.bmkg.go.id/IMAGE/HIMA/H08_WE_Indonesia.png',rain:'https://inderaja.bmkg.go.id/IMAGE/HIMA/H08_RP_Indonesia.png'};
 function loadSat(){const url=sat[product.value];if(!url)return;satStatus.textContent='Memuat citra BMKG…';img.hidden=false;img.onload=()=>{satStatus.textContent='Citra diterima · waktu observasi tercantum pada gambar'};img.onerror=()=>{img.hidden=true;satStatus.textContent='Citra tidak tersedia · buka sumber BMKG'};img.src=url+'?t='+Math.floor(Date.now()/600000);}
 el('satRefresh').onclick=loadSat;product.onchange=loadSat;
 // Official dashboards, loaded only by explicit user interaction. No cross-origin bypass.
 for(const [key,url] of [['radar','https://www.bmkg.go.id/cuaca/radar'],['air','https://www.bmkg.go.id/kualitas-udara/pm25']] as const){
 const holder=el(key+'View'),status=el(key+'Status');el(key+'Load').onclick=()=>{const f=make('iframe');f.title=key==='radar'?'Radar cuaca BMKG':'Kualitas udara BMKG';f.referrerPolicy='no-referrer';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups');f.onload=()=>{status.textContent='Portal dimuat · periksa tampilan; jika kosong buka BMKG'};f.src=url;holder.replaceChildren(f);status.textContent='Memuat portal resmi…';};el(key+'Stop').onclick=()=>{holder.replaceChildren();status.textContent='Portal dihentikan'};
 }
 // Orthographic globe, Natural Earth 1:110m borders; no synthetic incident values.
 const cv=el<HTMLCanvasElement>('globeCanvas'),ctx=cv.getContext('2d'),globeStatus=el('globeStatus');
 if(ctx){
 let lon=118,lat=-2.5,drag=false,px=0,py=0,arcs:number[][][]=[],loaded=false,loading=false;
 const rad=Math.PI/180;
 const project=(x:number,y:number)=>{const p=y*rad,l=(x-lon)*rad,b=lat*rad;const cos=Math.cos(p),z=Math.sin(b)*Math.sin(p)+Math.cos(b)*cos*Math.cos(l);return [cv.width/2+radius()*cos*Math.sin(l),cv.height/2-radius()*(Math.cos(b)*Math.sin(p)-Math.sin(b)*cos*Math.cos(l)),z]};
 const radius=()=>Math.min(cv.width,cv.height)*.45;
 function line(points:number[][],color:string){ctx!.beginPath();let started=false;for(const [x,y] of points){const [u,v,z]=project(x,y);if(z>=0){if(!started)ctx!.moveTo(u,v);else ctx!.lineTo(u,v);started=true}else started=false;}ctx!.strokeStyle=color;ctx!.stroke();}
 let incidents:any[]=[];try{incidents=JSON.parse(el('sitrep-config').textContent||'{}').insiden||[]}catch{}
 function draw(){const c=ctx!,w=cv.width,h=cv.height,r=radius();c.clearRect(0,0,w,h);const g=c.createRadialGradient(w*.39,h*.35,r*.04,w/2,h/2,r);g.addColorStop(0,'#214b70');g.addColorStop(1,'#07162a');c.beginPath();c.arc(w/2,h/2,r,0,Math.PI*2);c.fillStyle=g;c.fill();c.lineWidth=1;c.strokeStyle='#6487a2';c.stroke();
 for(let y=-60;y<=60;y+=30)line(Array.from({length:181},(_,i)=>[-180+i*2,y]),'#31546b');for(let x=-180;x<180;x+=30)line(Array.from({length:91},(_,i)=>[x,-90+i*2]),'#31546b');for(const arc of arcs)line(arc,'#9ab6c9');
 for(const v of incidents.slice(0,100)){if(!Number.isFinite(v.lng)||!Number.isFinite(v.lat))continue;const [x,y,z]=project(v.lng,v.lat);if(z<0)continue;c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fillStyle='#f5b942';c.fill();}
 }
 function resize(){const w=Math.max(300,Math.min(1000,cv.clientWidth||600));cv.width=w;cv.height=Math.round(w*.70);draw();}
 async function loadGlobe(){if(loading||loaded)return;loading=true;globeStatus.textContent='Memuat batas geografis…';try{const r=await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json',{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP');const j=await r.json(),{scale,translate}=j.transform;if(!Array.isArray(j.arcs))throw Error('invalid');arcs=j.arcs.map((a:number[][])=>{let x=0,y=0;return a.map(([dx,dy])=>{x+=dx;y+=dy;return [x*scale[0]+translate[0],y*scale[1]+translate[1]]})});loaded=true;globeStatus.textContent='Natural Earth · titik catatan insiden awal · '+incidents.length+' catatan';draw()}catch{globeStatus.textContent='Batas geografis belum tersedia · grid dan titik insiden saja'}finally{loading=false}}
 cv.addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY;cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(!drag)return;lon=(lon-(e.clientX-px)*.5+540)%360-180;lat=Math.max(-85,Math.min(85,lat+(e.clientY-py)*.5));px=e.clientX;py=e.clientY;draw()});for(const event of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(event,()=>drag=false);
 el('globeReset').onclick=()=>{lon=118;lat=-2.5;draw();void loadGlobe()};el('globeLeft').onclick=()=>{lon-=25;draw()};el('globeRight').onclick=()=>{lon+=25;draw()};el('globeUp').onclick=()=>{lat=Math.min(85,lat+20);draw()};el('globeDown').onclick=()=>{lat=Math.max(-85,lat-20);draw()};el('globeFull').onclick=()=>{void el('globePanel').requestFullscreen?.().catch(()=>{globeStatus.textContent='Fullscreen tidak tersedia'})};
 new ResizeObserver(resize).observe(cv.parentElement!);resize();void loadGlobe();
 }
}
