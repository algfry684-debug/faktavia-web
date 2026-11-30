import {SituationGlobe,GlobeLayer,GlobeMarker} from './unified-globe';
import {airports,ports,regionalCameras} from '../data/transport.mjs';
import {controlledLayers,presetState,matchingPreset} from './tactical-presets.mjs';

/* ================= Data & helper ================= */
type Insiden = {
  id: string; title: string; type: string; status: string; severity: string; place: string; province: string;
  lat: number; lng: number; t: number; description: string; sourceName: string; sourceUrl: string; article: string;
};
type Cam = { name: string; type: 'iframe' | 'youtube' | 'hls' | 'image'; url: string; openUrl?: string; note?: string };
type XAcc = { label: string; handle: string; group?: string };
type Tv = { name: string; group: string; channelId?: string; embed?: boolean; hls?: string; officialUrl?: string; provider?: string };

const cfg = JSON.parse(document.getElementById('sitrep-config')!.textContent || '{}') as {
  newsroomUrl?: string; newsroomKey?: string; insiden: Insiden[]; cctv: Cam[]; x: XAcc[]; tv: Tv[];
};
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function safeHref(u: string) {
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; }
}
function link(text: string, href: string) {
  const a = h('a', '', text);
  const s = safeHref(href);
  if (s) { a.href = s; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return a;
}
const tfmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' });
const cfmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' });
const fmt = (t: number) => tfmt.format(t).replace(/\./g, ':') + ' WIB';
const clock = (t = Date.now()) => cfmt.format(t).replace(/\./g, ':');
function rel(t: number | null) {
  if (!t) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return 'baru saja';
  if (s < 3600) return Math.round(s / 60) + ' menit lalu';
  if (s < 86400) return Math.round(s / 3600) + ' jam lalu';
  return Math.round(s / 86400) + ' hari lalu';
}
const health = new Map<string,string>();
function healthSet(name:string,state:string){health.set(name,state);$('srHealth').textContent=[...health].map(([k,v])=>k+': '+v).join(' · ')}
async function getJson(path: string) {
  const name=({'/api/gempa':'Gempa','/api/cuaca':'Cuaca','/api/wire':'Wire','/api/hotspot':'Hotspot','/api/trends':'Tren'} as Record<string,string>)[path]||path; try {
  const r = await fetch(path, { signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.error || 'HTTP ' + r.status), { status: r.status });
  healthSet(name,'OK '+clock(Number(j.fetchedAt)||Date.now())); return j;
  } catch(e){healthSet(name,'tidak tersedia');throw e;}
}
function errorItem(list: HTMLElement, msg: string, retry: () => void) {
  list.replaceChildren();
  const li = h('li', 'state err', msg + ' ');
  const b = h('button', 'retry', 'Coba lagi');
  b.type = 'button';
  b.addEventListener('click', retry);
  li.append(b);
  list.append(li);
}
function every(fn: () => void, ms: number) {
  fn();
  setInterval(() => { if (!document.hidden) fn(); }, ms);
}

/* ================= Jam ================= */
setInterval(() => { $('srClock').textContent = clock(); }, 1000);
$('srClock').textContent = clock();

/* ================= Peta ================= */
const TYPE_COLOR: Record<string, string> = {
  Demo: '#E5484D', Kebakaran: '#F76B15', Banjir: '#0091FF', Gempa: '#8E4EC6', Longsor: '#8E4EC6', 'Bencana Lain': '#8E4EC6',
};
const typeColor = (t: string) => TYPE_COLOR[t] ?? '#687076';
const magClass = (m: number) => (m >= 6 ? 'm4' : m >= 5 ? 'm3' : m >= 4 ? 'm2' : 'm1');
const magColor = (m: number) => (m >= 6 ? '#8A1C14' : m >= 5 ? '#D4441C' : m >= 4 ? '#D9961A' : '#3E8E5C');

const map = new SituationGlobe($('srMap'));
const lyInsiden = new GlobeLayer('insiden').addTo(map);
const lyGempa = new GlobeLayer('gempa').addTo(map);
const lyHot = new GlobeLayer('hotspot');
const lySipongi = new GlobeLayer('sipongi');
const insidenMarkers = new Map<string, GlobeMarker>();
const mapPanel=$('srMap').closest<HTMLElement>('.sr-map')!;
$('mapReset').onclick=()=>map.setView([-2.5,118],5);
const fullButton=$<HTMLButtonElement>('mapFull');
function updateFull(){const expanded=mapPanel.classList.contains('tactical-expanded'),full=document.fullscreenElement===mapPanel;fullButton.textContent=full?'Keluar layar penuh':expanded?'Kecilkan peta':'Layar penuh';fullButton.setAttribute('aria-pressed',String(full||expanded));requestAnimationFrame(()=>map.invalidateSize())}
fullButton.onclick=async()=>{
 if(mapPanel.classList.contains('tactical-expanded')){mapPanel.classList.remove('tactical-expanded');updateFull();return}
 try{if(document.fullscreenElement===mapPanel)await document.exitFullscreen();else if(mapPanel.requestFullscreen&&document.fullscreenEnabled){await mapPanel.requestFullscreen()}else throw Error('Fullscreen unavailable')}
 catch{mapPanel.classList.add('tactical-expanded');mapPanel.scrollIntoView({block:'start'});updateFull()}
};
document.addEventListener('fullscreenchange',updateFull);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mapPanel.classList.contains('tactical-expanded')){mapPanel.classList.remove('tactical-expanded');updateFull();fullButton.focus()}});

type AlertQuake={t:number;mag:number;lat:number;lon:number;wilayah:string;potensi:string};
let alertQuakes:AlertQuake[]=[];let alertQuakeStatus='Memuat BMKG',alertEditorialStatus='Arsip redaksi';
const alertControls=h('div','intel-controls');
const alertLevel=h('select'),alertRegion=h('input'),alertPeriod=h('select');
alertLevel.setAttribute('aria-label','Prioritas pantauan');alertRegion.setAttribute('aria-label','Cari wilayah alert');alertRegion.type='search';alertRegion.placeholder='Cari wilayah…';
for(const [v,t] of [['all','Semua prioritas'],['high','Prioritas tinggi'],['watch','Perlu dipantau']]){const o=h('option','',t);o.value=v;alertLevel.append(o)}
for(const n of [24,48,72]){const o=h('option','',n+' jam');o.value=String(n);alertPeriod.append(o)}
alertPeriod.setAttribute('aria-label','Periode alert');alertControls.append(alertLevel,alertRegion,alertPeriod);$('alertsList').before(alertControls);
function renderAlerts(){
 const list=$('alertsList'),now=Date.now(),since=now-Number(alertPeriod.value)*3600000;
 const rows=[...cfg.insiden.filter(i=>i.status==='Terverifikasi'&&i.severity==='Tinggi'&&i.t>=since&&i.t<=now).map(i=>({title:i.title,t:i.t,place:i.place,province:i.province,source:i.sourceName||'Faktavia Redaksi',url:i.sourceUrl,lat:i.lat,lon:i.lng,level:'high'})),...alertQuakes.filter(q=>q.mag>=5&&q.t>=since&&q.t<=now).map(q=>({title:'Gempa M '+q.mag.toFixed(1),t:q.t,place:q.wilayah,province:'',source:'BMKG',url:'https://www.bmkg.go.id/gempabumi',lat:q.lat,lon:q.lon,level:q.mag>=6?'high':'watch'}))].sort((a,b)=>Number(b.level==='high')-Number(a.level==='high')||b.t-a.t);
 const query=alertRegion.value.trim().toLocaleLowerCase('id');
 const filtered=rows.filter(a=>(alertLevel.value==='all'||a.level===alertLevel.value)&&(!query||(a.place+' '+a.province).toLocaleLowerCase('id').includes(query))).slice(0,40);
 list.replaceChildren();for(const a of filtered){const li=h('li'),btn=h('button','wire-open',a.title);btn.type='button';btn.onclick=()=>{map.setView([a.lat,a.lon],9);$('srMap').scrollIntoView({block:'center'})};const priority=h('span','tagp',a.level==='high'?'Prioritas tinggi':'Perlu dipantau');priority.style.color=a.level==='high'?'#c2410c':'inherit';const meta=h('div','m',a.place+' · '+fmt(a.t)+' · '+a.source);li.append(priority,btn,meta);if(a.url)li.append(link('Sumber informasi',a.url));list.append(li)}
 if(!filtered.length)list.append(h('li','state','Tidak ada catatan sesuai filter dari sumber yang berhasil dimuat. Bukan berarti tidak ada bahaya.'));
 $('alertsStamp').textContent=filtered.length+' dari '+rows.length+' catatan · '+alertQuakeStatus+' · '+alertEditorialStatus+' · Klasifikasi pantauan Faktavia, bukan peringatan resmi.';
}
alertLevel.onchange=renderAlerts;alertRegion.oninput=renderAlerts;alertPeriod.onchange=renderAlerts;

