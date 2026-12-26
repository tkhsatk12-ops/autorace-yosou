S='/tmp/claude-0/s/442917981279/scratchpad/'
src=open(S+'ev4.py').read();exec(src[:src.index('V={')])
X=[]
ix=[1,3]
for y in range(2021,2027):
    b=fit(range(max(2020,y-3),y),ix)
    for N in(6,7,8):
        d=D[y,N];u=d['F2'][:,:,ix]@b;u-=u.max(1,keepdims=True);p=np.exp(u);p/=p.sum(1,keepdims=True);o=d['a2']
        i,j=np.nonzero((p*o>=1)&(p>=.03));k=d['g'][i]==0;i,j=i[k],j[k];h=j==d['t2'][i];X.append(np.stack([d['d'][i],d['v'][i],i+N*1e5,h,h*d['p2'][i],o[i,j],p[i,j]],1))
x=np.concatenate(X);allr=sum(((D[y,N]['g']==0).sum()) for y in range(2021,2027) for N in(6,7,8))
rk,inv=np.unique(x[:,0]*1e7+x[:,2],return_inverse=True);hit=np.bincount(inv,x[:,3]);print('対象レース割合',len(rk)/allr,'点/レース',len(x)/len(rk),'的中時配当中央値',np.median(x[x[:,3]>0,4]))
L=[];c=0
for h in hit:
    if h:L.append(c);c=0
    else:c+=1
L=np.array(L);print('連敗 中央',np.median(L),'90%',np.quantile(L,.9),'最大',L.max())
for nm,key in(('日',x[:,0]),('月',x[:,0]//100)):
    u,v=np.unique(key,return_inverse=True);c=np.bincount(v)*100;s=np.bincount(v,x[:,4]);print(nm,'100%以上',(s>=c).mean().round(3),len(u))
import json,glob
# 自分の購入でオッズが下がる影響(2連単の売上票数8694の例)
for pool in(3000,8694):
    for u in(1,3,10,30):
        o=x[:,5];t=pool*.7/o;n=(pool+u)*.7/(t+u);print('売上',pool*100,'円 購入',u*100,'円 オッズ',round((n/o).mean(),3),end=' / ')
    print()
