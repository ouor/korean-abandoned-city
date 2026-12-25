"""Freesound 녹음을 공식 API로 찾아 받고, 게임용 루프·단발음으로 다듬는다.
  준비: https://freesound.org/apiv2/apply 에서 받은 키를 .env 의 FREESOUND_API_KEY 에 넣는다(.env.example 참고, 환경 변수가 있으면 그쪽이 우선).
  python tools/sounds.py find [이름..]   후보를 shots/snd/<이름>/ 에 받고 분석표와 스펙트로그램을 만든다
  python tools/sounds.py build           tools/sounds.json 의 선택을 public/audio/ 와 docs/소리출처.md 로 굽는다
라이선스는 CC0 와 CC BY 만 쓴다(비영리·Sampling+ 제외)."""
import sys, os, json, subprocess, urllib.request, urllib.parse
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
ROOT = Path(__file__).resolve().parent.parent; CAND = ROOT/'shots/snd'; PICK = ROOT/'tools/sounds.json'; OUT = ROOT/'public/audio'; SR = 48000
# 이름: (검색어들, 종류 loop|shot, 채널, 목표 음량(loop=RMS, shot=최대값), 길이 범위(초))
PLAN = {
 'far': (['steady rain ambience','heavy rain street'],'loop',2,.1,(25,400)), 'near': (['rain concrete','rain pavement'],'loop',2,.1,(15,300)),
 'drops': (['rain umbrella','rain drops close'],'loop',2,.06,(12,300)), 'leaves': (['rain forest leaves','rain leaves'],'loop',2,.1,(20,400)),
 'reeds': (['wind reeds','wind dry grass field'],'loop',2,.1,(15,400)), 'river': (['river flowing','stream water flow'],'loop',2,.1,(15,400)),
 'wind': (['wind howling low','wind open field'],'loop',2,.1,(15,400)), 'metalRoof': (['rain tin roof','rain corrugated metal'],'loop',1,.1,(12,300)),
 'shutter': (['rain metal','rain hitting metal'],'loop',1,.09,(10,300)), 'carRoof': (['rain car roof', 'rain inside car'],'loop',1,.1,(12,300)),
 'awning': (['rain tent','rain tarp'],'loop',1,.1,(12,300)), 'glass': (['rain window glass','rain window'],'loop',1,.07,(12,300)),
 'gutter': (['rain gutter downspout','storm drain water'],'loop',1,.1,(10,300)), 'puddle': (['rain puddle drops'],'loop',1,.07,(8,300)), 'drip': (['water dripping eaves','dripping water rain gutter drip'],'loop',1,.06,(8,200)),
 'vending': (['vending machine hum','refrigerator hum'],'loop',1,.1,(8,200)), 'humLamp': (['fluorescent light buzz','light hum buzz'],'loop',1,.1,(5,200)),
 'thunder': (['distant thunder rumble','thunder roll'],'shot',2,.9,(5,40)), 'creak': (['metal creak wind','rusty metal squeak'],'shot',1,.9,(.4,20)),
 'rattle': (['metal rattle wind','shutter rattle'],'shot',1,.9,(.4,20)), 'bang': (['metal bang','metal door slam'],'shot',1,.9,(.3,8)), 'zap': (['electric spark','electrical buzz zap'],'shot',1,.9,(.1,5)),
 'step_asphalt': (['footsteps asphalt','footsteps wet pavement'],'shot',1,.9,(3,90)), 'step_puddle': (['footsteps puddle','footsteps water splash'],'shot',1,.9,(3,90)),
 'step_dirt': (['footsteps mud','footsteps wet grass'],'shot',1,.9,(3,90)), 'step_indoor': (['footsteps debris','footsteps gravel concrete'],'shot',1,.9,(3,90)), 'step_wood': (['footsteps wood deck','footsteps wooden bridge'],'shot',1,.9,(3,90)),
}
def env(name):
    if os.environ.get(name): return os.environ[name]
    f = ROOT/'.env'
    for l in f.read_text(encoding='utf-8-sig').splitlines() if f.exists() else []:
        k, _, v = l.partition('=')
        if k.strip() == name: return v.strip().strip('"\'')
