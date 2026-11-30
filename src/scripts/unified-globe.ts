// One shared layer model for detail map and orthographic globe.
import { TacticalMap } from './tactical-map';
type Point=[number,number];
type MarkerStyle={radius:number;color?:string;fillColor?:string;fillOpacity?:number;weight?:number};
type Raster={data:ImageData;kind:'geo'|'mercator'};
type RegionalRaster={data:ImageData;bbox:number[]};
export class GlobeMarker{
 constructor(public point:Point,public style:MarkerStyle){}
 popup:HTMLElement|null=null;layer:GlobeLayer|null=null;
 bindPopup(p:HTMLElement){this.popup=p;return this}
 addTo(layer:GlobeLayer){layer.add(this);return this}
 openPopup(){this.layer?.owner?.show(this)}
}
export class GlobeLayer{
 markers:GlobeMarker[]=[];owner:SituationGlobe|null=null;revision=0;
 constructor(public key:string){}
 add(m:GlobeMarker){m.layer=this;this.markers.push(m);this.revision++;this.owner?.schedule()}
 clearLayers(){this.markers=[];this.revision++;this.owner?.schedule()}
 addTo(g:SituationGlobe){g.addLayer(this);return this}
}
const rad=Math.PI/180;
export class SituationGlobe{
 lon=118;lat=-2.5;zoom=1;layers=new Set<GlobeLayer>();arcs:number[][][]=[];raster:Raster|null=null;opacity=.75;grid=true;boundaries=true;regional:RegionalRaster|null=null;onViewChange?:()=>void;private viewKey='';
 mode:'2d'|'3d'='3d';tactical:TacticalMap|null=null;private detailZoom=5;private bordersRequested=false;private sat2d={enabled:false,date:'',product:'terra'};
 cv:HTMLCanvasElement;ctx:CanvasRenderingContext2D;detail:HTMLElement;status:HTMLElement;queued=false;hits:{x:number;y:number;r:number;m:GlobeMarker}[]=[];textureCanvas=document.createElement('canvas');
 constructor(public root:HTMLElement){
 this.cv=document.getElementById('unifiedCanvas') as HTMLCanvasElement;this.ctx=this.cv.getContext('2d')!;this.detail=document.getElementById('globeDetail')!;this.status=document.getElementById('globeSourceStatus')!;
 let drag=false,moved=false,x=0,y=0;
 this.cv.addEventListener('pointerdown',e=>{drag=true;moved=false;x=e.clientX;y=e.clientY;this.cv.setPointerCapture(e.pointerId)});
 this.cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-x,dy=e.clientY-y;if(Math.abs(dx)+Math.abs(dy)>2)moved=true;this.lon=(this.lon-dx*.48/this.zoom+540)%360-180;this.lat=Math.max(-85,Math.min(85,this.lat+dy*.48/this.zoom));x=e.clientX;y=e.clientY;this.schedule()});
 this.cv.addEventListener('pointerup',e=>{drag=false;if(moved)return;const b=this.cv.getBoundingClientRect(),px=(e.clientX-b.left)*this.cv.width/b.width,py=(e.clientY-b.top)*this.cv.height/b.height;const hit=this.hits.filter(h=>Math.hypot(h.x-px,h.y-py)<=h.r+7).sort((a,b)=>Math.hypot(a.x-px,a.y-py)-Math.hypot(b.x-px,b.y-py))[0];if(hit)this.show(hit.m)});
 for(const name of ['pointercancel','lostpointercapture'])this.cv.addEventListener(name,()=>drag=false);
 this.cv.addEventListener('keydown',e=>{const step=12/this.zoom;if(e.key==='ArrowLeft')this.lon-=step;else if(e.key==='ArrowRight')this.lon+=step;else if(e.key==='ArrowUp')this.lat=Math.min(85,this.lat+step);else if(e.key==='ArrowDown')this.lat=Math.max(-85,this.lat-step);else return;e.preventDefault();this.schedule()});
 this.cv.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();this.changeZoom(e.deltaY<0?1.15:1/1.15)},{passive:false});
 if('ResizeObserver' in window)new ResizeObserver(()=>this.invalidateSize()).observe(root);this.invalidateSize();
 }
 setMode(mode:'2d'|'3d'){
 if(this.mode===mode)return;
 const target=document.getElementById('tacticalMap')!,note=document.getElementById('tacticalTileStatus')!;
 if(mode==='2d'){
   this.mode='2d';target.hidden=false;note.hidden=false;this.cv.hidden=true;this.detail.hidden=true;
   try{this.tactical=new TacticalMap(target,[this.lat,this.lon],this.detailZoom,(point,z)=>{this.lat=point[0];this.lon=point[1];this.detailZoom=z;this.zoom=z>=10?3.5:z>=8?2:1},msg=>this.status.textContent=msg);}
   catch{this.mode='3d';target.hidden=true;note.hidden=true;this.cv.hidden=false;this.status.textContent='Peta 2D gagal dimulai · globe tersedia';}
 }else{if(this.tactical){const p=this.tactical.center;this.lat=p[0];this.lon=p[1];this.detailZoom=this.tactical.zoom;this.tactical.destroy();this.tactical=null}this.mode='3d';target.hidden=true;note.hidden=true;this.cv.hidden=false;this.status.textContent=this.arcs.length?'Batas geografis Natural Earth tersedia':'Memuat batas geografis…'}
 if(this.mode==='3d'&&!this.bordersRequested){this.bordersRequested=true;void this.loadBorders()}
 this.invalidateSize();this.schedule();
 }
 setMapSatellite(enabled:boolean,date:string,product:string){this.sat2d={enabled,date,product};this.schedule()}
 async loadBorders(){try{const r=await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json',{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const j=await r.json();const {scale,translate}=j.transform;this.arcs=j.arcs.map((a:number[][])=>{let x=0,y=0;return a.map(([dx,dy])=>{x+=dx;y+=dy;return[x*scale[0]+translate[0],y*scale[1]+translate[1]]})});if(this.mode==='3d')this.status.textContent='Batas geografis Natural Earth tersedia';this.schedule()}catch{if(this.mode==='3d')this.status.textContent='Batas geografis gagal dimuat · grid dan titik data tetap tersedia'}}
 addLayer(layer:GlobeLayer){layer.owner=this;this.layers.add(layer);this.schedule()}
 removeLayer(layer:GlobeLayer){this.layers.delete(layer);this.schedule()}
 setView([lat,lon]:Point,z=5){if(!Number.isFinite(lat)||!Number.isFinite(lon))return;this.lat=Math.max(-85,Math.min(85,lat));this.lon=lon;this.detailZoom=z;this.zoom=z>=10?3.5:z>=8?2:1;if(this.tactical)this.tactical.setView([this.lat,lon],z);this.schedule()}
 flyTo(p:Point,z=5,_opts?:unknown){this.setView(p,z)}
 fitPoints(points:Point[]){const valid=points.filter(p=>p.every(Number.isFinite));if(!valid.length)return;if(this.tactical){this.tactical.fitPoints(valid);return}const min=Math.min(...valid.map(p=>p[0])),max=Math.max(...valid.map(p=>p[0]));const a=Math.min(...valid.map(p=>p[1])),b=Math.max(...valid.map(p=>p[1]));this.setView([(min+max)/2,(a+b)/2],Math.max(max-min,b-a)<15?9:5)}
 changeZoom(f:number){if(this.tactical){this.tactical.zoomBy(f>1?1:-1);return}this.zoom=Math.max(1,Math.min(4,this.zoom*f));this.detailZoom=Math.round(5+Math.log2(this.zoom)*3);this.schedule()}
 invalidateSize(){if(this.tactical){this.tactical.resize();this.schedule();return}const w=Math.max(280,Math.min(1200,this.root.clientWidth||600));const height=Math.max(320,Math.min(740,Math.round(w*.70)));if(this.cv.width!==w||this.cv.height!==height){this.cv.width=w;this.cv.height=height;}this.schedule()}
 schedule(){if(this.queued)return;this.queued=true;requestAnimationFrame(()=>{this.queued=false;if(this.tactical){this.tactical.sync(this.layers);this.tactical.setSatellite(this.sat2d.enabled,this.sat2d.date,this.sat2d.product,this.opacity);return}this.draw();const view=document.getElementById('tacticalViewport');if(view)view.textContent=Math.abs(this.lat).toFixed(2)+'° '+(this.lat<0?'LS':'LU')+' · '+Math.abs(((this.lon+180)%360+360)%360-180).toFixed(2)+'° '+((((this.lon+180)%360+360)%360-180)<0?'BB':'BT')+' · '+this.zoom.toFixed(1)+'×';const key=[this.lon,this.lat,this.zoom].map(n=>n.toFixed(2)).join(',');if(key!==this.viewKey){this.viewKey=key;this.onViewChange?.()}})}
 show(m:GlobeMarker){if(this.tactical){this.tactical.show(m);return}if(m.popup){this.detail.replaceChildren(m.popup.cloneNode(true));this.detail.hidden=false}}
 project(lon:number,lat:number){const p=lat*rad,l=(lon-this.lon)*rad,b=this.lat*rad;const cos=Math.cos(p),r=this.radius();return [this.cv.width/2+r*cos*Math.sin(l),this.cv.height/2-r*(Math.cos(b)*Math.sin(p)-Math.sin(b)*cos*Math.cos(l)),Math.sin(b)*Math.sin(p)+Math.cos(b)*cos*Math.cos(l)]}
 radius(){return Math.min(this.cv.width,this.cv.height)*.46*this.zoom}
 line(points:number[][],color:string){let start=false;this.ctx.beginPath();for(const [x,y] of points){const[u,v,z]=this.project(x,y);if(z>=0){if(start)this.ctx.lineTo(u,v);else this.ctx.moveTo(u,v);start=true}else start=false}this.ctx.strokeStyle=color;this.ctx.stroke()}
 setRaster(data:ImageData|null,kind:'geo'|'mercator'='geo'){this.raster=data?{data,kind}:null;this.regional=null;this.schedule()}
 setRegional(data:ImageData|null,bbox:number[]=[]){this.regional=data?{data,bbox}:null;this.schedule()}
 drawRaster(){if(!this.raster)return;const {data:src,kind}=this.raster,cv=this.cv,r=this.radius(),w=cv.width,h=cv.height;
 const sw=Math.min(this.zoom>1.5?1000:900,w),sh=Math.round(h*sw/w);this.textureCanvas.width=sw;this.textureCanvas.height=sh;const t=this.textureCanvas.getContext('2d')!,out=t.createImageData(sw,sh),b=this.lat*rad,sb=Math.sin(b),cb=Math.cos(b),lon0=this.lon*rad;
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const xx=(x*w/sw-w/2)/r,yy=-(y*h/sh-h/2)/r,rr=xx*xx+yy*yy;if(rr>1)continue;const zz=Math.sqrt(1-rr),p=Math.asin(Math.max(-1,Math.min(1,yy*cb+zz*sb))),l=lon0+Math.atan2(xx,zz*cb-yy*sb);const u=((l/(2*Math.PI)+.5)%1+1)%1;let v=.5-p/Math.PI;if(kind==='mercator'){if(Math.abs(p)>85.0511*rad)continue;v=.5-Math.log(Math.tan(Math.PI/4+p/2))/(2*Math.PI)}let data=src,uu=u,vv=v;const local=this.regional;const longitude=u*360-180,latitude=p/rad;
 if(local&&kind==='geo'){const [west,south,east,north]=local.bbox;if(longitude>=west&&longitude<east&&latitude>=south&&latitude<=north){data=local.data;uu=(longitude-west)/(east-west);vv=(north-latitude)/(north-south)}}
 const i=(Math.min(data.height-1,Math.max(0,Math.floor(vv*data.height)))*data.width+Math.min(data.width-1,Math.max(0,Math.floor(uu*data.width))))*4,o=(y*sw+x)*4;out.data[o]=data.data[i];out.data[o+1]=data.data[i+1];out.data[o+2]=data.data[i+2];out.data[o+3]=data.data[i+3];}
 t.putImageData(out,0,0);this.ctx.save();this.ctx.globalAlpha=this.opacity;this.ctx.drawImage(this.textureCanvas,0,0,w,h);this.ctx.restore()}
 draw(){const c=this.ctx,w=this.cv.width,h=this.cv.height,r=this.radius();c.clearRect(0,0,w,h);const g=c.createRadialGradient(w/2-r*.3,h/2-r*.3,0,w/2,h/2,r);g.addColorStop(0,'#264f70');g.addColorStop(1,'#091c32');c.beginPath();c.arc(w/2,h/2,r,0,Math.PI*2);c.fillStyle=g;c.fill();c.strokeStyle='#7092ac';c.stroke();this.drawRaster();c.lineWidth=1;
 if(this.grid){for(let y=-60;y<=60;y+=30)this.line(Array.from({length:181},(_,i)=>[-180+i*2,y]),'#41627b');for(let x=-180;x<180;x+=30)this.line(Array.from({length:91},(_,i)=>[x,-90+i*2]),'#41627b')}
 if(this.boundaries)for(const arc of this.arcs)this.line(arc,'#abc4d4');
 this.hits=[];for(const layer of this.layers){for(const m of layer.markers){const [x,y,z]=this.project(m.point[1],m.point[0]);if(z<0||x<0||x>w||y<0||y>h)continue;const radius=Math.max(3,Math.min(13,m.style.radius));c.beginPath();c.arc(x,y,radius,0,2*Math.PI);c.fillStyle=m.style.fillColor||m.style.color||'#f5b942';c.globalAlpha=m.style.fillOpacity??1;c.fill();c.globalAlpha=1;if(m.style.weight!==0){c.strokeStyle=m.style.color||'#fff';c.lineWidth=1.3;c.stroke()}this.hits.push({x,y,r:radius,m})}}
 }
}
