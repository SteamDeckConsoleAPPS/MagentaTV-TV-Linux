'use strict';
process.umask(0o077);
const fs=require('node:fs'),path=require('node:path');
const {createPublicMetadataTransport}=require('../src/public-metadata-transport.cjs');
async function body(response){const reader=response.body.getReader(),chunks=[];let total=0;for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2097152){await reader.cancel();throw Error('PUBLIC_RESPONSE_TOO_LARGE');}chunks.push(Buffer.from(value));}const bytes=Buffer.concat(chunks,total);JSON.parse(bytes);return bytes;}
async function capture({apiKey,output,fetchImpl=globalThis.fetch}){
 if(typeof apiKey!=='string'||!apiKey.trim()||apiKey.length>512||!path.isAbsolute(output))throw Error('BOOTSTRAP_INPUT_INVALID');
 const url=new URL('https://mwapi-prod.cosmotetvott.gr/api/v3.4/content/root');
 for(const [k,v]of Object.entries({apiKey:apiKey.trim(),clientVersion:'59',language:'en',model:'SmartTVWebOS',udid:'test'}))url.searchParams.set(k,v);
 const headers={'User-Agent':'MagentaTV-Linux-PublicBootstrap/1.0 (Linux)','X-DeviceAlias':'SmartTVWebOS','X-Client-Version':'59'};
 const get=address=>fetchImpl(address,{method:'GET',headers,redirect:'manual',signal:AbortSignal.timeout(20000)});
 const response=await get(url.href);if(response.status!==200)throw Error('PUBLIC_ROOT_REJECTED');
 const rootBytes=await body(response),root=JSON.parse(rootBytes);
 const policy=createPublicMetadataTransport({root:url.href,start:root.start?.href,terminalParameters:root.terminalParameters?.href});
 const terminal=await get(policy.requestFor('terminalParameters').url);if(terminal.status!==200)throw Error('PUBLIC_PARAMETERS_REJECTED');
 const terminalBytes=await body(terminal);let next=policy.requestFor('start').url,start;
 for(let redirects=0;redirects<=2;redirects++){start=await get(next);if(start.status===200)break;if(![301,302,303,307,308].includes(start.status))throw Error('PUBLIC_DISCOVERY_REJECTED');const target=new URL(start.headers.get('location'),next).href;if(!policy.allowsStartRedirect(target,redirects))throw Error('PUBLIC_REDIRECT_REJECTED');next=target;}
 if(start.status!==200)throw Error('PUBLIC_DISCOVERY_REJECTED');const startBytes=await body(start);
 fs.mkdirSync(output,{mode:0o700});
 for(const [name,bytes]of [['source-software-profile-response.bin',rootBytes],['auth-discovery-response.bin',startBytes],['terminalParameters-response.bin',terminalBytes]])fs.writeFileSync(path.join(output,name),bytes,{flag:'wx',mode:0o600});
 return{rootStatus:response.status,parametersStatus:terminal.status,discoveryStatus:start.status};
}
async function main(args){if(args.length!==4||args[0]!=='--api-key-file'||args[2]!=='--output'||!path.isAbsolute(args[1])||!path.isAbsolute(args[3]))throw Error('BOOTSTRAP_ARGUMENTS_INVALID');const st=fs.lstatSync(args[1]);if(!st.isFile()||st.isSymbolicLink()||st.uid!==process.getuid()||(st.mode&0o077)||st.size>1024)throw Error('API_KEY_FILE_INVALID');await capture({apiKey:fs.readFileSync(args[1],'utf8'),output:args[3]});process.stdout.write('PUBLIC_BOOTSTRAP_SAVED_PRIVATELY\n');}
if(require.main===module)main(process.argv.slice(2)).catch(error=>{process.stderr.write((/^[A-Z_]{1,60}$/.test(error?.message||'')?error.message:'PUBLIC_BOOTSTRAP_FAILED')+'\n');process.exitCode=1;});
module.exports={capture};
