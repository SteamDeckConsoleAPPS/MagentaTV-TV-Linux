'use strict';
function createCloseRelease({policy,forward,record=()=>{},timeoutMs=2500}){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000)throw new Error('RELEASE_TIMEOUT_INVALID');
 let once;
 return function release(){
  if(once)return once;
  once=(async()=>{
   let requests=[];try{requests=policy.releaseRequests().slice(0,32);}catch{}
   let timedOut=false,timer;
   const work=Promise.allSettled(requests.map(request=>Promise.resolve().then(()=>forward({target:request.url,method:'GET',bytes:Buffer.alloc(0),headers:{}}))));
   const deadline=new Promise(resolve=>{timer=setTimeout(()=>{timedOut=true;resolve();},timeoutMs);});
   try{await Promise.race([work,deadline]);}finally{clearTimeout(timer);}
   let remaining=null;try{const value=policy.summary().activeLocks;if(Number.isInteger(value)&&value>=0&&value<=32)remaining=value;}catch{}
   const result={category:'CONCURRENCY_CLOSE_RELEASE',requested:requests.length,remaining,timedOut};
   try{record(result);}catch{}return result;
  })();return once;
 };
}
module.exports={createCloseRelease};
