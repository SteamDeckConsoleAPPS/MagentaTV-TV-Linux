'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {loadConfig,FILES}=require('./local-config.cjs');
test('private configuration is bounded, owned and contains paths rather than bundled input data',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'magenta-config-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'local.json');
 const config={schemaVersion:1,frontendDir:'/synthetic/frontend',metadataDir:'/synthetic/metadata',runtimeExecutable:'/synthetic/runtime/electron',sandboxHelper:'/synthetic/helper',stateDir:'/synthetic/state',metadataPins:Object.fromEntries(FILES.map(name=>[name,'a'.repeat(64)]))};
 fs.writeFileSync(file,JSON.stringify(config),{mode:0o600});assert.deepEqual(loadConfig({MAGENTA_CONFIG:file}),config);
 fs.chmodSync(file,0o644);assert.throws(()=>loadConfig({MAGENTA_CONFIG:file}),{message:'LOCAL_CONFIG_INVALID'});
 fs.chmodSync(file,0o600);fs.writeFileSync(file,JSON.stringify({...config,frontendDir:'relative'}));assert.throws(()=>loadConfig({MAGENTA_CONFIG:file}),{message:'LOCAL_CONFIG_INVALID'});
});
