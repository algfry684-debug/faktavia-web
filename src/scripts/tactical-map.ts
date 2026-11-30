import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './tactical-map.css';
import { TacticalWind } from './tactical-wind';
import type {GlobeLayer,GlobeMarker} from './unified-globe';

type Point=[number,number];
const OSM='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const credit='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';
const nasaCredit='<a href="https://www.earthdata.nasa.gov/data/tools/gibs" target="_blank" rel="noopener noreferrer">NASA EOSDIS GIBS</a> · MODIS daily imagery';
export class TacticalMap {
 private map:L.Map;
 private layers=new Map<GlobeLayer,{group:L.LayerGroup,revision:number}>();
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
  this.map.on('moveend',()=>{const c=this.map.getCenter();this.onMove([c.lat,c.lng],this.map.getZoom())});
  this.wind=new TacticalWind(this.map,root);
  this.onStatus('Peta 2D · geser atau gunakan tombol zoom');
 }
 get center():Point {const c=this.map.getCenter();return [c.lat,c.lng]}
 get zoom(){return this.map.getZoom()}
 setView(p:Point,z:number){this.map.setView(p,Math.max(3,Math.min(18,z)))}
 zoomBy(n:number){this.map.setZoom(this.map.getZoom()+n)}
 fitPoints(points:Point[]){if(points.length===1){this.setView(points[0],11);return}if(points.length)this.map.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:12})}
 resize(){this.map.invalidateSize({pan:false,debounceMoveend:true})}
 sync(active:Set<GlobeLayer>){
  for(const [source,entry] of this.layers)if(!active.has(source)){entry.group.remove();this.layers.delete(source)}
  for(const source of active){
   const old=this.layers.get(source);if(old?.revision===source.revision)continue;
   const group=old?.group??L.layerGroup().addTo(this.map);group.clearLayers();
   for(const marker of source.markers){
    const [lat,lon]=marker.point;if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
    const hot=source.key==='hotspot'||source.key==='sipongi',quake=source.key==='gempa',color=marker.style.fillColor||marker.style.color||'#eebd54';
    if(hot||quake){L.circleMarker([lat,lon],{renderer:this.canvas,radius:hot?11:Math.max(10,marker.style.radius+7),stroke:false,fillColor:color,fillOpacity:hot?.13:.10,interactive:false}).addTo(group);}
    const dot=L.circleMarker([lat,lon],{renderer:this.canvas,radius:hot?4:Math.max(4,Math.min(12,marker.style.radius)),color:marker.style.color||'#eee',weight:marker.style.weight===0?0:1.2,fillColor:color,fillOpacity:marker.style.fillOpacity??.9}).addTo(group);
    if(marker.popup)dot.bindPopup(()=>marker.popup!.cloneNode(true) as HTMLElement,{maxWidth:330});
   }
   this.layers.set(source,{group,revision:source.revision});
  }
 }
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
 destroy(){this.wind.destroy();this.map.remove();this.layers.clear();this.satellite=null}
}
