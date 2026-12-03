"use strict";
const fs=require('node:fs'),path=require('node:path');
const {app,BrowserWindow,session,protocol,net,components,ipcMain}=require('electron');
const {preparePlaybackRuntime}=require('./playback-runtime.cjs');
const {createPlaybackPolicy}=require('./playback-session-policy.cjs');
const {createPlaybackTransport}=require('./playback-transport.cjs');
const {createCloseRelease}=require('./release-on-close.cjs');
const {adaptPlayerSource}=require('./linux-player-source.cjs');
const {sanitizeEme}=require('./eme-observer.cjs');
const {installWindowLayout}=require('./window-layout.cjs');
const playbackPolicy=createPlaybackPolicy();
const {createSessionFetch}=require('./session-fetch.cjs');
const authPolicy=require('./auth-policy.cjs');const authTransport=require('./auth-transport.cjs');
const {appendAuthStage}=require('./auth-shape.cjs');
const {adaptIndexHtml}=require('./index-adapter.cjs');
process.umask(0o077);
const root=process.env.MAGENTA_SMOKE_RUN;
if(!root||!path.isAbsolute(root))throw Error('SMOKE_PATH_INVALID');
const localInputs=require('./local-config.cjs').loadConfig();
const original=localInputs.frontendDir;
const metadataFile=path.join(localInputs.metadataDir,'source-software-profile-response.bin');
const metadataBytes=fs.readFileSync(metadataFile);if(require('node:crypto').createHash('sha256').update(metadataBytes).digest('hex')!==localInputs.metadataPins['source-software-profile-response.bin'])throw Error('METADATA_RECEIPT_MISMATCH');
const publicMetadata=JSON.parse(metadataBytes.toString('utf8'));
const extraResponses=[{url:publicMetadata.start.href,path:'/__public/start',file:'auth-discovery-response.bin',sha256:localInputs.metadataPins['auth-discovery-response.bin']},{url:publicMetadata.terminalParameters.href,path:'/__public/terminal-parameters',file:'terminalParameters-response.bin',sha256:localInputs.metadataPins['terminalParameters-response.bin']}];
for(const row of extraResponses){row.bytes=fs.readFileSync(path.join(localInputs.metadataDir,row.file));if(require('node:crypto').createHash('sha256').update(row.bytes).digest('hex')!==row.sha256)throw Error('METADATA_RECEIPT_MISMATCH');}
// Learn the exact provider-supplied SSO URL, including its opaque query, from
// the unchanged, verified public discovery document. No URL values are logged.
authPolicy.learn(JSON.parse(extraResponses.find(row=>row.file==='auth-discovery-response.bin').bytes.toString('utf8')));
const routeTable=extraResponses.map(({url,path})=>({url,path}));
const linuxInstance=require('./linux-instance.cjs').ownInstance(process.env.MAGENTA_PROFILE_DIR);
const generatedPreload=path.join(root,'owned-preload.cjs');fs.writeFileSync(generatedPreload,fs.readFileSync(path.join(__dirname,'preload.cjs'),'utf8').replace('/*__ROUTE_TABLE__*/[]',JSON.stringify(routeTable)).replace('/*__LINUX_INSTANCE_ID__*/null',JSON.stringify(linuxInstance)),{mode:0o600});

