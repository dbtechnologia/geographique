/* Globo do Clima — página: dados, painel, fichas e ligação com o motor gráfico (js/motor.js) */
(()=>{
const SEV={4:{n:'Extrema',c:'#ff4d3d'},3:{n:'Alta',c:'#ff9a2e'},2:{n:'Moderada',c:'#f2cf4a'},1:{n:'Baixa',c:'#7cc8ff'}};
const TYP={'Fenômeno climático':{c:'#ffb36b',g:'fen'},'Indicador climático':{c:'#f7d774',g:'fen'},'Organização internacional':{c:'#a7b8ff',g:'org'},'Serviço meteorológico':{c:'#6cb8ff',g:'org'},
 'Centro de ciclones':{c:'#7fe0c7',g:'org'},'Defesa civil':{c:'#9fd4a6',g:'org'},'Monitoramento sísmico':{c:'#dcbb82',g:'org'},'Vulcanologia':{c:'#e58ad6',g:'org'},'Clima espacial':{c:'#b98cf0',g:'org'},'Navegação':{c:'#ffd696',g:'org'},'Hidrologia':{c:'#6ebeff',g:'org'},'Oceanografia':{c:'#7fe6ff',g:'org'},'Astronomia':{c:'#d6c2ff',g:'org'}};
const typ=t=>TYP[t]||{c:'#c0c8d8',g:'org'};
/* glifos das categorias (traço sobre o disco colorido) */
const GL={'Terremoto':'<path d="M1 12h4l2-6 3 12 3-9 2 3h8"/>','Vulcão':'<path d="M3 21l6-11h6l6 11zM10 6l2-4 2 4"/>','Ciclone tropical':'<path d="M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M12 3c-5 0-9 3-9 7M12 21c5 0 9-3 9-7"/>',
 'Tempestade severa':'<path d="M13 2L5 14h6l-2 8 8-12h-6z"/>','Inundação':'<path d="M2 15c3 0 3 2 6 2s3-2 6-2 3 2 6 2M2 20c3 0 3 2 6 2s3-2 6-2 3 2 6 2M12 3l-4 6a4 4 0 1 0 8 0z"/>','Seca':'<path d="M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
 'Incêndio florestal':'<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z"/>','Gelo marinho / iceberg':'<path d="M12 2v20M3 7l18 10M21 7L3 17"/>',
 'Alerta meteorológico':'<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>','Poeira e fumaça':'<path d="M3 8h13a3 3 0 1 0-3-3M3 13h17a3 3 0 1 1-3 3M3 18h8"/>','Deslizamento':'<path d="M3 20h18L9 6z"/>','Cheia de rio':'<path d="M2 9c3 0 3 2 6 2s3-2 6-2 3 2 6 2M2 15c3 0 3 2 6 2s3-2 6-2 3 2 6 2M12 2v4"/>','Vazante de rio':'<path d="M2 16c3 0 3 2 6 2s3-2 6-2 3 2 6 2M12 4v8M8 8l4 4 4-4"/>',
 'Mar agitado':'<path d="M2 17c2-6 6-9 10-9-2 2-2 6 1 7 3 1 6-1 9-3M2 21h20"/>','Navegação':'<path d="M3 15h18l-3 5H6zM12 3v12M12 4l6 7h-6"/>','Bólido':'<path d="M18 6l-9 9M15 3l-4 4M21 9l-4 4M8 16m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0"/>',
 'Clima espacial':'<path d="M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3"/>','Chuva de meteoros':'<path d="M4 4l6 6M10 3l5 5M3 10l5 5M17 14m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0"/>',
 'Tsunami':'<path d="M2 19c3 0 4-2 6-2s3 2 6 2 4-2 8-2M3 14c0-6 5-10 11-10-3 2-4 5-2 7 1 1 3 1 4 0"/>','Focos de calor':'<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7zM12 18a2 2 0 0 0 2-2c0-2-2-3-2-5-1 1-2 3-2 5a2 2 0 0 0 2 2z"/>'};
const glyph=c=>`<svg viewBox="0 0 24 24">${GL[c]||GL['Alerta meteorológico']}</svg>`;
const ALERT='Alerta meteorológico';
let escolheu=false;const QSAVED=(()=>{try{return localStorage.getItem('gc-q')}catch(e){return null}})();
let LO=QSAVED?QSAVED==='lo':((navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4||(innerWidth<720&&devicePixelRatio>2));
document.body.classList.toggle('lo',LO);
const TEND={'escalando':'▲ Intensificando','estável':'■ Estável','desescalando':'▼ Enfraquecendo'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(v,d)=>Number.isFinite(+v)?+v:d;
const coord=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(+v)?+v:null;
const safeUrl=u=>typeof u==='string'&&/^https:\/\//.test(u)?u:null;
const pdate=s=>new Date(/^\d{4}-\d\d-\d\d$/.test(s)?s+'T12:00':s);
const fmtD=s=>{const d=pdate(s);return isNaN(d)?esc(s):d.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','')};
const fmtDT=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})};
const rel=s=>{const t=(Date.now()-new Date(s))/6e4;if(!isFinite(t))return'';if(t<1)return'agora';if(t<60)return`há ${Math.round(t)} min`;if(t<1440)return`há ${Math.round(t/60)} h`;return`há ${Math.round(t/1440)} d`};
const hexA=(h,a)=>`rgba(${parseInt(h.slice(1,3),16)},${parseInt(h.slice(3,5),16)},${parseInt(h.slice(5,7),16)},${a})`;
const arr=a=>Array.isArray(a)?a:[];
const dist=(a,b,c,d)=>{const p=Math.PI/180,x=Math.sin((c-a)*p/2)**2+Math.cos(a*p)*Math.cos(c*p)*Math.sin((d-b)*p/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(x)))};
const nf=(v,d=0)=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});

/* ================= escalas de cor das camadas ================= */
const lerpHex=(a,b,t)=>{const p=i=>parseInt(a.slice(i,i+2),16),q=i=>parseInt(b.slice(i,i+2),16);return'#'+[1,3,5].map(i=>Math.round(p(i)+(q(i)-p(i))*t).toString(16).padStart(2,'0')).join('')};
const ramp=stops=>v=>{if(v===null||v===undefined||!isFinite(v))return null;if(v<=stops[0][0])return stops[0][1];for(let i=1;i<stops.length;i++)if(v<=stops[i][0]){const [a,ca]=stops[i-1],[b,cb]=stops[i];return lerpHex(ca,cb,(v-a)/(b-a))}return stops[stops.length-1][1]};
const RAMPS={
  t:{n:'Temperatura do ar (°C)',s:[[-40,'#2a1b5e'],[-25,'#3f3fa8'],[-10,'#4f86d9'],[0,'#7fc6f0'],[10,'#9fe0b0'],[20,'#f2dd6b'],[28,'#f5a142'],[35,'#e5502d'],[45,'#9c1b3a']]},
  p:{n:'Chuva na hora (mm)',s:[[0,'#3a4458'],[0.1,'#6fb7ff'],[1,'#3d7cff'],[4,'#7a4dff'],[10,'#d24dff']]},
  w:{n:'Vento médio (km/h)',s:[[0,'#cfe9ff'],[15,'#8fd3c2'],[30,'#f2dd6b'],[50,'#ff9a2e'],[75,'#ff4d3d'],[100,'#c21a5a']]},
  q:{n:'Qualidade do ar (índice AQI dos EUA)',s:[[0,'#3ddc84'],[50,'#3ddc84'],[51,'#f2dd4a'],[100,'#f2dd4a'],[101,'#ff9a2e'],[150,'#ff9a2e'],[151,'#ff4d3d'],[200,'#ff4d3d'],[201,'#a855f7'],[300,'#a855f7'],[301,'#7f1d1d'],[500,'#7f1d1d']]},
  u:{n:'Índice UV agora, com céu limpo',s:[[0,'#3a4458'],[1,'#3ddc84'],[2.9,'#3ddc84'],[3,'#f2dd4a'],[5.9,'#f2dd4a'],[6,'#ff9a2e'],[7.9,'#ff9a2e'],[8,'#ff4d3d'],[10.9,'#ff4d3d'],[11,'#a855f7'],[14,'#a855f7']]}
};
const COLF={t:ramp(RAMPS.t.s),p:ramp(RAMPS.p.s),w:ramp(RAMPS.w.s),q:ramp(RAMPS.q.s),u:ramp(RAMPS.u.s)};
const UVN=v=>v==null?'—':v<3?'baixo':v<6?'moderado':v<8?'alto':v<11?'muito alto':'extremo';
const AQN=v=>v==null?'—':v<=50?'Boa':v<=100?'Moderada':v<=150?'Ruim p/ sensíveis':v<=200?'Ruim':v<=300?'Muito ruim':'Perigosa';

/* ================= condições do MET Norway → texto e ícone desenhado ================= */
function wxParts(code){const c=String(code||'');const base=c.replace(/_(day|night|polartwilight)$/,'');const night=/_night$/.test(c),twi=/_polartwilight$/.test(c);
  return{base,night,twi,thunder:/thunder/.test(base),rain:/rain/.test(base),sleet:/sleet/.test(base),snow:/snow/.test(base),light:/^light/.test(base),heavy:/^heavy/.test(base),showers:/showers/.test(base)}}
function wxText(code){if(!code)return'—';const p=wxParts(code),b=p.base;
  if(b==='clearsky')return p.night?'Céu limpo (noite)':'Céu limpo';if(b==='fair')return p.night?'Poucas nuvens':'Predomínio de sol';if(b==='partlycloudy')return'Parcialmente nublado';if(b==='cloudy')return'Nublado';if(b==='fog')return'Nevoeiro';
  let k=p.snow&&!p.sleet?'neve':p.sleet?'chuva com neve':'chuva';let t=p.showers?`Pancadas de ${k}`:k[0].toUpperCase()+k.slice(1);if(p.light)t+=' fraca';if(p.heavy)t+=' forte';if(p.thunder)t+=' e trovoadas';return t}
function wxIcon(code,cls='ic'){const p=wxParts(code),b=p.base;let s='';const sun=p.night?'<path d="M15.5 5.2A7 7 0 1 0 18.8 14 5.6 5.6 0 0 1 15.5 5.2z" fill="#dfe6f5"/>':'<circle cx="12" cy="11" r="4.6" fill="#ffc94a"/><g stroke="#ffc94a" stroke-width="1.6" stroke-linecap="round"><path d="M12 2.6v1.8M12 17.6v1.8M3.6 11h1.8M18.6 11h1.8M6 5l1.3 1.3M16.7 15.7 18 17M6 17l1.3-1.3M16.7 6.3 18 5"/></g>';
  const cloud=(x,y,s2,f)=>`<path transform="translate(${x} ${y}) scale(${s2})" d="M6 18h11a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.2 4.4 4.4 0 0 0 6 18z" fill="${f}"/>`;
  if(b==='clearsky')s=sun;else if(b==='fair')s=sun+cloud(6,6,.62,'#cfd8e6');else if(b==='partlycloudy')s=`<g transform="translate(-3 -3) scale(.85)">${sun}</g>`+cloud(3,3,.85,'#d7deea');else if(b==='cloudy')s=cloud(0,0,1,'#b9c3d3');
  else if(b==='fog')s=cloud(0,-3,.9,'#9aa6b8')+'<g stroke="#c8d0dc" stroke-width="1.6" stroke-linecap="round"><path d="M4 18h16M6 21h12"/></g>';
  else{const dark=p.heavy||p.thunder;s=(p.showers?`<g transform="translate(-3 -4) scale(.7)">${sun}</g>`:'')+cloud(0,-3,.95,dark?'#7d8799':'#a9b4c5');let dr='';const n=p.light?2:p.heavy?4:3;
    for(let i=0;i<n;i++){const x=6.5+i*(11/(n-0.6||1));if(p.snow&&!p.sleet||(p.sleet&&i%2))dr+=`<circle cx="${x}" cy="20" r="1.3" fill="#eef4ff"/>`;else dr+=`<path d="M${x+0.8} 17.2l-1.4 3.6" stroke="#5aa8ff" stroke-width="1.6" stroke-linecap="round"/>`}
    s+=dr;if(p.thunder)s+='<path d="M13 13.5l-3 4.5h2.6l-1.4 4 4-5.4h-2.6z" fill="#ffd84a"/>'}
  return`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`}
const wxGroupColor=code=>{if(!code)return null;const p=wxParts(code),b=p.base;if(p.thunder)return'#b06cff';if(p.snow&&!p.sleet)return'#f2f6ff';if(p.sleet)return'#bcd2ff';if(p.rain)return p.heavy?'#2f6bff':'#5aa8ff';if(b==='fog')return'#aab4c4';if(b==='cloudy')return'#8892a6';if(b==='partlycloudy')return'#c9d27a';return p.night?'#6f7fb0':'#ffc94a'};

/* ================= astronomia (fórmulas clássicas de posição do Sol e da Lua) ================= */
const RAD=Math.PI/180,DAYMS=864e5,J1970=2440588,J2000=2451545,OBL=RAD*23.4397;
const toJ=d=>d.valueOf()/DAYMS-0.5+J1970,fromJ=j=>new Date((j+0.5-J1970)*DAYMS),toD=d=>toJ(d)-J2000;
const raOf=(l,b)=>Math.atan2(Math.sin(l)*Math.cos(OBL)-Math.tan(b)*Math.sin(OBL),Math.cos(l)),decOf=(l,b)=>Math.asin(Math.sin(b)*Math.cos(OBL)+Math.cos(b)*Math.sin(OBL)*Math.sin(l));
const sidT=(d,lw)=>RAD*(280.16+360.9856235*d)-lw;
const altOf=(H,phi,dec)=>Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H));
const solM=d=>RAD*(357.5291+0.98560028*d);
const eclL=M=>{const C=RAD*(1.9148*Math.sin(M)+0.02*Math.sin(2*M)+0.0003*Math.sin(3*M));return M+C+RAD*102.9372+Math.PI};
function sunCoords(d){const L=eclL(solM(d));return{dec:decOf(L,0),ra:raOf(L,0),L}}
function sunPos(date,lat,lng){const lw=RAD*-lng,phi=RAD*lat,d=toD(date),c=sunCoords(d),H=sidT(d,lw)-c.ra;return{alt:altOf(H,phi,c.dec)}}
function sunTimes(date,lat,lng){const lw=RAD*-lng,phi=RAD*lat,d=toD(date),n=Math.round(d-0.0009-lw/(2*Math.PI)),ds=0.0009+lw/(2*Math.PI)+n,M=solM(ds),L=eclL(M),dec=decOf(L,0);
  const Jn=J2000+ds+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);const out={noon:fromJ(Jn)};
  for(const [k,h] of [['rise',-0.833],['civ',-6]]){const w=Math.acos((Math.sin(h*RAD)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec)));
    if(isNaN(w)){out[k]=null;out[k+'E']=null;out.polar=Math.sin(phi)*Math.sin(dec)>0?'dia':'noite';continue}
    const a=0.0009+(w+lw)/(2*Math.PI)+n,Jset=J2000+a+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);out[k+'E']=fromJ(Jset);out[k]=fromJ(Jn-(Jset-Jn))}
  return out}
function moonCoords(d){const L=RAD*(218.316+13.176396*d),M=RAD*(134.963+13.064993*d),F=RAD*(93.272+13.22935*d);const l=L+RAD*6.289*Math.sin(M),b=RAD*5.128*Math.sin(F),dt=385001-20905*Math.cos(M);return{ra:raOf(l,b),dec:decOf(l,b),dist:dt}}
function moonAlt(date,lat,lng){const lw=RAD*-lng,phi=RAD*lat,d=toD(date),c=moonCoords(d),H=sidT(d,lw)-c.ra;let h=altOf(H,phi,c.dec);h+=RAD*0.017/Math.tan(h+RAD*10.26/(h+RAD*5.10));return h}
function moonIll(date){const d=toD(date||new Date()),s=sunCoords(d),m=moonCoords(d),sd=149598000,phi=Math.acos(Math.sin(s.dec)*Math.sin(m.dec)+Math.cos(s.dec)*Math.cos(m.dec)*Math.cos(s.ra-m.ra)),inc=Math.atan2(sd*Math.sin(phi),m.dist-sd*Math.cos(phi)),ang=Math.atan2(Math.cos(s.dec)*Math.sin(s.ra-m.ra),Math.sin(s.dec)*Math.cos(m.dec)-Math.cos(s.dec)*Math.sin(m.dec)*Math.cos(s.ra-m.ra));
  return{f:(1+Math.cos(inc))/2,phase:0.5+0.5*inc*(ang<0?-1:1)/Math.PI,dist:m.dist}}
function moonTimes(date,lat,lng){const t=new Date(date);t.setHours(0,0,0,0);const hc=0.133*RAD,H=h=>moonAlt(new Date(t.valueOf()+h*36e5),lat,lng)-hc;let h0=H(0),rise=null,set=null,ye;
  for(let i=1;i<=24;i+=2){const h1=H(i),h2=H(i+1),a=(h0+h2)/2-h1,b=(h2-h0)/2,xe=-b/(2*a);ye=(a*xe+b)*xe+h1;const dd=b*b-4*a*h1;let roots=0,x1=0,x2=0;
    if(dd>=0){const dx=Math.sqrt(dd)/(Math.abs(a)*2);x1=xe-dx;x2=xe+dx;if(Math.abs(x1)<=1)roots++;if(Math.abs(x2)<=1)roots++;if(x1<-1)x1=x2}
    if(roots===1){if(h0<0)rise=i+x1;else set=i+x1}else if(roots===2){rise=i+(ye<0?x2:x1);set=i+(ye<0?x1:x2)}if(rise!==null&&set!==null)break;h0=h2}
  const f=h=>h===null?null:new Date(t.valueOf()+h*36e5);return{rise:f(rise),set:f(set)}}
const PHN=p=>p<0.03||p>0.97?'Lua nova':p<0.22?'Crescente':p<0.28?'Quarto crescente':p<0.47?'Crescente gibosa':p<0.53?'Lua cheia':p<0.72?'Minguante gibosa':p<0.78?'Quarto minguante':'Minguante';
function nextPhases(from=new Date()){const out=[],T=[[0,'Lua nova'],[.25,'Quarto crescente'],[.5,'Lua cheia'],[.75,'Quarto minguante']];let t=from.valueOf(),p0=moonIll(new Date(t)).phase;
  for(let i=1;i<=24*35&&out.length<4;i++){const t1=from.valueOf()+i*36e5,p1=moonIll(new Date(t1)).phase;
    for(const [v,n] of T){const cross=v===0?(p0>0.9&&p1<0.1):(p0<v&&p1>=v);if(cross){let a=t1-36e5,b=t1;for(let k=0;k<14;k++){const m=(a+b)/2,pm=moonIll(new Date(m)).phase;const before=v===0?pm>0.5:pm<v;if(before)a=m;else b=m}out.push({n,t:new Date((a+b)/2)})}}p0=p1}
  return out}
function moonSvg(p,size=18){const r=size/2-1,c=size/2,lit='#e9edf5',dark='#2a3142';const f=Math.cos(2*Math.PI*p);const waxing=p<0.5;const rx=Math.abs(f)*r;
  const half=waxing?`M${c} ${c-r}A${r} ${r} 0 0 1 ${c} ${c+r}`:`M${c} ${c-r}A${r} ${r} 0 0 0 ${c} ${c+r}`;const term=`A${rx} ${r} 0 0 ${(waxing?f>0:f<0)?0:1} ${c} ${c-r}`;
  return`<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="${dark}"/><path d="${half}${term}Z" fill="${lit}"/><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="rgba(255,255,255,.25)"/></svg>`}
function subPoint(ra,dec,date){const d=toD(date),g=(280.16+360.9856235*d)%360;let lng=(ra/RAD-g)%360;lng=((lng+540)%360)-180;return{lat:dec/RAD,lng}}
function solsticeNear(from=new Date()){const targets=[[0,'Equinócio de março'],[90,'Solstício de junho'],[180,'Equinócio de setembro'],[270,'Solstício de dezembro']];const lon=d=>((sunCoords(toD(d)).L/RAD-180)%360+360)%360;const out=[];
  let t=from.valueOf();let l0=lon(new Date(t));for(let i=1;i<=400&&out.length<2;i++){const t1=from.valueOf()+i*DAYMS,l1=lon(new Date(t1));for(const [v,n] of targets){const cr=v===0?(l0>350&&l1<10):(l0<v&&l1>=v);if(cr){let a=t1-DAYMS,b=t1;for(let k=0;k<20;k++){const m=(a+b)/2,lm=lon(new Date(m));if(v===0?lm>180:lm<v)a=m;else b=m}out.push({n,t:new Date(b)})}}l0=l1}return out}

/* ================= estado ================= */
const K={c:{store:new Map(),sig:new Map(),marks:new Map(),items:new Map()},e:{store:new Map(),sig:new Map(),marks:new Map(),items:new Map()},p:{store:new Map(),items:new Map()},s:{store:new Map(),items:new Map()},w:{store:new Map(),items:new Map()}};
const changes=new Map();
let focus=null,hlIdx=-1,lastMeta=null,tab='c',AG=null,PV=null,SP=null,layer='t';
const filt={q:'',reg:'',tipo:'',pc:'',sev:new Set([1,2,3,4]),org:true,fen:true,aur:true};
let zb=1;const zbucket=a=>a>2.3?1:a>1.35?2:3;
const STATES=[],BYA2=new Map(),A2N=new Map(),N2A=new Map();

function normC(r){
  if(!r||typeof r!=='object'||!r.id)return null;const lat=coord(r.lat),lng=coord(r.lng);if(lat===null||lng===null)return null;
  return{id:String(r.id),titulo:String(r.titulo||r.id),pais:String(r.pais||''),regiao:String(r.regiao||'Outros'),categoria:String(r.categoria||''),fonte:String(r.fonte||''),
   severidade:Math.min(4,Math.max(1,Math.round(num(r.severidade,2)))),tendencia:String(r.tendencia||'estável'),lat,lng,local:String(r.local||''),
   resumo:String(r.resumo||''),contexto:String(r.contexto||''),atualizado:String(r.atualizado||''),inicio:String(r.inicio||''),fim:String(r.fim||''),quando:String(r.quando||''),
   eventos:arr(r.eventos).filter(e=>e&&e.texto).map(e=>({data:String(e.data||''),texto:String(e.texto),lat:coord(e.lat),lng:coord(e.lng),local:String(e.local||'')})),
   atores:arr(r.atores).map(String),numeros:arr(r.numeros).filter(n=>n&&n.r),estados:arr(r.estados).map(String),
   arcos:arr(r.arcos).filter(a=>a&&arr(a.de).length===2&&arr(a.para).length===2),paises:arr(r.paises).map(String),fontes:arr(r.fontes).filter(f=>f&&safeUrl(f.u)),
   area:arr(r.area).filter(p=>arr(p).length===2&&Number.isFinite(+p[0])&&Number.isFinite(+p[1])).map(p=>[+p[0],+p[1]])};
}
function normE(r){
  if(!r||typeof r!=='object'||!r.id)return null;const lat=coord(r.lat),lng=coord(r.lng);if(lat===null||lng===null)return null;
  return{id:String(r.id),sigla:String(r.sigla||r.id).slice(0,10),nome:String(r.nome||r.id),tipo:String(r.tipo||'Organização internacional'),lat,lng,local:String(r.local||''),
   resumo:String(r.resumo||''),papel:String(r.papel||''),crises:arr(r.crises).map(String),atualizado:String(r.atualizado||''),
   verificado:String(r.verificado||''),eventos:arr(r.eventos).filter(e=>e&&e.texto).map(e=>({data:String(e.data||''),texto:String(e.texto),u:safeUrl(e.u)||''})),
   prio:Math.min(3,Math.max(1,Math.round(num(r.prio,2)))),presencas:arr(r.presencas).filter(p=>p&&coord(p.lat)!==null&&coord(p.lng)!==null).map(p=>({lat:+p.lat,lng:+p.lng,local:String(p.local||''),texto:String(p.texto||'')})),
   fontes:arr(r.fontes).filter(f=>f&&safeUrl(f.u))};
}

/* ================= tempo: acesso aos dados ================= */
/* agora.json: cada série é um texto em base 91 (o formato está em coletor/LEIA.md) */
const b91=(s,i)=>{const c=s.charCodeAt(i)-35;return c>57?c-1:c};
const desc2=(s,o=0)=>{const r=new Array(s.length>>1);for(let i=0;i<r.length;i++)r[i]=b91(s,i*2)*91+b91(s,i*2+1)-o;return r},desc1=(s,m=1)=>{const r=new Array(s.length);for(let i=0;i<r.length;i++)r[i]=b91(s,i)*m;return r};
function cellOf(s){const L=AG&&AG.cel;if(!L)return null;let c=L[s.c];if(Array.isArray(c)){const n=c[0].length/2,z=()=>new Array(n).fill(0);c=L[s.c]={t0:c[7]||AG.t0,u:c[6]?desc1(c[6],.2):null,t:desc2(c[0],1000),s:desc1(c[1]),p:c[2]?desc2(c[2]):z(),w:desc2(c[3]),d:desc1(c[4],4),g:c[5]?desc2(c[5]):null}}return c||null}
const hourIdx=cel=>{if(!cel)return 0;const t=cel.t||(cel.H&&cel.H.t)||[];return Math.max(0,Math.min(t.length-1,Math.floor((Date.now()-new Date(cel.t0))/36e5)))};
function nowOf(s){const c=cellOf(s);if(!c||!c.t||!c.t.length)return null;const i=hourIdx(c);return{t:c.t[i]/10,s:AG.sym[c.s[i]]||'',p:(c.p[i]||0)/10,w:(c.w[i]||0)/10*3.6,d:c.d?c.d[i]:null,g:c.g&&c.g[i]?c.g[i]/10*3.6:null,...(()=>{const q=AR&&AR.q&&AR.q[s.c],x={q:q?q[0]:null,qe:q?q[1]:null,pm25:q?q[2]:null,pm10:q?q[3]:null,o3:q?q[4]??null:null,no2:q?q[5]??null:null,dust:q?q[6]??null:null,uv:c.u?c.u[i]:null};
    if(q&&q[8]&&AR.t0){const L=q[8],k=Math.min(L.length/2-1,Math.max(0,Math.round((Date.now()-new Date(AR.t0))/108e5)));x.q=b91(L,k*2)*91+b91(L,k*2+1)}return x})(),i}}
