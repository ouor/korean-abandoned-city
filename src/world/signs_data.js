/* 가상 상호와 업종. 전부 지어낸 이름이며 전화번호는 가림 표기다. */
// 업종: [작은 업종 문구들, 색 조합[바탕,큰글씨,보조,외곽선]들, 아이콘, 유리창 글자들]
const R = '#c4161c', Y = '#f6c500', B = '#0b3f9c', G = '#0b7a3c', W = '#ffffff', K = '#161616', S = '#1c8fd6', O = '#ee6a10', V = '#5b2a86', P = '#e0457b', C = '#f3ead2', M = '#5a1a14';
export const CATS = {
  chicken: { t: ['치킨·호프', '바베큐치킨 · 생맥주', '후라이드 · 양념 · 똥집'], c: [[Y, R, K, W], [R, Y, W, K], [O, W, Y, K]], i: 'chicken', w: ['생맥주', '안주일체', '포장 배달'] },
  pharm: { t: ['처방조제', '한약 · 양약', '처방전 조제'], c: [[W, G, R, null], [G, W, Y, null]], i: 'cross', w: ['처방조제', '약'] },
  estate: { t: ['공인중개사사무소', '토지 · 상가 · 주택 매매', '원룸 · 전세 · 월세'], c: [[W, B, R, null], [Y, B, R, null], [B, W, Y, null]], i: 'house', w: ['매매 전세 월세', '원룸 투룸', '토지 상담'] },
  hair: { t: ['헤어 · 파마 · 염색', '두피관리 · 컷트', '미용실'], c: [[P, W, Y, null], [V, W, P, null], [W, P, V, null]], i: 'scissors', w: ['파마', '컷트', '염색'] },
  snack: { t: ['떡볶이 · 순대 · 김밥', '김밥 · 라면 · 돈까스', '즉석떡볶이'], c: [[O, W, Y, K], [Y, R, G, null], [W, R, O, null]], i: 'bowl', w: ['김밥', '라면', '떡볶이', '순대'] },
  soup: { t: ['돼지국밥 · 순대국', '소머리국밥 전문', '해장국 · 수육', '한식 · 백반'], c: [[R, W, Y, K], [M, W, Y, K], [C, M, R, null], [G, W, Y, null]], i: 'bowl', w: ['식사됩니다', '국밥', '백반 정식'] },
  clean: { t: ['드라이 · 수선 · 와이셔츠', '컴퓨터 세탁', '운동화 빨래 · 수선'], c: [[S, W, Y, B], [W, B, R, null], [B, W, S, null]], i: 'hanger', w: ['드라이', '옷수선', '세탁'] },
  hw: { t: ['열쇠 · 공구 · 배관자재', '페인트 · 못 · 전선', '건축자재 일체'], c: [[Y, K, R, null], [G, W, Y, null], [W, K, R, null]], i: 'key', w: ['열쇠', '공구', '보일러 부속'] },
  stat: { t: ['문구 · 완구 · 복사', '학습준비물 · 팬시', '복사 · 코팅 · 제본'], c: [[S, W, Y, null], [Y, B, R, null]], i: 'pencil', w: ['복사 코팅', '문구 완구'] },
  opt: { t: ['안경 · 콘택트렌즈', '누진다초점 전문', '시력검사 무료'], c: [[B, W, Y, null], [W, B, S, null], [K, W, S, null]], i: 'glasses', w: ['안경', '콘택트렌즈'] },
  photo: { t: ['증명 · 여권 · 가족사진', '백일 · 돌 · 웨딩', '사진 현상 · 인화'], c: [[G, W, Y, null], [W, R, B, null], [Y, R, G, null]], i: 'camera', w: ['증명사진', '돌사진'] },
  gold: { t: ['귀금속 · 시계 · 예물', '금 매입 최고가', '14K · 18K · 24K'], c: [[M, Y, W, null], [K, Y, W, null], [W, M, Y, null]], i: 'ring', w: ['금 삽니다', '시계수리'] },
  pawn: { t: ['귀금속 · 명품 · 전자제품', '비밀보장 · 즉시대출'], c: [[Y, K, R, null], [K, Y, R, null]], i: 'won', w: ['전당포', '즉시대출'] },
  video: { t: ['비디오 · DVD · 만화 대여', '신작 비디오 대여', '도서대여'], c: [[B, Y, W, K], [R, W, Y, K], [V, Y, W, K]], i: 'film', w: ['신작 입고', '만화 대여'] },
  phone: { t: ['휴대폰 · 인터넷 가입', '번호이동 · 기기변경', '중고폰 매입'], c: [[O, W, K, null], [P, W, Y, null], [S, W, Y, null]], i: 'phone', w: ['공짜폰', '번호이동'] },
  barber: { t: ['이용원', '면도 · 염색 · 조발'], c: [[W, B, R, null], [C, K, R, null]], i: 'scissors', w: ['이발', '면도'] },
  meat: { t: ['한우 · 한돈 전문', '축산물 도소매', '정육 · 식육식당'], c: [[R, W, Y, K], [W, R, K, null]], i: 'cow', w: ['한우', '삼겹살', '정육'] },
  super: { t: ['식품 · 잡화 · 주류', '담배 · 음료 · 생필품', '쌀 · 과일 · 야채'], c: [[G, W, Y, null], [R, W, Y, null], [Y, G, R, null]], i: 'basket', w: ['담배', '음료', '얼음'] },
  shoe: { t: ['구두 · 운동화 · 수제화', '신발 도소매'], c: [[W, R, K, null], [B, W, Y, null]], i: null, w: ['신발', '창고정리'] },
  cloth: { t: ['숙녀복 · 남성복', '속옷 · 양말 · 내의', '한복 · 주단 · 포목', '교복 · 단체복'], c: [[P, W, Y, null], [M, W, Y, null], [W, V, P, null], [K, W, R, null]], i: null, w: ['여성의류', '한복 맞춤'] },
  bake: { t: ['빵 · 케익 · 생과자', '제과점'], c: [[C, M, O, null], [M, Y, W, null]], i: 'cake', w: ['생일케익', '팥빙수'] },
  elec: { t: ['전파사 · TV · 냉장고 수리', '조명 · 전기공사', '중고가전 매입'], c: [[B, W, Y, null], [Y, B, R, null]], i: 'bolt', w: ['수리 전문', '전기공사'] },
  paint: { t: ['도배 · 장판 · 페인트', '지물포 · 인테리어', '샷시 · 유리 · 방충망'], c: [[G, W, Y, null], [W, G, R, null], [S, W, Y, null]], i: null, w: ['도배 장판', '방충망'] },
  flower: { t: ['화환 · 꽃다발 · 난', '전국 꽃배달'], c: [[G, W, P, null], [W, P, G, null]], i: 'flower', w: ['꽃배달', '화환'] },
  fish: { t: ['활어회 · 매운탕', '횟집 · 해물탕 · 아구찜'], c: [[B, W, Y, K], [S, W, Y, B]], i: 'fish', w: ['활어회', '매운탕'] },
  rice: { t: ['떡방앗간 · 고추 · 기름', '참기름 · 쌀 · 잡곡'], c: [[Y, R, G, null], [W, G, R, null]], i: null, w: ['참기름', '떡 맞춤'] },
  tea: { t: ['커피 · 쌍화차', '휴게음식점'], c: [[M, Y, W, null], [C, M, R, null], [G, Y, W, null]], i: 'cup', w: ['커피', '쌍화차', '다방'] },
  chinese: { t: ['중화요리 · 신속배달', '짜장 · 짬뽕 · 탕수육'], c: [[R, Y, W, K], [R, W, Y, K]], i: 'bowl', w: ['짜장면', '신속배달'] },
  herb: { t: ['건강원 · 흑염소 · 붕어즙', '개소주 · 호박즙', '인삼 · 홍삼 · 약초'], c: [[Y, R, G, null], [G, W, Y, null]], i: null, w: ['흑염소', '붕어즙'] },
  bbq: { t: ['삼겹살 · 갈비 · 냉면', '숯불구이 전문', '곱창 · 막창 · 소주'], c: [[M, W, Y, K], [R, W, Y, K], [K, O, W, null]], i: 'cow', w: ['삼겹살', '갈비', '냉면'] },
  aca: { t: ['초·중·고 전과목', '내신 · 수능 전문', '보습학원'], c: [[Y, B, R, null], [B, W, Y, null], [W, B, O, null]], i: 'pencil', w: ['수강생 모집', '국어 영어 수학', '내신 완벽대비', '중간·기말 특강'] },
  math: { t: ['수학전문학원', '초·중·고 수학'], c: [[B, W, Y, null], [W, R, B, null]], i: 'pencil', w: ['수학', '개념부터 심화까지', '수강생 모집'] },
  eng: { t: ['영어전문학원', '회화 · 문법 · 독해'], c: [[R, W, Y, null], [S, W, Y, null]], i: null, w: ['ENGLISH', '영어', '수강생 모집'] },
  piano: { t: ['피아노 · 바이올린', '음악학원'], c: [[W, V, P, null], [P, W, Y, null], [Y, V, R, null]], i: 'note', w: ['피아노', '음악학원', '원생모집'] },
  tkd: { t: ['태권도장', '태권도 · 합기도'], c: [[W, B, R, null], [B, W, R, null]], i: null, w: ['태 권 도', '관원모집', '체력단련'] },
  karaoke: { t: ['노래연습장', '최신곡 완비'], c: [[V, Y, P, K], [K, P, Y, null], [B, Y, P, K]], i: 'mic', w: ['노래방', '최신곡'] },
  pc: { t: ['PC방 · 24시간', '초고속 · 최신사양', '인터넷 PC'], c: [[K, Y, R, null], [B, Y, W, null], [O, W, K, null]], i: null, w: ['PC방', '24시간', '게임'] },
  church: { t: ['대한예수교장로회', '기독교대한감리회', '예수 믿으세요'], c: [[W, B, R, null], [B, W, R, null]], i: 'cross2', w: ['예배안내', '하나님은 사랑이시라'] },
  bill: { t: ['당구장 · 3구 4구', '국제식 대대 완비'], c: [[G, W, Y, null], [W, G, R, null], [B, Y, W, null]], i: 'balls', w: ['당 구 장', '당구'] },
  dental: { t: ['임플란트 · 교정 · 보철', '치과의원'], c: [[W, S, B, null], [S, W, W, null]], i: 'tooth', w: ['치과', '임플란트', '진료시간'] },
  herbmed: { t: ['침 · 뜸 · 부항 · 추나', '한의원'], c: [[W, G, M, null], [M, W, Y, null]], i: 'leaf', w: ['한의원', '침 뜸 부항', '보약'] },
  clinic: { t: ['내과 · 소아과', '물리치료 · 건강검진', '정형외과'], c: [[W, G, B, null], [W, B, G, null]], i: 'cross', w: ['내과', '물리치료실', '진료중'] },
  inn: { t: ['여관 · 욕실완비', '모텔 · 장기방', '여인숙'], c: [[R, W, Y, null], [W, R, B, null], [V, W, Y, null]], i: 'onsen', w: ['장기방 있음', '냉난방 완비'] },
  salon: { t: ['단란주점', '양주 · 맥주', '카페 · 호프'], c: [[K, P, Y, null], [V, W, P, null]], i: 'cup', w: ['맥주 양주', '카페'] },
  law: { t: ['등기 · 개명 · 상속', '법무사사무소', '행정사 · 대서'], c: [[W, K, B, null], [B, W, Y, null]], i: null, w: ['등기', '무료상담'] },
  fortune: { t: ['사주 · 궁합 · 작명', '택일 · 신수 · 이사'], c: [[Y, R, K, null], [R, Y, W, null]], i: 'taegeuk', w: ['사주', '작명', '궁합'] },
  gym: { t: ['헬스 · 에어로빅', '요가 · 다이어트'], c: [[O, W, K, null], [K, Y, R, null]], i: null, w: ['헬스', '에어로빅', '회원모집'] },
  baduk: { t: ['기원 · 바둑교실', '바둑 · 장기'], c: [[C, K, R, null], [W, K, G, null]], i: 'baduk', w: ['기원', '바둑'] },
  study: { t: ['독서실 · 남녀 좌석구분', '24시간 독서실'], c: [[G, W, Y, null], [W, G, B, null]], i: 'pencil', w: ['독서실', '좌석 완비'] },
  dance: { t: ['성인콜라텍', '무도학원 · 사교댄스'], c: [[R, Y, W, K], [V, Y, P, K]], i: 'note', w: ['무도학원', '댄스'] },
};
export const GROUND = `은하수통닭|chicken
달구네호프|chicken
장터치킨|chicken
황금날개|chicken
중앙약국|pharm
새봄약국|pharm
백세당약국|pharm
대박부동산|estate
한마음부동산|estate
역전공인중개사|estate
미소헤어|hair
현숙미용실|hair
예쁜머리방|hair
또와분식|snack
꼬마김밥천지|snack
엄마손분식|snack
할매국밥|soup
시골집해장국|soup
옛날순대국|soup
삼대국밥집|soup
백조세탁소|clean
은빛세탁|clean
신흥컴퓨터크리닝|clean
제일철물|hw
만물철물건재|hw
동방열쇠공구|hw
무지개문구|stat
새싹문방구|stat
밝은눈안경|opt
으뜸안경원|opt
추억사진관|photo
미도칼라현상소|photo
영보당|gold
보금당시계점|gold
신용전당사|pawn
영화마을비디오|video
꿈나무도서대여|video
통큰폰마트|phone
번개통신|phone
신사이용원|barber
대성이발관|barber
청정한우정육점|meat
고향식육점|meat
행복슈퍼|super
우리할인마트|super
삼거리상회|super
뚜벅이신발|shoe
왕발신발백화점|shoe
수정패션|cloth
고운한복|cloth
메리야스총판|cloth
단비의상실|cloth
알프스빵집|bake
밀알제과|bake
한양전파사|elec
태양조명전기|elec
삼화도배지물포|paint
우정샷시유리|paint
들꽃화원|flower
남해횟집|fish
갯마을아구찜|fish
참새방앗간|rice
약속다방|tea
길다방|tea
북경반점|chinese
만리향|chinese
토종건강원|herb
황소숯불갈비|bbq
불타는막창|bbq
도투리삼겹살|bbq`.split('\n').map(s => { const [n, c] = s.split('|'); return { n, c }; });
export const UPPER = `정상수학학원|math
피타수학교실|math
미래보습학원|aca
정도입시학원|aca
으뜸종합학원|aca
등대영어학원|eng
리틀스타영어|eng
모짜르트음악학원|piano
은별피아노|piano
예원음악교실|piano
청룡태권도장|tkd
화랑태권도장|tkd
별밤노래방|karaoke
황제노래연습장|karaoke
메아리노래방|karaoke
번개PC방|pc
스타존PC방|pc
제로게임PC방|pc
은혜제일교회|church
새소망교회|church
빛과소금교회|church
큐당구장|bill
한양당구클럽|bill
로얄당구장|bill
하얀이치과|dental
고운미소치과|dental
생생한의원|herbmed
보명한의원|herbmed
성심내과의원|clinic
우리정형외과|clinic
청수장여관|inn
금강여관|inn
동백장모텔|inn
백마단란주점|salon
장미카페|salon
김정수법무사|law
문화행정사사무소|law
천지인철학관|fortune
백운작명소|fortune
파워헬스클럽|gym
미즈에어로빅|gym
중앙기원|baduk
명인기원|baduk
청운독서실|study
합격독서실|study
황금마차콜라텍|dance
은하무도학원|dance
향수다방|tea
궁전다방|tea
역마차호프|chicken
웅변스피치학원|aca
창의미술학원|aca
한빛컴퓨터학원|aca
주산암산속셈학원|math
서예인서예원|baduk
일터직업소개소|law`.split('\n').map(s => { const [n, c] = s.split('|'); return { n, c }; });
