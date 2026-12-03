'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const{createPlaybackPolicy}=require('./playback-policy.cjs');
const api='https://mwapi-prod.cosmotetvott.gr';
const play=api+'/api/v3.4/content/synthetic/play';
const smil='https://link.eu.theplatform.com/s/synthetic/release?auth=synthetic-private';
const manifest='https://cdn.synthetic.example/assets/synthetic/dash/index.mpd?sig=synthetic-private';
const wv='https://widevine.entitlement.eu.theplatform.com/wv/web/ModularDrm/getRawWidevineLicense?schema=1.0&releasePid=synthetic-pid';
const smilDocument='<smil><head></head><body><video src="'+manifest.replaceAll('&','&amp;')+'"/><param value="pid=synthetic-pid|tracking=true"/><textstream type="text/vtt" src="https://cdn.synthetic.example/subs/synthetic.vtt"/></body></smil>';
function seed(){const p=createPlaybackPolicy();p.learn({items:[{play:{href:play,'http:method':'POST'}}]});p.learn({entries:[{signedPublicUrl:smil}]});return p;}
test('only genuine source play relations and signed SMIL establish initial exact request roles',()=>{
 const p=createPlaybackPolicy();assert.equal(p.role(play,'POST'),null);assert.equal(p.role(smil,'GET'),null);
 p.learn({items:[{play:{href:play,'http:method':'POST'}}],entries:[{signedPublicUrl:smil}]});
 assert.equal(p.role(play,'POST'),'PLAYBACK_METADATA_POST');assert.equal(p.role(play,'GET'),null);
 assert.equal(p.role(smil,'GET'),'PLAYBACK_SMIL_GET');assert.equal(p.role(smil.replace('synthetic-private','different'),'GET'),null);
 for(const href of ['https://unrelated.invalid/api/v3.4/content/play',api+'/api/v3.4/users/logout',api+'/api/v3.4/users/%64elete']){
  p.learn({play:{href}});assert.equal(p.role(href,'POST'),null);
 }
});
test('authorized SMIL and MPD establish only returned license and non-root delivery scope',()=>{
 const p=seed();assert.equal(p.role(wv,'POST'),null);
 assert.equal(p.learnSmil('https://unrelated.invalid/source',smilDocument).accepted,false);
 assert.equal(p.learnSmil(smil,smilDocument).accepted,true);
 assert.equal(p.role(manifest,'GET'),'PLAYBACK_MANIFEST_GET');assert.equal(p.role(wv,'POST'),'WIDEVINE_LICENSE_POST');
 assert.equal(p.role(wv.replace('synthetic-pid','other-pid'),'POST'),null);
 assert.equal(p.role('https://cdn.synthetic.example/assets/synthetic/dash/seg-1.m4s','GET'),null);
 assert.equal(p.learnManifest(manifest,'<MPD><Period><SegmentTemplate media="seg-$Number$.m4s"/></Period></MPD>').accepted,true);
 assert.equal(p.role('https://cdn.synthetic.example/assets/synthetic/dash/seg-1.m4s','GET'),'PLAYBACK_SEGMENT_GET');
 assert.equal(p.role('https://cdn.synthetic.example/assets/other/seg-1.m4s','GET'),null);
 assert.equal(p.role('https://unrelated.invalid/assets/synthetic/dash/seg-1.m4s','GET'),null);
 assert.equal(p.role('https://cdn.synthetic.example/assets/synthetic/dash/../other/seg-1.m4s','GET'),null);
 assert.equal(p.learnSmil(smil,'<!DOCTYPE smil [<!ENTITY x SYSTEM "file:///private">]><smil/>').accepted,false);
});
test('source-shaped play body and original raw binary challenge remain distinct and bounded',()=>{
 const p=seed();const body={device:{type:'Linux',name:'Synthetic Linux app',hardwareId:'synthetic-software-instance'},
  selectorParameters:{format:'SMIL',tracking:true,formats:'MPEG-DASH',clientId:'smarttvPlayer'},setSelectorToken:false};
 assert.equal(p.validBody('PLAYBACK_METADATA_POST',Buffer.from(JSON.stringify(body))),true);
 assert.equal(p.validBody('PLAYBACK_METADATA_POST',Buffer.from(JSON.stringify({...body,extra:'forbidden'}))),false);
 assert.equal(p.validBody('PLAYBACK_METADATA_POST',Buffer.alloc(0)),false);
 const challenge=Buffer.from([1,2,3,4]);assert.equal(p.validBody('WIDEVINE_LICENSE_POST',challenge),true);
 assert.deepEqual(challenge,Buffer.from([1,2,3,4]));assert.equal(p.validBody('WIDEVINE_LICENSE_POST',Buffer.alloc(1048577)),false);
 assert.equal(p.validBody('PLAYBACK_SMIL_GET',Buffer.from('nonempty')),false);
});
test('source Basic header is confined to established SMIL/license and never copied to CDN',()=>{
 const p=seed();p.learnSmil(smil,smilDocument);
 const header={Authorization:'Basic c3ludGhldGljOnN5bnRoZXRpYw==','Content-Type':'application/octet-stream',Cookie:'synthetic-private-cookie','Proxy-Authorization':'synthetic-private-proxy',Range:'bytes=0-2047'};
 assert.equal(p.selectHeaders(wv,'POST',header).authorization,header.Authorization);
 assert.equal(p.selectHeaders(smil,'GET',header).authorization,header.Authorization);
 const media=p.selectHeaders(manifest,'GET',header);assert.equal(media.authorization,undefined);assert.equal(media.cookie,undefined);assert.equal(media['proxy-authorization'],undefined);assert.equal(media.range,'bytes=0-2047');
 assert.equal(p.selectHeaders('https://unrelated.invalid/','POST',header),null);
});
test('only established same-origin GET redirects are learned; no license POST replay',()=>{
 const p=seed();const target=smil.replace('/release','/redirected');
 assert.equal(p.learnRedirect(smil,target,'GET',302),true);assert.equal(p.role(target,'GET'),'PLAYBACK_SMIL_GET');
 assert.equal(p.learnRedirect(smil,'https://unrelated.invalid/source','GET',302),false);
 assert.equal(p.learnRedirect('https://link.eu.theplatform.com/unestablished',target,'GET',302),false);
 assert.equal(p.learnRedirect(smil,target,'POST',307),false);
 assert.equal(p.learnRedirect(play,api+'/api/v3.4/content/read','GET',303),true);
 assert.equal(p.learnRedirect(play,api+'/api/v3.4/users/logout','GET',303),false);
 p.learnSmil(smil,smilDocument);assert.equal(p.learnRedirect(wv,wv+'&other=x','POST',307),false);
});

