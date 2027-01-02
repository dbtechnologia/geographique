/* Globo do Clima — motor gráfico próprio em WebGL2.
   Poucas chamadas de desenho por quadro: toda animação (vento, correntes, rotas, pulsos, focos,
   auroras, nuvens) roda na placa de vídeo; o processador só envia dados quando eles mudam.
   Dois modos: "leve" (texturas 2K, menos linhas, até 30 q/s em repouso) e "completo" (4K, relevo,
   sombra das nuvens, mais linhas). Os dois ajustam a resolução sozinhos para manter a fluidez. */
'use strict';
const Motor=(()=>{
const RAD=Math.PI/180;
const dir=(lat,lng,r=1)=>{const a=lat*RAD,b=lng*RAD,c=Math.cos(a)*r;return[c*Math.sin(b),Math.sin(a)*r,c*Math.cos(b)]};
const limita=(v,a,b)=>v<a?a:v>b?b:v;
const dLng=(a,b)=>((b-a+540)%360+360)%360-180;
/* cor '#rrggbb' ou 'rgba(r,g,b,a)' -> [r,g,b,a] 0..255 */
const memoCor=new Map();
function cor(c){let v=memoCor.get(c);if(v)return v;
  if(c[0]==='#')v=[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255];
  else{const m=c.match(/[\d.]+/g).map(Number);v=[m[0],m[1],m[2],Math.round((m[3]??1)*255)]}
  if(memoCor.size<4000)memoCor.set(c,v);return v}

/* ---------- sombreadores ---------- */
const COMUM=`#version 300 es
precision highp float;precision highp int;
uniform vec3 uCam,uDir,uDx,uDy;uniform vec4 uProj;uniform vec2 uTela;uniform float uT,uPx;
vec4 proj(vec3 p){vec3 d=p-uCam;float z=-dot(d,uDir);return vec4(dot(d,uDx)*uProj.x+uProj.z*z,dot(d,uDy)*uProj.y+uProj.w*z,0.,z);}
/* 1 se o ponto é visto pela câmera, 0 se está atrás da Terra; borda suave */
float vis(vec3 p){vec3 d=p-uCam;float t=-dot(uCam,d)/dot(d,d);if(t>=1.)return 1.;return smoothstep(.975,1.,length(uCam+d*t));}
`;
const V_ESF=COMUM+`layout(location=0) in vec2 uv;out vec2 vUv;out vec3 vP;uniform float uR;
void main(){float la=(.5-uv.y)*3.14159265,lo=(uv.x-.5)*6.2831853;vP=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo));vUv=uv;gl_Position=proj(vP*uR);}`;
const F_TERRA=COMUM+`in vec2 vUv;in vec3 vP;out vec4 o;
uniform sampler2D uDia,uMapa,uNuv,uCamada;uniform vec3 uSol;uniform float uCompleto,uTemMapa,uTemNuv,uGiro,uNuvens;
float ruido(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec3 n=normalize(vP),v=normalize(uCam-n);float cl=max(.08,sqrt(1.-n.y*n.y));
  vec3 leste=vec3(n.z,0.,-n.x)/max(cl,.0001),norte=cross(n,leste);
  vec2 sT=vec2(dot(uSol,leste)/(6.2831853*cl),-dot(uSol,norte)/3.14159265); /* rumo do Sol na textura */
  float sd=dot(n,uSol);
  vec3 base=texture(uDia,vUv).rgb;vec3 mp=mix(vec3(0.),texture(uMapa,vUv).rgb,uTemMapa);
  float agua=mp.r;
  if(uTemMapa>.5&&sd>-.15){float h=mp.g-texture(uMapa,vUv+sT*.0016).g;base*=1.+clamp(h*(uCompleto>.5?5.5:4.),-.55,.6)*(1.-agua);}
  base=mix(base,base*vec3(.72,.92,1.08)+vec3(.0,.012,.03),agua);
  float dia=smoothstep(-.12,.22,sd);
  float ocaso=smoothstep(-.14,.02,sd)*(1.-smoothstep(.02,.34,sd));
  vec3 luz=mix(vec3(1.),vec3(1.18,.80,.56),ocaso);
  vec3 c=base*(.10+1.18*smoothstep(-.05,.75,sd))*luz*dia;
  /* reflexo do Sol na água: brilho contido, com ondulação */
  if(uTemMapa>.5&&agua>.2&&sd>0.){vec3 nn=n;
    if(uCompleto>.5){vec2 q=vUv*vec2(900.,450.);float am=.016*clamp(1.4-max(fwidth(q.x),fwidth(q.y))*5.,0.,1.);nn=normalize(n+am*(leste*sin(q.x*3.1+q.y*1.7+uT*1.3)+norte*sin(q.y*3.7-q.x*1.3+uT*1.1)));}
    float e=max(0.,dot(nn,normalize(uSol+v)));c+=vec3(1.,.90,.74)*agua*(pow(e,90.)*.34+pow(e,14.)*.075)*luz;}
  /* camada de dados (campo contínuo e países com alerta) */
  vec4 cam=texture(uCamada,vUv);c=mix(c,cam.rgb*(.42+.58*dia),cam.a);
  /* noite: solo azulado e luzes das cidades */
  float noite=1.-dia;
  c+=noite*(base*vec3(.075,.105,.185)+vec3(.003,.006,.016));
  float lz=mp.b;vec3 lc=mix(vec3(1.,.62,.28),vec3(1.,.90,.70),lz)*pow(lz,1.25)*1.75;
  /* nuvens no mesmo passe, com sombra no modo completo */
  if(uTemNuv>.5&&uNuvens>0.){vec2 u=vUv+vec2(uGiro,0.);float nb=smoothstep(.06,.85,texture(uNuv,u).r)*uNuvens;
    if(uCompleto>.5&&sd>-.1){float s=smoothstep(.1,.9,texture(uNuv,u+sT*.0024).r)*uNuvens;c*=1.-.42*s*dia*(1.-nb);}
    c=mix(c,vec3(.93,.96,1.)*(.05+1.05*smoothstep(-.10,.55,sd))*luz*dia+noite*vec3(.010,.014,.026),nb*.86);lc*=1.-nb*.75;}
  c+=lc*smoothstep(.10,-.16,sd);
  /* atmosfera sobre o disco */
  float f=1.-max(0.,dot(n,v));float bor=pow(f,3.2);
  c+=mix(vec3(.20,.46,1.),vec3(1.,.50,.24),ocaso*.75)*bor*(.05+.70*smoothstep(-.22,.35,sd));
  c+=(ruido(gl_FragCoord.xy)-.5)/255.;
  o=vec4(c,1.);}`;
/* halo: distância mínima entre o raio de visão e o centro da Terra */
const V_HALO=COMUM+`layout(location=0) in vec2 q;out vec2 vN;uniform vec4 uCaixa;void main(){vN=uCaixa.xy+q*uCaixa.zw;gl_Position=vec4(vN,0.,1.);}`;
const F_HALO=COMUM+`in vec2 vN;out vec4 o;uniform vec3 uSol;
float ruido(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec3 r=normalize(uDx*((vN.x-uProj.z)/uProj.x)+uDy*((vN.y-uProj.w)/uProj.y)-uDir);
  float t=-dot(uCam,r);vec3 p=uCam+r*t;float b=length(p);if(b<.985||t<0.)discard;
  float h=max(0.,b-1.);vec3 n=p/b;float sd=dot(n,uSol);float d=smoothstep(-.35,.45,sd);
  float g=exp(-h*26.)*.78+exp(-h*9.)*.24;float oc=smoothstep(-.3,.0,sd)*(1.-smoothstep(.0,.35,sd));
  vec3 c=mix(vec3(.24,.52,1.),vec3(1.,.52,.28),oc*.55*exp(-h*22.))*g*(.05+.95*d);
  c*=smoothstep(.25,.12,h);c+=(ruido(gl_FragCoord.xy)-.5)/255.;o=vec4(max(c,0.),0.);}`;
/* estrelas reais, planetas, Sol e Lua na abóbada (direções) */
const V_CEU=COMUM+`layout(location=0) in vec3 p;layout(location=1) in vec4 cor;layout(location=2) in vec2 tam;out vec4 vC;flat out float vTipo;uniform float uSid;
void main(){float s=sin(uSid),c=cos(uSid);vec3 d=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);float z=-dot(d,uDir);
  if(z<.02){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=0.;return;}
  gl_Position=vec4(dot(d,uDx)*uProj.x+uProj.z*z,dot(d,uDy)*uProj.y+uProj.w*z,0.,z);
  float cint=tam.y>.5?1.:(.82+.18*sin(uT*(1.+fract(p.x*91.)*2.)+p.y*300.));vC=vec4(cor.rgb*cor.a*cint,1.);vTipo=tam.y;gl_PointSize=tam.x*uPx;}`;
const F_CEU=`#version 300 es
precision highp float;in vec4 vC;flat in float vTipo;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;
  float a=vTipo>1.5?(smoothstep(.13,.10,r)*1.2+exp(-r*7.)*.75+exp(-r*2.6)*.16)*smoothstep(1.,.6,r):vTipo>.5?smoothstep(1.,.35,r):exp(-r*r*4.5)*smoothstep(1.,.7,r);
  o=vec4(vC.rgb*a,0.);}`;
/* fitas: todas as linhas do globo */
const V_FITA=COMUM+`layout(location=0) in vec2 q;layout(location=1) in vec3 a;layout(location=2) in vec3 b;layout(location=3) in vec2 t;
layout(location=4) in vec4 ca;layout(location=5) in vec4 cb;layout(location=6) in vec4 par;
out vec4 vC;out float vL,vS;flat out vec4 vPar;
void main(){vec4 A=proj(a),B=proj(b);float va=vis(a),vb=vis(b);
  if(A.w<.004||B.w<.004||va+vb<=0.){gl_Position=vec4(2.,2.,0.,1.);return;}
  vec2 m=uTela*.5,sa=A.xy/A.w*m,sb=B.xy/B.w*m,d=sb-sa;float l=length(d);d=l>.0001?d/l:vec2(1.,0.);
  float w=par.x*uPx*.5+1.;vec2 s=mix(sa,sb,q.x)+vec2(-d.y,d.x)*q.y*w;
  vC=mix(ca,cb,q.x);vC.a*=mix(va,vb,q.x);vL=mix(t.x,t.y,q.x);vS=q.y*w;vPar=par;gl_Position=vec4(s/m,0.,1.);}`;
const F_FITA=`#version 300 es
precision highp float;in vec4 vC;in float vL,vS;flat in vec4 vPar;uniform float uT,uPx,uGanho;out vec4 o;
void main(){float w=vPar.x*uPx*.5;float a=clamp(w+.5-abs(vS),0.,1.);float k=1.;
  if(vPar.w>1.5){float f=fract(vL-uT*vPar.z+vPar.y);k=.34+.95*smoothstep(.45,.96,f)*(1.-smoothstep(.96,1.,f));}
  else if(vPar.w>.5){float cauda=.55;float h=fract(uT*vPar.z+vPar.y)*(1.+cauda);float d=(h-vL)/cauda;k=d>0.&&d<1.?pow(1.-d,1.7):0.;k*=smoothstep(0.,.12,vL)*smoothstep(1.,.82,vL);
    a*=smoothstep(w*(.35+.65*(1.-clamp(d,0.,1.)))+.8,w*(.35+.65*(1.-clamp(d,0.,1.)))-.4,abs(vS));}
  a*=k*vC.a*uGanho;if(a<.004)discard;o=vec4(vC.rgb*a,a);}`;
/* pontos: Estados, focos de calor, rios, passagens */
const V_PTO=COMUM+`layout(location=0) in vec3 p;layout(location=1) in vec4 cor;layout(location=2) in vec3 par;out vec4 vC;flat out float vTipo,vTam;uniform float uZoom;
void main(){vec4 P=proj(p);float v=vis(p);if(P.w<.004||v<=0.){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=0.;return;}
  gl_Position=P;float s=par.x*uZoom*uPx;if(par.y>.5&&par.y<1.5)s*=1.+.16*sin(uT*(3.+par.z*3.)+par.z*40.);
  vC=cor;vC.a*=v;if(par.y>.5&&par.y<1.5)vC.a*=.80+.20*sin(uT*(5.+par.z*4.)+par.z*80.);vTipo=par.y;vTam=s;gl_PointSize=max(s,1.5);}`;
const F_PTO=`#version 300 es
precision highp float;in vec4 vC;flat in float vTipo,vTam;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),e=2./max(vTam,2.);
  if(vTipo<.5){float a=smoothstep(1.,1.-e*1.4,r);float b=smoothstep(.70,.70-e*1.6,r);vec3 c=mix(vec3(.01,.02,.05),vC.rgb*(1.06-.18*r),b);a*=vC.a*mix(.62,1.,b);o=vec4(c*a,a);}
  else if(vTipo<1.5){float g=exp(-r*r*5.)*vC.a*smoothstep(1.,.7,r),n=exp(-r*r*30.)*vC.a;vec3 c=vC.rgb*g+vec3(1.,.9,.65)*n*.8;o=vec4(c,g*.35);}
  else{float d=abs(p.x)+abs(p.y);float a=smoothstep(1.,1.-e*1.4,d),b=smoothstep(.70,.70-e*1.6,d);vec3 c=mix(vec3(.01,.03,.07),vC.rgb,b);a*=vC.a;o=vec4(c*a,a);}}`;
/* marcadores de evento: disco, glifo e pulso */
const V_MRC=COMUM+`layout(location=0) in vec3 p;layout(location=1) in vec4 cor;layout(location=2) in vec4 par;out vec4 vC;flat out vec4 vPar;
void main(){vec4 P=proj(p);float v=vis(p);if(P.w<.004||v*cor.a<=.003){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=0.;return;}
  gl_Position=P;vC=cor;vC.a*=v;vPar=par;gl_PointSize=par.x*uPx*2.4;}`;
const F_MRC=`#version 300 es
precision highp float;in vec4 vC;flat in vec4 vPar;uniform sampler2D uAtlas;uniform float uT;out vec4 o;
void main(){vec2 p=(gl_PointCoord*2.-1.)*2.4;float r=length(p);vec4 c=vec4(0.);float e=max(fwidth(r)*1.2,.001);
  float al=exp(-max(0.,r-.9)*4.2)*.32*step(.9,r);c=vec4(vC.rgb*al,al*.6);
  if(vPar.z>.5){for(int i=0;i<2;i++){float f=fract(uT*(vPar.z>1.5?.55:.38)+vPar.w+float(i)*.5);float R=1.+f*1.3,q=(1.-f)*(1.-f)*.85*smoothstep(.10+e,.02,abs(r-R));c+=vec4(vC.rgb*q,q)*(1.-c.a);}}
  float d=smoothstep(1.+e,1.-e,r);
  if(d>0.){float bl=max(.80,1.-1.6*e);float borda=smoothstep(bl-e*.5,bl+e*.5,r);vec3 k=mix(vC.rgb*(1.1-.28*clamp(p.y*.5+.5,0.,1.)),vec3(.02,.03,.06),borda*.85);
    vec2 u=p/1.24+.5;u=(p*.80+1.)*.5;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec2 cel=vec2(mod(vPar.y,6.),floor(vPar.y/6.));float g=texture(uAtlas,(cel+u)/vec2(6.,4.)).a;k=mix(k,vec3(.02,.03,.06),g*(1.-borda));}
    c=mix(c,vec4(k,1.),d);}
  o=c*vC.a;}`;
/* auroras: cortinas sobre calotas */
const F_AUR=COMUM+`in vec2 vUv;in vec3 vP;out vec4 o;uniform sampler2D uAur;uniform vec3 uSol;uniform float uForca,uCamadaN;
void main(){float i=texture(uAur,vUv).r;if(i<.012)discard;vec3 n=normalize(vP);float x=vUv.x*6.2831853;
  float w=sin(x*9.+uT*.21+sin(x*4.-uT*.13)*2.4);float c=.5+.5*sin(x*46.+w*3.4+uT*.55+uCamadaN*.7);c=.34+.66*c*c;
  c*=.72+.28*sin(x*150.+w*7.-uT*1.5);
  float nt=1.-smoothstep(-.12,.16,dot(n,uSol))*.9;vec3 k=mix(vec3(.10,.95,.48),vec3(.62,.30,.95),clamp(uCamadaN*.38+i*.22-.12,0.,1.));
  float a=i*c*nt*uForca*vis(vP*1.02);o=vec4(k*a,a*.12);}`;

function prog(gl,v,f){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);p['s'+t]=h}
  gl.linkProgram(p);return{p,u:{},pronto:false}}
