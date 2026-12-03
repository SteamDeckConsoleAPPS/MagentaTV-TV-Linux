'use strict';
process.umask(0o077);
const cp=require('node:child_process'),path=require('node:path');
try{
 const local=require('./local-config.cjs');process.env.MAGENTA_CONFIG=path.resolve(local.configPath());
 const config=local.loadConfig();
 process.env.MAGENTA_RUNTIME=config.runtimeExecutable;process.env.MAGENTA_SANDBOX_HELPER=config.sandboxHelper;process.env.MAGENTA_STATE_DIR=config.stateDir;
 const {isActive,verifyProfile,verifyRuntime}=require('./supervise.cjs');
 if(isActive())throw new Error('PROFILE_IN_USE');verifyProfile();verifyRuntime();
 const child=cp.spawn(process.execPath,[path.join(__dirname,'supervise.cjs')],{detached:true,stdio:'ignore',env:process.env,cwd:__dirname});
 child.once('error',()=>{process.stderr.write('SUPERVISOR_START_FAILED\n');process.exitCode=1;});
 child.once('spawn',()=>{child.unref();process.stdout.write(JSON.stringify({supervisorPid:child.pid,profilePreserved:true,profileCopied:false})+'\n');});
}catch(error){process.stderr.write(['PROFILE_IN_USE','PROFILE_GUARD_UNAVAILABLE','PROFILE_INVALID','RUNTIME_IDENTITY_INVALID'].includes(error?.message)?error.message+'\n':'LAUNCH_PRECONDITION_FAILED\n');process.exitCode=1;}
