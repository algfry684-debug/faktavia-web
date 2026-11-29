import { send, UA } from './_lib.js';
import { osintEnabled, osintFeed } from './_osint.js';
// Fixed topics keep upstream requests bounded. Paid providers require an explicit enable flag.
const TOPICS={nasional:'Indonesia',politik:'politik Indonesia',ekonomi:'ekonomi Indonesia',bencana:'bencana Indonesia',teknologi:'teknologi Indonesia',internasional:'berita internasional',olahraga:'olahraga Indonesia'};
const text=v=>typeof v==='string'?v.slice(0,6000):'';
const date=v=>{const t=Date.parse(v);return Number.isFinite(t)?t:null};
function https(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
async function json(u,token){const r=await fetch(u,{headers:{'User-Agent':UA,Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{})},signal:AbortSignal.timeout(10000)});if(!r.ok)throw Object.assign(new Error('Upstream HTTP '+r.status),{status:r.status});return r.json()}
function normalizeBsky(posts){
 return posts.filter(p=>p.author?.did&&p.uri&&p.record?.text&&!p.labels?.some(l=>['porn','sexual','graphic-media','!hide'].includes(l.val))).map(p=>({platform:'Bluesky',id:p.uri,name:text(p.author.displayName||p.author.handle),handle:text(p.author.handle),avatar:https(p.author.avatar),text:text(p.record.text),t:date(p.record.createdAt||p.indexedAt),url:'https://bsky.app/profile/'+encodeURIComponent(p.author.did)+'/post/'+encodeURIComponent(p.uri.split('/').pop()),likes:p.likeCount,reposts:p.repostCount,replies:p.replyCount,images:(p.embed?.images||[]).slice(0,4).map(i=>({url:https(i.thumb),alt:text(i.alt)})).filter(i=>i.url)}));
}
async function bluesky(q){
 const u=new URL('https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts');u.searchParams.set('q',q);u.searchParams.set('limit','30');u.searchParams.set('sort','latest');u.searchParams.set('lang','id');
 try{const j=await json(u);return {posts:normalizeBsky(j.posts||[]),mode:'search'}}catch(original){
 // Public account feed fallback, explicitly labeled. ANTARA mirror is not presented as an official account.
 const actors=q==='berita internasional'?['us.theguardian.com','reutersinstitute.bsky.social']:['antara-poster.bsky.social'];
 const results=await Promise.allSettled(actors.map(async actor=>{const url=new URL('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed');url.searchParams.set('actor',actor);url.searchParams.set('limit','30');url.searchParams.set('filter','posts_no_replies');const j=await json(url);return (j.feed||[]).map(x=>x.post)}));
 if(!results.some(r=>r.status==='fulfilled'))throw original;
 const keywords={'politik Indonesia':/politik|dpr|presiden|menteri|pemilu|kabinet/i,'ekonomi Indonesia':/ekonomi|rupiah|investasi|saham|bisnis|perdagangan/i,'bencana Indonesia':/gempa|banjir|bencana|longsor|kebakaran|cuaca/i,'teknologi Indonesia':/teknologi|digital|internet|artificial intelligence|kecerdasan buatan/i,'olahraga Indonesia':/olahraga|sepak bola|atlet|liga|timnas|badminton/i};
 const posts=normalizeBsky(results.flatMap(r=>r.status==='fulfilled'?r.value:[])).filter(p=>!keywords[q]||keywords[q].test(p.text));return {posts,mode:'curated'};
 }
}
async function x(q){
 const u=new URL('https://api.x.com/2/tweets/search/recent');u.searchParams.set('query',q+' lang:id -is:retweet');u.searchParams.set('max_results','20');u.searchParams.set('tweet.fields','created_at,author_id,public_metrics,possibly_sensitive');u.searchParams.set('expansions','author_id');u.searchParams.set('user.fields','name,username,profile_image_url');
 const j=await json(u,process.env.SITREP_X_BEARER);const users=new Map((j.includes?.users||[]).map(a=>[a.id,a]));
 return (j.data||[]).filter(p=>!p.possibly_sensitive&&/^\d+$/.test(p.id)).map(p=>{const a=users.get(p.author_id)||{};return {platform:'X',id:p.id,name:text(a.name||a.username),handle:text(a.username),avatar:https(a.profile_image_url),text:text(p.text),t:date(p.created_at),url:'https://x.com/i/web/status/'+p.id,likes:p.public_metrics?.like_count,reposts:p.public_metrics?.retweet_count,replies:p.public_metrics?.reply_count,images:[]}});
}
async function threads(q){
 const u=new URL('https://graph.threads.net/v1.0/keyword_search');u.searchParams.set('q',q);u.searchParams.set('search_type','RECENT');u.searchParams.set('fields','id,text,username,permalink,timestamp');u.searchParams.set('limit','20');
 const j=await json(u,process.env.SITREP_THREADS_TOKEN);
 return (j.data||[]).filter(p=>https(p.permalink)&&p.text).map(p=>({platform:'Threads',id:text(p.id),name:text(p.username),handle:text(p.username),text:text(p.text),t:date(p.timestamp),url:https(p.permalink),images:[]}));
}
export default async function handler(req,res){
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 const topic=typeof req.query?.topic==='string'?req.query.topic:'nasional';if(!Object.hasOwn(TOPICS,topic))return send(res,400,{error:'Unknown topic'});
 const q=TOPICS[topic], useOsint=osintEnabled();
 // Threads can use an independently authorized API without changing the working X collector.
 const officialThreads=process.env.VERCEL_ENV==='preview'&&process.env.SITREP_THREADS_ENABLED==='true'&&!!process.env.SITREP_THREADS_TOKEN;
 const providers=[['Bluesky',true,bluesky],['X',useOsint||(process.env.SITREP_X_ENABLED==='true'&&!!process.env.SITREP_X_BEARER),useOsint?q=>osintFeed('X',q):x],['Threads',officialThreads||useOsint,officialThreads?threads:q=>osintFeed('Threads',q)]];
 const results=await Promise.all(providers.map(async ([platform,enabled,fn])=>{if(!enabled)return {platform,status:'not_configured',posts:[]};try{return {platform,status:'ok',...await (async()=>{const result=await fn(q);return Array.isArray(result)?{posts:result,mode:'search'}:result})()}}catch(e){return {platform,status:e.status===429?'rate_limited':'unavailable',posts:[]}}}));
 const seen=new Set(),authors=new Map(),posts=results.flatMap(r=>r.posts).sort((a,b)=>(b.t||0)-(a.t||0)).filter(p=>{const key=p.platform+':'+p.id,author=p.platform+':'+p.handle;if(seen.has(key)||(authors.get(author)||0)>=4)return false;seen.add(key);authors.set(author,(authors.get(author)||0)+1);return true}).slice(0,60);
 send(res,200,{topic,fetchedAt:Date.now(),sources:results.map(({platform,status,posts,mode,diagnostics})=>({platform,status,count:posts.length,mode,...(diagnostics?{diagnostics}:{})})),posts},(useOsint||officialThreads)?'private, no-store':'public, s-maxage=300, stale-while-revalidate=300');
}
