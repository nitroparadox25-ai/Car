// V26: wall-clock bounded work, never interrupt a single atomic mesh/physics operation.
export function runVisualBudget(advance, budgetMs=2, maxSteps=12, now=()=>performance.now()){
 const start=now();let steps=0,done=false;
 do {done=advance();steps++;} while(!done&&steps<maxSteps&&now()-start<budgetMs);
 return {done,steps,ms:now()-start};
}
export function collisionBatch(vz){return Math.abs(vz)>=45?48:32;}
export function collisionTargets(k,vz,z){
 // First prepare the boundary we will reach soonest; stationary cars prepare both.
 const front=k+4,back=k-3;
 const forward=Math.abs(vz)>1?vz>0:z-k*144>=72;
 return forward?[front,back]:[back,front];
}