function confere(gl,P,nome){if(P.pronto)return P;if(!gl.getProgramParameter(P.p,gl.LINK_STATUS))throw new Error('sombreador '+nome+': '+(gl.getProgramInfoLog(P.p)||'')+gl.getShaderInfoLog(P.p['s'+gl.VERTEX_SHADER])+gl.getShaderInfoLog(P.p['s'+gl.FRAGMENT_SHADER]));
  const n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(P.p,i);P.u[a.name]=gl.getUniformLocation(P.p,a.name)}P.pronto=true;return P}

/* ---------- montagem de fitas ---------- */
const TAM_SEG=56;
class Fitas{constructor(){this.n=0;this.cap=1024;this.b=new ArrayBuffer(this.cap*TAM_SEG);this.f=new Float32Array(this.b);this.u=new Uint8Array(this.b)}
  cresce(){const v=this.u;this.cap*=2;this.b=new ArrayBuffer(this.cap*TAM_SEG);this.f=new Float32Array(this.b);this.u=new Uint8Array(this.b);this.u.set(v)}
  seg(ax,ay,az,bx,by,bz,t0,t1,c0,c1,w,fase,vel,modo){if(this.n===this.cap)this.cresce();const i=this.n*14,f=this.f,u=this.u,j=i*4+32;
    f[i]=ax;f[i+1]=ay;f[i+2]=az;f[i+3]=bx;f[i+4]=by;f[i+5]=bz;f[i+6]=t0;f[i+7]=t1;u[j]=c0[0];u[j+1]=c0[1];u[j+2]=c0[2];u[j+3]=c0[3];u[j+4]=c1[0];u[j+5]=c1[1];u[j+6]=c1[2];u[j+7]=c1[3];
    f[i+10]=w;f[i+11]=fase;f[i+12]=vel;f[i+13]=modo;this.n++}
  /* pts: [[lat,lng,alt?],…]; ciclo: em graus, para o modo 2 (pulsos) */
  linha(pts,{cor:c='#ffffff',cor2=null,w=1,modo=0,vel=0,fase=0,alt=.002,ciclo=0,passo=4}={}){const c0=cor(c),c1=cor2?cor(cor2):c0;let P=pts;
    const Q=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[i+1];Q.push(a);if(!b)break;const dl=dLng(a[1],b[1]),g=Math.hypot(b[0]-a[0],dl*Math.cos((a[0]+b[0])/2*RAD));const n=Math.ceil(g/passo);
      if(n>1){const A=dir(a[0],a[1]),B=dir(b[0],b[1]),h0=a[2]??alt,h1=b[2]??alt,om=Math.acos(limita(A[0]*B[0]+A[1]*B[1]+A[2]*B[2],-1,1)),so=Math.sin(om)||1;for(let k=1;k<n;k++){const t=k/n,x=Math.sin((1-t)*om)/so,y=Math.sin(t*om)/so;Q.push({v:[A[0]*x+B[0]*y,A[1]*x+B[1]*y,A[2]*x+B[2]*y],h:h0+(h1-h0)*t})}}}
    const V=Q.map(q=>q.v?q.v.map(x=>x*(1+q.h)):dir(q[0],q[1],1+(q[2]??alt)));const L=[0];for(let i=1;i<V.length;i++)L.push(L[i-1]+Math.hypot(V[i][0]-V[i-1][0],V[i][1]-V[i-1][1],V[i][2]-V[i-1][2]));
    const tot=L[L.length-1]||1,esc=ciclo?1/(ciclo*RAD):1/tot;const mx=t=>cor2?[0,1,2,3].map(k=>c0[k]+(c1[k]-c0[k])*t):c0;
    for(let i=1;i<V.length;i++)this.seg(...V[i-1],...V[i],L[i-1]*esc,L[i]*esc,mx(L[i-1]/tot),mx(L[i]/tot),w,fase,vel,modo)}
  /* arco elevado entre dois pontos */
  arco(a,b,{cor:c,cor2,w=1.4,modo=2,vel=.35,fase=0,altura=.25,n=36}){const A=dir(a[0],a[1]),B=dir(b[0],b[1]),om=Math.acos(limita(A[0]*B[0]+A[1]*B[1]+A[2]*B[2],-1,1));if(om<1e-4)return;const so=Math.sin(om)||1e-4,h=Math.max(.02,om*altura);
    const p=[];for(let i=0;i<=n;i++){const t=i/n,x=Math.sin((1-t)*om)/so,y=Math.sin(t*om)/so,r=1.003+h*4*t*(1-t);p.push([(A[0]*x+B[0]*y)*r,(A[1]*x+B[1]*y)*r,(A[2]*x+B[2]*y)*r])}
    const c0=cor(c),c1=cor(cor2||c);for(let i=1;i<=n;i++){const m=t=>[0,1,2,3].map(k=>c0[k]+(c1[k]-c0[k])*t);this.seg(...p[i-1],...p[i],(i-1)/n*2,i/n*2,m((i-1)/n),m(i/n),w,fase,vel,modo)}}
  haste(lat,lng,h,c,w=2.4){const a=dir(lat,lng,1.001),b=dir(lat,lng,1+h),k=cor(c);this.seg(...a,...b,0,1,[k[0],k[1],k[2],Math.round(k[3]*.9)],[k[0],k[1],k[2],Math.round(k[3]*.12)],w,0,0,0)}
  dados(){return this.u.subarray(0,this.n*TAM_SEG)}}

