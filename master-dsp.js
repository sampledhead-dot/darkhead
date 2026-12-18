/* Cadena de máster de SampledHead Editor (MasterDSP, copiada tal cual): EQ, compresor, dinámica multibanda, exciter,
 * cinta, imager y maximizer. Se carga como AudioWorklet (procesador «master-fx») y, en la página, como script normal. */
/* ===== MasterDSP: cadena de máster (se usa en el worklet, en Worker y en pruebas) ===== */
function bqCoef(type,f,g,q,sr){
  f=Math.max(10,Math.min(f,sr*0.49));q=Math.max(0.1,q||0.7071);
  var w=2*Math.PI*f/sr,c=Math.cos(w),s=Math.sin(w),A=Math.pow(10,(g||0)/40),al,b0,b1,b2,a0,a1,a2,sq;
  if(type==='pk'){al=s/(2*q);b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}
  else if(type==='ls'){al=s/(2*0.7071);sq=2*Math.sqrt(A)*al;
    b0=A*((A+1)-(A-1)*c+sq);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-sq);
    a0=(A+1)+(A-1)*c+sq;a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-sq;}
  else if(type==='hs'){al=s/(2*0.7071);sq=2*Math.sqrt(A)*al;
    b0=A*((A+1)+(A-1)*c+sq);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-sq);
    a0=(A+1)-(A-1)*c+sq;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-sq;}
  else if(type==='lp'){al=s/(2*q);b0=(1-c)/2;b1=1-c;b2=(1-c)/2;a0=1+al;a1=-2*c;a2=1-al;}
  else if(type==='hp'){al=s/(2*q);b0=(1+c)/2;b1=-(1+c);b2=(1+c)/2;a0=1+al;a1=-2*c;a2=1-al;}
  else {return {b0:1,b1:0,b2:0,a1:0,a2:0};}
  return {b0:b0/a0,b1:b1/a0,b2:b2/a0,a1:a1/a0,a2:a2/a0};
}
function Bq(){this.b0=1;this.b1=0;this.b2=0;this.a1=0;this.a2=0;this.z1=0;this.z2=0;}
Bq.prototype.set=function(c){this.b0=c.b0;this.b1=c.b1;this.b2=c.b2;this.a1=c.a1;this.a2=c.a2;};
Bq.prototype.run=function(buf,n){var b0=this.b0,b1=this.b1,b2=this.b2,a1=this.a1,a2=this.a2,z1=this.z1,z2=this.z2;
  for(var i=0;i<n;i++){var x=buf[i],y=b0*x+z1;z1=b1*x-a1*y+z2;z2=b2*x-a2*y;buf[i]=y;}
  this.z1=z1;this.z2=z2;};
Bq.prototype.rst=function(){this.z1=0;this.z2=0;};
function db2l(d){return Math.pow(10,d/20);}
function l2db(l){return 20*Math.log10(l<1e-9?1e-9:l);}

/* Compresor con rodilla suave; detector enlazado (pico) */
function Comp(sr){this.sr=sr;this.env=0;this.th=0;this.ra=1;this.kn=6;this.mk=0;this.ca=0.01;this.cr=0.001;}
Comp.prototype.set=function(th,ra,at,re,kn,mk){this.th=th;this.ra=Math.max(1,ra);this.kn=Math.max(0.01,kn||0.01);this.mk=mk||0;
  this.ca=1-Math.exp(-1/(Math.max(0.05,at)*0.001*this.sr));this.cr=1-Math.exp(-1/(Math.max(1,re)*0.001*this.sr));};
Comp.prototype.gain=function(det){
  var lv=l2db(det),o=lv-this.th,gr=0,k=this.kn,sl=1/this.ra-1;
  if(this.ra>1.0001){ if(2*o>-k){ if(2*o<k){var t=o+k/2;gr=sl*t*t/(2*k);} else gr=sl*o; } }
  var e=this.env; e+= (gr<e? this.ca:this.cr)*(gr-e); this.env=e;
  return e;
};

