import * as THREE from 'three';
// 모든 표면 텍스처를 GPU에서 절차 생성한다. A = 알베도(sqrt 인코딩)+높이, B = 노멀xy+러프니스+금속/마스크
const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n*17.1+3.7)); }
float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(mod(i,P)),h21(mod(i+vec2(1,0),P)),f.x),mix(h21(mod(i+vec2(0,1),P)),h21(mod(i+vec2(1,1),P)),f.x),f.y); }
float fbm(vec2 u,float P,int o){ float a=.5,s=0.,n=0.; vec2 p=u*P; for(int i=0;i<o;i++){ s+=a*vn(p,P); n+=a; a*=.52; p=p*2.+vec2(3.,7.)*0.; P*=2.; } return s/n; }
vec3 vor(vec2 u,float P){ vec2 p=u*P,i=floor(p),f=p-i; float d1=9.,d2=9.; float id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,P); vec2 o=.5+.45*sin(6.28*h22(c)); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;id=h21(c+9.1);}else if(d<d2)d2=d; } return vec3(d1,d2,id); }
float crack(vec2 u,float P,float w){ vec2 q=u+.02*vec2(fbm(u,8.,4),fbm(u+.37,8.,4)); vec3 v=vor(q,P); return smoothstep(w,0.,v.y-v.x); }
`;
// 각 세트: 미터 단위 타일 크기와 surf() 본문. a=albedo(선형) h=높이(m 비슷한 상대값) r=러프 m=마스크
export const SETS = {
  asphalt: { size: 2.4, bump: .010, body: `
    vec3 v=vor(u,170.); vec3 v2=vor(u+.31,90.); float ag=smoothstep(.62,.1,v.x), ag2=smoothstep(.6,.15,v2.x)*step(.55,v2.z);
    float big=fbm(u,4.,6), fine=fbm(u+.5,120.,3);
    float cr=crack(u,3.,.018)*smoothstep(.45,.6,fbm(u+.2,3.,3)); float al=crack(u+.13,14.,.03)*smoothstep(.56,.66,fbm(u+.7,3.,4)); float c=max(cr,al);
    h=max(ag*(.55+.45*v.z),ag2*1.2)*.6+big*.5-c*2.2; float tone=mix(.045,.105,v.z*ag+.4*ag2)*(.7+.6*big)+.012*fine;
    a=vec3(tone)*vec3(1.,.985,.95); a=mix(a,vec3(.018,.017,.014),c*.85); r=mix(.92,.78,ag*v.z); m=c;` },
  concrete: { size: 3.2, bump: .006, body: `
    float n=fbm(u,4.,7), f=fbm(u+.4,64.,4), p=smoothstep(.70,.80,fbm(u+.13,90.,2)); float cr=crack(u,2.,.010)*smoothstep(.5,.6,fbm(u+.8,3.,3));
    float fine=fbm(u+.21,200.,2); h=n*.5+f*.25-p*.9-cr*1.6; a=vec3(.30,.293,.275)*(.62+.62*n)*(.88+.24*f)*(1.-.35*p)*(1.-.7*cr)*(.92+.16*fine);
    a=mix(a,a*vec3(.62,.66,.60),smoothstep(.55,.78,fbm(u+.55,5.,6))); r=.86+.1*f; m=cr;` },
  stucco: { size: 2.6, bump: .005, body: `
    float n=fbm(u,5.,6), b=fbm(u+.3,70.,3), b2=vor(u,110.).x; float cr=crack(u+.4,2.,.008)*smoothstep(.48,.6,fbm(u+.1,3.,3));
    h=b*.6+(1.-b2)*.35+n*.3-cr*1.8; a=vec3(.80,.79,.76)*(.82+.24*n)*(.93+.12*b)*(1.-.65*cr); r=.82+.12*b; m=fbm(u+.77,6.,7);` },
  brick: { size: 1.2, bump: .012, body: `
    vec2 g=u*vec2(6.,18.); float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 id=vec2(mod(floor(g.x),6.),row), f=fract(g); vec2 e=min(f,1.-f)/vec2(6.,18.)*1.2; float w=.0052+.0022*fbm(u,24.,3); float br=smoothstep(w,w+.0035,min(e.x,e.y));
    float k=h21(id+3.), n=fbm(u,40.,4), n2=fbm(u+.5,8.,5); vec3 c=mix(vec3(.23,.075,.045),vec3(.36,.135,.08),k); c=mix(c,vec3(.17,.07,.055),step(.86,h21(id+11.))); a=mix(vec3(.30,.285,.26)*(.7+.5*n),c*(.65+.7*n),br); a*=.8+.4*n2;
    h=br*(.9+.12*k)+n*.22; r=mix(.95,.80+.1*n,br); m=br;` },
  tile: { size: 1.0, bump: .0035, body: `
    vec2 g=u*vec2(10.,20.); float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 id=vec2(mod(floor(g.x),10.),row), f=fract(g); vec2 e=min(f,1.-f)/vec2(10.,20.); float br=smoothstep(.0022,.0042,min(e.x,e.y)); float k=h21(id+5.),n=fbm(u,18.,5);
    float miss=0.; a=mix(vec3(.30,.29,.27)*(.6+.5*n),vec3(.72,.70,.66)*(.78+.30*k)*(.9+.18*n),br); h=br*(.85+.15*k)+n*.05; r=mix(.92,.28+.22*n+.1*k,br); m=br;` },
  granite: { size: 1.8, bump: .0016, body: `
    vec2 g=u*vec2(2.,3.),f=fract(g); vec2 e=min(f,1.-f)/vec2(2.,3.)*1.8; float j=smoothstep(.002,.005,min(e.x,e.y)); vec3 v=vor(u,160.),v2=vor(u+.4,95.); float n=fbm(u,6.,6), k=h21(mod(floor(g),vec2(2.,3.)));
    a=vec3(.44,.42,.40)*(.62+.55*v.z)*(.8+.25*n)*(.92+.14*k); a=mix(a,vec3(.07),step(.80,v2.z)*.7); a=mix(vec3(.06),a,j); h=j+.05*n; r=mix(.95,.34+.25*n,j); m=j;` },
  paver: { size: 1.6, bump: .016, body: `
    vec2 g=u*vec2(8.,16.); float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 id=vec2(mod(floor(g.x),8.),row),f=fract(g); vec2 e=min(f,1.-f)/vec2(8.,16.)*1.6; float n=fbm(u,12.,5),fi=fbm(u+.3,110.,3); float br=smoothstep(.0025+.004*n,.0095+.004*n,min(e.x,e.y)); float k=h21(id+2.);
    float red=step(.5,fract((id.y+floor(id.x*.5)*2.)/8.)); vec3 c=mix(vec3(.27,.262,.24),vec3(.27,.135,.10),red); c*=.62+.5*k; c*=.7+.6*n; c*=.85+.3*fi; vec3 joint=mix(vec3(.055,.05,.04),vec3(.045,.065,.022),smoothstep(.45,.6,fbm(u+.6,5.,4)));
    a=mix(joint,c,br); h=br*(.55+.45*k)+fi*.16+n*.12; r=mix(.97,.84,br); m=br;` },
  shutter: { size: 1.2, bump: .022, body: `
    float y=u.y*16., f=fract(y); float n=fbm(u,6.,6),st=fbm(vec2(u.x,u.y*.0)+.2,30.,3); float s=smoothstep(0.,.12,f)*smoothstep(1.,.86,f); float curve=sqrt(max(0.,1.-pow(f*2.-1.,2.)*.85)); h=curve*s; 
    a=vec3(.50,.51,.505)*(.72+.36*n)*(.90+.18*st)*mix(.45,1.,s); r=.46+.25*n; m=.75*s;` },
  metal: { size: 2.0, bump: .0018, body: `
    float n=fbm(u,5.,6),f=fbm(u+.4,90.,3),s=fbm(vec2(u.x,u.y)+.17,40.,2); a=vec3(.78)*(.86+.2*n)*(.95+.08*f); h=n*.6+f*.25; r=.42+.26*n+.08*s; m=smoothstep(.40,.74,fbm(u+.61,9.,7));` },
  rust: { size: 1.6, bump: .006, body: `
    float n=fbm(u,6.,7),f=fbm(u+.4,70.,4),p=fbm(u+.2,20.,5); vec3 c=mix(vec3(.055,.024,.014),vec3(.22,.085,.028),n*1.15); c=mix(c,vec3(.36,.16,.05),smoothstep(.55,.75,p)); a=c*(.55+.8*f); h=p*.7+f*.5; r=.90+.08*f; m=0.;` },
  wood: { size: 1.8, bump: .004, body: `
    vec2 g=vec2(u.x*6.,u.y); float id=floor(g.x); float gr=fbm(vec2(u.x*1.,u.y)*vec2(1.,1.)+id*.13,8.,6); float l=fbm(fract(vec2(u.x*8.,u.y*.5+id*.37)),16.,5); float e=min(fract(g.x),1.-fract(g.x)); float j=smoothstep(.0,.03,e); a=mix(vec3(.12,.075,.045),vec3(.33,.225,.14),l)*(.65+.6*gr)*(.8+.3*h21(vec2(id,1.)))*mix(.25,1.,j); h=l*.4+j; r=.78+.15*l; m=j;` },
  fabric: { size: 1.0, bump: .0014, body: `
    vec2 w=abs(fract(u*140.)-.5); float wv=max(w.x,w.y); float n=fbm(u,5.,6),fo=fbm(u+.3,3.,4); a=vec3(.80)*(.75+.3*n)*(.85+.3*wv); h=wv*.3+fo*4.; r=.86; m=n;` },
  dirt: { size: 2.0, bump: .014, body: `
    float n=fbm(u,6.,7),f=fbm(u+.4,60.,4); float q=fbm(u+.6,90.,3),pt=smoothstep(.46,.66,fbm(u+.8,4.,5)); vec3 v=vor(u+.004*vec2(f,q),52.),w=vor(u+.17+.003*vec2(q,f),118.); /* 돌: 크기와 빛깔이 제각각이고 몰린 데만 많다. 모서리는 이웃 돌과의 경계라 각이 진다 */ float s1=step(1.-.13*pt-.015,v.z)*smoothstep(.10,.24,(v.y-v.x)*(.6+.8*q)),s2=step(1.-.30*pt-.03,w.z)*smoothstep(.10,.26,w.y-w.x),st=max(s1,s2*.8); float tn=fract(max(v.z,w.z)*91.7); a=mix(vec3(.050,.037,.024),vec3(.125,.098,.066),n)*(.65+.7*f); a=mix(a,mix(vec3(.052,.043,.033),vec3(.118,.106,.088),tn)*(.55+.8*q),st*.85); h=n+f*.4+s1*.7+s2*.35; r=.94; m=st;` },
  moss: { size: 1.0, bump: .012, body: `
    float n=fbm(u,8.,6),f=fbm(u+.4,120.,3); vec3 v=vor(u,60.); a=mix(vec3(.022,.034,.008),vec3(.085,.115,.028),n*(1.-v.x))*(.6+.8*f); a=mix(a,vec3(.10,.085,.035),smoothstep(.6,.75,fbm(u+.7,5.,5))); h=(1.-v.x)*.7+n; r=.97; m=n;` },
  floor: { size: 1.2, bump: .0022, body: `
    vec2 g=u*4.,f=fract(g),id=mod(floor(g),4.); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float j=smoothstep(.004,.012,e); float k=h21(id+4.),n=fbm(u,6.,7),f2=fbm(u+.4,60.,3); a=vec3(.40,.385,.35)*(.8+.22*k)*(.7+.5*n)*(.9+.2*f2)*mix(.35,1.,j); a=mix(a,vec3(.15,.13,.105),smoothstep(.5,.75,fbm(u+.2,4.,6))*.75); h=j*(.8+.2*k)+n*.12; r=.52+.4*n; m=j;` },
  ceiling: { size: 1.2, bump: .003, body: `
    vec2 g=u*vec2(2.,4.),f=fract(g); vec2 e=min(f,1.-f)/vec2(2.,4.)*1.2; float j=smoothstep(.001,.006,min(e.x,e.y)); vec3 v=vor(u,120.); float worm=smoothstep(.35,.1,v.x)*step(.5,v.z); float n=fbm(u,4.,6); a=vec3(.60,.585,.54)*(.78+.3*n)*(1.-.5*worm)*mix(.3,1.,j); a=mix(a,vec3(.27,.18,.09),smoothstep(.62,.72,n)*.7); h=j-worm*.6; r=.95; m=j;` },
};
const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export function makeTextures(renderer, res = 1024) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const scn = new THREE.Scene(); scn.add(quad); const cam = new THREE.Camera(); const out = {};
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const rt = (n, type, mip, sz = res) => new THREE.WebGLRenderTarget(sz, sz, { count: n, type, depthBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: mip ? aniso : 1 });
  const tmp = rt(2, THREE.HalfFloatType, false);
  const draw = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(scn, cam); renderer.setRenderTarget(null); };
  for (const [k, s] of Object.entries(SETS)) {
    const m1 = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: `in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${NOISE} void main(){ vec2 u=vUv; vec3 a=vec3(.5); float h=0.,r=.8,m=0.; ${s.body} o0=vec4(sqrt(clamp(a,0.,1.)),h); o1=vec4(h,r,m,1.); }`, depthTest: false, depthWrite: false });
    draw(m1, tmp);
    const t = rt(2, THREE.UnsignedByteType, true);
    const m2 = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, uniforms: { a: { value: tmp.textures[0] }, b: { value: tmp.textures[1] } }, fragmentShader: `in vec2 vUv; uniform sampler2D a,b; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ float e=1./${res.toFixed(1)}; vec4 B=texture(b,vUv); float dx=texture(b,vUv+vec2(e,0)).x-texture(b,vUv-vec2(e,0)).x, dy=texture(b,vUv+vec2(0,e)).x-texture(b,vUv-vec2(0,e)).x; float k=${(s.bump / (2 * s.size / res)).toFixed(4)}; vec3 n=normalize(vec3(-dx*k,-dy*k,1.)); vec4 A=texture(a,vUv); o0=vec4(A.rgb,clamp(A.a*.5,0.,1.)); o1=vec4(n.xy*.5+.5,B.y,B.z); }`, depthTest: false, depthWrite: false });
    draw(m2, t); m1.dispose(); m2.dispose(); out[k] = { a: t.textures[0], b: t.textures[1], size: s.size };
  }
  tmp.dispose();
  // 범용 타일링 노이즈: R fbm저주파, G fbm(다른 시드), B 균열/셀, A 고주파
  const nt = rt(1, THREE.UnsignedByteType, true, 512);
  const mn = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: `in vec2 vUv; out vec4 o; ${NOISE} void main(){ vec2 u=vUv; float c=(fbm(u,8.,6)-.5)*1.7+.5, d=(fbm(u+.37,8.,6)-.5)*1.7+.5; o=vec4(c,d,crack(u,8.,.05),fbm(u+.71,64.,3)); }`, depthTest: false, depthWrite: false });
  draw(mn, nt); mn.dispose(); quad.geometry.dispose(); out.noise = nt.texture; return out;
}
