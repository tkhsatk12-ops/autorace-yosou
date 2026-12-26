import numpy as np
z=np.load('/tmp/claude-0/s/442917981279/scratchpad/ev.npz')
NR=43100;rng=np.random.default_rng(1)
def rep(x,name,out=True):
    if len(x)<80:return None
    y=x[:,0];pay=x[:,7]/100
    A=y<=2023
    if A.sum()<40 or (~A).sum()<40:return None
    a,b=pay[A].mean()*100,pay[~A].mean()*100
    u,inv=np.unique(x[:,1]*10+x[:,2],return_inverse=True);s=np.bincount(inv,pay);c=np.bincount(inv)
    w=rng.multinomial(len(u),np.ones(len(u))/len(u),400);bs=np.sort((w@s)/(w@c)*100)
    rk=np.unique(x[:,0]*1e7+x[:,3]);
    hr=x[:,6].sum()/len(rk)*100
    ys=' '.join(f'{pay[y==k].mean()*100:.0f}' if (y==k).any() else '-' for k in range(2021,2027))
    print(f'{name:34s} 21-23 {a:4.0f}% 24-26 {b:4.0f}% 全体{pay.mean()*100:4.0f}% ({bs[20]:.0f}-{bs[380]:.0f}) R{len(rk):5d} 点{len(x):5d} レース的中{hr:4.1f}% |{ys}')
r2,r3=z['r2'],z['r3'];ev=lambda x:x[:,4]*x[:,5]
print('== 2連単 期待値×確率');
for lo in (.9,1.0,1.05,1.1,1.2,1.3):
  for pl,ph in ((0,.03),(.03,.06),(.06,.1),(.1,.15),(.15,.2),(.2,1)):
    m=(ev(r2)>=lo)&(r2[:,4]>=pl)&(r2[:,4]<ph);rep(r2[m],f'EV>={lo} p{pl}-{ph}')
print('== 普通開催のみ')
for lo in (.95,1.0,1.1):
  for pl in (0,.03,.06,.1,.15):
    m=(ev(r2)>=lo)&(r2[:,4]>=pl)&(r2[:,8]==0);rep(r2[m],f'普通 EV>={lo} p>={pl}')
print('== 今の狙い目')
q=(r2[:,9]>=1.5)&(r2[:,5]<50)&~((r2[:,5]>=10)&(r2[:,5]<20))&(r2[:,8]==0);rep(r2[q],'今の狙い目')
print('== 3連単')
for lo in (.9,1.0,1.1):
  for pl in (0,.005,.02,.05,.1):
    m=(ev(r3)>=lo)&(r3[:,4]>=pl);rep(r3[m],f'3単 EV>={lo} p>={pl}')
