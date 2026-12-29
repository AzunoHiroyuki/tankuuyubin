'use strict';
/* 描画まわり: アニメシェーダー、インク線の後処理、メッシュ組み立て、複葉機などの模型 */
const T = THREE;
T.ColorManagement.enabled = false;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const f = v => v * v * (3 - 2 * v), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const L = (a, b, c) => lerp(h3(X, b, c), h3(X + 1, b, c), u);
  return lerp(lerp(L(0, Y, Z), L(0, Y + 1, Z), v), lerp(L(0, Y, Z + 1), L(0, Y + 1, Z + 1), v), w);
}

/* ---------- 共有ユニフォーム ---------- */
const C3 = h => new T.Color(h);
const U = {
  uSuck: { value: 0 }, uMouth: { value: new T.Vector3() }, /* 主が世界をのみこむ場面: 0=ふつう 1=すべて口の中 */
  uLid: { value: 1 }, uCalm: { value: 0 }, uTime: { value: 0 }, uBliz: { value: 0 }, uSun: { value: new T.Vector3(.5, .7, .5).normalize() }, uBaseY: { value: 0 }, uFar: { value: 1000 },
  uFogD: { value: .003 }, uFog: { value: C3('#8db4b6') }, uSkyLow: { value: C3('#e9dcc3') }, uSkyMid: { value: C3('#e4d3b8') },
  uSkyHi: { value: C3('#d9c8ad') }, uShade: { value: C3('#8fb0bb') }, uWin: { value: C3('#f3e3bf') }, uMoon: { value: 0 },
  uAtlas: { value: null }, uNight: { value: 0 }, uTint: { value: C3('#ffffff') }, uSkyMark: { value: 1 }, uHarb: { value: new T.Vector3(0, 0, 0) }
};

const GLSL = `
uniform float uLid,uCalm,uTime,uBliz,uBaseY,uFar,uFogD,uMoon,uNight,uSkyMark; uniform vec3 uTint,uHarb; uniform vec3 uSun,uFog,uSkyLow,uSkyMid,uSkyHi,uShade,uWin; uniform sampler2D uAtlas;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 sky(vec3 d){vec3 c=mix(uSkyLow,uSkyMid,smoothstep(-.04,.24,d.y));return mix(c,uSkyHi,smoothstep(.2,.8,d.y));}
`;
const OUT = `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;\n`;

/* ---------- アニメシェーダー本体 ----------
   kind: 0=無地 1=ビル外壁 2=岩 3=雲 4=看板 5=水面 6=発光 8=草原 9=マンタ */
