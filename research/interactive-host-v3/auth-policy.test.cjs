'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const p=require('./auth-policy.cjs'),api='https://mwapi-prod.cosmotetvott.gr';
test('manual and OTP POST endpoints are exact; unknown auth routes and foreign origins fail closed',()=>{
 assert.equal(p.role(api+'/api/v3.4/users/auth/cerberus/cosmoid/gate/en','POST'),'CREDENTIAL_LOGIN');
 assert.equal(p.role(api+'/api/v3.4/users/auth/otp/en','POST'),'QR_EXCHANGE');
 for(const url of [api+'/api/v3.4/users/auth/sso/en',api+'/api/v3.4/users/auth/otp/en?token=synthetic',api+'/unrelated','https://unrelated.invalid/api/v3.4/users/auth/otp/en'])assert.equal(p.role(url,'POST'),null);
});
test('QR initializer and original polling contract permit only expected static fields plus runtime key',()=>{
 assert.equal(p.role('https://account.cosmote.gr/o/login-service/qr','GET'),'QR_INITIALIZE');
 const q='p_p_id=CosmoteLogin_INSTANCE_XQ2b6cwTiH8w&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_resource_id=doPolling&p_p_cacheability=cacheLevelPage&key=synthetic';
 assert.equal(p.role('https://account.cosmote.gr/user-login?'+q,'GET'),'QR_POLL');
 assert.equal(p.role('https://account.cosmote.gr/user-login?'+q+'&unexpected=x','GET'),null);
 assert.equal(p.role('https://account.cosmote.gr/user-login?'+q.replace('doPolling','submit'),'GET'),null);
});
test('only bounded original form shape is forwarded without transformation',()=>{
 const body={username:'synthetic-user',password:'synthetic-secret',apiKey:'synthetic-api-key'};
 assert.equal(p.validBody('CREDENTIAL_LOGIN',Buffer.from(JSON.stringify(body))),true);
 assert.equal(p.validBody('CREDENTIAL_LOGIN',Buffer.from(JSON.stringify({...body,deviceId:'copied-hardware'}))),false);
 assert.equal(p.validBody('QR_EXCHANGE',Buffer.from(JSON.stringify({guid:'synthetic',otp:123456,apiKey:'synthetic'}))),true);
 assert.equal(p.validBody('CREDENTIAL_LOGIN',Buffer.alloc(32769)),false);
});
test('response links are provider-bound and exclude activation, media and unrequested account changes',()=>{
 const good=api+'/api/v3.4/users/profiles/synthetic';p.learn({profile:{href:good,'http:method':'GET'},activate:{href:api+'/api/v3.4/users/profiles/activate','http:method':'POST'},foreign:{href:'https://unrelated.invalid/api/v3.4/users/profiles/x','http:method':'GET'}});
 assert.equal(p.role(good,'GET'),'SOURCE_RESPONSE_LINK');assert.equal(p.role(api+'/api/v3.4/users/profiles/activate','POST'),null);
});

test('canonical QR redirect allows exact GET and unchanged query only',()=>{
 const query='p_p_id=CosmoteLogin_INSTANCE_XQ2b6cwTiH8w&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_resource_id=doPolling&p_p_cacheability=cacheLevelPage&key=synthetic';
 const from='https://account.cosmote.gr/user-login?'+query,to='https://account.telekom.gr/user-login?'+query;
 assert.equal(p.allowRedirect(from,to,'GET'),true);
 for(const [url,method]of [[to,'POST'],[to.replace('key=synthetic','key=other'),'GET'],[to.replace('account.telekom.gr','unrelated.invalid'),'GET'],[to.replace('/user-login','/other'),'GET'],[to.replace('https:','http:'),'GET']])assert.equal(p.allowRedirect(from,url,method),false);
});

test('authorized authentication 303 learns only source-backed same-provider GET destinations',()=>{
 const from=api+'/api/v3.4/users/auth/otp/en';
 const context={status:303,originalMethod:'POST'};
 for(const [path,family]of [['/api/v3.4/users/auth/sso/en','AUTH_SSO_READ'],['/api/v3.4/users/profiles/en/simple','PROFILE_SIMPLE_READ'],['/api/v3.4/users/subscribers/synthetic-id?opaque=synthetic-secret','SUBSCRIBER_READ'],['/api/v3.4/users/profiles/synthetic-id?opaque=synthetic-secret','PROFILE_READ']]){
  const to=api+path;assert.equal(p.redirectTargetRole(to),family);
  assert.equal(p.allowRedirect(from,to,'GET',context),true);
  assert.notEqual(p.role(to,'GET'),null);assert.equal(p.role(to,'POST'),null);
 }
});

