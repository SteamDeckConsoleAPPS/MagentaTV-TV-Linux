'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createSessionFetch}=require('./session-fetch.cjs');
const policy=require('./auth-policy.cjs');
const from='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/otp/en';
function fakeRequest({target,status=303,redirectMethod='GET',responseHeaders={}}){
 let requestOptions,writes=[],follows=0,aborts=0;
 const request=options=>{
  requestOptions=options;const req=new EventEmitter();
  req.write=bytes=>writes.push(bytes);
  req.abort=()=>{aborts++;};
  req.end=()=>queueMicrotask(()=>req.emit('redirect',status,redirectMethod,target,{}));
  req.followRedirect=()=>{follows++;const response=new EventEmitter();response.statusCode=200;response.headers={'content-type':'application/json',...responseHeaders};
   req.emit('response',response);queueMicrotask(()=>{response.emit('data',Buffer.from('{}'));response.emit('end');});};
  return req;
 };
 return{request,metrics:()=>({requestOptions,writes,follows,aborts})};
}

test('native 303 GET follows exact provider read with original POST written only once',async()=>{
 const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/subscribers/synthetic-redirect?opaque=synthetic-private';
 const fake=fakeRequest({target}),records=[],body=Buffer.from('synthetic-original-body');
 const fetch=createSessionFetch({request:fake.request,session:{},allowRedirect:policy.allowRedirect,redirectTargetRole:policy.redirectTargetRole,record:entry=>records.push(entry)});
 const response=await fetch(from,{method:'POST',body,headers:{'X-DeviceAlias':'SmartTVWebOS',Authorization:'synthetic-secret'}});
 assert.equal(response.status,200);assert.equal(await response.text(),'{}');
 const metrics=fake.metrics();assert.equal(metrics.follows,1);assert.equal(metrics.aborts,0);assert.deepEqual(metrics.writes,[body]);
 assert.equal(metrics.requestOptions.headers.Authorization,undefined);assert.equal(metrics.requestOptions.redirect,'manual');
 assert.equal(records[0].targetFamily,'SUBSCRIBER_READ');assert.equal(records[0].allowed,true);
 assert.equal(JSON.stringify(records).includes('synthetic-'),false);
 assert.equal(policy.role(target,'GET'),'SOURCE_AUTH_CONTINUATION_READ');
});

test('profile POST follows a two-step native 303 GET menu chain without replay or private diagnostics',async()=>{
 const start='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/synthetic-chain-start';
 const first='https://mwapi-prod.cosmotetvott.gr/api/v3.4/content/navigation?opaque=synthetic-private-first';
 const second='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/menu/read?opaque=synthetic-private-second';
 policy.learn({availableProfiles:[{switchProfile:{href:start,'http:method':'POST'}}]});
 let follows=0,writes=0;const records=[];
 const request=()=>{
  const req=new EventEmitter();req.abort=()=>{};req.write=()=>{writes++;};
  req.end=()=>queueMicrotask(()=>req.emit('redirect',303,'GET',first,{}));
  req.followRedirect=()=>{
   follows++;
   if(follows===1){assert.equal(policy.role(first,'GET'),'SOURCE_AUTH_CONTINUATION_READ');queueMicrotask(()=>req.emit('redirect',303,'GET',second,{}));}
   else{assert.equal(policy.role(second,'GET'),'SOURCE_AUTH_CONTINUATION_READ');const response=new EventEmitter();response.statusCode=200;response.headers={'content-type':'application/json'};req.emit('response',response);queueMicrotask(()=>{response.emit('data',Buffer.from('{"simpleProfile":{}}'));response.emit('end');});}
  };return req;
 };
 const response=await createSessionFetch({request,session:{},allowRedirect:policy.allowRedirect,redirectTargetRole:policy.redirectTargetRole,record:entry=>records.push(entry)})(start,{method:'POST',body:Buffer.alloc(0)});
 assert.equal(response.status,200);assert.equal(follows,2);assert.equal(writes,1);
 assert.deepEqual(records.map(entry=>entry.targetFamily),['API_READ','API_READ']);
 assert.equal(JSON.stringify(records).includes('synthetic-private'),false);
});

test('foreign redirect and native body-preserving 307 are denied without body replay',async()=>{
 for(const fixture of [{target:'https://unrelated.invalid/api/v3.4/users/profiles/private'},
  {target:'https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/profiles/307-private',status:307,redirectMethod:'POST'}]){
  const fake=fakeRequest(fixture),records=[],body=Buffer.from('synthetic-original-body');
  const response=await createSessionFetch({request:fake.request,session:{},allowRedirect:policy.allowRedirect,redirectTargetRole:policy.redirectTargetRole,record:entry=>records.push(entry)})(from,{method:'POST',body});
  assert.equal(response.status,fixture.status||303);assert.equal(fake.metrics().follows,0);assert.deepEqual(fake.metrics().writes,[body]);
  assert.equal(records[0].allowed,false);assert.equal(JSON.stringify(records).includes('307-private'),false);
 }
});

test('genuine provider Date survives both transport layers; cookie/location headers do not escape',async()=>{
 const date='Thu, 03 Dec 2026 12:34:56 GMT';
 const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/sso/en';
 const fake=fakeRequest({target,responseHeaders:{DaTe:date,'Set-Cookie':'synthetic-private-cookie',Location:'https://synthetic.invalid/private'}});
 const nativeFetch=createSessionFetch({request:fake.request,session:{},allowRedirect:policy.allowRedirect,redirectTargetRole:policy.redirectTargetRole});
 const {forward}=require('./auth-transport.cjs');
 const response=await forward({target:from,method:'POST',bytes:Buffer.from(JSON.stringify({apiKey:'synthetic',guid:'synthetic',otp:'synthetic'})),fetchImpl:nativeFetch});
 assert.equal(response.headers.get('date'),date);
 assert.equal(response.headers.has('set-cookie'),false);assert.equal(response.headers.has('location'),false);
});
