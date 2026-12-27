S='/tmp/claude-0/s/442917981279/scratchpad/'
src=open(S+'pre3.py').read();exec(src[:src.index("R=[]")])
import subprocess,sys
R=[]
for fn in sorted(glob.glob(S+'y6/data/*/*/[0-9]*.json')):
    r=json.load(open(fn));t=(r.get('result') or {}).get('rtw') or []
    if t and t[0][2] and r.get('oddsLock') and r.get('odds',{}).get('final'):
        L,F=pe(r['oddsLock']),pe(r['odds'])
        if L and F:R.append((L,F,(str(t[0][0]),str(t[0][1])),t[0][2]))
print('固定オッズの記録',len(R),'R')
for nm,sc in [('確率順',lambda p,e:math.log(p))]+[(f'確率×EV^{g}',lambda p,e,g=g:math.log(p)+g*math.log(max(e,1e-9))) for g in(1,2,3,4)]:
    for when in(0,1):
        ex=pr=h=pay=n=0
        for q in R:
            s=sorted([(sc(p,p*o),c) for c,(p,o) in q[when].items() if o>0],reverse=True)[:3]
            for _,c in s:
                n+=1;p,o=q[1].get(c,(0,0));ex+=p*o;pr+=p
                if c==q[2]:h+=1;pay+=q[3]
        print(f"{nm:10s} {['5分前に選ぶ','確定で選ぶ'][when]} 確定EV平均{ex/n*100:.0f}% 見込み的中{pr/len(R)*100:.0f}% 実際 的中{h}/{len(R)} 回収{pay/n:.0f}%")
