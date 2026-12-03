'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {capture}=require('./fetch-public-bootstrap.cjs');
test('anonymous bootstrap captures only three source-defined documents without account headers',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'magenta-bootstrap-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const output=path.join(dir,'private'),calls=[];
 const root={start:{href:'https://mwapi-prod.cosmotetvott.gr/api/v3.4/content/start/en?device=fixture'},terminalParameters:{href:'https://mwapi-prod.cosmotetvott.gr/api/v3.4/content/apps/parameters/SmartTVWebOS'}};
 const result=await capture({apiKey:'fixture-not-a-provider-key',output,fetchImpl:async(url,options)=>{
  calls.push({url:new URL(url),options});assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');assert.equal(options.headers.Authorization,undefined);assert.equal(options.headers.Cookie,undefined);
  if(calls.length===1)return new Response(JSON.stringify(root),{status:200});
  if(calls.length===2)return new Response('{}',{status:200});
  if(calls.length===3)return new Response(null,{status:303,headers:{location:'https://mwapi-prod.cosmotetvott.gr/api/v3.4/users/auth/en?c=fixture&returnUri=fixture'}});
  return new Response('{"login":{}}',{status:200});
 }});
 assert.deepEqual(result,{rootStatus:200,parametersStatus:200,discoveryStatus:200});assert.equal(calls.length,4);
 assert.deepEqual(fs.readdirSync(output).sort(),['auth-discovery-response.bin','source-software-profile-response.bin','terminalParameters-response.bin']);
 for(const name of fs.readdirSync(output))assert.equal(fs.statSync(path.join(output,name)).mode&0o777,0o600);
});
test('foreign redirect is refused before a request can leave the configured provider',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'magenta-bootstrap-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));let count=0;
 const root={start:{href:'https://mwapi-prod.cosmotetvott.gr/api/v3.4/content/start/en?device=fixture'},terminalParameters:{href:'https://mwapi-prod.cosmotetvott.gr/api/v3.4/content/apps/parameters/SmartTVWebOS'}};
 await assert.rejects(capture({apiKey:'fixture',output:path.join(dir,'output'),fetchImpl:async()=>{count++;if(count===1)return new Response(JSON.stringify(root));if(count===2)return new Response('{}');return new Response(null,{status:303,headers:{location:'https://foreign.invalid/account'}});}}),{message:'PUBLIC_REDIRECT_REJECTED'});assert.equal(count,3);
});
