'use strict';
function installPlaybackProxy(){
 const nativeFetch=window.fetch,prototype=XMLHttpRequest.prototype,nativeOpen=prototype.open;
 const sourceUrls=new WeakMap();
 function target(value,method){
  try{const u=new URL(String(value),location.href);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
   if(u.origin==='https://mwapi-prod.cosmotetvott.gr'){
    // Existing exact metadata/auth adapter owns these requests. A playback POST
    // is still authorized only by the main process's learned original link.
    if(['GET','HEAD'].includes(method)||/^\/api\/v3\.4\/users\//.test(u.pathname))return null;
   }else if(!['GET','HEAD','POST'].includes(method))return null;
   const proxy=new URL('magenta-ui://app/__playback/proxy');proxy.searchParams.set('url',u.href);return{source:u.href,proxy:proxy.href};
  }catch{return null;}
 }
 window.fetch=function(input,options){
  const request=input instanceof Request?input:null;const method=String(options?.method||request?.method||'GET').toUpperCase();const url=target(request?request.url:input,method);
  if(!url)return Reflect.apply(nativeFetch,this,arguments);
  const args=request?[new Request(url.proxy,request),options]:[url.proxy,options];
  return Reflect.apply(nativeFetch,this,args).then(response=>{
   // Shaka resolves relative MPD references against the genuine source URI.
   // The transport URL is local implementation detail, never a media base URI.
   const finalSource=response.headers.get('X-Magenta-Source-URL');let source=url.source;try{const final=new URL(finalSource);if(final.protocol==='https:'&&!final.username&&!final.password&&!final.port)source=final.href;}catch{}Object.defineProperty(response,'url',{value:source,configurable:true});return response;
  });
 };
 prototype.open=function(method,value,...rest){const mapped=target(value,String(method).toUpperCase());if(mapped){sourceUrls.set(this,mapped.source);return nativeOpen.call(this,method,mapped.proxy,...rest);}sourceUrls.delete(this);return nativeOpen.call(this,method,value,...rest);};
 const responseURL=Object.getOwnPropertyDescriptor(prototype,'responseURL');
 if(responseURL?.get&&responseURL.configurable)Object.defineProperty(prototype,'responseURL',{...responseURL,get(){const initial=sourceUrls.get(this);if(initial){try{const final=new URL(this.getResponseHeader('X-Magenta-Source-URL'));if(final.protocol==='https:'&&!final.username&&!final.password&&!final.port)return final.href;}catch{}return initial;}return responseURL.get.call(this);}});
}
module.exports={installPlaybackProxy};
