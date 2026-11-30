import assert from 'node:assert/strict';
import {presets,presetState,controlledLayers,matchingPreset} from '../src/scripts/tactical-presets.mjs';
for(const key of Object.keys(presets)){
 const state=presetState(key);assert.equal(Object.keys(state).length,controlledLayers.length);assert.equal(state.lySipongi,false);assert.equal(matchingPreset(id=>state[id]),key);
}
assert.equal(presetState('constructor'),null);assert.equal(presetState('unknown'),null);assert.equal(matchingPreset(()=>false),'custom');assert.equal(presetState('weather').lyWind,true);assert.equal(presetState('transport').lyAirport,true);
console.log('Tactical preset fixtures passed');