test('genuine established media redirects learn exact cross-CDN HTTPS read without credentials',()=>{
 const p=seed();p.learnSmil(smil,smilDocument);
 const target='https://delivery.synthetic.example/selected/asset/index.mpd?opaque=synthetic-private';
 assert.equal(p.role(target,'GET'),null);
 assert.equal(p.learnRedirect(manifest,target,'GET',302),true);
 assert.equal(p.role(target,'GET'),'PLAYBACK_MANIFEST_GET');
 assert.equal(p.role(target.replace('synthetic-private','different'),'GET'),null);
 assert.equal(p.role('https://delivery.synthetic.example/other/index.mpd','GET'),null);
 const headers=p.selectHeaders(target,'GET',{Authorization:'Basic c3ludGhldGljOnN5bnRoZXRpYw==',Cookie:'synthetic-cookie','Proxy-Authorization':'synthetic-proxy',Range:'bytes=0-2047'});
 assert.deepEqual(headers,{range:'bytes=0-2047'});
 for(const [source,url,method]of [[smil,target,'GET'],[play,target,'POST'],[wv,target,'POST'],
  [manifest,target,'POST'],[manifest,'http://delivery.synthetic.example/selected/asset/index.mpd','GET'],
  [manifest,'https://127.0.0.1/selected/asset/index.mpd','GET'],[manifest,'https://localhost/selected/asset/index.mpd','GET'],
  [manifest,'https://user:pass@delivery.synthetic.example/selected/asset/index.mpd','GET'],
  ['https://unestablished.synthetic.example/index.mpd',target,'GET']])assert.equal(p.learnRedirect(source,url,method,302),false);
});

