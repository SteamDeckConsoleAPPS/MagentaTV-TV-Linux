'use strict';
const API='https://mwapi-prod.cosmotetvott.gr';
const WV='https://widevine.entitlement.eu.theplatform.com';
const WV_PATH='/wv/web/ModularDrm/getRawWidevineLicense';
function parse(value){try{if(typeof value!=='string'||value.length>16384)return null;const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.port&&!/%(?:2f|5c)/i.test(u.pathname)&&u.hostname.includes('.')&&!/^(?:localhost|\d|\[)/.test(u.hostname)&&!/(?:\.local|\.internal|\.localhost)$/.test(u.hostname)?u:null;}catch{return null;}}
function obj(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function str(value,max=4096){return typeof value==='string'&&value.length>0&&value.length<=max;}
function keys(value,list){return obj(value)&&Object.keys(value).sort().join(',')===list.slice().sort().join(',');}
function entities(value){return value.replace(/&(?:amp|quot|apos|lt|gt);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>'}[x]));}
function attrs(tag){const result={};for(const m of tag.matchAll(/([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/g))result[m[1].toLowerCase()]=entities(m[2].slice(1,-1));return result;}
function xml(value,root){if(typeof value!=='string'||Buffer.byteLength(value)>2097152||/<!DOCTYPE|<!ENTITY/i.test(value))return null;const clean=value.replace(/<!--[\s\S]*?-->/g,'');return new RegExp('<(?:[\\w.-]+:)?'+root+'(?:\\s|>)','i').test(clean)?clean:null;}
function createPlaybackPolicy(){
 // Separate bounded LRU groups keep frequently refreshed catalog/selector links
 // usable after a long playback session. Eviction removes authority; it never
 // grants a host or a query pattern merely because the cache is full.
 const limits={metadata:512,selectors:1024,manifests:128,media:512};
 const exact=new Map(),groups=Object.fromEntries(Object.keys(limits).map(name=>[name,new Map()])),pids=new Map(),directories=new Map();
 const evictions={metadata:0,selectors:0,manifests:0,media:0,directories:0,licenses:0};
 function groupFor(kind){if(kind==='PLAYBACK_SMIL_GET')return'selectors';if(kind==='PLAYBACK_MANIFEST_GET')return'manifests';if(['PLAYBACK_SEGMENT_GET','PLAYBACK_SUBTITLE_GET'].includes(kind))return'media';if(/^(?:PLAYBACK|CHANNEL_MEDIA)_METADATA_(?:POST|GET)$/.test(kind))return'metadata';return null;}
 function touch(map,key,value){map.delete(key);map.set(key,value);}
 function add(value,method,kind){
  const u=parse(value),group=groupFor(kind);if(!u||!group)return false;
  const key=method+' '+u.href,old=exact.get(key);if(old)groups[old.group].delete(key);
  const entries=groups[group];
  if(entries.size>=limits[group]){const oldest=entries.keys().next().value;entries.delete(oldest);exact.delete(oldest);evictions[group]++;}
  exact.set(key,{kind,group});touch(entries,key,true);return true;
 }
 function exactRole(key){const entry=exact.get(key);if(!entry)return null;touch(groups[entry.group],key,true);return entry.kind;}
 function addLicense(pid){if(!pids.has(pid)&&pids.size>=128){pids.delete(pids.keys().next().value);evictions.licenses++;}touch(pids,pid,true);}
 function addDirectory(origin,path){const key=origin+' '+path;if(!directories.has(key)&&directories.size>=64){directories.delete(directories.keys().next().value);evictions.directories++;}touch(directories,key,{origin,path});}
 function learn(document){
  let visited=0,playRequests=0,smilRequests=0,channelMediaRequests=0;
  function walk(value,depth,key){if(depth>9||++visited>8192||!value||typeof value!=='object')return;
   if(obj(value)&&['play','playTrailer','getChannelsMedia'].includes(key)&&str(value.href,16384)){
    const u=parse(value.href);let path='';try{path=decodeURIComponent(u?.pathname||'');}catch{}
    if(u&&u.origin===API&&/^\/api\/v3\.4\//.test(u.pathname)&&!/logout|delete|purchase|register|consent|activate|reset|modify|update/i.test(path)&&(!Object.hasOwn(value,'http:method')||String(value['http:method']).toUpperCase()==='POST')){
     if(key==='getChannelsMedia')channelMediaRequests+=add(u.href,'POST','CHANNEL_MEDIA_METADATA_POST')?1:0;
     else playRequests+=add(u.href,'POST','PLAYBACK_METADATA_POST')?1:0;
    }
   }
   if(obj(value)&&str(value.signedPublicUrl,16384)){
    const u=parse(value.signedPublicUrl);if(u&&u.origin==='https://link.eu.theplatform.com')smilRequests+=add(u.href,'GET','PLAYBACK_SMIL_GET')?1:0;
   }
   for(const [name,child]of Object.entries(value).slice(0,512))if(child&&typeof child==='object')walk(child,depth+1,name);
  }walk(document,0,'');return{playRequests,smilRequests,channelMediaRequests};
 }
 function role(value,method){
  const u=parse(value);method=String(method).toUpperCase();if(!u)return null;
  const found=exactRole(method+' '+u.href)||(method==='HEAD'?exactRole('GET '+u.href):null);if(found)return found;
  const q=[...u.searchParams];
  if(method==='POST'&&u.origin===WV&&u.pathname===WV_PATH&&q.length===2&&q.every(([k])=>['schema','releasePid'].includes(k))&&u.searchParams.get('schema')==='1.0'&&pids.has(u.searchParams.get('releasePid'))){touch(pids,u.searchParams.get('releasePid'),true);return'WIDEVINE_LICENSE_POST';}
  if(['GET','HEAD'].includes(method))for(const [key,row]of directories){if(row.origin===u.origin&&u.pathname.startsWith(row.path)){touch(directories,key,row);return'PLAYBACK_SEGMENT_GET';}}
  return null;
 }
 function learnSmil(source,value){
  const clean=xml(value,'smil');if(role(source,'GET')!=='PLAYBACK_SMIL_GET'||!clean)return{accepted:false,manifests:0,licenses:0};let manifests=0;
  for(const m of clean.matchAll(/<(?:[\w.-]+:)?video\b[^>]*>/gi)){const src=attrs(m[0]).src;if(src)try{manifests+=add(new URL(src,source).href,'GET','PLAYBACK_MANIFEST_GET')?1:0;}catch{}}
  for(const m of clean.matchAll(/<(?:[\w.-]+:)?textstream\b[^>]*>/gi)){const a=attrs(m[0]);if(a.src&&a.type==='text/vtt')try{add(new URL(a.src,source).href,'GET','PLAYBACK_SUBTITLE_GET');}catch{}}
  const param=clean.match(/<(?:[\w.-]+:)?param\b[^>]*>/i);if(param)for(const part of (attrs(param[0]).value||'').split('|')){const [key,pid]=part.split('=');if(key==='pid'&&str(pid,1024))addLicense(pid);}
  return{accepted:true,manifests,licenses:pids.size};
 }
 function learnManifest(source,value){
  const clean=xml(value,'MPD');if(role(source,'GET')!=='PLAYBACK_MANIFEST_GET'||!clean)return{accepted:false,directories:0};
  const candidates=[source];for(const m of clean.matchAll(/<(?:[\w.-]+:)?BaseURL\b[^>]*>([^<]+)<\/(?:[\w.-]+:)?BaseURL\s*>/gi))try{candidates.push(new URL(entities(m[1].trim()),source).href);}catch{}
  for(const value of candidates){const u=parse(value);if(!u)continue;const path=u.pathname.endsWith('/')?u.pathname:u.pathname.slice(0,u.pathname.lastIndexOf('/')+1);
   // Only the genuine selected manifest's non-root delivery directories become
   // readable. No guessed CDN hosts or origin-wide media grant is introduced.
   if(path!=='/')addDirectory(u.origin,path);
  }return{accepted:true,directories:directories.size};
 }
 function validBody(kind,bytes){
  if(!Buffer.isBuffer(bytes))return false;if(kind==='WIDEVINE_LICENSE_POST')return bytes.length>0&&bytes.length<=1048576;
  if(!['PLAYBACK_METADATA_POST','CHANNEL_MEDIA_METADATA_POST'].includes(kind))return bytes.length===0;if(bytes.length===0||bytes.length>32768)return false;
  try{const b=JSON.parse(bytes.toString('utf8')),shape=kind==='CHANNEL_MEDIA_METADATA_POST'?keys(b,['device','selectorParameters']):keys(b,['device','selectorParameters','setSelectorToken'])&&b.setSelectorToken===false;return shape&&keys(b.device,['type','name','hardwareId'])&&Object.values(b.device).every(v=>str(v,1024))&&keys(b.selectorParameters,['format','tracking','formats','clientId'])&&b.selectorParameters.format==='SMIL'&&b.selectorParameters.tracking===true&&b.selectorParameters.formats==='MPEG-DASH'&&b.selectorParameters.clientId==='smarttvPlayer';}catch{return false;}
 }
 function selectHeaders(value,method,incoming){
  const kind=role(value,method);if(!kind)return null;const result={},entries=typeof incoming?.entries==='function'?Array.from(incoming.entries()):Object.entries(incoming||{});
  for(const [name,value]of entries){const key=name.toLowerCase();if(typeof value!=='string'||value.length>32768||/[\x00\r\n]/.test(value))continue;
   if(['accept','accept-language','content-type','range','if-range'].includes(key))result[key]=value;
   else if((kind.startsWith('PLAYBACK_METADATA_')||kind.startsWith('CHANNEL_MEDIA_METADATA_'))&&['x-devicealias','x-client-version'].includes(key))result[key]=value;
   else if(['PLAYBACK_SMIL_GET','WIDEVINE_LICENSE_POST'].includes(kind)&&key==='authorization'&&/^Basic [A-Za-z0-9+/]+={0,2}$/.test(value))result[key]=value;
  }return result;
 }
 function learnRedirect(source,target,method,status){
  const a=parse(source),b=parse(target);method=String(method).toUpperCase();if(!a||!b||!['GET','HEAD'].includes(method)||![301,302,303,307,308].includes(status))return false;
  const sourceKind=role(source,'GET')||role(source,'HEAD');
  if(a.origin!==b.origin){
   // A selected media server may hand off delivery to another public CDN.
   // Learn only that exact native Location and retain its media-read role.
   // SMIL Basic auth, account requests and license POSTs never cross origins.
   return ['PLAYBACK_MANIFEST_GET','PLAYBACK_SEGMENT_GET','PLAYBACK_SUBTITLE_GET'].includes(sourceKind)&&b.origin!==API&&b.origin!==WV&&add(b.href,'GET',sourceKind);
  }
  if(b.origin===API&&(!/^\/api\/v3\.4\//.test(b.pathname)||/logout|delete|purchase|register|consent|activate|licen[cs]e|drm|reset/i.test(decodeURIComponent(b.pathname))))return false;
  const old=sourceKind;if(old&&old!=='WIDEVINE_LICENSE_POST')return add(b.href,'GET',old);
  const postRole=role(source,'POST');if(status===303&&['PLAYBACK_METADATA_POST','CHANNEL_MEDIA_METADATA_POST'].includes(postRole)&&b.origin===API&&!/logout|delete|purchase|register|consent|activate|license|drm|reset/i.test(b.pathname))return add(b.href,'GET',postRole==='CHANNEL_MEDIA_METADATA_POST'?'CHANNEL_MEDIA_METADATA_GET':'PLAYBACK_METADATA_GET');return false;
 }
 function stats(){return{exactEntries:exact.size,counts:{...Object.fromEntries(Object.entries(groups).map(([name,map])=>[name,map.size])),directories:directories.size,licenses:pids.size},limits:{...limits,directories:64,licenses:128},evictions:{...evictions}};}
 return{learn,learnSmil,learnManifest,role,validBody,selectHeaders,learnRedirect,stats};
}
module.exports={createPlaybackPolicy};
