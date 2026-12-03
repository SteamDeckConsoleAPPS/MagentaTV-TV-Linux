'use strict';
const fs=require('node:fs'),path=require('node:path');
const {writeReportAtomic}=require('./report-writer.cjs');
function installPrivateQa(window,run,script,sanitize){
 let busy=false,last=null;
 const command=path.join(run,'qa-command.json'),answer=path.join(run,'qa-result.json');
 const save=value=>writeReportAtomic(answer,value);
 const timer=setInterval(async()=>{
  if(busy||window.isDestroyed())return;busy=true;
  try{
   if(!fs.existsSync(command))return;
   const st=fs.lstatSync(command);if(!st.isFile()||st.isSymbolicLink()||st.uid!==process.getuid()||(st.mode&0o077)||st.size>4096)return;
   const c=JSON.parse(fs.readFileSync(command,'utf8'));
   if(typeof c.id!=='string'||!/^qa-[a-zA-Z0-9-]{1,60}$/.test(c.id)||c.id===last)return;last=c.id;
   if(!Number.isFinite(c.created)||Math.abs(Date.now()-c.created)>15000){save({id:c.id,error:'EXPIRED'});return;}
   const wc=window.webContents;
   if(c.kind==='capture'){
    const bytes=(await wc.capturePage()).toPNG(),file=c.id+'.png';fs.writeFileSync(path.join(run,file),bytes,{mode:0o600});save({id:c.id,file});
   }else if(c.kind==='inspect'){
    save({id:c.id,value:sanitize(await wc.executeJavaScript(script))});
   }else if(c.kind==='window'){save({id:c.id,value:{width:window.getContentBounds().width,height:window.getContentBounds().height,fullScreen:window.isFullScreen(),maximized:window.isMaximized(),zoom:wc.getZoomFactor()}});
   }else if(c.kind==='resize'&&Number.isInteger(c.width)&&Number.isInteger(c.height)&&c.width>=640&&c.width<=3840&&c.height>=360&&c.height<=2160){if(window.isFullScreen())window.setFullScreen(false);if(window.isMaximized())window.unmaximize();window.setContentSize(c.width,c.height);save({id:c.id,done:true});
   }else if(c.kind==='click'&&Number.isInteger(c.x)&&Number.isInteger(c.y)&&c.x>=0&&c.x<window.getContentBounds().width&&c.y>=0&&c.y<window.getContentBounds().height){
    window.show();window.focus();wc.focus();await new Promise(resolve=>setTimeout(resolve,80));const p={x:c.x,y:c.y};wc.sendInputEvent({type:'mouseMove',...p});wc.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...p});wc.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...p});save({id:c.id,done:true});
   }else if(c.kind==='key'&&['Up','Down','Left','Right','Return','Escape','Backspace','Space','Tab','F11'].includes(c.key)){
    window.show();window.focus();wc.focus();await new Promise(resolve=>setTimeout(resolve,80));wc.sendInputEvent({type:'keyDown',keyCode:c.key});wc.sendInputEvent({type:'keyUp',keyCode:c.key});save({id:c.id,done:true});
   }else save({id:c.id,error:'REJECTED'});
  }catch{try{save({id:last,error:'QA_FAILED'});}catch{}}
  finally{busy=false;}
 },250);timer.unref();window.on('closed',()=>clearInterval(timer));
}
module.exports={installPrivateQa};
