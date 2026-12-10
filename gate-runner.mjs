export const cases=[
 {id:'baseline-start',label:'Original PBR',mode:'baseline'},
 {id:'matte',label:'V27 matte',mode:'shader'},
 {id:'batch',label:'Tree batching',mode:'batch'},
 {id:'hybrid',label:'Original PBR + batch + collision',mode:'hybrid'},
 {id:'fast',label:'Phong terrain + batch + collision',mode:'fast'},
 {id:'fast-noaa',label:'Phong terrain, MSAA off',mode:'fast',noaa:true},
 {id:'hybrid-noaa',label:'Original PBR, MSAA off',mode:'hybrid',noaa:true},
 {id:'baseline-end',label:'Original PBR repeat',mode:'baseline'}
];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export function validate(c,r){
 if(!r||r.status!=='Test completed'||r.error)return 'test incomplete';
 const d=r.device||{},s=r.finalSettings||{},expectBatch=['batch','hybrid','fast'].includes(c.mode),expectSplit=['hybrid','fast'].includes(c.mode);
 if(d.backend!=='Classic WebGL2'||d.classicFailure||s.v27Fallback||s.v27Mode!==c.mode)return 'wrong renderer/mode or fallback';
 if(s.matteActive!==(c.mode==='shader')||s.proxyBatchActive!==expectBatch||s.splitCollisionActive!==expectSplit)return 'unexpected active features';
 if(s.actualAA!==!c.noaa)return 'requested MSAA not available';
 if(s.gateWorldKeys?.length!==(c.mode==='fast'?7:0))return 'world material replacement incomplete';
 if(!d.adapter?.renderer)return 'adapter not identified';
 for(const k of ['terrain','scenery']){const a=r.stages?.find(x=>x.id===k);if(!a||a.interrupted||!finite(a.summary?.fps)||a.summary.samples<30||!Array.isArray(a.canvas)||!finite(a.meanTriangles))return 'missing stage data';}
 return null;
}
export function evaluate(rows){
 const base=rows.find(x=>x.id==='baseline-start'),last=rows.find(x=>x.id==='baseline-end');
 if(!base||!last||base.error||last.error||rows.length!==cases.length)return {valid:false,reason:'Incomplete baseline pair'};
 const st=(r,k)=>r.report.stages.find(x=>x.id===k),b=st(base,'scenery'),l=st(last,'scenery');
 const drift=Math.abs(l.summary.fps/b.summary.fps-1);const same=(x)=>x.report.device.adapter.renderer===base.report.device.adapter.renderer&&x.report.device.dpr===base.report.device.dpr&&['terrain','scenery'].every(k=>String(st(x,k).canvas)===String(st(base,k).canvas)&&Math.abs(st(x,k).meanTriangles-st(base,k).meanTriangles)<1);
 if(!same(last)||drift>.15)return {valid:false,reason:'Baseline changed hardware, canvas, geometry or >15% FPS during run',drift};
 const valid=rows.filter(x=>!x.error&&same(x));
 const choices=valid.filter(x=>['hybrid','fast','fast-noaa','hybrid-noaa'].includes(x.id)).sort((a,b)=>st(b,'scenery').summary.fps-st(a,'scenery').summary.fps);
 const pass=x=>{const q=st(x,'scenery');return q.summary.fps>=60&&q.summary.low1>=55&&q.summary.p99<=18.2&&(!q.gpuMainRenderMs||q.gpuMainRenderMs.p95<=12);};
 const passed=choices.filter(pass);return {valid:true,drift,eligible:valid.map(x=>x.id),staticPass:passed.map(x=>x.id),best:passed[0]?.id||null,fastest:choices[0]?.id||null};
}
function mount(){const $=id=>document.getElementById(id),rows=[];let index=0,frame=null,token=null,timer=null,running=false,verdict=null;const status=$('msg');
 function render(){let h='<table><thead><tr><th>Test</th><th>Terrain FPS</th><th>Scene FPS</th><th>1% low</th><th>GPU ms</th></tr></thead><tbody>';for(const x of rows){const a=x.report?.stages?.find(s=>s.id==='terrain'),b=x.report?.stages?.find(s=>s.id==='scenery'),f=v=>finite(v)?v.toFixed(1):'—';h+='<tr><td>'+x.id+(x.error?' (invalid)':'')+'</td><td>'+f(a?.summary?.fps)+'</td><td>'+f(b?.summary?.fps)+'</td><td>'+f(b?.summary?.low1)+'</td><td>'+f(b?.gpuMainRenderMs?.mean)+'</td></tr>';} $('table').innerHTML=h+'</tbody></table>';}
 function cleanup(){clearTimeout(timer);if(frame){frame.remove();frame=null;}}
 function end(reason){running=false;cleanup();document.body.classList.remove('running');$('start').disabled=false;$('stop').disabled=true;$('save').disabled=!rows.length;$('play').hidden=false;verdict=evaluate(rows);$('best').hidden=true;status.textContent=reason+'\n'+(verdict.valid?verdict.best?'Static gate passed: '+verdict.best+'. Full driving and visual validation still required.':'No candidate passed the static 60 FPS gate. Do not promote.':'Comparison inconclusive: '+verdict.reason);if(verdict.valid&&(verdict.best||verdict.fastest)){const c=cases.find(c=>c.id===(verdict.best||verdict.fastest));$('best').href='verdant-gate-play.html?v27='+c.mode+(c.noaa?'&noaa':'');$('best').hidden=false;}render();}
 function next(){cleanup();if(!running)return;if(index>=cases.length){end('Completed '+rows.length+' comparisons. Save report.');return;}const c=cases[index];token=String(index)+'-'+Math.random().toString(36).slice(2);status.textContent=(index+1)+' / '+cases.length+' · '+c.label+'\nLoading and measuring two static stages…';frame=document.createElement('iframe');frame.title=c.label;frame.allow='fullscreen';frame.src='gate-child.html?v27='+c.mode+(c.noaa?'&noaa':'')+'&gateChild='+encodeURIComponent(token);document.body.prepend(frame);timer=setTimeout(()=>{if(!running)return;rows.push({id:c.id,error:'Initialization or benchmark timeout'});index++;render();next();},90000);}
 window.addEventListener('message',e=>{if(!running||e.origin!==location.origin||e.source!==frame?.contentWindow||e.data?.type!=='verdant-gate-result'||e.data.token!==token)return;const c=cases[index],r=e.data.report;rows.push({id:c.id,label:c.label,error:validate(c,r),report:r});index++;render();next();});
 $('start').onclick=()=>{if(running)return;rows.length=0;index=0;verdict=null;running=true;document.body.classList.add('running');$('start').disabled=true;$('stop').disabled=false;$('save').disabled=true;$('play').hidden=true;render();next();};$('stop').onclick=()=>end('Stopped by user.');
 $('save').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({schema:'verdant-render-gate-1',finishedAt:new Date().toISOString(),verdict,rows},null,2)],{type:'application/json'}));a.href=url;a.download='VERDANT_RENDER_GATE.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);};
 document.addEventListener('visibilitychange',()=>{if(running&&document.hidden)end('Interrupted: tab hidden. Restart for a valid comparison.');});window.addEventListener('resize',()=>{if(running)end('Interrupted: viewport changed. Restart.');});
}
if(typeof document!=='undefined')mount();
