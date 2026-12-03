'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const {writeReportAtomic}=require('./report-writer.cjs');
const {isOwnedMain,isKnownMain}=require('./profile-guard.cjs');
process.umask(0o077);
const executable=process.env.MAGENTA_RUNTIME||path.join(require('node:os').homedir(),'.local/share/magenta-tv-linux/runtime/electron');
const helper=process.env.MAGENTA_SANDBOX_HELPER||'/usr/lib/chromium/chrome-sandbox';
const legacyRun=process.env.MAGENTA_STATE_DIR||path.join(process.env.XDG_STATE_HOME||path.join(require('node:os').homedir(),'.local/state'),'magenta-tv-linux');
const profile=path.join(legacyRun,'chromium');
const pins={electron:'686b2967ee133d0de96729168a7bc2a15f45b0ea7ba63146c8484910799550f3',ffmpeg:'646ce0836e5b1ac27c4bbf91d2e984856a538d814978696616461edb0f90876e',sandbox:'8f93aa6b8dbf07073b2baedf2ae7b169515922bc097043de9dca27f6c7905704'};
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function isActive(){
 for(const name of fs.readdirSync('/proc')){
  if(!/^\d+$/.test(name)||Number(name)===process.pid)continue;
  try{
   const uid=fs.statSync(`/proc/${name}`).uid;if(uid!==process.getuid())continue;
   const args=fs.readFileSync(`/proc/${name}/cmdline`,'utf8').split('\0').filter(Boolean);
   if(!isKnownMain(args))continue;
   const actualExecutable=fs.readlinkSync(`/proc/${name}/exe`);
   if(isOwnedMain({args,executable:actualExecutable,uid},process.getuid()))return true;
  }catch(error){if(!['ENOENT','ESRCH'].includes(error.code))throw new Error('PROFILE_GUARD_UNAVAILABLE');}
 }
 return false;
}
function verifyRuntime(){
 const stat=fs.lstatSync(helper);
 if(process.platform!=='linux'||process.arch!=='x64'||!stat.isFile()||stat.isSymbolicLink()||stat.uid!==0||(stat.mode&0o7777)!==0o4755||digest(helper)!==pins.sandbox||digest(executable)!==pins.electron||digest(path.join(path.dirname(executable),'libffmpeg.so'))!==pins.ffmpeg||fs.readFileSync(path.join(path.dirname(executable),'version'),'utf8').trim()!=='44.10.1+wvcus')throw new Error('RUNTIME_IDENTITY_INVALID');
}
function verifyProfile(){
 for(const directory of [legacyRun,profile,...['home','config','cache','state'].map(name=>path.join(legacyRun,name))]){
  const stat=fs.lstatSync(directory);
  if(!stat.isDirectory()||stat.isSymbolicLink()||stat.uid!==process.getuid()||(stat.mode&0o077)||fs.realpathSync(directory)!==directory)throw new Error('PROFILE_INVALID');
 }
}
function buildEnvironment(run,parent=process.env){
 const env={MAGENTA_SMOKE_RUN:run,MAGENTA_PROFILE_DIR:profile,MAGENTA_SHIM_UNAVAILABLE:'1',CHROME_DEVEL_SANDBOX:helper};
 if(parent.MAGENTA_CONFIG)env.MAGENTA_CONFIG=parent.MAGENTA_CONFIG;
 for(const name of ['PATH','LANG','LC_ALL','TZ','DISPLAY','XAUTHORITY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR','DBUS_SESSION_BUS_ADDRESS','PULSE_SERVER','PIPEWIRE_REMOTE','XDG_SESSION_TYPE','XDG_CURRENT_DESKTOP','XDG_DATA_HOME'])if(parent[name])env[name]=parent[name];
 if(parent.MAGENTA_RESUME_APPROVED_SSO==='1')env.MAGENTA_RESUME_APPROVED_SSO='1';
 // Keep this user's private keyring/config/cache context across owned runs.
 env.HOME=path.join(legacyRun,'home');env.XDG_CONFIG_HOME=path.join(legacyRun,'config');env.XDG_CACHE_HOME=path.join(legacyRun,'cache');env.XDG_STATE_HOME=path.join(legacyRun,'state');
 return env;
}
function superviseChild({spawn,save,state,stopping=()=>false,onFailure=()=>{}}){
 const child=spawn();state.childPid=child.pid||null;save();
 child.once('error',()=>{state.error='CHILD_START_FAILED';save();onFailure();});
 child.once('exit',(code,signal)=>{
  state.childPid=null;state.lastExit=Number.isInteger(code)?code:null;state.lastSignal=signal?'SIGNALLED':null;save();
  if(code===75&&state.restarts===0&&!stopping()){state.restarts++;superviseChild({spawn,save,state,stopping,onFailure});}
  else if(code!==0&&!stopping()){state.error=code===75?'PLAYBACK_RESTART_LIMIT':'RUNTIME_EXITED';save();onFailure();}
 });
 return child;
}
function main(){
 try{
  if(isActive())throw new Error('PROFILE_IN_USE');verifyProfile();verifyRuntime();
  const run=fs.mkdtempSync(path.join(legacyRun,'runs/run-'));fs.chmodSync(run,0o700);
  const env=buildEnvironment(run);
  const backend=env.DISPLAY?'x11':env.WAYLAND_DISPLAY&&env.XDG_RUNTIME_DIR?'wayland':null;if(!backend)throw new Error('DESKTOP_UNAVAILABLE');
  const state={schemaVersion:2,supervisorPid:process.pid,profileReused:true,profileCopied:false,runDirectory:run,backend,restarts:0,childPid:null,runtimeIdentity:'44.10.1+wvcus',sandboxHelperHashMatched:true,partition:'persist:magenta-smoke',origin:'magenta-ui://app'};
  const save=()=>writeReportAtomic(path.join(legacyRun,'live-launch.json'),state);
  let child,stopped=false;
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopped=true;if(child&&!child.killed)child.kill('SIGTERM');});
  superviseChild({spawn:()=>{child=cp.spawn(executable,[__dirname,`--ozone-platform=${backend}`,'--log-level=3'],{env,stdio:'ignore'});return child;},save,state,stopping:()=>stopped,onFailure:()=>{process.exitCode=1;}});
 }catch(error){
  const known=new Set(['RUNTIME_IDENTITY_INVALID','PROFILE_INVALID','PROFILE_IN_USE','PROFILE_GUARD_UNAVAILABLE','DESKTOP_UNAVAILABLE']);
  writeReportAtomic(path.join(legacyRun,'launch-failure.json'),{started:false,error:known.has(error?.message)?error.message:'LAUNCH_PRECONDITION_FAILED'});process.exitCode=1;
 }
}
if(require.main===module)main();
module.exports={isActive,verifyRuntime,verifyProfile,buildEnvironment,superviseChild};