function bindLayer(id: string, layer: GlobeLayer) {
  const cb = $<HTMLInputElement>(id);
  cb.addEventListener('change', () => (cb.checked ? layer.addTo(map) : map.removeLayer(layer)));
}
bindLayer('lyInsiden', lyInsiden);
bindLayer('lyGempa', lyGempa);

const globeAir=new GlobeLayer('aqi'),airCb=$<HTMLInputElement>('lyAir'),satCb=$<HTMLInputElement>('lySat'),radarCb=$<HTMLInputElement>('lyRadar');
let airLoaded=false,airBusy=false,satSeq=0;
const globeStatus=(id:string,msg:string)=>{$(id).textContent=msg};
const cities:Record<string,[number,number]>={Jakarta:[-6.2088,106.8456],Bandung:[-6.9175,107.6191],Surabaya:[-7.2575,112.7521],Semarang:[-6.9667,110.4167],Medan:[3.5952,98.6722],Makassar:[-5.1477,119.4327],Denpasar:[-8.65,115.2167],Palembang:[-2.9761,104.7754]};
async function loadGlobeAir(){
 if(airBusy)return;airBusy=true;globeStatus('globeAirStatus','Memuat CAMS…');
 try{const j=await getJson('/api/environment-monitor?kind=air');if(!Array.isArray(j.items)||!j.items.length)throw Error('empty');globeAir.clearLayers();
 for(const v of j.items){const p=cities[v.city];if(!p||!Number.isFinite(v.pm25))continue;const pop=h('div');pop.append(h('strong','',v.city+' · estimasi CAMS'),h('p','', 'PM2.5 '+v.pm25+' µg/m³ · US AQI '+(v.aqi??'—')),h('p','',Number.isFinite(v.time)?fmt(v.time):'Waktu tidak tersedia'),h('small','','Model, bukan sensor stasiun · Open-Meteo / CAMS'));new GlobeMarker(p,{radius:7,color:'#b9f5f1',fillColor:'#19a9a1',fillOpacity:.95}).bindPopup(pop).addTo(globeAir)}
 airLoaded=true;globeStatus('globeAirStatus',globeAir.markers.length+' kota · estimasi model');if(airCb.checked)globeAir.addTo(map);
 }catch{globeStatus('globeAirStatus','Sumber udara belum tersedia');}finally{airBusy=false}
}
airCb.onchange=()=>{if(airCb.checked){globeAir.addTo(map);if(!airLoaded)void loadGlobeAir()}else map.removeLayer(globeAir)};
$('globeAirRefresh').onclick=()=>{airCb.checked=true;globeAir.addTo(map);void loadGlobeAir()};
const dateInput=$<HTMLInputElement>('globeSatDate');dateInput.value=new Date(Date.now()-2*86400000).toISOString().slice(0,10);dateInput.max=new Date().toISOString().slice(0,10);dateInput.min=new Date(Date.now()-30*86400000).toISOString().slice(0,10);
let regionTimer:number|undefined,regionRequest:AbortController|undefined,regionKey='',globalReady=false;
const regionCache=new Map<string,ImageData>();
function cancelRegion(){window.clearTimeout(regionTimer);regionRequest?.abort();regionRequest=undefined;regionKey=''}
async function fetchSatelliteImage(url:string,signal?:AbortSignal){
 const r=await fetch(url,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(18000)]):AbortSignal.timeout(18000)});if(!r.ok)throw Error('Image unavailable');const blob=await r.blob();const bitmap=await createImageBitmap(blob);try{const cv=document.createElement('canvas');cv.width=bitmap.width;cv.height=bitmap.height;const ctx=cv.getContext('2d')!;ctx.drawImage(bitmap,0,0);return ctx.getImageData(0,0,cv.width,cv.height)}finally{bitmap.close()}
}
const satURL=()=>'/api/globe-satellite?date='+encodeURIComponent(dateInput.value)+'&layer='+encodeURIComponent($<HTMLSelectElement>('globeSatProduct').value);
function scheduleRegion(){
 window.clearTimeout(regionTimer);
 if(map.mode==='2d'||!satCb.checked||!globalReady)return;
 if(map.zoom<1.65){cancelRegion();map.setRegional(null);return}
 regionTimer=window.setTimeout(async()=>{
 if(map.mode==='2d'||!satCb.checked||!globalReady||map.zoom<1.65)return;
 // Snap requests to geographic cells to avoid a fetch on every movement.
 const lon=((map.lon+180)%360+360)%360-180,lat=map.lat;
 const span=map.zoom>=3?60:100,half=span/2,centerLon=Math.round(lon/10)*10,centerLat=Math.round(lat/10)*10;
 const west=Math.max(-180,Math.min(180-span,centerLon-half)),south=Math.max(-90,Math.min(90-span,centerLat-half)),bbox=[west,south,west+span,south+span];
 const url=satURL()+'&bbox='+bbox.join(','),seq=satSeq;if(url===regionKey)return;regionKey=url;regionRequest?.abort();
 const cached=regionCache.get(url);if(cached){map.setRegional(cached,bbox);globeStatus('globeSatStatus','NASA GIBS · '+dateInput.value+' UTC · citra wilayah detail');return}
 const controller=new AbortController();regionRequest=controller;
 globeStatus('globeSatStatus','Memuat citra wilayah lebih detail…');
 try{const data=await fetchSatelliteImage(url,controller.signal);if(seq!==satSeq||controller.signal.aborted||!satCb.checked||url!==regionKey)return;
 regionCache.set(url,data);if(regionCache.size>3)regionCache.delete(regionCache.keys().next().value!);map.setRegional(data,bbox);globeStatus('globeSatStatus','NASA GIBS · '+dateInput.value+' UTC · citra wilayah detail · celah observasi mungkin ada');
 }catch{if(!controller.signal.aborted&&seq===satSeq){regionKey='';globeStatus('globeSatStatus','Citra detail belum tersedia · memakai citra global')}}finally{if(regionRequest===controller)regionRequest=undefined}
 },650);
}
map.onViewChange=scheduleRegion;
async function loadSatellite(){const seq=++satSeq;cancelRegion();globalReady=false;map.setRaster(null);map.setMapSatellite(satCb.checked,dateInput.value,$<HTMLSelectElement>('globeSatProduct').value);if(!satCb.checked){globeStatus('globeSatStatus','Satelit tidak dipilih');return;}if(map.mode==='2d'){radarCb.checked=false;globeStatus('globeSatStatus','NASA GIBS · lihat status tile pada peta 2D');return;}radarCb.checked=false;globeStatus('globeRadarStatus','Radar tidak dipilih');globeStatus('globeSatStatus','Memuat citra NASA GIBS…');
 try{const data=await fetchSatelliteImage(satURL());if(seq!==satSeq||!satCb.checked)return;map.setRaster(data);globalReady=true;globeStatus('globeSatStatus','NASA GIBS · '+dateInput.value+' UTC · komposit harian, celah data mungkin ada');scheduleRegion()}catch{if(seq===satSeq)globeStatus('globeSatStatus','Citra tidak tersedia untuk tanggal ini')}}
satCb.onchange=()=>{void loadSatellite()};dateInput.onchange=()=>{if(satCb.checked)void loadSatellite()};$('globeSatProduct').onchange=()=>{if(satCb.checked)void loadSatellite()};
radarCb.onchange=async()=>{if(!radarCb.checked)return;const seq=++satSeq;cancelRegion();globalReady=false;satCb.checked=false;map.setMapSatellite(false,dateInput.value,'terra');map.setRaster(null);globeStatus('globeSatStatus','Satelit tidak dipilih');globeStatus('globeRadarStatus','Memeriksa izin radar…');try{const r=await fetch('/api/environment-monitor?kind=radar',{signal:AbortSignal.timeout(12000)});const j=await r.json();if(seq!==satSeq)return;globeStatus('globeRadarStatus',r.ok?'Manifest tersedia · proyeksi radar belum diaktifkan':j.error||'Radar tidak tersedia');}catch{if(seq===satSeq)globeStatus('globeRadarStatus','Radar tidak tersedia')}finally{if(seq===satSeq)radarCb.checked=false}};
$<HTMLInputElement>('globeOpacity').oninput=()=>{map.opacity=Number($<HTMLInputElement>('globeOpacity').value)/100;map.schedule()};
$<HTMLInputElement>('lyGrid').onchange=()=>{map.grid=$<HTMLInputElement>('lyGrid').checked;map.schedule()};
$<HTMLInputElement>('lyBoundary').onchange=()=>{map.boundaries=$<HTMLInputElement>('lyBoundary').checked;map.schedule()};
$('globeZoomIn').onclick=()=>map.changeZoom(1.3);$('globeZoomOut').onclick=()=>map.changeZoom(1/1.3);$('globeDetailClose').onclick=()=>{$('globeDetail').hidden=true;map.tactical?.close()};
let rotateTimer:number|undefined;$<HTMLInputElement>('globeRotate').onchange=()=>{if(rotateTimer)window.clearInterval(rotateTimer);rotateTimer=undefined;if($<HTMLInputElement>('globeRotate').checked)rotateTimer=window.setInterval(()=>{if(!document.hidden&&map.mode==='3d'){map.lon=(map.lon+.35+540)%360-180;map.schedule()}},60)};

