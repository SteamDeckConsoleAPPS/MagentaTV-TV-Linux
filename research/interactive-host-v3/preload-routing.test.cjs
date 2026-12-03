'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('./preload.cjs'),'utf8');
const policy=require('./auth-policy.cjs');
function prepare(routeTable=[]){
 const calls=[];
 class XHR{open(...args){calls.push(args);}}
 const window={PalmServiceBridge:function ExistingBridge(){}};
 // Isolate the auth/metadata layer. Playback and EME layers have separate tests.
 vm.runInNewContext(source.replace('/*__ROUTE_TABLE__*/[]',JSON.stringify(routeTable)),{require:name=>{assert.equal(name,'electron');return{contextBridge:{exposeInMainWorld(){},executeInMainWorld:({func,args=[]})=>{if(['installUnavailableLinuxBridge','installExactPublicMetadataTransport'].includes(func.name))func(...args);}}};},
  window,XMLHttpRequest:XHR,URL,location:{href:'magenta-ui://app/index.html'},queueMicrotask});
 return{calls,XHR};
}
test('profile auth POST is routed to local guarded proxy without granting remote unknown URLs',()=>{
 const {calls,XHR}=prepare(),xhr=new XHR();
 const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/synthetic-profile?opaque=synthetic-private';
 xhr.open('POST',target,true);const proxy=new URL(calls[0][1]);
 assert.equal(proxy.origin,'null');assert.equal(proxy.protocol,'magenta-ui:');assert.equal(proxy.host,'app');
 assert.equal(proxy.pathname,'/__auth/proxy');assert.equal(proxy.searchParams.get('url'),target);
 assert.equal(policy.role(target,'POST'),null);
 policy.learn({availableProfiles:[{switchProfile:{href:target,'http:method':'POST'}}]});
 assert.equal(policy.role(target,'POST'),'PROFILE_SELECT');
 const unknown='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/synthetic-unknown';
 xhr.open('POST',unknown,true);assert.equal(new URL(calls[1][1]).pathname,'/__auth/proxy');assert.equal(policy.role(unknown,'POST'),null);
});
test('foreign provider POST never receives a local auth route',()=>{
 const {calls,XHR}=prepare(),target='https://unrelated.invalid/api/v3.4/users/auth/profile';
 new XHR().open('POST',target,true);assert.equal(calls[0][1],target);
});

test('versioned provider reads proxy after exact public metadata mapping without global CORS changes',()=>{
 const {calls,XHR}=prepare();
 for(const method of ['GET','HEAD']){
  const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/catalog/ribbons/synthetic?opaque=private';
  new XHR().open(method,target,true);
  const proxy=new URL(calls.at(-1)[1]);assert.equal(proxy.pathname,'/__auth/proxy');assert.equal(proxy.searchParams.get('url'),target);
 }
 const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/catalog/ribbons/synthetic';
 new XHR().open('POST',target,true);assert.equal(calls.at(-1)[1],target);
 const exact='https://mwapi-prod.cosmotetvott.gr/api/v3.4/catalog/config?opaque=synthetic-public-metadata';
 const mapped=prepare([{url:exact,path:'/__public/start'}]);new mapped.XHR().open('GET',exact,true);
 assert.equal(mapped.calls[0][1],'/__public/start');
});
