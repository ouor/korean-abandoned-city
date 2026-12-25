# 광역 모듈 작업 지침 (tools/CONTRACT.md 의 규칙 + 아래)

읍내(TOWN 상자 x±140, z -126..140)를 둘러싼 4km 광역을 만든다. 계획 근거는 docs/도시계획.md. 북 = -z(산), 남 = +z(강·들·고속도로). 버려진 지 여러 해, 비 오는 늦가을.

## ctx.region (src/region/region.js)
- `height(x,z)` 지형, `ground(x,z,y?)` 도로·판까지 포함한 발밑 높이, `normal(x,z)`, `cover(x,z)` 피복, `roadsAt(x,z,pad)`, `riverDist(x,z)`, `waterAt(x,z)`
- `roads[이름]={kind,hw(반폭),p:[[x,z,y]..],len}`; `along(이름,s)` → {x,z,y,tx,tz(진행 방향),nx,nz(진행 방향 오른쪽),ry}. `b.push({x,y,z,ry})` 하면 로컬 -z가 진행 방향, +x가 오른쪽.
  도로: main_s 옛 국도(읍내→다리 z226~352→들→고속도로 밑 z733~764→남쪽 고개), main_n 북쪽 고갯길, cross_w 저수지길, cross_e 역전길, ic 나들목 진입로, exp 고속도로(노면 y=7, 강 고가교 x 1210~1470), r_* 연결로, levee_n/s 제방길(y 2.62), village 마을길(철도 건널목 x≈365), trail 산길, rail 철도(강 교량 z205~345, 역 x360, 북쪽 터널 474,-352)
- `plots` 필지 {x0,x1,z0,z1,y,type(reed 묵논갈대|silver 억새|flood 물논|weed|field 밭|house 비닐하우스),block}, `farm` 농로 {kind,a,b,y}, `pads` 정지 부지 {station,toll,lookout,pass_...}:[x0,x1,z0,z1,y], `dam`, `stream`, `river`, `water.river=-3.6`, `water.lake=22`
- `deck({x,z,w,d,ry,y,kind})` 걸을 수 있는 판(승강장·데크·계단: y는 수 또는 (lx,lz)=>높이; kind 'wood'면 나무 발소리). 도로면 자체는 이미 걸을 수 있으므로 다리 상판을 deck으로 또 넣지 않는다.

이미 그려지는 것: 지형, 도로·농로 노면과 차선(다리 구간의 노면 리본 포함), 강·저수지·실개천 수면, 카메라 주변 풀·억새·갈대(피복 지도 기반). **다시 만들지 말 것.** 구조물(다리 상판 두께·난간·교각·옹벽·암거), 건물, 시설, 나무, 소품만 만든다.

## 빌더와 성능
- 넓은 구역이므로 `builder(이름,{range,cell})` 로 거리별 빌더를 나눈다(모듈 build 인자에 포함). 기본 `b` 는 range 500, cell 40.
  - 큰 덩치(건물 몸통, 교각, 방음벽): `builder('far',{range:1400,cell:160})`
  - 중간(난간, 표지, 창틀): `builder('mid',{range:350,cell:80})`
  - 소품(<1m): `builder('near',{range:110,cell:40})`
- 모듈당 총 삼각형 70만 이하, 한 시점에 보이는 드로콜 추가분 150 이하. 반복 물체는 저폴리로.
- 직접 만든 InstancedMesh/ShaderMaterial은 glsl.js 의 COMMON 을 쓰고 out 2개(o0 색 선형 HDR, o1 = N*.5+.5, AO 가중치)를 낸다. 끝에 applyFog. `if(uPlanar>.5&&vP.y<uPlaneY+.03) discard;`. 프래그먼트 샘플러는 COMMON 7개 포함 16개 이하(D3D11). 거리 컬링은 `ctx.cullers.push((camPos,far)=>…)`. 비를 막는 것은 `mesh.layers.enable(1)`(비 차폐 높이맵에 들어감); 잎이 성긴 수관은 대신 성긴 저폴리 대역을 `layers.set(1)` 로.
- 물방울 b.drip 은 모듈당 총 길이 150m 이하. b.sound 는 큰 양철지붕·셔터 등 8개 이하.
- 읍내 밖은 프로브 GI 대신 하늘빛+높이맵 차폐로 조명된다. 얇은 판 밑은 자동으로 어둡고 마르다.

## 재사용
mats 기본 재질(DEFS), src/world/props_kit.js 의 kit(b)(곡면 격자·lathe·ribbon), vehicles.js 의 차체 함수(필요하면 export 요청 대신 그대로 import 가능한 것만), 배치용 rng(seed).

## 확인
`X="--w 1280 --h 720" T=28 timeout 29 bash tools/m.sh ground,<자기모듈> <자기모듈> "이름:x,y,z,yaw,pitch[,fov]" ...` → shots/<자기모듈>/m.jpg 를 Read로 직접 본다. y는 절대 높이다(지면+1.62). yaw 0=북(-z), 90=서, 180=남, -90=동.
한 명령 30초 이내, **동시에 하나만** 돌린다(다른 작업자도 GPU를 쓴다). 새 모듈이 "module missing"이면 `touch src/core/gather.js`. 헤드리스 크롬에서 포인터 잠금을 걸지 말 것(도구에 이미 반영됨).
core/·region/·main.js·남의 모듈은 고치지 말고 필요한 변경은 보고에 적는다. git 커밋·npm 설치·하위 에이전트 금지. 보고는 10줄 이내로: 만든 것, 못 한 것, 확인하지 않은 것.