const hotCb = $<HTMLInputElement>('lyHot');
hotCb.addEventListener('change', () => (hotCb.checked ? lyHot.addTo(map) : map.removeLayer(lyHot)));

const clusterCb=$<HTMLInputElement>('lyCluster'),heatCb=$<HTMLInputElement>('lyHeat');
const updateDisaster=()=>map.tactical?.setDisaster(clusterCb.checked,heatCb.checked);
clusterCb.onchange=updateDisaster;heatCb.onchange=()=>{if(heatCb.checked){const inc=$<HTMLInputElement>('lyInsiden');if(!inc.checked){inc.checked=true;inc.dispatchEvent(new Event('change'))}}updateDisaster()};
const transportAirport=new GlobeLayer('airport'),transportPort=new GlobeLayer('port'),transportCamera=new GlobeLayer('camera');
const airportCb=$<HTMLInputElement>('lyAirport'),portCb=$<HTMLInputElement>('lyPort'),cameraCb=$<HTMLInputElement>('lyCamera');
type Metar={icao:string;observedAt:number;tempC:number|null;windKt:number|null;windFromDeg:number|null;flightCategory:string|null;raw:string|null};
let metarRows:Metar[]=[],metarBusy=false,metarNext=0;
function transportMarker(layer:GlobeLayer,point:[number,number],color:string,pop:HTMLElement){
 new GlobeMarker(point,{radius:7,color:'#f0f6f7',weight:1,fillColor:color,fillOpacity:.95}).bindPopup(pop).addTo(layer);
}
function drawAirports(){
 transportAirport.clearLayers();
 for(const a of airports){
  const pop=h('div');pop.append(h('strong','',a.code+' · '+a.name),h('p','','Bandara publik · lokasi referensi tetap'),h('small','',a.icao+' · bukan posisi pesawat'));
  const v=metarRows.find(r=>r.icao===a.icao&&Date.now()-r.observedAt<=3*3600000);
  if(v){pop.append(h('p','','METAR '+fmt(v.observedAt)+' · '+(v.tempC==null?'Suhu n/a':v.tempC+' °C')+' · '+(v.windKt==null?'Angin n/a':v.windKt+' kt')+(v.windFromDeg==null?'':' dari '+v.windFromDeg+'°')),h('p','',v.flightCategory?'Kategori laporan: '+v.flightCategory:'Kategori laporan tidak tersedia'));if(v.raw)pop.append(h('small','',v.raw));pop.append(h('p','','Sumber: NOAA AWC · bukan panduan penerbangan'))}
  else pop.append(h('p','','Laporan METAR terkini belum tersedia.'));
  pop.append(link('Referensi bandara',a.source));transportMarker(transportAirport,[a.lat,a.lon],'#41bdd8',pop);
 }
}
drawAirports();
for(const a of ports){const pop=h('div');pop.append(h('strong','',a.name),h('p','','Lokasi referensi pelabuhan · bukan posisi kapal'),link('Informasi Pelindo',a.source),h('br'),link('Jadwal PELNI','https://pelni.co.id/index.php/reservasi-tiket'));transportMarker(transportPort,[a.lat,a.lon],'#aa9af0',pop)}
for(const a of regionalCameras){const pop=h('div');pop.append(h('strong','',a.name),h('p','','Penanda wilayah layanan, bukan lokasi fisik kamera.'),link('Buka kanal CCTV resmi',a.source));transportMarker(transportCamera,[a.lat,a.lon],'#69c7a2',pop)}
async function loadMetar(){
 if(!airportCb.checked||metarBusy||Date.now()<metarNext)return;
 metarBusy=true;metarNext=Date.now()+600000;$('transportStatus').textContent='Memuat METAR untuk 8 bandara…';
 try{const j=await getJson('/api/environment-monitor?kind=metar');if(j.source!=='NOAA Aviation Weather Center'||!Array.isArray(j.items))throw Error('Invalid response');
  metarRows=j.items.filter((r:Metar)=>airports.some(a=>a.icao===r.icao)&&Number.isFinite(r.observedAt)&&r.observedAt<=Date.now()+300000&&Date.now()-r.observedAt<=10800000);
  drawAirports();$('transportStatus').textContent=metarRows.length+'/8 bandara dengan laporan METAR terbaru · NOAA AWC · bukan pelacakan penerbangan';
 }catch{drawAirports();$('transportStatus').textContent='METAR belum tersedia · lokasi bandara tetap tampil; periksa waktu pada laporan terakhir jika ada.'}
 finally{metarBusy=false}
}
bindLayer('lyAirport',transportAirport);bindLayer('lyPort',transportPort);bindLayer('lyCamera',transportCamera);
airportCb.addEventListener('change',()=>{if(airportCb.checked)void loadMetar()});
$('transportRefresh').onclick=()=>{if(!airportCb.checked){airportCb.checked=true;airportCb.dispatchEvent(new Event('change'))}else void loadMetar()};
const windCb=$<HTMLInputElement>('lyWind');
windCb.onchange=()=>map.tactical?.setWind(windCb.checked);
function chooseMapMode(mode:'2d'|'3d'){
 if(map.mode===mode)return;
 map.setMode(mode);const detail=map.mode==='2d';
 $('mode2d').setAttribute('aria-pressed',String(detail));$('mode3d').setAttribute('aria-pressed',String(!detail));
 $('globeDetailClose').hidden=detail;
 windCb.disabled=!detail;$('windReadout').hidden=!detail;
 clusterCb.disabled=heatCb.disabled=!detail;$('tacticalDisasterStatus').hidden=!detail;if(detail)updateDisaster();
 if(detail)map.tactical?.setWind(windCb.checked);else $('windStatus').textContent='Angin tersedia di peta 2D';
 for(const id of ['lyGrid','lyBoundary','globeRotate']){$<HTMLInputElement>(id).disabled=detail;$(id).parentElement?.setAttribute('title',detail?'Khusus globe 3D':'')}
 if(detail){$<HTMLInputElement>('globeRotate').checked=false;$('globeRotate').dispatchEvent(new Event('change'))}
 void loadSatellite();
}
$('mode2d').onclick=()=>chooseMapMode('2d');$('mode3d').onclick=()=>chooseMapMode('3d');chooseMapMode('2d');
const presetBar=$('tacticalPresets');
function updatePreset(){const selected=matchingPreset((id:string)=>$<HTMLInputElement>(id).checked);for(const b of presetBar.querySelectorAll<HTMLButtonElement>('button[data-preset]'))b.setAttribute('aria-pressed',String(b.dataset.preset===selected));$('presetStatus').textContent=selected==='custom'?'Layer kustom':'Preset aktif: '+({overview:'Umum',disaster:'Bencana',weather:'Cuaca',transport:'Transportasi'} as Record<string,string>)[selected]}
for(const id of controlledLayers)$(id).addEventListener('change',updatePreset);
presetBar.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-preset]');if(!b)return;const state=presetState(b.dataset.preset);if(!state)return;if(map.mode!=='2d')chooseMapMode('2d');for(const id of controlledLayers){const cb=$<HTMLInputElement>(id);if(cb.disabled||cb.checked===state[id])continue;cb.checked=state[id];cb.dispatchEvent(new Event('change'))}updatePreset();saveGlobePrefs()});updatePreset();

