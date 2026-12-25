# 세계 모듈 작업 지침
버려진 한국 지방 중소도시 구도심, 비 오는 흐린 오후, 1인칭 걷기. 목표는 **실사 수준의 밀도와 설득력**. Three.js 0.188, 전용 우버 셰이더.
먼저 읽을 것: src/core/layout.js(좌표·필지·조명·전신주·배수구), src/core/facade.js(건물 전면 규격), src/core/builder.js(지오메트리 API), src/core/materials.js 의 DEFS(재질키).

## 규칙
- 자기 파일만 만든다. core/·main.js·남의 파일은 고치지 말고, 필요하면 최종 보고에 적는다. git 커밋, npm 설치 금지. 하위 에이전트 생성 금지.
- 모듈은 `export async function build(ctx)`; ctx={b(Builder), mats, layout, THREE, G, rng, loadFonts, updates, scene}. `Math.random` 대신 `rng(seed)`.
- 지오메트리는 전부 `b.*` 로(재질별 자동 병합). 필지에 붙는 것은 `b.push({x:lot.x,y:layout.CURB_H,z:lot.z,ry:lot.ry})` … `b.pop()`; 로컬 +z가 도로 쪽. 지면 높이 = layout.groundHeight(x,z). 떠 보이지 않게 바닥에 5mm 묻는다.
- 셰이더가 자동 처리: 빗물 얼룩/젖음/이끼/녹/페인트 벗겨짐(opts.wear 0~1), GI, 안개. opts.color는 sRGB hex 틴트. 같은 벽을 이루는 조각들은 같은 opts.seed 를 준다. 얇거나 작은 것(전선, 풀, 소품 <25cm)은 `gi:false`.
- UV는 미터 단위 자동. 셔터 재질은 v축이 세로일 때 슬랫이 가로로 나온다. `window` 재질은 uv=건물 전면 좌표(m)이고 층고 3.3으로 방을 만들어 준다(내부 매핑+커튼+반사 자동).
- 캔버스 텍스처: `mats.atlas('키', canvas, {rough,fade,streak,alphaTest,transparent,decal,double,emissive,foliage,sway})` 등록 후 opts.uv=[u0,v0,u1,v1] (v는 아래가 0). 키는 자기 모듈 이름으로 시작. 아틀라스는 4096² 이하 한두 장으로 모은다. transparent 재질은 alpha 블렌딩(벽에 붙는 데칼은 decal:true도), 잎/철망은 alphaTest:.5. 한글을 그리기 전에 `await ctx.loadFonts(쓸 문자열 전부)`. 글꼴: Black Han Sans, Do Hyeon, Jua, Nanum Gothic(400/800), Nanum Myeongjo(400/800), East Sea Dokdo(붓/낙서), Gugi, Nanum Pen Script.
- 살아 있는 조명은 layout.LIGHTS 4개뿐. 발광면은 재질 'emitter'(또는 atlas emissive:1)에 opts.emit=조명번호 → 깜빡임·세기 자동 연동. 다른 것은 전부 전기가 꺼져 있다.
- 부가 정보 등록: `b.collider(x0,y0,z0,x1,y1,z1)`(플레이어가 부딪힐 큰 것만), `b.drip(p0,p1)`(물방울 떨어지는 모서리), `b.sound(type,x,y,z)` type ∈ shutter|sign|carRoof|awning|metalRoof|gutter|glass|cloth.
- 성능 예산: 모듈당 삼각형 60만 이하. 재질 키 새로 만드는 수는 최소로.
- 실존 브랜드·전화번호 금지(가상 상호, 전화는 0XX-000-0000 꼴 가림). 일본식·미국식 요소 금지. 한국 규격(도로표지, 노란 중앙선, 볼라드 등)을 지킨다. 깨끗한 CG 느낌 금지: 기울기, 어긋남, 결손, 색바램, 개체별 편차.

- 읍내 밖 지역 모듈은 별도 스레드(`src/stream/worker.js`)에서 만들어진다. `renderer`, `scene`, 재질 객체, 매 프레임 갱신(`updates`)이 필요한 일은 모듈에서 직접 하지 말고 `src/world/mounts.js`에 함수로 두고 `ctx.mount('이름', 자료)`로 부른다. 자료는 숫자, 문자열, 배열, 캔버스만 넘긴다.
- 쓰는 재질은 그 모듈이 직접 등록한다. 다른 모듈이 먼저 등록했을 것으로 기대하면 별도 스레드에서 실패한다. 바꾼 뒤 `python tools/stream_check.py`로 확인한다.
- 글꼴 파일에는 코드에 나오는 글자만 들어 있다. 간판 문구에 새 글자를 쓰면 `python tools/fonts.py`를 돌린다. 빠뜨리면 빌드가 멈추고 알려 준다.

## 확인 방법 (개발 서버는 이미 5199에서 실행 중, 새로 띄우지 말 것)
`timeout 28 python tools/shot.py --only ground,<자기모듈> --out shots/<자기모듈> "이름:x,y,z,yaw,pitch[,fov]" ...`
실행당 약 5~15초. yaw 0=-z, 90=-x(서), -90=+x(동). 결과 jpg를 Read로 **직접 보고** 고친다. 여러 장은 `magick montage a.jpg b.jpg -resize 800x -tile 2x -geometry +4+4 m.jpg` 로 합쳐 본다. 최소 4회는 보고-고치기를 반복한다. 한 명령은 30초를 넘기지 말 것(필요하면 나눠 병렬로).
참고 사진: C:\Users\ouor\.claude\projects\C--Users-ouor-Codes-opus56-korean-abandoned-city\b83194c6-b2f0-4085-9752-aacb6110667f\tool-results\ 의 mcp-Claude_Browser-blob-1798191383410-{hoky28,vj33bb,m7res7}.jpg (한국 구도심 검색 결과).
최종 보고는 10줄 이내: 만든 것, 남은 문제, 다른 파일에 필요한 변경.
