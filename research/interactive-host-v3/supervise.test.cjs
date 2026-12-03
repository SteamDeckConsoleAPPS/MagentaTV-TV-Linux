'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {superviseChild,buildEnvironment}=require('./supervise.cjs');
function harness(){const children=[],state={restarts:0};let failures=0;const spawn=()=>{const child=new EventEmitter();child.pid=500+children.length;children.push(child);return child;};superviseChild({spawn,save:()=>{},state,onFailure:()=>{failures++;}});return{children,state,failures:()=>failures};}
test('native component registration exit75 creates exactly one new process and keeps the new child tracked',()=>{const h=harness();h.children[0].emit('exit',75,null);assert.equal(h.children.length,2);assert.equal(h.state.restarts,1);assert.equal(h.state.childPid,501);h.children[1].emit('exit',0,null);assert.equal(h.failures(),0);assert.equal(h.state.childPid,null);});
test('a repeated exit75 or unrelated process failure never loops',()=>{const h=harness();h.children[0].emit('exit',75,null);h.children[1].emit('exit',75,null);assert.equal(h.children.length,2);assert.equal(h.state.error,'PLAYBACK_RESTART_LIMIT');assert.equal(h.failures(),1);const ordinary=harness();ordinary.children[0].emit('exit',78,null);assert.equal(ordinary.children.length,1);assert.equal(ordinary.failures(),1);});
test('requested shutdown suppresses provisioning restart; native spawn errors are fixed diagnostic enums',()=>{const child=new EventEmitter(),state={restarts:0};let count=0;superviseChild({spawn:()=>{count++;return child;},save:()=>{},state,stopping:()=>true});child.emit('exit',75,'SIGTERM');assert.equal(count,1);assert.equal(state.restarts,0);const h=harness();h.children[0].emit('error',new Error('synthetic-private-native-message'));assert.equal(h.state.error,'CHILD_START_FAILED');assert.doesNotMatch(JSON.stringify(h.state),/private/);});
test('telemetry run is separate while private HOME and XDG directories stay on the configured user context',()=>{
 const legacy=process.env.MAGENTA_STATE_DIR||require('node:path').join(process.env.XDG_STATE_HOME||require('node:path').join(require('node:os').homedir(),'.local/state'),'magenta-tv-linux'),run='/synthetic/new/telemetry';
 const env=buildEnvironment(run,{HOME:'/synthetic/wrong',XDG_CONFIG_HOME:'/synthetic/wrong',XDG_DATA_HOME:'/synthetic/original/data',DISPLAY:':7',DBUS_SESSION_BUS_ADDRESS:'synthetic-bus',ELECTRON_RUN_AS_NODE:'1',NODE_OPTIONS:'--synthetic',NODE_PATH:'/synthetic',MAGENTA_RESUME_APPROVED_SSO:'1'});
 assert.equal(env.MAGENTA_SMOKE_RUN,run);assert.equal(env.MAGENTA_PROFILE_DIR,legacy+'/chromium');assert.equal(env.HOME,legacy+'/home');assert.equal(env.XDG_CONFIG_HOME,legacy+'/config');assert.equal(env.XDG_CACHE_HOME,legacy+'/cache');assert.equal(env.XDG_STATE_HOME,legacy+'/state');assert.equal(env.XDG_DATA_HOME,'/synthetic/original/data');assert.equal(env.DISPLAY,':7');assert.equal(env.DBUS_SESSION_BUS_ADDRESS,'synthetic-bus');assert.equal(env.MAGENTA_SHIM_UNAVAILABLE,'1');
 for(const name of ['ELECTRON_RUN_AS_NODE','NODE_OPTIONS','NODE_PATH'])assert.equal(Object.hasOwn(env,name),false);
 assert.equal(env.MAGENTA_RESUME_APPROVED_SSO,'1');
});
test('only the exact approved cached SSO resume flag is forwarded',()=>{
 for(const value of [undefined,'0','true','2','synthetic-unapproved'])assert.equal(Object.hasOwn(buildEnvironment('/synthetic/run',{MAGENTA_RESUME_APPROVED_SSO:value}),'MAGENTA_RESUME_APPROVED_SSO'),false);
 assert.equal(buildEnvironment('/synthetic/run',{MAGENTA_RESUME_APPROVED_SSO:'1'}).MAGENTA_RESUME_APPROVED_SSO,'1');
});