function layerVal(s){const n=nowOf(s);if(!n)return null;return layer==='t'?n.t:layer==='p'?n.p:layer==='w'?n.w:layer==='q'?n.q:layer==='u'?n.uv:layer==='s'?n.s:null}
function layerColor(s){const v=layerVal(s);if(v===null||v===undefined)return null;return layer==='s'?wxGroupColor(v):COLF[layer](v)}
const tz=s=>{try{return new Intl.DateTimeFormat('pt-BR',{timeZone:s.tz,hour:'2-digit',minute:'2-digit'})}catch(e){return null}};
const localTime=(s,d=new Date())=>{try{return d.toLocaleTimeString('pt-BR',{timeZone:s.tz,hour:'2-digit',minute:'2-digit'})}catch(e){return d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}};
const localDay=(s,d)=>{try{return d.toLocaleDateString('pt-BR',{timeZone:s.tz,weekday:'short',day:'2-digit'}).replace('.','')}catch(e){return d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit'})}};
const tfmt=v=>v===null||v===undefined?'–':`${nf(v,0)}°`;
const dirName=d=>['N','NNE','NE','ENE','L','ELE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'][Math.round(((d%360)+360)%360/22.5)%16];

/* ================= globo (motor próprio em js/motor.js) ================= */
let M,semGL=false;
try{M=Motor.criar($('#globe'),{leve:LO})}
catch(e){ /* sem WebGL 2: painel, buscas e fichas continuam funcionando */
  semGL=true;console.warn('globo 3D indisponível',e.message);const base={W:innerWidth,H:innerHeight,altitude:2.35,oculto:{},leve:true,ocupada:false,camera:null};
  M=new Proxy(base,{get:(t,k)=>k in t?t[k]:k==='vista'?()=>({lat:4,lng:-38,altitude:2.35}):k==='coordTela'?()=>({x:innerWidth/2,y:innerHeight/2,vis:true}):()=>null,set:(t,k,v)=>{t[k]=v;return true}});
  M.em=()=>M;document.body.classList.add('semgl')}
/* paleta dos glifos num único mapa, lido pela placa de vídeo */
const GLN=Object.keys(GL),glifo=c=>Math.max(0,GLN.indexOf(GLN.includes(c)?c:ALERT));
function atlasGlifos(){const c=document.createElement('canvas'),L=96;c.width=L*6;c.height=L*4;const x=c.getContext('2d');x.strokeStyle='#fff';x.lineWidth=2.5;x.lineCap=x.lineJoin='round';
  GLN.forEach((n,i)=>{x.setTransform(L/24*.86,0,0,L/24*.86,(i%6)*L+L*.07,Math.floor(i/6)*L+L*.07);for(const m of GL[n].matchAll(/ d="([^"]+)"/g))x.stroke(new Path2D(m[1]))});M.atlas(c)}
/* estrelas reais (catálogo HYG), planetas e Sol na posição de agora */
let ESTR=null;const corBV=b=>{const t=Math.max(-.3,Math.min(1.8,b));return t<0?'#a9c4ff':t<.3?'#dbe6ff':t<.6?'#fff6ea':t<1?'#ffe2b8':t<1.4?'#ffcb92':'#ffb07a'};
function ceuFundo(){const now=new Date(),L=[];if(ESTR){const e=ESTR.e,lim=LO?50:58;for(let i=0;i<e.length;i+=4){const m=e[i+2]/10;if(e[i+2]>lim)continue;const f=Math.pow(10,-.4*(m-1));L.push({dir:Motor.dir(e[i+1]/100,e[i]/100),cor:corBV(e[i+3]/10),a:Math.min(1,.42+Math.pow(f,.42)*.8),par:[Math.max(2.3,Math.min(8.5,2.4+Math.pow(f,.36)*3.8)),0]})}}
  for(const p of planets(now)){if(p.mag>3)continue;L.push({dir:Motor.dir(p.dec/RAD,p.ra/RAD),cor:p.n==='Marte'?'#ffb08a':p.n==='Júpiter'?'#ffe9c8':p.n==='Saturno'?'#ffe2a8':'#fffbe8',a:1,par:[5.4-p.mag*.55,1]})}
  const s=sunCoords(toD(now));L.push({dir:Motor.dir(s.dec/RAD,s.ra/RAD),cor:'#fff1cf',a:1,par:[LO?170:230,2]});M.pontos('ceu',L,2)}
const VISAO=()=>({lat:4,lng:-38,altitude:innerWidth<innerHeight?1.95:2.3});
const sunNow=sun();M.vista({lat:12,lng:sunNow.lng+150,altitude:7});
const stopAuto=()=>{M.girar=false};
/* sol real */
function sun(d=new Date()){
  const day=(d-Date.UTC(d.getUTCFullYear(),0,0))/864e5,decl=-23.44*Math.cos(2*Math.PI/365*(day+10));
  const b=2*Math.PI*(day-81)/364,eot=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b);
  const h=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600;let lng=-15*(h-12+eot/60);lng=((lng+540)%360)-180;return{lat:decl,lng};
}
const astroEl={sun:Object.assign(document.createElement('div'),{className:'astro',innerHTML:'<span class="sun"></span><span>Sol a pino</span>'}),moon:Object.assign(document.createElement('div'),{className:'astro moon'})};
const astroD={sun:{lat:0,lng:0,alt:.03,el:astroEl.sun},moon:{lat:0,lng:0,alt:.03,el:astroEl.moon}};
function placeSun(){
  const now=new Date(),s=sun(now),g=(280.16+360.9856235*toD(now))%360*RAD;M.sol(s.lat,s.lng,g);
  Object.assign(astroD.sun,{lat:s.lat,lng:s.lng});const m=moonCoords(toD(now)),mp=subPoint(m.ra,m.dec,now),il=moonIll(now);Object.assign(astroD.moon,{lat:mp.lat,lng:mp.lng});
  const t=`${moonSvg(il.phase,16)}<span>Lua a pino · ${nf(il.f*100)}%</span>`;if(astroEl.moon._t!==t){astroEl.moon._t=t;astroEl.moon.innerHTML=t;$('#moonchip').innerHTML=`${moonSvg(il.phase,16)}<span>${esc(PHN(il.phase))} ${nf(il.f*100)}%</span>`}
  $('#clock').textContent=now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' · luz solar real';desenhaTerminador();
}
let started=false;
function start(){if(started)return;started=true;document.body.classList.add('go');ajustaCentro();
  M.vista(VISAO(),2600);setTimeout(()=>{if(!focus&&!tourT)M.girar=true},3600)}
/* o centro da Terra desvia do painel lateral, para nada ficar encoberto */
function ajustaCentro(){const s=$('#side'),lado=innerWidth>980&&!s.classList.contains('min');const y=focus&&innerWidth>720?Math.max(16,Math.min(innerHeight*.36,hdrB+balH+26-innerHeight/2)):innerWidth>720?16:focus?-innerHeight*.2:0;M.desloca(lado?-s.offsetWidth/2:0,y)}
addEventListener('resize',ajustaCentro);
M.em('pronto',start).em('refazer',()=>{atlasGlifos();sujaCamada();desenhaAurora();placeSun()});setTimeout(start,semGL?0:6000);
M.em('toque',()=>{stopAuto();stopTour();clearTimeout(idleT)}).em('solta',()=>idle()).em('direito',()=>resetView()).em('pesado',()=>{if(!LO&&!QSAVED&&!escolheu)modoLeve(true,true)});
M.velocidade=1.6;
/* fronteiras, países sob o cursor e máscara de terra/mar: um só desenho dos polígonos */
let countries=[],TOPO=null;const idW=1440,idH=720;let idMap=null;
/* anel de coordenadas -> caminho no mapa plano; os que cruzam o meridiano 180° são desdobrados e repetidos nas duas bordas */
const tracaPais=(x,f,W,H,junta)=>{if(!junta)x.beginPath();const P=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const p of P)for(const r of p){let o=0,ant=null,cruza=false;const Q=r.map(([lo,la])=>{if(ant!==null){if(lo-ant>180){o-=360;cruza=true}else if(lo-ant<-180){o+=360;cruza=true}}ant=lo;return[(lo+o+180)/360*W,(90-la)/180*H]});
    if(cruza&&Math.abs(Q[Q.length-1][0]-Q[0][0])>W/2){const y=Q[0][1]>H/2?H+4:-4;Q.push([Q[Q.length-1][0],y],[Q[0][0],y])}
    for(const d of cruza?[-W,0,W]:[0]){Q.forEach(([a,b],i)=>i?x.lineTo(a+d,b):x.moveTo(a+d,b));x.closePath()}}};
function montaPaises(){const c=document.createElement('canvas');c.width=idW;c.height=idH;const x=c.getContext('2d',{willReadFrequently:true});countries.forEach((f,i)=>{const n=i+1;x.fillStyle=x.strokeStyle=`rgb(${n},${n*7%251},${n*13%241})`;tracaPais(x,f,idW,idH);x.fill('evenodd');x.lineWidth=.6;x.stroke()});
  const d=x.getImageData(0,0,idW,idH).data;idMap=new Uint8Array(idW*idH);for(let i=0;i<idMap.length;i++){const n=d[i*4];if(n&&d[i*4+3]>250&&d[i*4+1]===n*7%251&&d[i*4+2]===n*13%241)idMap[i]=n}}
const pix=(la,lo)=>Math.min(idH-1,Math.max(0,Math.floor((90-la)/180*idH)))*idW+((Math.floor((lo+180)/360*idW)%idW)+idW)%idW;
const paisEm=(la,lo)=>idMap?countries[idMap[pix(la,lo)]-1]||null:null;
const ehMar=(la,lo)=>!idMap||!idMap[pix(la,lo)];
fetch('countries-110m.json').then(r=>r.json()).then(t=>{TOPO=t;countries=topojson.feature(t,t.objects.countries).features;montaPaises();
  const F=new Motor.Fitas();for(const l of topojson.mesh(t,t.objects.countries).coordinates)F.linha(l.map(([o,a])=>[a,o]),{cor:'rgba(214,226,255,.42)',w:1.05,alt:.0012,passo:6});M.fitas('fronteira',F);sujaCamada();flush();campos()}).catch(()=>{});
fetch('estrelas.json').then(r=>r.json()).then(j=>{ESTR=j;ceuFundo()}).catch(()=>ceuFundo());
/* cursor: etiqueta do que está embaixo */
const hov=$('#hov');let hovK='';
M.em('sobre',(o,x,y)=>{let k='',h='';if(x===undefined||(focus&&!o&&!0)){k=''}
  if(o){k=o.k+o.id;h=o.dica?o.dica():''}
  else if(x!==undefined){const p=M.deTela(x,y),f=p&&paisEm(p.lat,p.lng);if(f){k='p'+f.properties.name;h=dicaPais(f)}}
  if(!h){if(hovK){hovK='';hov.style.display='none'}return}
  if(k!==hovK){hovK=k;hov.innerHTML=h;hov.style.display='block'}
  const w=hov.offsetWidth,a=hov.offsetHeight;hov.style.translate=`${Math.min(innerWidth-w-8,x+16)}px ${y+a+26>innerHeight?y-a-12:y+16}px`});
M.em('toque',()=>{if(hovK){hovK='';hov.style.display='none'}});
const dicaPais=f=>{const n=f.properties.name,p=K.p.store.get(n);if(!p&&n==='Antarctica')return'';const cs=crisesOfP(n),r=cs.reduce((m,c)=>Math.max(m,c.severidade),0);const temps=(BYA2.get(p&&p.a2)||[]).map(nowOf).filter(Boolean).map(x=>x.t);
  return`<b>${esc(p?p.label:n)}</b><br>${temps.length?`${tfmt(Math.min(...temps))} a ${tfmt(Math.max(...temps))} agora<br>`:''}${r?`${SEV[r].n} · ${cs.length} evento${cs.length>1?'s':''} ou alerta${cs.length>1?'s':''}`:'Sem evento ativo no monitoramento'}`};
M.em('clique',(o,co)=>{if(o){if(o.k==='c')openFocus('c',o.cid||o.id,o.idx??-1);else if(o.k)openFocus(o.k,o.id);return}
  if(!co){if(focus)closeFocus();return}
  const near=M.altitude<1.1?nearestState(co.lat,co.lng,90):null;if(near){openFocus('s',near.id);return}
  const f=paisEm(co.lat,co.lng);if(f&&K.p.store.has(f.properties.name)&&!(focus&&focus.k==='p'&&focus.id===f.properties.name)){openFocus('p',f.properties.name);return}
  if(focus){closeFocus();return}oceanClick(co)});
function nearestState(lat,lng,maxkm){let best=null,bd=1e9;for(const s of STATES){if(Math.abs(s.lat-lat)>3)continue;const d=dist(lat,lng,s.lat,s.lng);if(d<bd){bd=d;best=s}}return bd<=maxkm?best:null}
function stateLabel(s){const n=nowOf(s);return`<div class="hst">${n?wxIcon(n.s,'wxi').replace('<svg','<svg width="30" height="30"'):''}<div><b>${esc(s.n)}</b> <span>${esc(s.pais)}</span><br>${n?`<b class="g">${tfmt(n.t)}</b> · ${esc(wxText(n.s))}${n.p?` · ${nf(n.p,1)} mm`:''}`:'sem dados'}<br><small>${esc(localTime(s))} local</small></div></div>`}

/* ---------- camada de dados: campo contínuo interpolado + países com alerta ---------- */
let camadaT=0,GRD={},gradeSig='',camadaSig='';const cvCam=document.createElement('canvas');
const CAMPO=new Set(['t','p','w','q','u']);
const sujaCamada=()=>{camadaSig='';clearTimeout(camadaT);camadaT=setTimeout(desenhaCamada,60)};
/* um ponto por célula de previsão em terra e um por ponto da grade oceânica */
let CELP=null;const celPts=()=>{if(CELP)return CELP;const seen=new Set();CELP=[];for(const s of STATES)if(!seen.has(s.c)){seen.add(s.c);CELP.push(s)}return CELP};
async function campos(){if(!AG||!STATES.length||!MV)return;const h=Math.floor(Date.now()/36e5),sig=[AG.atualizado,MV.atualizado,AR&&AR.atualizado,h].join('|');if(sig===gradeSig)return;gradeSig=sig;
  const vento=[],temp=[],chuva=[],ar=[],hi=mvIdx();
  for(const s of celPts()){const n=nowOf(s);if(!n)continue;const o={lat:s.lat,lng:s.lng,r:560};temp.push({...o,v:[n.t]});chuva.push({...o,r:420,v:[n.p]});if(n.d!=null){const a=(n.d+180)*RAD;vento.push({...o,v:[n.w*Math.sin(a),n.w*Math.cos(a),n.w]})}if(n.q!=null||n.uv!=null)ar.push({...o,v:[n.q??0,n.uv??0]})}
  MV.v.forEach((p,i)=>{const w=windAt(p,hi);if(!w)return;const [la,lo]=MV.pts[i],k=w[0]/10*3.6,a=(w[1]+180)*RAD,o={lat:la,lng:lo,r:1050};if(w[2]!=null)temp.push({...o,v:[w[2]/10]});vento.push({...o,v:[k*Math.sin(a),k*Math.cos(a),k]})});
  const g={vento:await Motor.grade(vento,3,2)};g.temp=await Motor.grade(temp,1,2);g.chuva=await Motor.grade(chuva,1,1.5);g.ar=ar.length?await Motor.grade(ar,2,2):null;
  if(gradeSig!==sig)return;GRD=g;sujaCamada();ovFeito.vento='';flush()}
function campoImg(l){const R={t:['temp',0],p:['chuva',0],w:['vento',2],q:['ar',0],u:['ar',1]}[l],G=GRD[R[0]];if(!G)return null;const im=new ImageData(G.W,G.H),d=im.data,f=COLF[l],lim=l==='t'||l==='w'?[700,1500]:[200,430];
  for(let o=0;o<G.W*G.H;o++){const dm=G.d[o];if(dm>=lim[1])continue;const v=G.g[o*G.n+R[1]];let a=dm<=lim[0]?1:1-(dm-lim[0])/(lim[1]-lim[0]);if(l==='p')a*=Math.min(1,Math.max(0,(v-.05)/.6));if(l==='u')a*=Math.min(1,v/1.5);if(l==='w')a*=Math.min(1,.35+v/60);const c=Motor.cor(f(v));d[o*4]=c[0];d[o*4+1]=c[1];d[o*4+2]=c[2];d[o*4+3]=a*255}
  const c=document.createElement('canvas');c.width=G.W;c.height=G.H;c.getContext('2d').putImageData(im,0,0);return c}
function riscoPaises(){const m=new Map();for(const [n,ids] of cIdx){let v=0;for(const id of ids){const c=K.c.store.get(id);if(c&&visC(c))v=Math.max(v,c.severidade)}if(v)m.set(n,v)}return m}
function desenhaCamada(){const m=riscoPaises(),sig=layer+'|'+gradeSig+'|'+LO+'|'+[...m].join();if(sig===camadaSig||semGL)return;camadaSig=sig;const W=LO?1024:2048,H=W/2;if(cvCam.width!==W){cvCam.width=W;cvCam.height=H}
  const x=cvCam.getContext('2d');x.clearRect(0,0,W,H);
  if(CAMPO.has(layer)){const im=campoImg(layer);if(im){x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
      x.save();x.beginPath();for(const f of countries)tracaPais(x,f,W,H,true);x.clip('evenodd');x.globalAlpha=layer==='p'?.75:layer==='t'?.50:.55;x.drawImage(im,0,0,W,H);x.restore();x.globalAlpha=1}}
  for(const f of countries){const v=m.get(f.properties.name);if(!v||v<2)continue;tracaPais(x,f,W,H);x.fillStyle=hexA(SEV[v].c,CAMPO.has(layer)?.10:.17);x.fill('evenodd');if(v>=3){x.strokeStyle=hexA(SEV[v].c,.55);x.lineWidth=W/1400;x.stroke()}}
  M.camada(cvCam)}
/* pontos dos Estados: uma única chamada de desenho para os 4.600 */
let estSig='';
function pontosEstados(){const h=Math.floor(Date.now()/36e5),sig=[layer,AG&&AG.atualizado,AR&&AR.atualizado,h,STATES.length,LO].join('|');if(sig===estSig)return;estSig=sig;const L=[];
  if(layer&&AG)for(const s of STATES){const c=layerColor(s);if(!c)continue;const seco=layer==='p'&&layerVal(s)<.1;L.push({k:'s',id:s.id,lat:s.lat,lng:s.lng,alt:.002,cor:seco?'#5a6478':c,a:seco?.55:.95,par:[layer==='s'?6:4.8,0,0],raio:6,dica:()=>stateLabel(s)})}
  M.pontos('estado',L,3);M.alvos('est',L);legendScale()}
/* auroras: grade da NOAA; se a coleta já envelheceu, oval estimado pelo Kp previsto */
const kpPrevisto=(t=Date.now())=>{const L=arr(SP&&SP.kpPrev);let v=null;for(const [d,k] of L){const a=new Date(d+'Z').valueOf();if(t>=a&&t<a+108e5)v=k}return v};
function kpValor(){if(!SP)return null;const idade=(Date.now()-new Date(SP.atualizado))/36e5,u=arr(SP.kp).slice(-1)[0];
  if(idade<3.5){const v=Math.max(Number.isFinite(+SP.kpAgora)&&SP.kpAgora!==null?+SP.kpAgora:-1,u?+u[1]:-1);if(v>=0)return{v,tipo:'medido'}}
  const p=kpPrevisto();return p!==null?{v:p,tipo:'previsto'}:u?{v:+u[1],tipo:'última coleta'}:null}
function desenhaAurora(){if(!filt.aur||!SP){M.aurora(null);return}const W=360,H=181;let f=new Float32Array(W*H);const idade=SP.aurora&&SP.aurora.previsao?(Date.now()-new Date(SP.aurora.previsao))/36e5:99;
  if(idade<3&&SP.aurora.pts.length){for(const [la,lo,p] of SP.aurora.pts){const j=Math.round(90-la),i=((Math.round(lo)+180)%360+360)%360,v=Math.min(1,p/65);f[j*W+i]=Math.max(f[j*W+i],v);f[j*W+(i+1)%W]=Math.max(f[j*W+(i+1)%W],v)}}
  else{const k=kpValor();if(!k)return M.aurora(null);const s=sun(),kv=k.v,larg=2.6+kv*.35,forca=Math.min(1,.16+kv*.095);
    for(const [pla,plo,sg] of [[80.7,-72.7,1],[-80.7,107.3,-1]])for(let j=0;j<H;j++){const la=90-j;if(la*sg<38)continue;for(let i=0;i<W;i++){const lo=i-180,ml=90-dist(la,lo,pla,plo)/111.2,noite=(1-Math.cos((lo-s.lng)*RAD))/2,c=69.5-2.1*kv+(1-noite)*4.5;const g=Math.exp(-Math.pow((ml-c)/larg,2))*(.35+.65*noite)*forca;if(g>.02)f[j*W+i]=g}}}
  for(let r=0;r<2;r++){const g=new Float32Array(W*H);for(let j=1;j<H-1;j++)for(let i=0;i<W;i++){const a=(i+1)%W,b=(i+W-1)%W;g[j*W+i]=(f[j*W+i]*4+(f[j*W+a]+f[j*W+b]+f[(j-1)*W+i]+f[(j+1)*W+i])*2+f[(j-1)*W+a]+f[(j-1)*W+b]+f[(j+1)*W+a]+f[(j+1)*W+b])/16}f=g}
  M.aurora(Uint8Array.from(f,v=>Math.min(255,v*255)),W,H)}

/* ================= Estados e países ================= */
const DN=(()=>{try{return new Intl.DisplayNames(['pt-BR'],{type:'region'})}catch(e){return null}})();
const PTFIX={CD:'RD Congo',CG:'Congo-Brazzaville',MM:'Mianmar',BF:'Burkina Faso',CZ:'Tchéquia',PS:'Palestina',TL:'Timor-Leste',CI:'Costa do Marfim'};
const pname=p=>{if(p.pt)return p.pt;if(PTFIX[p.a2])return PTFIX[p.a2];if(p.a2&&DN){try{const n=DN.of(p.a2);if(n&&n!==p.a2)return n}catch(e){}}return p.n};
const CONT=['América do Sul','América do Norte','Europa','Oriente Médio','África','Ásia','Oceania','Antártida','Ártico'];
let cIdx=new Map(),idxDirty=true;
function rebuildIdx(){cIdx=new Map();for(const c of K.c.store.values()){for(const a2 of c.paises){const n=A2N.get(a2);if(!n)continue;const l=cIdx.get(n)||[];if(!l.includes(c.id))l.push(c.id);cIdx.set(n,l)}}idxDirty=false}
const crisesOfP=n=>(cIdx.get(n)||[]).map(id=>K.c.store.get(id)).filter(Boolean);
const riskOf=n=>crisesOfP(n).reduce((m,c)=>Math.max(m,c.severidade),0);
const crisesOfS=s=>[...K.c.store.values()].filter(c=>c.estados.includes(s.id)||(c.categoria!==ALERT&&dist(s.lat,s.lng,c.lat,c.lng)<(c.categoria==='Terremoto'?60+c.severidade*90:400))).sort((a,b)=>b.severidade-a.severidade);
fetch('paises.json').then(r=>r.json()).then(l=>{for(const p of arr(l)){if(!p||!p.n||!Number.isFinite(+p.lat))continue;p.label=pname(p);p.id=p.n;K.p.store.set(p.n,p);if(p.a2&&!A2N.has(p.a2))A2N.set(p.a2,p.n);N2A.set(p.n,p.a2)}idxDirty=true;flush()}).catch(()=>{});
fetch('estados.json').then(r=>r.json()).then(l=>{for(const s of arr(l)){if(!s||!s.id||!Number.isFinite(+s.lat))continue;s.lat=+s.lat;s.lng=+s.lng;STATES.push(s);K.s.store.set(s.id,s);const b=BYA2.get(s.a2)||[];b.push(s);BYA2.set(s.a2,b)}CELP=null;flush();campos()}).catch(()=>st('warn','Falha ao carregar os Estados'));
/* ================= visibilidade e camadas ================= */
const qhit=h=>!filt.q||h.toLowerCase().includes(filt.q);
const regOk=c=>!filt.reg||(filt.reg==='__BR'?c.paises.includes('BR'):filt.reg==='__AL'?c.categoria===ALERT:filt.reg==='__NA'?c.categoria!==ALERT:c.regiao===filt.reg);
function visC(c){return filt.sev.has(c.severidade)&&regOk(c)&&qhit(c.titulo+' '+c.pais+' '+c.local+' '+c.categoria+' '+c.atores.join(' ')+' '+c.resumo+' '+c.fonte)}
function visE(e){const g=typ(e.tipo).g;if(g==='org'&&!filt.org)return false;if(g==='fen'&&!filt.fen)return false;if(filt.tipo&&e.tipo!==filt.tipo)return false;
  if(filt.reg&&!e.crises.some(id=>{const c=K.c.store.get(id);return c&&regOk(c)}))return false;return qhit(e.sigla+' '+e.nome+' '+e.tipo+' '+e.resumo+' '+e.local)}
const entsOf=cid=>[...K.e.store.values()].filter(e=>e.crises.includes(cid));
function related(){
  if(!focus)return null;const s={c:new Set(),e:new Set()};
  if(focus.k==='c'){s.c.add(focus.id);entsOf(focus.id).forEach(e=>s.e.add(e.id))}
  else if(focus.k==='p'){crisesOfP(focus.id).forEach(c=>{s.c.add(c.id);entsOf(c.id).forEach(e=>s.e.add(e.id))})}
  else if(focus.k==='s'){const st=K.s.store.get(focus.id);if(st)crisesOfS(st).forEach(c=>{s.c.add(c.id);entsOf(c.id).forEach(e=>s.e.add(e.id))})}
  else if(focus.k==='w'){if(K.c.store.has('d-'+focus.id))s.c.add('d-'+focus.id)}
  else{s.e.add(focus.id);(K.e.store.get(focus.id)?.crises||[]).forEach(id=>s.c.add(id))}
  return s;
}
const mrcObj=new Map(),altMrc=c=>c.severidade>=3&&c.categoria!==ALERT?.012+c.severidade*.011:.006;
/* etiquetas HTML ficam só para órgãos, fenômenos, astros e temperaturas do país em foco */
function mkEnt(e){const b=document.createElement('button');b.className='ek';b.type='button';b.innerHTML='<span class="tip"></span><span class="sg"></span><span class="st"></span><span class="ft"></span>';b.addEventListener('click',()=>openFocus('e',e.id));return b}
const tkPool=new Map();
function tempTags(){
  if(!focus||(focus.k!=='p'&&focus.k!=='s')||!AG)return[];let sts=[];
  if(focus.k==='p'){const a2=N2A.get(focus.id);sts=(BYA2.get(a2)||[])}else{const s0=K.s.store.get(focus.id);if(!s0)return[];sts=(BYA2.get(s0.a2)||[]).filter(s=>dist(s.lat,s.lng,s0.lat,s0.lng)<900)}
  const max=LO?32:60;if(sts.length>max){sts=[...sts].sort((a,b)=>(b.area||0)-(a.area||0)).slice(0,max);if(focus.k==='s'&&!sts.some(s=>s.id===focus.id))sts.push(K.s.store.get(focus.id))}
  return sts.map(s=>{let d=tkPool.get(s.id);if(!d){const el=document.createElement('button');el.type='button';el.className='tk';el.addEventListener('click',()=>openFocus('s',s.id));d={lat:s.lat,lng:s.lng,alt:.012,el};tkPool.set(s.id,d)}
    const n=nowOf(s),t=n?tfmt(n.t):'–';if(d.t!==t){d.t=t;d.el.style.setProperty('--t',n?COLF.t(n.t):'#888');d.el.innerHTML=`${t}<span class="tip">${esc(s.n)} · ${esc(n?wxText(n.s):'')}</span>`}d.el.classList.toggle('on',focus.k==='s'&&focus.id===s.id);return d})}
function etiquetas(R){const L=[astroD.sun,astroD.moon,...satData()],ek=[];
  for(const [id,m] of K.e.marks){const e=K.e.store.get(id),lig=R&&R.e.has(id);if(!(visE(e)||lig))continue;if(!lig&&!filt.q&&!filt.tipo&&!filt.reg&&e.prio>zb)continue;if(R&&!lig&&LO)continue;
    const t=typ(e.tipo),el=m.el,sig=e.sigla+t.c+e.nome;if(el._s!==sig){el._s=sig;el.dataset.g=t.g;el.style.setProperty('--t',t.c);el.querySelector('.sg').textContent=e.sigla;el.querySelector('.tip').textContent=`${e.nome} · ${e.tipo}`;el.setAttribute('aria-label',`${e.nome} (${e.tipo})`)}
    el.classList.toggle('dim',!!R&&!lig);el.classList.toggle('on',!!focus&&focus.k==='e'&&focus.id===id);m.datum.fixo=lig;m.datum.prio=e.prio+(t.g==='fen'?0:.5);ek.push(m.datum)}
  M.rotulos(L.concat(ek.sort((a,b)=>a.prio-b.prio),tempTags()))}
function marcas(R){const L=[];
  for(const c of K.c.store.values()){let m=mrcObj.get(c.id);if(!m){m={k:'c',id:c.id,dica:()=>{const v=K.c.store.get(c.id);return v?`<b>${esc(v.titulo)}</b><br>${esc(SEV[v.severidade].n)} · ${esc(v.categoria)} · ${esc(v.fonte)}${m.junto?`<br><small>+${m.junto} por perto; aproxime para separar</small>`:''}`:''}};mrcObj.set(c.id,m)}
    const lig=R&&R.c.has(c.id),foco=focus&&focus.k==='c'&&focus.id===c.id,s=c.severidade,nat=c.categoria!==ALERT;m.lat=c.lat;m.lng=c.lng;m.alt=altMrc(c);m.cor=SEV[s].c;m.raio=[0,6.6,8.2,10,12.5][s]+(foco?3:0);
    m.par=[m.raio,glifo(c.categoria),foco?2:s===4&&nat?1:0,(Math.abs(c.lat*7+c.lng)%1)];m.some=!(visC(c)||lig);m.fraco=!!R&&!lig;m.fixo=foco||(lig&&R.c.size<40);L.push([m,(foco?100:0)+(lig?50:0)+s*2+(nat?1:0)])}
  for(const id of [...mrcObj.keys()])if(!K.c.store.has(id))mrcObj.delete(id);
  M.marcadores(L.sort((a,b)=>b[1]-a[1]).map(x=>x[0]))}
let fq=0;
function flush(ja){if(ja){atualiza();return}if(!fq)fq=requestAnimationFrame(atualiza)}
function atualiza(){if(fq){cancelAnimationFrame(fq);fq=0}
  if(idxDirty&&K.p.store.size)rebuildIdx();const R=related(),vis=[...K.c.store.values()].filter(visC);
  marcas(R);etiquetas(R);pontosAgua(R);desenhaFoco(R,vis);pontosEstados();camadasGlobo();sujaCamada();renderIndex();renderLists();M.acorda()}

/* ================= aplicar dados (só o que mudou) ================= */
function diff(o,n){
  const out=[];if(!o)return out;
  if(o.severidade!==n.severidade)out.push(`Gravidade: ${SEV[o.severidade].n} → ${SEV[n.severidade].n}`);
  if(o.tendencia!==n.tendencia)out.push(`Tendência: ${TEND[o.tendencia]||o.tendencia} → ${TEND[n.tendencia]||n.tendencia}`);
  const old=new Set(o.eventos.map(e=>e.data+e.texto));const nov=n.eventos.filter(e=>!old.has(e.data+e.texto));
  if(nov.length)out.push(`${nov.length} novo${nov.length>1?'s':''} registro${nov.length>1?'s':''}: ${nov[0].texto}`);
  if(o.resumo!==n.resumo&&!nov.length)out.push('Resumo revisado');
  if(o.lat!==n.lat||o.lng!==n.lng)out.push('Posição atualizada');
  if(n.crises&&o.crises&&n.crises.join()!==o.crises.join())out.push('Ligações com eventos atualizadas');
  return out;
}
function upsert(k,raw,announce){
  const S=K[k],v=k==='c'?normC(raw):normE(raw);if(!v)return null;
  const s=JSON.stringify(v),old=S.store.get(v.id);if(old&&S.sig.get(v.id)===s)return v.id;
  S.store.set(v.id,v);S.sig.set(v.id,s);if(k==='c')idxDirty=true;
  let m=k==='e'?S.marks.get(v.id):null;
  if(k==='e'&&!m){m={el:mkEnt(v),datum:{lat:v.lat,lng:v.lng,alt:.02,caixa:[11+v.sigla.length*3.6,30]}};m.datum.el=m.el;S.marks.set(v.id,m)}
  if(m){m.datum.lat=v.lat;m.datum.lng=v.lng}
  if(!old){if(announce)log(k==='c'?`Novo no mapa: ${v.titulo}`:`Novo sistema: ${v.nome}`,k,v.id)}
  else{const d=diff(old,v);if(announce&&d.length){changes.set(k+v.id,{t:new Date().toISOString(),items:d});log(`${k==='c'?v.titulo:v.nome}: ${d[0]}`,k,v.id);flashItem(k,v.id)}}
  if(focus&&focus.k===k&&focus.id===v.id){renderBalloon();if(announce)$('#balloon').classList.add('fresh')}
  return v.id;
}
function remove(k,id,announce){
  const S=K[k],v=S.store.get(id);if(!v)return;
  S.store.delete(id);S.sig.delete(id);S.marks.delete(id);if(k==='c')idxDirty=true;const li=S.items.get(id);if(li){li.remove();S.items.delete(id)}
  if(announce)log(`Encerrado: ${v.titulo||v.nome}`);if(focus&&focus.k===k&&focus.id===id)closeFocus();
}
function reconcile(k,list,announce){
  const ids=new Set();for(const r of arr(list)){const id=upsert(k,r,announce);if(id)ids.add(id)}
  for(const id of [...K[k].store.keys()])if(!ids.has(id))remove(k,id,announce);flush();
}

/* ================= painel ================= */
let ordC='',ordE='',ordS='';const grpEl=new Map();
const visP=(p,r)=>{if(filt.pc==='__crise'&&!r)return false;if(filt.pc&&!filt.pc.startsWith('__')&&!filt.pc.startsWith('a2:')&&p.cont!==filt.pc)return false;return qhit(p.label+' '+p.n+' '+p.cont)};
function stateRow(s,extra){let li=K.s.items.get(s.id);
  if(!li){li=document.createElement('li');li.innerHTML='<button class="item" type="button"><span class="sw"></span><span><h3></h3><p></p></span><span class="tv"></span></button>';
    li.firstChild.addEventListener('click',()=>{openFocus('s',s.id);if(innerWidth<=720)toggleSide(false)});K.s.items.set(s.id,li)}
  const b=li.firstChild,n=nowOf(s),cs=crisesOfS(s),r=cs.reduce((m,c)=>Math.max(m,c.severidade),0);b.querySelector('.sw').style.background=r?SEV[r].c:'';b.querySelector('.sw').classList.toggle('none',!r);
  b.querySelector('h3').textContent=s.n;b.querySelector('p').textContent=`${extra||s.pais} · ${n?wxText(n.s):'sem dados'}${cs.length?` · ${cs.length} alerta/evento${cs.length>1?'s':''}`:''}`;
  b.querySelector('.tv').textContent=n?(filt.pc==='__rain'?`${nf(n.p,1)} mm`:tfmt(n.t)):'';b.classList.toggle('sel',!!focus&&focus.k==='s'&&focus.id===s.id);li.hidden=false;return li}
function renderLists(){let n=0;
  if(tab==='c')n=renderEventos();else{for(const c of K.c.store.values())if(visC(c))n++}$('#nC').textContent=n;
  n=0;if(tab==='e')n=renderSistemas();else{for(const e of K.e.store.values())if(visE(e))n++}$('#nE').textContent=n;
  renderStatesPane()}
const vazio=(ul,n)=>{let em=ul.querySelector('.empty');if(n){if(em)em.remove()}else{if(!em){em=document.createElement('li');em.className='empty';em.textContent='Nada com esses filtros.'}ul.appendChild(em)}};
function renderEventos(){const ulC=$('#paneC');
  const cs=[...K.c.store.values()].sort((a,b)=>b.severidade-a.severidade||String(b.atualizado).localeCompare(String(a.atualizado)));
  let nC=0;for(const c of cs){let li=K.c.items.get(c.id);
    if(!li){li=document.createElement('li');li.innerHTML='<button class="item" type="button"><span class="sw"></span><span><h3></h3><p></p></span><time></time></button>';
      li.firstChild.addEventListener('click',()=>{openFocus('c',c.id);if(innerWidth<=720)toggleSide(false)});K.c.items.set(c.id,li)}
    const b=li.firstChild,cur=K.c.store.get(c.id);b.querySelector('.sw').style.background=SEV[cur.severidade].c;b.querySelector('h3').textContent=cur.titulo;
    b.querySelector('p').textContent=`${cur.pais} · ${cur.categoria} · ${cur.fonte}`;
    const tm=b.querySelector('time');tm.textContent=rel(cur.atualizado);tm.dataset.t=cur.atualizado;
    b.classList.toggle('sel',!!focus&&focus.k==='c'&&focus.id===c.id);li.hidden=!visC(cur);if(!li.hidden)nC++}
  const oc=cs.map(c=>c.id).join();if(oc!==ordC){ordC=oc;for(const c of cs)ulC.appendChild(K.c.items.get(c.id))}
  vazio(ulC,nC);return nC}
function renderSistemas(){const ulE=$('#paneE');
  const es=[...K.e.store.values()].sort((a,b)=>typ(b.tipo).g.localeCompare(typ(a.tipo).g)||a.prio-b.prio||a.nome.localeCompare(b.nome));
  let nE=0;for(const e of es){let li=K.e.items.get(e.id);
    if(!li){li=document.createElement('li');li.innerHTML='<button class="item" type="button"><span class="sq"></span><span><h3></h3><p></p></span><time></time></button>';
      li.firstChild.addEventListener('click',()=>{openFocus('e',e.id);if(innerWidth<=720)toggleSide(false)});K.e.items.set(e.id,li)}
    const b=li.firstChild,cur=K.e.store.get(e.id);b.querySelector('.sq').style.background=typ(cur.tipo).c;b.querySelector('h3').textContent=`${cur.sigla} — ${cur.nome}`;
    b.querySelector('p').textContent=`${cur.tipo} · ${cur.crises.length} evento${cur.crises.length===1?'':'s'} ligado${cur.crises.length===1?'':'s'}`;
    const tm=b.querySelector('time');tm.textContent=rel(cur.atualizado);tm.dataset.t=cur.atualizado;
    b.classList.toggle('sel',!!focus&&focus.k==='e'&&focus.id===e.id);li.hidden=!visE(cur);if(!li.hidden)nE++}
  const oe=es.map(e=>e.id).join();if(oe!==ordE){ordE=oe;for(const e of es)ulE.appendChild(K.e.items.get(e.id))}
  const ts=[...new Set([...K.e.store.values()].map(e=>e.tipo))].sort(),st_=$('#etipo'),ht=[...st_.options].map(o=>o.value);
  for(const t of ts)if(!ht.includes(t)){const o=document.createElement('option');o.value=t;o.textContent=t;st_.appendChild(o)}
  vazio(ulE,nE);return nE
}
let paneSMode='';
function renderStatesPane(){
  const ulS=$('#paneS');if(tab!=='s'&&paneSMode){$('#nS').textContent=K.p.store.size||'';return}
  const special=filt.pc.startsWith('a2:')||['__hot','__cold','__rain'].includes(filt.pc)||(filt.q.length>=2);
  if(special){paneSMode='st';ordS='';ulS.replaceChildren();let list=[];
    if(filt.pc.startsWith('a2:'))list=[...(BYA2.get(filt.pc.slice(3))||[])].sort((a,b)=>a.n.localeCompare(b.n,'pt'));
    else if(filt.pc==='__hot'||filt.pc==='__cold'){list=STATES.filter(s=>nowOf(s)).sort((a,b)=>(nowOf(b).t-nowOf(a).t)*(filt.pc==='__hot'?1:-1)).slice(0,40)}
    else if(filt.pc==='__rain'){list=STATES.filter(s=>{const n=nowOf(s);return n&&n.p>=0.5}).sort((a,b)=>nowOf(b).p-nowOf(a).p).slice(0,80)}
    let ps=[];if(filt.q.length>=2){const q=filt.q;if(!list.length)list=STATES;list=list.filter(s=>(s.n+' '+s.pais).toLowerCase().includes(q)).slice(0,80);ps=[...K.p.store.values()].filter(p=>visP(p,riskOf(p.n))).slice(0,20)}
    if(ps.length){const h=document.createElement('li');h.className='grp';h.textContent=`Países · ${ps.length}`;ulS.appendChild(h);for(const p of ps)ulS.appendChild(countryRow(p))}
    const h=document.createElement('li');h.className='grp';h.textContent=`Estados e províncias · ${list.length}`;ulS.appendChild(h);
    for(const s of list)ulS.appendChild(stateRow(s));$('#nS').textContent=list.length+ps.length;
    if(!list.length&&!ps.length){const em=document.createElement('li');em.className='empty';em.textContent='Nenhum Estado encontrado.';ulS.appendChild(em)}
    return}
  if(paneSMode==='st'){ulS.replaceChildren();paneSMode='';ordS='';grpEl.clear()}
  paneSMode='p';let nS=0;
  if(K.p.store.size){const ps=[...K.p.store.values()].map(p=>({p,r:riskOf(p.n)})).sort((a,b)=>CONT.indexOf(a.p.cont)-CONT.indexOf(b.p.cont)||b.r-a.r||a.p.label.localeCompare(b.p.label,'pt'));
    const grpN={};
    for(const {p,r} of ps){const li=countryRow(p);li.hidden=!visP(p,r);if(!li.hidden){nS++;grpN[p.cont]=(grpN[p.cont]||0)+1}}
    const os=ps.map(x=>x.p.n).join();if(os!==ordS){ordS=os;let g='';for(const {p} of ps){if(p.cont!==g){g=p.cont;let h=grpEl.get(g);if(!h){h=document.createElement('li');h.className='grp';grpEl.set(g,h)}ulS.appendChild(h)}ulS.appendChild(K.p.items.get(p.n))}}
    for(const [g,h] of grpEl){const n=grpN[g]||0;h.textContent=`${g} · ${n}`;h.hidden=!n}}
  $('#nS').textContent=nS;
}
function countryRow(p){let li=K.p.items.get(p.n);const r=riskOf(p.n),k=(cIdx.get(p.n)||[]).length;
  if(!li){li=document.createElement('li');li.innerHTML='<button class="item" type="button"><span class="sw"></span><span><h3></h3><p></p></span><span class="tv"></span></button>';
    li.firstChild.addEventListener('click',()=>{openFocus('p',p.n);if(innerWidth<=720)toggleSide(false)});K.p.items.set(p.n,li)}
  const b=li.firstChild,sw=b.querySelector('.sw');sw.style.background=r?SEV[r].c:'';sw.classList.toggle('none',!r);b.querySelector('h3').textContent=p.label;
  const sts=BYA2.get(p.a2)||[],temps=sts.map(nowOf).filter(Boolean).map(x=>x.t);
  b.querySelector('p').textContent=`${sts.length} Estado${sts.length===1?'':'s'}${k?` · ${k} evento${k>1?'s':''}/alerta${k>1?'s':''}`:''}`;
  b.querySelector('.tv').textContent=temps.length?`${tfmt(Math.min(...temps))} / ${tfmt(Math.max(...temps))}`:'';
  b.classList.toggle('sel',!!focus&&focus.k==='p'&&focus.id===p.n);li.hidden=false;return li}
function renderIndex(){
  const cs=[...K.c.store.values()];if(!cs.length)return;
  const top=cs.map(c=>c.severidade).sort((a,b)=>b-a).slice(0,40);const v=Math.round(top.reduce((s,x)=>s+x**2,0)/(top.length*16)*100);
  const nat=cs.filter(c=>c.categoria!==ALERT).length,al=cs.length-nat,cr=cs.filter(c=>c.severidade===4).length,hi=cs.filter(c=>c.severidade===3).length;
  $('#tval').textContent=v;$('#tbar').style.width=v+'%';
  $('#tsub').textContent=`Severidade global (40 eventos mais graves) · ${cr} extremos · ${hi} altos · ${nat} catástrofes naturais · ${al} alertas oficiais`;
}
function legendScale(){const l=layer;if(!l||l==='s'){$('#lgt').textContent=l==='s'?'Camada: condição do tempo':'Camada desligada';$('#lgs').style.background=l==='s'?'linear-gradient(90deg,#ffc94a 0 14%,#c9d27a 14% 28%,#8892a6 28% 42%,#aab4c4 42% 56%,#5aa8ff 56% 70%,#f2f6ff 70% 84%,#b06cff 84%)':'none';$('#lgl').innerHTML=l==='s'?'<span>sol</span><span>nuvens</span><span>nevoeiro</span><span>chuva</span><span>neve</span><span>trovoada</span>':'';return}
  const R=RAMPS[l],s=R.s,a=s[0][0],b=s[s.length-1][0];$('#lgt').textContent='Camada: '+R.n;$('#lgs').style.background=`linear-gradient(90deg,${s.map(x=>`${x[1]} ${((x[0]-a)/(b-a)*100).toFixed(1)}%`).join(',')})`;
  $('#lgl').innerHTML=[a,s[Math.floor(s.length/2)][0],b].map(x=>`<span>${nf(x)}</span>`).join('')}
function flashItem(k,id){const li=K[k].items.get(id);if(!li)return;const b=li.firstChild;b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash')}
$('#sevchips').innerHTML=[4,3,2,1].map(s=>`<button class="chip" type="button" aria-pressed="true" data-s="${s}"><span class="sw" style="background:${SEV[s].c}"></span>${SEV[s].n}</button>`).join('');
$('#legend').innerHTML=[4,3,2,1].map(s=>`<span><span class="sw" style="background:${SEV[s].c}"></span>${SEV[s].n}</span>`).join('')+Object.keys(GL).map(c=>`<span><svg viewBox="0 0 24 24" width="13" height="13" style="fill:none;stroke:#c7d0e0;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${GL[c]}</svg>${esc(c)}</span>`).join('');
$('#legend2').innerHTML=Object.entries(TYP).map(([n,t])=>`<span><span class="sq" style="background:${t.c}"></span>${esc(n)}</span>`).join('');
$('#sevchips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;const s=+b.dataset.s;
  if(filt.sev.has(s)&&filt.sev.size>1){filt.sev.delete(s);b.setAttribute('aria-pressed','false')}else{filt.sev.add(s);b.setAttribute('aria-pressed','true')}flush()});
$('#reg').addEventListener('change',e=>{filt.reg=e.target.value;flush()});
$('#etipo').addEventListener('change',e=>{filt.tipo=e.target.value;flush()});
$('#pcont').insertAdjacentHTML('beforeend',CONT.map(c=>`<option value="${c}">${c}</option>`).join(''));
$('#pcont').addEventListener('change',e=>{filt.pc=e.target.value;flush()});
M.em('camera',()=>{const b=zbucket(M.altitude);if(b!==zb){zb=b;etiquetas(related())}if(focus)posiciona()});
let qt;$('#q').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{filt.q=e.target.value.trim().toLowerCase();flush()},220)});
for(const [id,key] of [['#borg','org'],['#bfen','fen'],['#baur','aur']])$(id).addEventListener('click',e=>{filt[key]=!filt[key];e.currentTarget.setAttribute('aria-pressed',filt[key]);if(key==='aur')desenhaAurora();flush()});
try{const l=localStorage.getItem('gc-layer');if(l!==null&&[...$('#layer').options].some(o=>o.value===l)){layer=l;$('#layer').value=l}}catch(e){}
$('#layer').addEventListener('change',e=>{layer=e.target.value;try{localStorage.setItem('gc-layer',layer)}catch(_){}flush()});
function setTab(t){tab=t;for(const [x,id] of [['c','C'],['e','E'],['s','S'],['w','W'],['k','K'],['i','I']]){$('#tab'+id).setAttribute('aria-selected',t===x);$('#pane'+id).hidden=t!==x}$('#sevchips').hidden=t!=='c';$('#etipo').hidden=t!=='e';$('#pcont').hidden=t!=='s';$('#reg').hidden=t==='s'||t==='k'||t==='w'||t==='i';$('#tools').hidden=t==='k'||t==='i';if(t==='c'||t==='e')renderLists();if(t==='w')renderWaterPane();if(t==='s'){paneSMode='';renderStatesPane()}if(t==='k')renderSky();if(t==='i')renderPlanet()}
$('#tabC').addEventListener('click',()=>setTab('c'));$('#tabE').addEventListener('click',()=>setTab('e'));$('#tabS').addEventListener('click',()=>setTab('s'));$('#tabK').addEventListener('click',()=>setTab('k'));$('#tabW').addEventListener('click',()=>setTab('w'));$('#tabI').addEventListener('click',()=>setTab('i'));
function toggleSide(v){const s=$('#side'),on=v??!s.classList.contains('show');s.classList.toggle('show',on);$('#toggle').setAttribute('aria-expanded',on)}
$('#toggle').addEventListener('click',()=>toggleSide());

