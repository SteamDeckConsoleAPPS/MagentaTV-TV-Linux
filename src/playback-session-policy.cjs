'use strict';
const {createPlaybackPolicy:createBasePolicy}=require('./playback-policy.cjs');
const {createConcurrencyPolicy}=require('./concurrency-policy.cjs');
function createPlaybackPolicy(){
 const base=createBasePolicy();
 const concurrency=createConcurrencyPolicy({isAuthorizedSmil:source=>base.role(source,'GET')==='PLAYBACK_SMIL_GET'});
 const isConcurrency=kind=>['CONCURRENCY_UPDATE_GET','CONCURRENCY_UNLOCK_GET'].includes(kind);
 return{
  role:(url,method)=>concurrency.role(url,method)||base.role(url,method),
  validBody:(kind,bytes)=>isConcurrency(kind)?concurrency.validBody(kind,bytes):base.validBody(kind,bytes),
  selectHeaders:(url,method,headers)=>concurrency.role(url,method)?concurrency.selectHeaders(url,method,headers):base.selectHeaders(url,method,headers),
  learn:document=>base.learn(document),
  learnSmil(source,document){const learned=base.learnSmil(source,document),lock=concurrency.learnSmil(source,document);return{...learned,concurrencyDescriptorPresent:lock.descriptorPresent,concurrencyRecorded:lock.recorded};},
  learnManifest:(source,document)=>base.learnManifest(source,document),
  learnRedirect:(source,target,method,status)=>concurrency.role(source,'GET')?false:base.learnRedirect(source,target,method,status),
  learnResponse(target,document){const lock=concurrency.learnResponse(target,document);base.learn(document);return{concurrencyUpdated:lock.updated,concurrencyReleased:lock.released};},
  releaseRequests:()=>concurrency.releaseRequests(),
  summary:()=>concurrency.summary(),
  stats:()=>base.stats(),
 };
}
module.exports={createPlaybackPolicy};
