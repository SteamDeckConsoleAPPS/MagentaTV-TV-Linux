'use strict';
const QUERY_KEYS=['_clientId','_id','_sequenceToken','_encryptedLock','form','schema'];
function parse(value){
 try{if(typeof value!=='string'||value.length>16384)return null;const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.port&&u.hostname.includes('.')&&!/^(?:localhost|\d|\[)/.test(u.hostname)&&!/(?:\.local|\.internal|\.localhost)$/.test(u.hostname)?u:null;}catch{return null;}
}
function text(value,max=4096){return typeof value==='string'&&value.length>0&&value.length<=max&&!/[\x00\r\n]/.test(value);}
function plain(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function decode(value){return value.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[0-9a-f]+);/gi,item=>{
 const fixed={'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>'};if(Object.hasOwn(fixed,item))return fixed[item];
 const n=item[2].toLowerCase()==='x'?parseInt(item.slice(3,-1),16):parseInt(item.slice(2,-1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
});}
function attrs(value){const out={};for(const m of value.matchAll(/([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/g))out[m[1].toLowerCase()]=decode(m[2].slice(1,-1));return out;}
function createConcurrencyPolicy({isAuthorizedSmil=()=>false}={}){
 const locks=new Map();
 function key(lock){return lock.update.origin+lock.update.pathname+'\n'+lock.id;}
 function learnSmil(source,value){
  let allowed=false;try{allowed=isAuthorizedSmil(source)===true;}catch{}
  if(!allowed||typeof value!=='string'||Buffer.byteLength(value)>2097152||/<!DOCTYPE|<!ENTITY/i.test(value))return{descriptorPresent:false,recorded:false};
  const clean=value.replace(/<!--[\s\S]*?-->/g,'');
  if(!/<(?:[\w.-]+:)?smil(?:\s|>)/i.test(clean))return{descriptorPresent:false,recorded:false};
  const head=clean.match(/<(?:[\w.-]+:)?head\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?head\s*>/i)?.[1];
  const rows=head?Array.from(head.matchAll(/<(?:[\w.-]+:)?meta\b[^>]*>/gi),m=>attrs(m[0])):[];
  if(rows[0]?.name!=='concurrencyInstance')return{descriptorPresent:false,recorded:false};
  if(rows.length<6)return{descriptorPresent:true,recorded:false};
  const service=rows[2].content,id=rows[3].content,sequence=rows[4].content,encrypted=rows[5].content;
  const base=parse(service);if(!base||base.search||!text(id)||!text(sequence)||!text(encrypted)||locks.size>=32)return{descriptorPresent:true,recorded:false};
  // Match the source's literal base + /web/Concurrency/... concatenation,
  // including a possible service-provided trailing slash; do not normalize it.
  const update=parse(service+'/web/Concurrency/update'),unlock=parse(service+'/web/Concurrency/unlock');
  if(!update||!unlock||update.origin!==base.origin||unlock.origin!==base.origin)return{descriptorPresent:true,recorded:false};
  const lock={update,unlock,id,sequence,encrypted};locks.set(key(lock),lock);
  return{descriptorPresent:true,recorded:true};
 }
 function find(value,method){
  if(String(method).toUpperCase()!=='GET')return null;const u=parse(value);if(!u)return null;
  const entries=[...u.searchParams];if(entries.length!==QUERY_KEYS.length||!entries.every(([name])=>QUERY_KEYS.includes(name))||new Set(entries.map(([name])=>name)).size!==QUERY_KEYS.length)return null;
  if(u.searchParams.get('_clientId')!=='smarttvPlayer'||u.searchParams.get('form')!=='json'||u.searchParams.get('schema')!=='1.0')return null;
  for(const [id,lock]of locks){
   if(u.searchParams.get('_id')!==lock.id||u.searchParams.get('_sequenceToken')!==lock.sequence||u.searchParams.get('_encryptedLock')!==lock.encrypted)continue;
   if(u.origin===lock.update.origin&&u.pathname===lock.update.pathname)return{key:id,lock,kind:'CONCURRENCY_UPDATE_GET'};
   if(u.origin===lock.unlock.origin&&u.pathname===lock.unlock.pathname)return{key:id,lock,kind:'CONCURRENCY_UNLOCK_GET'};
  }return null;
 }
 function role(value,method){return find(value,method)?.kind||null;}
 function validBody(kind,bytes){return ['CONCURRENCY_UPDATE_GET','CONCURRENCY_UNLOCK_GET'].includes(kind)&&Buffer.isBuffer(bytes)&&bytes.length===0;}
 function selectHeaders(value,method,incoming){
  if(!role(value,method))return null;const result={},entries=typeof incoming?.entries==='function'?Array.from(incoming.entries()):Object.entries(incoming||{});
  for(const [name,value]of entries){const lower=name.toLowerCase();if(['accept','accept-language','content-type','x-devicealias','x-client-version'].includes(lower)&&text(value,4096))result[lower]=value;}
  return result;
 }
 function learnResponse(target,document){
  const match=find(target,'GET');if(!match||!plain(document)||document.isException)return{updated:false,released:false};
  if(match.kind==='CONCURRENCY_UPDATE_GET'){
   const next=document.updateResponse;if(!plain(next)||!text(next.id)||!text(next.sequenceToken)||!text(next.encryptedLock))return{updated:false,released:false};
   const lock={...match.lock,id:next.id,sequence:next.sequenceToken,encrypted:next.encryptedLock},nextKey=key(lock);
   if(nextKey!==match.key&&locks.has(nextKey))return{updated:false,released:false};
   locks.delete(match.key);locks.set(nextKey,lock);return{updated:true,released:false};
  }
  if(document.unlockResponse===true||plain(document.unlockResponse)){locks.delete(match.key);return{updated:false,released:true};}
  return{updated:false,released:false};
 }
 function releaseRequests(){
  // These private native request descriptors contain session material. Never
  // put them in diagnostics, receipts, screenshots, command arguments or Git.
  return Array.from(locks.values(),lock=>{const u=new URL(lock.unlock.href);for(const [name,value]of Object.entries({_clientId:'smarttvPlayer',_id:lock.id,_sequenceToken:lock.sequence,_encryptedLock:lock.encrypted,form:'json',schema:'1.0'}))u.searchParams.set(name,value);return{url:u.href,method:'GET',kind:'CONCURRENCY_UNLOCK_GET'};});
 }
 function summary(){return{activeLocks:locks.size};}
 return{learnSmil,role,validBody,selectHeaders,learnResponse,releaseRequests,summary};
}
module.exports={createConcurrencyPolicy};
