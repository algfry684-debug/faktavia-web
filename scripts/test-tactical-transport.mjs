import assert from 'node:assert/strict';
import {airports,ports,regionalCameras} from '../src/data/transport.mjs';
import {normalizeMetar} from '../api/_metar.js';
const now=Date.parse('2026-11-30T08:00:00Z');
const a={icaoId:'WIII',obsTime:now/1000-1200,temp:30,wspd:6,wdir:270,fltCat:'VFR',rawOb:'WIII observation'};
const r=normalizeMetar([a,{...a,obsTime:a.obsTime-100},{...a,icaoId:'XXXX'},{...a,icaoId:'WADD',obsTime:now/1000-20000},{...a,icaoId:'WIMM',temp:'30',wdir:'VRB'}],now);
assert.equal(airports.length,8);assert.equal(ports.length,3);assert.equal(regionalCameras.length,1);assert.equal(r.items.length,2);assert.equal(r.items[0].observedAt,a.obsTime*1000);assert.equal(r.items[1].tempC,null);assert.equal(r.items[1].windFromDeg,null);
assert.throws(()=>normalizeMetar({},now));console.log('Transport fixtures passed');
