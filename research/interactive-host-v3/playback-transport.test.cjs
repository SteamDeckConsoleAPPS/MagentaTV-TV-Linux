'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createPlaybackTransport}=require('./playback-transport.cjs');
function transport({authorized=true,method='POST',responseType='application/octet-stream'}={}){
 const observed={},records=[];const challenge=Buffer.from([0,255,1,7]);
 const policy={role:()=>authorized?'SOURCE_LICENSE':null,validBody:(_kind,bytes)=>Buffer.isBuffer(bytes),selectHeaders:(_url,_method,h)=>h,learn(){},learnSmil(){},learnManifest(){}};
 const forward=createPlaybackTransport({policy,session:{},record:x=>records.push(x),request(options){observed.options=options;const req=new EventEmitter();req.write=b=>observed.bytes=b;req.abort=()=>{};req.end=()=>queueMicrotask(()=>{const response=new EventEmitter();response.statusCode=200;response.headers={'content-type':responseType,'set-cookie':['private=not-forwarded']};req.emit('response',response);response.emit('data',Buffer.from([8,2,255,0]));response.emit('end');});return req;}});
 return{forward,observed,records,challenge,method};
}
test('native license request and response bytes survive unchanged; no secret values in diagnostics',async()=>{
 const t=transport();const headers={Authorization:'Basic private-fixture'};const r=await t.forward({target:'https://widevine.entitlement.eu.theplatform.com/wv/web/ModularDrm/getRawWidevineLicense?schema=1.0&releasePid=fixture',method:'POST',bytes:t.challenge,headers});
 assert.equal(t.observed.bytes,t.challenge);assert.equal(t.observed.options.headers.Authorization,headers.Authorization);assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from([8,2,255,0]));assert.equal(r.headers.has('set-cookie'),false);assert.equal(JSON.stringify(t.records).includes('private-fixture'),false);
});
test('unestablished URLs never open native requests',async()=>{const t=transport({authorized:false});const r=await t.forward({target:'https://unknown.example/license',method:'POST',bytes:t.challenge});assert.equal(r.status,403);assert.equal(t.observed.options,undefined);});
test('invalid bodies never open native requests',async()=>{const t=transport();const r=await t.forward({target:'https://allowed.example/path',method:'POST',bytes:'invalid'});assert.equal(r.status,400);assert.equal(t.observed.options,undefined);});
test('genuine metadata POST303 can become authorized GET without reissuing a body',async()=>{
 const observed={writes:0,followed:0},initial='https://provider.example/source/play',final='https://provider.example/source/result';let learned=false;
 const policy={role:(url,method)=>url===initial&&method==='POST'?'PLAYBACK_METADATA_POST':learned&&url===final&&method==='GET'?'PLAYBACK_METADATA_GET':null,validBody:()=>true,selectHeaders:()=>({'content-type':'application/json'}),learnRedirect:(from,to,method,status)=>learned=from===initial&&to===final&&method==='GET'&&status===303,learn(){}};
 const forward=createPlaybackTransport({policy,session:{},request(){const req=new EventEmitter();req.write=()=>observed.writes++;req.abort=()=>{};req.followRedirect=()=>{observed.followed++;queueMicrotask(()=>{const response=new EventEmitter();response.statusCode=200;response.headers={'content-type':'application/json'};req.emit('response',response);response.emit('data',Buffer.from('{}'));response.emit('end');});};req.end=()=>queueMicrotask(()=>req.emit('redirect',303,'GET',final));return req;}});
 const response=await forward({target:initial,method:'POST',bytes:Buffer.from('{}')});assert.equal(response.status,200);assert.equal(response.headers.get('X-Magenta-Source-URL'),final);assert.equal(observed.writes,1);assert.equal(observed.followed,1);
});
test('license POST redirects never replay a challenge or Basic header',async()=>{
 let followed=false;const policy={role:()=> 'WIDEVINE_LICENSE_POST',validBody:()=>true,selectHeaders:()=>({authorization:'Basic Zml4dHVyZQ=='})};
 const forward=createPlaybackTransport({policy,session:{},request(){const req=new EventEmitter();req.write=()=>{};req.abort=()=>{};req.followRedirect=()=>followed=true;req.end=()=>queueMicrotask(()=>req.emit('redirect',303,'GET','https://license.example/other'));return req;}});
 const response=await forward({target:'https://license.example/source',method:'POST',bytes:Buffer.from([1,2])});assert.equal(response.status,502);assert.equal(followed,false);
});
