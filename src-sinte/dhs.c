/* DarkHead: sinte en tiempo real (dhsynth.c llevado a WebAssembly, con polifonía, ligado y chorus de cuerdas).
 * Mismos parámetros y en el mismo orden que PN en build.py. Interno a 2x con diezmado de media banda. Sin bibliotecas. */
#define EXPORT(n) __attribute__((export_name(#n)))
#define NV 16
#define MB 128
#define PI 3.14159265358979f
typedef float F;
enum { O1W,O1PW,O1L,O1OCT,O2W,O2PW,O2L,O2ST,O2C,SUB,SUB2,NOI,PWMR,PWMD,FT,CUT,RES,FENV,KT,FVEL,HPF,FA,FD,FS_,FR,AA,AD,AS,AR,AVEL,PRE,SAT,POST,GAIN,FM,FMR,FMI,FMIS,FMD,FMFB,FMMIX,CHO,DRIFT,CLICK,MONO,GLIDE,VIB,VIBR,CUTM,NP };
static F P[NP]; static F SR=48000, FS=96000;
static F ff(F x){ int i=(int)x; return x<i?i-1:i; }
static F xexp2(F x){ if(x<-60)return 0; if(x>30)x=30; F i=ff(x),f=x-i; F p=1+f*(0.6931472f+f*(0.2402265f+f*(0.0555041f+f*(0.0096181f+f*0.0013333f)))); union{int i;F f;}u; u.i=((int)i+127)<<23; return p*u.f; }
static F xexp(F x){ return xexp2(x*1.4426950f); }
static F xlog2(F x){ union{F f;int i;}u={x}; int e=((u.i>>23)&255)-127; u.i=(u.i&0x7FFFFF)|0x3F800000; F m=u.f; F t=(m-1.41421356f)/(m+1.41421356f),t2=t*t; return e+0.5f+t*(2.8853900f+t2*(0.9617967f+t2*(0.5770780f+t2*0.41219858f))); }
static F xsin1(F p){ p-=ff(p); F x=p<0.5f?p:p-1; /* -0.5..0.5 vueltas */ if(x>0.25f)x=0.5f-x; else if(x<-0.25f)x=-0.5f-x; F y=x*2*PI,y2=y*y; return y*(1-y2*(0.16666667f-y2*(0.0083333310f-y2*(0.00019840874f-y2*0.0000027525562f)))); }
static F xtanh(F x){ if(x>4.97f)return 1; if(x<-4.97f)return -1; F a=x*x; return x*(135135+a*(17325+a*(378+a)))/(135135+a*(62370+a*(3150+a*28))); }
static F xtan(F x){ F s=xsin1(x/(2*PI)),c=xsin1(x/(2*PI)+0.25f); return s/c; }
static unsigned rs=12345; static F rnd(void){ rs=rs*1664525u+1013904223u; return (F)(rs>>8)/8388608.0f-1; }
typedef struct { int on,gate,idx,note; F vel,f0,ft,age,p1,p2,ps,ps2,mph,cph,fbm,dph,fe,ae; int fs,as; F k1,k2,k3,l0,l1,l2,l3,i1,i2,h1,fmix; F fc,g,d1,d2,pw,ie; } V;
static V v[NV]; static F outL[MB],outR[MB]; static F hb[2][64]; static int hbi; static F dl[8192]; static int dw; static F lf1,lf2,lp1,lp2,lp3; static F tt; static F CO[32];
static int NC=0;
static void fir(void){ /* media banda de 63 coeficientes (sinc-Blackman) */
  int M=63,h=31; F s=0; NC=0; for(int i=0;i<M;i++){ int m=i-h; F w=0.42f-0.5f*xsin1((F)i/(M-1)+0.25f)+0.08f*xsin1(2*(F)i/(M-1)+0.25f); if(m==0||!(m&1))continue; F x=xsin1(m*0.25f)/(PI*m); if(m>0){CO[(m-1)/2]=x*w; s+=2*x*w;} } F k=0.5f/s; for(int i=0;i<16;i++)CO[i]*=k; }
