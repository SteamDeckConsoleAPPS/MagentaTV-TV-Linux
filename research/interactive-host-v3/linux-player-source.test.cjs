'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const{adaptPlayerSource,LINUX_HTML5_PROBE_SOURCE,SOURCES}=require('./linux-player-source.cjs');
test('Linux HTML5 selector reports codec support without claiming DRM or TV identity',()=>{
 for(const [platform,supported,expected]of [['Linux x86_64',true,true],['Linux x86_64',false,false],['MacIntel',true,false]]){
  const window={};function MediaSource(){}MediaSource.isTypeSupported=()=>supported;
  vm.runInNewContext(LINUX_HTML5_PROBE_SOURCE,{window,navigator:{platform},MediaSource});
  assert.equal(window.__magentaLinuxHtml5Player.html5Supported,expected);
  assert.equal(window.__magentaLinuxHtml5Player.drmSupport,'UNPROBED');
  assert.deepEqual(Object.keys(window.__magentaLinuxHtml5Player).sort(),['drmSupport','html5Supported']);
 }
});
const privateFrontend=process.env.MAGENTA_FRONTEND_DIR;
test('served source patches exact shipped versions and leaves original files unchanged',{skip:!privateFrontend},()=>{
 for(const name of Object.keys(SOURCES)){
  const file=path.resolve(privateFrontend,name),original=fs.readFileSync(file,'utf8');
  const adapted=adaptPlayerSource(name,original);
  assert.notEqual(adapted,original);assert.equal(fs.readFileSync(file,'utf8'),original);
  new vm.Script(adapted);
  assert.equal(adapted.split('sessionStorage.setItem("webOSPlayerVersion",50)').length,original.split('sessionStorage.setItem("webOSPlayerVersion",50)').length);
  assert.equal(adapted.split('devSession=!1').length,original.split('devSession=!1').length);
 }
});
test('modified/unrecognized sources are never patched by guesswork',()=>{
 assert.throws(()=>adaptPlayerSource('app/js/angular.all.min.js','modified'),{message:'PLAYER_SOURCE_HASH_MISMATCH'});
 assert.equal(adaptPlayerSource('unrelated.js','untouched'),'untouched');
});
