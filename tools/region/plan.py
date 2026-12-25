"""구운 지형 위에 도로 위계·시가지·구역 이름을 얹어 계획도를 만든다. bake.py 다음에 실행. docs/map.jpg(이동 지도용, 글자 없음), docs/plan.jpg(문서용)"""
import json; from pathlib import Path; from PIL import Image, ImageDraw, ImageFont
R=Path(__file__).resolve().parents[2]; d=json.load(open(R/'public/region/region.json',encoding='utf8')); K=2; X0,Z0,W=-1130,-1010,2260
im=Image.open(R/'shots/plan_raw.png').convert('RGB').crop((459,519,1589,1649)).resize((W*K//2,W*K//2),Image.LANCZOS); S=im.width/W; g=ImageDraw.Draw(im,'RGBA'); P=lambda x,z:((x-X0)*S,(z-Z0)*S)
def box(x0,z0,x1,z1,c): g.rectangle([*P(x0,z0),*P(x1,z1)],fill=c)
for b in [(-330,-112,-142,215),(142,-112,300,215),(-138,142,138,215),(-120,-255,120,-128)]: box(*b,(196,142,104,95))
box(-138,-124,138,138,(196,142,104,95)); box(-32,-108,32,54,(176,74,58,170)); box(-70,-26,70,26,(176,74,58,170)); box(306,-70,392,64,(120,104,150,150)); box(560,520,690,690,(196,142,104,130))
ST={'exp':((214,96,38),11),'ramp':((226,142,70),4),'old2':((246,214,120),6),'local':((250,240,210),4),'farm':((236,228,200),3),'levee':((205,198,170),2),'trail':((250,240,210),2),'dirt':((220,210,180),2)}
seg=[(r['kind'],r['p']) for r in d['roads'].values()]
for k in ['levee','trail','farm','local','ramp','old2','exp']:
    for kind,p in seg:
        if kind==k: q=[P(a[0],a[1]) for a in p]; c,w=ST[k]; g.line(q,fill=(60,50,40,200),width=w+3,joint='curve'); g.line(q,fill=c+(255,),width=w,joint='curve')
for a,b in [('main_s',2),('cross_w',2),('cross_e',2),('main_n',2)]: pass
g.line([P(0,-126),P(0,140)],fill=(246,214,120,255),width=5); g.line([P(-140,0),P(140,0)],fill=(250,240,210,255),width=4)
for kind,p in seg:
    if kind=='rail':
        q=[P(a[0],a[1]) for a in p if a[1]>-354]; g.line(q,fill=(40,40,46,255),width=6); 
        for i in range(0,len(q)-1,4): g.line(q[i:i+3],fill=(240,240,240,255),width=2)
im.save(R/'docs/map.jpg',quality=88)
f=lambda s:ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf',s)
def T(x,z,t,s=30,c=(255,255,255)): g.text(P(x,z),t,font=f(s),fill=c,anchor='mm',stroke_width=4,stroke_fill=(30,34,32))
for x,z,t,s in [(0,-65,'구도심',34),(-238,60,'외곽 주거지',26),(220,-150,'외곽 주거지',26),(452,10,'해원역',30),(-760,-560,'해원저수지',34),(-640,-318,'댐',24),(-180,288,'해원천',30),(-330,480,'서들',32),(180,480,'동들',32),(180,900,'남들',32),(640,615,'동산마을',30),(-470,655,'해원 나들목',28),(900,712,'고속도로',30),(-95,-760,'옛 고갯길',26),(196,-468,'전망대',28),(110,215,'해원교',24),(520,-385,'터널',24),(90,815,'옛 국도',24),(470,300,'철도',24)]: T(x,z,t,s)
x,y=im.width-330,40; g.rectangle([x-20,y-20,im.width-24,y+262],fill=(24,28,27,215))
for i,(t,c) in enumerate([('고속도로',ST['exp'][0]),('옛 국도',ST['old2'][0]),('군도·마을길',ST['local'][0]),('철도',(40,40,46)),('중심 상업지',(176,74,58)),('주거지',(196,142,104)),('물·물논',(92,132,160))]): g.rectangle([x,y+i*36,x+44,y+i*36+16],fill=c,outline=(230,230,230)); g.text((x+60,y+i*36+8),t,font=f(22),fill=(240,240,236),anchor='lm')
g.line([im.width-560,im.height-50,im.width-560+500*S,im.height-50],fill=(255,255,255,255),width=5); g.text((im.width-560+250*S,im.height-76),'500m',font=f(24),fill='white',anchor='mm',stroke_width=3,stroke_fill=(30,34,32)); im.save(R/'docs/plan.jpg',quality=90)