const tog=(btn,el,on)=>{on=on??el.hidden;el.hidden=!on;btn.setAttribute('aria-expanded',on)};
$('#bmore').addEventListener('click',()=>{tog($('#bmore'),$('#hdet'));$('#bmore').textContent=$('#hdet').hidden?'▾':'▴';placeLeg()});
const placeLeg=()=>{$('#legpop').style.top=($('#hdr').getBoundingClientRect().bottom+8)+'px'};
$('#bleg').addEventListener('click',()=>{placeLeg();legendScale();tog($('#bleg'),$('#legpop'))});
$('#fhead').addEventListener('click',()=>tog($('#fhead'),$('#fbody')));
function collapse(v){const s=$('#side'),min=v??!s.classList.contains('min');s.classList.toggle('min',min);$('#bcol').textContent=min?'+':'–';$('#bcol').setAttribute('aria-expanded',!min);if(started)ajustaCentro();try{localStorage.setItem('gc-min',min?'1':'0')}catch(e){}}
$('#bcol').addEventListener('click',()=>collapse());
try{const m=localStorage.getItem('gc-min');collapse(m===null?innerWidth<1200:m==='1')}catch(e){collapse(innerWidth<1200)}
$('.tabs').addEventListener('click',()=>{if($('#side').classList.contains('min'))collapse(false)});
function resetView(){closeFocus();stopTour();M.vista(VISAO(),1600);idle()}
$('#breset').addEventListener('click',resetView);
function visibleList(){
  if(tab==='s'){const lis=[...$('#paneS').children].filter(li=>!li.hidden&&!li.classList.contains('grp')&&!li.classList.contains('empty'));const out=[];
    for(const li of lis){for(const [id,x] of K.s.items)if(x===li){out.push(['s',id]);break}for(const [id,x] of K.p.items)if(x===li){out.push(['p',id]);break}}return out}
  if(tab==='k'||tab==='i')return[];
  return tab==='c'?[...K.c.store.values()].filter(visC).sort((a,b)=>b.severidade-a.severidade||String(b.atualizado).localeCompare(String(a.atualizado))).map(v=>['c',v.id])
  :[...K.e.store.values()].filter(visE).sort((a,b)=>typ(b.tipo).g.localeCompare(typ(a.tipo).g)||a.prio-b.prio||a.nome.localeCompare(b.nome)).map(v=>['e',v.id])}