def api(path, **q):
    key = env('FREESOUND_API_KEY')
    if not key: sys.exit('.env 의 FREESOUND_API_KEY 가 비어 있습니다. .env.example 을 보세요.')
    r = urllib.request.Request('https://freesound.org/apiv2/'+path+'?'+urllib.parse.urlencode(q), headers={'Authorization':'Token '+key}); return json.load(urllib.request.urlopen(r, timeout=20))
def dec(p, ch):
    raw = subprocess.run(['ffmpeg','-v','error','-i',str(p),'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout; return np.frombuffer(raw,np.float32).reshape(-1,ch).copy()
def free(l): return 'publicdomain/zero' in l or '/licenses/by/' in l
def find(name):
    qs, kind, ch, lv, (a, b) = PLAN[name]; d = CAND/name; d.mkdir(parents=True, exist_ok=True); seen = {}
    for q in qs:
        for s in api('search/text/', query=q, filter=f'duration:[{a} TO {b}] license:("Creative Commons 0" OR "Attribution")', sort='score', page_size=8, fields='id,name,username,license,url,previews,duration,avg_rating,num_ratings,tags,description')['results']:
            if free(s['license']): seen.setdefault(s['id'], s)
    rows = []; top = list(seen.values())[:10]
    def get(s):
        f = d/f"{s['id']}.ogg"
        if not f.exists():
            for k in range(4):
                try:
                    with urllib.request.urlopen(s['previews']['preview-hq-ogg'], timeout=60) as r: b = r.read()
                    break
                except OSError:
                    if k == 3: raise
            t = f.with_suffix('.part'); t.write_bytes(b); t.replace(f)
    with ThreadPoolExecutor(3) as ex: list(ex.map(get, top))
    for s in top:
        f = d/f"{s['id']}.ogg"; x = dec(f, 1)[:, 0]; w = x[:len(x)//2400*2400].reshape(-1, 2400); e = np.sqrt((w**2).mean(1)+1e-12); F = np.abs(np.fft.rfft(w*np.hanning(2400)))**2; P = F.mean(0); fr = np.fft.rfftfreq(2400, 1/SR)
        rows.append(dict(id=s['id'],name=s['name'],user=s['username'],license=s['license'],url=s['url'],sec=round(s['duration'],1),rate=[round(s['avg_rating'],1),s['num_ratings']],rms=round(float(e.mean()),4),spread_db=round(float(20*np.log10(np.percentile(e,95)/np.percentile(e,5))),1),centroid=int((P*fr).sum()/P.sum()),clip=int((np.abs(x)>.985).sum()),tags=s['tags'][:10],desc=s['description'][:160]))
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(f),'-lavfi','showspectrumpic=s=480x200:legend=0:scale=log',str(d/f"{s['id']}.png")])
    json.dump(rows, open(d/'list.json','w',encoding='utf8'), ensure_ascii=False, indent=1); return name, rows
def loop(x, T):
    """가장 고른 구간 T초를 골라 꼬리와 머리를 등전력으로 겹친다"""
    c = int(min(2.0, len(x)/SR*.2)*SR); n = min(int(T*SR), len(x)-c); h = SR//2; e = np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0, len(x)-h, h)]); k = max(1, (n+c)//h); best = min(range(max(1, len(e)-k+1)), key=lambda i: e[i:i+k].std()/(e[i:i+k].mean()+1e-9)); s = min(best*h, len(x)-n-c); y = x[s:s+n+c].copy(); t = np.linspace(0, np.pi/2, c)[:, None]; y[:c] = y[:c]*np.sin(t)+y[n:n+c]*np.cos(t); return y[:n]
def shots(x, n, pre=.012, mx=.8):
    """발소리 같은 연속 녹음을 어택마다 자른다"""
    m = np.abs(x).max(1); h = SR//200; e = np.array([m[i:i+h].max() for i in range(0, len(m)-h, h)]); th = np.percentile(e, 97)*.45; out = []; i = 0
    while i < len(e) and len(out) < n*3:
        if e[i] > th:
            a = max(0, int(i*h-pre*SR)); j = i+int(.22*200)
            while j < len(e) and e[j] < th and (j-i)/200 < mx: j += 1
            y = x[a:j*h].copy(); f = min(len(y)//3, int(.06*SR)); y[-f:] *= np.linspace(1, 0, f)[:, None]; g = int(.004*SR); y[:g] *= np.linspace(0, 1, g)[:, None]; out.append(y); i = j
        else: i += 1
    return sorted(out, key=lambda y: abs(np.abs(y).max()-np.median([np.abs(q).max() for q in out])))[:n]
def enc(y, p): subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(y.shape[1]),'-i','-','-c:a','libvorbis','-q:a','5',str(p)],input=y.astype(np.float32).tobytes(),check=True)
def build():
    """sounds.json: {이름: [{id, cut:[시작,끝]?, split:개수?, max:조각 최대 초?, hp/lp:차단 Hz?}]}"""
    pick = json.load(open(PICK, encoding='utf8')); OUT.mkdir(parents=True, exist_ok=True); man = {}; cred = {}
    for name, items in pick.items():
        qs, kind, ch, lv, _ = PLAN[name]; info = {r['id']: r for r in json.load(open(CAND/name/'list.json', encoding='utf8'))}; man[name] = []
        for it in items:
            r = info[it['id']]; assert free(r['license']), r; x = dec(CAND/name/f"{it['id']}.ogg", ch)
            if 'cut' in it: x = x[int(it['cut'][0]*SR):int(it['cut'][1]*SR)]
            if 'hp' in it or 'lp' in it:
                f = ','.join(f'{q}pass=f={it[k]}' for q, k in (('high','hp'),('low','lp')) if k in it); x = np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac',str(ch),'-i','-','-af',f,'-f','f32le','-'],input=x.tobytes(),capture_output=True,check=True).stdout,np.float32).reshape(-1,ch).copy()
            if kind == 'shot' and not it.get('split'):
                m = np.abs(x).max(1); on = np.where(m > m.max()*.06)[0]; x = x[max(0,on[0]-480):min(len(x),on[-1]+9600)]; k = min(len(x)//2, SR if len(x) > 4*SR else SR//20); x[-k:] *= np.linspace(1,0,k)[:,None]; x[:96] *= np.linspace(0,1,96)[:,None]
            ys = [loop(x, 24 if ch == 2 else 14)] if kind == 'loop' else shots(x, it['split'], mx=it.get('max',.8)) if it.get('split') else [x]
            for y in ys:
                y = y-y.mean(0); pk = np.abs(y).max()+1e-9; y *= min(lv/np.sqrt((y**2).mean()+1e-12), .95/pk) if kind == 'loop' else lv/pk; f = f'{name}_{len(man[name])}.ogg'; enc(y, OUT/f); man[name].append(f)
            cred.setdefault(it['id'], [r, set()])[1].add(name)
    json.dump(man, open(OUT/'manifest.json','w'), indent=1)
    L = ['# 소리 출처', '', '모두 [Freesound](https://freesound.org/)의 녹음이다. 잘라 내고, 이어 붙이고, 음량을 맞춰 썼다.', '', '| 쓰인 곳 | 제목 | 올린이 | 라이선스 |', '| --- | --- | --- | --- |'] + [f"| {', '.join(sorted(n))} | [{r['name'].replace('|','/')}]({r['url']}) | {r['user']} | [{'CC0' if 'zero' in r['license'] else 'CC BY'}]({r['license']}) |" for r, n in cred.values()]
    (ROOT/'docs/소리출처.md').write_text('\n'.join(L)+'\n', encoding='utf8'); __import__('credits').build(); print(sum(map(len, man.values())), '개', sum(f.stat().st_size for f in OUT.glob('*.ogg'))//1024, 'KB')
if __name__ == '__main__':
    if sys.argv[1:2] == ['build']: build()
    elif sys.argv[1:2] == ['find']:
        with ThreadPoolExecutor(2) as ex:
            for n, rows in ex.map(find, sys.argv[2:] or PLAN): print("##", n, flush=True); [print(' ', r['id'], r['sec'], r['rate'], 'rms', r['rms'], '폭', r['spread_db'], 'Hz', r['centroid'], 'clip', r['clip'], r['license'].split('/')[-3], r['name'][:60]) for r in rows]
    else: print(__doc__)
