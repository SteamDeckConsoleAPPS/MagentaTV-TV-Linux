'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {observeEme,sanitizeEme}=require('./eme-observer.cjs');
test('native promise and DRM arguments stay identical; diagnostics omit buffers and identities',async()=>{
 const events=[],listeners={},cert=new Uint8Array([9,8,7]),challenge=new Uint8Array([1,2,3]);
 let observedCert,observedInit;
 const native={access:Promise.resolve({}),keys:Promise.resolve({}),cert:Promise.resolve(true),generate:Promise.resolve(),update:Promise.resolve()};
 class Navigator{requestMediaKeySystemAccess(){return native.access;}}
 class MediaKeySystemAccess{createMediaKeys(){return native.keys;}}
 class MediaKeySession{addEventListener(n,fn){listeners[n]=fn;}generateRequest(t,b){observedInit=b;return native.generate;}update(){return native.update;}}
 class MediaKeys{setServerCertificate(b){observedCert=b;return native.cert;}createSession(){return new MediaKeySession();}}
 vm.runInNewContext('('+observeEme.toString()+')()',{Navigator,MediaKeySystemAccess,MediaKeys,MediaKeySession,window:{__vtvEmeDiagnostic:{record:e=>events.push(e)}}});
 assert.equal(new Navigator().requestMediaKeySystemAccess('com.widevine.alpha',[]),native.access);
 assert.equal(new MediaKeySystemAccess().createMediaKeys(),native.keys);
 const keys=new MediaKeys();assert.equal(keys.setServerCertificate(cert),native.cert);assert.equal(observedCert,cert);
 const session=keys.createSession();assert.equal(session.generateRequest('cenc',challenge),native.generate);assert.equal(observedInit,challenge);
 listeners.message({messageType:'license-request',message:challenge});assert.equal(session.update(challenge),native.update);
 await Promise.resolve();
 assert.ok(events.some(e=>e.event==='EME_CERTIFICATE_RESULT'&&e.accepted));
 assert.ok(events.some(e=>e.event==='EME_MESSAGE'&&e.bytes===3));
 assert.equal(JSON.stringify(events).includes('9,8,7'),false);
 assert.equal(events.some(e=>Object.values(e).some(v=>v===cert||v===challenge)),false);
});
test('IPC projection accepts only fixed metadata and bounded counts',()=>{
 assert.equal(sanitizeEme({event:'UNTRUSTED',challenge:'secret'}),null);
 const v=sanitizeEme({event:'EME_MESSAGE',messageType:'license-request',bytes:8,challenge:'secret',deviceId:'secret',error:'password',counts:{usable:9999,expired:1}});
 assert.equal(v.challenge,undefined);assert.equal(v.deviceId,undefined);assert.equal(v.error,undefined);assert.equal(v.counts.usable,0);assert.equal(v.counts.expired,1);
});