/* 口に近いものから順に、ねじれながら吸いこまれる */
const SUCK = `uniform float uSuck; uniform vec3 uMouth;
vec3 suck(vec3 w){ if(uSuck<=0.)return w; vec3 r=w-uMouth; float d=min(length(r.xz),2600.)/2600.,n=.5+.5*sin(w.x*.021+1.3)*sin(w.z*.026);
 float k=clamp((uSuck-d*.6-n*.1+clamp(w.y,0.,300.)*.0002)/.3,0.,1.); k=k*k*(3.-2.*k); float a=k*k*3.6,c=cos(a),s=sin(a); r.xz=mat2(c,s,-s,c)*r.xz; float e=k*k*k; r.xz*=1.-k; r.y=r.y*(1.-e*e)+sin(k*3.1416)*70.*n*max(0.,1.-d*2.2); return uMouth+r; } /* まず足もとへ集まり、そのあと柱をのぼる */
`;
const TOON_V = SUCK + `
attribute float aKind; varying vec3 vN,vW,vC; varying vec2 vUv; varying float vK,vD;
uniform float uTime;
void main(){
 vec3 p=position,n=normal; mat4 m=modelMatrix;
 #ifdef USE_INSTANCING
 m=m*instanceMatrix;
 #endif
 if(aKind>8.5&&aKind<9.5){float a=abs(p.x)/7.;p.y+=sin(uTime*2.6+m[3].x*.1-a*1.3)*a*a*2.6;}
 vec4 w=m*vec4(p,1.); w.xyz=suck(w.xyz); vW=w.xyz; vN=normalize(mat3(m)*n); vC=color; vUv=uv; vK=aKind;
 vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v;
}`;
const TOON_F = OUT + GLSL + `
varying vec3 vN,vW,vC; varying vec2 vUv; varying float vK,vD; uniform float uFlash,uSuck;
void main(){
 if(uSuck>.56&&vD<960.&&noise(gl_FragCoord.xyx*.011+vW*.003)<smoothstep(.56,.74,uSuck)*1.05)discard; /* 最後は、手前をおおう海や雲がちぎれて消える */
 vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N;
 vec3 V=normalize(cameraPosition-vW); int k=int(vK+.5); vec3 b=vC; float e=1.,br=0.,lit=0.,fm=1.;
 if(k==1&&abs(N.y)<.5){
  vec2 g=vUv/vec2(3.1,3.5),c=fract(g)-.5,id=floor(g);
  float fd=1.-smoothstep(.2,.8,fwidth(g.x)+fwidth(g.y)),h=hash(id+floor(vC.xy*97.));
  float w=step(abs(c.x),.33)*step(abs(c.y),.27),sill=step(abs(c.y+.33),.035)*step(abs(c.x),.4);
  bool on=h>.84-.42*uNight; vec3 wc=on?uWin:b*(.55+.35*h); lit=on?w*fd:0.; wc=mix(wc,b*.45,step(abs(c.x),.02)+step(abs(c.y-.08),.02)*.7);
  b=mix(b,wc,w*fd); b=mix(b,b*1.28,sill*fd);
  b*=1.-.22*smoothstep(.45,.8,noise(vec3(vUv*vec2(.55,.08),vC.x*40.)));
 }
 if(k==11&&abs(N.y)<.5){ // 積み重なった住まい: 一戸ごとに色がちがい、鳥かごのベランダ、室外機、洗濯物がつく
  vec2 g=vUv/vec2(3.6,3.1),c=fract(g)-.5,id=floor(g); float s0=floor(vC.x*83.+vC.z*57.),h=hash(id+s0),h2=hash(id*1.7+s0+9.),h3=hash(id.yx+s0+4.),aa=fwidth(g.x)+fwidth(g.y),fd=1.-smoothstep(.22,.9,aa),fn=1.-smoothstep(.05,.2,aa);
  vec3 q=b*(.84+.3*h); q=mix(q,h2>.93?vec3(.93,.66,.56):h2>.86?vec3(.56,.75,.74):vec3(.93,.84,.62),step(.8,h2)*.6);
  bool on=h3>.8-.42*uNight; float w=step(abs(c.x-.04),.31)*step(abs(c.y-.09),.25); vec3 wc=on?(h>.74?vec3(.72,.93,.83):h>.58?vec3(1.,.77,.66):uWin):b*(.42+.3*h);
  wc=mix(wc,b*.4,max(step(abs(c.x-.04),.018),step(abs(c.y-.16),.018))*.75); q=mix(q,wc,w); lit=on?w*fd:0.;
  float cg=step(.42,h2)*step(h2,.8)*step(c.y,-.02)*step(-.4,c.y)*step(abs(c.x),.43),bar=max(step(.62,fract(c.x*13.)),max(step(abs(c.y+.04),.022),step(abs(c.y+.38),.022)));
  q=mix(q,mix(b*.62,vec3(.36,.43,.47),.5),cg*mix(.45,bar*.85,fn)); lit*=1.-cg*.6;
  float ln=step(.72,h)*cg*step(-.32,c.y)*step(c.y,-.09)*step(.3,fract(c.x*4.6)); q=mix(q,mix(vec3(.97,.93,.86),mix(vec3(.88,.5,.43),vec3(.45,.62,.74),step(.5,h3)),step(.45,hash(vec2(floor(c.x*4.6),h)))),ln*.9);
  float ac=step(h2,.24)*step(abs(c.x+.2),.15)*step(abs(c.y+.31),.1); q=mix(q,vec3(.86,.88,.84),ac); q=mix(q,b*.5,ac*step(length((c-vec2(-.24,-.31))*vec2(1.16,1.)),.065));
  q*=1.-.3*step(.455,abs(c.y)); q*=1.-.42*step(.93,hash(vec2(id.x,s0)))*step(abs(c.x+.42),.035);
  b=mix(b*.93,q,fd); b*=1.-.3*smoothstep(.42,.8,noise(vec3(vUv*vec2(.42,.05),vC.x*40.)));
 }
 if(k==2){br=(noise(vW*vec3(.35,.8,.35))-.5)*.7+(noise(vW*vec3(1.6,2.6,1.6))-.5)*.4;
  b*=.9+.22*step(.55,noise(vW*vec3(.25,1.3,.25)));}
 if(k==8){br=(noise(vW*.09)-.5)*.5;float s=noise(vec3(vUv*vec2(.5,.09),1.));b=mix(b,b*1.12+.02,step(.56,s));b=mix(b,b*.9,step(.72,noise(vec3(vUv*.12,4.))));}
 if(k==10){br=(noise(vW*.045)-.5)*.45;float s=noise(vec3(vUv*.05,1.)),q=smoothstep(.80,.74,N.y+(noise(vW*.12)-.5)*.12)*step(6.,vW.y);
  b=mix(b,b*1.09+.015,step(.56,s)*(1.-q));b=mix(b,vec3(.69,.67,.60)*(.86+.24*step(.5,noise(vW*vec3(.05,.30,.05)))),q);br+=q*(noise(vW*vec3(.2,.4,.2))-.5)*.5;}
 if(k==4){float g=texture(uAtlas,vUv).r*step(.5,abs(N.z)+abs(N.x)+abs(N.y));
  vec3 gc=dot(b,vec3(.33))>.62?vec3(.87,.42,.34):vec3(.96,.9,.78);b=mix(b,gc,g);lit=.62;}
 if(k==3){br=(noise(vW*.05)-.5)*.6+(noise(vW*.17)-.5)*.35;e=0.;fm=.5;}
 float nl=dot(N,uSun)+br;
 float l1=smoothstep(-.03,.03,nl-.06),l2=smoothstep(-.03,.03,nl-.66);
 vec3 col=mix(b*uShade,b,l1); col=mix(col,min(b*1.13+vec3(.035,.03,.015),1.),l2);
 if(k==3){float h=clamp(vUv.y+br*.25,0.,1.);vec3 lo=mix(uFog,uSkyMid,.35);
  col=mix(mix(lo,b,.38),b,smoothstep(-.04,.04,nl-.02)*smoothstep(.02,.3,h)); col=mix(col,min(b*1.07,1.),l2);}
 if(k==5){
  vec2 q=vUv; float a=noise(vec3(q*vec2(.10,.035),uTime*.22)),c=noise(vec3(q*vec2(.42,.12)+a*3.,uTime*.45));
  float fd=1.-smoothstep(120.,520.,vD);
  col=mix(b*.86,b*1.08,smoothstep(.42,.45,a));
  col=mix(col,vec3(.98,.95,.86),step(.70,c)*(.25+.6*fd));
  float sp=pow(max(0.,dot(reflect(-V,vec3(0,1,0)),normalize(vec3(uSun.x,uSun.y*.6,uSun.z)))),6.);
  col=mix(col,sky(reflect(-V,vec3(0,1,0))),.35+.3*pow(1.-max(V.y,0.),3.)); col+=step(.62,c+sp*.4)*sp*.35; e=.25;}
 if(k!=3&&k!=5&&k!=6){float r=pow(1.-max(dot(N,V),0.),3.);col+=uSkyLow*.13*step(.42,r*(.4+.6*l1));}
 col*=mix(uTint,vec3(1.),lit*uNight);
 if(k==5&&uHarb.z>0.&&uNight>.02){vec2 r=vW.xz-cameraPosition.xz;float az=atan(r.x,-r.y),l=noise(vec3(az*34.,1.,3.)),d=length(vW.xz-uHarb.xy),rp=noise(vec3(vW.x*.10,vW.z*.42,uTime*1.1));
  float g=smoothstep(.42,.72,l)*smoothstep(.40,.62,rp)*smoothstep(uHarb.z*1.75,uHarb.z*.55,d)*uNight;col=mix(col,mix(vec3(.62,.95,.92),vec3(1.,.90,.58),step(.5,noise(vec3(az*17.,5.,1.)))),g*.88);
  float mo=(1.-smoothstep(.015,.055,abs(az+.159)))*smoothstep(.36,.58,rp)*uNight;col=mix(col,vec3(1.,.99,.92),mo*.72);}
 if(k==6){col=b;e=.35;fm=.35;}
 col=mix(col,vec3(1.,.97,.9),uFlash);
 float f=1.-exp(-vD*uFogD);
 f=max(f,smoothstep(26.,-14.,vW.y-uBaseY)*smoothstep(10.,260.,vD)*.72);
 col=mix(col,uFog,f*mix(.93,1.,uBliz)*mix(fm,max(fm,.8),uBliz)); e*=1.-uBliz*smoothstep(.45,.9,f);
 float far=k==3?uFar*1.5:uFar; f=smoothstep(far*.5,far,vD); col=mix(col,sky(-V),f);
 vec3 vn=mat3(viewMatrix)*N;
 o0=vec4(col,1.); o1=vec4(vn.xy,e*(1.-smoothstep(60.,uFar*.62,vD)*.85),vD);
}`;
function toonMat(side) {
  return new T.ShaderMaterial({ uniforms: { ...U, uFlash: { value: 0 } }, vertexShader: TOON_V, fragmentShader: TOON_F, vertexColors: true, glslVersion: T.GLSL3, side: side || T.FrontSide });
}
const MAT = toonMat(), MAT2 = toonMat(T.DoubleSide);

