'use strict';
const api='https://mwapi-prod.cosmotetvott.gr';
const account='https://account.cosmote.gr';const canonicalAccount='https://account.telekom.gr';
const learned=new Map();
function parse(value){try{if(typeof value!=='string'||value.length>16384)return null;const u=new URL(value);return u.username||u.password||u.hash?null:u;}catch{return null;}}
function redirectTargetRole(value){
 const u=parse(value);if(!u||u.origin!==api)return'UNKNOWN';
 let decodedPath;try{decodedPath=decodeURIComponent(u.pathname);}catch{return'UNKNOWN';}
 if(/%(?:2f|5c)/i.test(u.pathname)||/[\x00-\x1f\x7f\\]/.test(decodedPath))return'UNKNOWN';
 const entries=[...u.searchParams];if(entries.length>64||entries.some(([key,val])=>key.length>128||val.length>4096))return'UNKNOWN';
 // These are source-defined read destinations. A redirect is not authority for
 // registration, account changes, purchases, license calls or media requests.
 const forbidden=/activate|register|registration|purchase|order|consent|terms|logout|signout|delete|remove|update|modify|create|reset|license|drm|playout|playback|stream|switch/i;
 if(forbidden.test(decodedPath)||entries.some(([key,val])=>forbidden.test(key)||(/^(?:action|operation|method)$/i.test(key)&&! /^(?:get|list|read)$/i.test(val))))return'UNKNOWN';
 if(u.pathname==='/api/v3.4/users/auth/sso/en')return'AUTH_SSO_READ';
 if(u.pathname==='/api/v3.4/users/profiles/en/simple')return'PROFILE_SIMPLE_READ';
 if(/^\/api\/v3\.4\/users\/subscribers(?:\/|$)/.test(u.pathname))return'SUBSCRIBER_READ';
 if(/^\/api\/v3\.4\/users\/profiles(?:\/|$)/.test(u.pathname))return'PROFILE_READ';
 // A genuine authorized provider 303 may target another versioned read API.
 // This classifier does not grant remote access; allowRedirect verifies origin,
 // status, rewritten GET method and authorized chain before learning its href.
 if(/^\/api\/v3\.4\//.test(u.pathname))return'API_READ';
 return'UNKNOWN';
}
function profileSelectTarget(value){
 const u=parse(value);if(!u||u.origin!==api||!/^\/api\/v3\.4\/users\/(?:auth|profiles)(?:\/|$)/.test(u.pathname))return false;
 let path;try{path=decodeURIComponent(u.pathname);}catch{return false;}
 if(/%(?:2f|5c)/i.test(u.pathname)||/[\x00-\x1f\x7f\\]/.test(path)||/activate|register|registration|purchase|order|consent|terms|logout|signout|delete|remove|update|modify|create|reset|license|drm|playout|playback|stream/i.test(path))return false;
 const entries=[...u.searchParams];return entries.length<=64&&entries.every(([key,val])=>key.length<=128&&val.length<=4096&&!/activate|register|purchase|consent|logout|delete|reset|license|drm/i.test(key)&&(!/^(?:action|operation|method)$/i.test(key)||/^(?:select|switch|login|get)$/i.test(val)));
}
function isSourceApiRead(value,method){
 if(!['GET','HEAD'].includes(String(method).toUpperCase())||redirectTargetRole(value)==='UNKNOWN')return false;
 const u=parse(value);let path;try{path=decodeURIComponent(u.pathname);}catch{return false;}
 // Generic metadata/account reads never authorize player/session operations,
 // a protected license endpoint or media payloads. Those need separate contracts.
 return !/licen[cs]e|rightsmanager|modulardrm|manifest|\.(?:mpd|m3u8|m4s|mp4|webm|ts|aac|mp3)(?:$|\/)|(?:^|\/)(?:play|start|stop|renew|renewal|teardown|lock|unlock|heartbeat|heartbit)(?:\/|$)/i.test(path);
}
function role(value,method){
 const u=parse(value);if(!u)return null;method=String(method).toUpperCase();
 if(u.origin===api&&['GET','HEAD'].includes(method)&&!isSourceApiRead(value,method))return null;
 if(u.origin===api&&!u.search){
  if(method==='POST'&&u.pathname==='/api/v3.4/users/auth/cerberus/cosmoid/gate/en')return'CREDENTIAL_LOGIN';
  if(method==='POST'&&u.pathname==='/api/v3.4/users/auth/otp/en')return'QR_EXCHANGE';
  if(method==='GET'&&u.pathname==='/api/v3.4/users/auth/guid')return'GUID';
  if(method==='GET'&&u.pathname==='/api/v3.4/users/profiles/cosmoteid')return'PROFILE_ID';
  if(method==='GET'&&u.pathname==='/api/v3.4/users/auth/sso/en')return'AUTH_SSO_READ';
  if(method==='GET'&&u.pathname==='/api/v3.4/users/profiles/en/simple')return'PROFILE_SIMPLE_READ';
 }
 if([account,canonicalAccount].includes(u.origin)&&method==='GET'){
  if(u.origin===account&&u.pathname==='/o/login-service/qr'&&!u.search)return'QR_INITIALIZE';
  if(u.pathname==='/user-login'){
   const expected={p_p_id:'CosmoteLogin_INSTANCE_XQ2b6cwTiH8w',p_p_lifecycle:'2',p_p_state:'normal',p_p_mode:'view',p_p_resource_id:'doPolling',p_p_cacheability:'cacheLevelPage'};
   const keys=[...u.searchParams.keys()];if(keys.length===7&&keys.every(k=>k==='key'||Object.hasOwn(expected,k))&&Object.entries(expected).every(([k,v])=>u.searchParams.get(k)===v)&&u.searchParams.get('key')&&u.searchParams.get('key').length<=4096)return'QR_POLL';
  }
 }
 const exact=learned.get(method+' '+u.href);if(exact)return exact;
 if(['GET','HEAD'].includes(method)&&learned.get('POST '+u.href)==='PROFILE_SELECT')return null;
 return isSourceApiRead(value,method)?'SOURCE_API_READ':null;
}
function learn(value){
 let count=0;function walk(o,depth,key){if(depth>6||!o||typeof o!=='object'||count++>2000)return;
  if(!/activate|register|purchase|order|consent|terms|logout|delete/i.test(key||'')&&typeof o.href==='string'){
   const u=parse(o.href),method=String(o['http:method']||'GET').toUpperCase();
   // The original profileSelectionController always POSTs switchProfile.href
   // with no payload, even when the relation omits an HTTP-method annotation.
   if(key==='switchProfile'&&(!Object.hasOwn(o,'http:method')||method==='POST')&&profileSelectTarget(o.href)&&learned.size<128)
    learned.set('POST '+u.href,'PROFILE_SELECT');
   // Anonymous auth discovery supplies this exact source link with an opaque
   // query. Learn that complete href rather than permitting arbitrary auth URLs.
   if(key==='ssoLoginLink'&&method==='GET'&&u&&redirectTargetRole(u.href)==='AUTH_SSO_READ'&&learned.size<128)
    learned.set('GET '+u.href,'SOURCE_SSO_READ');
   if(key!=='switchProfile'&&u&&u.origin===api&&['GET','POST'].includes(method)&&/^\/api\/v3\.4\/(?:users\/(?:profiles|subscribers)|content\/(?:menu|page|home|config))(?:\/|$)/.test(u.pathname)&&!/license|drm|playout|playback|stream|activate|purchase|consent/i.test(u.pathname)&&learned.size<128)learned.set(method+' '+u.href,'SOURCE_RESPONSE_LINK');
  }
  for(const [k,v]of Object.entries(o).slice(0,256))walk(v,depth+1,k);
 }walk(value,0,'');
}
function validBody(kind,bytes){if(!Buffer.isBuffer(bytes)||bytes.length>32768)return false;if(kind==='PROFILE_SELECT')return bytes.length===0;if(!['CREDENTIAL_LOGIN','QR_EXCHANGE'].includes(kind))return true;
 try{const o=JSON.parse(bytes.toString('utf8'));const keys=kind==='CREDENTIAL_LOGIN'?['apiKey','password','username']:['apiKey','guid','otp'];return o&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.sort().join(',')&&keys.every(k=>(typeof o[k]==='string'&&o[k].length>0&&o[k].length<=8192)||(k==='otp'&&Number.isSafeInteger(o[k])&&o[k]>=0));}catch{return false;}
}
function allowRedirect(from,to,method,context={}){
 const a=parse(from),b=parse(to);if(!a||!b||method!=='GET')return false;
 if(a.origin===api&&b.origin===api&&Object.hasOwn(context,'status')){
  const authorizedPost=context.originalMethod==='POST'&&['QR_EXCHANGE','CREDENTIAL_LOGIN','PROFILE_SELECT'].includes(role(from,'POST'));
  const authorizedGet=['SOURCE_AUTH_CONTINUATION_READ','SOURCE_SSO_READ','SOURCE_REDIRECT_READ','AUTH_SSO_READ'].includes(role(from,'GET'));
  if(context.status!==303||!(authorizedPost||authorizedGet)||!isSourceApiRead(to,'GET'))return false;
  // Learn the exact opaque provider Location before native followRedirect, so
  // the existing webRequest guard permits this GET while preserving its query.
  // Chromium owns 303 POST -> GET rewriting; no POST body is replayed here.
  if(learned.size>=128&&!learned.has('GET '+b.href))return false;
  learned.set('GET '+b.href,'SOURCE_AUTH_CONTINUATION_READ');return true;
 }
 if(a.origin!==b.origin){return a.origin===account&&b.origin===canonicalAccount&&a.pathname==='/user-login'&&b.pathname===a.pathname&&role(from,'GET')==='QR_POLL'&&role(to,'GET')==='QR_POLL'&&[...a.searchParams.entries()].every(([k,v])=>b.searchParams.get(k)===v);}
 if(role(to,method))return true;
 if(role(from,'GET')==='QR_POLL'&&a.origin===account&&a.pathname===b.pathname){
  const keys=[...b.searchParams.keys()];if(keys.length>12||new Set(keys).size!==keys.length)return false;
  if(![...a.searchParams.entries()].every(([k,v])=>b.searchParams.get(k)===v))return false;
  if(!keys.every(k=>/^[A-Za-z0-9_]{1,64}$/.test(k))||[...b.searchParams.values()].some(v=>v.length>4096))return false;
  learned.set('GET '+b.href,'QR_POLL');return true;
 }
 return false;
}
module.exports={role,learn,validBody,allowRedirect,redirectTargetRole,isSourceApiRead};
