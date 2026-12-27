import json,glob,math,random
S='/tmp/claude-0/s/442917981279/scratchpad/'
def pe(od):
    f=lambda v:float(v or 0)
    s={};tn={k:1/f(v) for k,v in od['tns'].items() if f(v)>0};T=sum(tn.values())
    n=k0=0
    for a in od['rt3']:
        for b in od['rt3'][a]:
            for c,v in od['rt3'][a][b].items():
                n+=1
                if f(v)>0:k0+=1;s[a,b]=s.get((a,b),0)+1/f(v)
    if n==0 or k0<.8*n or not T:return {}
    Z=sum(s.values());q={}
    for (a,b),v in s.items():
        if a not in tn or b not in tn:continue
        pa,pb=tn[a]/T,tn[b]/T;q[a,b]=(v/Z)**1.139*(pa*pb/(1-pa))**-.11
    Z=sum(q.values());return {k:(v/Z,f((od['rtw'].get(k[0]) or {}).get(k[1]))) for k,v in q.items()}
cal=lambda e:78 if e<.8 else 87 if e<.9 else 97 if e<1 else 105 if e<1.1 else 103 if e<1.2 else 119
low=lambda e:100*e if e<.7 else cal(e)
R=[]
for fn in glob.glob(S+'y6/data/*/*/[0-9]*.json'):
    r=json.load(open(fn));t=(r.get('result') or {}).get('rtw') or []
    if t and t[0][2] and r.get('oddsLock') and r.get('oddsPre') and r['odds'].get('final') and (r.get('grade') or '普通開催')=='普通開催':
        R.append({k:pe(r[k]) for k in('oddsLock','oddsPre','odds')}|{'w':(str(t[0][0]),str(t[0][1])),'pay':t[0][2]})
print('普通開催の記録レース',len(R))
for k,nm in(('oddsLock','5分前'),('oddsPre','締切直前'),('odds','確定')):
    for th in(1,1.05,1.1,1.15,1.2):
        v=[(r['odds'][c][0]*r['odds'][c][1],c==r['w'],r['pay'],p) for r in R for c,(p,o) in r[k].items() if p>=.03 and p*o>=th and c in r['odds']]
        if v:
            m=[low(x[0]) for x in v];bs=sorted(sum(random.choices(m,k=len(m)))/len(m) for _ in range(500))
            print(f'{nm} EV>={th}: {len(v)}点 確定EV平均{sum(x[0] for x in v)/len(v):.2f} 確定でもEV1以上{sum(x[0]>=1 for x in v)/len(v)*100:.0f}% 見込み{sum(m)/len(m):.0f}%({bs[25]:.0f}-{bs[475]:.0f}) 的中{sum(x[1] for x in v)}(期待{sum(x[3] for x in v):.1f}) 実際{sum(x[1]*x[2] for x in v)/len(v):.0f}%')
print('--- 5分前に選び、締切直前にも条件を満たす組だけ')
for a in(.9,1,1.1):
  for b in(.95,1,1.05,1.1):
    v=[(r['odds'][c][0]*r['odds'][c][1],c==r['w'],r['pay'],p) for r in R for c,(p,o) in r['oddsLock'].items() if p>=.03 and p*o>=a and c in r['odds'] and c in r['oddsPre'] and r['oddsPre'][c][0]>=.03 and r['oddsPre'][c][0]*r['oddsPre'][c][1]>=b]
    if v:
        m=[low(x[0]) for x in v];bs=sorted(sum(random.choices(m,k=len(m)))/len(m) for _ in range(500))
        print(f'5分前{a} 直前{b}: {len(v)}点 確定EV{sum(x[0] for x in v)/len(v):.2f} 見込み{sum(m)/len(m):.0f}%({bs[25]:.0f}-{bs[475]:.0f}) 的中{sum(x[1] for x in v)}(期待{sum(x[3] for x in v):.1f}) 実際{sum(x[1]*x[2] for x in v)/len(v):.0f}%')