/* ---------- motor ---------- */
function criar(caixa,op={}){
  const tela=document.createElement('canvas');tela.tabIndex=-1;tela.setAttribute('aria-hidden','true');caixa.appendChild(tela);
  const rot=document.createElement('div');rot.className='rotulos';caixa.appendChild(rot);
  const ouv={};const em=(n,f)=>{(ouv[n]=ouv[n]||[]).push(f);return M};const avisa=(n,...a)=>{for(const f of ouv[n]||[])f(...a)};
  let leve=!!op.leve;const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const gl=tela.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',desynchronized:false});
  if(!gl){caixa.removeChild(tela);throw new Error('sem-webgl2')}
  let P={},vaoE,vaoQ,nIdx,capas=[0,0,0,0],ST=0;
  const cam={lat:12,lng:0,alt:7,vLat:0,vLng:0,alvoAlt:null,voo:null};let desl=[0,0],deslA=[0,0];
  let W=1,H=1,dpr=1,escala=1,sol=dir(0,0),sid=0,giro=0,tempo=0,ganho=1,nuvens=1;
  const T={},bufs={},limpa=[];let proj=[1,1,0,0],bas=null;
  /* ----- recursos ----- */
  function monta(){
    P={terra:prog(gl,V_ESF,F_TERRA),halo:prog(gl,V_HALO,F_HALO),ceu:prog(gl,V_CEU,F_CEU),fita:prog(gl,V_FITA,F_FITA),pto:prog(gl,V_PTO,F_PTO),mrc:prog(gl,V_MRC,F_MRC),aur:prog(gl,V_ESF,F_AUR)};
    malha();const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);vaoQ=gl.createVertexArray();gl.bindVertexArray(vaoQ);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    bufs.canto=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufs.canto);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,0,1,1,1]),gl.STATIC_DRAW);gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);
    for(const k of ['dia','mapa','nuv','camada','aur','atlas'])T[k]=vazia();
  }
  function malha(){const nx=leve?144:240,ny=leve?72:120;const v=new Float32Array((nx+1)*(ny+1)*2);let k=0;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){v[k++]=i/nx;v[k++]=j/ny}
    const ix=new Uint16Array(nx*ny*6);k=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;ix[k++]=a;ix[k++]=b;ix[k++]=a+1;ix[k++]=a+1;ix[k++]=b;ix[k++]=b+1}
    vaoE=gl.createVertexArray();gl.bindVertexArray(vaoE);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);nIdx=ix.length;
    const lin=nx*6,l=Math.round(ny*.25);capas=[0,l*lin,(ny-l)*lin*2,l*lin]}
  function vazia(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return{t,ok:false,w:1}}
  function sobe(nome,img,mip=true,fmt=null){const o=T[nome];gl.bindTexture(gl.TEXTURE_2D,o.t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    if(fmt)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,fmt[0],fmt[1],0,gl.RED,gl.UNSIGNED_BYTE,img);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,leve?2:6)}
    else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);o.ok=true;pede()}
  /* fontes guardadas para refazer tudo se a placa perder o contexto */
  const fonte={};
  function buffer(nome,dados,passo,n){fonte[nome]={dados,passo,n};let b=bufs[nome];if(!b){b=bufs[nome]={b:gl.createBuffer(),vao:gl.createVertexArray()};gl.bindVertexArray(b.vao);
      const A=(l,t,ty,nm,o,inst)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,t,ty,nm,passo,o);if(inst)gl.vertexAttribDivisor(l,1)};
      if(passo===TAM_SEG){gl.bindBuffer(gl.ARRAY_BUFFER,bufs.canto);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,b.b);
        A(1,3,gl.FLOAT,false,0,1);A(2,3,gl.FLOAT,false,12,1);A(3,2,gl.FLOAT,false,24,1);A(4,4,gl.UNSIGNED_BYTE,true,32,1);A(5,4,gl.UNSIGNED_BYTE,true,36,1);A(6,4,gl.FLOAT,false,40,1)}
      else{gl.bindBuffer(gl.ARRAY_BUFFER,b.b);A(0,3,gl.FLOAT,false,0);A(1,4,gl.UNSIGNED_BYTE,true,12);A(2,(passo-16)/4,gl.FLOAT,false,16)}gl.bindVertexArray(null)}
    gl.bindBuffer(gl.ARRAY_BUFFER,b.b);gl.bufferData(gl.ARRAY_BUFFER,dados,gl.DYNAMIC_DRAW);b.n=n;pede()}
  /* itens: {lat,lng,alt,cor,par:[…]}; extra = nº de floats em par */
  function pontos(nome,itens,extra){const passo=16+extra*4,b=new ArrayBuffer(Math.max(1,itens.length)*passo),f=new Float32Array(b),u=new Uint8Array(b);
    itens.forEach((p,i)=>{const o=i*passo/4,v=p.dir||dir(p.lat,p.lng,1+(p.alt||0)),c=cor(p.cor);f[o]=v[0];f[o+1]=v[1];f[o+2]=v[2];u[o*4+12]=c[0];u[o*4+13]=c[1];u[o*4+14]=c[2];u[o*4+15]=Math.round((p.a??1)*c[3]);for(let k=0;k<extra;k++)f[o+4+k]=p.par[k]});buffer(nome,u,passo,itens.length)}

  /* ----- texturas da Terra: miniatura primeiro, depois a versão do modo ----- */
  let lote=0;
  const bitmap=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.blob()}).then(b=>self.createImageBitmap?createImageBitmap(b):new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(b)}));
  async function texturas(){const meu=++lote,k=(leve||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)?'2k':'4k';
    if(!T.dia.ok){try{const m=await bitmap('img/terra-mini.jpg');if(!T.dia.ok){sobe('dia',m);avisa('pronto')}}catch(e){}}
    for(const [n,u] of [['dia',`img/terra-${k}.jpg`],['mapa',`img/mapas-${k}.jpg`],['nuv',`img/nuvens-${k}.jpg`]]){if(T[n].de===u)continue;
      try{const b=await bitmap(u);if(meu!==lote)return;sobe(n,b);T[n].de=u;b.close&&b.close();if(n==='nuv'){nuvens=0;surge=performance.now()}await new Promise(r=>setTimeout(r,30))}catch(e){console.warn('textura',u,e.message)}}
    avisa('texturas')}
  let surge=0;

  /* ----- câmera ----- */
  const F=1/Math.tan(25*RAD);
  function camera(){const d=dir(cam.lat,cam.lng),r=1+cam.alt,a=cam.lng*RAD,b=cam.lat*RAD;bas={d,c:d.map(x=>x*r),x:[Math.cos(a),0,-Math.sin(a)],y:[-Math.sin(b)*Math.sin(a),Math.cos(b),-Math.sin(b)*Math.cos(a)]};
    const asp=W/H,f=F*Math.min(1,asp*1.12);proj=[f/asp,f,desl[0]*2/W,-desl[1]*2/H]}
  function coordTela(lat,lng,alt=0,sai){const v=dir(lat,lng,1+alt);return projeta(v,sai)}
  function projeta(v,s={}){const c=bas.c,dx=v[0]-c[0],dy=v[1]-c[1],dz=v[2]-c[2];const z=-(dx*bas.d[0]+dy*bas.d[1]+dz*bas.d[2]);
    s.x=((dx*bas.x[0]+dz*bas.x[2])*proj[0]/z+proj[2]+1)*W/2;s.y=(1-(dx*bas.y[0]+dy*bas.y[1]+dz*bas.y[2])*proj[1]/z-proj[3])*H/2;
    const dd=dx*dx+dy*dy+dz*dz,t=-(c[0]*dx+c[1]*dy+c[2]*dz)/dd;s.vis=z>0&&(t>=1||Math.hypot(c[0]+dx*t,c[1]+dy*t,c[2]+dz*t)>.996);return s}
  function deTela(x,y){const nx=(x/W*2-1-proj[2])/proj[0],ny=(1-y/H*2-proj[3])/proj[1];let r=[0,1,2].map(i=>bas.x[i]*nx+bas.y[i]*ny-bas.d[i]);const l=Math.hypot(...r);r=r.map(v=>v/l);const c=bas.c,b=c[0]*r[0]+c[1]*r[1]+c[2]*r[2],q=b*b-(c[0]*c[0]+c[1]*c[1]+c[2]*c[2]-1);if(q<0)return null;
    const t=-b-Math.sqrt(q),p=c.map((v,i)=>v+r[i]*t);return{lat:Math.asin(limita(p[1],-1,1))/RAD,lng:Math.atan2(p[0],p[2])/RAD}}
  const grauPx=()=>cam.alt/(proj[1]*H/2)/RAD;
  const ALT0=.10,ALT1=6;
  function vista(p,ms=0){if(!p)return{lat:cam.lat,lng:cam.lng,altitude:cam.alt};cam.vLat=cam.vLng=0;cam.alvoAlt=null;
    const b={lat:limita(p.lat??cam.lat,-86,86),lng:p.lng??cam.lng,alt:limita(p.altitude??cam.alt,ALT0,8)};
    if(!ms||calmo){Object.assign(cam,b);cam.voo=null}else{const dl=dLng(cam.lng,b.lng),arc=Math.hypot(b.lat-cam.lat,dl*Math.cos((b.lat+cam.lat)/2*RAD));cam.voo={de:{lat:cam.lat,lng:cam.lng,alt:cam.alt},dl,b,t:0,ms:ms*(1+Math.min(.5,arc/240)),sobe:arc/180*.9*Math.max(0,1.6-Math.max(cam.alt,b.alt)*.4)}}acorda()}
  let roda=false,velRoda=2.2;

  /* ----- controles: arrasto com inércia, roda e pinça suaves ----- */
  const dedos=new Map();let ult=null,andou=0,pinca=0,ini=null,hist=[];
  tela.addEventListener('pointerdown',e=>{if(e.button===2)return;try{tela.setPointerCapture(e.pointerId)}catch(_){}
    dedos.set(e.pointerId,[e.clientX,e.clientY]);cam.voo=null;cam.vLat=cam.vLng=0;andou=dedos.size>1?99:0;ini=performance.now();hist=[];pinca=0;avisa('toque');acorda();tela.classList.add('pega')});
  tela.addEventListener('pointermove',e=>{const a=dedos.get(e.pointerId);if(!a){sobre=[e.clientX,e.clientY];pede(true);return}
    const dx=e.clientX-a[0],dy=e.clientY-a[1];dedos.set(e.pointerId,[e.clientX,e.clientY]);acorda();
    if(dedos.size===1){andou+=Math.abs(dx)+Math.abs(dy);if(andou<4)return;const g=grauPx(),dl=-dx*g/Math.max(.25,Math.cos(cam.lat*RAD)),dt=dy*g;cam.lng+=dl;cam.lat=limita(cam.lat+dt,-86,86);const t=performance.now();hist.push([t,dl,dt]);while(hist.length&&t-hist[0][0]>90)hist.shift()}
    else{const [p,q]=[...dedos.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinca)cam.alvoAlt=cam.alt=limita(cam.alt*pinca/d,ALT0,ALT1);pinca=d;const g=grauPx()/2;cam.lng-=dx*g/Math.max(.25,Math.cos(cam.lat*RAD));cam.lat=limita(cam.lat+dy*g,-86,86)}pede()});
  const solta=e=>{if(!dedos.delete(e.pointerId))return;pinca=0;if(dedos.size)return;tela.classList.remove('pega');const t=performance.now();
    if(andou<6&&t-ini<600&&e.type==='pointerup')clique(e.clientX,e.clientY);
    else if(hist.length>1&&t-hist[hist.length-1][0]<60&&!calmo){const s=Math.max(16,t-hist[0][0])/1000;cam.vLng=hist.reduce((a,h)=>a+h[1],0)/s;cam.vLat=hist.reduce((a,h)=>a+h[2],0)/s}
    avisa('solta');pede()};
  tela.addEventListener('pointerup',solta);tela.addEventListener('pointercancel',solta);
  tela.addEventListener('pointerleave',()=>{sobre=null;mostra(null)});
  tela.addEventListener('wheel',e=>{e.preventDefault();cam.voo=null;const d=e.deltaMode===1?e.deltaY*18:e.deltaY;cam.alvoAlt=limita((cam.alvoAlt??cam.alt)*Math.exp(limita(d,-240,240)*.0016),ALT0,ALT1);avisa('toque');avisa('solta');acorda()},{passive:false});
  tela.addEventListener('contextmenu',e=>{e.preventDefault();avisa('direito')});
  tela.addEventListener('dblclick',e=>{const p=deTela(e.clientX,e.clientY);if(p)vista({...p,altitude:Math.max(ALT0,cam.alt*.55)},600)});

  /* ----- seleção sob o cursor: feita na CPU, sem raio contra malhas ----- */
  const alvos={};let sobre=null,sob=null;const tmp={};
  function acha(x,y,folga){for(const g of ['mrc','agua','est']){const L=alvos[g];if(!L)continue;let m=null,md=1e9;for(const o of L){if(o.a===0)continue;const v=o.dir||(o.dir=dir(o.lat,o.lng,1+(o.alt||0)));projeta(v,tmp);if(!tmp.vis)continue;const d=Math.hypot(tmp.x-x,tmp.y-y),r=(o.raio||6)+folga;if(d<r&&d<md){md=d;m=o}}if(m)return m}
    return null}
  function mostra(o,x,y){if(o!==sob){sob=o;tela.style.cursor=o?'pointer':''}avisa('sobre',o,x,y)}
  function clique(x,y){const toque=matchMedia('(pointer:coarse)').matches;const o=acha(x,y,toque?10:3);const p=deTela(x,y);avisa('clique',o,p)}

  /* ----- marcadores: afastamento por zoom e transição de opacidade ----- */
  let mrc=[],mrcAlt=0,mrcAnim=false;
  function marcadores(l){const old=new Map(mrc.map(m=>[m.id,m]));mrc=l;for(const m of mrc){const o=old.get(m.id);m.at=o?o.at:0;m.dir=dir(m.lat,m.lng,1+(m.alt||.006))}alvos.mrc=mrc;afasta()}
  function afasta(){mrcAlt=cam.alt;const lim=cam.alt/(proj[1]*H/2)*(leve?19:17);const ok=[];for(const m of mrc){m.junto=0;if(m.some){m.alvo=0;continue}
      if(!m.fixo){let q=null;for(const o of ok){const c=m.dir[0]*o.dir[0]+m.dir[1]*o.dir[1]+m.dir[2]*o.dir[2];if(c>.9&&Math.acos(Math.min(1,c/1.0121))<lim){q=o;break}}if(q){q.junto++;m.alvo=0;continue}}
      m.alvo=m.fraco?.35:1;ok.push(m)}mrcAnim=true;pede()}
  function animaMrc(dt){if(Math.abs(cam.alt/mrcAlt-1)>.12)afasta();if(!mrcAnim)return;let vivo=false;const k=calmo?1:1-Math.exp(-dt*9);for(const m of mrc){const d=m.alvo-m.at;if(Math.abs(d)>.01){m.at+=d*k;vivo=true}else m.at=m.alvo;m.a=m.alvo===0&&m.at<.02?0:m.at}
    const v=mrc.filter(m=>m.at>.01).reverse();pontos('mrc',v,4);mrcAnim=vivo}

  /* ----- rótulos HTML (poucos): só mudam quando a câmera muda ----- */
  let rots=[],sujoRot=true;
  function rotulos(l){const tem=new Set(l.map(r=>r.el));for(const r of rots)if(!tem.has(r.el))r.el.remove();for(const r of l){if(r.el.parentNode!==rot)rot.appendChild(r.el);r._v=undefined}rots=l;sujoRot=true;pede()}
  function poeRotulos(){sujoRot=false;const cx=[];for(const r of rots){coordTela(r.lat,r.lng,r.alt,tmp);let v=tmp.vis&&tmp.x>-80&&tmp.x<W+80&&tmp.y>-40&&tmp.y<H+40;
      /* quem tem "caixa" cede lugar ao que é mais importante e já está na tela */
      if(v&&r.caixa){const [w,h]=r.caixa;if(!r.fixo&&cx.some(c=>Math.abs(c[0]-tmp.x)<c[2]+w&&Math.abs(c[1]-tmp.y)<(c[3]+h)*.5))v=false;else cx.push([tmp.x,tmp.y,w,h])}
      if(v!==r._v){r._v=v;r.el.classList.toggle('hid',!v)}
      if(v){const x=Math.round(tmp.x*2)/2,y=Math.round(tmp.y*2)/2;if(x!==r._x||y!==r._y){r._x=x;r._y=y;r.el.style.translate=x+'px '+y+'px'}}}}

  /* ----- ritmo: quadro só quando há o que mostrar; resolução adaptável ----- */
  let pedido=0,ultimo=0,ativo=performance.now(),sujo=true,visivel=!document.hidden,movendo=false,med=[],bons=0,teto=1,ruins=0,qps=0,somaD=0,nD=0;
  const maxEsc=()=>leve?Math.min(devicePixelRatio||1,1.25):Math.min(devicePixelRatio||1,2);const minEsc=()=>leve?.55:.75;
  function pede(so){if(!so)sujo=true;if(!pedido&&visivel)pedido=requestAnimationFrame(quadro)}
  function acorda(){ativo=performance.now();pede()}
  function tamanho(){const r=caixa.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);dpr=fixo||limita(escala,minEsc(),maxEsc());const w=Math.round(W*dpr),h=Math.round(H*dpr);if(tela.width!==w||tela.height!==h){tela.width=w;tela.height=h}camera();sujoRot=true;pede()}
  function governa(d){if(d>250||fixo)return;med.push(d);if(med.length<20)return;med.sort((a,b)=>a-b);const m=med[10];med=[];qps=1000/m;
    if(m>25){bons=0;if(escala>minEsc()+.01){teto=escala*.97;escala=Math.max(minEsc(),escala*(m>45?.72:.86));tamanho();ruins=0}else if(ganhoLinhas>.35){ganhoLinhas=Math.max(.35,ganhoLinhas-.2);ruins=0}else if(!leve&&++ruins>=3){ruins=0;avisa('pesado')}}
    else if(m<18.5){ruins=0;if(++bons>=8){bons=0;if(ganhoLinhas<1)ganhoLinhas=Math.min(1,ganhoLinhas+.2);else if(escala<maxEsc()*Math.min(1,teto)-.01||teto>=1&&escala<maxEsc()){escala=Math.min(maxEsc(),escala*1.1);tamanho()}}}}
  let ganhoLinhas=1,fixo=0;
  function quadro(t){pedido=0;if(!visivel)return;const d=ultimo?t-ultimo:16.7;const parado=t-ativo;
    const vivo=!calmo&&!M.congelado&&parado<(leve?60000:240000);
    /* em repouso o modo leve anima a 30 q/s; ao navegar, sempre no máximo da tela */
    const mexe=cam.voo||dedos.size||cam.alvoAlt!==null||Math.abs(cam.vLng)+Math.abs(cam.vLat)>.05;
    const intervalo=mexe?0:(leve||parado>45000)?31:0;
    if(vivo||mexe||mrcAnim)pedido=requestAnimationFrame(quadro);
    if(intervalo&&d<intervalo&&!sujo&&!sobre)return;
    ultimo=t;const dt=Math.min(.1,d/1000);if(movendo&&mexe)governa(d);movendo=!!mexe;
    if(vivo||mexe){tempo+=dt;giro=(giro+dt*.00022)%1}
    let mudou=sujo;
    if(cam.voo){const v=cam.voo;v.t+=Math.min(50,d);const x=Math.min(1,v.t/v.ms),s=x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;cam.lat=v.de.lat+(v.b.lat-v.de.lat)*s;cam.lng=v.de.lng+v.dl*s;cam.alt=Math.exp(Math.log(v.de.alt)+(Math.log(v.b.alt)-Math.log(v.de.alt))*s)+v.sobe*Math.sin(Math.PI*s);if(x>=1)cam.voo=null;mudou=true}
    else{if(cam.alvoAlt!==null){const k=1-Math.exp(-dt*11);cam.alt*=Math.exp(Math.log(cam.alvoAlt/cam.alt)*k);if(Math.abs(cam.alt/cam.alvoAlt-1)<.0015){cam.alt=cam.alvoAlt;cam.alvoAlt=null}mudou=true}
      if(!dedos.size&&Math.abs(cam.vLng)+Math.abs(cam.vLat)>.05){cam.lng+=cam.vLng*dt;cam.lat=limita(cam.lat+cam.vLat*dt,-86,86);const k=Math.exp(-dt*3.6);cam.vLng*=k;cam.vLat*=k;mudou=true}
      else if(roda&&vivo&&!dedos.size){cam.lng+=velRoda*dt;mudou=true}}
    if(deslA[0]!==desl[0]||deslA[1]!==desl[1]){const k=calmo?1:1-Math.exp(-dt*7);for(let i=0;i<2;i++){desl[i]+=(deslA[i]-desl[i])*k;if(Math.abs(deslA[i]-desl[i])<.4)desl[i]=deslA[i]}mudou=true;if(!pedido)pedido=requestAnimationFrame(quadro)}
    if(surge){nuvens=Math.min(1,(performance.now()-surge)/1200);if(nuvens>=1)surge=0;else if(!pedido)pedido=requestAnimationFrame(quadro)}
    cam.lng=((cam.lng+540)%360+360)%360-180;sujo=false;
    if(mudou||mexe)camera();animaMrc(dt);desenha();if(mudou||sujoRot){poeRotulos();avisa('camera')}
    if(sobre&&!dedos.size&&!mexe){const [x,y]=sobre;sobre=null;mostra(acha(x,y,2),x,y)}
    somaD+=d;nD++}

  function comum(p){const u=p.u;gl.useProgram(p.p);gl.uniform3fv(u.uCam,bas.c);gl.uniform3fv(u.uDir,bas.d);gl.uniform3fv(u.uDx,bas.x);gl.uniform3fv(u.uDy,bas.y);gl.uniform4fv(u.uProj,proj);
    if(u.uTela)gl.uniform2f(u.uTela,tela.width,tela.height);if(u.uT)gl.uniform1f(u.uT,tempo);if(u.uPx)gl.uniform1f(u.uPx,dpr);if(u.uSol)gl.uniform3fv(u.uSol,sol);return u}
  const liga=(i,t,loc)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.t);gl.uniform1i(loc,i)};
  const fitasOrdem=['fronteira','rio','rota','terminador','corrente','vento','haste','evento','orbita'];const frac={vento:1,corrente:1};
  function desenha(){for(const k in P)confere(gl,P[k],k);
    gl.viewport(0,0,tela.width,tela.height);gl.clearColor(.008,.014,.030,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    let u;
    if(bufs.ceu&&bufs.ceu.n){u=comum(P.ceu);gl.uniform1f(u.uSid,sid);gl.bindVertexArray(bufs.ceu.vao);gl.drawArrays(gl.POINTS,0,bufs.ceu.n)}
    /* halo só no quadrado que envolve a Terra */
    const r=1+cam.alt,m=1.30/Math.sqrt(Math.max(.02,r*r-1.0))*1.12;u=comum(P.halo);gl.uniform4f(u.uCaixa,proj[2],proj[3],Math.min(4,m*proj[0]),Math.min(4,m*proj[1]));gl.bindVertexArray(vaoQ);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    u=comum(P.terra);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.uniform1f(u.uR,1);liga(0,T.dia,u.uDia);liga(1,T.mapa,u.uMapa);liga(2,T.nuv,u.uNuv);liga(3,T.camada,u.uCamada);gl.uniform1f(u.uTemMapa,T.mapa.ok?1:0);gl.uniform1f(u.uTemNuv,T.nuv.ok?1:0);gl.uniform1f(u.uCompleto,leve?0:1);gl.uniform1f(u.uGiro,-giro);
    /* de perto as nuvens se abrem para mostrar o solo */
    gl.uniform1f(u.uNuvens,M.nuvens?nuvens*limita((cam.alt-.18)/1.1,.12,1):0);gl.bindVertexArray(vaoE);gl.drawElements(gl.TRIANGLES,nIdx,gl.UNSIGNED_SHORT,0);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);
    u=comum(P.fita);for(const k of fitasOrdem){const b=bufs[k];if(!b||!b.n||M.oculto[k])continue;gl.uniform1f(u.uGanho,k==='fronteira'?limita(1.35-cam.alt*.22,.55,1):1);gl.bindVertexArray(b.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,frac[k]?Math.floor(b.n*ganhoLinhas):b.n)}
    u=comum(P.pto);for(const k of ['foco','estado','agua']){const b=bufs[k];if(!b||!b.n||M.oculto[k])continue;gl.uniform1f(u.uZoom,k==='estado'?limita(Math.pow(2.35/cam.alt,.62),.72,3.2):limita(Math.pow(2.35/cam.alt,.45),.75,2.4));gl.bindVertexArray(b.vao);gl.drawArrays(gl.POINTS,0,b.n)}
    if(T.aur.ok&&!M.oculto.aurora){u=comum(P.aur);gl.enable(gl.CULL_FACE);liga(0,T.aur,u.uAur);gl.bindVertexArray(vaoE);const N=leve?1:3;for(let i=0;i<N;i++){gl.uniform1f(u.uR,1.014+i*.013);gl.uniform1f(u.uCamadaN,i);gl.uniform1f(u.uForca,leve?1.1:[.8,.55,.36][i]);gl.drawElements(gl.TRIANGLES,capas[1],gl.UNSIGNED_SHORT,capas[0]);gl.drawElements(gl.TRIANGLES,capas[3],gl.UNSIGNED_SHORT,capas[2])}gl.disable(gl.CULL_FACE)}
    if(bufs.mrc&&bufs.mrc.n){u=comum(P.mrc);liga(0,T.atlas,u.uAtlas);gl.bindVertexArray(bufs.mrc.vao);gl.drawArrays(gl.POINTS,0,bufs.mrc.n)}
    gl.bindVertexArray(null)}

  tela.addEventListener('webglcontextlost',e=>{e.preventDefault();visivel=false});
  tela.addEventListener('webglcontextrestored',()=>{for(const k in bufs)delete bufs[k];monta();for(const [k,f] of Object.entries(fonte))buffer(k,f.dados,f.passo,f.n);visivel=true;avisa('refazer');texturas();pede()});
  document.addEventListener('visibilitychange',()=>{visivel=!document.hidden&&!gl.isContextLost();ultimo=0;if(visivel)acorda()});
  for(const n of ['pointermove','keydown','pointerdown'])addEventListener(n,()=>{const p=performance.now()-ativo>20000;ativo=performance.now();if(p)pede()},{passive:true});
  new ResizeObserver(tamanho).observe(caixa);

  const M={em,vista,coordTela,deTela,pontos:(n,l,e)=>pontos(n,l,e),fitas(n,f){buffer(n,f.dados().slice(),TAM_SEG,f.n)},marcadores,rotulos,texturas,acorda,pede,
    camada:c=>sobe('camada',c,false),aurora(a,w,h){if(a)sobe('aur',a,false,[w,h]);else T.aur.ok=false;pede()},atlas:c=>sobe('atlas',c),
    sol(lat,lng,gst){sol=dir(lat,lng);sid=gst;pede()},alvos(n,l){alvos[n]=l},desloca(x,y){deslA=[x,y];pede()},
    get leve(){return leve},get camera(){return bas},get altitude(){return cam.alt},get ocupada(){return dedos.size>0||!!cam.voo},
    set girar(v){roda=v;if(v)acorda()},get girar(){return roda},set velocidade(v){velRoda=v},
    modo(v){if(v===leve)return;leve=v;escala=leve?1:Math.min(devicePixelRatio||1,1.5);teto=1;ganhoLinhas=1;med=[];ruins=0;malha();tamanho();texturas();acorda()},
    estado:()=>({escala:+dpr.toFixed(2),linhas:ganhoLinhas,qps:Math.round(qps),media:nD?somaD/nD:0,segmentos:Object.fromEntries(Object.entries(bufs).filter(([,b])=>b.n!==undefined).map(([k,b])=>[k,b.n]))}),
    /* resolução fixa, para capturas de tela */fixa(v){fixo=v;escala=v;tamanho()},oculto:{},nuvens:true,congelado:false,get W(){return W},get H(){return H}};
  escala=leve?1:Math.min(devicePixelRatio||1,1.5);monta();tamanho();
  return M}

