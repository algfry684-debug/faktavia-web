// Bilinear interpolation of east/north vectors, not directions (avoids 359°/0° discontinuity).
export function sampleWind(g,lat,lon){
 if(!g||!Number.isFinite(lat)||!Number.isFinite(lon))return null;
 const x=(lon-g.west)/g.step,y=(lat-g.south)/g.step;
 if(x<0||y<0||x>g.nx-1||y>g.ny-1)return null;
 const i=Math.min(g.nx-2,Math.floor(x)),j=Math.min(g.ny-2,Math.floor(y)),a=x-i,b=y-j;
 const q=[g.vectors[j*g.nx+i],g.vectors[j*g.nx+i+1],g.vectors[(j+1)*g.nx+i],g.vectors[(j+1)*g.nx+i+1]];
 if(q.some(v=>!Array.isArray(v)||v.length!==2||v.some(n=>!Number.isFinite(n))))return null;
 return [0,1].map(k=>q[0][k]*(1-a)*(1-b)+q[1][k]*a*(1-b)+q[2][k]*(1-a)*b+q[3][k]*a*b);
}
export function validWind(g,now=Date.now()){
 return g?.source==='Open-Meteo'&&g.type==='model_estimate'&&g.heightM===10&&g.unit==='km/h'&&g.west===94&&g.south===-12&&g.step===4&&g.nx===13&&g.ny===6&&Number.isFinite(g.validAt)&&g.validAt<=now+900000&&g.validAt>=now-7200000&&Array.isArray(g.vectors)&&g.vectors.length===78&&g.vectors.every(v=>v===null||(Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=400)))&&g.vectors.filter(Boolean).length>=67;
}
