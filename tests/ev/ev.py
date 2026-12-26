import numpy as np, itertools, sys
S='/tmp/claude-0/s/442917981279/scratchpad/'
YS=range(2020,2027)
def load(y,N):
    w=9+3*N+N*N+N**3
    return np.fromfile(S+f'full_{y}_{N}.f32',np.float32).reshape(-1,w).astype(np.float64)
def harv(p,idx):
    o=np.ones(len(p)); r=np.ones((len(p),idx.shape[0]))
    rem=np.ones((len(p),idx.shape[0]))
    for t in range(idx.shape[1]):
        q=p[:,idx[:,t]]; r*=q/np.maximum(rem,1e-9); rem=rem-q
    return r
D={}
for y in YS:
  for N in (6,7,8):
    A=load(y,N); mp,kp,hc=(A[:,9+i*N:9+(i+1)*N] for i in range(3))
    o2=A[:,9+3*N:9+3*N+N*N].reshape(-1,N,N); o3=A[:,9+3*N+N*N:].reshape(-1,N,N,N)
    P2=np.array(list(itertools.permutations(range(N),2)));P3=np.array(list(itertools.permutations(range(N),3)))
    a2=o2[:,P2[:,0],P2[:,1]];a3=o3[:,P3[:,0],P3[:,1],P3[:,2]]
    ok=((a2>0).mean(1)>.8)&((a3>0).mean(1)>.8)
    A,mp,kp,a2,a3=A[ok],mp[ok],kp[ok],a2[ok],a3[ok]
    i2=np.where(a2>0,1/np.maximum(a2,1e-9),.7/9999);i3=np.where(a3>0,1/np.maximum(a3,1e-9),.7/99999)
    q2=i2/i2.sum(1,keepdims=True);q3=i3/i3.sum(1,keepdims=True)
    m=np.zeros((len(P2),len(P3)))
    k2={tuple(x):i for i,x in enumerate(P2)}
    par=np.array([k2[(a,b)] for a,b,c in P3]); m[par,np.arange(len(P3))]=1
    s2=q3@m.T; alt3=q2[:,par]*q3/np.maximum(s2[:,par],1e-12)
    L=lambda x:np.log(np.maximum(x,1e-7))
    F2=np.stack([L(q2),L(s2),L(harv(mp,P2)),L(harv(kp,P2))],-1)
    F3=np.stack([L(q3),L(alt3),L(harv(mp,P3)),L(harv(kp,P3))],-1)
    w=A[:,4:7].astype(int);t2=np.array([k2[(a,b)] for a,b in w[:,:2]]);k3={tuple(x):i for i,x in enumerate(P3)};t3=np.array([k3[tuple(x)] for x in w])
    D[y,N]=dict(d=A[:,0].astype(int),v=A[:,1],g=A[:,2],p2=A[:,7],p3=A[:,8],a2=a2,a3=a3,F2=F2,F3=F3,t2=t2,t3=t3,ratio=s2/q2)
def fit(k,ys):
    b=np.array([.6,.3,.05,.05]);
    B=[(D[y,N]['F'+k],D[y,N]['t'+k]) for y in ys for N in (6,7,8)]
    for it in range(8):
        g=np.zeros(4);H=np.eye(4)*1.0;ll=0
        for F,t in B:
            u=F@b;u-=u.max(1,keepdims=True);p=np.exp(u);p/=p.sum(1,keepdims=True)
            mu=np.einsum('ij,ijk->ik',p,F);r=np.arange(len(t));g+=(F[r,t]-mu).sum(0);ll+=np.log(p[r,t]).sum()
            H+=np.einsum('ij,ijk,ijl->kl',p,F,F,optimize=True)-mu.T@mu
        s=np.linalg.solve(H,g);b=b+s
        if abs(s).max()<1e-4:break
    return b
R={}
def run(k):
    rows=[]
    for y in range(2021,2027):
        b=fit(k,range(max(2020,y-3),y));print(k,y,'重み[同券種,他券種,アプリ,単勝]',b.round(3),flush=True)
        for N in (6,7,8):
            d=D[y,N];u=d['F'+k]@b;u-=u.max(1,keepdims=True);p=np.exp(u);p/=p.sum(1,keepdims=True)
            o=d['a'+k];n,m=o.shape;hit=np.zeros((n,m),bool);hit[np.arange(n),d['t'+k]]=1
            ev=p*o;sel=(ev>.85)&(o>0)
            i,j=np.nonzero(sel);rows.append(np.stack([np.full(len(i),y),d['d'][i],d['v'][i],i+N*1e5,p[i,j],o[i,j],hit[i,j],np.where(hit[i,j],d['p'+k][i],0),d['g'][i],d['ratio'][i,j] if k=='2' else 0*i],1))
    return np.concatenate(rows)
for k in ('2','3'): R[k]=run(k)
np.savez_compressed(S+'ev.npz',r2=R['2'],r3=R['3'])
