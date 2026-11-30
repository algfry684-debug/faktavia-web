import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const categories = Object.fromEntries([
['nasional','Nasional'],['politik','Politik'],['hukum-kriminal','Hukum & Kriminal'],['daerah','Daerah'],['internasional','Internasional'],['ekonomi','Ekonomi'],['finansial','Finansial'],['teknologi','Teknologi'],['pendidikan','Pendidikan'],['karier','Karier'],['gaya-hidup','Gaya Hidup'],['entertainment','Entertainment'],['kesehatan','Kesehatan'],['olahraga','Olahraga'],['gaming-esports','Gaming & Esports'],['travel-kuliner','Travel & Kuliner'],['lingkungan-sains','Lingkungan & Sains'],['cek-fakta','Cek Fakta'],['explainer','Explainer'],['opini','Opini']
]);
const formats = ['Regular News','Brief','Explainer','Shorts','Visual','Check'];
function required(v,n,max) {
 if(typeof v!=='string'||!v.trim()||v.length>max||v.includes('\0'))throw Error('Invalid '+n);
 return v.trim();
}
// Preserve text safely: no raw HTML, Markdown links, images, or executable markup.
function escapeText(text) {
 return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
   .replace(/[\\\x60*_[\]#!|~]/g,'\\$&')
   .replace(/^(\s*)([-+]|\d+[.)])(?=\s)/gm,(_,space,marker)=>space+marker.replace(/[-+.)]/g,'\\$&'));
}
export function preparePublication(p,now=Date.now()) {
 if(!p||p.schema!==1||p.status!=='published')throw Error('Only published CMS packages are accepted');
 if(typeof p.slug!=='string'||p.slug.length>120||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug))throw Error('Invalid slug');
 if(!Object.hasOwn(categories,p.category)||!formats.includes(p.format))throw Error('Invalid category or format');
 if(typeof p.publishAt!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(p.publishAt)||!/(?:Z|[+-]\d{2}:\d{2})$/.test(p.publishAt))throw Error('Invalid publication timestamp');
 const date=Date.parse(p.publishAt);if(!Number.isFinite(date)||date>now)throw Error('Article is not due for publication');
 if(p.cover_path||p.coverPath)throw Error('Private media cannot be published');
 const data={title:required(p.title,'title',300),description:required(p.description,'description',2000),category:categories[p.category],date:new Date(date).toISOString(),author:'Redaksi Faktavia',format:p.format,draft:false};
 if(p.coverUrl){
   const u=new URL(required(p.coverUrl,'cover URL',2000));
   if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||/\.supabase\.co$/i.test(u.hostname)||/\/(?:authenticated|sign)\//i.test(u.pathname))throw Error('Use a reviewed public HTTPS cover without credentials or signed URL');
   data.image=u.href;
   if(p.coverCaption)data.imageCaption=required(p.coverCaption,'cover caption',1000);
 }
 const body=required(p.bodyText,'body',100000).replace(/\r\n?/g,'\n').replace(/[\t ]+/g,' ').split(/\n{2,}/).map(s=>escapeText(s.replace(/\n/g,' ').trim())).filter(Boolean).join('\n\n');
 const content='---\n'+Object.entries(data).map(([k,v])=>k+': '+JSON.stringify(v)).join('\n')+'\n---\n\n'+body+'\n';
 return {slug:p.slug,content};
}
async function main(){
 const [input,confirmation,...extra]=process.argv.slice(2);
 if(!input||confirmation!=='--reviewed-preview'||extra.length)throw Error('Usage: node scripts/import-newsroom-publication.mjs <package.json> --reviewed-preview');
 const p=JSON.parse(await readFile(input,'utf8'));
 const {slug,content}=preparePublication(p);
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'../src/content/berita');
 const names=await readdir(root,{recursive:true});
 if(names.some(n=>basename(n,'.md')===slug&&n.endsWith('.md')))throw Error('Slug already exists; review revision manually');
 await writeFile(resolve(root,slug+'.md'),content,{flag:'wx'});
 console.log('Created reviewed preview article file. Review diff and build before release.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1});
