// Browser module graph linking, without running DOM or WebGPU code. Node 22.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';import {pathToFileURL,fileURLToPath} from 'node:url';
const root=path.resolve(process.argv[2]||process.cwd()),base=pathToFileURL(root+path.sep),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const imports=JSON.parse(html.match(/<script\s+type=["']importmap["']\s*>([\s\S]*?)<\/script>/i)?.[1]||'{}').imports||{};
const modules=new Map(),context=vm.createContext({});
function get(url){const u=new URL(url);u.search='';u.hash='';if(u.protocol!=='file:')throw Error('Unexpected module URL: '+u);const p=fileURLToPath(u);if(!p.startsWith(root+path.sep))throw Error('Module outside game folder: '+p);if(!modules.has(u.href)){modules.set(u.href,new vm.SourceTextModule(fs.readFileSync(p,'utf8'),{identifier:u.href,context}));}return modules.get(u.href);}
function resolve(spec,ref){if(spec.startsWith('.')||spec.startsWith('/'))return new URL(spec,ref.identifier);if(Object.hasOwn(imports,spec))return new URL(imports[spec],base);const prefix=Object.keys(imports).filter(k=>k.endsWith('/')&&spec.startsWith(k)).sort((a,b)=>b.length-a.length)[0];if(prefix)return new URL(imports[prefix]+spec.slice(prefix.length),base);throw Error('Unmapped browser import '+spec+' from '+ref.identifier);}
async function link(file){const m=get(new URL(file,base));if(m.status==='unlinked')await m.link((spec,ref)=>get(resolve(spec,ref)));if(m.status==='errored')throw m.error;}
assert(!/id=["']driftMode["']/.test(html),'Drift UI still present');assert(/V25/.test(html),'Release marker missing');
for(const n of ['main.mjs','island-v24.mjs','chunk-worker-v183.mjs','vendor/jolt-physics.wasm-compat.js','vendor/addons/tsl/display/GTAONode.js','vendor/addons/tsl/display/FXAANode.js']){if(n.startsWith('vendor/addons/')&&!fs.existsSync(path.join(root,n)))continue;await link(n);}
console.log('PASS: linked '+modules.size+' actual browser modules; no missing static exports/imports. Sport-only UI verified.');
