import assert from 'node:assert/strict';
import {serializeArticle,slugOK,coverURL,readFrontmatter} from '../api/_publication-format.js';
const row={id:'00000000-0000-0000-0000-000000000001',slug:'uji-publikasi',category:'nasional',title:'Uji',description:'Uji ringkas',format:'Regular News',status:'published',publish_at:'2026-11-29T00:00:00Z',body_format:'html',body:'<h2>Judul</h2><p><strong>Tebal</strong> <a href="https://example.org">Sumber</a><script>danger()</script></p>',seo_title:'SEO Uji'};
const content=serializeArticle(row,{now:Date.parse('2026-11-30T00:00:00Z')});
assert.match(content,/## Judul/);assert.match(content,/\*\*Tebal\*\*/);assert.doesNotMatch(content,/danger\(\)/);assert.match(content,/https:\/\/example.org/);assert.equal(readFrontmatter(content).data.seoTitle,'SEO Uji');assert.equal(slugOK('../evil'),false);assert.throws(()=>coverURL('https://example.supabase.co/storage/v1/object/sign/private?token=x'));assert.throws(()=>serializeArticle({...row,status:'draft'}));assert.equal(readFrontmatter(serializeArticle({...row,status:'archived'},{archived:true,existing:content})).data.draft,true);
console.log('Newsroom V4 format fixtures passed');

const {default:handler}=await import('../api/_newsroom-publish.js');
function res(){return {code:0,setHeader(){},status(n){this.code=n;return this},send(s){this.data=JSON.parse(s);return this}}}
const savedEnv=Object.fromEntries(['VERCEL_ENV','VERCEL_GIT_COMMIT_REF','NEWSROOM_PUBLISH_ENABLED','NEWSROOM_GITHUB_TOKEN'].map(k=>[k,process.env[k]]));
try{process.env.VERCEL_ENV='production';let r=res();await handler({method:'POST',headers:{}},r);assert.equal(r.code,403);process.env.VERCEL_ENV='preview';process.env.VERCEL_GIT_COMMIT_REF='dev/faktavia-genz';r=res();await handler({method:'POST',headers:{}},r);assert.equal(r.code,401);delete process.env.NEWSROOM_PUBLISH_ENABLED;r=res();await handler({method:'POST',headers:{authorization:'Bearer '+ 'x'.repeat(80)}},r);assert.equal(r.code,503);r=res();await handler({method:'GET',headers:{}},r);assert.equal(r.code,405);console.log('Newsroom publication guard fixtures passed')}finally{for(const [k,v] of Object.entries(savedEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v}}

 // Full isolated publication protocol test: no real network, token or Git mutations.
const envKeys=['VERCEL_ENV','VERCEL_GIT_COMMIT_REF','NEWSROOM_PUBLISH_ENABLED','NEWSROOM_GITHUB_TOKEN','PUBLIC_NEWSROOM_URL','PUBLIC_NEWSROOM_KEY'];
const before=Object.fromEntries(envKeys.map(k=>[k,process.env[k]])),realFetch=globalThis.fetch;
const head='a'.repeat(40),base='b'.repeat(40),tree='c'.repeat(40),next='d'.repeat(40),db='https://orxufhuidjlxuimrujns.supabase.co';
const testRow={...row,updated_at:'2026-11-30T00:00:00Z',cover_path:null};
const request={method:'POST',headers:{authorization:'Bearer '+'x'.repeat(80)},body:{id:row.id,updatedAt:testRow.updated_at,action:'publish',confirm:true}};
let calls=[],staff='editor',articleRow=testRow,collision=false,staleOnRecheck=false,reads=0,conflict=false;
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
try{
 Object.assign(process.env,{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'dev/faktavia-genz',NEWSROOM_PUBLISH_ENABLED:'true',NEWSROOM_GITHUB_TOKEN:'fixture-only',PUBLIC_NEWSROOM_URL:db,PUBLIC_NEWSROOM_KEY:'fixture-only'});
 globalThis.fetch=async (url,options={})=>{
  const u=new URL(url),method=options.method||'GET',body=options.body?JSON.parse(options.body):null;calls.push({url:u.href,method,body});
  if(u.origin===db){
   if(u.pathname==='/auth/v1/user')return response({id:row.id,is_anonymous:false});
   if(u.pathname==='/rest/v1/staff_roles')return response([{role:staff}]);
   if(u.pathname==='/rest/v1/articles'){reads++;return response([{...articleRow,...(staleOnRecheck&&reads>1?{updated_at:'2026-11-30T01:00:00Z'}:{})}])}
  }
  if(u.origin==='https://api.github.com'){
   const p=u.pathname.replace('/repos/algfry684-debug/faktavia-web','');
   if(p==='/git/ref/heads/dev/faktavia-genz')return response({ref:'refs/heads/dev/faktavia-genz',object:{sha:head}});
   if(p==='/git/commits/'+head)return response({tree:{sha:base}});
   if(p==='/git/trees/'+base)return response({truncated:false,tree:collision?[{path:'src/content/berita/'+row.slug+'.md',sha:head,mode:'100644',type:'blob'}]:[]});
   if(p==='/git/trees'&&method==='POST'){assert.equal(body.base_tree,base);assert.equal(body.tree.length,2);assert.ok(body.tree.every(x=>x.path.startsWith('src/content/berita/')||x.path.startsWith('newsroom-publications/')));return response({sha:tree})}
   if(p==='/git/commits'&&method==='POST'){assert.deepEqual(body.parents,[head]);return response({sha:next})}
   if(p==='/git/refs/heads/dev/faktavia-genz'&&method==='PATCH'){assert.deepEqual(body,{sha:next,force:false});return response({},conflict?422:200)}
  }
  throw Error('Unexpected fixture call');
 };
 let r=res();await handler({...request,body:{action:'check'}},r);assert.equal(r.code,200);assert.equal(r.data.gitRead,true);assert.equal(r.data.writeVerified,false);assert.ok(calls.every(x=>x.method==='GET'));
 calls=[];r=res();await handler(request,r);assert.equal(r.code,200);assert.equal(r.data.commit,next);assert.equal(calls.filter(x=>x.method==='PATCH').length,1);
 staff='reporter';calls=[];r=res();await handler(request,r);assert.equal(r.code,403);assert.ok(calls.every(x=>x.url.startsWith(db)));
 staff='editor';articleRow={...testRow,status:'draft'};calls=[];r=res();await handler(request,r);assert.equal(r.code,409);assert.ok(calls.every(x=>x.url.startsWith(db)));
 articleRow=testRow;collision=true;calls=[];r=res();await handler(request,r);assert.equal(r.code,409);assert.ok(calls.every(x=>x.method==='GET'));
 collision=false;staleOnRecheck=true;reads=0;calls=[];r=res();await handler(request,r);assert.equal(r.code,409);assert.ok(!calls.some(x=>x.method==='PATCH'));
 staleOnRecheck=false;conflict=true;calls=[];r=res();await handler(request,r);assert.equal(r.code,409);
 delete process.env.NEWSROOM_GITHUB_TOKEN;calls=[];r=res();await handler({...request,body:{action:'check'}},r);assert.equal(r.code,200);assert.equal(r.data.ready,false);assert.ok(calls.every(x=>x.url.startsWith(db)));
 console.log('Newsroom mocked publication protocol passed (8 cases)');
}finally{globalThis.fetch=realFetch;for(const [k,v] of Object.entries(before)){if(v===undefined)delete process.env[k];else process.env[k]=v}}
