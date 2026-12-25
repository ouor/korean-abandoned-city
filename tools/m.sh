# 사용: bash tools/m.sh 모듈목록|all 출력폴더 "cam" ... → 캡처 후 합본 m.jpg
o=$1; d=shots/$2; shift 2; [ "$o" = all ] && o=""; rm -f $d/*.jpg
timeout ${T:-28} python tools/shot.py --only "$o" --out $d ${X:-} "$@" | grep -v -e Permi -e '\[t\]' -e 'favicon' -e '404' | cut -c1-900
magick montage $(for c in "$@"; do echo $d/${c%%:*}.jpg; done) -resize ${S:-960}x -geometry +4+4 -tile ${C:-2}x -quality 88 $d/m.jpg
