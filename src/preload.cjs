"use strict";
const {contextBridge,ipcRenderer}=require('electron');
function installUnavailableLinuxBridge(){
 if(typeof window.PalmServiceBridge==='function')return;
 const counts={systemInfo:0,deviceId:0,network:0,settings:0,voice:0,other:0};
 Object.defineProperty(window,'__magentaLinuxUnavailableCalls',{value:counts});
 class UnavailableBridge{
  constructor(){this.onservicecallback=null;this.cancelled=false;}
  call(uri,_parameters){
   const response={returnValue:false,errorCode:-1,errorText:'LINUX_SERVICE_UNAVAILABLE'};
   if(uri==='luna://com.webos.service.tv.systemproperty/getSystemInfo'){
    counts.systemInfo++;response.sdkVersion='0.0.0';response.modelName='Linux PC';response.platform='Linux';
   }else if(uri==='luna://com.webos.service.sm/deviceid/getIDs')counts.deviceId++;
   else if(uri==='luna://com.palm.connectionmanager/getStatus')counts.network++;
   else if(uri==='luna://com.webos.settingsservice/getSystemSettings')counts.settings++;
   else if(uri==='luna://com.webos.service.tts/speak')counts.voice++;
   else counts.other++;
   queueMicrotask(()=>{if(!this.cancelled&&typeof this.onservicecallback==='function')this.onservicecallback(JSON.stringify(response));});
  }
  cancel(){this.cancelled=true;}
 }
 Object.defineProperty(window,'PalmServiceBridge',{value:UnavailableBridge,configurable:true});
}
contextBridge.executeInMainWorld({func:installUnavailableLinuxBridge});
function installExactPublicMetadataTransport(routeTable){
 const exact=new Map((routeTable||[]).map(row=>[new URL(row.url).href,row.path]));
 const nativeOpen=XMLHttpRequest.prototype.open;
 let calls=0;
 Object.defineProperty(window,'__magentaMetadataTransportCalls',{get(){return calls;}});
 XMLHttpRequest.prototype.open=function(method,url,...args){
  try{
   const u=new URL(String(url),location.href);
   const authMethod=String(method).toUpperCase();
   const api=u.origin==='https://mwapi-prod.cosmotetvott.gr';const account=u.origin==='https://account.cosmote.gr';
   const knownApi=api&&((authMethod==='POST'&&/^\/api\/v3\.4\/users\/auth(?:\/|$)/.test(u.pathname))||(authMethod==='GET'&&['/api/v3.4/users/auth/guid','/api/v3.4/users/auth/sso/en','/api/v3.4/users/profiles/cosmoteid'].includes(u.pathname))||(['GET','POST'].includes(authMethod)&&/^\/api\/v3\.4\/(?:users\/(?:profiles|subscribers)|content\/(?:menu|page|home|config))(?:\/|$)/.test(u.pathname)));
   const knownAccount=account&&authMethod==='GET'&&['/o/login-service/qr','/user-login'].includes(u.pathname);
   if(knownApi||knownAccount){const proxy=new URL('magenta-ui://app/__auth/proxy');proxy.searchParams.set('url',u.href);return nativeOpen.call(this,method,proxy.href,...args);}

   if(String(method).toUpperCase()==='GET'&&exact.has(u.href)){calls++;return nativeOpen.call(this,method,exact.get(u.href),...args);}
   const keys=[...u.searchParams.keys()].sort();
   const expected=['apiKey','clientVersion','language','model','udid'].sort();
   const originalConfig=window.appParams;
   if(String(method).toUpperCase()==='GET'&&u.origin==='https://mwapi-prod.cosmotetvott.gr'&&u.pathname==='/api/v3.4/content/root'&&!u.hash&&!u.username&&!u.password&&keys.length===5&&keys.every((key,index)=>key===expected[index])&&originalConfig&&u.searchParams.get('apiKey')===originalConfig.apiKey&&u.searchParams.get('udid')==='test'&&u.searchParams.get('model')==='SmartTVWebOS'&&u.searchParams.get('language')==='en'&&u.searchParams.get('clientVersion')==='59'){
    calls++;return nativeOpen.call(this,method,'magenta-ui://app/__public/content-root',...args);
   }
   // Last, route remaining source-selected versioned provider reads through the
   // owned native transport. Main's pure policy still decides remote authority.
   // Exact original public metadata mappings above retain precedence.
   if(api&&['GET','HEAD'].includes(authMethod)&&/^\/api\/v3\.4\//.test(u.pathname)){
    const proxy=new URL('magenta-ui://app/__auth/proxy');proxy.searchParams.set('url',u.href);
    return nativeOpen.call(this,method,proxy.href,...args);
   }
  }catch{}
  return nativeOpen.call(this,method,url,...args);
 };
}
contextBridge.executeInMainWorld({func:installExactPublicMetadataTransport,args:[/*__ROUTE_TABLE__*/[]]});


