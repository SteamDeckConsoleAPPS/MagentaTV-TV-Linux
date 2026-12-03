'use strict';
process.umask(0o077);
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {SOURCES}=require('../research/interactive-host-v3/linux-player-source.cjs');
const {FILES,configPath}=require('../research/interactive-host-v3/local-config.cjs');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function main(args){
 const flags=new Set(['--frontend','--metadata','--runtime','--sandbox-helper','--state']);const input={};
 if(args.length%2)throw Error('PREP_ARGUMENTS_INVALID');
 for(let i=0;i<args.length;i+=2){if(!flags.has(args[i])||input[args[i]])throw Error('PREP_ARGUMENTS_INVALID');input[args[i]]=args[i+1];}
 for(const name of ['--frontend','--metadata','--runtime','--sandbox-helper'])if(!path.isAbsolute(input[name]||''))throw Error('PREP_ARGUMENTS_INVALID');
 const frontendDir=fs.realpathSync(input['--frontend']),metadataDir=fs.realpathSync(input['--metadata']);
 if(!fs.statSync(frontendDir).isDirectory()||!fs.statSync(metadataDir).isDirectory())throw Error('PREP_INPUTS_INVALID');
 for(const [name,sha]of Object.entries(SOURCES)){const file=path.join(frontendDir,name);if(digest(fs.readFileSync(file))!==sha)throw Error('FRONTEND_VERSION_MISMATCH');}
 for(const name of ['index.html','app/js/services.all.min.js'])if(!fs.statSync(path.join(frontendDir,name)).isFile())throw Error('FRONTEND_INCOMPLETE');
 const metadataPins={};for(const name of FILES){const file=path.join(metadataDir,name),st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.uid!==process.getuid()||st.size>2097152)throw Error('METADATA_INPUT_INVALID');const bytes=fs.readFileSync(file);JSON.parse(bytes);metadataPins[name]=digest(bytes);}
 const root=JSON.parse(fs.readFileSync(path.join(metadataDir,FILES[0])));
 for(const key of ['start','terminalParameters']){const u=new URL(root[key]?.href);if(u.origin!=='https://mwapi-prod.cosmotetvott.gr'||u.username||u.password||u.port)throw Error('METADATA_INPUT_INVALID');}
 const runtimeExecutable=fs.realpathSync(input['--runtime']),sandboxHelper=fs.realpathSync(input['--sandbox-helper']);
 const stateDir=path.resolve(input['--state']||path.join(process.env.XDG_STATE_HOME||path.join(os.homedir(),'.local/state'),'magenta-tv-linux'));
 for(const dir of [stateDir,...['chromium','home','config','cache','state','runs'].map(x=>path.join(stateDir,x))]){fs.mkdirSync(dir,{recursive:true,mode:0o700});const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||st.uid!==process.getuid()||(st.mode&0o077))throw Error('STATE_DIRECTORY_INVALID');}
 const file=configPath();fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
 const fd=fs.openSync(file,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600);
 try{fs.writeFileSync(fd,JSON.stringify({schemaVersion:1,frontendDir,metadataDir,runtimeExecutable,sandboxHelper,stateDir,metadataPins},null,2)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 process.stdout.write('LOCAL_CONFIGURATION_PREPARED\n');
}
if(require.main===module)try{main(process.argv.slice(2));}catch(error){process.stderr.write((/^[A-Z_]{1,60}$/.test(error?.message||'')?error.message:'PREPARATION_FAILED')+'\n');process.exitCode=1;}
module.exports={main};
