import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './tactical-map.css';
import { TacticalWind } from './tactical-wind';
import { TacticalDensity } from './tactical-density';
import {clusterIncidents,validPoint} from './tactical-disaster.mjs';
import type {GlobeLayer,GlobeMarker} from './unified-globe';

type Point=[number,number];
const OSM='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const credit='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';
const nasaCredit='<a href="https://www.earthdata.nasa.gov/data/tools/gibs" target="_blank" rel="noopener noreferrer">NASA EOSDIS GIBS</a> · MODIS daily imagery';
export class TacticalMap {
 private map:L.Map;
 private layers=new Map<GlobeLayer,{group:L.LayerGroup,revision:number,zoom:number}>();
 private activeLayers=new Set<GlobeLayer>();private density:TacticalDensity;private clusterOn=true;private heatOn=false;
 private street:L.TileLayer;
 private satellite:L.TileLayer|null=null;
 private satelliteKey='';
 private canvas=L.canvas({padding:.2});
 private status:HTMLElement;
 private errors=0;
 private wind:TacticalWind;
 constructor(root:HTMLElement,point:Point,zoom:number,private onMove:(point:Point,zoom:number)=>void,private onStatus:(s:string)=>void){
  this.status=document.getElementById('tacticalTileStatus')!;
  this.map=L.map(root,{zoomControl:false,attributionControl:true,preferCanvas:true,minZoom:3,maxZoom:18,worldCopyJump:true,scrollWheelZoom:false,zoomSnap:1}).setView(point,zoom);
  this.map.attributionControl?.setPrefix('Leaflet');
  this.map.createPane('tacticalSatellite');
  const pane=this.map.getPane('tacticalSatellite')!;pane.style.zIndex='250';pane.style.pointerEvents='none';
  this.street=L.tileLayer(OSM,{maxZoom:18,attribution:credit,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false,className:'tactical-street-tiles'}).addTo(this.map);
  this.street.on('tileerror',()=>{this.status.textContent='Peta dasar sebagian gagal dimuat · titik tetap tersedia'});
  this.street.on('load',()=>{if(!this.satellite)this.status.textContent='Peta dasar · OpenStreetMap'});
  this.map.on('moveend',()=>{const c=this.map.getCenter().wrap();this.onMove([c.lat,c.lng],this.map.getZoom());this.updateViewport()});
  this.density=new TacticalDensity(this.map);
  this.wind=new TacticalWind(this.map,root);
  this.map.on('zoomend',()=>this.sync(this.activeLayers));
  this.updateViewport();this.onStatus('Peta 2D · geser atau gunakan tombol zoom');
 }
 private updateViewport(){const c=this.map.getCenter().wrap(),e=document.getElementById('tacticalViewport');if(e)e.textContent=Math.abs(c.lat).toFixed(2)+'° '+(c.lat<0?'LS':'LU')+' · '+Math.abs(c.lng).toFixed(2)+'° '+(c.lng<0?'BB':'BT')+' · Z'+this.map.getZoom()}
 get center():Point {const c=this.map.getCenter().wrap();return [c.lat,c.lng]}
 get zoom(){return this.map.getZoom()}
 setView(p:Point,z:number){this.map.setView(p,Math.max(3,Math.min(18,z)))}
 zoomBy(n:number){this.map.setZoom(this.map.getZoom()+n)}
 fitPoints(points:Point[]){if(points.length===1){this.setView(points[0],11);return}if(points.length)this.map.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:12})}
 resize(){this.map.invalidateSize({pan:false,debounceMoveend:true})}
 sync(active:Set<GlobeLayer>){
  this.activeLayers=new Set(active);this.density.setLayers(active);
  const zoom=this.map.getZoom();let total=0,clusters=0;
  for(const [source,entry] of this.layers)if(!active.has(source)){entry.group.remove();this.layers.delete(source)}
  for(const source of active){
   const incident=source.key==='insiden',canCluster=incident&&this.clusterOn&&zoom<=9;
   const zKey=incident?(canCluster?zoom:-1):source.key==='airport'?Number(zoom>=6):-1;
   const old=this.layers.get(source);
   const markers=source.markers.filter(m=>validPoint(m.point));
   total+=markers.length;
   const groups=canCluster?clusterIncidents(markers,p=>this.map.project(p,zoom)):markers.map(m=>({point:m.point,members:[m]}));
   clusters+=groups.filter(g=>g.members.length>1).length;
   if(old?.revision===source.revision&&old.zoom===zKey)continue;
   const group=old?.group??L.layerGroup().addTo(this.map);group.clearLayers();
   for(const bucket of groups){
    if(bucket.members.length>1){
     const label=document.createElement('span');label.textContent=String(bucket.members.length);label.className='tactical-cluster-count';
     const icon=L.divIcon({className:'tactical-cluster',html:label,iconSize:[34,34],iconAnchor:[17,17]});
     const pin=L.marker(bucket.point as Point,{icon,title:bucket.members.length+' catatan insiden',keyboard:true}).addTo(group);
     pin.bindPopup(()=>{
      const panel=document.createElement('div'),title=document.createElement('strong');title.textContent=bucket.members.length+' catatan insiden pada cluster';panel.append(title);
      const list=document.createElement('ul');list.className='tactical-cluster-list';
      for(const item of bucket.members.slice(0,12)){const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=item.popup?.querySelector('strong')?.textContent||'Catatan insiden';b.onclick=()=>{this.setView(item.point,Math.max(11,zoom+2));this.show(item)};li.append(b);list.append(li)}
      panel.append(list);if(bucket.members.length>12){const more=document.createElement('p');more.textContent='+'+(bucket.members.length-12)+' catatan lainnya';panel.append(more)}
      const go=document.createElement('button');go.type='button';go.className='tactical-cluster-zoom';go.textContent='Perbesar wilayah';go.onclick=()=>{this.map.closePopup();this.map.fitBounds(L.latLngBounds(bucket.members.map(m=>m.point)),{padding:[35,35],maxZoom:12});if(this.map.getZoom()<=zoom)this.zoomBy(2)};panel.append(go);return panel;
     },{maxWidth:330});
     continue;
    }
    const marker=bucket.members[0];
    if(['airport','port','camera'].includes(source.key)){
     const label=document.createElement('span');label.textContent=source.key==='airport'?'✈':source.key==='port'?'⚓':'▣';label.className='transport-icon-'+source.key;
     const name=marker.popup?.querySelector('strong')?.textContent||'Referensi transportasi';
     const pin=L.marker(marker.point,{icon:L.divIcon({className:'tactical-transport-icon',html:label,iconSize:[26,26],iconAnchor:[13,13]}),title:name,alt:name,keyboard:true}).addTo(group);
     if(marker.popup)pin.bindPopup(()=>marker.popup!.cloneNode(true) as HTMLElement,{maxWidth:330});
     if(source.key==='airport'){const code=name.split(' · ')[0];const tip=document.createElement('span');tip.textContent=code;pin.bindTooltip(tip,{direction:'right',offset:[12,0],className:'tactical-airport-label',permanent:zoom>=6})}
     continue;
    }
    const hot=source.key==='hotspot'||source.key==='sipongi',quake=source.key==='gempa',color=marker.style.fillColor||marker.style.color||'#eebd54';
    if(quake){for(const r of [marker.style.radius+6,marker.style.radius+13])L.circleMarker(marker.point,{renderer:this.canvas,radius:r,color:'#ff8375',weight:1,opacity:r>marker.style.radius+10?.4:.7,fill:false,interactive:false}).addTo(group)}
    const dot=L.circleMarker(marker.point,{renderer:this.canvas,radius:hot?3.2:Math.max(4,Math.min(12,marker.style.radius)),color:hot?'#ffd28a':marker.style.color||'#eee',weight:hot?.7:marker.style.weight===0?0:1.2,fillColor:hot?'#ffad43':color,fillOpacity:hot?.94:marker.style.fillOpacity??.9}).addTo(group);
    if(marker.popup)dot.bindPopup(()=>marker.popup!.cloneNode(true) as HTMLElement,{maxWidth:330});
   }
   this.layers.set(source,{group,revision:source.revision,zoom:zKey});
  }
  const note=document.getElementById('tacticalDisasterStatus');if(note)note.textContent=total+' titik dari layer aktif · '+clusters+' cluster insiden'+(this.heatOn?' · heatmap catatan insiden aktif':'')+' · jumlah titik bukan jumlah kejadian unik';
 }
 setDisaster(cluster:boolean,heat:boolean){this.clusterOn=cluster;this.heatOn=heat;this.density.setHeat(heat);this.sync(this.activeLayers)}
 show(marker:GlobeMarker){if(marker.popup)L.popup({maxWidth:330}).setLatLng(marker.point).setContent(marker.popup.cloneNode(true) as HTMLElement).openOn(this.map)}
 close(){this.map.closePopup()}
 setSatellite(enabled:boolean,date:string,product:string,opacity:number){
  const valid=enabled&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&['terra','aqua'].includes(product);
  const key=valid?product+':'+date:'';
  if(key===this.satelliteKey){this.satellite?.setOpacity(opacity);return}
  if(this.satellite){this.satellite.remove();this.satellite=null}
  this.satelliteKey=key;this.errors=0;
  if(!valid){this.status.textContent='Peta dasar · OpenStreetMap';return}
  const instrument=product==='aqua'?'Aqua':'Terra';
  const url='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_'+instrument+'_CorrectedReflectance_TrueColor/default/'+date+'/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg';
  const layer=L.tileLayer(url,{pane:'tacticalSatellite',maxNativeZoom:9,maxZoom:18,opacity,attribution:nasaCredit,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false});
  this.satellite=layer;this.status.textContent='Memuat komposit harian NASA GIBS · '+date+' UTC';
  layer.on('tileerror',()=>{if(this.satellite===layer){this.errors++;this.status.textContent='Citra sebagian tidak tersedia · peta dasar tetap tampil'}});
  layer.on('load',()=>{if(this.satellite===layer&&!this.errors)this.status.textContent='NASA GIBS · '+date+' UTC · komposit harian, bukan citra live'});
  layer.addTo(this.map);
 }
 setWind(on:boolean){void this.wind.enable(on)}
 refreshWind(){return this.wind.refresh()}
 destroy(){this.wind.destroy();this.density.destroy();this.map.remove();this.layers.clear();this.satellite=null}
}