contextBridge.exposeInMainWorld('__magentaEmeDiagnostic',{record(value){ipcRenderer.send('magenta-eme-diagnostic',value);}});
contextBridge.executeInMainWorld({func:function observeEme(){
 let emitted=0;
 function record(event,fields={}){if(emitted++<128)try{window.__magentaEmeDiagnostic.record({event,...fields});}catch{}}
 function bytes(value){return value&&typeof value.byteLength==='number'?value.byteLength:0;}
 function errorName(error){return ['NotSupportedError','InvalidStateError','TypeError','QuotaExceededError','NotAllowedError','SecurityError','OperationError'].includes(error?.name)?error.name:'OTHER';}
 function follow(promise,ok,fail){if(promise&&typeof promise.then==='function')promise.then(ok,fail).catch(()=>{});}
 function wrap(prototype,name,call){const descriptor=prototype&&Object.getOwnPropertyDescriptor(prototype,name);if(!descriptor||typeof descriptor.value!=='function')return;Object.defineProperty(prototype,name,{...descriptor,value:function(...args){return call.call(this,descriptor.value,args);}});}
 wrap(globalThis.Navigator?.prototype,'requestMediaKeySystemAccess',function(original,args){
  const known=args[0]==='com.widevine.alpha';record('EME_ACCESS_REQUEST',{widevine:known});
  const result=Reflect.apply(original,this,args);follow(result,access=>{const config=access.getConfiguration?.()||{};record('EME_ACCESS_GRANTED',{widevine:known,persistentState:config.persistentState,distinctiveIdentifier:config.distinctiveIdentifier});},e=>record('EME_ACCESS_FAILED',{error:errorName(e)}));return result;
 });
 wrap(globalThis.MediaKeySystemAccess?.prototype,'createMediaKeys',function(original,args){const result=Reflect.apply(original,this,args);follow(result,()=>record('EME_KEYS_CREATED'),e=>record('EME_KEYS_FAILED',{error:errorName(e)}));return result;});
 wrap(globalThis.MediaKeys?.prototype,'setServerCertificate',function(original,args){record('EME_CERTIFICATE_REQUEST',{bytes:bytes(args[0])});const result=Reflect.apply(original,this,args);follow(result,value=>record('EME_CERTIFICATE_RESULT',{accepted:value===true}),e=>record('EME_CERTIFICATE_FAILED',{error:errorName(e)}));return result;});
 wrap(globalThis.MediaKeys?.prototype,'createSession',function(original,args){
  const result=Reflect.apply(original,this,args);record('EME_SESSION_CREATED',{persistent:args[0]==='persistent-license'});
  result.addEventListener('message',e=>record('EME_MESSAGE',{messageType:['license-request','license-renewal','license-release','individualization-request'].includes(e.messageType)?e.messageType:'OTHER',bytes:bytes(e.message)}));
  result.addEventListener('keystatuseschange',()=>{const counts={usable:0,expired:0,'output-restricted':0,'status-pending':0,'internal-error':0,'output-downscaled':0,released:0,OTHER:0};result.keyStatuses.forEach(status=>{counts[Object.hasOwn(counts,status)?status:'OTHER']++;});record('EME_KEY_STATUS',{counts});});
  return result;
 });
 wrap(globalThis.MediaKeySession?.prototype,'generateRequest',function(original,args){record('EME_GENERATE_REQUEST',{initDataType:['cenc','keyids','webm'].includes(args[0])?args[0]:'OTHER',bytes:bytes(args[1])});const result=Reflect.apply(original,this,args);follow(result,()=>record('EME_GENERATE_ACCEPTED'),e=>record('EME_GENERATE_FAILED',{error:errorName(e)}));return result;});
 wrap(globalThis.MediaKeySession?.prototype,'update',function(original,args){record('EME_UPDATE_REQUEST',{bytes:bytes(args[0])});const result=Reflect.apply(original,this,args);follow(result,()=>record('EME_UPDATE_ACCEPTED'),e=>record('EME_UPDATE_FAILED',{error:errorName(e)}));return result;});
 record('EME_OBSERVER_READY');
}});

contextBridge.executeInMainWorld({func:function installPlaybackProxy(){
 const nativeFetch=window.fetch,prototype=XMLHttpRequest.prototype,nativeOpen=prototype.open;
 const sourceUrls=new WeakMap();
 function target(value,method){
  try{const u=new URL(String(value),location.href);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
   // The earlier authentication adapter owns the original QR reads. Mapping
   // them here first would hide their source URL from that adapter.
   if(method==='GET'&&u.origin==='https://account.cosmote.gr'&&
    ((u.pathname==='/o/login-service/qr'&&!u.search&&!u.hash)||u.pathname==='/user-login'))return null;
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
}});

contextBridge.exposeInMainWorld('__magentaLinuxInstance',Object.freeze({id:/*__LINUX_INSTANCE_ID__*/null,platform:'Linux PC'}));

contextBridge.exposeInMainWorld('__magentaSafeError',{record(value){ipcRenderer.send('magenta-safe-error',value);}});
contextBridge.executeInMainWorld({func:function observeSourceErrors(){
 let count=0;
 function capture(error,event){if(count>=32)return;const frames=[],text=typeof error?.stack==='string'?error.stack:'';
  for(const m of text.matchAll(/((?:angular|components|services|libraries)\.all\.min\.js|shaka-player\.compiled\.js):(\d+):(\d+)/g)){frames.push({file:m[1],line:Number(m[2]),column:Number(m[3])});if(frames.length>=4)break;}
  if(!frames.length&&typeof event?.filename==='string'){const file=event.filename.split('/').pop();if(['angular.all.min.js','components.all.min.js','services.all.min.js','libraries.all.min.js','shaka-player.compiled.js'].includes(file))frames.push({file,line:event.lineno,column:event.colno});}
  if(frames.length){count++;window.__magentaSafeError.record({kind:['TypeError','ReferenceError','NotSupportedError'].includes(error?.name)?error.name:'RUNTIME_ERROR',frames});}
 }
 addEventListener('error',event=>capture(event.error,event));addEventListener('unhandledrejection',event=>capture(event.reason));
}});

contextBridge.executeInMainWorld({func:/*__GAMEPAD_INSTALLER__*/function() {}});
