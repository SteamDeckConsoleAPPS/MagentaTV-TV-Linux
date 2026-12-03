'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');const{forward}=require('./auth-transport.cjs');
const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/cerberus/cosmoid/gate/en';
const bytes=Buffer.from(JSON.stringify({username:'synthetic',password:'synthetic-secret',apiKey:'synthetic'}));
const policy=require('./auth-policy.cjs');
test('original payload stays unchanged; only provider-scoped cookies and source headers are used',async()=>{
 let options,called;const records=[];const response=await forward({target,method:'POST',bytes,record:x=>records.push(x),fetchImpl:async(u,o)=>{called=u;options=o;return new Response('{}',{headers:{'set-cookie':'synthetic-cookie=secret','content-type':'application/json'}});}});
 assert.equal(called,target);assert.equal(options.body,bytes);assert.equal(options.credentials,'include');assert.equal(options.redirect,'manual');assert.deepEqual(Object.keys(options.headers).sort(),['Content-Type','X-Client-Version','X-DeviceAlias']);assert.equal(response.headers.has('set-cookie'),false);assert.equal(JSON.stringify(records).includes('secret'),false);
});
test('foreign redirect is never followed or exposed as a new browser navigation',async()=>{
 let calls=0;const r=await forward({target,method:'POST',bytes,fetchImpl:async(_u,o)=>{calls++;assert.equal(o.redirect,'manual');return new Response('',{status:302,headers:{location:'https://unrelated.invalid/?secret=synthetic'}});}});
 assert.equal(calls,1);assert.equal(r.status,302);assert.equal(r.headers.has('location'),false);
});
test('arbitrary target rejects before fetch and failures expose fixed diagnostics only',async()=>{
 let calls=0;const records=[];const r=await forward({target:'https://unrelated.invalid/',method:'POST',bytes,fetchImpl:async()=>{calls++;}});assert.equal(r.status,403);assert.equal(calls,0);
 const failed=await forward({target,method:'POST',bytes,record:x=>records.push(x),fetchImpl:async()=>{throw new Error('synthetic-secret');}});assert.equal(failed.status,502);assert.deepEqual(records,[{category:'CREDENTIAL_LOGIN',code:'AUTH_TRANSPORT_FAILED'}]);
});

test('provider empty waiting reply stays empty and is never fabricated into authorization JSON',async()=>{
 const records=[];const target='https://account.cosmote.gr/user-login?p_p_id=CosmoteLogin_INSTANCE_XQ2b6cwTiH8w&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_resource_id=doPolling&p_p_cacheability=cacheLevelPage&key=synthetic';
 const r=await forward({target,method:'GET',bytes:Buffer.alloc(0),record:x=>records.push(x),fetchImpl:async()=>new Response('',{headers:{'content-type':'text/html;charset=UTF-8'}})});
 assert.equal(await r.text(),'');const shape=records.find(x=>x.category==='QR_POLL_SHAPE');assert.equal(shape.emptyBody,true);assert.equal(shape.htmlDocument,false);assert.equal(shape.guidPresent,false);assert.equal(shape.otpPresent,false);
});
test('completed OTP exchange retains exact provider body and records only bounded safe shape',async()=>{
 const records=[];const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/otp/en';
 const payload=Buffer.from(JSON.stringify({apiKey:'synthetic',guid:'synthetic-guid',otp:'synthetic-otp'}));
 const original=JSON.stringify({availableProfiles:[{name:'synthetic-private-name',token:'synthetic-private-token'}],code:'NoProfiles'});
 const response=await forward({target,method:'POST',bytes:payload,record:x=>records.push(x),fetchImpl:async()=>new Response(original,{headers:{'content-type':'application/json'}})});
 assert.equal(await response.text(),original);assert.equal(response.status,200);
 assert.deepEqual(records.map(x=>x.category),['QR_EXCHANGE','QR_EXCHANGE_SHAPE']);
 assert.equal(records[1].availableProfiles,true);assert.equal(records[1].code,'NoProfiles');assert.equal(JSON.stringify(records).includes('synthetic-private'),false);assert.equal(JSON.stringify(records).includes('synthetic-guid'),false);
});

test('profile selection forwards empty original POST and projects only fixed menu continuation shape',async()=>{
 const target='https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/synthetic-profile-forward';
 policy.learn({availableProfiles:[{switchProfile:{href:target,'http:method':'POST'}}]});
 const records=[],original=JSON.stringify({simpleProfile:{href:'synthetic-private-url'},switchUser:{href:'synthetic-private-url'},profileData:{name:'synthetic-private-name'},code:'synthetic-private-code'});
 const response=await forward({target,method:'POST',bytes:Buffer.alloc(0),record:entry=>records.push(entry),fetchImpl:async(_url,options)=>{
  assert.equal(options.body.length,0);return new Response(original,{headers:{'content-type':'application/json'}});
 }});
 assert.equal(await response.text(),original);assert.equal(records[0].category,'PROFILE_SELECT');
 assert.deepEqual(records[1],{category:'PROFILE_SELECT_SHAPE',emptyBody:false,jsonObject:true,simpleProfile:true,switchUser:true,
  miniOnBoarding:false,profileData:true,miniOnBoardingAction:false,errorFieldPresent:false,code:'UNRECOGNIZED_CODE'});
 assert.equal(JSON.stringify(records).includes('synthetic-private'),false);
 let called=false;
 const invalid=await forward({target,method:'POST',bytes:Buffer.from('{}'),fetchImpl:async()=>{called=true;}});
 assert.equal(invalid.status,400);assert.equal(called,false);
});
