'use strict';
const{test}=require('node:test'),assert=require('node:assert/strict');
const{describeExchange,appendAuthStage}=require('./auth-shape.cjs');
test('exchange diagnostics record route booleans without profile/subscriber/account values',()=>{
 const secret='SYNTHETIC_ACCOUNT_SECRET';const row=describeExchange({availableSubscribers:[{name:secret}],availableProfiles:[{name:secret}],profile:{token:secret},guestLogin:{href:secret},activateAction:{href:secret},itsDailyPass:true,errorMessage:secret,code:'NotExistingSubscriptions'});
 assert.equal(row.availableSubscribers,true);assert.equal(row.availableProfiles,true);assert.equal(row.profile,true);assert.equal(row.itsDailyPass,true);assert.equal(row.code,'NotExistingSubscriptions');assert.equal(row.errorFieldPresent,true);assert.equal(JSON.stringify(row).includes(secret),false);
});
test('unknown, non-string, absent and malformed semantic responses never expose arbitrary values',()=>{
 assert.equal(describeExchange({code:'SYNTHETIC_TOKEN_VALUE'}).code,'UNRECOGNIZED_CODE');
 assert.equal(describeExchange({code:{token:'SYNTHETIC_TOKEN_VALUE'}}).code,'NON_STRING_CODE');
 for(const value of [null,undefined,[],true,123,'SYNTHETIC_TOKEN_VALUE']){const row=describeExchange(value);assert.equal(row.jsonObject,false);assert.equal(row.code,'ABSENT');assert.equal(JSON.stringify(row).includes('SYNTHETIC_TOKEN_VALUE'),false);}
 assert.equal(describeExchange({code:'FreeRun'}).code,'FreeRun');
});
test('consumer truthiness is retained, inputs remain unchanged and output size is bounded',()=>{
 const input=Object.freeze({availableProfiles:Object.freeze([]),profile:null,itsDailyPass:0,code:'NoProfiles'});const row=describeExchange(input,{emptyBody:false,jsonMediaType:true});
 assert.equal(row.availableProfiles,true);assert.equal(row.profile,false);assert.equal(row.itsDailyPass,false);assert.equal(row.code,'NoProfiles');assert.ok(JSON.stringify(row).length<700);
});
test('bounded auth ring keeps final exchange diagnostics after long polling',()=>{
 const result={};for(let i=0;i<1000;i++)appendAuthStage(result,{category:'QR_POLL',status:200});
 appendAuthStage(result,describeExchange({code:'Unauthorized'}));assert.equal(result.authStages.length,128);assert.equal(result.authStages.at(-1).code,'Unauthorized');
});