/* ---------- campos: interpola pontos espalhados numa grade e traça linhas de corrente ---------- */
const pausa=()=>new Promise(r=>setTimeout(r,0));
/* pts: [{lat,lng,v:[…],r:raio_km}] -> {W,H,n,g:Float32Array(n*W*H),d:distância ao ponto mais próximo} */
async function grade(pts,n,passo=2){const W=Math.round(360/passo),H=Math.round(180/passo),g=new Float32Array(n*W*H),p=new Float32Array(W*H),dm=new Float32Array(W*H).fill(1e9);
  const SL=[],CL=[];for(let j=0;j<H;j++){const a=(90-(j+.5)*passo)*RAD;SL.push(Math.sin(a));CL.push(Math.cos(a))}
  const CO=[];for(let i=0;i<=W;i++)CO.push(Math.cos(i*passo*RAD));
  for(let k=0;k<pts.length;k++){if(k%400===399)await pausa();const q=pts[k],R=q.r,dg=R/111.2,s=Math.sin(q.lat*RAD),c=Math.cos(q.lat*RAD),j0=Math.max(0,Math.floor((90-q.lat-dg)/passo)),j1=Math.min(H-1,Math.floor((90-q.lat+dg)/passo)),ci=(q.lng+180)/passo-.5;
    for(let j=j0;j<=j1;j++){const hw=Math.min(W/2-1,dg/passo/Math.max(.06,Math.min(CL[j],c)));for(let i=Math.ceil(ci-hw);i<=ci+hw;i++){const cd=s*SL[j]+c*CL[j]*Math.cos((i-ci)*passo*RAD),d=6371*Math.acos(cd>1?1:cd);if(d>R)continue;
        const x=1-d/R,w=x*x/(d*d+3600),o=j*W+((i%W)+W)%W;p[o]+=w;if(d<dm[o])dm[o]=d;for(let m=0;m<n;m++)g[o*n+m]+=w*q.v[m]}}}
  for(let o=0;o<W*H;o++)if(p[o]>0)for(let m=0;m<n;m++)g[o*n+m]/=p[o];return{W,H,n,passo,g,d:dm}}
