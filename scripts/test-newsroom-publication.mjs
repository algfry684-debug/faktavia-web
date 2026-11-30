import assert from 'node:assert/strict';
import {preparePublication as prepare} from './import-newsroom-publication.mjs';
const fixture={schema:1,slug:'qa-fixture',category:'nasional',title:'Test: "title"',description:'Summary',bodyText:'First paragraph.\n\n<script>alert(1)</script> [unsafe](javascript:alert(1))',format:'Regular News',status:'published',publishAt:'2026-11-29T00:00:00Z'};
const now=Date.parse('2026-11-30T00:00:00Z');
const {slug,content}=prepare(fixture,now);
assert.equal(slug,'qa-fixture');assert.match(content,/category: "Nasional"/);assert.match(content,/draft: false/);assert.match(content,/&lt;script&gt;/);assert.ok(!content.includes('<script>'));assert.ok(!content.includes('[unsafe]('));
for(const change of [{status:'draft'},{status:'approved'},{publishAt:'2026-12-01T00:00:00Z'},{slug:'../escape'},{category:'unknown'},{coverPath:'private.jpg'},{coverUrl:'https://example.com/img.png?token=abc'},{coverUrl:'https://example.supabase.co/storage/v1/object/authenticated/a'},{bodyText:''}])assert.throws(()=>prepare({...fixture,...change},now));
assert.match(prepare({...fixture,coverUrl:'https://example.com/photo.jpg'},now).content,/image: "https:\/\/example.com\/photo.jpg"/);
console.log('Publication export fixtures passed');
