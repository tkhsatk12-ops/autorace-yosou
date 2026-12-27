import json
S='/tmp/claude-0/s/442917981279/scratchpad/'
R=[(y,)+tuple(r[k] for k in('e2','e3','m2','p2','p3')) for y in range(2021,2027) for r in map(json.loads,open(S+f'wfD_{y}.jsonl'))]
for a,b in((2021,2023),(2024,2026),(2021,2026)):
    q=[r for r in R if a<=r[0]<=b];n=len(q);print(a,b,n,'実アプリ2連単3点 的中%.1f%% 回収%.1f%% | 3連単5点 的中%.1f%% 回収%.1f%% | 人気順2連単 %.1f%% %.1f%%'%(sum(r[1] for r in q)/n*100,sum(r[1]*r[4] for r in q)/n/3,sum(r[2] for r in q)/n*100,sum(r[2]*r[5] for r in q)/n/5,sum(r[3] for r in q)/n*100,sum(r[3]*r[4] for r in q)/n/3))
