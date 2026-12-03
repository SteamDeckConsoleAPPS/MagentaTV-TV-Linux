'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {registerOwnedImageUris}=require('./owned-uri-compat.js');
test('add exact owned image origin while retaining the original sanitizer',()=>{
 let filter=/^\s*((https?|ftp|file|blob):|data:image\/)/i;
 const provider={imgSrcSanitizationWhitelist(value){if(value)filter=value;return filter;}};
 const angular={module(name){assert.equal(name,'mainApp');return{config(args){assert.equal(args[0],'$compileProvider');args[1](provider);}};}};
 assert.equal(registerOwnedImageUris(angular),true);
 for(const url of ['magenta-ui://app/app/images/default.png','https://tr.static.cdn.cosmotetvott.gr/avatar','data:image/png;base64,test','file:///app/default.png'])assert.equal(filter.test(url),true);
 for(const url of ['javascript:alert(1)','magenta-ui://app.evil/a','magenta-ui://app@evil/a','magenta-ui://other/a','magenta-ui://app:123/a'])assert.equal(filter.test(url),false);
});
test('missing Angular does not invent a framework',()=>assert.equal(registerOwnedImageUris(null),false));
