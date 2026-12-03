'use strict';
// Metadata-only instrumentation: native promises, request bytes and DRM results
// are returned unchanged. No challenges, licenses, keys or device IDs are read.
function observeEme(){
 let emitted=0;
 function record(event,fields={}){if(emitted++<128)try{window.__vtvEmeDiagnostic.record({event,...fields});}catch{}}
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
}
const EVENTS=new Set(['EME_ACCESS_REQUEST','EME_ACCESS_GRANTED','EME_ACCESS_FAILED','EME_KEYS_CREATED','EME_KEYS_FAILED','EME_CERTIFICATE_REQUEST','EME_CERTIFICATE_RESULT','EME_CERTIFICATE_FAILED','EME_SESSION_CREATED','EME_MESSAGE','EME_KEY_STATUS','EME_GENERATE_REQUEST','EME_GENERATE_ACCEPTED','EME_GENERATE_FAILED','EME_UPDATE_REQUEST','EME_UPDATE_ACCEPTED','EME_UPDATE_FAILED','EME_OBSERVER_READY','EME_PERSISTENCE_POLICY']);
function sanitizeEme(value){
 if(!value||!EVENTS.has(value.event))return null;
 const out={event:value.event};
 for(const field of ['persistentState','distinctiveIdentifier'])if(['required','optional','not-allowed'].includes(value[field]))out[field]=value[field];
 for(const field of ['widevine','accepted','persistent','bindingPreserved','playerAdjusted'])if(typeof value[field]==='boolean')out[field]=value[field];
 if(Number.isInteger(value.bytes)&&value.bytes>=0&&value.bytes<=10485760)out.bytes=value.bytes;
 if(['NotSupportedError','InvalidStateError','TypeError','QuotaExceededError','NotAllowedError','SecurityError','OperationError','OTHER'].includes(value.error))out.error=value.error;
 if(['license-request','license-renewal','license-release','individualization-request','OTHER'].includes(value.messageType))out.messageType=value.messageType;
 if(['cenc','keyids','webm','OTHER'].includes(value.initDataType))out.initDataType=value.initDataType;
 if(value.counts&&typeof value.counts==='object'){out.counts={};for(const field of ['usable','expired','output-restricted','status-pending','internal-error','output-downscaled','released','OTHER']){const n=value.counts[field];out.counts[field]=Number.isInteger(n)&&n>=0&&n<=256?n:0;}}
 return out;
}
module.exports={observeEme,sanitizeEme};
