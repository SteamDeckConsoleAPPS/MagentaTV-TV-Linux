'use strict';
// Native transport for source-selected playback URLs. The policy owns authority;
// credentials and opaque DRM data never enter diagnostics or persistent reports.
function createPlaybackTransport({request,session,policy,record=()=>{}}){
 return async function forward({target,method,bytes=Buffer.alloc(0),headers={}}){
  method=String(method).toUpperCase();const kind=policy.role(target,method);
  if(!kind)return new Response(null,{status:403});
  if(!policy.validBody(kind,bytes))return new Response(null,{status:400});
  const selected=policy.selectHeaders(target,method,headers);
  return new Promise(resolve=>{
   let done=false,size=0,chunks=[],current=target,activeMethod=method,hops=0;
   const req=request({url:target,method,session,credentials:'include',useSessionCookies:true,redirect:'manual',headers:selected});
   const timer=setTimeout(()=>{fail('PLAYBACK_NETWORK_TIMEOUT');req.abort();},30000);timer.unref?.();
   function fail(code){if(done)return;done=true;clearTimeout(timer);record({category:kind,code});resolve(new Response(null,{status:502}));}
   req.on('login',(_info,callback)=>callback());
   req.on('redirect',(status,nextMethod,next)=>{
    // Do not replay a challenge, Basic header, or POST body across a redirect.
    let permitted=false;try{const a=new URL(current),b=new URL(next);const readRedirect=['GET','HEAD'].includes(activeMethod)&&nextMethod===activeMethod;const sourceMetadataRedirect=['PLAYBACK_METADATA_POST','CHANNEL_MEDIA_METADATA_POST'].includes(kind)&&activeMethod==='POST'&&status===303&&nextMethod==='GET'&&!Object.keys(selected||{}).some(key=>key.toLowerCase()==='authorization');const mediaRead=readRedirect&&['PLAYBACK_MANIFEST_GET','PLAYBACK_SEGMENT_GET','PLAYBACK_SUBTITLE_GET'].includes(kind)&&!Object.keys(selected||{}).some(key=>key.toLowerCase()==='authorization');permitted=hops<4&&(readRedirect||sourceMetadataRedirect)&&(a.origin===b.origin||mediaRead)&&b.protocol==='https:'&&!b.username&&!b.password&&!b.port;record({category:'PLAYBACK_REDIRECT',status,sourceRole:kind,sourceOrigin:a.origin,targetOrigin:b.origin});}catch{}
    if(!permitted){fail('PLAYBACK_REDIRECT_UNESTABLISHED');req.abort();return;}
    if(typeof policy.learnRedirect==='function')policy.learnRedirect(current,next,nextMethod,status);
    if(!policy.role(next,nextMethod)){fail('PLAYBACK_REDIRECT_UNESTABLISHED');req.abort();return;}
    current=next;activeMethod=nextMethod;hops++;req.followRedirect();
   });
   req.on('response',response=>{
    response.on('data',chunk=>{if(done)return;size+=chunk.length;if(size>32*1024*1024){fail('PLAYBACK_RESPONSE_TOO_LARGE');req.abort();}else chunks.push(Buffer.from(chunk));});
    response.on('end',()=>{
     if(done)return;done=true;clearTimeout(timer);const output=Buffer.concat(chunks,size),responseHeaders={};
     for(const key of ['content-type','content-range','accept-ranges','date']){let value=response.headers[key];if(Array.isArray(value))value=value.length===1?value[0]:null;if(typeof value==='string'&&value.length<=512&&!/[\x00\r\n]/.test(value))responseHeaders[key]=value;}
     if(response.statusCode>=200&&response.statusCode<300){
      const type=responseHeaders['content-type']||'';
      try{if((/json/i.test(type)||['CONCURRENCY_UPDATE_GET','CONCURRENCY_UNLOCK_GET'].includes(kind))&&size<=2*1024*1024){const document=JSON.parse(output.toString('utf8'));if(typeof policy.learnResponse==='function'){const learned=policy.learnResponse(current,document);if(['CONCURRENCY_UPDATE_GET','CONCURRENCY_UNLOCK_GET'].includes(kind))record({category:'CONCURRENCY_STATE',updated:learned?.concurrencyUpdated===true,released:learned?.concurrencyReleased===true});}else policy.learn(document);}
       else if(/(?:xml|smil|dash)/i.test(type)&&size<=4*1024*1024){const xml=output.toString('utf8');if(/<\s*(?:\w+:)?smil(?:\s|>)/i.test(xml)){const learned=policy.learnSmil(current,xml);if(typeof learned?.concurrencyDescriptorPresent==='boolean')record({category:'CONCURRENCY_DESCRIPTOR',descriptorPresent:learned.concurrencyDescriptorPresent,recorded:learned.concurrencyRecorded===true});}else if(/<\s*(?:\w+:)?MPD(?:\s|>)/.test(xml))policy.learnManifest(current,xml);}
      }catch{record({category:kind,code:'PLAYBACK_SOURCE_DOCUMENT_UNSUPPORTED'});}
     }
     record({category:kind,status:response.statusCode});
     resolve(new Response([204,205,304].includes(response.statusCode)||method==='HEAD'?null:output,{status:response.statusCode,headers:{...responseHeaders,'Cache-Control':'no-store','X-Magenta-Source-URL':current}}));
    });response.on('error',()=>fail('PLAYBACK_RESPONSE_FAILED'));
   });
   req.on('error',()=>fail('PLAYBACK_NETWORK_FAILED'));
   if(bytes.length)req.write(bytes);req.end();
  });
 };
}
module.exports={createPlaybackTransport};
