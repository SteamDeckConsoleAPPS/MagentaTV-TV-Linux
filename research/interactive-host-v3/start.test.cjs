'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{EventEmitter}=require('node:events');
const source=fs.readFileSync(require.resolve('./start.cjs'),'utf8');
test('portable launcher forwards the explicit original config before isolating child state',()=>{
 const child=new EventEmitter();child.pid=42;child.unref=()=>{};let call;const env={};
 const config={runtimeExecutable:'/synthetic/runtime/electron',sandboxHelper:'/synthetic/helper',stateDir:'/synthetic/state'};
 const process={env,execPath:'/synthetic/node',umask(){},stdout:{write(){}},stderr:{write(){}},exitCode:0};
 vm.runInNewContext(source,{__dirname:'/synthetic/research/interactive-host-v3',process,require(name){
  if(name==='node:path')return path;
  if(name==='node:child_process')return{spawn(...args){call=args;return child;}};
  if(name==='./local-config.cjs')return{configPath:()=>'/synthetic/local.json',loadConfig:()=>config};
  if(name==='./supervise.cjs')return{isActive:()=>false,verifyProfile(){},verifyRuntime(){}};
  throw Error('UNEXPECTED_TEST_DEPENDENCY');
 }});
 assert.equal(env.MAGENTA_CONFIG,'/synthetic/local.json');assert.equal(env.MAGENTA_RUNTIME,config.runtimeExecutable);assert.equal(env.MAGENTA_STATE_DIR,config.stateDir);
 assert.equal(call[2].env.MAGENTA_CONFIG,'/synthetic/local.json');assert.equal(call[2].detached,true);
 child.emit('spawn');
});
