// Group actual observations in projected screen cells, without inventing positions.
export function validPoint(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=85.051129&&Math.abs(p[1])<=180}
export function clusterIncidents(markers,project,cell=52){
 const buckets=new Map();
 for(const m of markers){
  if(!validPoint(m.point))continue;
  const p=project(m.point);if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
  const key=Math.floor(p.x/cell)+':'+Math.floor(p.y/cell);
  let g=buckets.get(key);if(!g){g={members:[],lat:0,lon:0};buckets.set(key,g)}
  g.members.push(m);g.lat+=m.point[0];g.lon+=m.point[1];
 }
 return [...buckets.values()].map(g=>({members:g.members,point:[g.lat/g.members.length,g.lon/g.members.length]}));
}
