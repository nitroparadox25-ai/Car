// Load the active pair only; deduplicate overlapping requests, keep successful pairs.
export function createSkyStore(loadProbe,loadView){
 const ready=new Map(),pending=new Map();
 function ensure(i){
  if(ready.has(i))return Promise.resolve(ready.get(i));
  if(pending.has(i))return pending.get(i);
  const task=Promise.allSettled([Promise.resolve().then(()=>loadProbe(i)),Promise.resolve().then(()=>loadView(i))]).then(results=>{
   const failure=results.find(r=>r.status==='rejected');
   if(failure){for(const r of results)if(r.status==='fulfilled')r.value?.dispose?.();throw failure.reason;}
   const pair=results.map(r=>r.value);ready.set(i,pair);return pair;
  }).finally(()=>pending.delete(i));pending.set(i,task);return task;
 }
 return {ensure,get:i=>ready.get(i),get size(){return ready.size;}};
}
// Last selection wins, including when an older request completes after a newer one.
export function createSkySelection(store,apply,onError){
 let serial=0;
 return function select(i){const token=++serial;const done=pair=>{if(token!==serial)return false;apply(i,pair);return true;};const fail=e=>{if(token===serial)onError(i,e);return false;};const pair=store.get(i);if(pair){try{return Promise.resolve(done(pair));}catch(e){return Promise.resolve(fail(e));}}return store.ensure(i).then(done).catch(fail);};
}