function amostra(G,lat,lng,out){const x=((lng+180)/G.passo-.5+G.W)%G.W,y=limita((90-lat)/G.passo-.5,0,G.H-1.001),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,n=G.n,i1=(i+1)%G.W;const p=j*G.W,q=(j+1)*G.W;
  for(let m=0;m<n;m++)out[m]=(G.g[(p+i)*n+m]*(1-a)+G.g[(p+i1)*n+m]*a)*(1-b)+(G.g[(q+i)*n+m]*(1-a)+G.g[(q+i1)*n+m]*a)*b;return out}
/* linhas de corrente: u=leste, v=norte (km/h) */
async function fluxo(G,{n,passos=16,km,cor:cc,w=1.4,alt=.004,vel=.2,min=.5,pode=null}){const F=new Fitas(),o=[0,0];let s=20261227;const rnd=()=>((s=Math.imul(s^s>>>15,2246822519)^Math.imul(s^s>>>13,3266489917))>>>0)/4294967296;
  let feito=0;for(let k=0;k<n*3&&feito<n;k++){if(k%300===299)await pausa();let la=Math.asin(rnd()*1.97-.985)/RAD,lo=rnd()*360-180;if(pode&&!pode(la,lo))continue;amostra(G,la,lo,o);const v0=Math.hypot(o[0],o[1]);if(!(v0>min))continue;
    const L=km(v0)/passos/111.2,pts=[dir(la,lo,1+alt)],vs=[v0];for(let i=0;i<passos;i++){amostra(G,la,lo,o);const v=Math.hypot(o[0],o[1]);if(v<min*.4)break;la+=o[1]/v*L;lo+=o[0]/v*L/Math.max(.08,Math.cos(la*RAD));if(Math.abs(la)>86||(pode&&!pode(la,lo)))break;lo=((lo+540)%360+360)%360-180;pts.push(dir(la,lo,1+alt));vs.push(v)}
    if(pts.length<passos*.45)continue;feito++;const f=rnd(),q=vel*(.75+rnd()*.5),N=pts.length-1;for(let i=0;i<N;i++)F.seg(...pts[i],...pts[i+1],i/N,(i+1)/N,cc(vs[i]),cc(vs[i+1]),w,f,q,1)}
  return F}
return{criar,Fitas,grade,amostra,fluxo,dir,cor,dLng}})();