function step(d){const L=visibleList();if(!L.length)return;let i=focus?L.findIndex(([k,id])=>k===focus.k&&id===focus.id):-1;i=(i+d+L.length)%L.length;openFocus(L[i][0],L[i][1]);
  const li=K[L[i][0]].items.get(L[i][1]);if(li&&!$('#side').classList.contains('min'))li.scrollIntoView({block:'nearest'})}
addEventListener('keydown',e=>{
  const typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||'');
  if(typing){if(e.key==='Enter'&&document.activeElement.id==='q'){clearTimeout(qt);filt.q=document.activeElement.value.trim().toLowerCase();flush(true);const nq=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const ex=STATES.find(s=>nq(s.n)===nq(filt.q));if(ex){openFocus('s',ex.id);document.activeElement.blur();return}const exp=[...K.p.store.values()].find(p=>nq(p.label)===nq(filt.q));if(exp){openFocus('p',exp.n);document.activeElement.blur();return}let L=visibleList();if(!L.length&&filt.q.length>=2){setTab('s');L=visibleList()}for(let i=0;i<3&&!L.length;i++){setTab(tab==='c'?'e':tab==='e'?'s':'c');L=visibleList()}if(L.length){openFocus(L[0][0],L[0][1]);document.activeElement.blur()}}return}
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(e.key==='/'){e.preventDefault();collapse(false);if(tab==='k'||tab==='i')setTab('s');$('#q').focus()}
  else if(e.key==='ArrowRight'){e.preventDefault();step(1)}else if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}
  else if(k==='t')$('#btour').click();else if(k==='o')$('#borg').click();else if(k==='f')$('#bfen').click();else if(k==='a')$('#baur').click();else if(k==='v')$('#bov').click();
  else if(k==='c'){const sel=$('#layer');sel.selectedIndex=(sel.selectedIndex+1)%sel.options.length;sel.dispatchEvent(new Event('change'))}
  else if(k==='r')resetView();else if(k==='l')collapse();else if(k==='q')$('#bq').click();
});
let idleT=null;const idle=()=>{clearTimeout(idleT);idleT=setTimeout(()=>{if(!focus&&!tourT)M.girar=true},20000)};
/* os dois modos trocam na hora, sem recarregar a página */
function modoLeve(v,auto){if(!auto){escolheu=true;try{localStorage.setItem('gc-q',v?'lo':'hi')}catch(e){}}if(v===LO)return;LO=v;document.body.classList.toggle('lo',LO);M.modo(LO);
  const b=$('#bq');b.setAttribute('aria-pressed',LO);b.title=LO?'Modo leve ativo: tocar para o modo completo (Q)':'Modo completo ativo: tocar para o modo leve (Q)';estSig='';ceuFundo();sujaCamada();flush();
  log(auto?'Modo leve ativado sozinho para manter a navegação fluida':LO?'Modo leve ativado':'Modo completo ativado')}
$('#bq').setAttribute('aria-pressed',LO);$('#bq').title=LO?'Modo leve ativo: tocar para o modo completo (Q)':'Modo completo ativo: tocar para o modo leve (Q)';
$('#bq').addEventListener('click',()=>modoLeve(!LO));

/* ================= novidades ================= */
function log(t,k,id){
  const li=document.createElement('li'),tm=document.createElement('time');
  tm.textContent=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});li.append(tm,document.createTextNode(t));
  if(id){li.style.cursor='pointer';li.addEventListener('click',()=>openFocus(k,id))}
  const ol=$('#log');ol.prepend(li);while(ol.children.length>16)ol.lastChild.remove();$('#flast').textContent=t;
}

/* ================= céu: astronomia ao vivo e clima espacial ================= */
/* eclipses e chuvas de meteoros, com a fonte de cada um: conteudo/ceu_eventos.json */
let SKYEV=[];
function renderSky(){
  const box=$('#paneK');if(!box||box.hidden)return;const now=new Date(),il=moonIll(now),ph=nextPhases(now),sol=solsticeNear(now),sp=sun(now);
  const evs=[...SKYEV.map(e=>({...e,t:new Date(e.t)})),...ph.map(p=>({t:p.t,n:p.n,d:'Calculado neste navegador.'})),...sol.map(s=>({t:s.t,n:s.n,d:'Calculado neste navegador a partir da posição do Sol.'}))].filter(e=>e.t>now-DAYMS).sort((a,b)=>a.t-b.t).slice(0,10);
  const kp=SP&&SP.kp?SP.kp:[],kpo=kpValor(),kpn=kpo?kpo.v:NaN;const g=SP&&SP.escalas&&SP.escalas['0']?SP.escalas['0']:null;
  const kpc=v=>v>=7?'#ff4d3d':v>=5?'#ff9a2e':v>=4?'#f2cf4a':'#3ddc84';
  const sc=g?['R','S','G'].map(k=>`${k}${g[k]&&g[k].Scale!==null?g[k].Scale:'?'}`).join(' · '):'—';
  const ss=SP&&SP.manchas&&SP.manchas.length?SP.manchas[SP.manchas.length-1]:null;
  const aurLat=Number.isFinite(kpn)?Math.round(66.5-2.3*kpn):null;
  box.innerHTML=`<h4>Agora</h4>
   <div class="mphase">${moonSvg(il.phase,46)}<div><b style="font-size:16px">${esc(PHN(il.phase))}</b><br><span style="color:var(--mute)">${nf(il.f*100)}% iluminada · ${nf(il.dist)} km da Terra</span></div></div>
   <div class="row"><span>Sol a pino agora</span><span>${nf(Math.abs(sp.lat),1)}° ${sp.lat<0?'S':'N'}, ${nf(Math.abs(sp.lng),1)}° ${sp.lng<0?'O':'L'}</span></div>
   <div class="row"><span>Declinação solar</span><span>${nf(sp.lat,2)}°</span></div>
   <h4>Clima espacial (NOAA SWPC)</h4>
   <div class="row"><span>Índice Kp${kpo?` (${kpo.tipo})`:''}</span><span><b style="color:${Number.isFinite(kpn)?kpc(kpn):'inherit'}">${Number.isFinite(kpn)?nf(kpn,1):'—'}</b> ${Number.isFinite(kpn)?(kpn>=5?'· tempestade geomagnética':kpn>=4?'· ativo':'· calmo'):''}</span></div>
   <div class="kpbars" title="Kp a cada 3 horas, últimos 7 dias">${kp.map(r=>`<i style="height:${Math.max(4,r[1]/9*100)}%;background:${kpc(r[1])}" title="${esc(r[0])}: Kp ${nf(r[1],1)}"></i>`).join('')}</div>
   <div class="scl"><span>7 dias atrás</span><span>agora</span></div>
   <div class="row"><span>Escalas NOAA (rádio · radiação · geomagnética)</span><span>${esc(sc)}</span></div>
   <div class="row"><span>Vento solar</span><span>${SP&&SP.vento?esc(nf(SP.vento.proton_speed))+' km/s':'—'}</span></div>
   <div class="row"><span>Campo magnético (Bt · Bz)</span><span>${SP&&SP.campo?`${esc(SP.campo.bt)} · ${esc(SP.campo.bz_gsm)} nT`:'—'}</span></div>
   <div class="row"><span>Raios X solares (classe atual)</span><span>${SP&&SP.raiosx?esc(SP.raiosx.current_class||'—'):'—'}${SP&&SP.raiosx&&SP.raiosx.max_class?` · pico recente ${esc(SP.raiosx.max_class)}`:''}</span></div>
   <div class="row"><span>Manchas solares (média mensal)</span><span>${ss?esc(nf(ss.ssn,1))+' em '+esc(ss['time-tag']):'—'}</span></div>
   <div class="row"><span>Auroras visíveis a partir de</span><span>${aurLat!==null?`~${aurLat}° de latitude`:'—'}</span></div>
   ${SP&&SP.kpPrev&&SP.kpPrev.length?`<h4>Previsão do Kp (próximos 3 dias)</h4><div class="kpbars" title="Kp previsto a cada 3 horas">${SP.kpPrev.map(r=>`<i style="height:${Math.max(4,r[1]/9*100)}%;background:${kpc(r[1])};opacity:.75" title="${esc(r[0])}: Kp ${nf(r[1],1)} previsto"></i>`).join('')}</div><div class="scl"><span>${esc(fmtD(SP.kpPrev[0][0].slice(0,10)))}</span><span>máx. ${nf(Math.max(...SP.kpPrev.map(r=>r[1])),1)}</span></div>`:''}
   ${SP&&SP.flares?`<div class="row"><span>Chance de erupção solar (hoje · amanhã · depois)</span><span>M: ${SP.flares.M.map(x=>x==null?'—':x+'%').join(' · ')}<br>X: ${SP.flares.X.map(x=>x==null?'—':x+'%').join(' · ')}</span></div>`:''}
   ${SP&&SP.protons?`<div class="row"><span>Prótons ≥10 MeV (GOES)</span><span>${nf(SP.protons.fluxo,2)} pfu${SP.protons.max24h>=10?' · <b style="color:#ff9a2e">tempestade de radiação S1+</b>':' · normal'}</span></div>`:''}
   ${skyExtras()}
   <h4>Próximos fenômenos no céu</h4>
   ${evs.map(e=>`<div class="row"><span><b>${esc(e.n)}</b><br><small style="color:var(--mute)">${esc(e.d)}</small>${e.u?` <a class="lnk" href="${esc(e.u)}" target="_blank" rel="noopener">fonte</a>`:''}</span><span>${esc(e.t.toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:e.t.getFullYear()!==now.getFullYear()?'numeric':undefined}).replace('.',''))}<br><small style="color:var(--mute)">${esc(e.t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))}</small></span></div>`).join('')}
   <p style="color:var(--mute);font-size:12px;margin-top:10px">Fases da Lua, solstícios e posições do Sol e da Lua são calculados neste navegador, no seu fuso horário. Clique num Estado para ver o nascer e o pôr do Sol e da Lua lá.</p>`;
}

/* ================= balão ================= */
const bal=$('#balloon');let aiState={},tlAll=false;
const srcList=f=>f.length?`<details><summary>Fontes (${f.length})</summary><ol class="src">${f.map(x=>`<li><a href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener">${esc(x.n||x.u)}</a></li>`).join('')}</ol></details>`:'';
const chgBox=key=>{const c=changes.get(key);return c?`<div class="chg"><b>O que mudou</b> · ${esc(rel(c.t))}<ul>${c.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>`:''};
const aiBox=key=>{const a=aiState[key];if(!SAMPLE)return'';if(!a)return`<details><summary>Análise por IA</summary><button class="btn" type="button" data-ai="1">Gerar análise desta ficha</button></details>`;
  return`<h4>Análise por IA</h4><div class="ai">${esc(a.text||'Analisando…')}<small>Gerada por IA apenas com os dados desta ficha; confira nas fontes.</small></div>`};
const evChip=c=>`<button class="ent" type="button" data-cri="${esc(c.id)}" style="--t:${SEV[c.severidade].c}"><i style="border-radius:50%"></i>${esc(c.titulo)}</button>`;
function hoursChart(s,P){const c=P&&P.cel?P.cel[s.c]:null;if(!c)return'';return`<div class="fig" data-chart="${esc(s.id)}"><svg></svg></div>`}
function drawChart(s){const fig=bal.querySelector('.fig[data-chart]');if(!fig||!PV)return;const c=PV.cel[s.c];if(!c)return;const svg=fig.querySelector('svg');
  const draw=()=>{const W=fig.clientWidth,H=fig.clientHeight;if(!W)return;const i0=hourIdx(c),N=Math.min(24,c.H.t.length-i0);if(N<2){svg.innerHTML='';return}
    const T=c.H.t.slice(i0,i0+N).map(v=>v/10),Pp=c.H.p.slice(i0,i0+N).map(v=>v/10),S=c.H.s.slice(i0,i0+N);const mn=Math.min(...T),mx=Math.max(...T),pad=Math.max(1,(mx-mn)*.15);
    const x=i=>14+i*(W-28)/(N-1),y=v=>34+(1-(v-mn+pad)/(mx-mn+2*pad))*(H-62);const pmax=Math.max(2,...Pp);const t0=new Date(c.t0).valueOf()+i0*36e5;
    let g='';Pp.forEach((p,i)=>{if(p>0){const h=p/pmax*(H-62)*.8;g+=`<rect x="${x(i)-3}" y="${H-24-h}" width="6" height="${h}" rx="1.5" fill="#5aa8ff" opacity=".75"><title>${nf(p,1)} mm</title></rect>`}});
    const pts=T.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    g+=`<polyline points="${pts}" fill="none" stroke="#ffb36b" stroke-width="2" stroke-linejoin="round"/>`;
    const every=W<300?6:3;for(let i=0;i<N;i+=every){const d=new Date(t0+i*36e5);g+=`<text x="${x(i)}" y="${H-8}" font-size="10.5" text-anchor="middle" fill="#98a3b9" font-family="Archivo">${esc(localTime(s,d).slice(0,2))}h</text>`;
      g+=`<text x="${x(i)}" y="${y(T[i])-8}" font-size="11" text-anchor="middle" fill="#e9edf5" font-family="Archivo" font-weight="600">${nf(T[i])}°</text>`;
      g+=`<g transform="translate(${x(i)-9} 2)">${wxIcon(PV.sym[S[i]]).replace('class="ic"','width="18" height="18"')}</g>`}
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=g};
  draw();try{new ResizeObserver(draw).observe(fig)}catch(e){}}
