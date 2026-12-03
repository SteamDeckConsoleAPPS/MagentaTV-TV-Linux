'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
/** Diagnostic I/O is never a reason to interrupt playback. */
function writeReportAtomic(file,value,io=fs){
  let temporary,descriptor;
  try{
    const payload=JSON.stringify(value,null,2)+'\n';
    temporary=path.join(path.dirname(file),`.report-${process.pid}-${crypto.randomUUID()}.tmp`);
    descriptor=io.openSync(temporary,'wx',0o600);
    io.writeFileSync(descriptor,payload,'utf8');io.fsyncSync(descriptor);
    io.closeSync(descriptor);descriptor=undefined;
    io.renameSync(temporary,file);temporary=undefined;
    return 'REPORT_WRITTEN';
  }catch(error){
    return ({ENOSPC:'REPORT_NO_SPACE',EDQUOT:'REPORT_QUOTA',EACCES:'REPORT_PERMISSION',EPERM:'REPORT_PERMISSION',EROFS:'REPORT_READ_ONLY'})[error?.code]||'REPORT_WRITE_FAILED';
  }finally{
    if(descriptor!==undefined){try{io.closeSync(descriptor);}catch{}}
    if(temporary){try{io.unlinkSync(temporary);}catch{}}
  }
}
module.exports={writeReportAtomic};