/* Crossover Linkwitz-Riley 4.º orden con compensación de fase (m cortes -> m+1 bandas) */
function XOver(freqs,sr){this.sr=sr;this.m=freqs.length;this.f=freqs.slice();
  var m=this.m,ch,k,j;this.lp=[];this.hp=[];this.ap=[];
  for(ch=0;ch<2;ch++){this.lp[ch]=[];this.hp[ch]=[];this.ap[ch]=[];
    for(k=0;k<m;k++){this.lp[ch][k]=[new Bq(),new Bq()];this.hp[ch][k]=[new Bq(),new Bq()];this.ap[ch][k]=[];
      for(j=k+1;j<m;j++){this.ap[ch][k][j]=[[new Bq(),new Bq()],[new Bq(),new Bq()]];}}}
  this.upd(freqs);}
XOver.prototype.upd=function(freqs){this.f=freqs.slice();var sr=this.sr,m=this.m,ch,k,j,l=[],h=[];
  for(k=0;k<m;k++){l[k]=bqCoef('lp',freqs[k],0,0.7071,sr);h[k]=bqCoef('hp',freqs[k],0,0.7071,sr);}
  for(ch=0;ch<2;ch++)for(k=0;k<m;k++){this.lp[ch][k][0].set(l[k]);this.lp[ch][k][1].set(l[k]);this.hp[ch][k][0].set(h[k]);this.hp[ch][k][1].set(h[k]);
    for(j=k+1;j<m;j++){var a=this.ap[ch][k][j];a[0][0].set(l[j]);a[0][1].set(l[j]);a[1][0].set(h[j]);a[1][1].set(h[j]);}}};
/* in: Float32Array canal ch; out: array de m+1 Float32Array */
XOver.prototype.split=function(ch,x,n,out,tmp1,tmp2){var m=this.m,k,j,i;
  var rest=tmp1; rest.set(x.subarray(0,n));
  for(k=0;k<m;k++){var lo=out[k]; lo.set(rest.subarray(0,n)); this.lp[ch][k][0].run(lo,n);this.lp[ch][k][1].run(lo,n);
    this.hp[ch][k][0].run(rest,n);this.hp[ch][k][1].run(rest,n);}
  out[m].set(rest.subarray(0,n));
  for(k=0;k<m-1;k++){for(j=k+1;j<m;j++){var a=this.ap[ch][k][j],b=out[k];tmp2.set(b.subarray(0,n));
      a[0][0].run(b,n);a[0][1].run(b,n);a[1][0].run(tmp2,n);a[1][1].run(tmp2,n);for(i=0;i<n;i++)b[i]+=tmp2[i];}}
};

/* Saturadores */
var SAT=[
 function(x){return Math.tanh(x*0.9)+0.04*x*x*Math.tanh(x);},               /* 0 retro */
 function(x){return Math.tanh(x);},                                        /* 1 cinta */
 function(x){var y=x+0.35*x*x;return Math.tanh(y)-Math.tanh(0.35*0.0);},   /* 2 válvula (par) */
 function(x){return x/(1+Math.abs(x)*0.8)*1.2;},                           /* 3 cálido */
 function(x){var y=x+0.12*x*x;return y/(1+Math.abs(y));},                  /* 4 analógico */
 function(x){var a=Math.abs(x),a2=a*a;return x/Math.pow(1+a2*a2,0.25);},   /* 5 transistor */
 function(x){return x>1?1:(x<-1?-1:x);}                                    /* 6 digital */
];

function MasterDSP(sr){this.sr=sr||44100;this.maxN=0;this.mods={};this.latency=0;this.p=MasterDSP.defaults();this.meter={pk:[0,0],rms:[0,0],lufs:-70,gr:0,corr:0};
  this.kw=[[new Bq(),new Bq()],[new Bq(),new Bq()]];var s=bqCoef('hs',1681.97,3.9998,0.7072,this.sr),h=bqCoef('hp',38.1355,0,0.5003,this.sr);
  for(var c=0;c<2;c++){this.kw[c][0].set(s);this.kw[c][1].set(h);}
  this.kwBuf=[null,null];this.lbuf=new Float64Array(4);this.lpos=0;this.lacc=0;this.lcnt=0;this.blk=Math.round(this.sr*0.1);
  this.mAcc={pk:[0,0],ss:[0,0],lr:0,gr:0};
  this.setParams(this.p);}
