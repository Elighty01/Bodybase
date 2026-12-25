// The tissue shader. One material draws every tissue in the body; what a part looks
// like comes from the material table (tissues.js), its state from the part texture.
export const CUT = /* glsl */`uniform float uHalf,uSkin;
// the half-and-half figure: skin on one side, dissection on the other. Under intact skin nothing deeper is drawn, so muscle never pokes through.
bool cutaway(float pat,vec3 p,float n){
  if(uHalf<.5) return false; float q=(n-.5)*.016, b=.865+p.x*.42+q, w=abs(p.y-b)-(p.y<b?.05*smoothstep(-.085,-.045,p.x):0.);
  if(pat==7.) return p.x>q||(p.x>-.145&&w<.075-abs(p.x)*.12); if(pat==15.) return p.x>q;
  return uSkin>.5&&(pat==1.||pat==2.||pat==10.||pat==11.)&&p.x<q-.008&&!(p.x>-.17&&w<.1-abs(p.x)*.12);
}
`;
export const COMMON_VERT = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
in vec4 aPos; in vec2 aNor; in vec4 aMisc; in vec2 aFib;
uniform mat4 viewMatrix, projectionMatrix;
uniform sampler2D tPart, tMat; uniform vec3 uLo; uniform float uScale; uniform float uBase;
vec3 octDec(vec2 e){ vec3 v=vec3(e,1.-abs(e.x)-abs(e.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }
vec4 st,tn,gs; vec3 P0,N0;
vec3 place(out vec3 n){
  int id=int(aPos.w+.5)+int(uBase+.5); ivec2 b=ivec2((id%128)*6,id/128);
  vec4 a=texelFetch(tPart,b,0),c=texelFetch(tPart,b+ivec2(1,0),0),d=texelFetch(tPart,b+ivec2(2,0),0);
  st=texelFetch(tPart,b+ivec2(3,0),0); tn=texelFetch(tPart,b+ivec2(4,0),0); gs=texelFetch(tPart,b+ivec2(5,0),0);
  P0=uLo+aPos.xyz*uScale; N0=octDec(aNor);
  vec4 p=vec4(P0+N0*st.w,1.); n=normalize(vec3(dot(a.xyz,N0),dot(c.xyz,N0),dot(d.xyz,N0)));
  return vec3(dot(a,p),dot(c,p),dot(d,p));
}`;

export const VERT = COMMON_VERT + /* glsl */`
flat out vec4 vA,vB,vC,vS,vT; out vec3 vO,vW,vN; out vec4 vM; out vec2 vF;
void main(){
  vec3 n; vec3 w=place(n); int m=int(st.z+.5);
  vA=texelFetch(tMat,ivec2(0,m),0); vB=texelFetch(tMat,ivec2(1,m),0); vC=texelFetch(tMat,ivec2(2,m),0);
  vS=st; vT=tn;
#ifdef GHOST
  vS.x=gs.x;
#endif
  vO=P0; vW=w; vN=n; vM=aMisc; vF=aFib*.4;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

export const PICK_VERT = COMMON_VERT + /* glsl */`
uniform float uOnly; flat out vec3 vId; flat out float vPat; out vec3 vW,vO;
void main(){ vec3 n; vec3 w=place(n); vO=P0; vPat=floor(texelFetch(tMat,ivec2(2,int(st.z+.5)),0).x+.5); int id=int(aPos.w+.5)+int(uBase+.5)+1; vId=vec3(float(id&255),float((id>>8)&255),float((id>>16)&255))/255.; vW=w;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#ifdef GHOST
  if(gs.x<.35) gl_Position=vec4(2.,2.,2.,1.);
#else
  if(st.x<.35||(uOnly>.5&&st.y<.5)) gl_Position=vec4(2.,2.,2.,1.);
#endif
}`;
export const PICK_FRAG = /* glsl */`
precision highp float; flat in vec3 vId; flat in float vPat; in vec3 vW,vO; uniform vec4 uClip; out vec4 o;
` + CUT + /* glsl */`
void main(){ if(dot(vec4(vW,1.),uClip)>0.) discard;
#ifndef GHOST
  if(cutaway(vPat,vO,.5)) discard;
#endif
  o=vec4(vId,1.); }`;

export const FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
flat in vec4 vA,vB,vC,vS,vT; in vec3 vO,vW,vN; in vec4 vM; in vec2 vF;
uniform sampler3D tNoise; uniform vec4 uClip; uniform float uTime,uDim,uPx,uClipOn; uniform vec3 uHi,uCam; uniform mat4 viewMatrix;
out vec4 o;
` + CUT + /* glsl */`
float N(vec3 p){ return texture(tNoise,p).r; }
float N2(vec3 p){ return texture(tNoise,p).g; }
float ridge(float n,float w){ return smoothstep(w,0.,abs(n-.5)); }
float box(vec3 r,vec3 d,vec3 t,vec3 b,vec2 s,float e){ float k=dot(r,d); if(k<=.02) return 0.; vec2 q=abs(vec2(dot(r,t),dot(r,b))/k)-s; return smoothstep(e,-e,q.x)*smoothstep(e,-e,q.y)*smoothstep(.02,.3,k); }
// a photo studio made of three soft boxes, in camera space so tissue is always well lit
vec3 studio(vec3 r,float g){
  float e=.05+g*.9; vec3 c=mix(vec3(.018,.03,.032),vec3(.17,.215,.22),smoothstep(-.7,.9,r.y));
  c+=vec3(1.,.96,.9)*3.4*box(r,vec3(-.53,.66,.53),vec3(.77,0.,.64),vec3(-.36,-.75,.55)*-1.,vec2(.42,.62),e);
  c+=vec3(.75,.9,1.)*1.25*box(r,vec3(.86,.12,.5),vec3(-.5,0.,.86),vec3(0.,1.,0.),vec2(.16,.9),e);
  c+=vec3(1.,.9,.82)*1.5*box(r,vec3(.2,.55,-.81),vec3(1.,0.,.2),vec3(0.,.8,.55),vec2(1.1,.3),e);
  return c; }
vec3 aces(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); }
void main(){
  if(dot(vec4(vW,1.),uClip)>0.) discard;
  vec3 V=normalize(uCam-vW), n=normalize(vN); bool back=!gl_FrontFacing; float hi=vS.y;
#ifdef GHOST
  if(back) n=-n; float f=1.-abs(dot(n,V)); float glass=step(.5,vC.x)*step(12.,vC.x+.5)*step(vC.x,12.5);
  vec3 gc=mix(vec3(.62,.84,.80),vA.rgb*1.4,.25+.5*glass); float al=(.035+.42*pow(f,2.6))*min(vS.x,1.);
  if(glass>.5){ vec3 vn=normalize((viewMatrix*vec4(n,0.)).xyz),vv=normalize((viewMatrix*vec4(V,0.)).xyz); vec3 s=studio(reflect(-vv,vn),.02); float fr=.04+.96*pow(f,5.); al=.07+.45*pow(f,2.); gc=vA.rgb*.35+s*(.35+fr)*.8; al=clamp(al+dot(s,vec3(.12)),0.,.85)*min(vS.x,1.); }
  gc=mix(gc,uHi,hi*.75); al=mix(al,mix(.16+.6*pow(f,1.6),max(al,.34+.5*pow(f,1.3)),glass),hi);
  o=vec4(srgb(aces(gc)),al); return;
#endif
  float pat=floor(vC.x+.5);
  if(uHalf>.5&&cutaway(pat,vO,N(vO*2.2))) discard;
  // dissolve in and out along a noise front
  float edge=0.; if(vS.x<.995){ float d=N(vO*9.)*.65+N(vO*31.)*.35; d=clamp((d-.3)*2.5,0.,1.); if(d>vS.x) discard; edge=smoothstep(.16,0.,vS.x-d)*step(.001,1.-vS.x); }
  float sc=vC.y, sss=vC.z, bump=vC.w; float ao=vM.x; vec3 A=vA.rgb,B=vB.rgb; float rough=vA.a,wet=vB.a; vec3 col=A; float h=0.;
  float far=smoothstep(.5,3.,uPx*1400.);              // fade tiny detail when far away
  if(pat==1.){                                         // muscle: fascicles, fibres, tendon
    float s=vM.z*.5; float f1=N(vec3(vF*78.,s*2.2)), f2=N2(vec3(vF*21.,s*.9+.3)), f3=N(vec3(vF*7.,s*.5));
    float t=smoothstep(.30,.72,vM.y+(f2-.5)*.85+(f1-.5)*.35);
    col=mix(B,A,smoothstep(.28,.72,f2*.62+f1*.38)); col*=.82+.36*f3; h=(f1-.5)*.55*(1.-far)+(f2-.5)*1.5;
    vec3 T=mix(vec3(.74,.62,.47),vec3(.93,.87,.76),smoothstep(.3,.7,f1)); col=mix(col,T,t); rough=mix(rough,.34,t); h=mix(h,(f1-.5)*.6,t); sss=mix(sss,.35,t);
  } else if(pat==2.){                                  // bone: ivory with ochre in the hollows
    float a=N(vO*5.*sc),b=N2(vO*26.*sc),c=N(vO*95.*sc); float cav=1.-ao; col=mix(A,B,clamp(cav*1.25-.08+(a-.5)*.55,0.,1.)); col*=.94+.14*(b-.5); h=(b-.5)*.5+(c-.5)*.7*(1.-far); rough+=.12*(b-.5);
  } else if(pat==3.||pat==6.){                         // solid organs and gut
    float a=N(vO*7.*sc),b=N2(vO*36.*sc),c=N(vO*110.*sc); col=mix(A,B,smoothstep(.2,.95,a*.7+b*.3)); float v=ridge(N(vO*4.6*sc+.37),.016)*(pat==6.?.34:.12)+ridge(N2(vO*8.*sc+.11),.012)*(pat==6.?.2:.05); v*=smoothstep(.35,.6,N2(vO*3.1+.7)); col=mix(col,vec3(.50,.08,.07),v*(1.-far*.6)); h=(b-.5)*.7+(c-.5)*.5*(1.-far)+v*.25; rough+=.18*(b-.5);
  } else if(pat==4.){                                  // lung: pink sponge with a sooty net between lobules
    float a=N(vO*5.),b=N2(vO*30.),c=N(vO*120.); float net=ridge(N2(vO*15.),.06)*.6+ridge(N(vO*27.+.2),.05)*.4; col=mix(A,B,smoothstep(.2,1.,a*.8+(1.-ao)*.5)); col=mix(col,vec3(.24,.15,.19),net*.5); h=(b-.5)*.5-net*.45+(c-.5)*.6*(1.-far);
  } else if(pat==5.){                                  // brain: vessels creeping over the gyri
    float a=N(vO*9.),b=N2(vO*44.),v=ridge(N(vO*12.+.61),.022)*.7+ridge(N2(vO*25.+.2),.02)*.35; col=mix(A,B,clamp((1.-ao)*1.5+(a-.5)*.4,0.,1.)); col=mix(col,vec3(.5,.07,.07),v*.55*(1.-far*.5)); h=(b-.5)*.35+v*.4;
  } else if(pat==7.){ float a=N(vO*2.4),b=N2(vO*70.),c=N(vO*160.); col=mix(A,B,clamp((a-.35)*.55+(1.-ao)*.7,0.,1.)); h=((b-.5)*.45+(c-.5)*.7)*(1.-far); if(uHalf>.5){ float n0=(N(vO*2.2)-.5)*.016,e=n0-vO.x; if(vO.x>-.16){ float y=vO.y-.865-vO.x*.42-n0; e=min(e,abs(y)-(y<0.?.05*smoothstep(-.085,-.045,vO.x):0.)-.075+abs(vO.x)*.12); } col=mix(col,vec3(.93,.74,.60),smoothstep(.0042,.0022,e)); } if(back&&uClipOn<.5) col=mix(vec3(.80,.60,.38),vec3(.90,.74,.52),b); }
  else if(pat==8.){ float a=N(vO*16.*sc),b=N2(vO*40.*sc); col=mix(A,B,smoothstep(.35,.7,a)); h=(a-.5)*2.4+(b-.5)*.9; }
  else if(pat==10.||pat>=14.){ float a=N(vec3(vF*64.+vO.xz*9.,vO.y*7.)); col=mix(B,A,smoothstep(.3,.7,a)); h=(a-.5)*.7; }
  else if(pat==11.){ float a=N(vO*10.),b=N2(vO*50.); col=mix(A,B,smoothstep(.3,.75,a*.8+(1.-ao)*.5)); h=(b-.5)*.25; }
  else if(pat==13.){ float a=N2(vO*52.*sc); col=mix(A,B,smoothstep(.42,.6,N(vO*9.*sc)))*(.93+.14*a); h=(a-.5)*.35; }     // painted model surface
  else { float a=N(vO*14.*sc); col=mix(A,B,smoothstep(.25,1.1,a+(1.-ao)*.5)); h=(N2(vO*40.*sc)-.5)*.3; }
  col=mix(col,vT.rgb,vT.a);
  if(back&&uClipOn<.5) n=-n;
  else if(back){                                       // the cut face when a slice is on
    float a=N(vO*40.),b=N2(vO*110.); vec3 cut=pat==2.?mix(vec3(.62,.30,.20),vec3(.86,.72,.52),smoothstep(.42,.58,a*.6+b*.4)):pat==1.?mix(vec3(.46,.08,.07),vec3(.62,.16,.13),b):pat==5.?vec3(.80,.66,.58):pat==7.?mix(vec3(.78,.55,.33),vec3(.90,.71,.46),smoothstep(.3,.7,a*.5+b*.5)):mix(A,B,.5)*.95; cut=mix(cut,vT.rgb,vT.a);
    vec3 cn=normalize(uClip.xyz); float d=.55+.45*max(dot(cn,V),0.); col=cut*cut*d*1.15; col=mix(col,uHi*uHi,hi*.45); if(uDim>0.) col=mix(col,col*.35+vec3(.012,.03,.03),uDim*(1.-hi)); o=vec4(srgb(aces(col)),1.); return; }
  // bump from screen-space slope of the pattern height
  float px=max(uPx,1e-5); h*=bump*.00042; vec3 dx=dFdx(vW),dy=dFdy(vW); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); vec3 bn=normalize(abs(det)*n-sign(det)*(hx*r1+hy*r2)); bn=normalize(mix(n,bn,step(1e-12,abs(det))));
  vec3 vn=normalize((viewMatrix*vec4(bn,0.)).xyz),sn=normalize((viewMatrix*vec4(mix(n,bn,.55),0.)).xyz),vv=normalize((viewMatrix*vec4(V,0.)).xyz);
  col=col*col; float occ=mix(.22,1.,ao*ao*.55+ao*.45);
  vec3 wr=sss*vec3(.72,.30,.20); vec3 L1=vec3(-.53,.66,.53),L2=vec3(.86,.12,.5),L3=vec3(.2,.55,-.81);
  vec3 d1=max((dot(vn,L1)+wr)/(1.+wr),0.),d2=max((dot(vn,L2)+wr)/(1.+wr),0.),d3=max((dot(vn,L3)+wr)/(1.+wr),0.); d1*=d1*.35+.65;
  vec3 occ3=pow(vec3(occ),mix(vec3(1.),vec3(.62,1.,1.08),sss));
  vec3 dif=(d1*vec3(2.35,2.22,2.05)+d2*vec3(.50,.60,.66)+d3*vec3(.42,.36,.33)+mix(vec3(.13,.15,.15),vec3(.44,.47,.46),vn.y*.5+.5))*occ3;
  float nv=max(dot(sn,vv),.02), fr=pow(1.-nv,5.); vec3 R=reflect(-vv,sn),R2=reflect(-vv,normalize((viewMatrix*vec4(mix(n,bn,.25),0.)).xyz));
  rough=clamp(rough,.08,1.); vec3 spec=studio(R,rough)*(.04+.5*fr*(1.-rough))*(1.-rough*.55)*occ; spec+=studio(R2,.10+rough*.12)*(.045+.7*fr)*wet*occ;
  vec3 c=col*dif*.62+spec; c+=col*sss*vec3(.5,.12,.08)*pow(1.-nv,2.)*.55*occ;
  if(uDim>0.){ float g=dot(c,vec3(.3,.55,.15)); c=mix(c,mix(vec3(g),c,.35)*.30+vec3(.004,.016,.016),uDim*(1.-min(hi,1.))); }
  float rim=pow(1.-nv,2.2),red=clamp((col.r-col.g)*3.2,0.,1.); c=mix(c*(1.+.3*hi*red),uHi*(.35+.65*dif*.5),hi*mix(.36,0.,red))+uHi*hi*(mix(rim*.95,pow(1.-nv,4.5)*.8,red)+mix(.05,0.,red)); c+=vec3(1.,.55,.3)*edge*.9;
  o=vec4(srgb(aces(c)),1.);
}`;

export const BG_VERT = /* glsl */`precision highp float; in vec3 position; out vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,.99999,1.); }`;
export const BG_FRAG = /* glsl */`precision highp float; in vec2 u; uniform vec3 c0,c1; uniform vec2 uC; uniform float uAsp; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 p=(u-uC)*vec2(uAsp,1.); float d=length(p*vec2(.9,.72)); vec3 c=mix(c1,c0,smoothstep(0.,1.25,d)); c+=(h(gl_FragCoord.xy)-.5)/255.*1.6; o=vec4(c,1.); }`;