// Persist only visual preferences, never credentials or historical observation dates.
const prefIds=['lyInsiden','lyGempa','lyCluster','lyHeat','lyAirport','lyPort','lyCamera','lyWind','lyHot','lySipongi','hotSensor','sipongiConfidence','lyAir','lyGrid','lyBoundary','lySat','globeOpacity','globeSatProduct'];
const prefKey='faktavia-sitrep-globe-v1';
function saveGlobePrefs(){try{const prefs:Record<string,string|boolean>={};for(const id of prefIds){const e=$<HTMLInputElement|HTMLSelectElement>(id);if(e)prefs[id]=e instanceof HTMLInputElement&&e.type==='checkbox'?e.checked:e.value}localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{}}
const prefDefaults=new Map(prefIds.map(id=>{const e=$<HTMLInputElement|HTMLSelectElement>(id);return [id,e instanceof HTMLInputElement&&e.type==='checkbox'?e.checked:e.value] as const}));
function applyGlobePrefs(prefs:Record<string,unknown>){for(const id of prefIds){const e=$<HTMLInputElement|HTMLSelectElement>(id),v=prefs[id];if(!e)continue;if(e instanceof HTMLInputElement&&e.type==='checkbox'){if(typeof v!=='boolean'||e.checked===v)continue;e.checked=v;e.dispatchEvent(new Event('change'));}else if(id==='globeOpacity'&&typeof v==='string'&&/^\d{1,3}$/.test(v)&&Number(v)<=100){e.value=v;e.dispatchEvent(new Event('input'));}else if((id==='globeSatProduct'||id==='hotSensor'||id==='sipongiConfidence')&&typeof v==='string'&&e instanceof HTMLSelectElement&&Array.from(e.options).some(o=>o.value===v)){if(e.value===v)continue;e.value=v;e.dispatchEvent(new Event('change'));}}}
const prefReset=h('button','chip','Reset preferensi peta');prefReset.type='button';prefReset.onclick=()=>{applyGlobePrefs(Object.fromEntries(prefDefaults));saveGlobePrefs()};$('globeOpacity').parentElement?.append(prefReset);
window.setTimeout(()=>{try{const p=JSON.parse(localStorage.getItem(prefKey)||'{}');if(p&&typeof p==='object')applyGlobePrefs(p)}catch{}for(const id of prefIds){$(id)?.addEventListener('change',saveGlobePrefs);if(id==='globeOpacity')$(id)?.addEventListener('input',saveGlobePrefs)}},0);

/* ================= Catatan insiden ================= */
function popupInsiden(i: Insiden) {
  const d = h('div');
  d.append(h('strong', '', i.title), h('br'), h('span', '', `${i.type} · ${i.status} · ${fmt(i.t)}`), h('br'), h('span', '', i.place));
  if (i.description) { d.append(h('br'), h('span', '', i.description)); }
  if (i.article) { const a = h('a', '', 'Baca laporan Faktavia'); a.href = i.article; d.append(h('br'), a); }
  if(i.sourceUrl)d.append(h('br'),link('Sumber: '+(i.sourceName||'tautan'),i.sourceUrl));
  else if(i.sourceName)d.append(h('br'),h('small','',i.sourceName));
  return d;
}
const staticIncidents=[...cfg.insiden];
let managedIncidents:Insiden[]=[];
function filteredIncidents(){const q=$<HTMLInputElement>('incidentSearch').value.trim().toLocaleLowerCase('id');const s=$<HTMLSelectElement>('incidentStatus').value;const u=$<HTMLSelectElement>('incidentSeverity').value;return cfg.insiden.filter(i=>(!q||[i.title,i.place,i.province,i.description].join(' ').toLocaleLowerCase('id').includes(q))&&(!s||s===i.status)&&(!u||u===i.severity));}
function renderInsiden() {
  const list = $('insidenList');
  list.replaceChildren();
  lyInsiden.clearLayers();insidenMarkers.clear();const rows=filteredIncidents();
  if (!rows.length) list.append(h('li', 'state', 'Tidak ada catatan insiden sesuai filter.'));
  for (const i of rows) {
    const m = new GlobeMarker([i.lat, i.lng], {
      radius: i.severity === 'Tinggi' ? 11 : i.severity === 'Sedang' ? 9 : 7,
      color: '#fff', weight: 2, fillColor: typeColor(i.type), fillOpacity: i.status === 'Mereda' ? 0.45 : 0.95,
    }).bindPopup(popupInsiden(i));
    m.addTo(lyInsiden);
    insidenMarkers.set(i.id, m);

    const li = h('li');
    li.dataset.severity=i.severity;
    const head = h('div');
    const btn = h('button', 'retry', i.title);
    btn.type = 'button';
    btn.style.textDecoration = 'none';
    btn.style.textAlign = 'left';
    btn.title = 'Lihat di peta';
    btn.addEventListener('click', () => {
      $<HTMLInputElement>('lyInsiden').checked=true;lyInsiden.addTo(map);map.flyTo([i.lat, i.lng], 11, { duration: 0.8 });
      m.openPopup();
      $('srMap').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    btn.style.marginLeft = '0';
    btn.style.fontWeight = '700';
    head.append(btn);
    const meta = h('div', 'm');
    meta.append(h('span', 'st ' + i.status, i.status), h('span', 'tagp', i.type), h('span', '', 'Urgensi '+i.severity), h('span', '', fmt(i.t) + ' · ' + rel(i.t)), h('span', '', i.place));
    li.append(head, meta);
    if (i.description) li.append(h('div', 'm', i.description));
    const links = h('div', 'm');
    if (i.article) { const a = h('a', '', 'Laporan Faktavia'); a.href = i.article; links.append(a); }
    if (i.sourceUrl) links.append(link('Sumber: ' + (i.sourceName || 'tautan'), i.sourceUrl));
    else if (i.sourceName) links.append(h('span', '', 'Sumber: ' + i.sourceName));
    if (links.childNodes.length) li.append(links);
    list.append(li);
  }
  const active = cfg.insiden.filter((i) => i.status !== 'Mereda').length;
  const ver = cfg.insiden.filter((i) => i.status === 'Terverifikasi').length;
  $('kInsiden').textContent = String(active);
  $('kInsidenSub').textContent = `${cfg.insiden.length} tercatat · ${ver} terverifikasi · ${rows.length} hasil filter`;renderAlerts();
}
renderInsiden();
for(const id of ['incidentSearch','incidentStatus','incidentSeverity'])$(id).addEventListener(id==='incidentSearch'?'input':'change',renderInsiden);
$('incidentFit').addEventListener('click',()=>{const rows=filteredIncidents();if(!rows.length)return;const cb=$<HTMLInputElement>('lyInsiden');cb.checked=true;lyInsiden.addTo(map);map.fitPoints(rows.map(i=>[i.lat,i.lng] as [number,number]));$('srMap').scrollIntoView({block:'center'});});
async function loadManaged(){if(!cfg.newsroomUrl||!cfg.newsroomKey){$('incidentStamp').textContent='Arsip redaksi';return}try{const r=await fetch(cfg.newsroomUrl+'/rest/v1/sitrep_incidents?select=*&published=eq.true&order=occurred_at.desc&limit=200',{headers:{apikey:cfg.newsroomKey},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();managedIncidents=data.map((i:any)=>({id:'nr-'+i.id,title:i.title,type:i.type,status:i.status,severity:i.severity,place:i.place,province:i.province,lat:i.lat,lng:i.lng,t:Date.parse(i.occurred_at),description:i.description,sourceName:i.source_name,sourceUrl:i.source_url,article:''})).filter((i:Insiden)=>Number.isFinite(i.t)&&Number.isFinite(i.lat)&&Number.isFinite(i.lng));cfg.insiden=[...staticIncidents,...managedIncidents].sort((a,b)=>b.t-a.t);alertEditorialStatus='Redaksi '+clock();renderInsiden();$('incidentStamp').textContent='Newsroom · '+clock();healthSet('Redaksi','OK '+clock());}catch{alertEditorialStatus='Redaksi tidak tersedia · data terakhir';renderAlerts();$('incidentStamp').textContent='Newsroom tidak tersedia · arsip / data terakhir';healthSet('Redaksi','tidak tersedia');}}

/* ================= Gempa (BMKG) ================= */
let notifOn = false;
let seenQuakes: Set<string> | null = null;
async function loadGempa() {
  const list = $('gempaList');
  try {
    const j = await getJson('/api/gempa');
    const items = j.items as { t: number; mag: number; depth: number | null; lat: number; lon: number; wilayah: string; potensi: string; felt: boolean }[];
    list.replaceChildren();
    lyGempa.clearLayers();
    for (const q of items) {
      const li = h('li');
      const top = h('div');
      top.append(h('span', 'mag ' + magClass(q.mag), 'M ' + q.mag.toFixed(1)), h('span', '', q.wilayah));
      const meta = h('div', 'm');
      meta.append(h('span', '', fmt(q.t) + ' · ' + rel(q.t)));
      if (q.depth != null) meta.append(h('span', '', 'Kedalaman ' + q.depth + ' km'));
      if (q.felt) meta.append(h('span', 'tagp', 'Dirasakan'));
      if (q.potensi) meta.append(h('span', '', q.potensi));
      li.append(top, meta);
      list.append(li);
      const c = new GlobeMarker([q.lat, q.lon], {
        radius: 3 + q.mag * 1.8, color: magColor(q.mag), weight: 1.5, fillColor: magColor(q.mag), fillOpacity: 0.3,
      });
      const pop = h('div');
      pop.append(h('strong', '', `Gempa M ${q.mag.toFixed(1)}`), h('br'), h('span', '', q.wilayah), h('br'), h('span', '', fmt(q.t) + (q.depth != null ? ` · ${q.depth} km` : '')), h('br'), h('span', '', 'Sumber: BMKG'),h('br'),h('small','','Lingkaran menunjukkan simbol episenter, bukan radius dampak.'),h('br'),link('Informasi resmi BMKG','https://www.bmkg.go.id/gempabumi'));
      c.bindPopup(pop).addTo(lyGempa);
    }
    alertQuakes=items.filter(q=>Number.isFinite(q.t)&&Number.isFinite(q.mag)&&Number.isFinite(q.lat)&&Number.isFinite(q.lon));alertQuakeStatus='BMKG '+clock();renderAlerts();
    const top = items[0];if(!top){$('kGempa').textContent='—';$('kGempaSub').textContent='Belum ada data gempa';return;}
    $('kGempa').textContent = 'M ' + top.mag.toFixed(1);
    $('kGempaSub').textContent = `${top.wilayah} · ${rel(top.t)}`;
    $('gempaStamp').textContent = 'Diperbarui ' + clock();

    const keys = new Set(items.map((q) => q.t + '|' + q.lat + '|' + q.lon));
    if (seenQuakes && notifOn && 'Notification' in window && Notification.permission === 'granted') {
      for (const q of items) {
        const k = q.t + '|' + q.lat + '|' + q.lon;
        if (!seenQuakes.has(k) && q.mag >= 5 && Date.now() - q.t < 3 * 3600 * 1000) {
          new Notification(`Gempa M ${q.mag.toFixed(1)}`, { body: `${q.wilayah}\nSumber: BMKG`, tag: k });
        }
      }
    }
    seenQuakes = keys;
  } catch {
    alertQuakeStatus='BMKG tidak tersedia · data terakhir';renderAlerts();errorItem(list, 'Data gempa BMKG belum bisa dimuat.', loadGempa);
    $('kGempa').textContent = 'n/a';
    $('kGempaSub').textContent = 'Data tidak tersedia saat ini';
  }
}

/* ================= Peringatan dini cuaca (BMKG) ================= */
async function loadCuaca() {
  const list = $('cuacaList');
  try {
    const j = await getJson('/api/cuaca');
    const items = j.items as { title: string; link: string; t: number | null }[];
    list.replaceChildren();
    if (!items.length) list.append(h('li', 'state', 'Tidak ada peringatan dini aktif.'));
    for (const it of items.slice(0, 30)) {
      const li = h('li');
      li.append(link(it.title, it.link));
      if (it.t) li.append(h('div', 'm', fmt(it.t) + ' · ' + rel(it.t)));
      list.append(li);
    }
    if (j.total > 30) list.append(h('li', 'state', `…dan ${j.total - 30} peringatan lain di BMKG`));
    $('kCuaca').textContent = String(j.total);
    $('kCuacaSub').textContent = j.total ? 'Peringatan aktif · sumber BMKG' : 'Tidak ada peringatan aktif';
    $('cuacaStamp').textContent = 'Diperbarui ' + clock();
  } catch {
    errorItem(list, 'Peringatan dini BMKG belum bisa dimuat.', loadCuaca);
    $('kCuaca').textContent = 'n/a';
    $('kCuacaSub').textContent = 'Data tidak tersedia saat ini';
  }
}

/* ================= Titik panas (NASA FIRMS) ================= */
type HotPoint=[number,number,number|null,number|null,string,string?];
let hotPoints:HotPoint[]=[];
function drawHot(){
 const sensor=$<HTMLSelectElement>('hotSensor').value;
 lyHot.clearLayers();
 for(const [lat,lon,frp,t,conf,label] of hotPoints){
  if(sensor&&sensor!==label)continue;
  const color=conf==='h'?'#f04438':'#F76B15';
  const m=new GlobeMarker([lat,lon],{radius:3,color,weight:0,fillColor:color,fillOpacity:.75});
  const pop=h('div');
  pop.append(h('strong','','Titik panas (bukan konfirmasi kebakaran)'),h('br'),h('span','',`${t?fmt(t):'Waktu tidak tersedia'} · FRP ${frp===null?'n/a':frp+' MW'} · kepercayaan ${conf==='h'?'tinggi':conf==='n'?'sedang':'tidak diketahui'}`),h('br'),h('span','','Sumber: NASA FIRMS · '+(label||'VIIRS S-NPP')));
  m.bindPopup(pop);m.addTo(lyHot);
 }
}
$('hotSensor').addEventListener('change',drawHot);
async function loadHot(){
 try{
  const j=await getJson('/api/hotspot');
  hotPoints=Array.isArray(j.points)?j.points:[];drawHot();
  $('kHot').textContent=String(j.total);
  $('kHotSub').textContent='Observasi satelit 2 hari, bukan jumlah kebakaran · '+(j.partial?'sebagian sumber tersedia':'NASA FIRMS');
  $('hotSourceStatus').textContent=(Array.isArray(j.sources)?j.sources.map((x:any)=>x.label+': '+(x.status==='ok'?x.count+' observasi':'tidak tersedia')).join(' · '):'NASA FIRMS')+' · Maks. 375 titik terbaru per sensor. Observasi dapat berulang antarsatelit.';
 }catch(e:any){
  $('kHot').textContent='n/a';$('kHotSub').textContent=e?.status===503?'Belum aktif: kunci API belum diatur':'Data tidak tersedia saat ini';
  $('hotSourceStatus').textContent=hotPoints.length?'Pembaruan gagal; peta menampilkan snapshot sebelumnya.':'Data sensor tidak tersedia.';
 }
}

/* ================= SiPongi Opsroom (preview) ================= */
type SipPoint={lat:number;lon:number;time:number|null;sourceTime:string;sensor:string;confidence:string;desa:string;kecamatan:string;kabkota:string;provinsi:string};
let sipPoints:SipPoint[]=[],sipLast=0,sipNext=0,sipLoading=false;
const sipCb=$<HTMLInputElement>('lySipongi');
function drawSipongi(){
 const confidence=$<HTMLSelectElement>('sipongiConfidence').value;
 lySipongi.clearLayers();
 for(const p of sipPoints){
  if(confidence&&confidence!==p.confidence)continue;
  const color=p.confidence==='high'?'#dc2626':p.confidence==='medium'?'#d97706':p.confidence==='low'?'#eab308':'#64748b';
  const m=new GlobeMarker([p.lat,p.lon],{radius:4,color,weight:1,fillColor:color,fillOpacity:.8});
  const pop=h('div'),place=[p.desa,p.kecamatan,p.kabkota,p.provinsi].filter(Boolean).join(' · ');
  pop.append(h('strong','','Titik panas SiPongi (bukan konfirmasi kebakaran)'),h('br'),h('span','',place||'Lokasi administratif tidak tersedia'),h('br'),h('span','',p.time?fmt(p.time):p.sourceTime||'Waktu tidak tersedia'),h('br'),h('span','','Sensor: '+(p.sensor||'Tidak tersedia')+' · Kepercayaan: '+(p.confidence||'unknown')),h('br'),h('span','','Sumber: SIPONGI KEMENHUT'));
  m.bindPopup(pop);m.addTo(lySipongi);
 }
}
async function loadSipongi(){
 if(!sipCb.checked||sipLoading||Date.now()<sipNext)return;
 sipLoading=true;sipNext=Date.now()+600000;$('sipongiStatus').textContent='Memuat data SiPongi…';
 try{
  const j=await getJson('/api/sipongi');
  if(!Array.isArray(j.points))throw Error('Invalid response');
  sipPoints=j.points;sipLast=Number(j.fetchedAt)||Date.now();drawSipongi();
  $('sipongiStatus').textContent='SIPONGI KEMENHUT · '+j.total+' observasi / 24 jam · '+sipPoints.length+' ditampilkan'+(j.stale?' · snapshot lama':'')+' · '+clock(sipLast);
 }catch(e:any){
  $('sipongiStatus').textContent=(sipPoints.length?'Pembaruan gagal, snapshot sebelumnya ditampilkan. ':'Data SiPongi tidak tersedia. ')+'Percobaan berikutnya paling cepat 10 menit.';
 }finally{sipLoading=false}
}
sipCb.addEventListener('change',()=>{if(sipCb.checked){lySipongi.addTo(map);void loadSipongi()}else map.removeLayer(lySipongi)});
$('sipongiConfidence').addEventListener('change',drawSipongi);
$('sipongiRefresh').addEventListener('click',()=>{if(!sipCb.checked){$('sipongiStatus').textContent='Aktifkan layer Hotspot SiPongi dahulu.';return}if(Date.now()<sipNext){$('sipongiStatus').textContent='Jeda permintaan 10 menit; '+(sipLast?'snapshot '+clock(sipLast):'belum ada snapshot');return}void loadSipongi()});
every(loadSipongi,10*60*1000);

/* ================= Wire berita ================= */
type WireItem = { title: string; link: string; t: number | null; src: string; tags: string[]; summary?:string };
let wire: WireItem[] = [];
let wireTag = 'all';
let readerRows:WireItem[]=[],readerIndex=0;
const reader=$<HTMLDialogElement>('wireReader');
function showReader(index:number){if(index<0||index>=readerRows.length)return;readerIndex=index;const it=readerRows[index],body=$('readerContent');body.replaceChildren(h('div','m',it.src+(it.t?' · '+fmt(it.t):'')),h('h2','',it.title),h('p','',it.summary||'Sumber ini belum menyediakan cuplikan RSS. Buka artikel asli untuk membaca selengkapnya.'),link('Baca artikel lengkap di '+it.src,it.link));$('readerPrev').toggleAttribute('disabled',index===0);$('readerNext').toggleAttribute('disabled',index===readerRows.length-1);if(!reader.open)reader.showModal()}
$('readerClose').onclick=()=>reader.close();$('readerPrev').onclick=()=>showReader(readerIndex-1);$('readerNext').onclick=()=>showReader(readerIndex+1);reader.addEventListener('click',e=>{if(e.target===reader){const r=reader.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)reader.close()}});
function renderWire() {
  const list = $('wireList');
  list.replaceChildren();
  const q=$<HTMLInputElement>('wireSearch').value.toLocaleLowerCase('id').trim();const rows = wire.filter((x) => (wireTag === 'all' || x.tags.includes(wireTag))&&(!q||(x.title+' '+x.src).toLocaleLowerCase('id').includes(q))).slice(0, 40);
  if (!rows.length) list.append(h('li', 'state', 'Belum ada berita untuk topik ini.'));
  for (const it of rows) {
    const li = h('li');
    const open=h('button','wire-open',it.title);open.type='button';open.onclick=()=>{readerRows=[...rows];showReader(readerRows.indexOf(it))};li.append(open);
    const m = h('div', 'm');
    m.append(h('span', '', it.src));
    if (it.t) m.append(h('span', '', rel(it.t)));
    for (const t of it.tags) m.append(h('span', 'tagp', t));
    li.append(m);
    list.append(li);
  }
}
const trafficSearch=h('input');trafficSearch.type='search';trafficSearch.placeholder='Cari kota / ruas jalan…';trafficSearch.setAttribute('aria-label','Cari wilayah pada judul berita lalu lintas');trafficSearch.style.cssText='min-width:140px;flex:1;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:inherit';$('trafficFilter')?.after(trafficSearch);trafficSearch.oninput=renderTraffic;
function renderTraffic(){
 const list=$('trafficList'),stamp=$('trafficStamp'),filter=$<HTMLSelectElement>('trafficFilter');if(!list||!stamp||!filter)return;
 const re={incident:/\b(kecelakaan|tabrakan|truk terguling|jalan amblas|jalan putus|gangguan lalu lintas)\b/i,restriction:/\b(rekayasa lalu lintas|contraflow|one way|ganjil genap|penutupan jalan|pengalihan arus|jalan ditutup)\b/i,flow:/\b(kemacetan|macet|arus lalu lintas|arus kendaraan|arus mudik|arus balik|kepadatan lalu lintas)\b/i};
 const matched=wire.filter(x=>{const title=x.title;return Number.isFinite(x.t)&&Number(x.t)<=Date.now()&&Date.now()-Number(x.t)<48*3600000&&(!trafficSearch.value.trim()||title.toLocaleLowerCase('id').includes(trafficSearch.value.trim().toLocaleLowerCase('id')))&&Object.entries(re).some(([kind,regex])=>(filter.value==='all'||filter.value===kind)&&regex.test(title))}).slice(0,25);
 list.replaceChildren();for(const x of matched){const li=h('li');li.append(link(x.title,x.link));const meta=h('div','m');meta.append(h('span','',x.src),h('span','',x.t?fmt(x.t):'Waktu tidak tersedia'));li.append(meta);list.append(li)}
 if(!matched.length)list.append(h('li','state','Tidak ada berita yang cocok dari feed saat ini. Bukan berarti lalu lintas lancar.'));
 stamp.textContent=matched.length+' laporan dari News Wire · 48 jam terakhir';
}
$('trafficFilter')?.addEventListener('change',renderTraffic);
$('trafficRefresh')?.addEventListener('click',()=>void loadWire());
async function loadWire() {
  try {
    const j = await getJson('/api/wire');
    wire = j.items;
    renderWire();renderTraffic();
    $('wireStamp').textContent = 'Diperbarui '+clock(Number(j.fetchedAt)||Date.now())+' · '+(j.sources||[]).length+' sumber aktif';
  } catch {
    if($('trafficStamp'))$('trafficStamp').textContent='Gagal memperbarui · laporan terakhir jika tersedia';
    if(wire.length){$('wireStamp').textContent='Gagal memperbarui · data terakhir';}else errorItem($('wireList'), 'Wire berita belum bisa dimuat.', loadWire);
  }
}
$('wireChips').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button[data-tag]') as HTMLButtonElement | null;
  if (!b) return;
  wireTag = b.dataset.tag || 'all';
  $('wireChips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b));
  renderWire();
});

$('wireSearch').addEventListener('input',renderWire);

/* ================= CCTV ================= */
function setupCctv() {
  const tabs = $('cctvTabs'), stage = $('cctvStage'), note = $('cctvNote');
  if (!tabs || !stage || !note) return;
  const cameras = cfg.cctv || [];
  if (!cameras.length) { stage.replaceChildren(h('p','state','Belum ada sumber CCTV.')); return; }
  let size = 2;
  const selected = Array.from({length:4},(_,i)=>i<cameras.length ? String(i) : '');
  const cleanup = new Map<number,()=>void>();
  const btn = (label:string, fn:()=>void) => { const b=h('button','btn btn-ghost',label); b.type='button'; b.addEventListener('click',fn); return b; };
  const stop = (i:number) => { cleanup.get(i)?.(); cleanup.delete(i); };
  const stopAll = () => { for(const i of [...cleanup.keys()]) stop(i); };
  function render() {
    stopAll(); stage.replaceChildren(); tabs.replaceChildren();
    stage.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:12px;padding:12px;min-height:0;align-items:stretch;';
    tabs.setAttribute('role','group'); tabs.setAttribute('aria-label','Tata letak CCTV');
    for(const n of [1,2,4]) { const b=btn(n+' layar',()=>{size=n;render()}); b.setAttribute('aria-pressed',String(n===size));tabs.append(b); }
    tabs.append(btn('Hentikan semua',()=>render()));
    note.textContent='Sumber publik resmi. Layar portal tidak menjamin video aktif; jika embed dibatasi, buka sumber resmi. Tidak ada kamera yang dimuat sampai dipilih.';
    for(let i=0;i<size;i++){
      const tile=h('section','');tile.style.cssText='min-width:0;width:100%;display:flex;flex-direction:column;gap:8px;background:#102238;color:#e5edf7;border-radius:10px;padding:10px;';
      const head=h('div','');head.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;';
      head.append(h('strong','', 'Layar '+(i+1)));
      const sel=h('select','');sel.style.cssText='flex:1;min-width:0;max-width:100%;padding:8px;border-radius:6px;background:#fff;color:#17212f;';
      sel.setAttribute('aria-label','Sumber CCTV layar '+(i+1));
      const blank=h('option','','Pilih sumber');blank.value='';sel.append(blank);
      cameras.forEach((c,j)=>{const o=h('option','',c.name);o.value=String(j);sel.append(o)});
      sel.value=selected[i];head.append(sel);
      const screen=h('div','');screen.style.cssText='position:relative;display:grid;place-items:center;min-height:180px;aspect-ratio:16/9;overflow:hidden;background:#050e1b;border-radius:8px;';
      const status=h('p','', 'Belum diputar');status.setAttribute('role','status');status.style.cssText='font-size:.78rem;margin:0;color:#cbd5e1;';
      const actions=h('div','');actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap;';
      function reset(){stop(i);screen.replaceChildren(h('p','state','Pilih sumber dan tekan Putar.'));status.textContent='Belum diputar';}
      const source=h('a','btn btn-ghost','Buka sumber');source.target='_blank';source.rel='noopener noreferrer';
      function sync(){const cam=selected[i]!==''?cameras[Number(selected[i])]:undefined;const url=cam?safeHref(cam.openUrl||cam.url):'';source.hidden=!url.startsWith('https://');if(!source.hidden)source.href=url;else source.removeAttribute('href');reset();}
      async function play(){
        reset(); const cam=selected[i]!==''?cameras[Number(selected[i])]:undefined;if(!cam){status.textContent='Pilih sumber dahulu';return;}
        let active=true;let dispose=()=>{};cleanup.set(i,()=>{active=false;dispose();screen.replaceChildren();});
        const url=safeHref(cam.url);if(cam.type!=='youtube'&&!url.startsWith('https://')){status.textContent='Alamat HTTPS tidak valid';return;}
        status.textContent='Memuat sumber…';screen.replaceChildren();
        const fit=(e:HTMLElement)=>{e.style.cssText='width:100%;height:100%;max-height:none;position:absolute;inset:0;border:0;object-fit:contain;';screen.append(e)};
        if(cam.type==='iframe'||cam.type==='youtube'){
          const f=h('iframe');f.title=cam.name;f.referrerPolicy='no-referrer';f.allow='autoplay; fullscreen; picture-in-picture';f.allowFullscreen=true;f.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-forms');
          if(cam.type==='youtube'){
            let id=cam.url;if(!/^[\w-]{11}$/.test(id)){try{const u=new URL(cam.url);id=u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop()||''}catch{id=''}}
            if(!/^[\w-]{11}$/.test(id)){status.textContent='ID YouTube tidak valid';return;}
            f.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=1&mute=1&rel=0';
          }else f.src=url;
          f.onload=()=>{if(active)status.textContent='Portal dimuat · cek tayangan di layar'};
          f.onerror=()=>{if(active)status.textContent='Gagal memuat · buka sumber resmi'};
          fit(f);dispose=()=>{f.remove()};
        }else if(cam.type==='image'){
          const img=h('img');img.alt=cam.name;img.onload=()=>{if(active)status.textContent='Gambar diterima · '+clock()};img.onerror=()=>{if(active)status.textContent='Gambar tidak tersedia'};
          const tick=()=>{if(!document.hidden&&active)img.src=url+(url.includes('?')?'&':'?')+'_='+Date.now()};fit(img);tick();const timer=setInterval(tick,15000);dispose=()=>{clearInterval(timer);img.remove()};
        }else if(cam.type==='hls'){
          const v=h('video');v.controls=true;v.autoplay=true;v.muted=true;v.playsInline=true;fit(v);
          v.onplaying=()=>{if(active)status.textContent='Video diputar'};v.onerror=()=>{if(active)status.textContent='Video gagal · buka sumber resmi'};
          dispose=()=>{v.pause();v.removeAttribute('src');v.load();v.remove()};
          if(v.canPlayType('application/vnd.apple.mpegurl'))v.src=url;
          else try{const {default:Hls}=await import('hls.js');if(!active)return;if(!Hls.isSupported()){status.textContent='HLS tidak didukung';return;}const player=new Hls();player.on(Hls.Events.ERROR,(_,data)=>{if(active&&data.fatal){status.textContent='Siaran tidak tersedia';player.destroy()}});const old=dispose;dispose=()=>{player.destroy();old()};player.loadSource(url);player.attachMedia(v);}catch{if(active)status.textContent='Gagal memuat pemutar';}
        }
      }
      sel.addEventListener('change',()=>{selected[i]=sel.value;sync()});
      actions.append(btn('Putar',()=>{void play()}),btn('Stop',reset),btn('Layar penuh',()=>{if(tile.requestFullscreen)void tile.requestFullscreen().catch(()=>{status.textContent='Layar penuh tidak tersedia'})}),source);
      tile.append(head,screen,status,actions);stage.append(tile);sync();
    }
  }
  render();
  window.addEventListener('pagehide',stopAll);
}
setupCctv();

/* ================= X live (dimuat setelah klik) ================= */
function setupX() {
  const groupsEl = $('xGroups');
  const tabs = $('xTabs');
  const stage = $('xStage');
  const accounts = (cfg.x || []).filter((a) => /^\w{1,15}$/.test(a.handle));
  if (!accounts.length) { stage.replaceChildren(h('p', 'note', 'Belum ada akun. Tambahkan lewat admin: Pengaturan Sitrep.')); return; }
  const groups = [...new Set(accounts.map((a) => a.group || 'Akun'))];
  let group = groups[0];
  let handle = accounts.find((a) => (a.group || 'Akun') === group)!.handle;
  let loaded = false;
  const draw = () => {
    stage.replaceChildren();
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const a = h('a', 'twitter-timeline', `Posts oleh @${handle}`);
    a.href = `https://twitter.com/${handle}`;
    a.setAttribute('data-height', '520');
    a.setAttribute('data-dnt', 'true');
    a.setAttribute('data-theme', dark ? 'dark' : 'light');
    stage.append(a, h('p', 'note', 'Jika timeline tidak muncul, X mungkin membatasi tampilan di situs lain. Buka langsung di X: @' + handle));
    (window as any).twttr?.widgets?.load(stage);
  };
  const load = () => {
    if (loaded) return draw();
    loaded = true;
    const s = document.createElement('script');
    s.src = 'https://platform.twitter.com/widgets.js';
    s.async = true;
    s.onload = draw;
    s.onerror = () => { loaded = false; stage.replaceChildren(h('p', 'note err', 'Gagal memuat X.')); };
    document.head.append(s);
    draw();
  };
  const drawTabs = () => {
    tabs.replaceChildren();
    for (const acc of accounts.filter((a) => (a.group || 'Akun') === group)) {
      const b = h('button', '', acc.label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(acc.handle === handle));
      b.addEventListener('click', () => {
        handle = acc.handle;
        tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
        if (loaded) draw();
      });
      tabs.append(b);
    }
  };
  if (groups.length > 1) {
    for (const g of groups) {
      const b = h('button', '', g);
      b.type = 'button';
      b.setAttribute('aria-selected', String(g === group));
      b.addEventListener('click', () => {
        group = g;
        handle = accounts.find((a) => (a.group || 'Akun') === g)!.handle;
        groupsEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
        drawTabs();
        if (loaded) draw();
      });
      groupsEl.append(b);
    }
  } else groupsEl.hidden = true;
  drawTabs();
  $('xLoad').addEventListener('click', load);
}
// X account timeline replaced by native social monitor.

/* ================= TV live (YouTube resmi) ================= */

function setupTv() {
  const stage=$('tvStage'), tabs=$('tvTabs'), groups=$('tvGroups'), grid=$<HTMLButtonElement>('tvGrid'), dock=$<HTMLButtonElement>('tvDock'), search=$<HTMLInputElement>('tvSearch');
  const all=(cfg.tv||[]).filter(c=>Boolean(c.hls&&safeHref(c.hls))||Boolean(c.channelId&&/^UC[\w-]{20,24}$/.test(c.channelId)));
  if(!all.length){stage.textContent='Belum ada saluran.';return}
  let group=all[0].group,current=all[0],cleanups:(()=>void)[]=[],generation=0,gridMode=false;
  const official=(c:Tv)=>safeHref(c.officialUrl||'')||(c.channelId?'https://www.youtube.com/channel/'+c.channelId+'/live':'');
  function stop(){generation++;cleanups.forEach(fn=>fn());cleanups=[];stage.replaceChildren()}
  function player(c:Tv,host:HTMLElement,gen:number){
    const name=h('strong','tv-message',c.name), note=h('p','tv-message','Menghubungkan…'), box=h('div','tv-one');
    host.append(name,box,note,link('Situs resmi / sumber siaran',official(c)));
    let disposed=false,timer:number|undefined,detach=()=>{};
    const clear=()=>{if(timer!==undefined)window.clearTimeout(timer)};
    cleanups.push(()=>{disposed=true;clear();detach()});
    function youtube(){
      detach();clear();box.replaceChildren();
      if(disposed||gen!==generation)return;
      if(!c.channelId||c.embed===false){note.textContent='Siaran langsung di halaman tidak tersedia. Buka situs resmi.';return}
      const f=document.createElement('iframe');f.src='https://www.youtube.com/embed/live_stream?channel='+encodeURIComponent(c.channelId)+'&autoplay=1&mute=1&playsinline=1&rel=0';f.title='Siaran '+c.name;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;box.append(f);note.textContent='Pemutar YouTube · ketersediaan ditentukan stasiun';detach=()=>f.remove();
    }
    if(!c.hls){youtube();return}
    const v=document.createElement('video');v.controls=true;v.muted=true;v.autoplay=true;v.playsInline=true;box.append(v);let failed=false;
    const fail=()=>{if(failed||disposed||gen!==generation)return;failed=true;youtube()};
    v.addEventListener('playing',()=>{clear();note.textContent='Siaran diputar · '+(c.provider||'HLS')});
    v.addEventListener('error',fail,{once:true});
    timer=window.setTimeout(fail,15000);
    detach=()=>{v.pause();v.removeAttribute('src');v.load();v.remove()};
    if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=c.hls;v.play().catch(()=>{note.textContent='Tekan tombol play jika autoplay diblokir.'});return}
    void import('hls.js').then(({default:Hls})=>{
      if(disposed||failed||gen!==generation)return;
      if(!Hls.isSupported()){fail();return}
      const engine=new Hls({capLevelToPlayerSize:true,maxBufferLength:12,liveSyncDurationCount:3});
      const base=detach;detach=()=>{engine.destroy();base()};
      engine.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal)fail()});
      engine.on(Hls.Events.MANIFEST_PARSED,()=>{v.play().catch(()=>{note.textContent='Tekan play untuk memulai.'})});
      engine.loadSource(c.hls!);engine.attachMedia(v);
    }).catch(fail);
  }
  function play(multi=false){stop();gridMode=multi;grid.setAttribute('aria-pressed',String(multi));const gen=generation;const wrap=h('div',multi?'tv-grid':'');if(multi){for(const c of [current,...all.filter(x=>x!==current&&x.group===group),...all.filter(x=>x!==current&&x.group!==group)].filter(x=>x.hls||x.embed!==false).slice(0,4)){const cell=h('div','');wrap.append(cell);player(c,cell,gen)}}else player(current,wrap,gen);stage.append(wrap);const close=h('button','tv-dock-close','Kembali ke panel TV');close.type='button';close.hidden=!stage.classList.contains('tv-docked');close.onclick=()=>{stage.classList.remove('tv-docked');dock.setAttribute('aria-pressed','false');close.hidden=true};stage.append(close)}
  function draw(){tabs.replaceChildren();const q=search.value.toLocaleLowerCase('id').trim();for(const c of all.filter(x=>(q||x.group===group)&&(!q||x.name.toLocaleLowerCase('id').includes(q)))){const b=h('button','',c.name+(c.hls?' · HLS':c.embed===false?' · Link':' · YT'));b.type='button';b.setAttribute('aria-pressed',String(c===current));b.onclick=()=>{current=c;group=c.group;draw();play(false)};tabs.append(b)}if(!tabs.children.length)tabs.textContent='Tidak ada stasiun sesuai pencarian.'}
  for(const g of [...new Set(all.map(c=>c.group))]){const b=h('button','chip',g);b.type='button';b.onclick=()=>{group=g;search.value='';current=all.find(c=>c.group===g)!;draw();play(false)};groups.append(b)}
  search.oninput=draw;grid.onclick=()=>play(!gridMode);dock.onclick=()=>{if(gridMode)play(false);const on=stage.classList.toggle('tv-docked');dock.setAttribute('aria-pressed',String(on));const close=stage.querySelector<HTMLButtonElement>('.tv-dock-close');if(close)close.hidden=!on};$('tvStop').onclick=()=>{stop();stage.classList.remove('tv-docked');dock.setAttribute('aria-pressed','false');gridMode=false;grid.setAttribute('aria-pressed','false');stage.textContent='Siaran dihentikan. Pilih stasiun untuk memulai.'};
  draw();current=all.find(c=>c.hls&&c.group===group)||current;draw();play(false);
  window.addEventListener('pagehide',stop);
}
setupTv();


