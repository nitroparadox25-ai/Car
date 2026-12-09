export const driveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC','KeyR','KeyV']);
export function installInput(win,doc,keys,actions){
 function clear(){keys.clear()}
 win.addEventListener('keydown',e=>{if(actions.enabled&&!actions.enabled())return;if(e.ctrlKey||e.altKey||e.metaKey||!driveKeys.has(e.code))return;const el=doc.activeElement;if(el?.isContentEditable||['INPUT','TEXTAREA'].includes(el?.tagName))return;
 // Capture before native SELECT typeahead / button activation. Closing a select does not change it.
 e.preventDefault();e.stopPropagation();if(el?.tagName==='SELECT'||el?.tagName==='BUTTON')el.blur();if(e.code==='KeyC'||e.code==='KeyR'||e.code==='KeyV'){if(!e.repeat)actions[e.code]?.();return;}keys.add(e.code);},true);
 win.addEventListener('keyup',e=>{keys.delete(e.code)},true);win.addEventListener('blur',clear);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clear()});
}
