S='/tmp/claude-0/s/442917981279/scratchpad/'
src=open(S+'ev.py').read();exec(src[:src.index('def fit(')])
import json,glob
exec(open(S+'ev2.py').read().split("r2,r3=")[0].split("NR=43100;")[1])
def fit(ys,ix):
    b=np.zeros(len(ix));b[ix.index(1)]=1
    for it in range(10):
        g=np.zeros(len(ix));H=np.eye(len(ix))
        for y in ys:
            for N in (6,7,8):
                F=D[y,N]['F2'][:,:,ix];t=D[y,N]['t2'];u=F@b;u-=u.max(1,keepdims=True);p=np.exp(u);p/=p.sum(1,keepdims=True)
                mu=np.einsum('ij,ijk->ik',p,F);r=np.arange(len(t));g+=(F[r,t]-mu).sum(0);H+=np.einsum('ij,ijk,ijl->kl',p,F,F,optimize=True)-mu.T@mu
        s=np.linalg.solve(H,g);b+=s
        if abs(s).max()<1e-5:break
    return b
V={'4要素':[0,1,2,3],'アプリ抜き':[0,1,3],'3単+単勝':[1,3]}
for nm,ix in V.items():
    rows=[]
    for y in range(2021,2027):
        b=fit(range(max(2020,y-3),y),ix)
        for N in (6,7,8):
            d=D[y,N];u=d['F2'][:,:,ix]@b;u-=u.max(1,keepdims=True);p=np.exp(u);p/=p.sum(1,keepdims=True);o=d['a2']
            i,j=np.nonzero((p*o>.7)&(p>=.03)&(o>0));h=j==d['t2'][i];rows.append(np.stack([0*i+y,d['d'][i],d['v'][i],i+N*1e5,p[i,j],o[i,j],h,np.where(h,d['p2'][i],0),d['g'][i]],1))
    x=np.concatenate(rows);e=x[:,4]*x[:,5];n=x[:,8]==0
    for lo in (.95,1,1.05,1.1,1.2):rep(x[n&(e>=lo)],f'{nm} EV>={lo} p>=.03')
    for lo in (1,1.1):rep(x[n&(e>=lo)&(x[:,4]>=.15)],f'{nm} 堅め EV>={lo} p>=.15')
    rep(x[~n&(e>=1)],nm+' グレード EV>=1')
    print('  校正',[(a,round(x[n&(e>=a)&(e<b),7].mean())) for a,b in ((.7,.8),(.8,.9),(.9,1),(1,1.1),(1.1,1.2),(1.2,9))])
    print('  公開用(24-26で学習)',fit(range(2024,2027),ix).round(3).tolist())
