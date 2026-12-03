'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const{createPlaybackPolicy}=require('./playback-session-policy.cjs');
const{createPlaybackTransport}=require('./playback-transport.cjs');
const source='https://link.eu.theplatform.com/s/synthetic/release';
const smil='<smil><head><meta name="concurrencyInstance" content="synthetic"/><meta content="15"/><meta content="https://concurrency.synthetic.example/service"/><meta content="synthetic-private-id"/><meta content="synthetic-private-sequence"/><meta content="synthetic-private-encrypted"/></head><body><video src="https://cdn.synthetic.example/assets/synthetic/index.mpd"/><param value="pid=synthetic"/></body></smil>';
function seed(){const p=createPlaybackPolicy();p.learn({entries:[{signedPublicUrl:source}]});assert.equal(p.learnSmil(source,smil).concurrencyRecorded,true);return p;}
test('composed SMIL callback establishes only genuine media and its exact concurrency tuple',()=>{
 const p=createPlaybackPolicy();assert.equal(p.learnSmil(source,smil).concurrencyRecorded,false);
 p.learn({entries:[{signedPublicUrl:source}]});const facts=p.learnSmil(source,smil);
 assert.equal(facts.concurrencyDescriptorPresent,true);assert.equal(facts.concurrencyRecorded,true);
 const release=p.releaseRequests()[0];assert.equal(p.role(release.url,'GET'),'CONCURRENCY_UNLOCK_GET');
 assert.equal(p.role('https://cdn.synthetic.example/assets/synthetic/index.mpd','GET'),'PLAYBACK_MANIFEST_GET');
 assert.equal(p.validBody('CONCURRENCY_UNLOCK_GET',Buffer.alloc(0)),true);assert.equal(p.validBody('CONCURRENCY_UNLOCK_GET',Buffer.from('{}')),false);
 assert.equal(p.learnRedirect(release.url,release.url,'GET',302),false);
});
for(const contentType of ['application/json','text/plain; charset=utf-8'])test('native update/unlock advances session with '+contentType,async()=>{
 const p=seed(),initial=p.releaseRequests()[0].url,update=new URL(initial);update.pathname=update.pathname.replace(/unlock$/,'update');
 const records=[],observed=[];
 const forward=createPlaybackTransport({policy:p,session:{},record:value=>records.push(value),request(options){
  observed.push(options);const req=new EventEmitter();req.abort=()=>{};req.end=()=>queueMicrotask(()=>{
   const response=new EventEmitter();response.statusCode=200;response.headers={'content-type':contentType};req.emit('response',response);
   const document=options.url.includes('/update?')?{updateResponse:{id:'synthetic-private-rotated',sequenceToken:'synthetic-private-next',encryptedLock:'synthetic-private-lock'}}:{unlockResponse:{}};
   response.emit('data',Buffer.from(JSON.stringify(document)));response.emit('end');
  });return req;
 }});
 assert.equal((await forward({target:update.href,method:'GET',headers:{Authorization:'Basic private',Cookie:'private',Accept:'application/json'}})).status,200);
 assert.equal(p.role(update.href,'GET'),null);assert.equal(observed[0].headers.authorization,undefined);assert.equal(observed[0].headers.cookie,undefined);
 const next=p.releaseRequests()[0];assert.notEqual(next.url,initial);
 assert.equal((await forward({target:next.url,method:'GET'})).status,200);
 assert.deepEqual(p.summary(),{activeLocks:0});assert.deepEqual(p.releaseRequests(),[]);
 assert.ok(records.some(value=>value.category==='CONCURRENCY_STATE'&&value.updated));
 assert.ok(records.some(value=>value.category==='CONCURRENCY_STATE'&&value.released));
 assert.equal(JSON.stringify(records).includes('synthetic-private'),false);
});
test('successful HTTP alone cannot clear an unconfirmed lock',()=>{
 const p=seed(),release=p.releaseRequests()[0];
 assert.deepEqual(p.learnResponse(release.url,{isException:true}),{concurrencyUpdated:false,concurrencyReleased:false});
 assert.equal(p.summary().activeLocks,1);
});
