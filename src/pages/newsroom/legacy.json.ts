import {getPosts,CAT_SLUG} from '../../lib/site';
import index from '../../data/newsroom-legacy-index.json';
export async function GET(){
 const posts=await getPosts();
 const items=posts.filter(p=>Object.hasOwn(index.blobs,p.id)).map(p=>({slug:p.id,title:p.data.title,description:p.data.description,category:CAT_SLUG[p.data.category],format:p.data.format,body:p.body||'',cover_url:p.data.image||'',cover_caption:p.data.imageCaption||'',seo_title:p.data.seoTitle||'',seo_description:p.data.seoDescription||''}));
 return new Response(JSON.stringify({sourceCommit:index.sourceCommit,items}),{headers:{'Content-Type':'application/json; charset=utf-8','X-Robots-Tag':'noindex'}});
}