function daysList(s){const c=PV&&PV.cel?PV.cel[s.c]:null;if(!c||!c.D.length)return'';const D=c.D;const mn=Math.min(...D.map(d=>d[2]))/10,mx=Math.max(...D.map(d=>d[1]))/10,span=Math.max(1,mx-mn);
  return`<ul class="days">${D.slice(0,8).map(d=>{const a=(d[2]/10-mn)/span*100,b=(d[1]/10-mn)/span*100;const dt=new Date(d[0]+'T12:00:00');
    return`<li><span>${esc(dt.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit'}).replace('.',''))}</span>${wxIcon(PV.sym[d[4]])}<span><span class="rng"><i style="left:${a}%;width:${Math.max(3,b-a)}%;background:linear-gradient(90deg,${COLF.t(d[2]/10)},${COLF.t(d[1]/10)})"></i></span><span class="mm"><span>${nf(d[2]/10)}°</span><span>${esc(wxText(PV.sym[d[4]]))}</span><b>${nf(d[1]/10)}°</b></span></span><span class="pr">${d[3]>0?nf(d[3]/10,d[3]<100?1:0)+' mm':''}${d[6]?`<br><span style="color:var(--mute)">UV ${nf(d[6]/10)}</span>`:''}</span></li>`}).join('')}</ul>`}
function astroBox(s){const now=new Date(),st=sunTimes(now,s.lat,s.lng),sa=sunPos(now,s.lat,s.lng).alt/RAD,il=moonIll(now),mt=moonTimes(now,s.lat,s.lng),ma=moonAlt(now,s.lat,s.lng)/RAD;
  const T=d=>d?localTime(s,d):'—';const dl=st.rise&&st.riseE?(st.riseE-st.rise)/36e5:st.polar==='dia'?24:st.polar==='noite'?0:null;const ph=nextPhases(now).slice(0,2);
  return`<div class="astrog"><div><small>Nascer do Sol</small><b>${T(st.rise)}</b></div><div><small>Pôr do Sol</small><b>${T(st.riseE)}</b></div>
   <div><small>Duração do dia</small><b>${dl===null?'—':`${Math.floor(dl)} h ${String(Math.round((dl%1)*60)).padStart(2,'0')}`}</b></div><div><small>Altura do Sol agora</small><b>${nf(sa,0)}° ${sa>0?'acima':'abaixo'} do horizonte</b></div>
   <div><small>Crepúsculo civil</small><b>${T(st.civ)} · ${T(st.civE)}</b></div><div><small>Meio-dia solar</small><b>${T(st.noon)}</b></div>
   <div class="mphase" style="grid-column:1/-1">${moonSvg(il.phase,34)}<span><b>${esc(PHN(il.phase))} · ${nf(il.f*100)}%</b><small>Lua nasce ${T(mt.rise)} · se põe ${T(mt.set)} · ${ma>0?'acima':'abaixo'} do horizonte agora${ph.length?` · ${esc(ph[0].n.toLowerCase())} em ${esc(ph[0].t.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.',''))}`:''}</small></span></div></div>
   ${st.polar?`<p style="margin-top:6px">${st.polar==='dia'?'Sol da meia-noite: o Sol não se põe hoje.':'Noite polar: o Sol não nasce hoje.'}</p>`:''}`}
function renderBalloon(){
  if(!focus)return;const k=focus.k;
  if(k==='c'){const c=K.c.store.get(focus.id);if(!c)return;const col=SEV[c.severidade].c;bal.style.setProperty('--c',col);
    const evs=c.eventos.map((e,i)=>({...e,i})).sort((a,b)=>String(b.data).localeCompare(String(a.data)));const ents=entsOf(c.id);
    const sts=c.estados.map(id=>K.s.store.get(id)).filter(Boolean);
    bal.innerHTML=`<div class="bh"><h2 id="bt">${esc(c.titulo)}</h2><div class="where">${esc(c.local)}${c.pais&&!c.local.includes(c.pais)?' · '+esc(c.pais):''}</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
     <div class="tags"><span class="tag sev">${SEV[c.severidade].n}</span><span class="tag">${esc(c.categoria)}</span>${c.tendencia!=='estável'?`<span class="tag">${esc(TEND[c.tendencia]||c.tendencia)}</span>`:''}<span class="tag">${esc(c.fonte)}</span>${c.quando?`<span class="tag">${esc(c.quando)}</span>`:''}<span class="upd-badge">Atualizado agora</span></div></div>
     <div class="bb"><div class="stamp">${c.fim?`Válido até ${esc(fmtDT(c.fim))} · `:''}Atualizado em ${esc(fmtDT(c.atualizado))} · <span data-t="${esc(c.atualizado)}">${esc(rel(c.atualizado))}</span></div>
     ${chgBox('c'+c.id)}<p class="lead">${esc(c.resumo)}</p>
     ${c.numeros.length?`<div class="nums">${c.numeros.map(n=>`<div><b>${esc(n.v)}</b><small>${esc(n.r)}</small></div>`).join('')}</div>`:''}
     ${sts.length?`<h4>Estados afetados (${sts.length})</h4><div class="ents">${sts.slice(0,24).map(s=>{const n=nowOf(s);return`<button class="ent" type="button" data-st="${esc(s.id)}" style="--t:${n?COLF.t(n.t):'#888'}"><i></i>${esc(s.n)}${n?` · ${tfmt(n.t)}`:''}</button>`}).join('')}</div>`:''}
     ${ents.length?`<h4>Quem acompanha</h4><div class="ents">${ents.map(e=>`<button class="ent" type="button" data-ent="${esc(e.id)}" style="--t:${typ(e.tipo).c}" title="${esc(e.nome)} · ${esc(e.tipo)}" aria-label="${esc(e.nome)}"><i></i>${esc(e.sigla)}</button>`).join('')}</div>`:''}
     ${evs.length?`<h4>Registros</h4><ol class="tl">${evs.slice(0,tlAll?99:3).map(e=>`<li class="${e.i===hlIdx?'hl':''}"><time>${esc(fmtD(e.data))}</time><span>${esc(e.texto)}${e.lat!==null?` <button class="lnk" type="button" data-go="${e.i}">ver no mapa${e.local?' · '+esc(e.local.slice(0,40)):''}</button>`:''}</span></li>`).join('')}</ol>${evs.length>3?`<button class="lnk" type="button" data-all="1">${tlAll?'mostrar menos':`mostrar todos (${evs.length})`}</button>`:''}`:''}
     ${c.contexto?`<details><summary>Contexto e recomendações</summary><p>${esc(c.contexto)}</p></details>`:''}
     ${c.atores.length?`<details><summary>Emissores (${c.atores.length})</summary><p>${c.atores.map(esc).join(' · ')}</p></details>`:''}
     ${aiBox('c'+c.id)}${srcList(c.fontes)}</div>`;
    bal.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{const e=c.eventos[+b.dataset.go];hlIdx=+b.dataset.go;M.vista({lat:e.lat,lng:e.lng,altitude:.85},1000);renderBalloon()}));
  }else if(k==='s'){const s=K.s.store.get(focus.id);if(!s)return;const n=nowOf(s),cs=crisesOfS(s),r=cs.reduce((m,c)=>Math.max(m,c.severidade),0);
    const pv=PV&&PV.cel?PV.cel[s.c]:null,N=pv?pv.N:null,hi=pv?hourIdx(pv):0;bal.style.setProperty('--c',r?SEV[r].c:(n?COLF.t(n.t):'#8a95ad'));
    const H=pv?pv.H:null,val=(key,d=10)=>H&&H[key]&&H[key][hi]!==undefined?H[key][hi]/d:null;
    const feel=val('a'),rh=val('h',1),uv=val('u');const today=pv&&pv.D.length?pv.D[0]:null;
    bal.innerHTML=`<div class="bh"><h2 id="bt">${esc(s.n)}</h2><div class="where">${esc(s.tipo||'Estado')} · ${esc(s.pais)} · <span data-lt="${esc(s.id)}">${esc(localTime(s))}</span> hora local</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
     <div class="tags">${r?`<span class="tag sev">${SEV[r].n}</span>`:''}<span class="tag">${cs.length?`${cs.length} alerta${cs.length>1?'s':''}/evento${cs.length>1?'s':''}`:'sem alertas no monitoramento'}</span>${n&&n.q!=null?`<span class="tag">ar ${esc(AQN(n.q).toLowerCase())}</span>`:''}<span class="tag">${nf(Math.abs(s.lat),2)}° ${s.lat<0?'S':'N'} · ${nf(Math.abs(s.lng),2)}° ${s.lng<0?'O':'L'}</span></div></div>
     <div class="bb"><div class="stamp">Previsão MET Norway coletada <span data-t="${esc(AG&&AG.atualizado||'')}">${esc(rel(AG&&AG.atualizado||''))}</span> · valores da hora atual</div>
     ${n?`<div class="now">${wxIcon(n.s)}<div><div class="big">${tfmt(n.t)}</div><div class="cond">${esc(wxText(n.s))}</div><div class="feel">${feel!==null?`sensação ${tfmt(feel)} · `:''}${today?`mín. ${nf(today[2]/10)}° / máx. ${nf(today[1]/10)}° hoje`:''}</div></div></div>`:'<p class="lead">Sem dados de previsão para este ponto.</p>'}
     ${n?`<div class="nums"><div><b>${nf(n.w)} km/h</b><small>Vento${n.d!=null?` de ${dirName(n.d)}`:''}${n.g?` · rajadas ${nf(n.g)}`:''}</small></div><div><b>${rh!==null?nf(rh)+'%':'—'}</b><small>Umidade</small></div><div><b>${nf(n.p,1)} mm</b><small>Chuva nesta hora</small></div>
       <div><b>${n.uv!==null?nf(n.uv,1):'—'}</b><small>UV (céu limpo)</small></div><div><b>${val('b')?nf(val('b'))+' hPa':'—'}</b><small>Pressão</small></div><div><b>${val('c',1)!==null?nf(val('c',1))+'%':'—'}</b><small>Nuvens</small></div>
       <div><b>${n.q!=null?`<span class="aq" style="background:${COLF.q(n.q)}">${nf(n.q)}</span>`:'—'}</b><small>AQI ${esc(AQN(n.q))}${n.pm25!=null?` · PM2,5 ${nf(n.pm25)}`:''}</small></div>${pv&&pv.z!=null?`<div><b>${nf(pv.z)} m</b><small>Altitude do ponto</small></div>`:''}</div>`:''}
     ${pv?`<h4>Próximas 24 horas</h4>${hoursChart(s,PV)}`:'<h4>Próximas horas e dias</h4><p class="stamp pvw">Carregando a previsão detalhada…</p>'}
     ${pv?`<h4>Próximos dias</h4>${daysList(s)}`:''}
     <h4>Sol e Lua em ${esc(s.n)}</h4>${astroBox(s)}
     ${stateExtras(s)}
     ${cs.length?`<h4>Alertas e eventos que afetam ou estão perto</h4><div class="ents">${cs.slice(0,20).map(evChip).join('')}</div>`:''}
     ${aiBox('s'+s.id)}
     <details><summary>Fontes e notas</summary><ol class="src"><li><a href="https://api.met.no/weatherapi/locationforecast/2.0/documentation" target="_blank" rel="noopener">MET Norway — Locationforecast (modelos ECMWF e nórdicos)</a></li><li><a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noopener">Open-Meteo — qualidade do ar (CAMS)</a></li><li><a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth — limites dos Estados</a></li></ol><p>O ponto do Estado é o seu centro geográfico; Estados muito pequenos vizinhos podem compartilhar a mesma previsão. A previsão é a da coleta diária das 02:00; cada valor mostrado é o previsto para a hora atual. Sol e Lua calculados neste navegador.</p></details></div>`;
    if(pv)drawChart(s);else loadPV(s.c);
  }else if(k==='w'){const it=K.w.store.get(focus.id);if(!it)return;bal.innerHTML=waterBalloon(it);
  }else if(k==='p'){const p=K.p.store.get(focus.id);if(!p)return;const cs=crisesOfP(p.n).sort((a,b)=>b.severidade-a.severidade);const r=cs.reduce((m,c)=>Math.max(m,c.severidade),0);
    bal.style.setProperty('--c',r?SEV[r].c:'#8a95ad');const em=new Map();cs.forEach(c=>entsOf(c.id).forEach(e=>em.set(e.id,e)));const ents=[...em.values()];
    const sts=(BYA2.get(p.a2)||[]).map(s=>({s,n:nowOf(s)})).filter(x=>x.n);const byT=[...sts].sort((a,b)=>b.n.t-a.n.t);const rain=sts.filter(x=>x.n.p>=0.2).length;
    const evs=cs.flatMap(c=>c.eventos.map(e=>({...e,c}))).sort((a,b)=>String(b.data).localeCompare(String(a.data)));const up=cs.reduce((m,c)=>c.atualizado>m?c.atualizado:m,'');
    const chip=e=>`<button class="ent" type="button" data-ent="${esc(e.id)}" style="--t:${typ(e.tipo).c}" title="${esc(e.nome)} · ${esc(e.tipo)}"><i></i>${esc(e.sigla)}</button>`;
    const avg=sts.length?sts.reduce((t,x)=>t+x.n.t,0)/sts.length:null;
    bal.innerHTML=`<div class="bh"><h2 id="bt">${esc(p.label)}</h2><div class="where">${esc(p.cont)} · ficha do país</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
     <div class="tags"><span class="tag sev">${r?'Risco '+SEV[r].n.toLowerCase():'Sem evento ativo'}</span><span class="tag">${cs.length} evento${cs.length===1?'':'s'}/alerta${cs.length===1?'':'s'}</span><span class="tag">${sts.length} Estado${sts.length===1?'':'s'}</span></div></div>
     <div class="bb">${up?`<div class="stamp">Última atualização ligada a este país · <span data-t="${esc(up)}">${esc(rel(up))}</span></div>`:''}
     ${sts.length?`<div class="nums"><div><b>${tfmt(byT[0].n.t)}</b><small>Mais quente: ${esc(byT[0].s.n)}</small></div><div><b>${tfmt(byT[byT.length-1].n.t)}</b><small>Mais frio: ${esc(byT[byT.length-1].s.n)}</small></div><div><b>${tfmt(avg)}</b><small>Média dos Estados</small></div><div><b>${rain}</b><small>Estado${rain===1?'':'s'} com chuva agora</small></div></div>
       <h4>Agora em cada Estado</h4><table class="wtbl"><tbody>${[...sts].sort((a,b)=>a.s.n.localeCompare(b.s.n,'pt')).slice(0,tlAll?999:12).map(x=>`<tr><td>${wxIcon(x.n.s)}</td><td><button type="button" data-st="${esc(x.s.id)}">${esc(x.s.n)}</button></td><td style="color:var(--mute)">${esc(wxText(x.n.s))}</td><td>${tfmt(x.n.t)}</td></tr>`).join('')}</tbody></table>${sts.length>12?`<button class="lnk" type="button" data-all="1">${tlAll?'mostrar menos':`mostrar todos (${sts.length})`}</button>`:''}`:''}
     ${cs.length?`<h4>Eventos e alertas</h4><div class="ents">${cs.map(evChip).join('')}</div>`
       :`<p class="lead" style="margin-top:8px">Nenhum alerta ou catástrofe deste país está no monitoramento atual.</p><p>O globo só marca alertas oficiais e eventos verificados por agências; a ausência aqui não garante tempo bom.</p>`}
     ${ents.length?`<h4>Quem acompanha</h4><div class="ents">${ents.map(chip).join('')}</div>`:''}
     ${evs.length?`<h4>Registros recentes</h4><ol class="tl">${evs.slice(0,5).map(e=>`<li><time>${esc(fmtD(e.data))}</time><span>${esc(e.texto)} <button class="lnk" type="button" data-cri="${esc(e.c.id)}">${esc(e.c.titulo)}</button></span></li>`).join('')}</ol>`:''}
     </div>`;
  }else{const e=K.e.store.get(focus.id);if(!e)return;const t=typ(e.tipo);bal.style.setProperty('--c',t.c);
    const cs=e.crises.map(id=>K.c.store.get(id)).filter(Boolean).sort((a,b)=>b.severidade-a.severidade);
    const evs=[...e.eventos].sort((a,b)=>String(b.data).localeCompare(String(a.data)));
    bal.innerHTML=`<div class="bh"><h2 id="bt">${esc(e.nome)}</h2><div class="where">${esc(e.local)}</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
     <div class="tags"><span class="tag sev">${esc(e.sigla)}</span><span class="tag">${esc(e.tipo)}</span><span class="tag">${cs.length} evento${cs.length===1?'':'s'} ligado${cs.length===1?'':'s'}</span><span class="upd-badge">Atualizado agora</span></div></div>
     <div class="bb"><div class="stamp">Atualizado em ${esc(fmtDT(e.atualizado))} · <span data-t="${esc(e.atualizado)}">${esc(rel(e.atualizado))}</span></div>
     ${chgBox('e'+e.id)}<p class="lead">${esc(e.resumo)}</p>${e.papel?`<p>${esc(e.papel)}</p>`:''}
     ${cs.length?`<h4>Eventos que acompanha agora</h4><div class="ents">${cs.slice(0,tlAll?99:16).map(evChip).join('')}</div>${cs.length>16?`<button class="lnk" type="button" data-all="1">${tlAll?'mostrar menos':`mostrar todos (${cs.length})`}</button>`:''}`:''}
     ${evs.length?`<h4>Marcos</h4><ol class="tl">${evs.map(x=>`<li><time>${esc(fmtD(x.data))}</time><span>${esc(x.texto)}${x.u?` <a class="lnk" href="${esc(x.u)}" target="_blank" rel="noopener">fonte</a>`:''}</span></li>`).join('')}</ol>`:''}
     ${aiBox('e'+e.id)}${srcList(e.fontes)}${e.verificado?`<p class="stamp">Texto conferido nas fontes em ${esc(fmtD(e.verificado))}.</p>`:''}</div>`;
  }
  bal.querySelector('.x').addEventListener('click',closeFocus);
  bal.querySelector('.mn').addEventListener('click',()=>{bal.classList.toggle('mini');bal.querySelector('.mn').textContent=bal.classList.contains('mini')?'+':'–'});
  if(bal.classList.contains('mini'))bal.querySelector('.mn').textContent='+';
  const all=bal.querySelector('[data-all]');if(all)all.addEventListener('click',()=>{tlAll=!tlAll;const sc=bal.querySelector('.bb').scrollTop;renderBalloon();bal.querySelector('.bb').scrollTop=sc});
  bal.querySelectorAll('[data-ent]').forEach(b=>b.addEventListener('click',()=>openFocus('e',b.dataset.ent)));
  bal.querySelectorAll('[data-cri]').forEach(b=>b.addEventListener('click',()=>openFocus('c',b.dataset.cri)));
  bal.querySelectorAll('[data-st]').forEach(b=>b.addEventListener('click',()=>openFocus('s',b.dataset.st)));
  bal.querySelectorAll('[data-w]').forEach(b=>b.addEventListener('click',()=>openFocus('w',b.dataset.w)));
  const ab=bal.querySelector('[data-ai]');if(ab)ab.addEventListener('click',()=>askAI(focus.k,focus.id));
}
/* a previsão detalhada vem em partes de 128 células: só baixa a do Estado aberto */
const PVok=new Set(),PVindo=new Map();
function loadPV(c){const k=c>>7;if(PVok.has(k)||PVindo.has(k))return;const carimbo=AG&&AG.atualizado||'';PVindo.set(k,fetch(`previsao/${String(k).padStart(2,'0')}.json?v=${encodeURIComponent(carimbo)}`).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{PV=PV||{cel:{}};PV.sym=j.sym;j.cel.forEach((x,i)=>{PV.cel[j.de+i]=x});PVok.add(k);
  if(focus&&focus.k==='s'){const sc=bal.querySelector('.bb')?.scrollTop||0;renderBalloon();const bb=bal.querySelector('.bb');if(bb)bb.scrollTop=sc}}).catch(()=>{const a=bal.querySelector('.pvw');if(a)a.textContent='A previsão detalhada não carregou; feche e abra a ficha para tentar de novo.'}).finally(()=>PVindo.delete(k)))}
function openFocus(k,id,idx=-1){
  const v=K[k].store.get(id);if(!v)return;const same=focus&&focus.k===k&&focus.id===id;focus={k,id};hlIdx=idx;stopAuto();if(!same)tlAll=false;bal.classList.remove('mini');
  bal.classList.remove('fresh','open');void bal.offsetWidth;renderBalloon();bal.classList.add('open');mede();
  const e=k==='c'&&idx>=0?v.eventos[idx]:null;
  M.vista({lat:e&&e.lat!==null?e.lat:v.lat,lng:e&&e.lng!==null?e.lng:v.lng,altitude:idx>=0?.85:(k==='e'?1.7:k==='p'?1.75:k==='s'?.95:k==='w'?1.4:1.25)},LO?900:1300);
  flush();
}
function closeFocus(){if(!focus)return;focus=null;bal.classList.remove('open');ajustaCentro();flush();idle()}
addEventListener('keydown',e=>{if(e.key==='Escape'){closeFocus();$('#brief').classList.remove('open')}});
/* o balão acompanha o alvo; as medidas só são relidas quando ele muda de tamanho */
let balW=0,balH=0,sideR=null,hdrB=60;const mede=()=>{balW=bal.offsetWidth;balH=bal.offsetHeight;sideR=$('#side').getBoundingClientRect();hdrB=$('#hdr').getBoundingClientRect().bottom+8;if(focus)ajustaCentro();posiciona()};
try{const ro=new ResizeObserver(mede);ro.observe(bal);ro.observe($('#side'));ro.observe($('#hdr'))}catch(e){}addEventListener('resize',mede);
function posiciona(){if(!focus||innerWidth<=720||!balW)return;const v=K[focus.k].store.get(focus.id);if(!v)return;const p=M.coordTela(v.lat,v.lng,.02),w=balW,h=balH;
  const maxX=(sideR&&p.y<sideR.bottom+20?sideR.left:innerWidth)-w-12,x=Math.max(12,Math.min(Math.max(p.x-w/2,12),maxX));let y=p.y-h-26,below=false;if(y<hdrB){y=p.y+26;below=true}y=Math.max(hdrB,Math.min(y,innerHeight-h-12));
  bal.style.translate=`${Math.round(x)}px ${Math.round(y)}px`;bal.style.setProperty('--ax',Math.min(Math.max(p.x-x,20),w-20)+'px');bal.classList.toggle('below',below);bal.classList.toggle('away',!p.vis)}
setInterval(()=>{document.querySelectorAll('[data-t]').forEach(n=>n.textContent=rel(n.dataset.t));document.querySelectorAll('[data-lt]').forEach(n=>{const s=K.s.store.get(n.dataset.lt);if(s)n.textContent=localTime(s)});if(lastMeta)showMeta(lastMeta);if(tab==='k')renderSky()},30000);

/* ================= tour cinematográfico ================= */
let tourT=null,tourI=0;
function stopTour(){if(!tourT)return;clearInterval(tourT);tourT=null;$('#btour').setAttribute('aria-pressed','false');$('#btour').textContent='▶'}
function tourStep(){const list=[...K.c.store.values()].filter(c=>visC(c)&&c.severidade>=3).sort((a,b)=>b.severidade-a.severidade);if(!list.length)return stopTour();
  const c=list[tourI++%list.length];openFocus('c',c.id)}
$('#btour').addEventListener('click',()=>{if(tourT)return stopTour();$('#btour').setAttribute('aria-pressed','true');$('#btour').textContent='■';tourI=0;tourStep();tourT=setInterval(tourStep,10000)});

/* ================= IA (opcional, se o visualizador permitir) ================= */
let SAMPLE=null;
function packC(c){return{titulo:c.titulo,pais:c.pais,categoria:c.categoria,gravidade:SEV[c.severidade].n,fonte:c.fonte,resumo:c.resumo,contexto:c.contexto.slice(0,500),numeros:c.numeros.map(n=>n.r+': '+n.v),
  registros:c.eventos.slice(0,6).map(e=>e.data+': '+e.texto),acompanham:entsOf(c.id).map(e=>e.nome)}}
function packS(s){const n=nowOf(s),pv=PV&&PV.cel?PV.cel[s.c]:null;return{estado:s.n,pais:s.pais,hora_local:localTime(s),agora:n?{temp_c:n.t,condicao:wxText(n.s),chuva_mm_h:n.p,vento_kmh:Math.round(n.w),aqi_eua:n.q}:null,
  proximos_dias:pv?pv.D.slice(0,7).map(d=>({dia:d[0],min:d[2]/10,max:d[1]/10,chuva_mm:d[3]/10,condicao:wxText(PV.sym[d[4]]),uv:d[6]/10})):[],eventos:crisesOfS(s).slice(0,8).map(packC)}}
async function askAI(k,id){
  if(!SAMPLE)return;const key=k+id;aiState[key]={text:''};renderBalloon();
  const v=K[k].store.get(id);
  const data=k==='c'?packC(v):k==='s'?packS(v):{nome:v.nome,tipo:v.tipo,resumo:v.resumo,papel:v.papel,marcos:v.eventos.map(e=>e.data+': '+e.texto),eventos:v.crises.map(i=>K.c.store.get(i)).filter(Boolean).slice(0,10).map(packC)};
  const prompt=k==='s'?`Você é meteorologista. Use SOMENTE os dados JSON abaixo (não acrescente fatos externos). Em português do Brasil, escreva 4 tópicos curtos começando com "• ": 1) como está o tempo agora; 2) tendência para os próximos dias; 3) riscos ou cuidados (calor, chuva forte, UV, ar, alertas); 4) melhor momento para atividades ao ar livre. Sem títulos, sem markdown além dos marcadores.\n\nDADOS:\n${JSON.stringify(data)}`
   :`Você é meteorologista e especialista em desastres naturais. Use SOMENTE os dados JSON abaixo (não acrescente fatos externos). Em português do Brasil, de forma neutra, escreva 4 tópicos curtos começando com "• ": 1) o que está acontecendo; 2) a dinâmica atual; 3) riscos de curto prazo para a população; 4) o que observar nas próximas horas e dias. Sem títulos, sem markdown além dos marcadores.\n\nDADOS:\n${JSON.stringify(data)}`;
  try{await SAMPLE(prompt,{modelTier:'quick',onText:({text})=>{aiState[key].text=text;const box=bal.querySelector('.ai');if(box&&focus&&focus.k+focus.id===key)box.firstChild.textContent=text}});renderBalloon()}
  catch(e){aiState[key]={text:e&&e.code==='rate_limited'?'Muitas solicitações; tente em instantes.':'Análise indisponível agora.'};renderBalloon()}
}
$('#bbrief').addEventListener('click',async()=>{
  const box=$('#brief');box.innerHTML='<div class="bh" style="--c:#7cc8ff"><h2 id="brt">Boletim global</h2><div class="where">Síntese por IA dos dados exibidos no globo</div><button class="x" type="button" aria-label="Fechar">×</button></div><div class="bb"><div class="ai">Analisando…</div></div>';
  box.classList.add('open');box.querySelector('.x').addEventListener('click',()=>box.classList.remove('open'));
  const data=[...K.c.store.values()].sort((a,b)=>b.severidade-a.severidade).slice(0,60).map(c=>({t:c.titulo,cat:c.categoria,g:c.severidade,r:c.resumo.slice(0,200)}));
  const hot=STATES.filter(s=>nowOf(s)).sort((a,b)=>nowOf(b).t-nowOf(a).t);const ext={mais_quentes:hot.slice(0,5).map(s=>s.n+' ('+s.pais+'): '+nowOf(s).t+'°C'),mais_frios:hot.slice(-5).map(s=>s.n+' ('+s.pais+'): '+nowOf(s).t+'°C')};
  const sys=[...K.e.store.values()].filter(e=>typ(e.tipo).g==='fen').map(e=>e.nome+': '+e.resumo);
  const prompt=`Use SOMENTE os dados abaixo. Em português do Brasil, neutro, escreva um boletim de no máximo 230 palavras: um parágrafo de panorama do tempo e do clima no mundo agora e depois 5 tópicos "• " com as situações mais graves, os extremos de temperatura e as ligações com os fenômenos climáticos (por exemplo, El Niño). Não invente fatos.\n\nEVENTOS:${JSON.stringify(data)}\nEXTREMOS:${JSON.stringify(ext)}\nSISTEMAS:${JSON.stringify(sys)}`;
  const out=box.querySelector('.ai');
  try{await SAMPLE(prompt,{modelTier:'quick',onText:({text})=>{out.textContent=text}})}catch(e){out.textContent='Boletim indisponível agora.'}
});

/* ================= v2: águas, navegação, céu profundo ================= */
let MV=null,MC=null,RV=null,NV=null,CEU=null,AR=null,IND=null,FO=null,GEO_R=null,GEO_L=null,EVRAW=[];
const OVK='gc-ov2';const ov=Object.assign({vento:true,corr:false,rios:true,rotas:false,crep:true,sat:true,focos:true,nuvens:true},(()=>{try{return JSON.parse(localStorage.getItem(OVK)||'{}')}catch(e){return{}}})());
const saveOv=()=>{try{localStorage.setItem(OVK,JSON.stringify(ov))}catch(e){}};
const DEG=Math.PI/180;
function dest(lat,lng,brg,km){const d=km/6371,b=brg*DEG,p1=lat*DEG,l1=lng*DEG;const p2=Math.asin(Math.sin(p1)*Math.cos(d)+Math.cos(p1)*Math.sin(d)*Math.cos(b));const l2=l1+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(p1),Math.cos(d)-Math.sin(p1)*Math.sin(p2));return[p2/DEG,((l2/DEG+540)%360)-180]}
const ARROWS='↓↙←↖↑↗→↘';const arrowTo=deg=>ARROWS[Math.round((((deg+180)%360)+360)%360/45)%8];/* seta apontando para onde o vento sopra (deg = de onde vem) */
const flowArrow=deg=>['↑','↗','→','↘','↓','↙','←','↖'][Math.round(((deg%360)+360)%360/45)%8];/* seta para onde a corrente vai */
const CUR=ramp([[0,'#2c6e8f'],[1,'#3fb6d9'],[2,'#7fe6ff'],[3.5,'#e6fbff']]);
const SST=ramp([[-2,'#3f3fa8'],[5,'#4f86d9'],[15,'#59c3c3'],[22,'#f2dd6b'],[28,'#f5a142'],[31,'#e5502d']]);

/* ---------- planetas (elementos keplerianos aproximados do JPL, válidos 1800–2050) ---------- */
const PEL={Mercúrio:[0.38709927,0.20563593,7.00497902,252.2503235,77.45779628,48.33076593,0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081,0],
 Vênus:[0.72333566,0.00677672,3.39467605,181.9790995,131.60246718,76.67984255,0.0000039,-0.00004107,-0.0007889,58517.81538729,0.00268329,-0.27769418,-4.2],
 Terra:[1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0,0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0,0],
 Marte:[1.52371034,0.0933941,1.84969142,-4.55343205,-23.94362959,49.55953891,0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343,0.5],
 Júpiter:[5.202887,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106,-2.3],
 Saturno:[9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-0.0012506,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794,0.6],
 Urano:[19.18916464,0.04725744,0.77263783,313.23810451,170.9542763,74.01692503,-0.00196176,-0.00004397,-0.00242939,428.48202785,0.40805281,0.04240589,5.7],
 Netuno:[30.06992276,0.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,0.00026291,0.00005105,0.00035372,218.45945325,-0.32241464,-0.00508664,7.8]};
function helio(el,T){const [a0,e0,I0,L0,w0,O0,da,de,dI,dL,dw,dO]=el;const a=a0+da*T,e=e0+de*T,I=(I0+dI*T)*DEG,L=L0+dL*T,w=w0+dw*T,O=(O0+dO*T)*DEG;
  let M=((L-w)%360+540)%360-180;M*=DEG;let E=M+e*Math.sin(M);for(let k=0;k<8;k++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const xp=a*(Math.cos(E)-e),yp=a*Math.sqrt(1-e*e)*Math.sin(E),om=(w*DEG)-O;
  return[(Math.cos(om)*Math.cos(O)-Math.sin(om)*Math.sin(O)*Math.cos(I))*xp+(-Math.sin(om)*Math.cos(O)-Math.cos(om)*Math.sin(O)*Math.cos(I))*yp,
    (Math.cos(om)*Math.sin(O)+Math.sin(om)*Math.cos(O)*Math.cos(I))*xp+(-Math.sin(om)*Math.sin(O)+Math.cos(om)*Math.cos(O)*Math.cos(I))*yp,
    Math.sin(om)*Math.sin(I)*xp+Math.cos(om)*Math.sin(I)*yp]}
function planets(date=new Date()){const T=(toJ(date)-2451545)/36525,E=helio(PEL.Terra,T),eps=23.43928*DEG;const toEq=([x,y,z])=>{const ye=y*Math.cos(eps)-z*Math.sin(eps),ze=y*Math.sin(eps)+z*Math.cos(eps);return{ra:Math.atan2(ye,x),dec:Math.atan2(ze,Math.hypot(x,ye)),dist:Math.hypot(x,y,z)}};
  const sun=toEq([-E[0],-E[1],-E[2]]);return Object.entries(PEL).filter(([n])=>n!=='Terra').map(([n,el])=>{const P=helio(el,T),g=[P[0]-E[0],P[1]-E[1],P[2]-E[2]],q=toEq(g);
    const el_=Math.acos(Math.max(-1,Math.min(1,Math.sin(q.dec)*Math.sin(sun.dec)+Math.cos(q.dec)*Math.cos(sun.dec)*Math.cos(q.ra-sun.ra))))/DEG;
    const east=((q.ra-sun.ra+3*Math.PI)%(2*Math.PI))-Math.PI>0;return{n,ra:q.ra,dec:q.dec,dist:q.dist,elong:el_,east,mag:el[12]}})}
const objAlt=(ra,dec,date,lat,lng)=>altOf(sidT(toD(date),DEG*-lng)-ra,lat*DEG,dec)/DEG;
function riseSet(fn,date,lat,lng){/* varre 24 h em passos de 10 min a partir de agora */const out={rise:null,set:null};let prev=fn(date);for(let i=1;i<=144;i++){const t=new Date(date.valueOf()+i*6e5),a=fn(t);if(prev<0&&a>=0&&!out.rise)out.rise=t;if(prev>=0&&a<0&&!out.set)out.set=t;prev=a}return out}
/* ---------- estrelas mais brilhantes (AR em horas, Dec em graus, magnitude, distância em anos-luz) ---------- */
const STARS=[['Sírius','Cão Maior',6.752,-16.716,-1.46,8.6],['Canopus','Carina',6.399,-52.696,-0.74,310],['Alfa Centauri','Centauro',14.66,-60.835,-0.27,4.37],['Arcturus','Boieiro',14.261,19.182,-0.05,37],
 ['Vega','Lira',18.616,38.784,0.03,25],['Capella','Cocheiro',5.278,45.998,0.08,43],['Rigel','Órion',5.242,-8.202,0.13,860],['Prócion','Cão Menor',7.655,5.225,0.34,11.5],['Achernar','Erídano',1.629,-57.237,0.46,139],
 ['Betelgeuse','Órion',5.919,7.407,0.5,550],['Hadar','Centauro',14.064,-60.373,0.61,390],['Altair','Águia',19.846,8.868,0.76,16.7],['Acrux','Cruzeiro do Sul',12.443,-63.099,0.76,320],['Aldebaran','Touro',4.599,16.509,0.86,65],
 ['Antares','Escorpião',16.49,-26.432,0.96,550],['Spica','Virgem',13.42,-11.161,0.97,250],['Pólux','Gêmeos',7.755,28.026,1.14,34],['Fomalhaut','Peixe Austral',22.961,-29.622,1.16,25],['Deneb','Cisne',20.69,45.28,1.25,2600],
 ['Mimosa','Cruzeiro do Sul',12.795,-59.689,1.25,280],['Régulo','Leão',10.139,11.967,1.4,79],['Adhara','Cão Maior',6.977,-28.972,1.5,430],['Castor','Gêmeos',7.577,31.888,1.58,51],['Shaula','Escorpião',17.56,-37.104,1.62,570],
 ['Gacrux','Cruzeiro do Sul',12.519,-57.113,1.63,88],['Bellatrix','Órion',5.419,6.35,1.64,250],['Alnilam','Órion (Três Marias)',5.603,-1.202,1.69,2000],['Polaris','Ursa Menor',2.53,89.264,1.98,433]];
/* ---------- chuvas de meteoros anuais (pico, início, fim, AR° e Dec° do radiante, taxa horária ideal) ---------- */
const SHOWERS=[['Quadrântidas','01-04','12-28','01-12',230,49,110],['Líridas','04-22','04-14','04-30',271,34,18],['Eta Aquáridas','05-06','04-19','05-28',338,-1,50],['Delta Aquáridas do Sul','07-30','07-12','08-23',340,-16,25],
 ['Perseidas','08-12','07-17','08-24',48,58,100],['Dracônidas','10-08','10-06','10-10',262,54,10],['Oriônidas','10-21','10-02','11-07',95,16,20],['Leônidas','11-17','11-06','11-30',152,22,15],
 ['Geminídeas','12-14','12-04','12-17',112,33,150],['Úrsidas','12-22','12-17','12-26',217,76,10]];
function showersNow(now=new Date()){const y=now.getFullYear(),dt=(md,yy)=>new Date(`${yy}-${md}T12:00:00Z`);return SHOWERS.map(([n,pk,a,b,ra,dec,zhr])=>{
  let peak=dt(pk,y);if(peak<now-20*DAYMS)peak=dt(pk,y+1);const yb=peak.getUTCFullYear();let st=dt(a,yb),en=dt(b,yb);if(st>peak)st=dt(a,yb-1);if(en<peak)en=dt(b,yb+1);
  return{n,peak,st,en,ra:ra*DEG,dec:dec*DEG,zhr,ativo:now>=st&&now<=en}}).sort((x,y_)=>x.peak-y_.peak)}
/* ---------- satélites (SGP4 via satellite.js) ---------- */
let SATS=[];const satEl=new Map();
function satInit(){SATS=[];if(!CEU||!window.satellite)return;for(const s of arr(CEU.satelites)){try{SATS.push({...s,rec:satellite.twoline2satrec(s.l1,s.l2),short:s.id===25544?'ISS':s.id===48274?'Tiangong':s.id===20580?'Hubble':String(s.nome||s.id).split(' (')[0]})}catch(e){}}}
function satPos(s,date=new Date()){const pv=satellite.propagate(s.rec,date);if(!pv||!pv.position)return null;const g=satellite.gstime(date),geo=satellite.eciToGeodetic(pv.position,g);const v=pv.velocity?Math.hypot(pv.velocity.x,pv.velocity.y,pv.velocity.z):0;
  return{lat:geo.latitude/DEG,lng:geo.longitude/DEG,h:geo.height,v,eci:pv.position,g}}
function satData(){if(!ov.sat||!SATS.length)return[];return SATS.map(s=>{const p=satPos(s);if(!p)return null;let d=satEl.get(s.id);if(!d){const el=document.createElement('div');el.className='astro sat';el.innerHTML='<span class="satd"></span><span></span>';d={el};satEl.set(s.id,d)}
  d.lat=p.lat;d.lng=p.lng;d.alt=Math.min(.09,p.h/6371);const t=`${s.short} · ${nf(p.h)} km`;if(d.t!==t){d.t=t;d.el.lastChild.textContent=t}return d}).filter(Boolean)}
function satPasses(s,lat,lng,hours=24){const obs={latitude:lat*DEG,longitude:lng*DEG,height:0.3};const out=[];let cur=null;const t0=Date.now();
  for(let i=0;i<=hours*120;i++){const t=new Date(t0+i*30e3),pv=satellite.propagate(s.rec,t);if(!pv||!pv.position)continue;const ecf=satellite.eciToEcf(pv.position,satellite.gstime(t)),la=satellite.ecfToLookAngles(obs,ecf),el=la.elevation/DEG;
    if(el>10){if(!cur)cur={ini:t,max:el,tmax:t};if(el>cur.max){cur.max=el;cur.tmax=t}cur.fim=t}else if(cur){const sa=sunPos(cur.tmax,lat,lng).alt/DEG;cur.vis=sa<-6;out.push(cur);cur=null;if(out.length>=4)break}}return out}
/* ---------- linhas de vento, correntes, rios e rotas ---------- */
function windAt(p,i){return p&&p.s&&p.s.length?p.s[Math.max(0,Math.min(p.s.length-1,i))]:null}
const mvIdx=()=>{const p=MV&&MV.v.find(Boolean);return p?Math.max(0,Math.floor((Date.now()-new Date(p.t0))/36e5)):0};
/* ---------- camadas animadas: cada uma é refeita só quando os dados dela mudam ---------- */
const ovFeito={};const refaz=(k,sig,fn)=>{if(ovFeito[k]===sig)return;ovFeito[k]=sig;const r=fn();if(r&&r.then)r.catch(e=>console.warn(k,e))};
const vazia=()=>new Motor.Fitas();
function desenhaTerminador(){if(!ov.crep){M.fitas('terminador',vazia());return}const s=sun(),F=vazia();
  for(const [d,c,w] of [[90,'rgba(255,214,140,.62)',1.5],[96,'rgba(140,170,255,.34)',1],[102,'rgba(120,140,235,.24)',1],[108,'rgba(105,120,215,.17)',1]])F.linha(Array.from({length:73},(_,i)=>dest(s.lat,s.lng,i*5,d*111.195)),{cor:c,w,alt:.002});M.fitas('terminador',F)}
const memoVento=new Map(),corVento=v=>{const k=Math.min(130,Math.round(v/2)*2);let c=memoVento.get(k);if(!c){const r=Motor.cor(COLF.w(k)),q=Math.min(1,k/45),b=[226,240,255];c=[0,1,2].map(i=>Math.round(b[i]+(r[i]-b[i])*q));c.push(Math.round(Math.min(1,.42+k/90)*235));memoVento.set(k,c)}return c};
async function desenhaVento(){if(!ov.vento||!GRD.vento){M.fitas('vento',vazia());return}const G=GRD.vento,g2={...G,n:2,g:new Float32Array(G.W*G.H*2)};for(let i=0;i<G.W*G.H;i++){g2.g[i*2]=G.g[i*3];g2.g[i*2+1]=G.g[i*3+1]}
  const f=await Motor.fluxo(g2,{n:LO?1100:3400,passos:LO?11:18,km:v=>420+v*26,cor:corVento,w:LO?1.5:1.7,alt:.007,vel:.30,min:2});if(ov.vento)M.fitas('vento',f)}
let gCorr=null,gCorrS='';
async function desenhaCorrentes(){if(!ov.corr||!MC||!idMap){M.fitas('corrente',vazia());return}
  if(gCorrS!==MC.atualizado){const L=[];MC.v.forEach((v,i)=>{if(!v||v[0]==null||v[1]==null)return;const a=v[1]*RAD;L.push({lat:MC.pts[i][0],lng:MC.pts[i][1],r:1000,v:[v[0]*Math.sin(a),v[0]*Math.cos(a)]})});gCorr=await Motor.grade(L,2,2);gCorrS=MC.atualizado}
  const mem=new Map(),c=v=>{const k=Math.round(v*5)/5;let x=mem.get(k);if(!x){x=[...Motor.cor(CUR(k))];x[3]=Math.round(Math.min(1,.45+k*.25)*255);mem.set(k,x)}return x};
  const f=await Motor.fluxo(gCorr,{n:LO?500:1500,passos:LO?10:16,km:v=>380+Math.min(4,v)*330,cor:c,w:LO?1.9:2.1,alt:.0025,vel:.13,min:.12,pode:ehMar});if(ov.corr)M.fitas('corrente',f)}
function desenhaRios(){const F=vazia();if(ov.rios&&GEO_R)GEO_R.forEach((r,i)=>{if(LO&&r.r>6)return;const n=r.r<=3?0:r.r<=6?1:2;F.linha(r.p,{cor:['rgba(120,200,255,.95)','rgba(110,185,250,.65)','rgba(100,165,235,.42)'][n],w:[2,1.5,1.1][n],modo:n<2?2:0,vel:.22,ciclo:5,fase:i*.37%1,alt:.0016,passo:8})});M.fitas('rio',F)}
function desenhaRotas(){const F=vazia();if(ov.rotas&&GEO_L)GEO_L.forEach((r,i)=>{const n=r.t==='Major'?0:r.t==='Middle'?1:2;if(LO&&n===2)return;F.linha(r.p,{cor:['rgba(255,214,150,.9)','rgba(255,214,150,.58)','rgba(255,214,150,.34)'][n],w:[1.8,1.3,1][n],modo:2,vel:.12,ciclo:9,fase:i*.61%1,alt:.0022,passo:6})});M.fitas('rota',F)}
function desenhaOrbitas(){const F=vazia();if(ov.sat)for(const s of SATS.slice(0,2)){const p=[];for(let m=0;m<=93;m+=1.5){const q=satPos(s,new Date(Date.now()+m*6e4));if(q)p.push([q.lat,q.lng,Math.min(.09,q.h/6371)])}if(p.length>1)F.linha(p,{cor:'rgba(255,255,255,.80)',cor2:'rgba(160,200,255,.05)',w:1.5,modo:2,vel:.16,ciclo:22,passo:9})}M.fitas('orbita',F)}
function pontosAgua(R){const L=[];
  for(const it of K.w.store.values()){if(it.kind==='rio'&&ov.rios){const s=riverStats(it.r);L.push({k:'w',id:it.id,lat:it.lat,lng:it.lng,alt:.003,cor:s.sev>=2?(s.st.includes('vazante')?'#e8b04a':'#4f8bff'):'#7fd0ff',par:[s.sev>=2?12:9,2,0],raio:7,dica:()=>`<b>Rio ${esc(it.r.rio)}</b> · ${esc(it.r.local)}<br>${nf(s.now)} m³/s · ${esc(s.st)}`})}
    if(it.kind==='pass'&&ov.rotas){const s=passStats(it.p);L.push({k:'w',id:it.id,lat:it.lat,lng:it.lng,alt:.004,cor:s.var<-.3?'#ff9a2e':'#ffd696',par:[10+Math.min(8,s.a7/30),2,0],raio:9,dica:()=>`<b>${esc(ptName(it.p.nome))}</b><br>${nf(s.a7)} navios/dia (média 7 dias) · ${s.var>=0?'+':''}${nf(s.var*100)}% vs. 30 dias`})}}
  if(R)for(const id of R.c){const c=K.c.store.get(id);if(!c||!visC(c))continue;c.eventos.forEach((e,i)=>{if(e.lat===null||(e.lat===c.lat&&e.lng===c.lng))return;L.push({k:'c',id:c.id+'#'+i,cid:c.id,idx:i,lat:e.lat,lng:e.lng,alt:.005,cor:SEV[c.severidade].c,par:[8,0,0],raio:6,dica:()=>`<b>${esc(e.local)}</b> · ${esc(fmtD(e.data))}<br>${esc(e.texto)}`})})}
  if(R&&focus.k==='e')for(const eid of R.e){const e=K.e.store.get(eid);if(e)e.presencas.forEach((p,i)=>L.push({k:'e',id:eid,lat:p.lat,lng:p.lng,alt:.005,cor:typ(e.tipo).c,par:[9,0,0],raio:6,dica:()=>`<b>${esc(e.sigla)} · ${esc(p.local)}</b>${p.texto?'<br>'+esc(p.texto):''}`}))}
  M.pontos('agua',L,3);M.alvos('agua',L)}
function desenhaFocos(){const L=[];if(ov.focos&&FO&&FO.grade)FO.grade.slice(0,LO?500:2500).forEach((g,i)=>{const n=g[2];/* a posição varia dentro da própria célula de 1°, para não desenhar uma grade */const dx=((i*.7548776662)%1-.5)*.8,dy=((i*.5698402909)%1-.5)*.8;L.push({lat:g[0]+dy,lng:g[1]+dx,alt:.003,cor:n>=300?'#ff4a2e':n>=80?'#ff7a1f':n>=20?'#ffa034':'#ffc46a',a:Math.min(.95,.22+n/220),par:[4.5+Math.min(12,Math.sqrt(n)*.72),1,(i*.618)%1]})});M.pontos('foco',L,3)}
/* linhas ligadas ao que está em foco: área do evento, contorno do país, ligações com órgãos */
function desenhaFoco(R,visCs){const F=vazia(),H=vazia();
  for(const c of visCs)if(c.severidade>=3&&c.categoria!==ALERT&&(!R||R.c.has(c.id)))H.haste(c.lat,c.lng,altMrc(c),SEV[c.severidade].c,2.2);
  if(R){for(const id of R.c){const c=K.c.store.get(id);if(!c)continue;const col=SEV[c.severidade].c;if(c.area.length>2)F.linha([...c.area,c.area[0]],{cor:col,w:2,modo:2,vel:.35,ciclo:4,alt:.004});
      if(visC(c))for(const a of c.arcos)F.arco(a.de,a.para,{cor:hexA(col,.25),cor2:col,w:2,vel:.5})}
    if(focus.k==='e'||focus.k==='c')for(const eid of R.e){const e=K.e.store.get(eid);if(!e)continue;const t=typ(e.tipo).c;for(const cid of e.crises.slice(0,LO?24:80)){if(!R.c.has(cid))continue;const c=K.c.store.get(cid);if(c)F.arco([e.lat,e.lng],[c.lat,c.lng],{cor:hexA(t,.85),cor2:hexA(SEV[c.severidade].c,.75),w:1.4,vel:.42,fase:(c.lat+c.lng)%1,altura:.22,n:LO?22:34})}}
    const pn=focus.k==='p'?focus.id:focus.k==='s'?A2N.get(K.s.store.get(focus.id)?.a2):null,f=pn&&TOPO&&TOPO.objects.countries.geometries.find(g=>g.properties.name===pn);
    if(f)for(const l of topojson.mesh(TOPO,f).coordinates)F.linha(l.map(([o,a])=>[a,o]),{cor:'rgba(255,255,255,.95)',w:2,alt:.0018,passo:6})}
  M.fitas('evento',F);M.fitas('haste',H)}
function camadasGlobo(){const f=[LO,MV&&MV.atualizado].join();
  refaz('vento',[ov.vento,gradeSig,GRD.vento?1:0,LO].join('|'),desenhaVento);
  refaz('corr',[ov.corr,MC&&MC.atualizado,!!idMap,LO].join('|'),desenhaCorrentes);
  refaz('rios',[ov.rios,GEO_R&&GEO_R.length,LO].join('|'),desenhaRios);refaz('rotas',[ov.rotas,GEO_L&&GEO_L.length,LO].join('|'),desenhaRotas);
  refaz('sat',[ov.sat,SATS.length,Math.floor(Date.now()/3e5)].join('|'),desenhaOrbitas);refaz('focos',[ov.focos,FO&&FO.atualizado,LO].join('|'),desenhaFocos);
  refaz('crep',''+ov.crep,desenhaTerminador)}
/* ---------- objetos de água (rios, passagens, mar) ---------- */
function riverStats(r){const q=r.q,h=r.hoje,now=q[h],past=q.slice(0,h+1).filter(x=>x!=null),mean=past.reduce((a,b)=>a+b,0)/(past.length||1),pmax=Math.max(...past),pmin=Math.min(...past);
  const fut=q.slice(h+1).filter(x=>x!=null),fmaxE=Math.max(0,...(r.qmax||[]).slice(h+1).filter(x=>x!=null)),fmax=fut.length?Math.max(...fut):now;
  let st='normal',sev=0;if(fmax>1.25*pmax&&fmax>1.3*mean){st='cheia prevista';sev=fmax>1.7*mean?3:2}else if(now>1.5*mean){st='acima da média recente';sev=2}else if(now<0.5*mean){st='vazante forte';sev=2}else if(now<0.75*mean){st='abaixo da média recente';sev=1}
  const tr=q[h]!=null&&q[h-7]!=null?(q[h]-q[h-7])/q[h-7]:0;return{now,mean,pmax,pmin,fmax,fmaxE,st,sev,tr}}
function passStats(p){const t=p.total,n=t.length,last7=t.slice(-7),prev=t.slice(-37,-7);const a7=last7.reduce((a,b)=>a+b,0)/(last7.length||1),a30=prev.reduce((a,b)=>a+b,0)/(prev.length||1);return{last:t[n-1],dia:p.dias[n-1],a7,a30,var:a30?(a7-a30)/a30:0}}
function waterItems(){const items=[];if(RV)for(const r of RV.estacoes)items.push({id:r.id,kind:'rio',lat:r.lat,lng:r.lng,r});if(NV)for(const p of NV.passagens)items.push({id:p.id,kind:'pass',lat:p.lat,lng:p.lng,p});return items}
function refreshWater(){K.w.store.clear();for(const it of waterItems())K.w.store.set(it.id,it);if(MV)MV.pts.forEach((p,i)=>K.w.store.set('o:'+i,{id:'o:'+i,kind:'mar',i,lat:p[0],lng:p[1]}))}
const PTN={'Suez Canal':'Canal de Suez','Panama Canal':'Canal do Panamá','Bosporus Strait':'Estreito do Bósforo','Bab el-Mandeb Strait':'Estreito de Bab el-Mandeb','Malacca Strait':'Estreito de Malaca','Strait of Hormuz':'Estreito de Ormuz',
 'Cape of Good Hope':'Cabo da Boa Esperança','Gibraltar Strait':'Estreito de Gibraltar','Dover Strait':'Estreito de Dover','Oresund Strait':'Estreito de Öresund','Taiwan Strait':'Estreito de Taiwan','Korea Strait':'Estreito da Coreia',
 'Tsugaru Strait':'Estreito de Tsugaru','Luzon Strait':'Estreito de Luzon','Lombok Strait':'Estreito de Lombok','Ombai Strait':'Estreito de Ombai','Sunda Strait':'Estreito da Sonda','Makassar Strait':'Estreito de Macáçar',
 'Bering Strait':'Estreito de Bering','Magellan Strait':'Estreito de Magalhães','Mona Passage':'Passagem de Mona','Yucatan Channel':'Canal de Iucatã','Windward Passage':'Passagem de Barlavento','Kerch Strait':'Estreito de Kerch',
 'Torres Strait':'Estreito de Torres','Balabac Strait':'Estreito de Balabac','Mindoro Strait':'Estreito de Mindoro','Bohai Strait':'Estreito de Bohai','Dardanelles Strait':'Estreito de Dardanelos','Cape Horn':'Cabo Horn'};
const ptName=n=>PTN[n]||n;
function nearestSea(lat,lng,maxkm=380){if(!MV)return null;let b=-1,bd=1e9;MV.pts.forEach((p,i)=>{const d=dist(lat,lng,p[0],p[1]);if(d<bd){bd=d;b=i}});return bd<=maxkm?{i:b,km:bd}:null}
function nearestRiver(lat,lng,maxkm=450){if(!RV)return null;let b=null,bd=1e9;for(const r of RV.estacoes){const d=dist(lat,lng,r.lat,r.lng);if(d<bd){bd=d;b=r}}return bd<=maxkm?{r:b,km:bd}:null}

/* ---------- alertas derivados: rios, mar, navegação e céu ---------- */
const SWPT=t=>String(t||'').replace(/^EXTENDED WARNING/,'Aviso estendido').replace(/^CONTINUED ALERT/,'Alerta mantido').replace(/^ALERT/,'Alerta').replace(/^WARNING/,'Aviso').replace(/^WATCH/,'Vigilância').replace(/^SUMMARY/,'Resumo').replace(/^CANCEL(LATION)?/,'Cancelamento')
  .replace(/Geomagnetic K-index of (\d)( expected)?/,(m,k,e)=>`índice geomagnético K ${k}${e?' previsto':''}`).replace(/Geomagnetic Sudden Impulse( expected)?/,(m,e)=>`impulso geomagnético súbito${e?' previsto':''}`).replace(/Geomagnetic Storm Category (G\d)( Predicted)?/,(m,g,p)=>`tempestade geomagnética ${g}${p?' prevista':''}`)
  .replace(/X-ray Flux exceeded (\w+)/,'fluxo de raios X acima de $1').replace(/Electron 2MeV Integral Flux exceeded ([\d,]+)\s?pfu/,'fluxo de elétrons de 2 MeV acima de $1 pfu').replace(/Proton 10MeV Integral Flux exceeded (\d+)pfu/,'prótons de 10 MeV acima de $1 pfu')
  .replace(/Type II Radio Emission/,'emissão de rádio tipo II (ejeção de massa coronal provável)').replace(/Type IV Radio Emission/,'emissão de rádio tipo IV').replace(/10cm Radio Burst/,'explosão de rádio em 10 cm');
function derivedEvents(){const out=[],now=new Date(),iso=now.toISOString().slice(0,19)+'Z';
  if(RV)for(const r of RV.estacoes){const s=riverStats(r);if(!s.sev||s.sev<2)continue;out.push({id:'d-'+r.id,titulo:`Rio ${r.rio}: ${s.st} — ${r.local}`,pais:r.local.replace(/^.*\(|\)$/g,''),categoria:s.st.includes('vazante')?'Vazante de rio':'Cheia de rio',fonte:'GloFAS',severidade:s.sev,
    tendencia:s.tr>0.1?'escalando':s.tr<-0.1?'desescalando':'estável',lat:r.lat,lng:r.lng,local:`${r.rio} em ${r.local}`,atualizado:RV.atualizado,
    resumo:`Vazão de ${nf(s.now)} m³/s, contra média de ${nf(s.mean)} m³/s nos últimos 60 dias (${s.now>=s.mean?'+':''}${nf((s.now/s.mean-1)*100)}%). Pico previsto nos próximos 14 dias: ${nf(s.fmax)} m³/s.`,
    contexto:'Comparação com os 60 dias anteriores, não com a média histórica de longo prazo. Vazões estimadas pelo modelo hidrológico GloFAS; para decisões locais, consulte a Defesa Civil e a agência de águas do país.',
    numeros:[{r:'Vazão agora',v:nf(s.now)+' m³/s'},{r:'Média 60 dias',v:nf(s.mean)+' m³/s'},{r:'Pico previsto (14 d)',v:nf(s.fmax)+' m³/s'},{r:'Variação em 7 dias',v:(s.tr>=0?'+':'')+nf(s.tr*100)+'%'}],
    paises:[r.a2],fontes:[{n:'GloFAS (Copernicus)',u:'https://global-flood.emergency.copernicus.eu/'}]})}
  if(MC)MC.v.forEach((v,i)=>{if(!v||v[2]==null||v[2]<6)return;const [la,ln]=MC.pts[i];out.push({id:`d-onda-${i}`,titulo:`Mar agitado: ondas de ${nf(v[2],1)} m`,pais:'Oceano',categoria:'Mar agitado',fonte:'Copernicus Marine',severidade:v[2]>=9?3:2,lat:la,lng:ln,
    local:`${nf(Math.abs(la),1)}° ${la<0?'S':'N'}, ${nf(Math.abs(ln),1)}° ${ln<0?'O':'L'}`,atualizado:MC.atualizado,resumo:`Ondas significativas de ${nf(v[2],1)} m${v[4]?` com período de ${nf(v[4])} s`:''}${v[3]!=null?`, vindas de ${dirName(v[3])}`:''}. Temperatura da superfície do mar: ${v[5]!=null?nf(v[5],1)+' °C':'—'}.`,
    numeros:[{r:'Altura de onda',v:nf(v[2],1)+' m'},{r:'Ondulação (swell)',v:v[6]!=null?nf(v[6],1)+' m':'—'},{r:'Período',v:v[4]!=null?nf(v[4])+' s':'—'}],fontes:[{n:'Copernicus Marine via Open-Meteo',u:'https://open-meteo.com/en/docs/marine-weather-api'}]})});
  if(NV)for(const p of NV.passagens){const s=passStats(p);if(Math.abs(s.var)<0.3||s.a30<5)continue;out.push({id:'d-'+p.id,titulo:`${ptName(p.nome)}: ${s.var<0?'queda':'aumento'} de ${nf(Math.abs(s.var)*100)}% no tráfego`,pais:p.pais,categoria:'Navegação',fonte:'PortWatch',
    severidade:s.var<-0.5?3:s.var<0?2:1,tendencia:s.var<0?'desescalando':'escalando',lat:p.lat,lng:p.lng,local:ptName(p.nome),atualizado:NV.atualizado,
    resumo:`Média de ${nf(s.a7)} navios por dia na última semana registrada, contra ${nf(s.a30)} nos 30 dias anteriores. Último dia com dados: ${fmtD(s.dia)}.`,
    contexto:'Contagem por sinais AIS de satélite (IMF PortWatch), publicada com alguns dias de atraso. Quedas podem refletir clima, conflitos, desvios de rota ou restrições operacionais.',
    numeros:[{r:'Navios/dia (7 d)',v:nf(s.a7)},{r:'Navios/dia (30 d antes)',v:nf(s.a30)},{r:'Último dia',v:String(s.last)}],fontes:[{n:'IMF PortWatch',u:'https://portwatch.imf.org/'}]})}
  if(CEU){for(const b of arr(CEU.bolidos)){const t=new Date(b.t.replace(' ','T')+'Z');if(now-t>45*DAYMS)continue;out.push({id:'d-bol-'+b.t.replace(/\D/g,''),titulo:`Bólido (meteoro brilhante) — ${fmtD(b.t.slice(0,10))}`,pais:'',categoria:'Bólido',fonte:'NASA JPL',
      severidade:(b.impacto_kt||0)>=1?2:1,lat:b.lat,lng:b.lng,local:`${nf(Math.abs(b.lat),1)}° ${b.lat<0?'S':'N'}, ${nf(Math.abs(b.lng),1)}° ${b.lng<0?'O':'L'}`,atualizado:t.toISOString(),inicio:t.toISOString(),
      resumo:`Meteoro muito brilhante detectado por sensores do governo dos EUA${b.alt_km?`, explodiu a ${nf(b.alt_km)} km de altitude`:''}${b.vel_kms?` a ${nf(b.vel_kms,1)} km/s`:''}. Energia de impacto estimada: ${b.impacto_kt!=null?nf(b.impacto_kt,2)+' quilotons':'—'}.`,
      numeros:[{r:'Energia irradiada',v:b.energia!=null?nf(b.energia,1)+' ×10¹⁰ J':'—'},{r:'Energia de impacto',v:b.impacto_kt!=null?nf(b.impacto_kt,2)+' kt':'—'},{r:'Altitude',v:b.alt_km?nf(b.alt_km)+' km':'—'}],
      fontes:[{n:'NASA CNEOS — bólidos',u:'https://cneos.jpl.nasa.gov/fireballs/'}]})}
    const s0=sun(now);
    for(const a of arr(CEU.alertas)){const t=new Date(a.t);if(now-t>48*36e5)continue;const g=/^G(\d)/.exec(a.escala),k=/K-index of (\d)/.exec(a.titulo),r=/^[RS](\d)/.exec(a.escala);
      let sev=g?(+g[1]>=4?4:+g[1]>=3?3:2):k?(+k[1]>=7?4:+k[1]>=6?3:+k[1]>=5?2:1):r?(+r[1]>=3?3:2):1;if(sev<2&&!/WARNING|ALERT/.test(a.titulo))continue;
      const geo=g||k;out.push({id:'d-sw-'+a.id+a.t,titulo:'Clima espacial — '+SWPT(a.titulo),pais:'Global',categoria:'Clima espacial',fonte:'NOAA SWPC',severidade:sev,lat:geo?80.7:s0.lat,lng:geo?-72.7:s0.lng,
        local:geo?'Polo geomagnético norte (auroras e efeitos em altas latitudes)':'Lado diurno da Terra (efeitos de rádio e radiação)',atualizado:a.t,inicio:a.t,resumo:SWPT(a.titulo)+(a.escala?` (escala NOAA ${a.escala}).`:'.'),
        contexto:'Texto oficial (inglês): '+a.texto,fontes:[{n:'NOAA SWPC — alertas',u:'https://www.swpc.noaa.gov/products/alerts-watches-and-warnings'}]})}}
  for(const sh of showersNow(now)){const dd=(sh.peak-now)/DAYMS;if(dd<-1.5||dd>2.5)continue;const sp=subPoint(sh.ra,sh.dec,now);out.push({id:'d-met-'+sh.n,titulo:`Chuva de meteoros: ${sh.n} (pico ${fmtD(sh.peak.toISOString().slice(0,10))})`,pais:'Global',categoria:'Chuva de meteoros',fonte:'IMO',severidade:1,
    lat:sp.lat,lng:sp.lng,local:'Ponto onde o radiante está no zênite agora',atualizado:iso,resumo:`Até ${sh.zhr} meteoros por hora em céu escuro e ideal no pico. O radiante passa pelo zênite do ponto marcado; quanto mais alto no seu céu, mais meteoros.`,
    numeros:[{r:'Taxa ideal (ZHR)',v:String(sh.zhr)},{r:'Atividade',v:`${fmtD(sh.st.toISOString().slice(0,10))} a ${fmtD(sh.en.toISOString().slice(0,10))}`}],fontes:[{n:'IMO — calendário de chuvas',u:'https://www.imo.net/resources/calendar/'}]})}
  return out}
const LINKS={GloFAS:'glofas','Copernicus Marine':'cmems',PortWatch:'portwatch','NASA JPL':'cneos','NOAA SWPC':'swpc'};
/* entre uma coleta e outra, o alerta que já venceu sai do globo sozinho */
const vigente=e=>!e.fim||!(new Date(e.fim)<Date.now());
function mergeEvents(announce){const der=derivedEvents();reconcile('c',[...EVRAW.filter(vigente),...der],announce);for(const e of K.e.store.values()){const want=Object.entries(LINKS).filter(([,id])=>id===e.id).map(([f])=>f);if(!want.length)continue;
  const ids=[...K.c.store.values()].filter(c=>want.includes(c.fonte)).map(c=>c.id);e.crises=[...new Set([...e.crises.filter(id=>!id.startsWith('d-')),...ids])]}flush()}

/* ---------- fichas extras ---------- */
function spark(vals,{w=320,h=70,col='#7fd0ff',split=null,fill=true,band=null}={}){const v=vals.map(x=>x==null?null:+x),ok=v.filter(x=>x!=null);if(ok.length<2)return'';const mn=Math.min(...ok,...(band?band[0].filter(x=>x!=null):[])),mx=Math.max(...ok,...(band?band[1].filter(x=>x!=null):[]));const sp=mx-mn||1;
  const X=i=>4+i*(w-8)/(v.length-1),Y=x=>h-6-(x-mn)/sp*(h-14);let d='',bd='';v.forEach((x,i)=>{if(x==null)return;d+=(d?'L':'M')+X(i).toFixed(1)+','+Y(x).toFixed(1)});
  if(band){const up=band[1].map((x,i)=>x==null?null:[X(i),Y(x)]).filter(Boolean),lo=band[0].map((x,i)=>x==null?null:[X(i),Y(x)]).filter(Boolean).reverse();if(up.length>1)bd=`<path d="M${up.map(p=>p.join(',')).join('L')}L${lo.map(p=>p.join(',')).join('L')}Z" fill="${col}" opacity=".15"/>`}
  return`<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:${h}px">${bd}${split!=null?`<line x1="${X(split)}" x2="${X(split)}" y1="0" y2="${h}" stroke="#98a3b9" stroke-dasharray="3 3"/><text x="${X(split)+4}" y="11" font-size="10" fill="#98a3b9" font-family="Archivo">hoje</text>`:''}${fill?`<path d="${d}L${X(v.length-1)},${h}L${X(0)},${h}Z" fill="${col}" opacity=".12"/>`:''}<path d="${d}" fill="none" stroke="${col}" stroke-width="2"/></svg>`}
function bars(vals,col='#ffd696',h=60){const mx=Math.max(1,...vals);return`<div style="display:flex;align-items:flex-end;gap:1px;height:${h}px">${vals.map(v=>`<i style="flex:1;height:${Math.max(3,v/mx*100)}%;background:${col};border-radius:1px 1px 0 0" title="${v}"></i>`).join('')}</div>`}

/* ================= v3: indicadores do planeta, marés, focos de calor ================= */
function spark2(a,b,{w=320,h=70,col='#ffb36b',col2='#98a3b9'}={}){const all=[...a,...b].filter(x=>x!=null).map(Number);if(all.length<3)return'';const mn=Math.min(...all),mx=Math.max(...all),sp=mx-mn||1,n=Math.max(a.length,b.length);
  const X=i=>4+i*(w-8)/Math.max(1,n-1),Y=x=>h-6-(x-mn)/sp*(h-14);const P=v=>{let d='';v.forEach((x,i)=>{if(x==null)return;d+=(d?'L':'M')+X(i).toFixed(1)+','+Y(+x).toFixed(1)});return d};
  return`<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:${h}px">${b.length?`<path d="${P(b)}" fill="none" stroke="${col2}" stroke-width="1.5" stroke-dasharray="4 3"/>`:''}<path d="${P(a)}" fill="none" stroke="${col}" stroke-width="2"/></svg>`}
const sgn=(v,d=1)=>v==null?'—':(v>0?'+':v<0?'−':'')+nf(Math.abs(v),d);
function indCard(k,o){if(!o)return'';const hot=['temp_ar','temp_mar'].includes(k);const u=k==='co2'?' ppm':k.startsWith('gelo')?' mi km²':k==='enso'?' °C':' °C';
  const d=k==='co2'?2:k.startsWith('gelo')?2:k==='enso'?1:2;let tag='',extra='';
  if(hot){const rec=o.recorde_dia;tag=`<span class="tag" style="color:${o.anomalia>0?'#ff9a2e':'#7cc8ff'}">${sgn(o.anomalia,2)} °C vs. 1991–2020</span>`;
    extra=`<div class="row"><span>Mesmo dia do ano passado</span><span>${o.ano_passado!=null?nf(o.ano_passado,2)+' °C':'—'}</span></div>${rec?`<div class="row"><span>Recorde anterior para o dia</span><span>${nf(rec[1],2)} °C (${esc(rec[0])})${o.valor>rec[1]?' · <b style="color:#ff4d3d">recorde agora</b>':''}</span></div>`:''}`}
  if(k==='co2'){tag=`<span class="tag">${sgn(o.valor-o.ano_passado,2)} ppm em 1 ano</span>`;extra=`<div class="row"><span>Há um ano</span><span>${nf(o.ano_passado,2)} ppm</span></div><div class="row"><span>Nível pré-industrial</span><span>~280 ppm</span></div>`}
  if(k.startsWith('gelo')){tag=`<span class="tag" style="color:${o.anomalia<0?'#ff9a2e':'#7cc8ff'}">${sgn(o.anomalia,2)} mi km² vs. 1981–2010</span>`;extra=`<div class="row"><span>Média 1981–2010 para o dia</span><span>${o.clim!=null?nf(o.clim,2)+' mi km²':'—'}</span></div><div class="row"><span>Há um ano</span><span>${o.ano_passado!=null?nf(o.ano_passado,2)+' mi km²':'—'}</span></div>`}
  if(k==='enso'){tag=`<span class="tag" style="color:${o.valor>=0.5?'#ff9a2e':o.valor<=-0.5?'#7cc8ff':'inherit'}">${esc(o.fase)}</span>`;extra=`<div class="row"><span>Temperatura do mar no Niño 3.4</span><span>${nf(o.sst,1)} °C</span></div><div class="row"><span>Anomalia Niño 1+2 · 3 · 4</span><span>${sgn(o.nino12)} · ${sgn(o.nino3)} · ${sgn(o.nino4)} °C</span></div>`}
  const big=k==='enso'?sgn(o.valor,1)+' °C':nf(o.valor,d)+u;
  const ch=o.serie_clim&&o.serie_clim.length?spark2(o.serie,o.serie_clim,{col:k.startsWith('gelo')?'#7fe6ff':'#ffb36b'}):spark(o.serie,{col:k==='co2'?'#a7b8ff':k==='enso'?'#ff9a2e':'#ffb36b',h:60});
  const lbl=o.serie_clim&&o.serie_clim.length?`<div class="scl"><span>${o.serie.length} dias até ${esc(fmtD(o.data))}</span><span>tracejado: média</span></div>`:o.datas?`<div class="scl"><span>${esc(fmtD(o.datas[0]))}</span><span>${esc(fmtD(o.datas[1]))}</span></div>`:'';
  return`<h4>${esc(o.nome)}</h4><div class="row"><span><b style="font-size:20px">${big}</b> <small style="color:var(--mute)">em ${esc(fmtD(o.data))}</small></span><span>${tag}</span></div>${ch}${lbl}${extra}`}
function renderPlanet(){const box=$('#paneI');if(!box||box.hidden)return;
  if(!IND){box.innerHTML='<p class="stamp">Carregando os indicadores globais…</p>';box.appendChild(caixaRefs());return}
  const fo=FO?Object.entries(FO.estados||{}).sort((a,b)=>b[1][0]-a[1][0]).slice(0,10):[];
  const byPais=new Map();if(FO)for(const [id,v] of Object.entries(FO.estados||{})){const st=K.s.store.get(id);if(!st)continue;byPais.set(st.pais,(byPais.get(st.pais)||0)+v[0])}
  const topP=[...byPais].sort((a,b)=>b[1]-a[1]).slice(0,8);
  box.innerHTML=`<p class="stamp" style="margin-top:0">Indicadores globais coletados <span data-t="${esc(IND.atualizado)}">${esc(rel(IND.atualizado))}</span>. Cada fonte publica com o próprio atraso (de 1 dia a 2 semanas).</p>
   ${indCard('temp_ar',IND.temp_ar)}${indCard('temp_mar',IND.temp_mar)}${indCard('enso',IND.enso)}${indCard('co2',IND.co2)}${indCard('gelo_n',IND.gelo_n)}${indCard('gelo_s',IND.gelo_s)}
   ${FO?`<h4>Focos de calor nas últimas 24 h (NASA FIRMS · ${esc(FO.satelite||'')})</h4><div class="row"><span><b style="font-size:20px">${nf(FO.total)}</b> <small style="color:var(--mute)">focos no mundo</small></span><span></span></div>
     <h4>Países com mais focos</h4>${topP.map(([n,v])=>`<div class="row"><span>${esc(n)}</span><span>${nf(v)}</span></div>`).join('')}
     <h4>Estados e províncias com mais focos</h4>${fo.map(([id,v])=>{const st=K.s.store.get(id);return st?`<div class="row"><span><button class="lnk" type="button" data-st="${esc(id)}">${esc(st.n)}</button> <small style="color:var(--mute)">${esc(st.pais)}</small></span><span>${nf(v[0])}</span></div>`:''}).join('')}`:''}
   <details style="margin-top:10px"><summary>Fontes</summary><ol class="src"><li><a href="https://climatereanalyzer.org/clim/t2_daily/" target="_blank" rel="noopener">Climate Reanalyzer (Univ. do Maine) — ERA5 e NOAA OISST</a></li><li><a href="https://gml.noaa.gov/ccgg/trends/" target="_blank" rel="noopener">NOAA GML — CO₂ em Mauna Loa</a></li><li><a href="https://nsidc.org/sea-ice-today" target="_blank" rel="noopener">NSIDC — Sea Ice Index</a></li><li><a href="https://www.cpc.ncep.noaa.gov/data/indices/" target="_blank" rel="noopener">NOAA CPC — índices semanais do Niño</a></li><li><a href="https://firms.modaps.eosdis.nasa.gov/" target="_blank" rel="noopener">NASA FIRMS</a></li></ol></details>`;
  box.querySelectorAll('[data-st]').forEach(b=>b.addEventListener('click',()=>{const st=K.s.store.get(b.dataset.st);if(st)openFocus('s',st.id)}));box.appendChild(caixaRefs())}
/* ---------- fontes, referências e regras de atualização ---------- */
let refsEl=null;
const dataRef=t=>{const m=String(t).match(/^(\d{4})-(\d\d)(?:-(\d\d))?/);return m?(m[3]?m[3]+'/':'')+m[2]+'/'+m[1]:String(t)};
function mdSimples(t){let h='',l='';const fecha=()=>{if(l)h+=`</${l}>`;l=''},it=x=>esc(x).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`(.+?)`/g,'<code>$1</code>');
  for(const r of t.replace(/\r/g,'').split('\n')){let m;if(m=r.match(/^#{1,4} (.+)/)){fecha();h+=`<h4>${it(m[1])}</h4>`}else if(m=r.match(/^(\d+)\. (.+)/)){if(l!=='ol'){fecha();l='ol';h+=`<ol start="${m[1]}">`}h+=`<li>${it(m[2])}</li>`}else if(m=r.match(/^- (.+)/)){if(l!=='ul'){fecha();l='ul';h+='<ul>'}h+=`<li>${it(m[1])}</li>`}else if(r.trim()){fecha();h+=`<p>${it(r)}</p>`}}
  fecha();return h}
function caixaRefs(){if(refsEl)return refsEl;refsEl=document.createElement('div');refsEl.id='refs';
  refsEl.innerHTML='<h4>Sobre os dados deste globo</h4><details data-r="refs"><summary>Fontes e referências</summary><div><p class="stamp">Carregando…</p></div></details><details data-r="regras"><summary>Regras de atualização, passo a passo</summary><div><p class="stamp">Carregando…</p></div></details>';
  refsEl.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{if(!d.open||d.dataset.ok)return;d.dataset.ok=1;const alvo=d.querySelector('div'),falha=()=>{delete d.dataset.ok;alvo.innerHTML='<p class="stamp">Não foi possível carregar agora. Feche e abra para tentar de novo.</p>'};
    if(d.dataset.r==='regras'){fetch('REGRAS.md',{cache:'no-store'}).then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{alvo.className='regras';alvo.innerHTML=mdSimples(t.replace(/^# .+\n/,''))}).catch(falha);return}
    J('conteudo/referencias.json').then(j=>{const L=arr(j.itens),g=new Map();for(const x of L){if(!safeUrl(x.u))continue;if(!g.has(x.tema))g.set(x.tema,[]);g.get(x.tema).push(x)}
      const n2=L.filter(x=>x.nivel===2).length;alvo.innerHTML=`<p>${nf(L.length)} referências: ${nf(L.length-n2)} usadas diretamente e ${nf(n2)} citadas por elas ou lidas para conferência. Última revisão em ${esc(dataRef(j.revisado))}.</p>`+[...g].map(([t,xs])=>`<h4>${esc(t)}</h4><ul class="src">${xs.sort((a,b)=>a.nivel-b.nivel).map(x=>`<li><a href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener">${esc(x.n)}</a> <small style="color:var(--mute)">${[x.nivel===2?(x.citada_por==='busca de conferência'?'usada para conferência':'citada por '+x.citada_por):'',x.publicada?'publicada em '+dataRef(x.publicada):'',x.lida?'lida em '+dataRef(x.lida):''].filter(Boolean).map(esc).join(' · ')}${x.nota?'<br>'+esc(x.nota):''}</small></li>`).join('')}</ul>`).join('')}).catch(falha)}));
  return refsEl}
function tideInfo(i){if(!MC||!MC.mare||!MC.mare[i]||!MC.mare_t0)return null;const v0=MC.mare[i],ok0=v0.filter(x=>x!=null),mu=ok0.reduce((x,y)=>x+y,0)/(ok0.length||1),v=v0.map(x=>x==null?null:x-mu),t0=new Date(MC.mare_t0).valueOf(),h=Math.max(0,Math.floor((Date.now()-t0)/36e5));if(h>=v.length-2)return null;
  const ser=v.slice(h,h+48),ev=[];for(let j=h+1;j<v.length-1&&ev.length<4;j++){const a=v[j-1],b=v[j],c=v[j+1];if(a==null||b==null||c==null)continue;if(b>a&&b>=c)ev.push({t:new Date(t0+j*36e5),v:b,k:'Preamar'});else if(b<a&&b<=c)ev.push({t:new Date(t0+j*36e5),v:b,k:'Baixa-mar'})}
  const now=v[h],nxt=v[h+1];return{ser,ev,now,sub:nxt!=null&&now!=null?nxt>now:null,amp:Math.max(...ser.filter(x=>x!=null))-Math.min(...ser.filter(x=>x!=null))}}
const hhmm=d=>d.toLocaleString('pt-BR',{weekday:'short',hour:'2-digit',minute:'2-digit'}).replace('.','');
function tideBox(i,short){const t=tideInfo(i);if(!t)return'';const evs=t.ev.map(e=>`<span><b>${esc(e.k)}</b> ${esc(hhmm(e.t))} (${e.v>=0?'+':'−'}${nf(Math.abs(e.v)/100,2)} m)</span>`).join(' · ');
  if(short)return`<p><b>Maré</b> ${t.sub===null?'':t.sub?'subindo':'descendo'} agora. ${evs}</p>`;
  return`<h4>Maré e nível do mar nas próximas 48 horas</h4>${spark(t.ser.map(x=>x==null?null:x/100),{col:'#7fe6ff',h:60})}<div class="scl"><span>agora</span><span>+48 h</span></div><p style="margin-top:6px">${t.sub===null?'':`Maré ${t.sub?'subindo':'descendo'} agora (${t.now>=0?'+':'−'}${nf(Math.abs(t.now)/100,2)} m em relação ao nível médio dos 3 dias). `}${evs}. Variação em 48 h: ${nf(t.amp/100,2)} m.</p><p class="stamp">Nível do mar previsto por modelo global (maré astronômica + efeito do oceano), em ponto de mar aberto; nos portos a maré local pode ser bem diferente. Horários no fuso deste navegador.</p>`}

function waterBalloon(it){
  if(it.kind==='rio'){const r=it.r,s=riverStats(r);const col=s.sev>=2?(s.st.includes('vazante')?'#e8b04a':'#4f8bff'):'#7fd0ff';bal.style.setProperty('--c',col);
    return`<div class="bh"><h2 id="bt">Rio ${esc(r.rio)}</h2><div class="where">${esc(r.local)} · estação monitorada</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
     <div class="tags"><span class="tag sev">${esc(s.st)}</span><span class="tag">${s.tr>=0?'▲':'▼'} ${nf(Math.abs(s.tr*100))}% em 7 dias</span><span class="tag">GloFAS</span></div></div>
     <div class="bb"><div class="stamp">Modelo GloFAS coletado <span data-t="${esc(RV.atualizado)}">${esc(rel(RV.atualizado))}</span> · vazões diárias</div>
     <div class="nums"><div><b>${nf(s.now)} m³/s</b><small>Vazão hoje</small></div><div><b>${nf(s.mean)} m³/s</b><small>Média de 60 dias</small></div><div><b>${nf(s.pmax)} / ${nf(s.pmin)}</b><small>Máx. / mín. em 60 dias</small></div><div><b>${nf(s.fmax)} m³/s</b><small>Pico previsto em 14 dias</small></div></div>
     <h4>Últimos 60 dias e próximos 14 (faixa: incerteza da previsão)</h4>${spark(r.q,{split:r.hoje,band:[r.qmin.map((x,i)=>i>r.hoje?x:null),r.qmax.map((x,i)=>i>r.hoje?x:null)]})}
     <p style="margin-top:8px">A vazão é o volume de água que passa pelo ponto a cada segundo. A comparação é com os últimos 60 dias, não com a média histórica.</p>
     <details><summary>Fontes</summary><ol class="src"><li><a href="https://global-flood.emergency.copernicus.eu/" target="_blank" rel="noopener">GloFAS — Copernicus</a></li><li><a href="https://open-meteo.com/en/docs/flood-api" target="_blank" rel="noopener">Open-Meteo Flood API</a></li></ol></details></div>`}
  if(it.kind==='pass'){const p=it.p,s=passStats(p),n=p.total.length;bal.style.setProperty('--c',s.var<-0.3?'#ff9a2e':'#ffd696');const last=k=>p[k]&&p[k].length?p[k].slice(-7).reduce((a,b)=>a+b,0)/Math.min(7,p[k].length):0;
    return`<div class="bh"><h2 id="bt">${esc(ptName(p.nome))}</h2><div class="where">${esc(p.pais)} · passagem marítima</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
     <div class="tags"><span class="tag sev">${nf(s.a7)} navios/dia</span><span class="tag">${s.var>=0?'▲ +':'▼ '}${nf(s.var*100)}% vs. 30 dias</span><span class="tag">AIS · PortWatch</span></div></div>
     <div class="bb"><div class="stamp">Último dia com dados: ${esc(fmtD(s.dia))} (o FMI publica com alguns dias de atraso)</div>
     <div class="nums"><div><b>${nf(last('petroleiros'))}</b><small>Petroleiros/dia</small></div><div><b>${nf(last('conteineres'))}</b><small>Porta-contêineres/dia</small></div><div><b>${nf(last('graneleiros'))}</b><small>Graneleiros/dia</small></div><div><b>${nf(last('capacidade')/1e6,1)} mi t</b><small>Capacidade/dia</small></div></div>
     <h4>Navios por dia — ${n} dias</h4>${bars(p.total)}<div class="scl"><span>${esc(fmtD(p.dias[0]))}</span><span>${esc(fmtD(p.dias[n-1]))}</span></div>
     <details><summary>Fontes</summary><ol class="src"><li><a href="https://portwatch.imf.org/" target="_blank" rel="noopener">IMF PortWatch</a></li></ol></details></div>`}
  const i=it.i,p=MV?MV.v[i]:null,w=windAt(p,mvIdx()),m=MC?MC.v[i]:null,[la,ln]=MV.pts[i];const kmh=w?w[0]/10*3.6:null;bal.style.setProperty('--c',m&&m[5]!=null?SST(m[5]):'#59c3c3');
  const ser=p&&p.s?p.s.slice(mvIdx(),mvIdx()+24):[];
  return`<div class="bh"><h2 id="bt">Mar em ${nf(Math.abs(la),1)}° ${la<0?'S':'N'}, ${nf(Math.abs(ln),1)}° ${ln<0?'O':'L'}</h2><div class="where">ponto oceânico monitorado</div><button class="mn" type="button" aria-label="Minimizar">–</button><button class="x" type="button" aria-label="Fechar">×</button>
   <div class="tags">${m&&m[2]!=null&&m[2]>=4?`<span class="tag sev">ondas de ${nf(m[2],1)} m</span>`:''}<span class="tag">MET Norway</span><span class="tag">Copernicus Marine</span></div></div>
   <div class="bb"><div class="stamp">Vento coletado <span data-t="${esc(MV.atualizado)}">${esc(rel(MV.atualizado))}</span>${MC?` · correntes e ondas <span data-t="${esc(MC.atualizado)}">${esc(rel(MC.atualizado))}</span>`:''}</div>
   <div class="nums"><div><b>${kmh!=null?`${arrowTo(w[1])} ${nf(kmh)} km/h`:'—'}</b><small>Vento${w?` de ${dirName(w[1])}`:''}</small></div><div><b>${w?nf(w[2]/10,1)+' °C':'—'}</b><small>Temperatura do ar</small></div><div><b>${p&&p.b?nf(p.b)+' hPa':'—'}</b><small>Pressão</small></div>
   <div><b>${m&&m[5]!=null?nf(m[5],1)+' °C':'—'}</b><small>Temperatura do mar</small></div><div><b>${m&&m[0]!=null?`${flowArrow(m[1])} ${nf(m[0],1)} km/h`:'—'}</b><small>Corrente${m&&m[1]!=null?` para ${dirName(m[1])}`:''}</small></div>
   <div><b>${m&&m[2]!=null?nf(m[2],1)+' m':'—'}</b><small>Ondas${m&&m[3]!=null?` de ${dirName(m[3])}`:''}${m&&m[4]?` · ${nf(m[4])} s`:''}</small></div></div>
   ${ser.length>2?`<h4>Vento nas próximas ${ser.length} horas (km/h)</h4>${spark(ser.map(x=>x[0]/10*3.6),{col:'#f2dd6b',h:60})}<div class="scl">${ser.filter((_,j)=>j%6===0).map(x=>`<span>${arrowTo(x[1])} ${nf(x[0]/10*3.6)}</span>`).join('')}</div>`:''}
   ${tideBox(i)}
   <details><summary>Fontes e notas</summary><ol class="src"><li><a href="https://api.met.no/weatherapi/locationforecast/2.0/documentation" target="_blank" rel="noopener">MET Norway</a></li><li><a href="https://open-meteo.com/en/docs/marine-weather-api" target="_blank" rel="noopener">Copernicus Marine via Open-Meteo</a></li></ol><p>Ponto de uma grade de 7,5°. A direção do vento indica de onde ele vem; a da corrente, para onde ela vai.</p></details></div>`}
function stateExtras(s){const now=new Date(),pv=PV&&PV.cel?PV.cel[s.c]:null,c=cellOf(s);let h='';
  {const n=nowOf(s);if(n&&(n.o3!=null||n.uv!=null||n.pm10!=null))h+=`<h4>Ar e radiação (modelos CAMS e MET Norway)</h4><div class="nums"><div><b>${n.uv!=null?`<span class="aq" style="background:${COLF.u(n.uv)}">${nf(n.uv,1)}</span>`:'—'}</b><small>Índice UV ${esc(UVN(n.uv))}</small></div><div><b>${n.qe!=null?nf(n.qe):'—'}</b><small>Índice europeu (EAQI)</small></div><div><b>${n.pm10!=null?nf(n.pm10)+' µg/m³':'—'}</b><small>PM10</small></div><div><b>${n.o3!=null?nf(n.o3)+' µg/m³':'—'}</b><small>Ozônio</small></div><div><b>${n.no2!=null?nf(n.no2)+' µg/m³':'—'}</b><small>Dióxido de nitrogênio</small></div><div><b>${n.dust!=null?nf(n.dust)+' µg/m³':'—'}</b><small>Poeira do deserto</small></div></div><p class="stamp">Índice AQI e UV: previsão para agora. Os demais valores são os da coleta diária, em grade de 4°${AR&&AR.atualizado?` (<span data-t="${esc(AR.atualizado)}">${esc(rel(AR.atualizado))}</span>)`:''}.</p>`}
  if(FO&&FO.estados){const f=FO.estados[s.id];h+=`<h4>Focos de calor (últimas 24 h)</h4><p>${f?`<b>${nf(f[0])}</b> focos detectados por satélite em ${esc(s.n)}, com ${nf(f[1])} MW de potência radiativa somada.`:`Nenhum foco detectado em ${esc(s.n)} nas últimas 24 horas.`} <small style="color:var(--mute)">NASA FIRMS · ${esc(FO.satelite||'')}</small></p>`}
  if(c&&c.d){const i=hourIdx(c),dd=c.d.slice(i,i+12),ww=c.w.slice(i,i+12),gg=(c.g||[]).slice(i,i+12);h+=`<h4>Vento nas próximas 12 horas</h4><div class="windrow">${dd.map((d,j)=>`<span><b>${arrowTo(d)}</b>${nf(ww[j]/10*3.6)}<small>${gg[j]?nf(gg[j]/10*3.6):''}</small><small>${esc(localTime(s,new Date(new Date(c.t0).valueOf()+(i+j)*36e5)).slice(0,2))}h</small></span>`).join('')}</div><p class="stamp">Setas: para onde o vento sopra · km/h · rajadas abaixo</p>`}
  const sea=nearestSea(s.lat,s.lng);if(sea){const m=MC?MC.v[sea.i]:null,w=windAt(MV.v[sea.i],mvIdx());h+=`<h4>Mar mais próximo (${nf(sea.km)} km)</h4><div class="nums"><div><b>${m&&m[5]!=null?nf(m[5],1)+' °C':'—'}</b><small>Temperatura do mar</small></div><div><b>${m&&m[2]!=null?nf(m[2],1)+' m':'—'}</b><small>Ondas</small></div><div><b>${m&&m[0]!=null?`${flowArrow(m[1])} ${nf(m[0],1)} km/h`:'—'}</b><small>Corrente</small></div><div><b>${w?`${arrowTo(w[1])} ${nf(w[0]/10*3.6)} km/h`:'—'}</b><small>Vento no mar</small></div></div>${tideBox(sea.i,true)}<button class="lnk" type="button" data-w="o:${sea.i}">abrir ficha do mar</button>`}
  const rv=nearestRiver(s.lat,s.lng);if(rv){const st=riverStats(rv.r);h+=`<h4>Rio monitorado mais próximo (${nf(rv.km)} km)</h4><p><button class="lnk" type="button" data-w="${esc(rv.r.id)}">Rio ${esc(rv.r.rio)} em ${esc(rv.r.local)}</button>: ${nf(st.now)} m³/s, ${esc(st.st)} (média de 60 dias: ${nf(st.mean)} m³/s).</p>`}
  /* luz e sombra */
  const sa=sunPos(now,s.lat,s.lng).alt/DEG,shadow=sa>0.5?1/Math.tan(sa*DEG):null;const T=d=>d?localTime(s,d):'—';
  const gh=sunAngleTimes(now,s.lat,s.lng,6),bh=sunAngleTimes(now,s.lat,s.lng,-4),nt=sunAngleTimes(now,s.lat,s.lng,-12),at=sunAngleTimes(now,s.lat,s.lng,-18);
  h+=`<h4>Luz e sombra</h4><div class="astrog"><div><small>Sombra de uma pessoa de 1,70 m agora</small><b>${shadow===null?'sem sombra (Sol abaixo do horizonte)':shadow>40?'muito longa':nf(shadow*1.7,1)+' m'}</b></div><div><small>Hora dourada</small><b>até ${T(gh[0])} · desde ${T(gh[1])}</b></div>
   <div><small>Hora azul</small><b>${T(bh[0])} · ${T(bh[1])}</b></div><div><small>Crepúsculo náutico / astronômico</small><b>${T(nt[1])} / ${T(at[1])}</b></div></div>`;
  /* céu desta noite */
  let tn=now,night=sa<-6;if(!night){tn=nt[1]&&nt[1]>now?nt[1]:(()=>{const x=sunAngleTimes(new Date(now.valueOf()+DAYMS),s.lat,s.lng,-12);return x[1]||new Date(now.valueOf()+6*36e5)})()}
  const when=night?'agora':`às ${localTime(s,tn)}, ao escurecer`;
  const pl=planets(tn).map(p=>{const a=objAlt(p.ra,p.dec,tn,s.lat,s.lng),rs=riseSet(t=>objAlt(p.ra,p.dec,t,s.lat,s.lng),tn,s.lat,s.lng);return{...p,a,rs}}).filter(p=>p.mag<6.5||p.a>0);
  h+=`<h4>Planetas em ${esc(s.n)} ${esc(when)}</h4><table class="wtbl"><tbody>${pl.map(p=>`<tr><td>${esc(p.n)}</td><td style="color:var(--mute)">${p.elong<15?'perto do Sol, sem observação':p.a>0?`${nf(p.a)}° acima do horizonte · põe-se ${T(p.rs.set)}`:`abaixo do horizonte · nasce ${T(p.rs.rise)}`}</td><td>${p.a>0&&p.elong>=15?(p.mag<=1.5?'a olho nu':p.mag<6.5?'céu escuro':'telescópio'):''}</td></tr>`).join('')}</tbody></table>`;
  const st=STARS.map(([n,cn,raH,dec,mag,ly])=>({n,cn,mag,ly,a:objAlt(raH*15*DEG,dec*DEG,tn,s.lat,s.lng)})).filter(x=>x.a>10).slice(0,8);
  h+=`<h4>Estrelas brilhantes acima do horizonte ${esc(when)}</h4>${st.length?`<table class="wtbl"><tbody>${st.map(x=>`<tr><td>${esc(x.n)}</td><td style="color:var(--mute)">${esc(x.cn)} · ${nf(x.a)}° de altura</td><td>${nf(x.ly,x.ly<10?2:0)} anos-luz</td></tr>`).join('')}</tbody></table>`:'<p>Nenhuma das estrelas mais brilhantes está acima de 10° agora.</p>'}`;
  const sh=showersNow(now).find(x=>x.ativo);if(sh){const ra=objAlt(sh.ra,sh.dec,tn,s.lat,s.lng);h+=`<p><b>Chuva de meteoros ativa: ${esc(sh.n)}</b> (pico ${esc(fmtD(sh.peak.toISOString().slice(0,10)))}, até ${sh.zhr}/h). Radiante ${ra>0?`${nf(ra)}° acima`:'abaixo'} do horizonte ${esc(when)}.</p>`}
  if(SATS.length&&window.satellite){const iss=SATS[0],ps=satPasses(iss,s.lat,s.lng);h+=`<h4>Passagens da ${esc(iss.short)} nas próximas 24 h</h4>${ps.length?`<table class="wtbl"><tbody>${ps.map(p=>`<tr><td>${esc(T(p.ini))}–${esc(T(p.fim))}</td><td style="color:var(--mute)">altura máx. ${nf(p.max)}°</td><td>${p.vis?'visível a olho nu*':'de dia'}</td></tr>`).join('')}</tbody></table><p class="stamp">*Céu escuro no local; a estação precisa estar iluminada pelo Sol para brilhar.</p>`:'<p>Nenhuma passagem acima de 10° nas próximas 24 horas.</p>'}`}
  return h}
function sunAngleTimes(date,lat,lng,h){const lw=RAD*-lng,phi=RAD*lat,d=toD(date),n=Math.round(d-0.0009-lw/(2*Math.PI)),ds=0.0009+lw/(2*Math.PI)+n,M=solM(ds),L=eclL(M),dec=decOf(L,0),Jn=J2000+ds+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);
  const w=Math.acos((Math.sin(h*RAD)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec)));if(isNaN(w))return[null,null];const a=0.0009+(w+lw)/(2*Math.PI)+n,Js=J2000+a+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);return[fromJ(Jn-(Js-Jn)),fromJ(Js)]}
/* ---------- aba Águas ---------- */
function renderWaterPane(){const ul=$('#paneW');if(!ul||ul.hidden)return;const q=filt.q;const rows=[];
  const pass=NV?[...NV.passagens].map(p=>({p,s:passStats(p)})).filter(x=>!q||ptName(x.p.nome).toLowerCase().includes(q)).sort((a,b)=>b.s.a7-a.s.a7):[];
  const rios=RV?RV.estacoes.map(r=>({r,s:riverStats(r)})).filter(x=>!q||(x.r.rio+' '+x.r.local).toLowerCase().includes(q)).sort((a,b)=>b.s.sev-a.s.sev||b.s.now-a.s.now):[];
  const sea=[];if(MC&&MV){const hi=mvIdx();MC.v.forEach((v,i)=>{if(v)sea.push({i,v,w:windAt(MV.v[i],hi)})})}
  const top=(arr_,f,n=5)=>[...arr_].filter(x=>f(x)!=null).sort((a,b)=>f(b)-f(a)).slice(0,n);
  const item=(id,col,h3,p,tv)=>`<li><button class="item" type="button" data-w="${esc(id)}"><span class="sw" style="background:${col}"></span><span><h3>${esc(h3)}</h3><p>${esc(p)}</p></span><span class="tv">${esc(tv)}</span></button></li>`;
  if(pass.length){rows.push(`<li class="grp">Passagens marítimas · navios por dia</li>`);for(const {p,s} of pass)rows.push(item(p.id,s.var<-0.3?'#ff9a2e':'#ffd696',ptName(p.nome),`${s.var>=0?'+':''}${nf(s.var*100)}% vs. 30 dias · até ${fmtD(s.dia)}`,nf(s.a7)))}
  if(rios.length){rows.push(`<li class="grp">Grandes rios · vazão (m³/s)</li>`);for(const {r,s} of rios)rows.push(item(r.id,s.sev>=2?(s.st.includes('vazante')?'#e8b04a':'#4f8bff'):'#7fd0ff',`${r.rio} — ${r.local}`,`${s.st} · ${s.tr>=0?'▲':'▼'}${nf(Math.abs(s.tr*100))}% em 7 dias`,nf(s.now)))}
  if(sea.length&&!q){const ll=x=>`${nf(Math.abs(MV.pts[x.i][0]),0)}°${MV.pts[x.i][0]<0?'S':'N'} ${nf(Math.abs(MV.pts[x.i][1]),0)}°${MV.pts[x.i][1]<0?'O':'L'}`;
    rows.push(`<li class="grp">Ondas mais altas</li>`);for(const x of top(sea,x=>x.v[2]))rows.push(item('o:'+x.i,'#7fe6ff',`Ondas de ${nf(x.v[2],1)} m`,ll(x)+(x.v[4]?` · período ${nf(x.v[4])} s`:''),nf(x.v[2],1)+' m'));
    rows.push(`<li class="grp">Correntes mais fortes</li>`);for(const x of top(sea,x=>x.v[0]))rows.push(item('o:'+x.i,CUR(x.v[0]),`Corrente de ${nf(x.v[0],1)} km/h para ${dirName(x.v[1])}`,ll(x),nf(x.v[0],1)));
    rows.push(`<li class="grp">Ventos mais fortes no mar</li>`);for(const x of top(sea,x=>x.w?x.w[0]:null))rows.push(item('o:'+x.i,COLF.w(x.w[0]/10*3.6),`Vento de ${nf(x.w[0]/10*3.6)} km/h de ${dirName(x.w[1])}`,ll(x)+` · ar ${nf(x.w[2]/10,1)} °C`,nf(x.w[0]/10*3.6)));
    rows.push(`<li class="grp">Mar mais quente e mais frio</li>`);for(const x of [...top(sea,x=>x.v[5],3),...top(sea,x=>x.v[5]==null?null:-x.v[5],3)])rows.push(item('o:'+x.i,SST(x.v[5]),`Superfície do mar a ${nf(x.v[5],1)} °C`,ll(x),nf(x.v[5],1)+'°'))}
  if(!rows.length)rows.push('<li class="empty">Carregando dados das águas…</li>');ul.innerHTML=rows.join('');ul.querySelectorAll('[data-w]').forEach(b=>b.addEventListener('click',()=>{openFocus('w',b.dataset.w);if(innerWidth<=720)toggleSide(false)}));$('#nW').textContent=(pass.length+rios.length)||''}
/* ---------- céu: seções extras ---------- */
function skyExtras(){const now=new Date();let h='';const al=CEU?arr(CEU.alertas):[];
  h+=`<h4>Alertas do céu e do espaço</h4>`;const items=[];
  for(const a of al.slice(0,8))items.push(`<div class="row"><span><b>${esc(SWPT(a.titulo)||a.id)}</b>${a.escala?` · escala ${esc(a.escala)}`:''}<br><small style="color:var(--mute)">NOAA SWPC</small></span><span>${esc(fmtDT(a.t))}</span></div>`);
  for(const n of arr(CEU&&CEU.asteroides).filter(x=>x.dist_ld<=1.5&&new Date(x.t.replace(/-(\w{3})-/,' $1 '))>now-2*DAYMS))items.push(`<div class="row"><span><b>Asteroide ${esc(n.nome)} passa a ${nf(n.dist_ld,2)} distância lunar</b><br><small style="color:var(--mute)">${nf(n.vel_kms,1)} km/s · NASA JPL</small></span><span>${esc(n.t)}</span></div>`);
  for(const sh of showersNow(now).filter(x=>x.ativo))items.push(`<div class="row"><span><b>Chuva de meteoros ativa: ${esc(sh.n)}</b><br><small style="color:var(--mute)">pico ${esc(fmtD(sh.peak.toISOString().slice(0,10)))} · até ${sh.zhr}/h</small></span><span>até ${esc(fmtD(sh.en.toISOString().slice(0,10)))}</span></div>`);
  h+=items.length?items.join(''):'<p style="color:var(--mute)">Nenhum alerta espacial nas últimas 96 horas.</p>';
  if(SATS.length&&window.satellite){h+=`<h4>Estações e telescópios em órbita agora</h4>`;for(const s of SATS){const p=satPos(s);if(p)h+=`<div class="row"><span><b>${esc(s.nome)}</b><br><small style="color:var(--mute)">${nf(Math.abs(p.lat),1)}° ${p.lat<0?'S':'N'}, ${nf(Math.abs(p.lng),1)}° ${p.lng<0?'O':'L'}</small></span><span>${nf(p.h)} km<br><small style="color:var(--mute)">${nf(p.v*3600)} km/h</small></span></div>`}}
  const pl=planets(now);h+=`<h4>Planetas</h4>${pl.map(p=>`<div class="row"><span><b>${esc(p.n)}</b><br><small style="color:var(--mute)">${p.elong<15?'perto do Sol, sem observação':`${nf(p.elong)}° do Sol · visível ${p.east?'ao anoitecer, a oeste':'de madrugada, a leste'}`}</small></span><span>${nf(p.dist,2)} UA<br><small style="color:var(--mute)">${p.mag<=1.5?'a olho nu':p.mag<6.5?'olho nu em céu escuro':'telescópio'}</small></span></div>`).join('')}`;
  const ast=arr(CEU&&CEU.asteroides).slice().sort((a,b)=>a.dist_au-b.dist_au).slice(0,6);if(ast.length)h+=`<h4>Asteroides que passam perto (60 dias)</h4>${ast.map(n=>`<div class="row"><span><b>${esc(n.nome)}</b><br><small style="color:var(--mute)">${nf(n.vel_kms,1)} km/s${n.h?` · magnitude absoluta ${nf(n.h,1)}`:''}</small></span><span>${nf(n.dist_ld,2)} DL<br><small style="color:var(--mute)">${esc(n.t)}</small></span></div>`).join('')}<p style="color:var(--mute);font-size:12px">DL = distância Terra–Lua (384 mil km). Nenhum dos objetos listados tem risco de impacto.</p>`;
  const bo=arr(CEU&&CEU.bolidos).slice(0,5);if(bo.length)h+=`<h4>Bólidos recentes</h4>${bo.map(b=>`<div class="row"><span><b>${esc(fmtD(b.t.slice(0,10)))} ${esc(b.t.slice(0,4))}</b><br><small style="color:var(--mute)">${nf(Math.abs(b.lat),1)}° ${b.lat<0?'S':'N'}, ${nf(Math.abs(b.lng),1)}° ${b.lng<0?'O':'L'}${b.alt_km?` · ${nf(b.alt_km)} km de altitude`:''}</small></span><span>${b.impacto_kt!=null?nf(b.impacto_kt,2)+' kt':''}</span></div>`).join('')}`;
  const sh=showersNow(now).slice(0,5);h+=`<h4>Chuvas de meteoros</h4>${sh.map(x=>`<div class="row"><span><b>${esc(x.n)}</b>${x.ativo?' · ativa':''}<br><small style="color:var(--mute)">${esc(fmtD(x.st.toISOString().slice(0,10)))} a ${esc(fmtD(x.en.toISOString().slice(0,10)))} · até ${x.zhr}/h</small></span><span>pico ${esc(fmtD(x.peak.toISOString().slice(0,10)))}</span></div>`).join('')}`;
  return h}
/* ---------- clique no oceano e painel de camadas ---------- */
function oceanClick(co){if(!co||!MV)return false;const s=nearestSea(co.lat,co.lng,520);if(!s)return false;openFocus('w','o:'+s.i);return true}
function buildOvPanel(){const box=$('#ovpop');const L=[['vento','Vento em terra e no mar'],['corr','Correntes oceânicas'],['rios','Rios e vazões'],['rotas','Rotas marítimas e passagens'],['crep','Terminador e crepúsculos'],['sat','Satélites (estações, Hubble e de observação da Terra)'],['focos','Focos de calor das últimas 24 h (NASA FIRMS)'],['nuvens','Nuvens (imagem ilustrativa da NASA)']];
  box.innerHTML=`<h5 style="margin-top:0">Camadas sobre o globo</h5>${L.map(([k,n])=>`<label class="ck"><input type="checkbox" data-ov="${k}" ${ov[k]?'checked':''}> ${n}</label>`).join('')}
   <label class="ck"><input type="checkbox" data-f="org" ${filt.org?'checked':''}> Órgãos de monitoramento</label><label class="ck"><input type="checkbox" data-f="fen" ${filt.fen?'checked':''}> Fenômenos climáticos</label><label class="ck"><input type="checkbox" data-f="aur" ${filt.aur?'checked':''}> Oval de auroras</label>
   <p style="margin:8px 0 0;font-size:11.5px">As linhas de vento e de correntes ligam os pontos coletados por interpolação. As nuvens são uma imagem de satélite fixa: ilustram, não mostram o céu de agora.</p>`;
  box.querySelectorAll('[data-ov]').forEach(c=>c.addEventListener('change',()=>{ov[c.dataset.ov]=c.checked;M.nuvens=ov.nuvens;saveOv();flush()}));
  box.querySelectorAll('[data-f]').forEach(c=>c.addEventListener('change',()=>{const k=c.dataset.f;filt[k]=c.checked;const b={org:'#borg',fen:'#bfen',aur:'#baur'}[k];$(b).setAttribute('aria-pressed',filt[k]);if(k==='aur')desenhaAurora();flush()}))}

function loadWater(announce){const tasks=[['mar_vento.json',j=>{MV=j}],['mar_correntes.json',j=>{MC=j}],['rios_vazao.json',j=>{RV=j}],['navegacao.json',j=>{NV=j}],['ceu.json',j=>{CEU=j;satInit()}],['ar.json',j=>{AR=j}],['indicadores.json',j=>{IND=j}],['focos.json',j=>{FO=j}]];
  Promise.all(tasks.map(([f,fn])=>J(f).then(fn).catch(()=>{}))).then(()=>{refreshWater();if(K.c.store.size||EVRAW.length)mergeEvents(announce);renderWaterPane();if(tab==='k')renderSky();if(tab==='i')renderPlanet();flush();campos()})}
$('#bov').addEventListener('click',()=>{buildOvPanel();$('#ovpop').style.top=($('#hdr').getBoundingClientRect().bottom+8)+'px';tog($('#bov'),$('#ovpop'))});
setInterval(()=>{if(document.hidden)return;if(ov.sat&&SATS.length){satData();M.pede()}},1000);setInterval(()=>{if(!document.hidden&&tab==='k'&&!$('#paneK').matches(':hover'))renderSky()},10000);
setInterval(()=>{if(!document.hidden){placeSun();campos();flush()}},60000);placeSun();

/* ================= dados ao vivo ================= */
const st=(cls,txt)=>{$('#ldot').className='dot '+cls;$('#lstate').textContent=txt};
function showMeta(m){lastMeta=m;const t=m&&m.atualizadoEm;$('#lupd').textContent=t?`Coleta ${rel(t)}`:'';
  const age=t?(Date.now()-new Date(t))/36e5:99;const mant=Object.entries(m&&m.fontes||{}).filter(([,v])=>v&&(v.erro||v.mantido)).length;st(age<26?'on':'warn',age<26?'Atualização diária em dia':'Atualização atrasada: dados com mais de 26 h');$('#ldot').title=$('#lstate').textContent+(mant?` · ${mant} fonte${mant>1?'s':''} com o último valor bom`:'');
  if(m&&m.fontes)$('#srcst').textContent='Fontes: '+Object.entries(m.fontes).map(([k,v])=>`${k} ${v&&v.mantido?`(mantido de ${fmtD(v.mantido)})`:v&&v.erro?'(indisponível)':'✓'}`).join(' · ')}
function mostraKp(){const k=kpValor();$('#kpval').textContent=k?nf(k.v,1):'–';$('#kpchip').title=`Índice geomagnético Kp (0–9)${k?' · '+k.tipo:''}`}
function applySpace(j){SP=j;mostraKp();desenhaAurora();if(tab==='k')renderSky()}
function applyAgora(j){const first=!AG;AG=j;if(focus&&(focus.k==='s'||focus.k==='p'))renderBalloon();if(!first)log('Previsão dos Estados atualizada');flush();campos()}
const J=u=>fetch(u+(u.includes('?')?'&':'?')+'t='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw 0;return r.json()});
Promise.all([J('eventos.json'),J('sistemas.json').catch(()=>[])])
  .then(([c,e])=>{reconcile('e',e,false);EVRAW=arr(c);mergeEvents(false);log(`${K.c.store.size} eventos e alertas e ${K.e.store.size} sistemas carregados`)})
  .catch(()=>st('warn','Falha ao carregar os eventos'));
J('agora.json').then(applyAgora).catch(()=>st('warn','Falha ao carregar a previsão'));
J('espaco.json').then(applySpace).catch(()=>{});
loadWater(false);J('rotas.json').then(j=>{GEO_L=arr(j);flush()}).catch(()=>{});J('rios_geo.json').then(j=>{GEO_R=arr(j);flush()}).catch(()=>{});
J('conteudo/ceu_eventos.json').then(j=>{SKYEV=arr(j);if(tab==='k')renderSky()}).catch(()=>{});
setInterval(()=>{if(!document.hidden&&EVRAW.some(e=>!vigente(e)&&K.c.store.has(String(e.id))))mergeEvents(false)},300000);
J('meta.json').then(showMeta).catch(()=>{});
let lastStamp='';
setInterval(()=>{J('meta.json').then(m=>{showMeta(m);if(m.atualizadoEm===lastStamp)return;const fresh=lastStamp!=='';lastStamp=m.atualizadoEm;if(!fresh)return;
  J('eventos.json').then(l=>{EVRAW=arr(l);mergeEvents(true)}).catch(()=>{});loadWater(true);J('sistemas.json').then(l=>reconcile('e',l,true)).catch(()=>{});
  J('agora.json').then(applyAgora).catch(()=>{});J('espaco.json').then(applySpace).catch(()=>{});PV=null;PVok.clear();if(focus&&focus.k==='s')renderBalloon()}).catch(()=>{})},300000);
J('meta.json').then(m=>{lastStamp=m.atualizadoEm}).catch(()=>{});
setInterval(()=>{mostraKp();desenhaAurora();if(AG){if(focus&&focus.k==='s'&&!bal.matches(':hover'))renderBalloon()}},600000);
(async()=>{try{SAMPLE=await window.claude?.use?.('sample')}catch(e){}if(SAMPLE)$('#bbrief').hidden=false})();
atlasGlifos();M.nuvens=ov.nuvens;M.texturas();if(semGL){start();log('Este navegador não tem WebGL 2: o globo 3D fica desligado, mas listas, buscas e fichas funcionam')}
window.__globo=M;
})();