test('real channel-media relation uses exact two-key POST body and learns rapid-zap selectors',()=>{
 const p=createPlaybackPolicy(),target=api+'/api/v3.4/content/channels/media?opaque=synthetic-channel-cache';
 assert.equal(p.role(target,'POST'),null);
 const learned=p.learn({menu:{getChannelsMedia:{href:target,'http:method':'POST'}}});
 assert.equal(learned.channelMediaRequests,1);assert.equal(p.role(target,'POST'),'CHANNEL_MEDIA_METADATA_POST');
 const body={device:{type:'Linux',name:'Synthetic Linux app',hardwareId:'synthetic-software-instance'},selectorParameters:{format:'SMIL',tracking:true,formats:'MPEG-DASH',clientId:'smarttvPlayer'}};
 const bytes=Buffer.from(JSON.stringify(body));assert.equal(p.validBody('CHANNEL_MEDIA_METADATA_POST',bytes),true);
 assert.equal(p.validBody('PLAYBACK_METADATA_POST',bytes),false);
 assert.equal(p.validBody('CHANNEL_MEDIA_METADATA_POST',Buffer.from(JSON.stringify({...body,setSelectorToken:false}))),false);
 assert.equal(p.validBody('CHANNEL_MEDIA_METADATA_POST',Buffer.from(JSON.stringify({...body,selectorParameters:{...body.selectorParameters,formats:'other'}}))),false);
 assert.deepEqual(p.selectHeaders(target,'POST',{'X-DeviceAlias':'SmartTVWebOS','X-Client-Version':'59',Authorization:'Basic private',Cookie:'private'}),{'x-devicealias':'SmartTVWebOS','x-client-version':'59'});
 const channelSmil='https://link.eu.theplatform.com/s/synthetic/live-next?opaque=private';
 p.learn({entries:[{channel:{guid:'synthetic-channel'},signedPublicUrl:channelSmil}]});
 assert.equal(p.role(channelSmil,'GET'),'PLAYBACK_SMIL_GET');
 const follow=api+'/api/v3.4/content/channels/cache/result';assert.equal(p.learnRedirect(target,follow,'GET',303),true);assert.equal(p.role(follow,'GET'),'CHANNEL_MEDIA_METADATA_GET');
 for(const [key,href,method]of [['unrelated',api+'/api/v3.4/content/unknown-media','POST'],['getChannelsMedia','https://unrelated.invalid/api/v3.4/content/media','POST'],['getChannelsMedia',api+'/api/v3.4/users/delete','POST'],['getChannelsMedia',api+'/api/v3.4/content/wrong-method','GET']]){
  p.learn({[key]:{href,'http:method':method}});assert.equal(p.role(href,'POST'),null);
 }
});

test('bounded metadata LRU refreshes at capacity and admits newly authorized links',()=>{
 const p=createPlaybackPolicy(),url=i=>api+'/api/v3.4/content/synthetic-'+i+'/play';
 for(let i=0;i<512;i++)p.learn({play:{href:url(i)}});
 assert.equal(p.stats().counts.metadata,512);
 // Reading or refreshing an established item must remain possible at capacity.
 assert.equal(p.role(url(0),'POST'),'PLAYBACK_METADATA_POST');
 assert.equal(p.learn({play:{href:url(0)}}).playRequests,1);
 assert.equal(p.stats().evictions.metadata,0);
 assert.equal(p.learn({play:{href:url(512)}}).playRequests,1);
 assert.equal(p.role(url(512),'POST'),'PLAYBACK_METADATA_POST');
 assert.equal(p.role(url(0),'POST'),'PLAYBACK_METADATA_POST');
 assert.equal(p.role(url(1),'POST'),null);
 assert.equal(p.stats().counts.metadata,512);assert.equal(p.stats().evictions.metadata,1);
 assert.equal(p.role(url(512)+'?unlearned=synthetic','POST'),null);
});

