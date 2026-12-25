"""docs/소리출처.md 를 공개 사이트에서 볼 수 있는 public/credits.html 로 옮긴다. python tools/credits.py"""
import html,re,pathlib
R=pathlib.Path(__file__).resolve().parent.parent
def build():
    a=lambda c: re.sub(r'\[(.+)\]\((https?://[^)]+)\)',lambda m:f'<a href="{html.escape(m[2])}">{html.escape(m[1])}</a>',c) if '](' in c else html.escape(c)
    rows=[[c.strip() for c in l.strip().strip('|').split(' | ')] for l in (R/'docs/소리출처.md').read_text(encoding='utf8').splitlines() if l.startswith('| ')][2:]
    t='\n'.join('<tr>'+''.join(f'<td>{a(c)}</td>' for c in r[1:])+'</tr>' for r in rows)
    (R/'public/credits.html').write_text(f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>출처 - 비 내리는 해원</title>
<style>body{{background:#14191a;color:#c9d0cf;font:15px/1.6 system-ui,sans-serif;max-width:860px;margin:40px auto;padding:0 16px}}a{{color:#9fc3c4}}h1{{font-size:24px}}td,th{{text-align:left;padding:5px 12px 5px 0;border-bottom:1px solid #2b3335;overflow-wrap:anywhere}}table{{border-collapse:collapse;width:100%}}</style></head>
<body><h1>출처</h1><p>소리는 모두 <a href="https://freesound.org/">Freesound</a>의 녹음이며, 잘라 내고, 이어 붙이고, 음량을 맞춰 썼습니다.</p>
<table><tr><th>제목</th><th>올린이</th><th>라이선스</th></tr>
{t}
</table><p>간판 글꼴은 <a href="https://openfontlicense.org/">SIL Open Font License 1.1</a>로 공개된 글꼴입니다. 등장하는 상호와 지명은 모두 가상입니다.</p><p><a href="./">돌아가기</a></p></body></html>
''',encoding='utf8'); return len(rows)
if __name__=='__main__': print(build(),'건')
