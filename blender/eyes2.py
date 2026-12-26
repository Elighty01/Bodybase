"""Give each iris a map of itself (distance from the pupil, direction) so the shader can draw its fibres. Run after skin2.py."""
import pickle,numpy as np
P=pickle.load(open('parts_ao.pkl','rb')); U=lambda v:v/(np.linalg.norm(v)+1e-12)
for s in 'LR':
    sc=next(p for p in P if p['n']=='Sclera' and p['s']==s)['V']; i=next(p for p in P if p['n']=='Iris' and p['s']==s); V=i['V']; c=V.mean(0); a=U(c-(sc.min(0)+sc.max(0))/2); u=U(np.cross([0,1,0],a)); v=np.cross(a,u); d=V-c; x,y=d@u,d@v; r=np.hypot(x,y); r0,r1=np.percentile(r,[1,99.5]); t=np.clip((r-r0)/(r1-r0),0,1)
    i['ex']=np.round(np.column_stack([.02+.98*t,x/(r+1e-9)*.5+.5,y/(r+1e-9)*.5+.5])*255).clip(0,255).astype(np.uint8); print('iris',s,'pupil mm',round(r0*1000,2),'edge mm',round(r1*1000,2))
    S=next(p for p in P if p['n']=='Sclera' and p['s']==s); o=(sc.min(0)+sc.max(0))/2; d=np.linalg.norm(sc-o,axis=1); inside=np.einsum('ij,ij->i',S['N'],sc-o)<0; S['ex']=np.zeros((len(sc),3),np.uint8); S['ex'][inside,0]=255   # the inner wall is dark, so the pupil looks black
pickle.dump(P,open('parts_ao.pkl','wb'))
import sys
if '--quick' in sys.argv:
    import quick
    for p in P: p.setdefault('space','body')
    quick.put('eyes',[p for p in P if p['sys']=='sensory' and p['pack'] in('brain','eyes')])