test('selector churn cannot exhaust metadata or prevent learning the next selected SMIL',()=>{
 const p=seed(),url=i=>'https://link.eu.theplatform.com/s/synthetic/channel-'+i+'?auth=synthetic-'+i;
 for(let i=0;i<1150;i++)p.learn({entries:[{signedPublicUrl:url(i)}]});
 assert.equal(p.role(play,'POST'),'PLAYBACK_METADATA_POST');
 assert.equal(p.role(url(0),'GET'),null);
 assert.equal(p.role(url(1149),'HEAD'),'PLAYBACK_SMIL_GET');
 assert.equal(p.learn({entries:[{signedPublicUrl:smil}]}).smilRequests,1);
 assert.equal(p.role(smil,'GET'),'PLAYBACK_SMIL_GET');
 assert.equal(p.learnSmil(smil,smilDocument).accepted,true);
 assert.equal(p.role(manifest,'GET'),'PLAYBACK_MANIFEST_GET');
 assert.equal(p.role(smil.replace('synthetic-private','unlearned'),'GET'),null);
 const s=p.stats();assert.equal(s.counts.selectors,1024);assert.ok(s.evictions.selectors>0);
 assert.equal(s.counts.metadata,1);assert.equal(s.evictions.metadata,0);
 assert.equal(JSON.stringify(s).includes('synthetic'),false);
});

test('segment redirects have a separate bounded LRU and retain exact query authority',()=>{
 const p=seed();p.learnSmil(smil,smilDocument);p.learnManifest(manifest,'<MPD></MPD>');
 const source='https://cdn.synthetic.example/assets/synthetic/dash/seg-1.m4s';
 const target=i=>'https://handoff.synthetic.example/delivery/'+i+'.m4s?sig=synthetic-'+i;
 for(let i=0;i<600;i++)assert.equal(p.learnRedirect(source,target(i),'GET',302),true);
 assert.equal(p.role(target(0),'GET'),null);assert.equal(p.role(target(599),'GET'),'PLAYBACK_SEGMENT_GET');
 assert.equal(p.role(target(599).replace('sig=synthetic-599','sig=unlearned'),'GET'),null);
 assert.equal(p.role(play,'POST'),'PLAYBACK_METADATA_POST');assert.equal(p.role(smil,'GET'),'PLAYBACK_SMIL_GET');
 assert.equal(p.role(manifest,'GET'),'PLAYBACK_MANIFEST_GET');
 const s=p.stats();assert.equal(s.counts.media,512);assert.ok(s.evictions.media>0);
 assert.equal(s.evictions.metadata,0);assert.equal(s.evictions.selectors,0);assert.equal(s.evictions.manifests,0);
 assert.ok(s.exactEntries<=Object.values(s.limits).slice(0,4).reduce((a,b)=>a+b,0));
});

test('genuine later manifests and license IDs replace old bounded entries instead of becoming permanently blocked',()=>{
 const p=seed(),mpd=i=>'https://cdn.synthetic.example/assets/item-'+i+'/index.mpd';
 const doc=i=>'<smil><body><video src="'+mpd(i)+'"/><param value="pid=synthetic-'+i+'"/></body></smil>';
 const license=i=>wv.replace('releasePid=synthetic-pid','releasePid=synthetic-'+i);
 for(let i=0;i<150;i++){assert.equal(p.learnSmil(smil,doc(i)).accepted,true);assert.equal(p.learnManifest(mpd(i),'<MPD></MPD>').accepted,true);}
 assert.equal(p.role(license(149),'POST'),'WIDEVINE_LICENSE_POST');assert.equal(p.role(license(0),'POST'),null);
 assert.equal(p.role(mpd(149),'GET'),'PLAYBACK_MANIFEST_GET');assert.equal(p.role(mpd(0),'GET'),null);
 assert.equal(p.role('https://cdn.synthetic.example/assets/item-149/segment.m4s','GET'),'PLAYBACK_SEGMENT_GET');
 assert.equal(p.role('https://cdn.synthetic.example/assets/item-0/segment.m4s','GET'),null);
 const s=p.stats();assert.equal(s.counts.licenses,128);assert.equal(s.counts.directories,64);assert.equal(s.counts.manifests,128);
 assert.equal(s.evictions.licenses,22);assert.equal(s.evictions.manifests,22);assert.equal(s.evictions.directories,86);
});