test('303 never authorizes foreign/body-preserving/mutating/media or unsupported API versions',()=>{
 const from=api+'/api/v3.4/users/auth/otp/en',context={status:303,originalMethod:'POST'};
 for(const to of ['https://unrelated.invalid/api/v3.4/users/profiles/x',api+'/api/v3.4/users/profiles/delete/x',api+'/api/v3.4/users/profiles/%64elete/x',api+'/api/v3.4/users/profiles/x%2fdelete',api+'/api/v3.4/users/profiles/x%00',api+'/api/v3.4/users/subscribers/purchase/x',api+'/api/v3.4/users/profiles/activate/x',api+'/api/v3.4/users/profiles/x?operation=delete',api+'/api/v3.4/users/profiles/x?logout=true',api+'/api/v3.4/users/profiles/license/x',api+'/api/v3.4/users/auth/logout/en',api+'/api/v9.0/users/auth/unknown/en',api+'/unversioned/read',api+'/api/v3.4/users/profiles/x#private',api.replace('https:','http:')+'/api/v3.4/users/profiles/x']){
  assert.equal(p.redirectTargetRole(to),'UNKNOWN');assert.equal(p.allowRedirect(from,to,'GET',context),false);
 }
 const fresh=api+'/api/v3.4/users/profiles/synthetic-status-rejection';
 assert.equal(p.allowRedirect(from,fresh,'POST',context),false);
 assert.equal(p.allowRedirect(from,fresh,'GET',{status:307,originalMethod:'POST'}),false);
 assert.equal(p.allowRedirect(api+'/unrelated',fresh,'GET',context),false);
 assert.equal(p.role(fresh,'GET'),'SOURCE_API_READ');
});

test('profile POST 303 learns genuine versioned menu/read continuation and permits its next 303 GET',()=>{
 const select=api+'/api/v3.4/users/auth/synthetic-select-chain';
 p.learn({availableProfiles:[{switchProfile:{href:select,'http:method':'POST'}}]});
 const menu=api+'/api/v3.4/content/navigation?opaque=synthetic-menu-private';
 const next=api+'/api/v3.4/users/auth/menu/read?opaque=synthetic-next-private';
 assert.equal(p.role(menu,'GET'),'SOURCE_API_READ');assert.equal(p.redirectTargetRole(menu),'API_READ');
 assert.equal(p.allowRedirect(select,menu,'GET',{status:303,originalMethod:'POST'}),true);
 assert.equal(p.role(menu,'GET'),'SOURCE_AUTH_CONTINUATION_READ');assert.equal(p.role(menu,'POST'),null);
 assert.equal(p.allowRedirect(menu,next,'GET',{status:303,originalMethod:'POST'}),true);
 assert.equal(p.role(next,'GET'),'SOURCE_AUTH_CONTINUATION_READ');
 assert.equal(p.allowRedirect(next,api+'/api/v3.4/content/another/read','GET',{status:303,originalMethod:'GET'}),true);
 for(const [from,to,method,context]of [
  [api+'/api/v3.4/unlearned-source',api+'/api/v3.4/content/private','GET',{status:303,originalMethod:'GET'}],
  [select,menu,'POST',{status:307,originalMethod:'POST'}],
  [select,menu,'GET',{status:307,originalMethod:'POST'}],
  [menu,api+'/api/v3.4/users/auth/logout/en','GET',{status:303,originalMethod:'GET'}],
 ])assert.equal(p.allowRedirect(from,to,method,context),false);
});

test('only exact source SSO discovery link learns its bounded opaque GET query',()=>{
 const href=api+'/api/v3.4/users/auth/sso/en?opaque=synthetic-source-sso&other=synthetic-private';
 const source={login:{ssoLoginLink:{href,'http:method':'GET'}}};
 assert.equal(p.role(href,'GET'),'SOURCE_API_READ');
 const before=JSON.stringify(source);p.learn(source);
 assert.equal(p.role(href,'GET'),'SOURCE_SSO_READ');
 assert.equal(p.role(href,'POST'),null);
 assert.equal(p.role(href.replace('synthetic-source-sso','synthetic-unlearned'),'GET'),'SOURCE_API_READ');
 assert.equal(JSON.stringify(source),before);
 for(const [key,url,method]of [
  ['otherLink',api+'/api/v3.4/users/auth/sso/en?opaque=synthetic-wrong-key','GET'],
  ['ssoLoginLink',api+'/api/v3.4/users/auth/unknown/en?opaque=synthetic-unknown-route','GET'],
  ['ssoLoginLink',api+'/api/v3.4/users/auth/sso/en?opaque=synthetic-post','POST'],
  ['ssoLoginLink','https://unrelated.invalid/api/v3.4/users/auth/sso/en?opaque=synthetic','GET'],
  ['ssoLoginLink',api+'/api/v3.4/users/auth/sso/en?operation=delete','GET'],
  ['ssoLoginLink',api+'/api/v3.4/users/auth/sso/en?opaque='+ 'x'.repeat(4097),'GET'],
 ]){
  p.learn({login:{[key]:{href:url,'http:method':method}}});
  assert.notEqual(p.role(url,'GET'),'SOURCE_SSO_READ');
 }
});

