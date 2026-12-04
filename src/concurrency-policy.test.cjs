'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const{createConcurrencyPolicy}=require('./concurrency-policy.cjs');
const source='https://link.eu.theplatform.com/s/synthetic/release';
const base='https://concurrency.synthetic.example/service';
function smil(service=base,id='synthetic-id',sequence='synthetic-sequence',encrypted='synthetic+encrypted='){
 return '<smil><head><meta name="concurrencyInstance" content="synthetic"/><meta content="15"/><meta content="'+service+'"/><meta content="'+id+'"/><meta content="'+sequence+'"/><meta content="'+encrypted+'"/></head><body/></smil>';
}
function seed(){const p=createConcurrencyPolicy({isAuthorizedSmil:url=>url===source});assert.equal(p.learnSmil(source,smil()).recorded,true);return p;}
function updateFor(p){const u=new URL(p.releaseRequests()[0].url);u.pathname=u.pathname.replace(/unlock$/,'update');return u.href;}
test('only an authorized actual SMIL descriptor seeds current exact lock tuple',()=>{
 const denied=createConcurrencyPolicy();assert.equal(denied.learnSmil(source,smil()).recorded,false);assert.equal(denied.summary().activeLocks,0);
 const p=seed(),unlock=p.releaseRequests()[0];assert.equal(p.role(unlock.url,'GET'),'CONCURRENCY_UNLOCK_GET');
 assert.equal(p.role(updateFor(p),'GET'),'CONCURRENCY_UPDATE_GET');assert.equal(p.role(unlock.url,'POST'),null);assert.equal(p.role(unlock.url,'HEAD'),null);
 assert.deepEqual(p.summary(),{activeLocks:1});
 assert.equal(JSON.stringify(p.summary()).includes('synthetic'),false);
});
test('changed query values, duplicate keys, foreign path/origin and unknown operations fail closed',()=>{
 const p=seed(),valid=p.releaseRequests()[0].url;
 for(const value of [valid.replace('synthetic-id','other-id'),valid.replace('synthetic-sequence','other-sequence'),valid+'&_id=synthetic-id',
  valid.replace('smarttvPlayer','other-client'),valid.replace('form=json','form=xml'),valid.replace('schema=1.0','schema=2.0'),
  valid.replace('concurrency.synthetic.example','unrelated.invalid'),valid.replace('/unlock','/delete'),valid.replace('https:','http:'),
  valid.replace('https://','https://user:pass@')])assert.equal(p.role(value,'GET'),null);
 assert.equal(p.validBody('CONCURRENCY_UNLOCK_GET',Buffer.alloc(0)),true);assert.equal(p.validBody('CONCURRENCY_UNLOCK_GET',Buffer.from('{}')),false);
});
test('only genuine authorized update response advances tokens and invalidates old request',()=>{
 const p=seed(),old=updateFor(p);
 assert.deepEqual(p.learnResponse('https://unrelated.invalid/',{updateResponse:{id:'other',sequenceToken:'other',encryptedLock:'other'}}),{updated:false,released:false});
 assert.deepEqual(p.learnResponse(old,{updateResponse:{id:'rotated-id',sequenceToken:'rotated-sequence',encryptedLock:'rotated+encrypted='}}),{updated:true,released:false});
 assert.equal(p.role(old,'GET'),null);assert.equal(p.role(updateFor(p),'GET'),'CONCURRENCY_UPDATE_GET');
 assert.deepEqual(p.learnResponse(old,{updateResponse:{id:'stale',sequenceToken:'stale',encryptedLock:'stale'}}),{updated:false,released:false});
 const unlock=p.releaseRequests()[0];assert.deepEqual(p.learnResponse(unlock.url,{unlockResponse:{}}),{updated:false,released:true});
 assert.equal(p.summary().activeLocks,0);assert.equal(p.role(unlock.url,'GET'),null);assert.deepEqual(p.releaseRequests(),[]);
});
test('Basic/cookies/session headers never accompany concurrency',()=>{
 const p=seed(),url=updateFor(p);
 assert.deepEqual(p.selectHeaders(url,'GET',{Authorization:'Basic synthetic',Cookie:'synthetic','Proxy-Authorization':'synthetic',Accept:'application/json','X-Client-Version':'59'}),{accept:'application/json','x-client-version':'59'});
 assert.equal(p.selectHeaders('https://unrelated.invalid/','GET',{Authorization:'Basic synthetic'}),null);
});
test('malformed/foreign descriptors and XML entities cannot grant account or local service authority',()=>{
 const p=createConcurrencyPolicy({isAuthorizedSmil:url=>url===source});
 for(const value of [smil('http://concurrency.synthetic.example'),smil('https://localhost/service'),smil('https://127.0.0.1/service'),
  '<!DOCTYPE smil [<!ENTITY x SYSTEM "file:///private">]>'+smil(),'<smil><head><meta name="other"/></head></smil>'])assert.equal(p.learnSmil(source,value).recorded,false);
 assert.equal(p.learnSmil('https://unrelated.invalid/source',smil()).recorded,false);assert.equal(p.summary().activeLocks,0);
 const trailing=smil(base+'/');assert.equal(p.learnSmil(source,trailing).recorded,true);
 assert.ok(new URL(p.releaseRequests()[0].url).pathname.includes('//web/Concurrency/unlock'));
});
