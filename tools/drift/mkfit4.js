const fs=require('fs'),MV=require('/home/claude/sh-apps/sh-core/sh-move.js'),MS=require('/home/claude/darkhead/dh-movesint.js');
const J=JSON.parse(fs.readFileSync('/tmp/fitjobs.json'));const tr=J.map((j,i)=>{const p=j.q.bh?MS.fromBH(j.q.bh):j.q.v?MS.fromDhs(j.q.v,j.q.PN):MS.fromCore(j.q.P);return{name:'x',device:MS.device(p,j.fit,'x'),clips:{0:{name:'a',len:28,on:1,notes:j.q.seq.map(n=>({startTime:(n[0]+i*3.4)*2,duration:n[1]*2,noteNumber:n[2],velocity:n[3]}))}}}});
fs.writeFileSync('/tmp/cal_look.ablbundle',MV.zip(MV.build({name:'look',tempo:120,tracks:tr}).files));
