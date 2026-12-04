'use strict';
// Exact public semantic enums from the original constService and QR consumer.
// No unrecognized response strings or account values enter diagnostics.
const knownCodes=new Set([
 'InternalServerError','CreateDeviceFailed','DeleteDeviceFailed','InvalidDevicePayLoad','EuPortabilityAccessDenied','MissingPin','NoPayload','PinNumCharsError','OTESubscriberValidationFail','PinNoDigitsError','NotExistingProfile','NotSelectedSubOrUserId','ProductAlreadyRented','NotPostPay','PaymentInstrumentNotFound','MissingDeviceAlias','ErrorPayload','ExistingDisplayName','ServiceUnavailable','DisplayNameCharacterIsnotAllowed','DailyPassGenericError','IsBlackoutOrInsufficientRating','DailyPassErrorOnActivation','NotYetOnboardedAdmin','AlreadyOnBoarded','NotMatchingSubs','NotOnboardORNotProvision','ErrorOnProfileCreate','AdminCantBeDeleted','ErrorOnProfileUpdate','ErrorONSignIn','InvalidIdOrGuid','InvalidIntegrityCheck','OpenIdError','MPXAuthFail','IneligibleContent','MissingAvatarOrInvalidChoice','NotPostPayEst','WrongPin','EpisodesNotFound','ExceedRentalLimit','ChannelBlocked','LearnActionPostFailed','DeviceLimitReached','LearnActionNotFound','SuspendedSubscription','NotAuthenticatedUser','Unauthorized','RetrieveHouseholdDataFailed','HouseholdInformationRetrieval','NoHousehold','NoHoHProfile','DeletedProfile','NotExistingSubscriptions','OTEServiceTempUn','NoProfiles','DailyPassNotValid','NotFound','FreeRun'
]);
function describeExchange(parsed,{emptyBody=false,jsonMediaType=false,htmlDocument=false}={}){
 const object=!!parsed&&typeof parsed==='object'&&!Array.isArray(parsed);
 const body=object?parsed:{};
 const hasCode=Object.hasOwn(body,'code');
 const code=!hasCode?'ABSENT':typeof body.code!=='string'?'NON_STRING_CODE':knownCodes.has(body.code)?body.code:'UNRECOGNIZED_CODE';
 return {category:'QR_EXCHANGE_SHAPE',emptyBody:!!emptyBody,jsonMediaType:!!jsonMediaType,htmlDocument:!!htmlDocument,jsonObject:object,
  availableSubscribers:!!body.availableSubscribers,availableProfiles:!!body.availableProfiles,profile:!!body.profile,
  itsDailyPass:!!body.itsDailyPass,activateAction:!!body.activateAction,guestLogin:!!body.guestLogin,
  errorFieldPresent:['error','errorCode','errorMessage'].some(key=>Object.hasOwn(body,key)),code};
}
function appendAuthStage(result,entry){
 if(!Array.isArray(result.authStages))result.authStages=[];
 result.authStages.push(entry);
 if(result.authStages.length>128)result.authStages.splice(0,result.authStages.length-128);
}
module.exports={describeExchange,appendAuthStage};
