import {parseFragment} from 'parse5';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';
import {load as parseYaml,JSON_SCHEMA} from 'js-yaml';
const categories=Object.fromEntries([['nasional','Nasional'],['politik','Politik'],['hukum-kriminal','Hukum & Kriminal'],['daerah','Daerah'],['internasional','Internasional'],['ekonomi','Ekonomi'],['finansial','Finansial'],['teknologi','Teknologi'],['pendidikan','Pendidikan'],['karier','Karier'],['gaya-hidup','Gaya Hidup'],['entertainment','Entertainment'],['kesehatan','Kesehatan'],['olahraga','Olahraga'],['gaming-esports','Gaming & Esports'],['travel-kuliner','Travel & Kuliner'],['lingkungan-sains','Lingkungan & Sains'],['cek-fakta','Cek Fakta'],['explainer','Explainer'],['opini','Opini']]);
const formats=['Regular News','Brief','Explainer','Shorts','Visual','Check'];
export const slugOK=s=>typeof s==='string'&&s.length<=120&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
export const uuidOK=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const processor=unified().use(remarkParse).use(remarkStringify,{bullet:'-',fences:true});
const txt=value=>({type:'text',value:String(value??'')});
const safeLink=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
export function coverURL(s){if(!s)return '';if(/^\/uploads\/newsroom\/[a-f0-9-]{36}-[a-f0-9]{24}\.jpg$/.test(s)||(/^\/(?:uploads|assets)\/[a-zA-Z0-9._%() -]+$/.test(s)&&!s.includes('..')&&!/%(?:2f|5c|2e|00)/i.test(s)))return s;const u=safeLink(s);if(!u)throw Error('Cover harus URL HTTPS atau aset portal yang sah');const v=new URL(u);if(v.search||v.hash||v.port||/\.supabase\.co$/i.test(v.hostname)||/\/(?:authenticated|sign)\//i.test(v.pathname))throw Error('Cover tidak boleh privat atau bertoken');return u}
const blockTypes=new Set(['paragraph','heading','list','blockquote','code','thematicBreak']);
function blocks(nodes){const out=[];let inline=[];const flush=()=>{if(inline.some(n=>n.type!=='text'||n.value.trim()))out.push({type:'paragraph',children:inline});inline=[]};for(const n of nodes){if(blockTypes.has(n.type)){flush();out.push(n)}else if(n.type!=='listItem')inline.push(n)}flush();return out}
function htmlAst(source){
 const walk=n=>{
  if(n.nodeName==='#text')return [txt(n.value)];
  const tag=n.tagName;if(!tag||['script','style','iframe','object','embed','svg','math','template','img','video','audio'].includes(tag))return [];
  const c=(n.childNodes||[]).flatMap(walk);
  if(tag==='br')return [{type:'break'}];
  if(['b','strong','i','em'].includes(tag))return [{type:['b','strong'].includes(tag)?'strong':'emphasis',children:c}];
  if(tag==='a'){const url=safeLink(n.attrs?.find(a=>a.name==='href')?.value);return url?[{type:'link',url,children:c}]:c}
  if(/^h[1-6]$/.test(tag))return [{type:'heading',depth:Math.max(2,Number(tag[1])),children:c}];
  if(tag==='li')return [{type:'listItem',children:blocks(c)}];
  if(tag==='ul'||tag==='ol')return [{type:'list',ordered:tag==='ol',start:tag==='ol'?1:null,children:c.filter(x=>x.type==='listItem')}];
  if(tag==='blockquote')return [{type:'blockquote',children:blocks(c)}];
  if(tag==='p'||tag==='div')return blocks(c);
  return c;
 };return {type:'root',children:blocks(parseFragment(source).childNodes.flatMap(walk))};
}
function safeNode(n){
 if(!n||typeof n.type!=='string')return [];
 if(n.type==='html')return []; // raw HTML is never emitted
 if(n.type==='text'||n.type==='inlineCode')return [{type:n.type,value:String(n.value??'')}];
 if(n.type==='code')return [{type:'code',lang:null,meta:null,value:String(n.value??'')}];
 if(n.type==='break'||n.type==='thematicBreak')return [{type:n.type}];
 const children=(n.children||[]).flatMap(safeNode);
 if(n.type==='link'){const url=safeLink(n.url);return url?[{type:'link',url,children}]:children}
 if(n.type==='image'||n.type==='imageReference')return n.alt?[txt(n.alt)]:[];
 if(n.type==='linkReference')return children;
 if(n.type==='heading')return [{type:'heading',depth:Math.max(2,Math.min(6,Number(n.depth)||2)),children}];
 if(n.type==='list')return [{type:'list',ordered:!!n.ordered,start:n.ordered?Math.max(1,Math.min(10000,Number(n.start)||1)):null,children:children.filter(x=>x.type==='listItem')}];
 if(['root','paragraph','strong','emphasis','blockquote','listItem'].includes(n.type))return [{type:n.type,children}];
 return children;
}
function required(s,label,max){if(typeof s!=='string'||!s.trim()||s.length>max||s.includes('\0'))throw Error(label+' tidak valid');return s.trim()}
export function readFrontmatter(raw){const m=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);if(!m)throw Error('Frontmatter tidak valid');return {data:parseYaml(m[1],{schema:JSON_SCHEMA}),body:raw.slice(m[0].length)}}
export function serializeArticle(row,{cover='',existing=null,now=Date.now(),archived=false}={}){
 if(!uuidOK(row.id)||!slugOK(row.slug)||!Object.hasOwn(categories,row.category)||!formats.includes(row.format))throw Error('Identitas, kanal atau format tidak valid');
 if(!archived&&(row.status!=='published'||!Number.isFinite(Date.parse(row.publish_at))||Date.parse(row.publish_at)>now))throw Error('Artikel belum disetujui untuk terbit');
 const prev=existing?readFrontmatter(existing):null;
 if(archived){if(!prev||row.status!=='archived')throw Error('Arsip tidak valid');return write({...prev.data,draft:true},prev.body)}
 const body=required(row.body,'Isi',100000);
 const ast=row.body_format==='html'?htmlAst(body):processor.parse(body);
 const cleaned=safeNode(ast)[0];const markdown=processor.stringify(cleaned).trim();
 if(!markdown.trim()||processor.parse(markdown).children.some(n=>n.type==='html'))throw Error('Isi publik kosong atau tidak aman');
 const keep={};if(prev)for(const k of ['author','date','featured','popular','verdict','whyItMatters','impact'])if(prev.data[k]!==undefined)keep[k]=prev.data[k];
 const data={...keep,title:required(row.title,'Judul',300),description:required(row.description,'Ringkasan',2000),category:categories[row.category],date:keep.date?new Date(keep.date).toISOString():new Date(row.publish_at).toISOString(),author:keep.author||'Redaksi Faktavia',format:row.format,draft:false};
 if(cover){data.image=coverURL(cover);if(row.cover_caption)data.imageCaption=required(row.cover_caption,'Kredit foto',1000)}
 if(row.seo_title)data.seoTitle=required(row.seo_title,'SEO title',120);
 if(row.seo_description)data.seoDescription=required(row.seo_description,'SEO description',320);
 return write(data,markdown);
}
function write(data,body){return '---\n'+Object.entries(data).map(([k,v])=>{if(!/^[a-zA-Z][a-zA-Z0-9]*$/.test(k)||!['string','boolean','number'].includes(typeof v))throw Error('Metadata tidak didukung');return k+': '+JSON.stringify(v)}).join('\n')+'\n---\n\n'+body.trim()+'\n'}
