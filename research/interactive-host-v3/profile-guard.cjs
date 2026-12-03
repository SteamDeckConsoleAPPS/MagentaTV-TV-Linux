'use strict';
const path=require('node:path'),os=require('node:os');
const ROOT=path.resolve(__dirname,'..');
const STOCK=process.env.MAGENTA_RUNTIME||path.join(os.homedir(),'.local/share/magenta-tv-linux/runtime/electron');
const ECS=STOCK;
const EXECUTABLES=new Set([STOCK,ECS]);
const ENTRIES=new Set([ROOT+'/interactive-host-v1',ROOT+'/interactive-host-v1/main.cjs',ROOT+'/interactive-host-v2',ROOT+'/interactive-host-v2/main.cjs',ROOT+'/interactive-host-v3',ROOT+'/interactive-host-v3/main.cjs']);
const FLAGS=new Set(['--ozone-platform=x11','--ozone-platform=wayland','--log-level=3','--linux-shim']);
function isKnownMain(args){
 if(!Array.isArray(args)||args.length===0||args.some(v=>typeof v!=='string'))return false;
 let words=args;
 // Chromium may rewrite the primary process title to one flattened argument.
 // All selected executable/app paths are fixed and contain no spaces.
 if(words.length===1){const exe=[...EXECUTABLES].find(value=>words[0].startsWith(value+' '));if(!exe)return false;words=[exe,...words[0].slice(exe.length+1).split(' ')];}
 if(!EXECUTABLES.has(words[0]))return false;
 const rest=words.slice(1),entries=rest.filter(value=>ENTRIES.has(value));
 if(entries.length!==1)return false;
 const flags=rest.filter(value=>!ENTRIES.has(value));
 return flags.every(value=>FLAGS.has(value))&&new Set(flags).size===flags.length&&
  flags.filter(value=>value.startsWith('--ozone-platform=')).length<=1;
}
function isOwnedMain({args,executable,uid},ownerUid){
 return Number.isInteger(ownerUid)&&uid===ownerUid&&EXECUTABLES.has(executable)&&isKnownMain(args)&&
  (args[0]===executable||args.length===1&&args[0].startsWith(executable+' '));
}
module.exports={isKnownMain,isOwnedMain};