/* ---------- 半透明の効果 ----------
   mode 0=リボン 1=水の輪 2=光の玉 3=影 4=プロペラ 8=光の柱 9=渦 10=月にそっくりな目 */
function fxMat(mode, color, alpha = 1, add = false) {
  return new T.ShaderMaterial({
    uniforms: { ...U, uCol: { value: C3(color) }, uA: { value: alpha } }, glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.NormalBlending, defines: { MODE: mode },
    vertexShader: SUCK + `varying vec2 vUv;varying float vD;void main(){vUv=uv;
     #if MODE==2||MODE==10
     #if MODE==2
     vec4 v=viewMatrix*vec4(suck(modelMatrix[3].xyz),1.);
     #else
     vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
     #endif
     v.xy+=position.xy*length(modelMatrix[0].xyz);
     #elif MODE==0||MODE==1||MODE==3
     vec4 v=viewMatrix*vec4(suck((modelMatrix*vec4(position,1.)).xyz),1.);
     #else
     vec4 v=modelViewMatrix*vec4(position,1.);
     #endif
     vD=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: OUT + GLSL + `varying vec2 vUv;varying float vD;uniform vec3 uCol;uniform float uA;
     void main(){float a=0.;vec3 c=uCol;vec2 q=vUv-.5;float r=length(q)*2.;
     #if MODE==0
     a=vUv.x*smoothstep(0.,.25,.5-abs(q.y));
     #elif MODE==7
     float dx=abs(mod(vUv.x+6.,12.)-6.),ch=step(fract((vUv.y-dx+uTime*7.)/11.),.17)*step(dx,3.2);
     c=mix(uCol,vec3(1.,.93,.86),ch*.85);a=.4+.12*exp(-vUv.y*.5)+ch*.3;
     #elif MODE==1
     float n=noise(vec3(vUv.x*46.-uTime*3.,vUv.y*7.,uTime*.6)),m=noise(vec3(vUv.x*130.-uTime*6.,vUv.y*22.,2.));
     a=.25+.75*step(.5,n);a=max(a,step(.74,m));c=mix(uCol,vec3(1.,.98,.9),step(.62,n)+step(.74,m));
     #elif MODE==2
     a=(1.-smoothstep(.0,1.,r));a=a*a*.8+.25*step(r,.42);
     #elif MODE==3
     a=1.-smoothstep(.7,.95,r+.12*(noise(vec3(vUv*9.,1.))-.5));
     #elif MODE==10
     vec2 e=q*2.;float ro=length(e);a=1.-smoothstep(.96,1.,ro);vec3 ir=mix(vec3(.90,.36,.33),vec3(.42,.80,.86),uCalm);
     c=mix(vec3(1.05,1.02,.88),vec3(1.),.2);c=mix(c,ir,smoothstep(.70,.66,ro));c=mix(c,mix(ir,vec3(1.,.93,.72),.55),smoothstep(.50,.46,ro));c=mix(c,ir*.8,step(.5,fract(atan(e.y,e.x)*4.5))*smoothstep(.66,.62,ro)*smoothstep(.40,.46,ro)*.5);
     float pu=length(e/mix(vec2(.13,.52),vec2(.32,.34),uCalm));c=mix(c,vec3(.13,.10,.24),smoothstep(1.06,.98,pu));c=mix(c,vec3(1.),smoothstep(.15,.12,length(e-vec2(-.2,.26))));
     float ld=abs(e.y+.05*(1.-uLid))-uLid*1.04*sqrt(max(0.,1.-e.x*e.x*.96));c=mix(c,uCol,smoothstep(-.015,.015,ld));c=mix(c,uCol*.55,smoothstep(.05,.02,abs(ld))*step(ro,.97));
     #elif MODE==8
     a=(.5+.5*step(fract(vUv.y*16.-uTime*1.6),.14))*(.25+.75*smoothstep(14.,70.,vD));
     #elif MODE==9
     float s=fract(vUv.x*3.+vUv.y*2.4-uTime*.55),n=noise(vec3(vUv.x*18.-uTime*3.,vUv.y*9.-uTime*2.,1.));
     a=smoothstep(0.,.4,s)*smoothstep(1.,.55,s)*(.4+.6*step(.42,n))+.10;a*=smoothstep(0.,.05,vUv.y)*smoothstep(1.,.9,vUv.y);c=mix(uCol,vec3(1.),step(.66,n)*.5);
     #elif MODE==4
     float t=atan(q.y,q.x)+uTime*38.;a=step(r,1.)*(.10+.32*step(.72,.5+.5*sin(t*2.))+.25*step(.95,r));
     #endif
     #if MODE==10
     a*=uA;
     #else
     a*=uA*(1.-smoothstep(uFar*.4,uFar*.75,vD));
     #endif
      if(a<.004)discard; o0=vec4(c,a); o1=vec4(0.);}`
  });
}

/* ---------- 空 ---------- */
function makeSky() {
  const m = new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({
    uniforms: U, glslVersion: T.GLSL3, side: T.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}`,
    fragmentShader: OUT + GLSL + `varying vec3 vP;void main(){vec3 d=normalize(vP);vec3 c=sky(d);
     float n=noise(d*vec3(5.,16.,5.)+vec3(uTime*.006,0,0))*.6+noise(d*vec3(11.,38.,11.))*.4;
     c=mix(c,mix(c,vec3(1.,.97,.9),.32),uSkyMark*smoothstep(.56,.62,n)*smoothstep(.02,.2,d.y)*(1.-smoothstep(.45,.8,d.y)));
     float mk=1.+.42*uNight;vec3 md=normalize(vec3(-.16,.40-.05*uNight,-1.));float a=length(d-md)/mk,b=length(d-normalize(md+vec3(.028,.012,0.)*mk))/mk;
     float halo=exp(-a*a*90.)*.34+exp(-a*a*14.)*.20;c=mix(c,vec3(.86,.93,1.),halo*uNight*uMoon);
     c=mix(c,mix(vec3(1.,.96,.85),vec3(1.06,1.05,.98),uNight),(1.-smoothstep(.052,.055,a))*smoothstep(.045,.049,b)*uMoon);
     vec3 g=floor(d*150.);float s=step(.9986-.004*uNight,hash3(g+7.))*(1.-smoothstep(.10,.34,length(fract(d*150.)-.5)))*smoothstep(.15,.5,d.y)*uMoon;c=mix(c,vec3(1.,.97,.88),s*.8);
     o0=vec4(c,1.);o1=vec4(0.,0.,0.,3000.);}`
  }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}

/* ---------- 後処理: インク線・紙・フィルムの傷 ---------- */
function paperTexture() {
  const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d'), r = rng(9), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { im.data[i * 4] = 128 + (r() - .5) * 110; im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  g.globalCompositeOperation = 'lighter';                    // 緑=ほこりと傷
  g.fillStyle = g.strokeStyle = 'rgb(0,255,0)';
  for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(r() * n, r() * n, .4 + r() * r() * 1.3, 0, 7); g.fill(); }
  g.lineWidth = .8;
  for (let i = 0; i < 8; i++) { const x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r() * 9 - 4, y + r() * 9, x + r() * 16 - 8, y + r() * 16 - 4); g.stroke(); }
  g.strokeStyle = 'rgba(40,0,0,.5)';
  for (let i = 0; i < 300; i++) { const x = r() * n, y = r() * n, a = r() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
class Post {
  constructor(renderer) {
    this.r = renderer;
    this.rt = new T.WebGLMultipleRenderTargets(4, 4, 2, { samples: 4, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.u = {
      tC: { value: this.rt.texture[0] }, tD: { value: this.rt.texture[1] }, tP: { value: paperTexture() }, uRes: { value: new T.Vector2() },
      uPx: { value: 1 }, uInk: { value: C3('#16292f') }, uBoost: { value: 0 }, uHit: { value: 0 }, uFr: { value: 0 }
    };
    this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D tC,tD,tP;uniform vec2 uRes;uniform float uPx,uBoost,uHit,uFr;uniform vec3 uInk;
      void main(){vec2 p=uPx/uRes,q=v-.5;float rr=dot(q,q);
       vec3 c=texture2D(tC,v).rgb;
       if(uBoost>.02){vec3 s=c;for(int i=1;i<6;i++)s+=texture2D(tC,v-q*float(i)*.016*uBoost*smoothstep(.04,.4,rr)).rgb;c=s/6.;}
       vec4 m=texture2D(tD,v),a=texture2D(tD,v+vec2(p.x,0.)),b=texture2D(tD,v-vec2(p.x,0.)),d=texture2D(tD,v+vec2(0.,p.y)),e=texture2D(tD,v-vec2(0.,p.y));
       float z=m.a;vec4 nr=m;if(a.a<nr.a)nr=a;if(b.a<nr.a)nr=b;if(d.a<nr.a)nr=d;if(e.a<nr.a)nr=e;
       float ed=(abs(a.a+b.a-2.*z)+abs(d.a+e.a-2.*z))/max(nr.a,1.);
       float en=length(a.xy-b.xy)+length(d.xy-e.xy);
       float ink=max(smoothstep(.05,.14,ed),smoothstep(.55,1.05,en)*.75)*nr.z;
       c=mix(c,mix(uInk,c*.45,.3),clamp(ink,0.,1.)*.9);
       vec2 pu=gl_FragCoord.xy/uPx/512.;
       float gr=texture2D(tP,pu).r-.5;c*=1.+gr*.12;
       vec2 of=vec2(fract(uFr*.371),fract(uFr*.713));c=mix(c,vec3(.98,.95,.88),texture2D(tP,pu*.62+of).g*.55);
       float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l),.06);
       c=c*.96+vec3(.050,.058,.055);
       c*=1.-rr*rr*.5;c=mix(c,vec3(.86,.40,.33),uHit*smoothstep(.06,.5,rr));
       gl_FragColor=vec4(c,1.);}`
    })));
  }
  size(w, h, px) { this.rt.setSize(w, h); this.u.uRes.value.set(w, h); this.u.uPx.value = Math.max(1, px); }
  /* rect を渡すと画面の一部だけに描く(後方モニター) */
  render(scene, cam, rect) { const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null); if (rect) { r.getViewport(this.vp ||= new T.Vector4()); r.setViewport(...rect); } r.render(this.scene, this.cam); if (rect) r.setViewport(this.vp); }
}

/* ---------- 看板の文字 ---------- */
const ATLAS = {};
function makeAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const font = s => `900 ${s}px "Yu Gothic","Hiragino Sans","Noto Sans JP","Meiryo",sans-serif`;
  const uv = (x, y, w, h) => [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024];
  ATLAS.v = ['喫茶室', '写真館', '電気店', '郵便局', '大食堂', '薬局', '旅館', '古書店'].map((t, i) => {
    const x = i * 128; g.lineWidth = 5; g.strokeRect(x + 10, 10, 108, 492); g.font = font(92);
    [...t].forEach((ch, j) => g.fillText(ch, x + 64, 256 + (j - (t.length - 1) / 2) * 148)); return uv(x, 0, 128, 512);
  });
  ATLAS.h = ['空中市場', '青空商店街', '無線修理', '夜間飛行', '潮見通り', '天気予報', '航空郵便'].map((t, i) => {
    const x = (i % 2) * 512, y = 512 + (i >> 1) * 128; g.lineWidth = 5; g.strokeRect(x + 10, y + 10, 492, 108); g.font = font(82);
    const w = 440 / t.length; [...t].forEach((ch, j) => g.fillText(ch, x + 256 + (j - (t.length - 1) / 2) * w, y + 68)); return uv(x, y, 512, 128);
  });
  g.fillRect(560, 916, 80, 16); g.fillRect(560, 944, 80, 16); g.fillRect(592, 944, 16, 66); ATLAS.post = uv(536, 900, 128, 124);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; U.uAtlas.value = t;
}

/* ---------- メッシュ組み立て ---------- */
const G = {
  box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 12), cone: new T.CylinderGeometry(.55, 1, 1, 12), sph: new T.SphereGeometry(1, 16, 11),
  lowsph: new T.SphereGeometry(1, 8, 6), tor: new T.TorusGeometry(1, .06, 6, 40)
};
const _c = new T.Color(), _v = new T.Vector3(), _nm = new T.Matrix3();
const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V3(sx, sy, sz));
function V3(x, y, z) { return new T.Vector3(x, y, z); }
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.k = []; this.i = []; }
  geo(g, m, col, kind = 0, fuv) {
    const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, o = this.p.length / 3; _nm.getNormalMatrix(m); _c.set(col);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b); this.k.push(kind);
      if (fuv) { const q = fuv(i, UV.getX(i), UV.getY(i)); this.u.push(q[0], q[1]); } else this.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(o + i);
    return this;
  }
  /* 箱。外壁模様のためUVはメートル単位 */
  box(m, w, h, d, col, kind = 0, uv) {
    const M = m.clone().multiply(mtx(0, 0, 0, 0, 0, 0, w, h, d));
    return this.geo(G.box, M, col, kind, (i, a, b) => {
      const f = i >> 2;
      if (kind === 4) return uv && f > 3 ? [lerp(uv[0], uv[2], a), lerp(uv[1], uv[3], b)] : [0, 1 - 2 / 1024];
      return f < 2 ? [a * d, b * h] : f < 4 ? [a * w, b * d] : [a * w, b * h];
    });
  }
  tube(pts, r, col, kind = 0, sides = 5, r2 = r) {
    const o = this.p.length / 3, n = pts.length; _c.set(col);
    for (let i = 0; i < n; i++) {
      const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), a = Math.abs(t.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0);
      const x = a.cross(t).normalize(), y = t.clone().cross(x), R = lerp(r, r2, i / (n - 1));
      for (let j = 0; j < sides; j++) {
        const q = j / sides * 6.2832, d = x.clone().multiplyScalar(Math.cos(q)).addScaledVector(y, Math.sin(q));
        this.n.push(d.x, d.y, d.z); this.p.push(pts[i].x + d.x * R, pts[i].y + d.y * R, pts[i].z + d.z * R); this.c.push(_c.r, _c.g, _c.b); this.u.push(0, 0); this.k.push(kind);
        if (i < n - 1) { const A = o + i * sides + j, B = o + i * sides + (j + 1) % sides; this.i.push(A, B, A + sides, B, B + sides, A + sides); }
      }
    }
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aKind', f(this.k, 1));
    g.setIndex(this.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
  mesh(mat = MAT) { return new T.Mesh(this.geometry(), mat); }
}
/* でこぼこの岩。box=trueなら板状 */
function rockGeo(seed, amp = .28, box = false) {
  const g = box ? new T.BoxGeometry(1, 1, 1, 7, 9, 3) : new T.SphereGeometry(1, 18, 13), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise3(x * 2.1 + seed, y * 2.1, z * 2.1) * .65 + noise3(x * 5 + seed, y * 5, z * 5) * .35 - .5;
    if (box) P.setXYZ(i, x + n * amp * .3, y + n * amp * .35, z + n * amp); else P.setXYZ(i, x * (1 + n * amp * 2), y * (1 + n * amp * 2), z * (1 + n * amp * 2));
  }
  g.computeVertexNormals(); return g;
}
const ROCK = [1, 7, 13, 22].map(s => rockGeo(s)), SLAB = [3, 11].map(s => rockGeo(s, .28, true));

function cloudGeo(seed) {
  const r = rng(seed), b = new Builder(), sph = new T.SphereGeometry(1, 13, 9), H = .75 + r() * .7;
  for (let i = 0; i < 34; i++) {
    const x = (r() + r() + r() - 1.5) * 1.15, top = H * Math.pow(Math.max(0, 1 - Math.abs(x) / 1.7), 1.4) * (.6 + .4 * Math.sin(x * 5 + seed)), y = r() * Math.max(.06, top), R = lerp(.36, .15, y / 1.4) * (.75 + r() * .5);
    b.geo(sph, mtx(x, y, (r() - .5) * .6, 0, 0, 0, R, R * .92, R), '#fdf3e0', 3, (j, u, v) => [0, clamp((y + (v - .5) * 2 * R + .12) / (H * 1.05), 0, 1)]);
  }
  return b.geometry();
}

/* ---------- 複葉機 ---------- */
function makePlane() {
  const g = new T.Group(), b = new Builder(), RED = '#e2705c', CRM = '#f6ead0', DRK = '#35525a', WOOD = '#c79a6c';
  const prof = [[0, -2.75], [.34, -2.7], [.74, -2.45], [.82, -1.9], [.8, -.6], [.7, .6], [.45, 2.2], [.2, 3.5], [0, 3.6]].map(p => new T.Vector2(p[0], p[1]));
  b.geo(new T.LatheGeometry(prof, 16), mtx(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 1.05), RED);
  b.geo(new T.CylinderGeometry(.86, .8, .55, 18), mtx(0, 0, -2.25, Math.PI / 2), CRM);
  b.geo(new T.CylinderGeometry(.26, .05, .5, 10), mtx(0, 0, -2.95, Math.PI / 2 + Math.PI), DRK);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; b.geo(G.lowsph, mtx(Math.cos(a) * .5, Math.sin(a) * .5, -2.6, 0, 0, 0, .15, .15, .22), DRK); }
  const wing = (span, ch) => {
    const s = new T.Shape(), a = span / 2, c = ch / 2, r = ch * .42; s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.quadraticCurveTo(a, -c, a, 0); s.quadraticCurveTo(a, c, a - r, c); s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, 0); s.quadraticCurveTo(-a, -c, -a + r, -c);
    return new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1, curveSegments: 6 });
  };
  const W = wing(9.2, 1.7), W2 = wing(8.2, 1.5), flat = (y, z) => mtx(0, y, z, Math.PI / 2);
  b.geo(W, flat(1.5, -1.05), CRM); b.geo(W2, flat(-.42, -.65), CRM);
  for (const x of [-1, 1]) {
    b.box(mtx(x * 3.75, 1.46, -1.05), .5, .17, 1.82, RED); b.box(mtx(x * 3.35, -.46, -.65), .45, .17, 1.62, RED);
    b.box(mtx(x * 2.35, 1.53, -1.05), 1.15, .02, 1.15, CRM);
    const q = new T.PlaneGeometry(1.2, 1.2), P = ATLAS.post; b.geo(q, mtx(x * 2.35, 1.57, -1.05, -Math.PI / 2), CRM, 4, (i, u, v) => [lerp(P[0], P[2], u), lerp(P[1], P[3], v)]);
    for (const z of [-1.55, -.4]) { b.tube([V3(x * 2.9, -.4, z + .25), V3(x * 3.1, 1.45, z)], .07, WOOD); b.tube([V3(x * .55, .5, z), V3(x * .8, 1.45, z)], .06, WOOD); }
    b.tube([V3(x * .8, 1.4, -1), V3(x * 2.95, -.35, -.7)], .025, DRK, 0, 3); b.tube([V3(x * .7, -.35, -.7), V3(x * 3.05, 1.4, -1)], .025, DRK, 0, 3);
    b.tube([V3(x * .4, -.5, -1.4), V3(x * 1.05, -1.45, -1.55)], .07, DRK); b.tube([V3(x * .4, -.5, -.5), V3(x * 1.05, -1.45, -1.55)], .06, DRK);
    b.geo(G.cyl, mtx(x * 1.12, -1.5, -1.55, 0, 0, Math.PI / 2, .46, .2, .46), DRK); b.geo(G.cyl, mtx(x * 1.12, -1.5, -1.55, 0, 0, Math.PI / 2, .22, .24, .22), CRM);
  }
  b.geo(wing(3.3, 1.05), mtx(0, .22, 3.05, Math.PI / 2), CRM);
  const fin = new T.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(.2, 1.35, 1.0, 1.45); fin.quadraticCurveTo(1.55, 1.3, 1.45, 0); fin.lineTo(0, 0);
  b.geo(new T.ExtrudeGeometry(fin, { depth: .1, bevelEnabled: false, curveSegments: 6 }), mtx(.05, .1, 2.3, 0, -Math.PI / 2, 0), RED); b.box(mtx(0, .85, 3.36), .12, .75, .24, CRM);
  b.geo(G.cyl, mtx(0, .62, .35, 0, 0, 0, .46, .34, .62), DRK); b.geo(G.sph, mtx(0, 1.02, .4, 0, 0, 0, .33, .36, .35), WOOD);
  b.geo(G.sph, mtx(0, .97, .27, 0, 0, 0, .27, .27, .27), '#f3cfae'); b.box(mtx(0, 1.06, .06), .42, .15, .12, DRK);
  b.box(mtx(0, .95, -.32, -.5), .62, .4, .04, '#cfe6e4');
  for (const x of [-1, 1]) { // 客席(三人乗りの舟形の席を左右に)
    const X = x * 1.88; b.geo(G.sph, mtx(X, .02, 1.0, 0, 0, 0, .66, .56, 2.05), RED); b.geo(G.sph, mtx(X, .09, 1.0, 0, 0, 0, .69, .13, 2.09), CRM); b.geo(G.sph, mtx(X, .34, 1.02, 0, 0, 0, .5, .3, 1.6), DRK);
    for (let i = 0; i < 3; i++) b.box(mtx(X, .66 - i * .05, .5 + i * .86, .16), .82, .62, .13, WOOD);
    b.box(mtx(X, .66, -.52, -.5), .8, .42, .04, '#cfe6e4'); for (const z of [-.1, 1.5]) b.tube([V3(x * .6, -.1, z), V3(x * 1.35, .0, z)], .08, DRK); b.tube([V3(x * .55, .35, .3), V3(x * 1.4, .25, .3)], .05, WOOD);
  }
  const mat = toonMat(); g.add(new T.Mesh(b.geometry(), mat)); g.userData.mat = mat;
  const prop = new T.Mesh(new T.PlaneGeometry(3.5, 3.5), fxMat(4, '#fff6e0')); prop.position.z = -3.05; g.add(prop);
  return g;
}

/* 尾を引くリボン(翼端の雲、マフラー) */
class Trail {
  constructor(n, w, col, a) {
    this.n = n; this.w = w; this.pts = [];
    const g = this.g = new T.BufferGeometry(), uv = [], idx = [];
    for (let i = 0; i < n; i++) { const f = 1 - i / (n - 1); uv.push(f, 0, f, 1); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, fxMat(0, col, a)); this.mesh.frustumCulled = false;
  }
  reset() { this.pts.length = 0; }
  push(p, side) {
    this.pts.unshift([p.clone(), side.clone().multiplyScalar(this.w)]); if (this.pts.length > this.n) this.pts.pop();
    const A = this.g.attributes.position; for (let i = 0; i < this.n; i++) { const q = this.pts[Math.min(i, this.pts.length - 1)]; A.setXYZ(i * 2, q[0].x - q[1].x, q[0].y - q[1].y, q[0].z - q[1].z); A.setXYZ(i * 2 + 1, q[0].x + q[1].x, q[0].y + q[1].y, q[0].z + q[1].z); } A.needsUpdate = true;
  }
}

/* 粒(火花・紙ふぶき・泡) */
class Sparks {
  constructor(n = 260) {
    this.n = n; this.l = []; this.k = 0; const g = this.g = new T.BufferGeometry(), a = (s) => new T.BufferAttribute(new Float32Array(n * s), s);
    g.setAttribute('position', a(3)); g.setAttribute('aC', a(3)); g.setAttribute('aS', a(3));
    for (let i = 0; i < n; i++) this.l.push({ t: 0 });
    this.mesh = new T.Points(g, new T.ShaderMaterial({
      glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } },
      vertexShader: `attribute vec3 aC,aS;varying vec3 vC,vS;varying float vN;uniform float uH;void main(){vC=aC;vS=aS;vec4 v=modelViewMatrix*vec4(position,1.);vN=smoothstep(6.,14.,-v.z);gl_PointSize=min(aS.x*uH/max(.1,-v.z),110.);gl_Position=projectionMatrix*v;}`,
      fragmentShader: OUT + `varying vec3 vC,vS;varying float vN;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.,a=step(r,1.);
       if(vS.z>.5){a*=.12+.75*step(.86,r)+.6*step(length(q-vec2(-.2,-.2)),.07);}
       a*=vS.y*vN;if(a<.01)discard;o0=vec4(vC,a);o1=vec4(0.);}`
    })); this.mesh.frustumCulled = false;
  }
  add(p, v, col, size, life, ring = 0, grav = 0) { const o = this.l[this.k = (this.k + 1) % this.n]; o.p = p.clone(); o.v = v.clone(); o.c = C3(col); o.s = size; o.t = o.l = life; o.r = ring; o.g = grav; }
  burst(p, col, n, sp, size, base) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, b = Math.random() * 2 - 1, c = Math.sqrt(1 - b * b); this.add(p, V3(Math.cos(a) * c, b, Math.sin(a) * c).multiplyScalar(sp * (.4 + Math.random() * .6)).add(base), col, size * (.25 + Math.random() * .45), .5 + Math.random() * .5, 0, 8); } }
  update(dt) {
    const { position: P, aC, aS } = this.g.attributes;
    this.l.forEach((o, i) => { if (o.t > 0) { o.t -= dt; o.v.y -= o.g * dt; o.p.addScaledVector(o.v, dt); P.setXYZ(i, o.p.x, o.p.y, o.p.z); aC.setXYZ(i, o.c.r, o.c.g, o.c.b); aS.setXYZ(i, o.s, clamp(o.t / o.l * 2, 0, 1), o.r); } else aS.setXYZ(i, 0, 0, 0); });
    P.needsUpdate = aC.needsUpdate = aS.needsUpdate = true;
  }
}

/* マンタ */
function mantaGeo() {
  const b = new Builder(), nu = 24, nv = 6;
  for (const side of [1, -1]) {
    const g = new T.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const u = P.getX(i) * 2, v = P.getY(i) + .5, a = Math.abs(u), lead = -3.2 + 3.6 * Math.pow(a, 1.5), trail = 2.8 - 2.6 * Math.pow(a, .7) + 1.1 * a * a, z = lerp(trail, lead, v);
      P.setXYZ(i, u * 7, side * (.95 * Math.pow(1 - a, 1.4) * Math.sin(Math.PI * Math.pow(v, .7)) + .02), z);
    }
    if (side < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } }
    g.computeVertexNormals(); b.geo(g, mtx(0, 0, 0), side > 0 ? '#2f5663' : '#dfe6d8', 9);
  }
  b.tube([V3(0, 0, 2.4), V3(0, .1, 6), V3(0, .5, 10)], .16, '#2f5663', 0, 5, .03);
  for (const x of [-1, 1]) b.tube([V3(x * .8, 0, -2.6), V3(x * 1.05, -.1, -3.7), V3(x * .8, -.3, -4.3)], .3, '#2f5663', 0, 6, .12);
  return b.geometry();
}

/* 雪。カメラのまわりの箱の中だけに降らせ、はみ出した粒は反対側へ回す(計算はすべてGPU) */
function makeSnow(n = 3200, L = 120) {
  const g = new T.BufferGeometry(), P = new Float32Array(n * 3), S = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) P[i] = Math.random() * L; for (let i = 0; i < n; i++) { S[i * 2] = .13 + Math.pow(Math.random(), 2.2) * .3; S[i * 2 + 1] = Math.random(); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aP', new T.BufferAttribute(S, 2));
  const m = new T.Points(g, new T.ShaderMaterial({
    glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uShade: U.uShade, uNight: U.uNight, uH: { value: 800 }, uOff: { value: V3(0, 0, 0) }, uStorm: { value: 0 } },
    vertexShader: `attribute vec2 aP;uniform float uTime,uH,uStorm;uniform vec3 uOff;varying float vA,vP;void main(){float r=aP.y*6.283,L=${L.toFixed(1)};
      vec3 q=position+uOff+vec3(0.,-uTime*aP.y*3.4,0.);vP=step(.955,aP.y)*uStorm;q.x+=sin(uTime*(.8+aP.y)+r)*1.3;q.z+=cos(uTime*(.6+aP.y)+r*2.)*1.1;
      q=mod(q-cameraPosition,L)-L*.5;vec4 v=viewMatrix*vec4(cameraPosition+q,1.);float d=max(.1,-v.z);
      vA=smoothstep(2.5,7.,d)*smoothstep(L*.5,L*.36,length(q));gl_PointSize=clamp(aP.x*uH/d*(1.5+uStorm*.7),1.6,15.+uStorm*9.);if(vP>.01){gl_PointSize=clamp(7.*uH/d,8.,uH*.34);vA*=smoothstep(8.,24.,d);}gl_Position=projectionMatrix*v;}`,
    fragmentShader: `precision highp float;\n` + OUT + `uniform vec3 uShade;uniform float uNight;varying float vA,vP;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;if(vP>.01){o0=vec4(vec3(.93,.97,1.),vA*vP*.42*(1.-r)*(1.-r));o1=vec4(0.);return;}float c=1.-smoothstep(.62,.8,r);
      o0=vec4(mix(mix(uShade,vec3(1.),.45),vec3(1.),c),vA*mix(.42,.96,c)*(1.-.12*uNight));o1=vec4(0.);}`
  })); m.frustumCulled = false; m.renderOrder = 3; return m;
}
