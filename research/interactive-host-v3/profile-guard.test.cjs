'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {isKnownMain,isOwnedMain}=require('./profile-guard.cjs');
const path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..');
const stock=process.env.MAGENTA_RUNTIME||path.join(os.homedir(),'.local/share/magenta-tv-linux/runtime/electron');
const ecs=stock;
test('recognizes actual stock v1 and ECS v2 primary command layouts including Chromium flattened title',()=>{
 for(const args of [[stock,'--ozone-platform=x11','--log-level=3',root+'/interactive-host-v1/main.cjs'],[stock+' --ozone-platform=x11 --log-level=3 '+root+'/interactive-host-v1/main.cjs'],[ecs,root+'/interactive-host-v2','--ozone-platform=x11','--log-level=3'],[ecs+' --ozone-platform=x11 --linux-shim --log-level=3 '+root+'/interactive-host-v2'],[ecs,root+'/interactive-host-v2/main.cjs','--ozone-platform=wayland']])assert.equal(isKnownMain(args),true);
});
test('guard rejects renderers, foreign projects, extra commands and malformed arguments',()=>{
 for(const args of [[],[ecs,'--type=renderer',root+'/interactive-host-v2'],['node',root+'/interactive-host-v2/supervise.cjs'],[ecs,root+'/interactive-host-v2-other'],[ecs,root+'/interactive-host-v2','--no-sandbox'],[ecs,root+'/interactive-host-v2','--ozone-platform=x11','--ozone-platform=wayland'],[ecs+' --ozone-platform=x11 /synthetic/other-project/main.cjs'],[ecs,root+'/interactive-host-v1/main.cjs',root+'/interactive-host-v2'],[ecs,{},root+'/interactive-host-v2']])assert.equal(isKnownMain(args),false);
});
test('real executable and same uid are required independently of argv text',()=>{
 const args=[ecs,root+'/interactive-host-v2','--ozone-platform=x11'];
 assert.equal(isOwnedMain({args,executable:ecs,uid:1000},1000),true);
 assert.equal(isOwnedMain({args,executable:ecs,uid:1001},1000),false);
 assert.equal(isOwnedMain({args,executable:'/synthetic/other-runtime',uid:1000},1000),false);
 assert.equal(isOwnedMain({args,executable:'/usr/bin/node',uid:1000},1000),false);
 assert.equal(isOwnedMain({args:[ecs+' --ozone-platform=x11 '+root+'/interactive-host-v2'],executable:ecs,uid:1000},1000),true);
});
test('all supported candidate paths share the profile exclusion guard',()=>{
 for(const version of ['v1','v2','v3'])for(const suffix of ['','/main.cjs']){
  const entry=root+'/interactive-host-'+version+suffix;
  assert.equal(isKnownMain([ecs,entry,'--ozone-platform=x11']),true);
  assert.equal(isKnownMain([ecs+' '+entry+' --ozone-platform=x11']),true);
 }
 assert.equal(isKnownMain([ecs,root+'/interactive-host-v3-other']),false);
 assert.equal(isKnownMain([ecs,root+'/interactive-host-v3','--type=renderer']),false);
});
