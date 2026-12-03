'use strict';
// Add only this app's local origin to AngularJS's existing image URI policy.
// Preserve all other sanitizer behavior and normal browser security.
function registerOwnedImageUris(angular){
 if(!angular||typeof angular.module!=='function')return false;
 if(typeof window==='object')window.__magentaOwnedUriCompat={registered:true,configured:false};
 angular.module('mainApp').config(['$compileProvider',function(provider){
  if(typeof window==='object')window.__magentaOwnedUriCompat.configured=true;
  if(typeof provider.imgSrcSanitizationWhitelist!=='function')return;
  const previous=provider.imgSrcSanitizationWhitelist();
  if(!(previous instanceof RegExp))return;
  provider.imgSrcSanitizationWhitelist(new RegExp('(?:'+previous.source+')|(?:^\\s*magenta-ui:\\/\\/app\\/)',previous.flags));
 }]);return true;
}
if(typeof module==='object'&&module.exports)module.exports={registerOwnedImageUris};
else registerOwnedImageUris(window.angular);

// A Linux software installation uses its own persistent random ID. This does
// not implement or impersonate LG's native hardware ID service.
if(typeof window==='object'&&window.angular&&window.__magentaLinuxInstance?.id){
 const instance=window.__magentaLinuxInstance.id;
 window.angular.module('mainApp').config(['$provide',function(provide){provide.decorator('storageService',['$delegate',function(storage){const original=storage.setUuid;storage.setUuid=function(){return original.call(this,instance);};storage.setUuid();return storage;}]);}]);
}