MasterDSP.defaults=function(){return {bypass:0,inG:0,outG:0,eq:[],cp:null,dy:null,ex:null,tp:null,im:null,mx:null};};
MasterDSP.prototype.ensure=function(n){
  if(n<=this.maxN)return;this.maxN=n;var i,c;
  this.sc={t1:new Float32Array(n),t2:new Float32Array(n),t3:new Float32Array(n),bL:[],bR:[]};
  for(i=0;i<5;i++){this.sc.bL.push(new Float32Array(n));this.sc.bR.push(new Float32Array(n));}
  this.sc.k0=new Float32Array(n);this.sc.k1=new Float32Array(n);
};
MasterDSP.prototype.setParams=function(p){
  var sr=this.sr,m=this.mods,i,j,b;this.p=p;
  /* EQ */
  var eq=p.eq||[];m.eq=m.eq||[];
  while(m.eq.length>eq.length)m.eq.pop();
  for(i=0;i<eq.length;i++){var c=bqCoef(eq[i][0],eq[i][1],eq[i][2],eq[i][3],sr);
    if(!m.eq[i])m.eq[i]=[new Bq(),new Bq()];m.eq[i][0].set(c);m.eq[i][1].set(c);
    if(eq[i][0]==='hp'||eq[i][0]==='lp'){var c2=bqCoef(eq[i][0],eq[i][1],0,0.7071,sr);m.eq[i][0].set(c2);m.eq[i][1].set(c2);}}
  /* Compresor general */
  if(p.cp){m.cp=m.cp||{c:new Comp(sr),hp:[new Bq(),new Bq()],hpf:0};var q=p.cp;m.cp.c.set(q.th,q.ra,q.at,q.re,q.kn,0);
    var hc=bqCoef('hp',q.hp||60,0,0.7071,sr);m.cp.hp[0].set(hc);m.cp.hp[1].set(hc);m.cp.mk=db2l(q.mk||0);}
  else m.cp=null;
  /* multibanda: dinámica / exciter / imager */
  function mbSet(key,pp,mk){
    if(!pp){m[key]=null;return;}
    var x=(pp.x||[]).slice(0,Math.max(0,pp.n-1));
    if(!m[key]||m[key].xo.m!==x.length){m[key]={xo:new XOver(x,sr),st:null};if(mk)mk(m[key],pp);}
    else m[key].xo.upd(x);
    return m[key];
  }
  var d=mbSet('dy',p.dy,function(o,pp){o.cs=[];for(var k=0;k<pp.n;k++)o.cs.push(new Comp(sr));});
  if(d){for(i=0;i<p.dy.n;i++){b=p.dy.b[i]||{th:0,ra:1,at:20,re:150,g:0};d.cs[i].set(b.th,b.ra,b.at,b.re,6,0);}}
  var e=mbSet('ex',p.ex);
  var im=mbSet('im',p.im);
  /* Cinta */
  if(p.tp){var t=p.tp;m.tp=m.tp||{bump:[new Bq(),new Bq()],hf:[new Bq(),new Bq()],dc:[0,0,0,0],lp:[new Bq(),new Bq()]};
    var bc=bqCoef('pk',t.sp===2?100:65,t.hb*0.55,1.0,sr),hc2=bqCoef('hs',9000,(t.hf-3)*0.7,0.7,sr),lc=bqCoef('lp',t.sp===2?20000:16000,0,0.7071,sr);
    for(j=0;j<2;j++){m.tp.bump[j].set(bc);m.tp.hf[j].set(hc2);m.tp.lp[j].set(lc);}}
  else m.tp=null;
  /* Maximizer */
  if(p.mx){var mx=p.mx;var L=Math.max(8,Math.round(sr*0.003));
    if(!m.mx||m.mx.L!==L){m.mx={L:L,dl:[new Float32Array(L+1),new Float32Array(L+1)],wp:0,dq:new Int32Array(L+2),dv:new Float32Array(L+2),qh:0,qt:0,qn:0,idx:0,s:1,avg:new Float32Array(L),ap:0,asum:L*1.0,cpos:0,gr:0};
      for(i=0;i<L;i++)m.mx.avg[i]=1;}
    var mode=mx.mo||2,tau=[0.2,0.2,0.12,0.2,0.05][mode]*(1+0.6*(mx.ch/10)); /* s */
    m.mx.kr=1-Math.exp(-1/(tau*sr));m.mx.ceil=db2l(mx.c);m.mx.push=db2l(mx.g);m.mx.sat=Math.min(1,mx.ch/10)*0.5;
    this.latency=L;
  } else {m.mx=null;this.latency=0;}
  m.inG=db2l(p.inG||0);m.outG=db2l(p.outG||0);
};

