'use strict';
function createSessionFetch({request,session,allowRedirect=()=>false,redirectTargetRole=()=> 'UNKNOWN',record=()=>{}}){
 return (url,options={})=>new Promise((resolve,reject)=>{
  let done=false,current=url,redirects=0,size=0;const chunks=[];
  const req=request({url,method:options.method||'GET',session,credentials:'include',useSessionCookies:true,redirect:'manual',headers:Object.fromEntries(Object.entries(options.headers||{}).filter(([key])=>!['authorization','cookie','proxy-authorization'].includes(key.toLowerCase())))});
  const timer=setTimeout(()=>{fail('NETWORK_TIMEOUT');req.abort();},20000);timer.unref?.();
  function finish(response){if(done)return;done=true;clearTimeout(timer);resolve(response);}
  function fail(code){if(done)return;done=true;clearTimeout(timer);reject(new Error(code));}
  req.on('login',(_info,callback)=>callback());
  req.on('redirect',(status,method,next)=>{
   let allowed=false;try{allowed=redirects<2&&(!options.body||new URL(current).origin===new URL(next).origin)&&allowRedirect(current,next,method,{status,originalMethod:String(options.method||'GET').toUpperCase()})===true;}catch{}
   let sameOrigin=false,samePath=false;try{sameOrigin=new URL(current).origin===new URL(next).origin;samePath=new URL(current).pathname===new URL(next).pathname;}catch{}
   let redirectOrigin='UNSUPPORTED_SCHEME';try{const u=new URL(next);if(['https:','http:'].includes(u.protocol))redirectOrigin=u.origin;}catch{}
   let targetFamily='UNKNOWN';try{const candidate=redirectTargetRole(next);if(['AUTH_SSO_READ','PROFILE_SIMPLE_READ','SUBSCRIBER_READ','PROFILE_READ','API_READ'].includes(candidate))targetFamily=candidate;}catch{}
   record({category:'AUTH_REDIRECT',status,allowed,sameOrigin,samePath,redirectOrigin,redirectPath:samePath?'SAME_PATH':'OTHER_PATH',targetFamily});
   if(allowed){redirects++;current=next;req.followRedirect();}else{finish(new Response(null,{status}));req.abort();}
  });
  req.on('response',response=>{
   response.on('data',chunk=>{if(done)return;size+=chunk.length;if(size>2097152){fail('NETWORK_RESPONSE_TOO_LARGE');req.abort();}else chunks.push(Buffer.from(chunk));});
   response.on('end',()=>{if(done)return;const type=response.headers['content-type'],headers={'content-type':Array.isArray(type)?type[0]:type||'application/json'};
    let date=Object.entries(response.headers).find(([name])=>name.toLowerCase()==='date')?.[1];
    if(Array.isArray(date))date=date.length===1?date[0]:null;
    if(typeof date==='string'&&date.length>0&&date.length<=128&&!/[\x00\r\n]/.test(date))headers.date=date;
    finish(new Response([204,205,304].includes(response.statusCode)?null:Buffer.concat(chunks,size),{status:response.statusCode,headers}));});
   response.on('error',()=>fail('NETWORK_RESPONSE_FAILED'));
  });
  req.on('error',error=>{const code=String(error?.message||'').match(/net::(ERR_[A-Z_]+)/)?.[1];fail(code||'NETWORK_REQUEST_FAILED');});
  if(options.body)req.write(options.body);req.end();
 });
}
module.exports={createSessionFetch};
