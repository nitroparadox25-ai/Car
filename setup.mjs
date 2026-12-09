import fs from 'node:fs/promises';
const jolt='./node_modules/jolt-physics',three='./node_modules/three';
const a=JSON.parse(await fs.readFile(jolt+'/package.json','utf8')),b=JSON.parse(await fs.readFile(three+'/package.json','utf8'));if(a.version!=='1.1.2'||b.version!=='0.187.0')throw Error('Dependency versions do not match');
await fs.copyFile(jolt+'/dist/jolt-physics.wasm-compat.js','vendor/jolt-physics.wasm-compat.js');
// Retain official MIT licenses. npm distributions may use LICENSE or LICENSE.txt.
let names=await fs.readdir(jolt);let lic=names.find(n=>/^licen[cs]e(?:\..*)?$/i.test(n));if(!lic)throw Error('Missing Jolt license');await fs.copyFile(jolt+'/'+lic,'licenses/JOLT-MIT.txt');
await fs.cp(three+'/examples/jsm','vendor/addons',{recursive:true});
for(let p of ['csm/CSMShadowNode.js','tsl/display/GTAONode.js','tsl/display/FXAANode.js'])await fs.access('vendor/addons/'+p);
console.log('Pinned local runtime and official addons ready.');
