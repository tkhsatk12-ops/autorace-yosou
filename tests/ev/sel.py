S='/tmp/claude-0/s/442917981279/scratchpad/'
src=open(S+'ev4.py').read();exec(src[:src.index('V={')])
print({k:getattr(v,'shape',None) for k,v in D[2024,8].items()})
ix=[1,3]
out={}
def add(nm,y,sel,h,pay,days):  # sel bool matrix
    out.setdefault(nm,[]).append((y,sel.sum(1),(sel&h).any(1),np.where((sel&h).any(1),pay,0),days))
def top(sc,ok,k):
    s=np.where(ok,sc,-1e9);r=np.argsort(np.argsort(-s,1),1);return (r<k)&ok
for y in range(2021,2027):
    b=fit(range(max(2020,y-3),y),ix)
    for N in(6,7,8):
        d=D[y,N];n=len(d['t2']);u=d['F2'][:,:,ix]@b;u-=u.max(1,keepdims=True);p=np.exp(u);p/=p.sum(1,keepdims=True);o=d['a2'];ok=o>0
        h=np.zeros(p.shape,bool);h[np.arange(n),d['t2']]=True;ev=p*o;app=d['F2'][:,:,2]
        A=lambda nm,s:add(nm,y,s,h,d['p2'],d['d']*100+d['v'])
        A('今:アプリ順 3点',top(app,ok,3));A('人気順 3点',top(-o,ok,3));A('確率順 3点',top(p,ok,3))
        for a in(.25,.5,.75):A(f'混合 確率{a} 3点',top(a*np.log(p+1e-9)+(1-a)*app,ok,3))
        for f in(.7,.75,.8,.85,.9):A(f'確率順 EV{f}以上 3点',top(p,ok&(ev>=f),3))
        for f in(.8,.85):A(f'アプリ順 EV{f}以上 3点',top(app,ok&(ev>=f),3))
        for g in(1,2,3):A(f'確率×EV^{g} 3点',top(np.log(p+1e-9)+g*np.log(ev+1e-9),ok&(p>=.02),3))
rng=np.random.default_rng(1)
for nm,v in out.items():
    y=np.concatenate([np.full(len(a[1]),a[0]) for a in v]);n,h,pay,dd=[np.concatenate([a[i] for a in v]) for i in(1,2,3,4)]
    r=lambda m:pay[m].sum()/n[m].sum();b=n>0;u,iv=np.unique(dd,return_inverse=True);c=np.bincount(iv,n);s=np.bincount(iv,pay)
    bs=[(lambda q:s[q].sum()/c[q].sum())(rng.integers(0,len(u),len(u))) for _ in range(200)]
    print(f"{nm:22s} 21-23 {r(y<2024):.0f}% 24-26 {r(y>=2024):.0f}% 全体{r(y>0):.1f}% ({np.quantile(bs,.05):.0f}-{np.quantile(bs,.95):.0f}) 的中{h.sum()/len(h)*100:.1f}% (24-26 {h[y>=2024].mean()*100:.1f}%) 対象{b.mean()*100:.0f}%")
