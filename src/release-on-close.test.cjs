'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const{createCloseRelease}=require('./release-on-close.cjs');
test('normal close sends only private current GET releases once and records counts',async()=>{
 let active=1,calls=0;const records=[];
 const policy={releaseRequests:()=>[{url:'https://synthetic.example/unlock?opaque=synthetic-private',method:'GET'}],summary:()=>({activeLocks:active})};
 const close=createCloseRelease({policy,record:value=>records.push(value),forward:async request=>{calls++;assert.equal(request.method,'GET');assert.equal(request.bytes.length,0);assert.deepEqual(request.headers,{});active=0;return new Response('{}');}});
 const first=close();assert.equal(close(),first);const result=await first;
 assert.equal(calls,1);assert.deepEqual(result,{category:'CONCURRENCY_CLOSE_RELEASE',requested:1,remaining:0,timedOut:false});
 assert.equal(JSON.stringify(records).includes('synthetic-private'),false);
});
test('close deadline is bounded without claiming unconfirmed release succeeded',async()=>{
 const records=[],policy={releaseRequests:()=>[{url:'https://synthetic.example/private'}],summary:()=>({activeLocks:1})};
 const close=createCloseRelease({policy,forward:()=>new Promise(()=>{}),record:value=>records.push(value),timeoutMs:10});
 const result=await close();assert.equal(result.timedOut,true);assert.equal(result.remaining,1);assert.equal(records.length,1);
});
test('native failures and recorder exceptions cannot expose response data or hang shutdown',async()=>{
 const policy={releaseRequests:()=>[{url:'https://synthetic.example/private'}],summary:()=>({activeLocks:1})};
 const close=createCloseRelease({policy,forward:async()=>{throw new Error('synthetic-private-error');},record:()=>{throw new Error('synthetic-private-record-error');}});
 assert.equal((await close()).remaining,1);
 assert.throws(()=>createCloseRelease({policy,forward:async()=>{},timeoutMs:10001}),{message:'RELEASE_TIMEOUT_INVALID'});
});
