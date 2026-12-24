# Schreier-Sims determinista para grado 16
from math import factorial
N=16
def giro(f,c,s):
    p=list(range(N))            # p[i] = casilla destino de lo que hay en i
    for i in range(N):
        r,k=divmod(i,4)
        if r==f: k=(k+s)%4
        if k==c: r=(r+s)%4
        p[i]=r*4+k
    return tuple(p)
mul=lambda a,b: tuple(b[a[i]] for i in range(N))   # primero a, luego b
def inv(a):
    r=[0]*N
    for i,x in enumerate(a): r[x]=i
    return tuple(r)
ID=tuple(range(N))
gens=[giro(f,c,s) for s in (1,-1) for f in range(4) for c in range(4)]
assert len(set(gens))==32
print("alguna inversa dentro del conjunto:", any(inv(g) in gens for g in gens))
def orbita(b,S):
    T={b:ID}; q=[b]
    for x in q:
        for g in S:
            y=g[x]
            if y not in T: T[y]=mul(T[x],g); q.append(y)
    return T
S=[list(gens)]+[[] for _ in range(N-1)]
T=[orbita(i,S[i]) for i in range(N)]
def filtra(g,i=0):
    while i<N:
        x=g[i]
        if x not in T[i]: return g,i
        g=mul(g,inv(T[i][x])); i+=1
    return g,i
i=N-1
while i>=0:
    T[i]=orbita(i,S[i]); nuevo=False
    for x,u in list(T[i].items()):
        for s in S[i]:
            h=mul(mul(u,s),inv(T[i][s[x]]))
            r,j=filtra(h,i+1)
            if r!=ID:
                for l in range(i+1,j+1): S[l].append(r); T[l]=orbita(l,S[l])
                i=j; nuevo=True; break
        if nuevo: break
    if not nuevo: i-=1
o=1
for t in T: o*=len(t)
print("orden del grupo:",o, " 16!/2 =",factorial(16)//2, " igual:", o==factorial(16)//2)
print("orbitas:",[len(t) for t in T])
