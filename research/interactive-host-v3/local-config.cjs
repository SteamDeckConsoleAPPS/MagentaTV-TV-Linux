'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const FILES=['source-software-profile-response.bin','auth-discovery-response.bin','terminalParameters-response.bin'];
function configPath(env=process.env){return env.MAGENTA_CONFIG||path.join(env.XDG_CONFIG_HOME||path.join(os.homedir(),'.config'),'magenta-tv-linux','local.json');}
function loadConfig(env=process.env){
 const file=configPath(env),fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{
  const st=fs.fstatSync(fd);if(!st.isFile()||st.uid!==process.getuid()||(st.mode&0o077)||st.size>65536)throw Error('LOCAL_CONFIG_INVALID');
  const value=JSON.parse(fs.readFileSync(fd,'utf8'));
  if(value.schemaVersion!==1)throw Error('LOCAL_CONFIG_INVALID');
  for(const key of ['frontendDir','metadataDir','runtimeExecutable','sandboxHelper','stateDir'])if(typeof value[key]!=='string'||!path.isAbsolute(value[key])||value[key].includes('\0'))throw Error('LOCAL_CONFIG_INVALID');
  if(!value.metadataPins||FILES.some(name=>!/^[a-f0-9]{64}$/.test(value.metadataPins[name]||'')))throw Error('LOCAL_CONFIG_INVALID');
  return value;
 }finally{fs.closeSync(fd);}
}
module.exports={FILES,configPath,loadConfig};