const result={schemaVersion:1,interactive:true,automaticInput:false,automaticClose:false,originalPackageFilesUnchanged:true,ownedHtmlBootstrapAdapter:true,identity:'unchanged-electron-linux; no manufacturer shim',networkScope:'source-defined authentication, catalog and provider-selected playback; native DRM authoritative',profileCopied:false,accountAction:false,playbackAction:false,counts:{loaded:0,resourceBlocked:0,localFailures:0,consoleErrors:0,rendererGone:0},safeErrors:[],requests:[],captures:[]};
function save(){const p=path.join(root,'result.json');fs.writeFileSync(p,JSON.stringify(result,null,2)+'\n',{mode:0o600});fs.chmodSync(p,0o600);}
protocol.registerSchemesAsPrivileged([{scheme:'magenta-ui',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
app.setName('MagentaTV');app.setPath('userData',process.env.MAGENTA_PROFILE_DIR||path.join(root,'chromium'));app.setPath('crashDumps',path.join(root,'crash-dumps'));app.commandLine.appendSwitch('disk-cache-size','16777216');app.commandLine.appendSwitch('disable-logging');app.commandLine.appendSwitch('log-level','3');app.commandLine.appendSwitch('disable-crash-reporter');
let win,releaseAtQuit=null,releaseComplete=false,releasePending=false;
function networkClass(value,method,resourceType){
 let u;try{u=new URL(value);}catch{return'OTHER_BLOCKED';}
 if(u.protocol==='magenta-ui:'&&u.hostname==='app')return'LOCAL_UI';
 if(u.protocol==='data:')return'LOCAL_UI';
 if(u.protocol==='blob:'&&u.href.startsWith('blob:magenta-ui://app/')&&['image','font','media'].includes(resourceType)&&method==='GET')return'UI_ASSET';
 if(u.protocol!=='https:')return'OTHER_BLOCKED';
 if(['GET','HEAD','OPTIONS'].includes(method)&&['image','font','stylesheet'].includes(resourceType)&&!u.username&&!u.password&&!u.port&&/^(?:[a-z0-9-]+\.)*cosmotetvott\.gr$/.test(u.hostname))return'UI_ASSET';
 if(playbackPolicy.role(value,method))return'PLAYBACK_SERVICE';
 if(/license|rightsmanager|modulardrm|\.mpd$|\.m3u8$|\.m4s$|\.mp4$|playout|playback/i.test(u.pathname))return'LICENSE_OR_MEDIA_BLOCKED';
 if(authPolicy.role(value,method))return'AUTH_SERVICE';
 if(/\/auth\/|token|login|activation|association|device|users\//i.test(u.pathname)&&!(u.hostname==='account.cosmote.gr'&&u.pathname==='/modalLogin/login.js'))return'AUTH_BLOCKED';
 if(authPolicy.role(value,method))return'AUTH_SERVICE';
 const preflight=method==='OPTIONS';if(method!=='GET'&&!preflight)return'NON_GET_BLOCKED';
 if(u.hostname==='mwapi-prod.cosmotetvott.gr'&&/^\/api\/v[0-9.]+\/(?:content|system|settings|config|version|public|help|translations)(?:\/|$)/.test(u.pathname))return preflight?'UI_PREFLIGHT':'UI_METADATA';
 if(u.hostname==='qms.cosmotetvott.gr'&&u.pathname==='/tenant/qm/v2/surfaces')return preflight?'UI_PREFLIGHT':'UI_METADATA';
 if(u.hostname==='account.cosmote.gr'&&u.pathname==='/modalLogin/login.js')return preflight?'UI_PREFLIGHT':'UI_LIBRARY';
 return'OTHER_BLOCKED';
}
function classifyError(message){
 for(const [needle,code]of [['PalmServiceBridge','PALM_BRIDGE_ERROR'],['PalmSystem','PALM_SYSTEM_ERROR'],['webOSSystem','WEBOS_SYSTEM_ERROR'],['webOS is not defined','WEBOS_GLOBAL_MISSING'],["reading 'split'",'UNDEFINED_SPLIT'],['TypeError','TYPE_ERROR'],['ReferenceError','REFERENCE_ERROR'],['[$injector:modulerr]','ANGULAR_MODULE_ERROR'],['[$injector:unpr]','ANGULAR_PROVIDER_ERROR'],['Content Security Policy','CSP_ERROR'],['CORS','CORS_ERROR'],['Cross origin','CORS_ERROR']])if(message.includes(needle)&&!result.safeErrors.includes(code))result.safeErrors.push(code);
}
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',event=>{
 if(!releaseAtQuit||releaseComplete)return;
 event.preventDefault();if(releasePending)return;releasePending=true;
 releaseAtQuit().catch(()=>{}).finally(()=>{releaseComplete=true;app.quit();});
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>app.quit());
app.whenReady().then(async()=>{
 result.runtime={electron:process.versions.electron,chromium:process.versions.chrome};save();
 if(process.versions.electron!=='44.10.1'||!components){result.runtimeError='ECS_RUNTIME_REQUIRED';save();app.exit(78);return;}
 const ready=await preparePlaybackRuntime({components,configDir:app.getPath('userData'),runtimeVersion:process.versions.electron,onProgress:code=>{result.runtimeStages=(result.runtimeStages||[]).slice(-15);result.runtimeStages.push(code);save();}});
 result.runtimeReadiness={status:ready.status,code:ready.code,componentVersion:ready.componentVersion||null};save();
 if(ready.status==='restart-required'){app.exit(75);return;}if(ready.status!=='ready'){app.exit(78);return;}
 const s=session.fromPartition('persist:magenta-smoke');
 const recordAuth=entry=>{appendAuthStage(result,entry);save();};
 const playbackForward=createPlaybackTransport({request:net.request,session:s,policy:playbackPolicy,record:recordAuth});
 releaseAtQuit=createCloseRelease({policy:playbackPolicy,forward:playbackForward,record:recordAuth,timeoutMs:2500});
 const safeSessionFetch=createSessionFetch({request:net.request,session:s,allowRedirect:authPolicy.allowRedirect,redirectTargetRole:authPolicy.redirectTargetRole,record:recordAuth});
 s.webRequest.onCompleted({urls:['https://mwapi-prod.cosmotetvott.gr/*']},details=>{const category=networkClass(details.url,details.method);if(['UI_METADATA','UI_PREFLIGHT'].includes(category)){if(!result.metadataResponses)result.metadataResponses=[];if(result.metadataResponses.length<16)result.metadataResponses.push({category,status:details.statusCode});save();}});
 s.protocol.handle('magenta-ui',async request=>{try{const u=new URL(request.url);if(u.hostname!=='app')return new Response('',{status:403});
 if(u.pathname==='/__linux/uri-compat.js'&&request.method==='GET'&&!u.search&&!u.hash)return new Response(fs.readFileSync(path.join(__dirname,'owned-uri-compat.js')),{status:200,headers:{'Content-Type':'application/javascript; charset=utf-8'}});
 if(u.pathname==='/__playback/proxy'){
  const target=u.searchParams.get('url');if([...u.searchParams.keys()].join(',')!=='url'||!playbackPolicy.role(target,request.method)){let family='UNKNOWN';try{const remote=new URL(target);family=remote.hostname==='mwapi-prod.cosmotetvott.gr'?'PROVIDER_API':remote.hostname==='link.eu.theplatform.com'?'SOURCE_SMIL':remote.hostname==='widevine.entitlement.eu.theplatform.com'?'SOURCE_LICENSE':/\.mpd$/i.test(remote.pathname)?'DASH_MANIFEST':/\.(?:m4s|mp4|ts)$/i.test(remote.pathname)?'MEDIA_SEGMENT':'OTHER_HTTPS';}catch{}result.playbackPolicyRejected=(result.playbackPolicyRejected||[]).slice(-15);let origin='UNKNOWN',route='OTHER';try{const remote=new URL(target);origin=remote.origin;route=remote.pathname.endsWith('/web/Concurrency/update')?'CONCURRENCY_UPDATE':remote.pathname.endsWith('/web/Concurrency/unlock')?'CONCURRENCY_UNLOCK':remote.hostname==='link.eu.theplatform.com'?'SMIL_SELECTOR':route;}catch{}result.playbackPolicyRejected.push({family,origin,route,method:['GET','HEAD','POST'].includes(request.method)?request.method:'OTHER'});save();return new Response(null,{status:403});}
  const bytes=request.method==='POST'?Buffer.from(await request.arrayBuffer()):Buffer.alloc(0);
  return playbackForward({target,method:request.method,bytes,headers:Object.fromEntries(request.headers)});
 }
 if(u.pathname==='/__auth/proxy'){
  const target=u.searchParams.get('url'),kind=authPolicy.role(target,request.method);if(!kind||[...u.searchParams.keys()].join(',')!=='url')return new Response('',{status:403});
  const bytes=request.method==='POST'?Buffer.from(await request.arrayBuffer()):Buffer.alloc(0);if(!authPolicy.validBody(kind,bytes))return new Response('',{status:400});
  return authTransport.forward({target,method:request.method,bytes,fetchImpl:safeSessionFetch,record:recordAuth,onProviderDocument:document=>playbackPolicy.learn(document)});
 }
const extra=extraResponses.find(row=>row.path===u.pathname);if(extra&&request.method==='GET'&&!u.search&&!u.hash){if(!result.metadataMappedResponses)result.metadataMappedResponses=[];result.metadataMappedResponses.push({path:extra.path,sha256:extra.sha256});return new Response(extra.bytes,{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});}if(u.pathname==='/__public/content-root'&&request.method==='GET'&&!u.search&&!u.hash){result.rootMetadataTransport='captured actual anonymous HTTP200 configuration; unchanged body';return new Response(metadataBytes,{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});}let relative=decodeURIComponent(u.pathname);const file=path.resolve(original,'.'+relative);if(!file.startsWith(original+path.sep))return new Response('',{status:403});const actual=fs.realpathSync(file);if(!actual.startsWith(original+path.sep)||!fs.statSync(actual).isFile())return new Response('',{status:403});const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};let served=fs.readFileSync(actual);if(actual===path.join(original,'index.html'))served=Buffer.from(adaptIndexHtml(served.toString('utf8')));else if(['app/js/angular.all.min.js','app/js/components.all.min.js','app/js/libraries.all.min.js'].includes(path.relative(original,actual)))served=Buffer.from(adaptPlayerSource(path.relative(original,actual),served.toString('utf8')));return new Response(served,{status:200,headers:{'Content-Type':types[path.extname(actual).toLowerCase()]||'application/octet-stream'}});}catch{result.counts.localFailures++;return new Response('',{status:404});}});
 s.webRequest.onBeforeRequest({urls:['<all_urls>']},(details,cb)=>{const category=networkClass(details.url,details.method,details.resourceType);const allowed=['LOCAL_UI','UI_ASSET','UI_METADATA','UI_LIBRARY','UI_PREFLIGHT','AUTH_SERVICE','PLAYBACK_SERVICE'].includes(category);if(!allowed){result.counts.resourceBlocked++;let scheme='OTHER';try{const p=new URL(details.url).protocol;if(['unsafe:','file:','blob:','http:','https:','luna:','about:','magenta-ui:'].includes(p))scheme=p;}catch{}const type=['image','font','stylesheet','script','xhr','other'].includes(details.resourceType)?details.resourceType:'OTHER';result.blockedKinds=result.blockedKinds||{};const key=scheme+' '+type;result.blockedKinds[key]=(result.blockedKinds[key]||0)+1;}if(category!=='LOCAL_UI'&&result.requests.length<32){let origin=null;try{origin=new URL(details.url).origin;}catch{}result.requests.push({category,origin,method:details.method});}cb({cancel:!allowed});});
 const permissionAllowed=(contents,name)=>['fullscreen','mediaKeySystem'].includes(name)&&Boolean(contents&&!contents.isDestroyed()&&contents.getURL().startsWith('magenta-ui://app/'));
 s.setPermissionCheckHandler((contents,name)=>permissionAllowed(contents,name));s.setPermissionRequestHandler((contents,name,cb)=>cb(permissionAllowed(contents,name)));s.on('will-download',event=>event.preventDefault());
 win=new BrowserWindow({width:1280,height:720,minWidth:640,minHeight:360,useContentSize:true,resizable:true,maximizable:true,fullscreenable:true,title:'MagentaTV',backgroundColor:'#000000',autoHideMenuBar:true,webPreferences:{preload:process.env.MAGENTA_SHIM_UNAVAILABLE==='1'?generatedPreload:undefined,partition:'persist:magenta-smoke',sandbox:true,contextIsolation:true,nodeIntegration:false,webviewTag:false,devTools:false,autoplayPolicy:'no-user-gesture-required'}});win.setMenu(null);win.setTitle('MagentaTV');win.showInactive();const wc=win.webContents;ipcMain.on('magenta-safe-error',(event,value)=>{if(event.sender!==wc||event.senderFrame!==wc.mainFrame||!['TypeError','ReferenceError','NotSupportedError','RUNTIME_ERROR'].includes(value?.kind)||!Array.isArray(value?.frames))return;const frames=value.frames.filter(x=>['angular.all.min.js','components.all.min.js','services.all.min.js','libraries.all.min.js','shaka-player.compiled.js'].includes(x?.file)&&Number.isInteger(x.line)&&x.line>0&&Number.isInteger(x.column)&&x.column>0&&x.column<10000000).slice(0,4);if(frames.length){result.runtimeErrors=(result.runtimeErrors||[]).slice(-15);result.runtimeErrors.push({kind:value.kind,frames});save();}});ipcMain.on('magenta-eme-diagnostic',(event,value)=>{if(event.sender!==wc||event.senderFrame!==wc.mainFrame)return;const safe=sanitizeEme(value);if(!safe)return;result.emeEvents=(result.emeEvents||[]).slice(-127);result.emeEvents.push(safe);save();});require('./private-qa.cjs').installPrivateQa(win,root,`(()=>({view:['welcomeScreen','login','qrActivation','home','profiles','selectSubscription'].includes(location.hash.slice(3).split(/[/?]/)[0])?location.hash.slice(3).split(/[/?]/)[0]:'OTHER',videoCount:document.querySelectorAll('video').length}))()`,value=>({view:['welcomeScreen','login','qrActivation','home','profiles','selectSubscription'].includes(value?.view)?value.view:'OTHER',videoCount:Number.isInteger(value?.videoCount)&&value.videoCount>=0&&value.videoCount<=8?value.videoCount:0}));wc.setAudioMuted(false);installWindowLayout(win);wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-attach-webview',event=>event.preventDefault());
 for(const name of ['will-navigate','will-redirect'])wc.on(name,(event,url)=>{if(!url.startsWith('magenta-ui://app/'))event.preventDefault();});
 wc.on('console-message',event=>{event.preventDefault();if(event.level==='error'||event.level===3){result.counts.consoleErrors++;classifyError(event.message);save();}});wc.on('did-finish-load',()=>{result.counts.loaded++;save();});wc.on('render-process-gone',()=>{result.counts.rendererGone++;save();});
 const mediaTimer=setInterval(async()=>{if(win.isDestroyed())return;try{const state=await wc.executeJavaScript(`(()=>{const v=[...document.querySelectorAll('video')].find(x=>!x.paused)||document.querySelector('video');return{count:document.querySelectorAll('video').length,playing:!!v&&!v.paused&&!v.ended,width:v?.videoWidth||0,height:v?.videoHeight||0,currentTime:v?.currentTime||0,readyState:v?.readyState||0,mediaError:v?.error?.code||0,frames:v?.getVideoPlaybackQuality?.().totalVideoFrames||0,html5Player:window.__magentaLinuxHtml5Player?.html5Supported===true,shakaVersion:typeof window.shaka?.Player?.version==='string'?window.shaka.Player.version:null}})()`);result.playbackPolicyMetrics=playbackPolicy.stats();result.mediaState={count:Math.min(8,Number(state.count)||0),playing:state.playing===true,width:Math.min(8192,Number(state.width)||0),height:Math.min(8192,Number(state.height)||0),currentTime:Math.max(0,Number(state.currentTime)||0),readyState:Math.min(4,Number(state.readyState)||0),mediaError:Math.min(4,Number(state.mediaError)||0),frames:Math.max(0,Number(state.frames)||0),html5Player:state.html5Player===true,shakaVersion:/^v?\d+\.\d+\.\d+$/.test(state.shakaVersion||'')?state.shakaVersion:null};save();}catch{}},3000);mediaTimer.unref();win.on('closed',()=>clearInterval(mediaTimer));
 async function capture(label){if(win.isDestroyed())return;try{const image=await wc.capturePage();const file=path.join(root,label+'.png');fs.writeFileSync(file,image.toPNG(),{mode:0o600});result.captures.push({file:label+'.png',size:image.getSize()});result.dom=await wc.executeJavaScript(`(()=>({width:innerWidth,height:innerHeight,angular:typeof window.angular==='object',mainViewChildren:document.querySelector('[ng-view]')?.children.length||0,bodyElements:document.body?.children.length||0,images:document.images.length,videos:document.querySelectorAll('video').length,signInForm:{emailFields:document.querySelectorAll('#cIdEmailInput').length,passwordFields:document.querySelectorAll('#cIdPasswordInput').length},ownedUriCompat:window.__magentaOwnedUriCompat||null,unavailableNativeCalls:window.__magentaLinuxUnavailableCalls||null,metadataTransportCalls:window.__magentaMetadataTransportCalls||0,route:location.hash.split('?')[0].replace(/[a-f0-9]{20,}/g,'ID')}))()`);save();}catch{result.code='CAPTURE_FAILED';save();}}
 setTimeout(async()=>{try{const welcome=await wc.executeJavaScript(`location.hash==='#!/welcomeScreen'`);if(welcome)await capture('welcome');else{result.welcomeCaptureSkipped=true;save();}}catch{result.welcomeCaptureFailed=true;save();}},6000);
 setTimeout(()=>{if(!win.isDestroyed()){result.interactiveHealth={aliveAfterOldDeadline:true,windowVisible:win.isVisible()};save();}},45000);
 if(process.env.MAGENTA_RESUME_APPROVED_SSO==='1'){
  let dispatched=false;
  for(const delay of [2000,4000,8000,12000])setTimeout(async()=>{
   if(dispatched||win.isDestroyed())return;
   try{
    const code=await wc.executeJavaScript(`(()=>{try{const injector=window.angular?.element(document.body).injector();if(!injector)return'APP_NOT_READY';const cache=injector.get('cacheService');if(!cache.getSessionItem('loginParams','JSON')?.login?.ssoLoginLink?.href)return'SSO_LINK_NOT_READY';const login=injector.get('loginService');if(typeof login.userLoginCosmoteId!=='function')return'SSO_HANDLER_UNAVAILABLE';login.userLoginCosmoteId();return'ORIGINAL_SSO_DISPATCHED';}catch{return'SSO_HANDLER_UNAVAILABLE';}})()`);
    if(['APP_NOT_READY','SSO_LINK_NOT_READY','SSO_HANDLER_UNAVAILABLE','ORIGINAL_SSO_DISPATCHED'].includes(code)){result.ssoResume={code};if(code==='ORIGINAL_SSO_DISPATCHED')dispatched=true;save();}
   }catch{result.ssoResume={code:'SSO_HANDLER_UNAVAILABLE'};save();}
  },delay);
 }
 try{await wc.loadURL('magenta-ui://app/index.html');}catch{result.code='LOAD_FAILED';save();}
}).catch(()=>{result.code='HOST_START_FAILED';save();app.exit(2);});
app.on('quit',(_e,code)=>{result.exitCode=code;save();});save();
