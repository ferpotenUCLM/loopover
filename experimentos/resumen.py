import csv, json, sys, statistics as st
from collections import defaultdict
filas = list(csv.DictReader(open(sys.argv[1], encoding='utf-8')))
g = defaultdict(list)
for f in filas:
    g[f['configuracion'], int(f['optimo'])].append(f)
confs = list(dict.fromkeys(f['configuracion'] for f in filas))
ds = sorted({int(f['optimo']) for f in filas})
sal = {}
for c in confs:
    sal[c] = []
    for d in ds:
        r = g[c, d]
        ok = [x for x in r if x['resuelto'] == 'true']
        exp = sorted(int(x['expandidos']) for x in r)  # los no resueltos cuentan: son cota inferior
        sal[c].append({
            'd': d, 'n': len(r), 'resueltos': len(ok),
            'expandidos': st.median(exp) if len(ok) > len(r) / 2 else None,
            'visitados': st.median(int(x['visitados']) for x in r) if len(ok) > len(r) / 2 else None,
            'ms': st.median(int(x['ms']) for x in r) if len(ok) > len(r) / 2 else None,
            'longitud': round(st.mean(int(x['longitud']) for x in ok), 2) if ok else None,
            'optimas': sum(int(x['longitud']) == d for x in ok),
            'h': round(st.mean(int(x['h_inicial']) for x in r), 2),
            'hmax': max(int(x['h_inicial']) for x in r),
        })
print(len(filas), 'filas', len({f['tablero'] for f in filas}), 'tableros distintos')
for c in confs:
    print(c)
    for x in sal[c]:
        print('   d=%d ok=%d/%d exp=%s vis=%s ms=%s long=%s opt=%d h=%s hmax=%s' % (x['d'], x['resueltos'], x['n'], x['expandidos'], x['visitados'], x['ms'], x['longitud'], x['optimas'], x['h'], x['hmax']))
if len(sys.argv) > 2:
    json.dump(sal, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