EXPORT(init) void init(F sr){ SR=sr; FS=sr*2; fir(); for(int i=0;i<NV;i++)v[i].on=0; for(int i=0;i<8192;i++)dl[i]=0; for(int i=0;i<64;i++)hb[0][i]=0; dw=hbi=0; lf1=lf2=lp1=lp2=lp3=0; P[CUTM]=1; }
EXPORT(set) void set(int i,F x){ if(i>=0&&i<NP)P[i]=x; }
EXPORT(get) F get(int i){ return P[i]; }
EXPORT(np) int np(void){ return NP; }
static F nf(int n){ return 440*xexp2((n-69)/12.0f+P[O1OCT]); }
EXPORT(on) void on(int note,F vel,int idx){
  V*b=0; int leg=0;
  if(P[MONO]>0){ b=&v[0]; leg=b->on&&b->gate; for(int i=1;i<NV;i++)v[i].gate=0; }
  else { F old=-1; for(int i=0;i<NV;i++) if(!v[i].on){b=&v[i];break;} if(!b) for(int i=0;i<NV;i++){ F a=v[i].age+(v[i].gate?0:1000); if(a>old){old=a;b=&v[i];} } }
  F f=nf(note); if(!(leg&&P[MONO]>0)){ F ae=b->on?b->ae:0; int was=b->on; if(!was){ b->k1=b->k2=b->k3=b->l0=b->l1=b->l2=b->l3=b->i1=b->i2=b->h1=0; b->p1=0;b->p2=0.37f;b->ps=b->ps2=b->mph=b->cph=b->fbm=0; } b->fe=0;b->fs=0;b->ae=ae;b->as=0;b->age=0;b->f0=f; b->dph=rnd(); b->fmix=1; }
  else if(P[GLIDE]<=0) b->f0=f;
  b->ft=f; b->on=1; b->gate=1; b->idx=idx; b->note=note; b->vel=vel; }
