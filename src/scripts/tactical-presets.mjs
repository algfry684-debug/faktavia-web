// Presets intentionally omit permission-gated radar and SiPongi.
export const controlledLayers=['lyInsiden','lyGempa','lyCluster','lyHot','lyAir','lyWind','lySat','lyAirport','lyPort','lyCamera','lyHeat','lySipongi'];
export const presets={
 overview:['lyInsiden','lyGempa','lyCluster'],
 disaster:['lyInsiden','lyGempa','lyCluster','lyHot','lyHeat'],
 weather:['lyAir','lyWind','lySat'],
 transport:['lyAirport','lyPort','lyCamera'],
};
export function presetState(name){if(!Object.hasOwn(presets,name))return null;return Object.fromEntries(controlledLayers.map(id=>[id,presets[name].includes(id)]))}
export function matchingPreset(read){return Object.keys(presets).find(name=>controlledLayers.every(id=>!!read(id)===presets[name].includes(id)))||'custom'}
