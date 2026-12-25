"""코드에 나오는 글자만 담아 글꼴마다 파일 하나로 합친다. python tools/fonts.py
@fontsource 의 조각(한글 전체, 라틴, 기호)에서 뽑아 src/fonts/*.woff2, fonts.css, chars.txt 를 만든다.
글자를 새로 쓰면 다시 돌린다. 빠진 글자가 있으면 npx vite build 가 알려 주고 멈춘다."""
import re,pathlib,tempfile,logging
from concurrent.futures import ProcessPoolExecutor
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter,Options
from fontTools.merge import Merger
logging.disable(logging.WARNING)
ROOT=pathlib.Path(__file__).resolve().parent.parent; OUT=ROOT/'src/fonts'
FAM=[('Black Han Sans',400),('Do Hyeon',400),('Jua',400),('Nanum Gothic',400),('Nanum Gothic',800),('Nanum Myeongjo',400),('Nanum Myeongjo',800),('East Sea Dokdo',400),('Gugi',400),('Nanum Pen Script',400)]
def chars():
    f=[*sorted((ROOT/'src').rglob('*.js')),ROOT/'index.html',*sorted((ROOT/'public').rglob('*.json'))]
    return set(''.join(p.read_text(encoding='utf8') for p in f))|{chr(c) for c in range(32,127)}
def cut(path,codes,out):
    f=TTFont(path); o=Options(); o.layout_features=['*']; o.name_IDs=['*']; o.notdef_outline=True; o.hinting=False; s=Subsetter(o); s.populate(unicodes=codes); s.subset(f); f.flavor=None; f.save(out)
def make(a):
    (fam,w),need=a; slug=fam.lower().replace(' ','-'); d=ROOT/'node_modules/@fontsource'/slug; need=set(need)
    css=(d/f'{w}.css').read_text(encoding='utf8'); src=[d/'files'/f for f in reversed(re.findall(r'files/([^)]+\.woff2)',css))]  # 브라우저처럼 뒤에 적힌 조각(라틴)이 먼저다
    # 한글은 자모 사이 정보가 온전한 한글 전체 파일에서 뽑는다
    src=[p for p in src if 'latin' in p.name]+[d/'files'/f'{slug}-korean-{w}-normal.woff2']+[p for p in src if 'latin' not in p.name]; left=set(need); parts=[]
    with tempfile.TemporaryDirectory() as t:
        for p in src:
            if not left: break
            got=left&set(TTFont(p).getBestCmap())
            if got: q=f'{t}/{len(parts)}.ttf'; cut(p,got,q); parts.append(q); left-=got
        m=Merger().merge(parts) if len(parts)>1 else TTFont(parts[0]); have=set(m.getBestCmap()); assert have>=need-left,(fam,'합치다 빠진 글자',[chr(c) for c in need-left-have])
        m.flavor='woff2'; name=f'{slug}-{w}.woff2'; m.save(OUT/name)
    return name,fam,w,len(have),len(parts),(OUT/name).stat().st_size
if __name__=='__main__':
    OUT.mkdir(exist_ok=True); C=chars(); need=sorted(ord(c) for c in C if c>=' '); R=list(ProcessPoolExecutor(5).map(make,[(f,need) for f in FAM]))
    (OUT/'fonts.css').write_text('/* tools/fonts.py 가 만든다. 글꼴은 모두 SIL Open Font License 1.1 */\n'+''.join(f"@font-face{{font-family:'{f}';font-weight:{w};font-style:normal;font-display:swap;src:url(./{n}) format('woff2')}}\n" for n,f,w,*_ in R),encoding='utf8')
    (OUT/'chars.txt').write_text(''.join(map(chr,need)),encoding='utf8')
    for r in R: print(*r)
    print('합계',sum(r[-1] for r in R)//1024,'KB')
