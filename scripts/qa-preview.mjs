// Read-only smoke checks against a Faktavia preview.
import assert from 'node:assert/strict';
const raw=process.argv[2];
if(!raw){console.error('Usage: node scripts/qa-preview.mjs https://<preview-host>');process.exit(2)}
const base=new URL(raw);
if(base.protocol!=='https:'||!/^(?:(?:[a-z0-9-]+\.)?faktavia-preview\.pages\.dev|faktavia-[a-z0-9-]+-faktavia\.vercel\.app)$/.test(base.hostname)||base.username||base.password||base.port||base.search||base.hash)throw Error('Use an explicit Faktavia preview deployment URL');
let failed=0;
async function check(name,fn){try{await fn();console.log('PASS '+name)}catch{failed++;console.error('FAIL '+name)}}
async function get(path,status=200){const r=await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(20000)});assert.equal(r.status,status);return r.text()}
await check('Homepage and preview robots',async()=>{const h=await get('/');assert.match(h,/<meta[^>]+name="robots"[^>]+content="noindex/);assert.match(h,/<link[^>]+rel="canonical"[^>]+https:\/\/faktavia\.web\.id\//)});
await check('Newsroom sections and noindex',async()=>{const h=await get('/newsroom/');for(const id of ['research','aiStudio','socialDesk','login'])assert.ok(h.includes('id="'+id+'"'));assert.match(h,/noindex/)});
await check('SITREP',async()=>{const h=await get('/sitrep/');for(const id of ['unifiedCanvas','tacticalMap','mode2d','mode3d','tacticalPresets','lyWind','lyCluster','lyHeat','lyAirport','lyPort','lyCamera','lySipongi','sipongiConfidence','hotSensor'])assert.ok(h.includes('id="'+id+'"'));assert.ok(!h.includes('<option>Threads</option>'))});
await check('Sitemap private routes excluded',async()=>{const index=await get('/sitemap-index.xml');const locations=[...index.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]));assert.ok(locations.length);for(const loc of locations){assert.equal(loc.origin,'https://faktavia.web.id');const xml=await get(loc.pathname);assert.doesNotMatch(xml,/\/(?:newsroom|admin|cari|tersimpan)(?:\/|<)/)}});
await check('RSS',async()=>{assert.match(await get('/rss.xml'),/<rss[\s>]/)});
await check('FX history',async()=>{const x=JSON.parse(await get('/api/market-fx'));assert.equal(x.items.length,8);assert.ok(x.items.every(v=>Number.isFinite(v.idr)&&v.idr>0&&Array.isArray(v.history)&&v.history.length>=2))});
await check('AI rejects GET',async()=>{await get('/api/newsroom-ai',405)});
await check('Newsletter rejects unauthenticated GET',async()=>{await get('/api/newsletter-provider',401)});
await check('Satellite rejects invalid date',async()=>{await get('/api/globe-satellite?date=invalid',400)});
if(base.hostname.endsWith('.pages.dev'))await check('Unknown Pages API returns 404',async()=>{await get('/api/qa-unknown-endpoint',404)});
await check('Social response and both provider health',async()=>{const x=JSON.parse(await get('/api/social'));assert.ok(Array.isArray(x.sources)&&Array.isArray(x.posts));assert.deepEqual(x.sources.map(s=>s.platform).sort(),['Bluesky','X']);assert.ok(x.posts.every(p=>['X','Bluesky'].includes(p.platform)));for(const s of x.sources){assert.equal(s.status,'ok');assert.ok(Number.isSafeInteger(s.count)&&s.count>0)};assert.ok(x.posts.length>0)});
await check('BMKG and wire response shape',async()=>{for(const path of ['/api/gempa','/api/wire'])assert.ok(Array.isArray(JSON.parse(await get(path)).items))});
await check('FIRMS configured and returns points',async()=>{const x=JSON.parse(await get('/api/hotspot'));assert.ok(Array.isArray(x.points)&&x.points.length<=1500);assert.equal(x.sources.length,4);assert.ok(x.sources.some(s=>s.status==='ok'))});
await check('SiPongi preview response',async()=>{const x=JSON.parse(await get('/api/sipongi'));assert.equal(x.source,'SIPONGI KEMENHUT');assert.equal(x.periodHours,24);assert.ok(Array.isArray(x.points)&&x.points.length<=500&&x.total>=x.points.length);assert.ok(x.points.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)));assert.ok(!x.stale)});
console.log(failed?failed+' checks failed':'All smoke checks passed');
process.exitCode=failed?1:0;