EXPORT(off) void off(int idx){ for(int i=0;i<NV;i++) if(v[i].on&&v[i].idx==idx) v[i].gate=0; }
EXPORT(allOff) void allOff(int hard){ for(int i=0;i<NV;i++){ v[i].gate=0; if(hard)v[i].on=0; } }
EXPORT(sounding) int sounding(void){ int n=0; for(int i=0;i<NV;i++)n+=v[i].on; return n; }
EXPORT(bufL) F* bufL(void){ return outL; }
EXPORT(bufR) F* bufR(void){ return outR; }
static F pb(F t,F d){ if(t<d){t/=d;return t+t-t*t-1;} if(t>1-d){t=(t-1)/d;return t*t+t+t+1;} return 0; }
static inline F osc(int w,F ph,F d,F pw){ if(w==0)return 2*ph-1-pb(ph,d); if(w==1){ F s=ph<pw?1:-1; s+=pb(ph,d); F t=ph+1-pw; if(t>=1)t-=1; return s-pb(t,d);} if(w==2)return ph<0.5f?4*ph-1:3-4*ph; return xsin1(ph); }
static inline F lpf(F*z,F x,F G){ F a=(x-*z)*G,y=a+*z; *z=y+a; return y; }
static F rate(F t,F div){ return 1-xexp(-1/(FS*(t/div+1e-6f))); }
#define CTL 16
EXPORT(process) void process(int n){
  static F x2[MB*2]; int N=n*2; for(int i=0;i<N;i++)x2[i]=0;
  int ft=(int)P[FT],w1=(int)P[O1W],w2=(int)P[O2W],cho=(int)P[CHO]; F kfa=rate(P[FA],3),kfd=rate(P[FD],4),kfr=rate(P[FR],4),kaa=rate(P[AA],3),kad=rate(P[AD],4),kar=rate(P[AR],4);
  F hg=xtan(PI*P[HPF]/FS),hG=hg/(1+hg), o2=xexp2((P[O2ST]+P[O2C]/100)/12), kg=P[GLIDE]>0?1-xexp(-CTL/(FS*P[GLIDE]*0.35f)):1, postn=P[POST]>0?1/xtanh(1+P[POST]):1, res=P[RES], ampb=1-P[AVEL];
  F K=0.01f+1.95f*res, sat=P[SAT], satn=sat>0?1/sat:1, hon=P[HPF]>21;
  for(int q=0;q<NV;q++){ V*a=&v[q]; if(!a->on)continue; F av0=ampb+P[AVEL]*a->vel, fv=P[FVEL]*(a->vel-0.75f);
    for(int i=0;i<N;i++){
      if(!(i%CTL)){ a->f0+=(a->ft-a->f0)*kg; F dr=P[DRIFT]*xsin1(0.3f*a->age+a->dph)+(P[VIB]>0?P[VIB]*xsin1(P[VIBR]*a->age)*(a->age>0.25f?1:a->age*4):0); F f=a->f0*xexp2(dr/1200); a->d1=f/FS; a->d2=f*o2/FS; if(a->d1>0.45f)a->d1=0.45f; if(a->d2>0.45f)a->d2=0.45f;
        a->pw=P[O1PW]+P[PWMD]*0.45f*xsin1(P[PWMR]*tt); if(a->pw<0.05f)a->pw=0.05f; if(a->pw>0.95f)a->pw=0.95f;
        F fc=P[CUT]*P[CUTM]*xexp2(P[KT]*xlog2(a->f0/110)+P[FENV]*a->fe+fv); if(fc<20)fc=20; if(fc>FS*0.42f)fc=FS*0.42f; a->fc=fc;
        if(ft==0)a->g=1-xexp(-2*PI*fc/FS); else a->g=xtan(PI*fc/FS);
        if(P[FM]>0)a->ie=P[FMIS]+(P[FMI]-P[FMIS])*xexp(-a->age/P[FMD]); }
      F x=0;
      if(P[FM]>0){ F m=xsin1(a->mph+P[FMFB]*a->fbm/(2*PI)); a->fbm=m; a->mph+=a->d1*P[FMR]; if(a->mph>=1)a->mph-=(int)a->mph; x+=P[FMMIX]*xsin1(a->cph+a->ie*m/(2*PI)); a->cph+=a->d1; if(a->cph>=1)a->cph-=1; }
      if(P[O1L]>0)x+=P[O1L]*osc(w1,a->p1,a->d1,a->pw); a->p1+=a->d1; if(a->p1>=1)a->p1-=1;
      if(P[O2L]>0)x+=P[O2L]*osc(w2,a->p2,a->d2,P[O2PW]); a->p2+=a->d2; if(a->p2>=1)a->p2-=1;
      if(P[SUB]>0){ F s=a->ps<0.5f?1:-1; F d=a->d1*0.5f; s+=pb(a->ps,d); F t=a->ps+0.5f; if(t>=1)t-=1; s-=pb(t,d); x+=P[SUB]*s; } a->ps+=a->d1*0.5f; if(a->ps>=1)a->ps-=1;
      if(P[SUB2]>0)x+=P[SUB2]*xsin1(a->ps2); a->ps2+=a->d1*0.25f; if(a->ps2>=1)a->ps2-=1;
      if(P[NOI]>0)x+=P[NOI]*rnd(); if(P[CLICK]>0&&a->age<0.004f)x+=P[CLICK]*(1-a->age*250)*rnd();
      x*=P[PRE];
      if(a->gate){ if(!a->fs){ a->fe+=(1.2f-a->fe)*kfa; if(a->fe>=1){a->fe=1;a->fs=1;} } else a->fe+=(P[FS_]-a->fe)*kfd; if(!a->as){ a->ae+=(1.2f-a->ae)*kaa; if(a->ae>=1){a->ae=1;a->as=1;} } else a->ae+=(P[AS]-a->ae)*kad; } else { a->fe-=a->fe*kfr; a->ae-=a->ae*kar; }
      F y;
      if(ft==0){ F k=4*res,in=xtanh(x*0.5f-k*(a->l3-0.25f*x*res)),g=a->g; F t0,t1,t2,t3; a->l0+=g*(in-xtanh(a->l0)); t0=xtanh(a->l0); a->l1+=g*(t0-xtanh(a->l1)); t1=xtanh(a->l1); a->l2+=g*(t1-xtanh(a->l2)); t2=xtanh(a->l2); a->l3+=g*(t2-xtanh(a->l3)); (void)t3; y=a->l3*(1+res*0.8f)*2; }
      else if(ft==1){ F g=a->g,G=g/(1+g),b2=(K-K*G)/(1+g),bh=-1/(1+g),a0=1/(1-K*G+K*G*G); F y1=lpf(&a->k1,x,G),S=a->k3*bh+a->k2*b2,u=a0*(y1+S); u=xtanh(sat*u)*satn; y=K*lpf(&a->k2,u,G); lpf(&a->k3,y,G); y/=K; }
      else { F g=a->g,k=2-2*res*0.98f,a1=1/(1+g*(g+k)),a2=g*a1,a3=g*a2,v3=x-a->i2,v1=a1*a->i1+a2*v3,vv=a->i2+a2*a->i1+a3*v3; a->i1=2*v1-a->i1; a->i2=2*vv-a->i2; y=vv; }
      if(hon)y-=lpf(&a->h1,y,hG); y*=a->ae*av0; if(P[POST]>0)y=xtanh(y*(1+P[POST]))*postn; x2[i]+=y; a->age+=1/FS;
    }
    if(!a->gate&&a->ae<2e-4f)a->on=0; if(!(a->ae>=0&&a->ae<2)){a->on=0;} if(!(a->l3<50&&a->l3>-50)||!(a->i2<1e4f&&a->i2>-1e4f)||!(a->k2<1e4f&&a->k2>-1e4f))a->on=0;
  }
  tt+=n/SR; if(tt>4096)tt-=4096;
  F g=P[GAIN];
  for(int i=0;i<n;i++){ F*h=hb[0]; h[hbi]=x2[2*i]; hbi=(hbi+1)&63; h[hbi]=x2[2*i+1]; int c=hbi; hbi=(hbi+1)&63; /* centro 31 muestras atrás */ F s=0.5f*h[(c-31)&63]; for(int k=0;k<16;k++)s+=CO[k]*(h[(c-31-(2*k+1))&63]+h[(c-31+(2*k+1))&63]); s*=g;
    if(!cho){ outL[i]=outR[i]=s; continue; }
    dl[dw]=s; F D[3]; F L,R;
    if(cho<3){ F r=cho==1?0.513f:0.863f; lf1+=r/SR; if(lf1>=1)lf1-=1; F tr=lf1<0.5f?4*lf1-1:3-4*lf1; for(int k=0;k<2;k++){ F d=(0.0035f+(k?-1:1)*0.00185f*tr)*SR; int id=(int)d; F fr=d-id; D[k]=dl[(dw-id)&8191]*(1-fr)+dl[(dw-id-1)&8191]*fr; } F kk=0.35f*44100/SR; lp1+=kk*(D[0]-lp1); lp2+=kk*(D[1]-lp2); L=s*0.75f+lp1*0.6f; R=s*0.75f+lp2*0.6f; }
    else { /* conjunto de cuerdas: tres líneas con dos osciladores, a 120 grados */ lf1+=0.6f/SR; lf2+=6.0f/SR; if(lf1>=1)lf1-=1; if(lf2>=1)lf2-=1; for(int k=0;k<3;k++){ F m=0.0022f*xsin1(lf1+k/3.0f)+0.00035f*xsin1(lf2+k/3.0f); F d=(0.0068f+m)*SR; int id=(int)d; F fr=d-id; D[k]=dl[(dw-id)&8191]*(1-fr)+dl[(dw-id-1)&8191]*fr; } F kk=0.6f*44100/SR; if(kk>1)kk=1; lp1+=kk*(D[0]-lp1); lp2+=kk*(D[1]-lp2); lp3+=kk*(D[2]-lp3); L=lp1*0.75f+lp2*0.5f; R=lp3*0.75f+lp2*0.5f; }
    dw=(dw+1)&8191; outL[i]=L; outR[i]=R; }
}
