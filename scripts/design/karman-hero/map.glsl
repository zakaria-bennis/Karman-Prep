// Karman's body as one surface: bones in, distance out. Every garment is the body's own surface,
// let out by a cloth's thickness and cut, so none can clip or float.
uniform vec3 uO; uniform mat3 uB;          // body: pelvis in the world, axes (his left, up, chest)
uniform vec3 uJ[14];                       // joints, in the body's frame
uniform mat3 uHandL, uHandR;               // hands: across the knuckles, out, back of the hand
uniform vec3 uSole[2]; uniform vec3 uShin[2];
uniform vec3 uHC; uniform mat3 uH; uniform float uHS;  // head
uniform vec3 uBic[2];

float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-5);}
float rc(vec3 p,vec3 a,vec3 b,float r1,float r2){
  vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1./l2;vec3 pa=p-a;float y=dot(pa,ba),z=y-l2;
  vec3 xx=pa*l2-ba*y;float x2=dot(xx,xx),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;
  if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;
  return (sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float rbox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}

// ---- body ----
float torso(vec3 q){
  vec3 m=vec3(abs(q.x),q.yz);
  float d=ell(q-vec3(0,.350,-.002),vec3(.188,.165,.140));
  d=smin(d,ell(q-vec3(0,.190,.004),vec3(.150,.150,.122)),.10);
  d=smin(d,ell(q-vec3(0,.040,-.004),vec3(.168,.112,.138)),.10);
  d=smin(d,ell(m-vec3(.078,.375,.066),vec3(.090,.075,.066)),.07);         // chest
  d=smin(d,rc(m,vec3(.13,.440,-.010),vec3(.02,.52,-.01),.060,.075),.07);  // shoulders to neck
  d=smin(d,rc(q,vec3(0,.46,0),vec3(0,.62,.01),.080,.080),.04);
  return smin(d,ell(m-vec3(.075,.000,-.055),vec3(.088,.088,.084)),.06);}
float armD(vec3 q,vec3 s,vec3 e,vec3 w,vec3 bic){
  float up=rc(q,s,e,.078,.062);
  up=smin(up,length(q-s)-.086,.07);
  up=smin(up,length(q-mix(s,e,.55)-bic*.014)-.064,.06);
  return smin(up,rc(q,e,w,.063,.054),.045);}
float legD(vec3 q,vec3 h,vec3 k,vec3 a,vec3 shin){
  return smin(rc(q,h,k,.112,.086),rc(q,k,a,.085,.068),.05);}
float footD(vec3 q,vec3 a,vec3 toe,vec3 sole){
  vec3 td=normalize(toe-a);float L=length(toe-a);
  vec3 p=vec3(dot(q-a,cross(sole,td)),dot(q-a,td),dot(q-a,sole));
  float d=ell(p-vec3(0,-.020,.034),vec3(.060,.066,.066));                 // heel
  d=smin(d,rc(p,vec3(0,.0,.022),vec3(0,L*.78,.052),.056,.050),.03);          // instep
  d=smin(d,ell(p-vec3(0,L*.86,.052),vec3(.074,.086,.052)),.04);              // toe
  d=smax(d,p.z-.092,.012);
  float slab=smax(ell(vec3(p.x,p.y-L*.41,0.),vec3(.072,.062+L*.60,1.)),abs(p.z-.090)-.012,.010);
  return smin(d,slab,.006);}
float fist(vec3 p,float side){        // p in the hand's frame, wrist at 0, thumb toward +x*side
  p.x*=side;p/=1.38;
  if(length(p-vec3(0,.07,0))>.22)return (length(p-vec3(0,.07,0))-.13)*1.38;
  float d=rbox(p-vec3(0,.052,.004),vec3(.053,.050,.034),.024);
  d=smin(d,rc(p,vec3(0,-.02,0),vec3(0,.03,0),.036,.040),.03);
  float f=1e3;
  for(int i=0;i<4;i++){float x=.0425-.0283*float(i);float k=i==1?.006:i==3?-.007:0.;
    float g=rc(p,vec3(x,.088+k,.018),vec3(x*.97,.106+k,-.018),.0172,.0166);
    g=smin(g,rc(p,vec3(x*.97,.106+k,-.018),vec3(x*.93,.068,-.040),.0164,.0150),.006);
    f=min(f,g);}
  d=smin(d,f,.008);
  float th=rc(p,vec3(.050,.022,-.008),vec3(.060,.062,-.030),.021,.0185);
  th=smin(th,rc(p,vec3(.060,.062,-.030),vec3(.020,.080,-.060),.0180,.0160),.008);
  return min(d,smin(d,th,.006))*1.38;}

float headShade(vec3 p){vec3 h=transpose(uH)*(p-uHC)/uHS;return ell(h-vec3(0,.02,0),vec3(.44,.40,.30))*uHS;}
float shield(vec2 s){return smax(length(vec2(abs(s.x)+.056,s.y-.022))-.150,s.y-.076-.10*(.094-abs(s.x))*step(0.,s.y),.010);}
// ---- everything, by part ----
struct Parts{float suit,glove,boot,trim,belt,buckle,emblem,yoke,clasp;};
Parts parts(vec3 p){
  Parts o;vec3 q=transpose(uB)*(p-uO);
  float T=torso(q);
  float aL=armD(q,uJ[0],uJ[1],uJ[2],uBic[0]),aR=armD(q,uJ[3],uJ[4],uJ[5],uBic[1]);
  float lL=legD(q,uJ[6],uJ[7],uJ[8],uShin[0]),lR=legD(q,uJ[9],uJ[10],uJ[11],uShin[1]);
  float sL=min(length(q-uJ[0])-.088,rc(q,uJ[0],mix(uJ[0],uJ[1],.6),.076,.062));
  float sR=min(length(q-uJ[3])-.088,rc(q,uJ[3],mix(uJ[3],uJ[4],.6),.076,.062));
  float core=smin(smin(T,sL,.055),sR,.055);
  float hL=rc(q,uJ[6],mix(uJ[6],uJ[7],.6),.112,.088),hR=rc(q,uJ[9],mix(uJ[9],uJ[10],.6),.112,.088);
  float hips=smin(core,min(hL,hR),.05);
  o.suit=min(hips,min(min(aL,aR),min(lL,lR)));
  o.glove=1e3;o.boot=1e3;o.trim=1e3;
  for(int i=0;i<2;i++){
    vec3 e=i==0?uJ[1]:uJ[4],w=i==0?uJ[2]:uJ[5];float arm=i==0?aL:aR;mat3 H=i==0?uHandL:uHandR;
    vec3 ax=normalize(w-e);float L=length(w-e),t=dot(q-e,ax),s0=L*.60;
    if(length(q-w)<.42){
      float hand=fist(transpose(H)*(q-w),i==0?1.:-1.);
      float fl=.012+.011*exp(-max(t-s0,0.)/.040);
      float g=smax(arm-fl,s0-t,.008);
      g=smin(g,hand,.022);
      o.glove=min(o.glove,g);
      o.trim=min(o.trim,smax(arm-.031,abs(t-s0-.010)-.0165,.010));
    } else o.glove=min(o.glove,length(q-w)-.25);
    vec3 k=i==0?uJ[7]:uJ[10],a=i==0?uJ[8]:uJ[11],toe=uJ[12+i];float leg=i==0?lL:lR;
    ax=normalize(a-k);L=length(a-k);t=dot(q-k,ax);
    vec3 rad=q-k-ax*t;float fr=dot(normalize(rad+1e-4),uShin[i]);
    s0=L*.40-.030*smoothstep(-.2,1.,fr);
    if(length(q-a)<.50){
      float fl=.013+.012*exp(-max(t-s0,0.)/.045);
      float g=smax(leg-fl,s0-t,.008);
      g=smin(g,footD(q,a,toe,uSole[i]),.035);
      o.boot=min(o.boot,g);
      o.trim=min(o.trim,smax(leg-.033,abs(t-s0-.010)-.0180,.010));
    } else o.boot=min(o.boot,length(q-a)-.30);
  }
  float yb=.112-q.z*.16;
  o.belt=smax(hips-.015,abs(q.y-yb)-.027,.008);
  o.buckle=q.z>0.?smax(T-.028,length((q.xy-vec2(0,yb))/vec2(1.12,1.))-.040,.008):1e3;
  vec2 s=q.xy-vec2(0,.290);float sh=shield(s);
  o.emblem=q.z>0.?smax(T-.010,sh,.006):1e3;
  float thr=mix(.330,.452-.10*abs(q.x),smoothstep(-.06,.06,q.z));
  float mant=length((q-vec3(0,.500,-.060))*vec3(1.,.95,.92))-.215;
  o.yoke=smax(smax(smin(T,min(length(q-uJ[0]),length(q-uJ[3]))-.088,.055)-.022,thr-q.y,.012),mant,.030);
  o.clasp=length((q-vec3(0,.436,.150))*vec3(1.,1.,1.35))-.043;
  return o;}
float map(vec3 p){Parts o=parts(p);
  return min(min(min(min(o.suit,o.glove),min(o.boot,o.trim)),min(min(o.belt,o.buckle),min(o.emblem,o.yoke))),o.clasp);}
