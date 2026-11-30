import assert from 'node:assert/strict';
import {serializeArticle,slugOK,coverURL,readFrontmatter} from '../api/_publication-format.js';
const row={id:'00000000-0000-0000-0000-000000000001',slug:'uji-publikasi',category:'nasional',title:'Uji',description:'Uji ringkas',format:'Regular News',status:'published',publish_at:'2026-11-29T00:00:00Z',body_format:'html',body:'<h2>Judul</h2><p><strong>Tebal</strong> <a href="https://example.org">Sumber</a><script>danger()</script></p>',seo_title:'SEO Uji'};
const content=serializeArticle(row,{now:Date.parse('2026-11-30T00:00:00Z')});
assert.match(content,/## Judul/);assert.match(content,/\*\*Tebal\*\*/);assert.doesNotMatch(content,/danger\(\)/);assert.match(content,/https:\/\/example.org/);assert.equal(readFrontmatter(content).data.seoTitle,'SEO Uji');assert.equal(slugOK('../evil'),false);assert.throws(()=>coverURL('https://example.supabase.co/storage/v1/object/sign/private?token=x'));assert.throws(()=>serializeArticle({...row,status:'draft'}));assert.equal(readFrontmatter(serializeArticle({...row,status:'archived'},{archived:true,existing:content})).data.draft,true);
console.log('Newsroom V4 format fixtures passed');
