'use strict';
const {createHash}=require('node:crypto');
const SOURCES=Object.freeze({
 'app/js/angular.all.min.js':'32415905a7c8fe35bef76b6c6f620d8171680310d0ada786b4984f7dd2872ec2',
 'app/js/components.all.min.js':'268b5a7244315f82ec66d608328beb3f16d6d23aa84eb97e515a314913733a7a',
 'app/js/libraries.all.min.js':'4fca43e967ad5ae323be2e29c868d74696ab59c20afac073cc425f39f89f91ed',
});
const LINUX='(window.__magentaLinuxHtml5Player&&window.__magentaLinuxHtml5Player.html5Supported)';
const LINUX_HTML5_PROBE_SOURCE=`(()=>{let html5Supported=false;try{const platform=navigator.userAgentData?.platform||navigator.platform||'';html5Supported=/Linux/i.test(platform)&&typeof MediaSource==='function'&&typeof MediaSource.isTypeSupported==='function'&&MediaSource.isTypeSupported('video/mp4; codecs="avc1.42E01E"')&&MediaSource.isTypeSupported('audio/mp4; codecs="mp4a.40.2"');}catch{}Object.defineProperty(window,'__magentaLinuxHtml5Player',{value:Object.freeze({html5Supported,drmSupport:'UNPROBED'}),configurable:false});})();`;
function replaceExact(source,needle,replacement,count=1){
 if(source.split(needle).length-1!==count)throw new Error('PLAYER_SOURCE_ANCHOR_MISMATCH');
 return source.split(needle).join(replacement);
}
function adaptPlayerSource(relativePath,source){
 const name=String(relativePath).replace(/^\//,'');
 if(!Object.hasOwn(SOURCES,name))return source;
 if(typeof source!=='string'||createHash('sha256').update(source).digest('hex')!==SOURCES[name])throw new Error('PLAYER_SOURCE_HASH_MISMATCH');
 if(name==='app/js/angular.all.min.js'){
  source=replaceExact(source,'if(sessionStorage.setItem("version",t.sdk),"Webos"==buildFor){var e=t.sdk.split("");',
   `if(sessionStorage.setItem("version",t.sdk),${LINUX}){loadScripts("assets/libs/shaka-v4.3.4/shaka-player.compiled.js"),loadScripts("assets/libs/youbora/sp.min.new.js")}else if("Webos"==buildFor){var e=t.sdk.split("");`);
  return LINUX_HTML5_PROBE_SOURCE+'\n'+source;
 }
 if(name==='app/js/components.all.min.js'){
  source=replaceExact(source,'devSession?"SW_SECURE_CRYPTO":"HW_SECURE_CRYPTO"',`${LINUX}||devSession?"SW_SECURE_CRYPTO":"HW_SECURE_CRYPTO"`,2);
  source=replaceExact(source,'"Webos"==buildFor&&t.webOSVersion<45&&(n.streaming={smallGapLimit:4,jumpLargeGaps:!0})',
   `!${LINUX}&&"Webos"==buildFor&&t.webOSVersion<45&&(n.streaming={smallGapLimit:4,jumpLargeGaps:!0})`);
  return source;
 }
 const start=source.indexOf('ArxPlayer.prototype.initStream=function(t)');
 const end=source.indexOf('ArxPlayer.prototype.setDRM=',start);
 if(start<0||end<=start)throw new Error('PLAYER_SOURCE_ANCHOR_MISMATCH');
 let init=source.slice(start,end);
 init=replaceExact(init,'"Tizen"==buildFor||"Webos"==buildFor&&n>=45||"Vidaa"==buildFor',`${LINUX}||"Tizen"==buildFor||"Webos"==buildFor&&n>=45||"Vidaa"==buildFor`,2);
 source=source.slice(0,start)+init+source.slice(end);
 return replaceExact(source,'ArxPlayer.prototype.loadExternalSubtitles=function(t){',
  `ArxPlayer.prototype.loadExternalSubtitles=function(t){if(${LINUX})return this._player.addTextTrackAsync(t.url,t.lang,"subtitle",t.type,"",t.label);`);
}
module.exports={adaptPlayerSource,LINUX_HTML5_PROBE_SOURCE,SOURCES};
