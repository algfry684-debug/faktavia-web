// Curated public infrastructure references, not live tracks or comprehensive registries.
export const airports=[
 ['WIII','CGK','Soekarno-Hatta',-6.126,106.656],
 ['WIMM','KNO','Kualanamu',3.638,98.871],
 ['WARR','SUB','Juanda',-7.380,112.787],
 ['WADD','DPS','I Gusti Ngurah Rai',-8.748,115.167],
 ['WAAA','UPG','Sultan Hasanuddin',-5.076,119.554],
 ['WAPP','AMQ','Pattimura',-3.710,128.089],
 ['WAJJ','DJJ','Dortheys Hiyo Eluay',-2.580,140.520],
 ['WATT','KOE','El Tari',-10.172,123.671]
].map(([icao,code,name,lat,lon])=>({icao,code,name,lat,lon,source:'https://ourairports.com/airports/'+icao+'/'}));
export const ports=[
 ['TPP','Tanjung Priok',-6.102,106.888,'https://pelindo.co.id/port/pelabuhan-tanjung-priok'],
 ['SUB','Tanjung Perak',-7.198,112.726,'https://pelindo.co.id/port/pelabuhan-tanjung-perak'],
 ['MAK','Makassar',-5.123,119.409,'https://pelindo.co.id/index.php/port/pelabuhan-makassar']
].map(([code,name,lat,lon,source])=>({code,name,lat,lon,source}));
export const regionalCameras=[{code:'DKI',name:'CCTV publik DKI Jakarta',lat:-6.21,lon:106.85,source:'https://jakcctv.jakarta.go.id/publik'}];
