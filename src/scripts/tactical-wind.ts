import type * as L from 'leaflet';
import {sampleWind,validWind} from './wind-field.mjs';
type Particle={x:number,y:number,age:number};
let memory:any=null,failedUntil=0;
export class TacticalWind {
 private cv=document.createElement('canvas');
 private ctx=this.cv.getContext('2d')!;
 private media=matchMedia('(prefers-reduced-motion: reduce)');
 private frame=0;private last=0;private active=false;private moving=false;private data:any=null;private particles:Particle[]=[];private request?:AbortController;
 private refreshTimer=0;
 private status=document.getElementById('windStatus')!;
 private pointer=document.getElementById('windPointer')!;
 constructor(private map:L.Map,root:HTMLElement){
  this.cv.className='tactical-wind';this.cv.setAttribute('aria-hidden','true');this.cv.hidden=true;root.append(this.cv);
  map.on('movestart zoomstart',this.pause);map.on('moveend zoomend resize',this.resume);
  map.on('mousemove',this.inspect);map.on('mouseout',this.leave);
  document.addEventListener('visibilitychange',this.visibility);this.media.addEventListener('change',this.resume);
  this.refreshTimer=window.setInterval(()=>{if(this.active&&!document.hidden)void this.refresh()},600000);
 }
 private clear=()=>{cancelAnimationFrame(this.frame);this.frame=0;this.ctx.clearRect(0,0,this.cv.width,this.cv.height);this.particles=[]}
 private pause=()=>{this.moving=true;this.clear()}
 private resume=()=>{this.moving=false;this.clear();if(!this.active||!this.data||document.hidden)return;if(!validWind(this.data)){this.status.textContent='Model angin kedaluwarsa · menunggu pembaruan';return}this.resize();if(this.media.matches)this.arrows();else{this.last=0;this.frame=requestAnimationFrame(this.draw)}}
 private visibility=()=>{if(document.hidden)this.clear();else if(!this.moving){this.resume();if(this.active)void this.refresh()}}
 private resize(){const s=this.map.getSize();this.cv.width=Math.max(1,s.x);this.cv.height=Math.max(1,s.y)}
 private inspect=(e:L.LeafletMouseEvent)=>{if(!this.active||!this.data||!validWind(this.data))return;const v=sampleWind(this.data,e.latlng.lat,e.latlng.lng);if(!v){this.pointer.textContent='Di luar grid model / data kosong';return}const speed=Math.hypot(...v);const from=(Math.atan2(-v[0],-v[1])*180/Math.PI+360)%360;this.pointer.textContent='Angin '+speed.toFixed(1)+' km/jam · '+(speed<.1?'tenang':Math.round(from)+'° dari utara')+' · interpolasi model'}
 private leave=()=>{this.pointer.textContent='Arahkan kursor ke peta untuk estimasi angin'}
 async enable(on:boolean){
  if(!on){this.active=false;this.data=null;this.request?.abort();this.request=undefined;this.cv.hidden=true;this.clear();this.status.textContent='Angin tidak dipilih';this.leave();return}
  if(this.active)return;
  this.active=true;this.cv.hidden=false;return this.refresh();
 }
 async refresh(){
  if(!this.active||document.hidden||this.request)return;
  if(validWind(this.data)&&Date.now()-this.data.fetchedAt<3600000)return;
  this.status.textContent='Memuat model angin 10 m…';
  if(!validWind(memory)&&Date.now()<failedUntil){this.status.textContent='Sumber angin dalam jeda percobaan ulang';return}
  const controller=new AbortController();this.request=controller;
  try{
   if(!validWind(memory)||Date.now()-memory.fetchedAt>3600000){
    const response=await fetch('/api/environment-monitor?kind=wind',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])});
    if(!response.ok)throw Error('Wind source unavailable');
    const j=await response.json();if(!validWind(j))throw Error('Invalid wind grid');memory=j;
   }
   if(controller.signal.aborted||!this.active)return;
   this.data=memory;this.status.textContent='Open-Meteo · model 10 m · '+new Date(memory.validAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB · grid 4° · '+memory.coverage+'/78 titik · animasi ilustratif';
   this.resume();
  }catch{if(!controller.signal.aborted&&this.active){failedUntil=Date.now()+900000;this.status.textContent='Data angin belum tersedia · tidak ada animasi sintetis';this.data=null;this.clear()}}
  finally{if(this.request===controller)this.request=undefined}
 }
 private vector(x:number,y:number){
  const p=this.map.containerPointToLatLng([x,y]);const v=sampleWind(this.data,p.lat,p.lng);if(!v)return null;
  // Orient by geographic velocity; animation speed is deliberately illustrative.
  const dx=v[0]/Math.max(.2,Math.cos(p.lat*Math.PI/180)),dy=-v[1],speed=Math.hypot(dx,dy);
  if(speed<.2)return null;const n=Math.min(3.2,.25+speed*.085);
  return [dx/speed*n,dy/speed*n];
 }
 private spawn():Particle{return {x:Math.random()*this.cv.width,y:Math.random()*this.cv.height,age:Math.random()*60}}
 private arrows(){
  for(let y=24;y<this.cv.height;y+=48)for(let x=24;x<this.cv.width;x+=48){const v=this.vector(x,y);if(!v)continue;const a=Math.atan2(v[1],v[0]),n=9;this.ctx.beginPath();this.ctx.moveTo(x-Math.cos(a)*n,y-Math.sin(a)*n);this.ctx.lineTo(x+Math.cos(a)*n,y+Math.sin(a)*n);for(const d of [-.65,.65]){this.ctx.moveTo(x+Math.cos(a)*n,y+Math.sin(a)*n);this.ctx.lineTo(x+Math.cos(a)*n-Math.cos(a+d)*5,y+Math.sin(a)*n-Math.sin(a+d)*5)}this.ctx.strokeStyle='#d0eff0b0';this.ctx.lineWidth=1;this.ctx.stroke()}
 }
 private draw=(t:number)=>{
  this.frame=0;if(!this.active||this.moving||document.hidden)return;
  if(!validWind(this.data)){this.clear();this.status.textContent='Data angin kedaluwarsa · aktifkan ulang layer untuk memuat model';return}
  if(t-this.last>=33){this.last=t;const c=this.ctx,w=this.cv.width,h=this.cv.height;
   c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.16)';c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over';
   const count=Math.min(650,Math.max(80,Math.floor(w*h/1050)));while(this.particles.length<count)this.particles.push(this.spawn());
   c.beginPath();for(let i=0;i<this.particles.length;i++){const p=this.particles[i],v=this.vector(p.x,p.y);if(!v||p.age++>95||p.x<0||p.y<0||p.x>w||p.y>h){this.particles[i]=this.spawn();continue}c.moveTo(p.x,p.y);p.x+=v[0];p.y+=v[1];c.lineTo(p.x,p.y)}
   c.strokeStyle='rgba(205,237,240,.65)';c.lineWidth=1;c.stroke();
  }
  this.frame=requestAnimationFrame(this.draw);
 }
 destroy(){clearInterval(this.refreshTimer);void this.enable(false);this.map.off('movestart zoomstart',this.pause);this.map.off('moveend zoomend resize',this.resume);this.map.off('mousemove',this.inspect);this.map.off('mouseout',this.leave);document.removeEventListener('visibilitychange',this.visibility);this.media.removeEventListener('change',this.resume);this.cv.remove()}
}