test('versioned source provider metadata/account GET and HEAD use native read transport only',()=>{
 for(const path of ['/api/v3.4/content/navigation?opaque=synthetic-private','/api/v3.4/catalog/ribbons/123','/api/v3.4/users/accounts/en?view=read']){
  const url=api+path;
  for(const method of ['GET','HEAD']){assert.equal(p.isSourceApiRead(url,method),true);assert.equal(p.role(url,method),'SOURCE_API_READ');}
  assert.equal(p.role(url,'POST'),null);assert.equal(p.role(url,'PUT'),null);
 }
 for(const url of ['https://unrelated.invalid/api/v3.4/content/navigation',api+'/api/v9.0/content/navigation',
  api+'/api/v3.4/users/delete/123',api+'/api/v3.4/users/auth/logout/en',api+'/api/v3.4/users/accounts?operation=delete',
  api+'/api/v3.4/players/start',api+'/api/v3.4/content/play',api+'/api/v3.4/sessions/renewal',
  api+'/api/v3.4/Concurrency/unlock',api+'/api/v3.4/rightsmanager',api+'/api/v3.4/licence',
  api+'/api/v3.4/content/manifest',api+'/api/v3.4/content/video.mpd',api+'/api/v3.4/content/segment.m4s']){
  for(const method of ['GET','HEAD']){assert.equal(p.isSourceApiRead(url,method),false);assert.equal(p.role(url,method),null);}
 }
});

test('only source switchProfile relation learns exact empty POST selection',()=>{
 const href=api+'/api/v3.4/users/auth/profile/synthetic-profile-selection?opaque=synthetic-secret';
 assert.equal(p.role(href,'POST'),null);
 const original={availableProfiles:[{switchProfile:{href,'http:method':'POST'}}]};
 const before=JSON.stringify(original);p.learn(original);
 assert.equal(p.role(href,'POST'),'PROFILE_SELECT');assert.equal(p.role(href,'GET'),null);
 assert.equal(p.validBody('PROFILE_SELECT',Buffer.alloc(0)),true);
 for(const body of [Buffer.from('{}'),Buffer.from('{"pin":"synthetic"}'),Buffer.from('synthetic-secret')])assert.equal(p.validBody('PROFILE_SELECT',body),false);
 assert.equal(JSON.stringify(original),before);
 const withoutAnnotation=api+'/api/v3.4/users/profiles/synthetic-unannotated/select';
 p.learn({availableProfiles:[{switchProfile:{href:withoutAnnotation}}]});
 assert.equal(p.role(withoutAnnotation,'POST'),'PROFILE_SELECT');assert.equal(p.role(withoutAnnotation,'GET'),null);
});

test('profile relation cannot authorize unknown auth URLs, mutations or foreign endpoints',()=>{
 for(const [key,href,method]of [
  ['otherLink',api+'/api/v3.4/users/auth/synthetic-other','POST'],
  ['switchProfile',api+'/api/v3.4/users/auth/synthetic-wrong-method','GET'],
  ['switchProfile','https://unrelated.invalid/api/v3.4/users/auth/synthetic','POST'],
  ['switchProfile',api+'/api/v3.4/users/auth/logout/en','POST'],
  ['switchProfile',api+'/api/v3.4/users/auth/registration/activate','POST'],
  ['switchProfile',api+'/api/v3.4/users/profiles/%64elete/synthetic','POST'],
  ['switchProfile',api+'/api/v3.4/users/auth/synthetic?operation=delete','POST'],
  ['switchProfile',api+'/api/v3.4/users/auth/synthetic?opaque='+ 'x'.repeat(4097),'POST'],
 ]){
  p.learn({availableProfiles:[{[key]:{href,'http:method':method}}]});assert.equal(p.role(href,'POST'),null);
 }
});