/* Procesa n muestras (in-place sobre L y R que se copian de in a out) */
MasterDSP.prototype.process=function(iL,iR,oL,oR,n){
  this.ensure(n);var p=this.p,m=this.mods,i,j,k,c,sc=this.sc;
  if(oL!==iL)oL.set(iL.subarray(0,n));if(oR!==iR)oR.set(iR.subarray(0,n));
  if(p.bypass){this.measure(oL,oR,n,0);return;}
  var ch=[oL,oR];
  if(m.inG!==1){for(i=0;i<n;i++){oL[i]*=m.inG;oR[i]*=m.inG;}}
  /* EQ */
  for(k=0;k<m.eq.length;k++){m.eq[k][0].run(oL,n);m.eq[k][1].run(oR,n);}
  /* Compresor general */
  if(m.cp){var cc=m.cp,t1=sc.t1,t2=sc.t2;t1.set(oL.subarray(0,n));t2.set(oR.subarray(0,n));
    cc.hp[0].run(t1,n);cc.hp[1].run(t2,n);
    for(i=0;i<n;i++){var a=Math.abs(t1[i]),b=Math.abs(t2[i]);var g=cc.c.gain(a>b?a:b);var gl=db2l(g)*cc.mk;oL[i]*=gl;oR[i]*=gl;}}
  /* Dinámica multibanda */
  if(m.dy)this.mbDyn(oL,oR,n);
  if(m.ex)this.mbExc(oL,oR,n);
  if(m.tp)this.tape(oL,oR,n);
  if(m.im)this.mbImg(oL,oR,n);
  if(m.mx)this.maxi(oL,oR,n);
  if(m.outG!==1){for(i=0;i<n;i++){oL[i]*=m.outG;oR[i]*=m.outG;}}
  this.measure(oL,oR,n,1);
};
MasterDSP.prototype.mbDyn=function(L,R,n){var o=this.mods.dy,sc=this.sc,nb=this.p.dy.n,i,k,bl=sc.bL,br=sc.bR;
  if(nb===1){var b0=this.p.dy.b[0]||{g:0};var cs=o.cs[0];var mk=db2l(b0.g||0);
    for(i=0;i<n;i++){var a=Math.abs(L[i]),b=Math.abs(R[i]);var g=db2l(cs.gain(a>b?a:b))*mk;L[i]*=g;R[i]*=g;}return;}
  o.xo.split(0,L,n,bl,sc.t1,sc.t2);o.xo.split(1,R,n,br,sc.t1,sc.t2);
  for(i=0;i<n;i++){L[i]=0;R[i]=0;}
  for(k=0;k<nb;k++){var bb=this.p.dy.b[k]||{g:0},cs2=o.cs[k],mk2=db2l(bb.g||0),x=bl[k],y=br[k];
    for(i=0;i<n;i++){var a2=Math.abs(x[i]),b2=Math.abs(y[i]);var g2=db2l(cs2.gain(a2>b2?a2:b2))*mk2;L[i]+=x[i]*g2;R[i]+=y[i]*g2;}}
};
MasterDSP.prototype.exBand=function(x,n,b,st,ci){
  var amt=b.a,mix=b.x/100;if(amt<=0.001||mix<=0)return;
  var dr=1+amt*0.55,sat=SAT[b.m|0]||SAT[1],nrm=0.5/(sat(dr*0.5)||1),i,wet,dcz=st;
  for(i=0;i<n;i++){var s=x[i];wet=sat(s*dr)*nrm; /* quita CC */
    var y=wet-dcz[0]; dcz[0]+=0.0007*y; x[i]=s*(1-mix)+y*mix;}
};
MasterDSP.prototype.mbExc=function(L,R,n){var o=this.mods.ex,sc=this.sc,nb=this.p.ex.n,i,k,bl=sc.bL,br=sc.bR,pb=this.p.ex.b;
  if(!o.dcR){o.dcR=[];for(k=0;k<5;k++)o.dcR.push([0]);o.dcL=[];for(k=0;k<5;k++)o.dcL.push([0]);}
  if(nb===1){this.exBand(L,n,pb[0],o.dcL[0],0);this.exBand(R,n,pb[0],o.dcR[0],1);return;}
  o.xo.split(0,L,n,bl,sc.t1,sc.t2);o.xo.split(1,R,n,br,sc.t1,sc.t2);
  for(i=0;i<n;i++){L[i]=0;R[i]=0;}
  for(k=0;k<nb;k++){this.exBand(bl[k],n,pb[k]||{a:0,x:0,m:1},o.dcL[k],0);this.exBand(br[k],n,pb[k]||{a:0,x:0,m:1},o.dcR[k],1);
    for(i=0;i<n;i++){L[i]+=bl[k][i];R[i]+=br[k][i];}}
};
MasterDSP.prototype.tape=function(L,R,n){var t=this.p.tp,o=this.mods.tp,i,c,x,
  g=db2l(t.dr),b=t.bi*0.04,ev=t.ev*0.018,nrm=1/(Math.tanh(g*0.25)||1)*0.25;
  o.bump[0].run(L,n);o.bump[1].run(R,n);
  for(c=0;c<2;c++){var buf=c?R:L,z=o.dc,zi=c*2;
    for(i=0;i<n;i++){x=buf[i];var y=Math.tanh(g*x+b)-Math.tanh(b);y+=ev*(x*x*g);y*=nrm; /* DC out */
      var d=y-z[zi];z[zi]+=0.0006*d;buf[i]=d;}}
  o.hf[0].run(L,n);o.hf[1].run(R,n);o.lp[0].run(L,n);o.lp[1].run(R,n);
};
MasterDSP.prototype.mbImg=function(L,R,n){var o=this.mods.im,sc=this.sc,nb=this.p.im.n,w=this.p.im.w,i,k,bl=sc.bL,br=sc.bR;
  if(nb===1){var f=1+(w[0]||0)/100;for(i=0;i<n;i++){var mid=(L[i]+R[i])*0.5,sd=(L[i]-R[i])*0.5*f;L[i]=mid+sd;R[i]=mid-sd;}return;}
  o.xo.split(0,L,n,bl,sc.t1,sc.t2);o.xo.split(1,R,n,br,sc.t1,sc.t2);
  for(i=0;i<n;i++){L[i]=0;R[i]=0;}
  for(k=0;k<nb;k++){var f2=1+(w[k]||0)/100,x=bl[k],y=br[k];
    for(i=0;i<n;i++){var mid2=(x[i]+y[i])*0.5,sd2=(x[i]-y[i])*0.5*f2;L[i]+=mid2+sd2;R[i]+=mid2-sd2;}}
};
/* Maximizer: limitador con anticipación (mínimo móvil + media móvil) */
MasterDSP.prototype.maxi=function(oL,oR,n){var o=this.mods.mx,L=o.L,i,dl0=o.dl[0],dl1=o.dl[1],wp=o.wp,push=o.push,ce=o.ceil,sat=o.sat,s=o.s,kr=o.kr,
  dq=o.dq,dv=o.dv,qh=o.qh,qt=o.qt,qn=o.qn,idx=o.idx,avg=o.avg,ap=o.ap,asum=o.asum,mingr=1,len=L+1,Q=L+2;
  for(i=0;i<n;i++){
    var xl=oL[i]*push,xr=oR[i]*push;
    if(sat>0){xl=xl*(1-sat)+Math.tanh(xl*1.2)/1.2*sat*1.0;xr=xr*(1-sat)+Math.tanh(xr*1.2)/1.2*sat*1.0;}
    var pk=Math.abs(xl);var pr=Math.abs(xr);if(pr>pk)pk=pr;
    var r=pk>ce?ce/pk:1;
    /* mínimo móvil sobre las últimas L+1 muestras */
    while(qn>0&&dv[(qt+Q-1)%Q]>=r){qt=(qt+Q-1)%Q;qn--;}
    dq[qt]=idx;dv[qt]=r;qt=(qt+1)%Q;qn++;
    while(qn>0&&dq[qh]<=idx-len){qh=(qh+1)%Q;qn--;}
    var mn=dv[qh];idx++;
    /* release */
    var ns=s+(1-s)*kr; s=mn<ns?mn:ns;
    asum+=s-avg[ap];avg[ap]=s;ap=(ap+1)%L;
    var g=asum/L;if(g<mingr)mingr=g;
    /* audio retrasado L muestras */
    dl0[wp]=xl;dl1[wp]=xr;wp=(wp+1)%len;var yl=dl0[wp],yr=dl1[wp];
    var ol=yl*g,orr=yr*g; if(ol>ce)ol=ce;else if(ol<-ce)ol=-ce; if(orr>ce)orr=ce;else if(orr<-ce)orr=-ce;
    oL[i]=ol;oR[i]=orr;}
  o.wp=wp;o.s=s;o.qh=qh;o.qt=qt;o.qn=qn;o.idx=idx;o.ap=ap;o.asum=asum;
  var gr=l2db(mingr);this.mAcc.gr=Math.min(this.mAcc.gr,gr);
};
MasterDSP.prototype.measure=function(L,R,n,post){
  var a=this.mAcc,i,c;
  for(i=0;i<n;i++){var l=L[i],r=R[i],al=l<0?-l:l,ar=r<0?-r:r;if(al>a.pk[0])a.pk[0]=al;if(ar>a.pk[1])a.pk[1]=ar;a.ss[0]+=l*l;a.ss[1]+=r*r;a.lr+=l*r;
    var kl=l,kr=r;for(c=0;c<2;c++){var v=c?kr:kl;v=this.kwf(this.kw[c][0],v);v=this.kwf(this.kw[c][1],v);if(c)kr=v;else kl=v;}
    this.lacc+=kl*kl+kr*kr;this.lcnt++;
    if(this.lcnt>=this.blk){this.lbuf[this.lpos]=this.lacc/this.lcnt;this.lpos=(this.lpos+1)%4;this.lacc=0;this.lcnt=0;
      var ms=(this.lbuf[0]+this.lbuf[1]+this.lbuf[2]+this.lbuf[3])/4;this.meter.lufs=ms>1e-10?-0.691+10*Math.log10(ms):-70;}}
  this.mN=(this.mN||0)+n;
};
MasterDSP.prototype.kwf=function(b,x){var y=b.b0*x+b.z1;b.z1=b.b1*x-b.a1*y+b.z2;b.z2=b.b2*x-b.a2*y;return y;};
MasterDSP.prototype.takeMeter=function(){var a=this.mAcc,N=Math.max(1,this.mN||1),mt=this.meter;
  mt.pk=[a.pk[0],a.pk[1]];mt.rms=[Math.sqrt(a.ss[0]/N),Math.sqrt(a.ss[1]/N)];
  var d=Math.sqrt(a.ss[0]*a.ss[1]);mt.corr=d>1e-12?a.lr/d:0;mt.gr=a.gr;
  a.pk=[0,0];a.ss=[0,0];a.lr=0;a.gr=0;this.mN=0;return mt;};
MasterDSP.prototype.reset=function(){this.mods={};this.setParams(this.p);};

/* Worklet */
if(typeof registerProcessor==='function'){
  registerProcessor('master-fx',class extends AudioWorkletProcessor{
    constructor(){super();this.d=new MasterDSP(sampleRate);this.t=0;
      this.port.onmessage=(e)=>{var m=e.data;if(m.p){this.d.setParams(m.p);}if(m.reset)this.d.reset();};}
    process(inputs,outputs){var i=inputs[0],o=outputs[0];
      if(!o||!o[0])return true;
      if(!i||!i[0]){for(var c=0;c<o.length;c++)o[c].fill(0);}
      else{var iL=i[0],iR=i[1]||i[0];var oL=o[0],oR=o[1]||o[0];this.d.process(iL,iR,oL,oR,oL.length);}
      this.t+=o[0].length;
      if(this.t>=sampleRate*0.05){this.t=0;var mt=this.d.takeMeter();this.port.postMessage({m:{pk:mt.pk,rms:mt.rms,lufs:mt.lufs,gr:mt.gr,corr:mt.corr}});}
      return true;}
  });
}
if (typeof window !== "undefined") window.MasterDSP = MasterDSP;
