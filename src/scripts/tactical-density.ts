import type * as L from 'leaflet';
import type {GlobeLayer} from './unified-globe';
import {validPoint} from './tactical-disaster.mjs';

export class TacticalDensity{
 private cv=document.createElement('canvas');
 private ctx=this.cv.getContext('2d');
 private sprites=new Map<string,HTMLCanvasElement>();
 private active=new Set<GlobeLayer>();
 private heat=false;private moving=false;private frame=0;
 constructor(private map:L.Map){
  this.cv.className='tactical-density';this.cv.setAttribute('aria-hidden','true');const pane=map.createPane('tacticalDensity');pane.style.zIndex='350';pane.style.pointerEvents='none';pane.append(this.cv);
  map.on('movestart zoomstart',this.pause);map.on('moveend zoomend resize',this.resume);
 }
 private pause=()=>{this.moving=true;cancelAnimationFrame(this.frame);this.frame=0;this.cv.hidden=true};
 private resume=()=>{this.moving=false;this.refresh()};
 setLayers(active:Set<GlobeLayer>){this.active=new Set(active);this.refresh()}
 setHeat(on:boolean){this.heat=on;this.refresh()}
 private sprite(kind:'fire'|'heat'|'quake',color:string){
  const key=kind+':'+color;let cv=this.sprites.get(key);if(cv)return cv;
  cv=document.createElement('canvas');cv.width=cv.height=96;const c=cv.getContext('2d')!;const g=c.createRadialGradient(48,48,0,48,48,48);
  if(kind==='heat'){g.addColorStop(0,'rgba(244,68,46,.34)');g.addColorStop(.45,'rgba(215,39,44,.19)');g.addColorStop(1,'rgba(215,39,44,0)')}
  else if(kind==='quake'){g.addColorStop(0,'rgba(255,89,85,.30)');g.addColorStop(.5,'rgba(255,89,85,.10)');g.addColorStop(1,'rgba(255,89,85,0)')}
  else{g.addColorStop(0,'rgba(255,212,128,.88)');g.addColorStop(.24,color);g.addColorStop(.55,'rgba(255,105,25,.22)');g.addColorStop(1,'rgba(255,105,25,0)')}
  c.fillStyle=g;c.fillRect(0,0,96,96);this.sprites.set(key,cv);return cv;
 }
 refresh(){if(this.frame||this.moving)return;this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw()})}
 private draw(){
  if(this.moving||!this.ctx)return;
  const s=this.map.getSize(),w=s.x,h=s.y;if(w<1||h<1)return;
  const origin=this.map.containerPointToLayerPoint([0,0]);this.cv.style.left=origin.x+'px';this.cv.style.top=origin.y+'px';this.cv.width=w;this.cv.height=h;this.cv.style.width=w+'px';this.cv.style.height=h+'px';this.cv.hidden=false;const c=this.ctx;c.clearRect(0,0,w,h);
  // Draw only visible source points; these are pixel symbols, not geographic impact radii.
  for(const layer of this.active){
   const kind=layer.key==='insiden'&&this.heat?'heat':layer.key==='hotspot'||layer.key==='sipongi'?'fire':layer.key==='gempa'?'quake':null;
   if(!kind)continue;
   for(const m of layer.markers){
    if(!validPoint(m.point))continue;const p=this.map.latLngToContainerPoint(m.point);
    const size=kind==='heat'?78:kind==='quake'?Math.max(28,m.style.radius*4):m.style.fillColor==='#f04438'||m.style.fillColor==='#dc2626'?36:28;
    if(p.x < -size||p.y < -size||p.x>w+size||p.y>h+size)continue;
    const color=kind==='fire'?(size===36?'rgba(255,65,23,.8)':'rgba(255,139,30,.7)'):'';
    c.drawImage(this.sprite(kind,color),p.x-size/2,p.y-size/2,size,size);
   }
  }
 }
 destroy(){cancelAnimationFrame(this.frame);this.map.off('movestart zoomstart',this.pause);this.map.off('moveend zoomend resize',this.resume);this.cv.remove();this.sprites.clear();this.active.clear()}
}
