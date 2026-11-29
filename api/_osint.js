// Adapter to a separately hosted, authorized SITREP OSINT instance.
// Preview only. Never forward browser credentials or expose the upstream token.
// Upstream MUST be configured to collect public posts only.
const TOPIC_WORDS={
 'politik Indonesia':/\b(politik|pemilu|pilkada|presiden|dpr|menteri|kabinet|partai)\b/i,
 'ekonomi Indonesia':/\b(ekonomi|rupiah|saham|investasi|inflasi|bisnis|pangan)\b/i,
 'bencana Indonesia':/\b(bencana|banjir|gempa|longsor|kebakaran|cuaca|erupsi)\b/i,
 'teknologi Indonesia':/\b(teknologi|digital|internet|siber|ai|komputer)\b/i,
 'berita internasional':/\b(internasional|global|asean|pbb|dunia|diplomasi|luar negeri)\b/i,
 'olahraga Indonesia':/\b(olahraga|timnas|sepak bola|liga|atlet|badminton)\b/i
};
const str=(v,n=6000)=>typeof v==='string'?v.slice(0,n):'';
const https=(s,hosts)=>{try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';if(hosts&&!hosts.includes(u.hostname))return '';return u.href}catch{return ''}};
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:undefined;
export function osintEnabled(){return process.env.VERCEL_ENV==='preview'&&process.env.SITREP_OSINT_ENABLED==='true'&&!!process.env.SITREP_OSINT_URL&&!!process.env.SITREP_OSINT_TOKEN}
export async function osintFeed(platform,q){
 if(!osintEnabled())throw new Error('OSINT not configured');
 const root=new URL(process.env.SITREP_OSINT_URL);
 if(root.protocol!=='https:'||root.username||root.password||root.port||root.pathname!=='/'||root.search||root.hash)throw new Error('Invalid OSINT origin');
 const endpoint=platform==='X'?'/api/x':'/api/threads';
 const res=await fetch(new URL(endpoint,root),{headers:{Accept:'application/json','x-sitrep-token':process.env.SITREP_OSINT_TOKEN},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Object.assign(new Error('OSINT upstream failed'),{status:res.status});
 const data=await res.json();
 if(!Array.isArray(data.posts))throw new Error('OSINT snapshot unavailable');
 const errors=[typeof data.err==='string'?data.err:'',...(Array.isArray(data.errs)?data.errs.slice(0,100).map(e=>typeof e?.err==='string'?e.err:''):[])];
 const flags={auth:errors.some(e=>/auth_token\s*\/\s*ct0 belum diisi/i.test(e)),blocked:errors.some(e=>/\b403\b|access denied|forbidden|challenge|login required|login wall/i.test(e)),limited:!!data.cooldown||errors.some(e=>/\b429\b|rate.?limit/i.test(e)),timeout:errors.some(e=>/timed?\s*out|timeout|ETIMEDOUT/i.test(e)),parse:errors.some(e=>/JSON valid|parse|no posts on the page|not found|no posts|private or have no posts/i.test(e)),worker:errors.some(e=>/python|worker|fatal|module not found|ModuleNotFoundError/i.test(e))};
 const sourceStatus=flags.auth?'not_configured':data.posts.length?'ok':flags.limited?'rate_limited':flags.blocked?'source_blocked':flags.timeout?'source_timeout':flags.worker?'worker_error':data.warming?'warming':data.ok===false?'empty_upstream':'ok';
 const diagnostics={upstream:'connected',received:data.posts.length,errorCount:errors.filter(Boolean).length,reason:flags.auth?'missing_x_session':flags.limited?'rate_limit':flags.blocked?'access_restricted':flags.timeout?'timeout':flags.worker?'worker_error':flags.parse?'no_parseable_public_posts':data.warming?'warming':data.posts.length?'none':'no_posts'};
 const now=Date.now(),posts=[];
 for(const p of data.posts.slice(0,1500)){
   if(!p||p.protected||p.private||p.is_private||p.isPrivate||p.visibility==='private'||p.possibly_sensitive)continue;
   const url=https(p.url||p.permalink,platform==='X'?['x.com','www.x.com','twitter.com','www.twitter.com']:['threads.com','www.threads.com','threads.net','www.threads.net']);
   if(!url)continue;
   const path=new URL(url).pathname;
   if(platform==='X'?!/\/status\/\d+(?:\/|$)/.test(path):!/\/(?:post|t)\/[A-Za-z0-9_-]+/.test(path))continue;
   const body=str(p.text);if(!body||TOPIC_WORDS[q]&&!TOPIC_WORDS[q].test(body))continue;
   const t=typeof p.ts==='number'?p.ts:Date.parse(p.created_at||p.timestamp||'');
   if(!Number.isFinite(t)||t>now+300000||now-t>48*3600000)continue;
   const handle=str(p.handle||p.username,100).replace(/^@/,'');
   posts.push({platform,id:str(String(p.id||url),500),name:str(p.name||p.username||handle,150),handle,avatar:https(p.avatar)||undefined,text:body,t,url,likes:number(p.likes),reposts:number(p.reposts),replies:number(p.replies),images:[]});
 }
 return {posts:posts.sort((a,b)=>b.t-a.t).slice(0,60),mode:'osint_snapshot',status:sourceStatus,diagnostics};
}