/* Native public post feed */
type NativePost={platform:string;id:string;name:string;handle:string;avatar?:string;text:string;t:number|null;url:string;likes?:number;reposts?:number;replies?:number;images?:{url:string;alt:string}[]};
function setupNativeSocial(){
 const feed=$('socialFeed'),sources=$('socialProviders'),stamp=$('socialStamp'),topics=$('socialTopics'),platform=$<HTMLSelectElement>('socialPlatform'),search=$<HTMLInputElement>('socialSearch'),refresh=$<HTMLButtonElement>('socialRefresh');
 let topic='nasional',rows:NativePost[]=[],seq=0,loadedTopic='',busy=false;
 function draw(){const q=search.value.trim().toLocaleLowerCase('id');const selected=rows.filter(p=>(!platform.value||p.platform===platform.value)&&(!q||[p.name,p.handle,p.text].join(' ').toLocaleLowerCase('id').includes(q)));feed.replaceChildren();if(!selected.length){feed.append(h('p','note','Belum ada postingan untuk filter ini. Periksa status sumber di atas.'));return}for(const p of selected){const card=h('article','sr-native-post'),head=h('div','sr-native-head'),meta=h('div');if(p.avatar&&safeHref(p.avatar).startsWith('https:')){const img=document.createElement('img');img.src=p.avatar;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';head.append(img)}meta.append(h('strong','',p.name||p.handle||p.platform),h('br'),h('small','',p.platform+' · '+(p.handle?'@'+p.handle+' · ':'')+(p.t?fmt(p.t):'Waktu tidak tersedia')));head.append(meta);card.append(head,h('p','',p.text));if(p.images?.length){const images=h('div','sr-native-images');for(const image of p.images){if(!safeHref(image.url).startsWith('https:'))continue;const img=document.createElement('img');img.src=image.url;img.alt=image.alt||'';img.loading='lazy';img.referrerPolicy='no-referrer';images.append(img)}card.append(images)}const counts=h('div','sr-native-metrics');for(const [label,value] of [['Suka',p.likes],['Repost',p.reposts],['Balasan',p.replies]] as [string,number|undefined][]){if(typeof value==='number')counts.append(h('span','',label+' '+value.toLocaleString('id-ID')))}counts.append(link('Postingan asli',p.url));card.append(counts);feed.append(card)}}
 async function load(force=false){if(busy&&!force)return;const current=++seq;busy=true;refresh.disabled=true;stamp.textContent='Memperbarui…';if(loadedTopic!==topic){rows=[];feed.replaceChildren(h('p','note','Mengambil postingan…'))}try{const res=await fetch('/api/social?topic='+encodeURIComponent(topic),{signal:AbortSignal.timeout(18000)});if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();if(current!==seq)return;const state:Record<string,string>={ok:'tersedia',not_configured:'belum terhubung',rate_limited:'batas API',unavailable:'gangguan sumber',warming:'memuat feed',empty_upstream:'server terhubung · belum ada post',source_blocked:'akses sumber dibatasi',source_timeout:'sumber terlalu lama merespons',worker_error:'gangguan pemrosesan'};sources.replaceChildren(...(data.sources||[]).map((s:any)=>h('span','sr-source-status',s.platform+' · '+(state[s.status]||s.status)+(s.status==='ok'?' · '+s.count+' post'+(s.mode==='curated'?' · feed akun pilihan':s.mode==='osint_snapshot'?' · OSINT':''):''))));const anyOk=(data.sources||[]).some((s:any)=>s.status==='ok');if(anyOk){rows=Array.isArray(data.posts)?data.posts:[];loadedTopic=topic;draw();stamp.textContent=rows.length+' post · '+clock(Number(data.fetchedAt)||Date.now())+' WIB';healthSet('Sosial','OK '+clock())}else{stamp.textContent='Sumber belum tersedia';healthSet('Sosial','tidak tersedia');if(loadedTopic!==topic||!rows.length)feed.replaceChildren(h('p','note','Belum ada sumber yang terhubung. Tidak ada postingan buatan.'))}}catch{if(current===seq){stamp.textContent='Gagal memperbarui · data terakhir jika tersedia';healthSet('Sosial','tidak tersedia');if(!rows.length)feed.replaceChildren(h('p','note','Feed belum dapat dimuat. Coba perbarui.'))}}finally{if(current===seq){busy=false;refresh.disabled=false}}}
 topics.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-topic]');if(!b)return;topic=b.dataset.topic||'nasional';topics.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));void load(true)});platform.onchange=draw;search.oninput=draw;refresh.onclick=()=>void load(true);void load();setInterval(()=>{if(!document.hidden)void load()},300000);
}
setupNativeSocial();



/* ================= Tren pencarian (Google Trends) ================= */
async function loadTrends() {
  const list = $('trendList');
  try {
    const j = await getJson('/api/trends');
    list.replaceChildren();
    for (const it of j.items as { q: string; traffic: string; t: number | null; news: { title: string; url: string; src: string } | null }[]) {
      const li = h('li');
      const top = h('div', 'trend-q');
      top.append(h('strong', '', it.q), h('span', '', it.traffic ? it.traffic + ' pencarian' : ''));
      li.append(top);
      if (it.news?.title) {
        const m = h('div', 'm');
        m.append(link(it.news.title, it.news.url));
        if (it.news.src) m.append(h('span', '', it.news.src));
        li.append(m);
      }
      list.append(li);
    }
    $('trendStamp').textContent = 'Diperbarui ' + clock();
  } catch {
    errorItem(list, 'Tren pencarian belum bisa dimuat.', loadTrends);
  }
}

/* ================= Notifikasi gempa (hanya saat halaman terbuka) ================= */
function setupNotif() {
  const b = $<HTMLButtonElement>('srNotif');
  if (!('Notification' in window)) { b.hidden = true; return; }
  const label = () => { b.textContent = notifOn ? 'Notifikasi gempa M ≥ 5 aktif' : 'Aktifkan notifikasi gempa'; };
  try { notifOn = localStorage.getItem('sitrep-notif') === '1' && Notification.permission === 'granted'; } catch {}
  label();
  b.addEventListener('click', async () => {
    if (notifOn) { notifOn = false; try { localStorage.setItem('sitrep-notif', '0'); } catch {} label(); return; }
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    notifOn = p === 'granted';
    try { localStorage.setItem('sitrep-notif', notifOn ? '1' : '0'); } catch {}
    label();
    if (notifOn) b.title = 'Notifikasi hanya muncul selama halaman Sitrep terbuka di peramban.';
  });
}
setupNotif();

/* ================= Jadwal pembaruan ================= */
every(loadManaged, 2 * 60 * 1000);
$('srRefresh').addEventListener('click',()=>{void Promise.allSettled([loadManaged(),loadGempa(),loadCuaca(),loadWire(),loadHot(),loadSipongi(),loadTrends(),loadMetar(),windCb.checked?map.tactical?.refreshWind():undefined])});
every(loadGempa, 2 * 60 * 1000);
every(loadCuaca, 5 * 60 * 1000);
every(loadWire, 2 * 60 * 1000);
every(loadHot, 15 * 60 * 1000);
every(loadTrends, 10 * 60 * 1000);
every(loadMetar,10*60*1000);
every(loadSipongi,10*60*1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadGempa(); loadWire(); } });
