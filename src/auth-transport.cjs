'use strict';
const policy=require('./auth-policy.cjs');
const {describeExchange}=require('./auth-shape.cjs');
async function forward({target,method,bytes,fetchImpl,record=()=>{},onProviderDocument=()=>{}}){
 const kind=policy.role(target,method);if(!kind)return new Response('',{status:403});
 if(!policy.validBody(kind,bytes))return new Response('',{status:400});
 const headers={'X-DeviceAlias':'SmartTVWebOS','X-Client-Version':'59'};if(method==='POST')headers['Content-Type']='application/json; charset=utf-8';
 let response;try{response=await fetchImpl(target,{method,headers,body:method==='POST'?bytes:undefined,credentials:'include',redirect:'manual',signal:AbortSignal.timeout(20000)});}catch(error){const safe=String(error?.message||'');const code=/^(?:NETWORK_[A-Z_]+|ERR_[A-Z_]+)$/.test(safe)?safe:'AUTH_TRANSPORT_FAILED';record({category:kind,code});return new Response('',{status:502});}
 record({category:kind,status:response.status});
 const reader=response.body?.getReader();let size=0,chunks=[];if(reader){while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>2097152){await reader.cancel();return new Response('',{status:502});}chunks.push(Buffer.from(part.value));}}
 const output=Buffer.concat(chunks,size);let parsed=null;try{parsed=JSON.parse(output.toString('utf8'));policy.learn(parsed);onProviderDocument(parsed);}catch{}
 if(kind==='QR_EXCHANGE')record(describeExchange(parsed,{emptyBody:output.length===0,jsonMediaType:/application\/(?:[A-Za-z0-9.+-]*\+)?json/i.test(response.headers.get('content-type')||''),htmlDocument:/^\s*(?:<!doctype html|<html|<head|<body)/i.test(output.toString('utf8',0,128))}));
 if(kind==='PROFILE_SELECT'){
  const shape=describeExchange(parsed),object=!!parsed&&typeof parsed==='object'&&!Array.isArray(parsed);
  record({category:'PROFILE_SELECT_SHAPE',emptyBody:output.length===0,jsonObject:object,
   simpleProfile:object&&!!parsed.simpleProfile,switchUser:object&&!!parsed.switchUser,
   miniOnBoarding:object&&parsed.miniOnBoarding==='ProfileMiniOnboarding',
   profileData:object&&!!parsed.profileData,miniOnBoardingAction:object&&!!parsed.miniOnBoardingAction,
   errorFieldPresent:shape.errorFieldPresent,code:shape.code});
 }
 if(['AUTH_SSO_READ','SOURCE_SSO_READ'].includes(kind))record({...describeExchange(parsed,{emptyBody:output.length===0,jsonMediaType:/application\/(?:[A-Za-z0-9.+-]*\+)?json/i.test(response.headers.get('content-type')||''),htmlDocument:/^\s*(?:<!doctype html|<html|<head|<body)/i.test(output.toString('utf8',0,128))}),category:'SSO_EXCHANGE_SHAPE'});
 if(['QR_INITIALIZE','QR_POLL'].includes(kind))record({category:kind+'_SHAPE',emptyBody:output.length===0,htmlDocument:/^\s*(?:<!doctype html|<html|<head|<body)/i.test(output.toString('utf8',0,128)),jsonMediaType:/application\/(?:[A-Za-z0-9.+-]*\+)?json/i.test(response.headers.get('content-type')||''),jsonObject:!!parsed&&typeof parsed==='object'&&!Array.isArray(parsed),guidPresent:typeof parsed?.guid==='string'&&parsed.guid.length>0,otpPresent:parsed?.otp!==undefined,qrTextPresent:typeof parsed?.qrText==='string'&&parsed.qrText.length>0,errorFieldPresent:!!parsed&&['error','errorCode','errorMessage'].some(key=>Object.hasOwn(parsed,key))});
 // Deliberately do not forward Location/Set-Cookie into the local app origin.
 // The provider-only session fetch handles its own provider cookie jar.
 const responseHeaders={'Content-Type':response.headers.get('content-type')||'application/json; charset=utf-8','Cache-Control':'no-store'};
 const date=response.headers.get('date');if(typeof date==='string'&&date.length>0&&date.length<=128&&!/[\x00\r\n]/.test(date))responseHeaders.Date=date;
 return new Response([204,205,304].includes(response.status)?null:output,{status:response.status,headers:responseHeaders});
}
module.exports={forward};
