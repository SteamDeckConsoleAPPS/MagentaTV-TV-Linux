'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function ownInstance(directory){
 const d=fs.lstatSync(directory);if(!d.isDirectory()||d.isSymbolicLink()||d.uid!==process.getuid()||(d.mode&0o077))throw new Error('INSTANCE_DIRECTORY_INVALID');
 const file=path.join(directory,'linux-software-instance.json');
 try{const id=crypto.randomUUID();const fd=fs.openSync(file,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600);try{fs.writeFileSync(fd,JSON.stringify({schemaVersion:1,id})+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}return id;}catch(e){if(e.code!=='EEXIST')throw e;}
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const st=fs.fstatSync(fd);if(!st.isFile()||st.uid!==process.getuid()||st.nlink!==1||(st.mode&0o077)||st.size>256)throw new Error('INSTANCE_FILE_INVALID');const v=JSON.parse(fs.readFileSync(fd,'utf8'));if(v.schemaVersion!==1||!UUID.test(v.id)||Object.keys(v).sort().join(',')!=='id,schemaVersion')throw new Error('INSTANCE_FILE_INVALID');return v.id;}finally{fs.closeSync(fd);}
}
module.exports={ownInstance};
