"""Everyday objects that explain anatomy. Same scale and part-by-part names as the lessons use."""
import numpy as np,pickle,collections
from kit import *
A=[]; rg=np.random.default_rng(3)
def add(sp,n,m,tint,mat='paint',sub='',T=None,err=.02): A.append(part('x-'+sp,n,m,mat,tint,'',sub,T,err,.1))
def cyl(a,b,r,seg=20): return tube([a,b],r,seg,n=4)
def disc(y0,y1,r,seg=40,r0=.004): return lathe([(r0,y0),(r,y0),(r,y1),(r0,y1)],seg)
def ring(y0,y1,r0,r1,seg=44,a0=0,a1=360): return lathe([(r0,y0),(r1,y0),(r1,y1),(r0,y1)],seg,a0,a1)
def rim(r,y0,y1,b=.02): return [(.004,y0),(r-b,y0),(r-b*.3,y0+b*.3),(r,y0+b),(r,y1-b),(r-b*.3,y1-b*.3),(r-b,y1),(.004,y1)]
# heart: a two-storey house, open like a doll's house
s='house'; W,H=.86,.78
add(s,'Back wall',rbox((0,0,-.36),(2*W+.1,2*H+.1,.07),.02),'#e9dcc3'); add(s,'Dividing wall',rbox((0,0,0),(.11,2*H,.74),.025),'#b98a5f')
add(s,'Upstairs rooms',rbox((-W/2,.03+H/2,-.30),(W-.12,H-.1,.05),.02),'#7fa3cf',sub='Blue side'); add(s,'Upstairs rooms',rbox((W/2,.03+H/2,-.30),(W-.12,H-.1,.05),.02),'#e08a7c',sub='Red side')
add(s,'Downstairs rooms',rbox((-W/2,-.03-H/2,-.30),(W-.12,H-.1,.05),.02),'#5b84b8',sub='Blue side'); add(s,'Downstairs rooms',rbox((W/2,-.03-H/2,-.30),(W-.12,H-.1,.05),.02),'#cf5d50',sub='Red side')
add(s,'Outer walls',rbox((-W-.03,0,0),(.07,2*H+.1,.74),.02),'#d9c6a3'); add(s,'Thick wall (left ventricle)',rbox((W+.05,-H/2-.03,0),(.20,H+.06,.74),.03),'#b98a5f'); add(s,'Outer walls',rbox((W+.0,H/2+.02,0),(.07,H+.06,.74),.02),'#d9c6a3'); add(s,'Outer walls',rbox((0,-H-.03,0),(2*W+.1,.08,.76),.02),'#a98256')
for g in(1,-1):
    for k in(1,-1): add(s,'Floors',rbox((g*W/2+k*.29,0,0),(.24,.06,.72),.02),'#a98256')
    for k in(1,-1): add(s,'Trapdoors (valves)',mv(rot(rbox((-k*.075,0,0),(.17,.03,.5),.012),'z',k*48),(g*W/2+k*.165,-.02,0)),'#f4e7c8')
    add(s,'Trapdoors (valves)',mv(rot(rbox((0,.05,0),(.16,.02,.16),.01),'x',35),(g*.16,.70 if 0 else -.10,.30)),'#f4e7c8') if 0 else None
R=[(-W-.12,H+.03),(0,H+.50),(W+.12,H+.03)]
for g in(1,-1): add(s,'Roof',mv(rot(rbox((0,0,0),(1.12,.08,.88),.03),'z',-g*25.5),(g*.49,H+.29,0)),'#c2533f')
add(s,'Blue pipes in',tube([(-1.38,.62,.05),(-1.1,.62,.05),(-.80,.58,.05)],.085,18),'#4c74b8','gloss'); add(s,'Blue pipe out',tube([(-.30,-.55,.18),(-.30,-.2,.40),(-.30,.5,.44),(-.55,1.0,.44),(-1.0,1.18,.30)],.075,18),'#4c74b8','gloss'); add(s,'Red pipes in',tube([(1.38,.62,.05),(1.1,.62,.05),(.80,.58,.05)],.085,18),'#d63c30','gloss'); add(s,'Red pipe out',tube([(.30,-.55,.18),(.30,-.2,.40),(.30,.5,.44),(.55,1.0,.44),(1.0,1.18,.30)],.085,18),'#d63c30','gloss')
# airways: a tree turned upside down
s='tree'; tw=[];br=[];lf=[]
def grow(p,d,L,r,k):
    q=p+d*L+rg.normal(size=3)*L*.05; (br if k<3 else tw).append(tube([p,(p+q)/2+rg.normal(size=3)*L*.05,q],[r,r*.85,r*.68],9 if k<3 else 6,n=6))
    if k==5:
        for _ in range(3): lf.append(ball(q+rg.normal(size=3)*.045,(.05,.036,.05),8)); 
        return
    a=np.cross(d,rg.normal(size=3)); a=norm(a); b=np.cross(d,a)
    for j in range(2 if k<4 else 3): th=np.pi*j*(1 if k<4 else .67)+rg.uniform(-.3,.3); grow(q,norm(d+(np.cos(th)*a+np.sin(th)*b)*rg.uniform(.5,.75)+np.array([0,-.08,0])),L*rg.uniform(.68,.82),r*.66,k+1)
tr_=tube([(0,1.05,0),(.01,.8,0),(0,.55,0)],[.135,.105,.10],14)
for g in(1,-1): grow(np.array([0,.56,0]),norm(np.array([g*.8,-.75,.1])),.44,.075,1)
add(s,'Trunk',tr_,'#7a5437'); add(s,'Big branches',join(*br),'#8a6040'); add(s,'Twigs',join(*tw),'#a37a50',T=9000); add(s,'Leaves',join(*lf),'#5f9e4a',T=12000); add(s,'Roots',join(*[tube([(0,1.0,0),(.14*np.cos(a),1.10,.14*np.sin(a)),(.34*np.cos(a),1.13+.05*np.sin(3*a),.34*np.sin(a))],[.07,.045,.012],8) for a in np.linspace(0,5.4,7)]),'#7a5437')
# alveoli: a bunch of grapes in a net bag
s='grapes'; G=[]
for y,n,R in((.42,6,.30),(.42,1,.0),(.16,9,.44),(.16,3,.16),(-.12,8,.40),(-.12,3,.15),(-.38,6,.28),(-.38,1,0),(-.62,3,.14),(-.82,1,0)):
    for k in range(n): a=2*np.pi*k/n+y*5; G.append((R*np.cos(a),y+rg.uniform(-.03,.03),R*np.sin(a)))
add(s,'Grapes',join(*[ball(g,(.145,.16,.145),18) for g in G]),'#7b3f78','gloss'); add(s,'Stem',join(tube([(0,.98,0),(.02,.7,0),(0,.3,0),(0,-.5,0)],[.045,.035,.026,.012],10),*[tube([(0,g[1]+.12,0),(g[0]*.7,g[1]+.12,g[2]*.7)],.013,6) for g in G if abs(g[0])>.05]),'#8a7a3c'); N=[]
for k in range(12):
    for sg in(1,-1): t=np.linspace(0,1,40); Rr=.62*np.sin(np.pi*np.clip(t*.93+.05,0,1))**.62; a=k*np.pi/6+sg*t*3.2; N.append(tube(np.c_[Rr*np.cos(a),.72-1.75*t,Rr*np.sin(a)],.0095,5,smooth=False))
add(s,'Net bag',join(*N),'#d8453a','gloss')
# kidney: a coffee filter
s='filter'; add(s,'Dripper',lathe([(.16,.10),(.62,.86),(.68,.86),(.68,.82),(.22,.06),(.52,.06),(.52,.0),(.08,.0),(.08,.06)],52,50,310),'#f0ece2','gloss'); add(s,'Filter paper',lathe([(.10,.12),(.585,.96),(.60,.96),(.115,.115)],52,50,310),'#d9b98a'); add(s,'Coffee grounds (blood cells, protein)',lathe([(.004,.14),(.10,.16),(.42,.70),(.20,.66),(.004,.62)],40),'#4a2c1c','fat'); add(s,'Water poured in',join(tube([(.52,1.20,-.05),(.3,1.18,-.02),(.12,1.04,0),(.05,.72,0)],[.05,.05,.045,.03],12)),'#6fb7d2','gloss')
add(s,'Drips of filtrate',join(*[ball((0,y,0),(.03,.045,.03),12) for y in(-.08,-.2,-.33)]),'#c98a3a','gloss'); add(s,'Jug',lathe([(.004,-.98),(.50,-.98),(.60,-.86),(.56,-.45),(.36,-.14),(.40,-.04),(.37,-.04),(.33,-.14),(.53,-.46),(.565,-.85),(.48,-.94),(.004,-.94)],52),'#cfe9ea','glass'); add(s,'Collected urine',lathe([(.004,-.935),(.475,-.935),(.56,-.85),(.55,-.62),(.004,-.62)],44),'#d9a441','gloss'); add(s,'Handle',tube([(.55,-.35,0),(.82,-.38,0),(.84,-.7,0),(.6,-.8,0)],.04,12),'#3a4a48','gloss')
# elbow: a door hinge
s='hinge'; kn=[]
for i,y in enumerate(np.linspace(-.6,.6,5)): kn.append((i,mv(lathe([(.075,-.135),(.15,-.135),(.15,.135),(.075,.135)],32),(0,y,0))))
add(s,'Fixed plate (humerus)',join(rbox((-.47,0,-.06),(.70,1.5,.07),.03),*[m for i,m in kn if i%2==0]),'#b8a06a','metal'); add(s,'Moving plate (ulna)',join(rot(rbox((.47,0,-.06),(.70,1.5,.07),.03),'y',-52),*[m for i,m in kn if i%2]),'#d8c48e','metal'); add(s,'Pin (axis of movement)',join(cyl((0,-.80,0),(0,.80,0),.068),ball((0,.86,0),.105,20),ball((0,-.86,0),.105,20)),'#7f8a8c','metal')
for y in(-.5,0,.5): add(s,'Screws',mv(rot(lathe([(.004,0),(.075,0),(.055,.035),(.004,.045)],20),'x',90),(-.52,y,-.03)),'#7f8a8c','metal')
# shoulder: a golf ball on a tee
s='tee'; k=np.arange(150); ph=np.arccos(1-2*(k+.5)/150); th=np.pi*(1+5**.5)*k; DP=np.c_[np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)]
def golf(X): q=X-np.array([0,.42,0]); r=np.linalg.norm(q,axis=1); d=np.max(q@DP.T/(r[:,None]+1e-9),1); return r-.52+.035*np.clip(1-(1-d)/.0052,0,1)**.7
add(s,'Golf ball (head of humerus)',sdf(golf,(-.56,-.14,-.56),(.56,.98,.56),130),'#f4f2ea','gloss',T=24000,err=.004); add(s,'Tee (glenoid socket)',lathe([(.004,-1.0),(.03,-.94),(.075,-.75),(.075,-.38),(.12,-.24),(.27,-.10),(.29,-.055),(.26,-.05),(.14,-.085),(.004,-.095)],40),'#d8553f','gloss'); add(s,'Grass',lathe([(.004,-1.02),(.8,-1.02),(.78,-.9),(.4,-.84),(.004,-.86)],40),'#5f9e4a')
# spine: building blocks with jam doughnuts between them
s='doughnut'
for y in(.80,.0,-.80): add(s,'Wooden blocks (vertebrae)',rbox((0,y,0),(1.0,.46,.8),.06),'#d9b27a')
def dn(y,sq=0): return sdf(lambda X:np.linalg.norm((X-np.array([0,y,0]))/np.array([1.0,.46,.82]),axis=1)*.46-.215-.02*np.sin(X[:,0]*9)*np.sin(X[:,2]*8),(-.62,y-.3,-.56),(.62,y+.3,.56),70)
add(s,'Dough (tough outer ring)',dn(.40),'#c98a4b',T=3000); add(s,'Dough (tough outer ring)',dn(-.40),'#c98a4b',T=3000); add(s,'Jam (soft jelly centre)',ball((0,.40,.0),(.24,.07,.2),20),'#c2203a','gloss')
add(s,'Jam squeezed out (slipped disc)',sdf(lambda X:smin(smin(dball(X,(.42,-.36,.12),(.16,.10,.13)),dball(X,(.56,-.42,.16),(.10,.09,.09)),.05),dcap(X,(.56,-.42,.18),(.60,-.60,.19),.05,.035),.04),(.2,-.72,-.1),(.78,-.2,.4),60),'#c2203a','gloss',T=1800); add(s,'Spinal nerve being pressed',tube([(.95,.15,.10),(.80,-.2,.14),(.68,-.42,.17),(.80,-.7,.16),(1.0,-1.0,.1)],.05,12),'#f1c93f','gloss')
# nerve: an insulated cable
s='cable'; pth=spline([(-.1,1.05,0),(.12,.6,.05),(-.12,.1,.0),(.10,-.4,.04),(0,-.86,0)],100)
for i in range(5): a,b=i*18+4,i*18+19; add(s,'Plastic insulation (myelin)',tube(pth[a:b],.13,22,smooth=False),['#e4e0d4','#dcd8ca'][i%2],'gloss')
add(s,'Copper wire (axon)',join(*[tube(pth+np.array([.045*np.cos(k*np.pi/3+0),0,.045*np.sin(k*np.pi/3)])*(k>0 or 0),.027,8,smooth=False) for k in range(7)]),'#c77a3e','metal'); add(s,'Switch box (cell body)',rbox((-.1,1.16,0),(.5,.36,.3),.06),'#e58f3c'); add(s,'Switch box (cell body)',rbox((-.1,1.16,.17),(.14,.2,.06),.02),'#f6efe0'); add(s,'Plug (axon terminal)',join(rbox((0,-.98,0),(.36,.26,.24),.06)),'#e58f3c'); add(s,'Plug (axon terminal)',join(rbox((-.09,-1.18,0),(.05,.2,.09),.01),rbox((.09,-1.18,0),(.05,.2,.09),.01)),'#c9a95e','metal')
# breathing: balloons in a bottle
s='bottle'; add(s,'Bottle (rib cage)',lathe([(.62,-.70),(.62,.25),(.56,.45),(.34,.62),(.17,.70),(.17,.90),(.20,.92),(.20,.94),(.14,.94),(.14,.68),(.31,.59),(.53,.43),(.59,.24),(.59,-.70)],56),'#cfe9ea','glass'); add(s,'Y-shaped straw (trachea)',join(tube([(0,1.15,0),(0,.8,0),(0,.42,0)],.05,14),tube([(0,.44,0),(-.12,.34,0),(-.24,.2,0)],.042,12),tube([(0,.44,0),(.12,.34,0),(.24,.2,0)],.042,12)),'#e6d6a8','gloss'); add(s,'Cork',lathe(rim(.15,.74,.99,.02),30),'#b98a5f')
for g in(1,-1): add(s,'Balloons (lungs)',lathe([(.004,-.44),(.10,-.42),(.19,-.32),(.225,-.15),(.19,.03),(.09,.13),(.05,.17),(.055,.21),(.004,.21)],32) if 0 else mv(lathe([(.004,-.44),(.10,-.42),(.19,-.32),(.225,-.15),(.19,.03),(.09,.13),(.05,.17),(.058,.21),(.004,.215)],32),(g*.265,0,0)),'#e2685c','gloss')
add(s,'Rubber sheet (diaphragm)',lathe([(.004,-.80),(.2,-.80),(.45,-.75),(.63,-.70),(.65,-.60),(.66,-.60),(.66,-.72),(.45,-.78),(.2,-.83),(.004,-.83)],48),'#4d8f86','gloss'); add(s,'Handle you pull',join(tube([(0,-.82,0),(0,-1.0,0)],.03,10),torus((0,-1.09,0),.085,.022,2)),'#c2533f','gloss')
# eye: a camera cut open
s='camera'; H_=lambda y0,y1,r0,r1,a0=-8,a1=188:rot(lathe([(r0,y0),(r1,y0),(r1,y1),(r0,y1)],48,a0,a1),'z',90)
add(s,'Camera body (sclera)',join(rbox((.42,0,-.30),(.72,1.3,.06),.02),rbox((.80,0,.0),(.06,1.3,.62),.02),rbox((.42,-.66,.0),(.80,.06,.62),.02),rbox((.42,.66,.0),(.80,.06,.62),.02)),'#3d4a4a'); add(s,'Lens barrel',H_(-.05,.86,.40,.46,90,270),'#56666a','metal')
lens=lambda R,t:lathe([(.004,-t),(R*.5,-t*.8),(R*.85,-t*.4),(R,0),(R*.85,t*.4),(R*.5,t*.8),(.004,t)],40)
add(s,'Front glass (cornea)',mv(rot(lathe([(.004,.17),(.2,.13),(.34,.05),(.39,-.03),(.36,-.03),(.31,.03),(.18,.10),(.004,.13)],40),'z',90),(-.84,0,0)),'#cfe9ea','glass'); add(s,'Aperture (iris)',mv(rot(ring(-.02,.02,.15,.39),'z',90),(-.52,0,0)),'#7a5a34','gloss')
for k in range(6): add(s,'Aperture (iris)',mv(rot(rbox((0,.24,0),(.02,.20,.18),.008),'x',k*60+15),(-.545,0,0)),'#5e431f','gloss')
add(s,'Focusing lens (lens)',mv(rot(lens(.30,.13),'z',90),(-.26,0,0)),'#d7eef2','glass'); add(s,'Image sensor (retina)',rbox((.70,0,0),(.05,.9,.5),.015),'#d9763f'); add(s,'Data cable (optic nerve)',tube([(.80,-.12,0),(1.02,-.14,0),(1.18,-.3,0),(1.42,-.32,0)],.06,14),'#f1c93f','gloss')
# muscle: a rope of strands of strings of threads
s='rope'; 
def twist(c,R,r,y0,y1,n,tw,ph=0,seg=10): 
    o=[]
    for k in range(n): t=np.linspace(0,1,70); a=ph+2*np.pi*k/n+tw*(y0+(y1-y0)*t); o.append(tube(np.c_[c[0]+R*np.cos(a),y0+(y1-y0)*t,c[1]+R*np.sin(a)],r,seg,smooth=False))
    return join(*o)
add(s,'Whole rope (muscle)',twist((0,0),.19,.185,-1.05,.05,3,5,seg=16),'#b8433a'); add(s,'Wrapping (epimysium)',ring(-.42,-.12,.385,.41,40),'#efe2c6'); add(s,'Strand (fascicle)',twist((-.26,0),.055,.07,.0,.42,6,6),'#c9584c'); add(s,'Strand (fascicle)',twist((.02,-.1),.055,.07,.0,.42,6,6),'#c9584c'); add(s,'Strand (fascicle)',twist((.26,.06),.055,.07,.0,.52,6,6),'#c9584c'); add(s,'String (muscle fibre)',join(*[tube([(.26+.05*np.cos(a),.5,.06+.05*np.sin(a)),(.30+.10*np.cos(a),.72,.06+.1*np.sin(a)),(.36+.19*np.cos(a),.98,.06+.17*np.sin(a))],.042,10) for a in np.linspace(0,5.2,6)]),'#dd7a66'); add(s,'Thread (myofibril)',join(*[tube([(.55,.96,.06),(.62+.02*np.cos(b),1.06,.06+.02*np.sin(b)),(.74+.08*np.cos(b),1.2+.03*np.sin(b),.06+.08*np.sin(b))],.011,6) for b in np.linspace(0,5.6,8)]),'#f0b49e')
# spine and back muscles: a mast held by guy wires
s='mast'; add(s,'Mast (spine)',join(*[lathe([(.004,y),(.085,y),(.085,y+.14),(.004,y+.14)],24) for y in np.arange(-.88,.86,.17)]),'#e9dcc3'); add(s,'Cushions (discs)',join(*[lathe([(.004,y+.14),(.075,y+.14),(.075,y+.17),(.004,y+.17)],24) for y in np.arange(-.88,.7,.17)]),'#7fb2c6'); add(s,'Flag (head)',ball((0,1.02,0),.12,22),'#d8553f','gloss'); g0=[(.75*np.cos(a),-.9,.75*np.sin(a)) for a in np.linspace(.4,2*np.pi+.4,6,endpoint=False)]
add(s,'Guy wires (muscles)',join(*[tube([(0,h_,0),p],.014,7) for p in g0 for h_ in(.80,.25,-.25)]),'#c2473c','gloss'); add(s,'Ground pegs (pelvis and ribs)',join(*[tube([(p[0]*.97,-.84,p[2]*.97),(p[0]*1.04,-1.04,p[2]*1.04)],[.035,.02],8) for p in g0]),'#8a6040'); add(s,'Ground',lathe(rim(.95,-1.06,-.92,.05),50),'#7fae6a')
# stomach: a kitchen blender
s='blender'; add(s,'Jug (stomach wall)',lathe([(.004,-.40),(.30,-.40),(.40,.62),(.45,.66),(.42,.66),(.37,.62),(.27,-.37),(.004,-.37)],48),'#cfe9ea','glass'); add(s,'Lid (lower oesophageal sphincter)',lathe([(.004,.64),(.36,.64),(.44,.67),(.44,.74),(.14,.76),(.12,.88),(.004,.88)],40),'#c2533f','gloss'); add(s,'Blades (churning muscle)',join(*[rot(rbox((.12,-.28+.02*k,0),(.22,.018,.06),.008),'y',k*90) for k in range(4)],cyl((0,-.4,0),(0,-.24,0),.03)),'#b9c0c2','metal'); add(s,'Half-mixed food (chyme)',sdf(lambda X:np.maximum(X[:,1]-.02-.05*np.sin(X[:,0]*12)*np.cos(X[:,2]*10),np.maximum(np.hypot(X[:,0],X[:,2])-(.262+(X[:,1]+.37)*.098),-.35-X[:,1])),(-.42,-.42,-.42),(.42,.16,.42),60),'#c98f5a','fat',T=3000)
for i in range(9): add(s,'Chunks of food',ball((rg.uniform(-.2,.2),rg.uniform(.04,.42),rg.uniform(-.2,.2)),rg.uniform(.035,.07,3),12),['#d8553f','#e9b13f','#5f9e4a'][i%3],'gloss')
add(s,'Base',lathe([(.004,-1.0),(.42,-1.0),(.45,-.96),(.38,-.5),(.33,-.42),(.004,-.42)],44),'#3d6e68','gloss'); add(s,'Tap (pyloric sphincter)',join(cyl((.28,-.32,.0),(.56,-.34,.0),.045),rbox((.56,-.30,0),(.07,.18,.07),.02)),'#c9a95e','metal')
# feedback: thermostat and radiator
s='thermostat'; add(s,'Thermostat (hypothalamus and pituitary)',rot(lathe([(.004,-.06),(.40,-.06),(.43,-.02),(.43,.05),(.38,.10),(.004,.10)],52),'x',90),'#f4f0e4','gloss'); add(s,'Dial setting (set point)',join(rot(ring(.10,.125,.28,.34,52),'x',90),mv(rot(rbox((0,.2,.12),(.035,.22,.03),.01),'z',-35),(0,0,0))),'#d8553f','gloss'); A[-1]['V']+=np.array([0,.055,0]);A[-2]['V']+=np.array([0,.055,0])
for i in range(7): add(s,'Radiator (target gland)',rbox((-.6+i*.2,-.55,0),(.15,.72,.2),.06),'#c65a48','gloss')
add(s,'Pipes (hormones in the blood)',tube([(.0,.08,.0),(.0,-.02,-.1),(.72,-.05,-.1),(.86,-.3,0),(.86,-.82,0),(.62,-.86,0)],.035,12),'#c9a95e','metal'); add(s,'Heat rising (feedback)',join(*[tube([(-.45+.45*k,-.14,.05),(-.40+.45*k,.0,.08),(-.48+.45*k,.14,.05)],[.022,.02,.006],8) for k in range(3)]),'#f0a03c','gloss')
# uterus: an upside-down pear
s='pear'; pp=spline([(.004,.98,0),(.30,.92,0),(.56,.62,0),(.55,.22,0),(.34,-.18,0),(.23,-.5,0),(.20,-.72,0),(.10,-.82,0),(.004,-.84,0)],60)[:,:2]; add(s,'Flesh (muscular wall)',lathe(pp[::-1],60,52,308),'#cfc75e','gloss'); add(s,'Core (cavity)',ball((0,.42,.0),(.17,.24,.15),24),'#f3ecc0'); add(s,'Pips (lining)',join(*[ball((.08*np.cos(a),.42,.08*np.sin(a)+.08),(.025,.05,.02),10) for a in(.4,1.6,2.8)]),'#5a3a22','gloss'); add(s,'Stalk end (cervix)',tube([(0,-.80,0),(.02,-.95,0),(.05,-1.12,.02)],[.05,.042,.05],12),'#7a5437'); 
for g in(1,-1): add(s,'Leaves (ovaries and tubes)',sdf(lambda X:dball(X,(g*.86,.70,0),(.26,.022,.11))*.5,(g*.86-.3,.6,-.16),(g*.86+.3,.8,.16),50),'#5f9e4a','gloss',T=900); add(s,'Leaves (ovaries and tubes)',tube([(g*.42,.80,0),(g*.6,.82,0),(g*.72,.72,0)],.022,8),'#7a8a3c')
# arches of the foot: a stone bridge
s='bridge'; n=9
for i in range(n):
    a0,a1=np.pi*(i+.03)/n,np.pi*(i+.97)/n; t=np.linspace(a0,a1,7); o_=np.c_[.92*np.cos(t),.72*np.sin(t)-.42]; n_=np.c_[.62*np.cos(t[::-1]),.46*np.sin(t[::-1])-.42]; q=np.vstack([o_,n_]); m=len(q); V=np.vstack([np.c_[q,np.full(m,.26)],np.c_[q,np.full(m,-.26)]]); import scipy.spatial as sp; from matplotlib.path import Path; Tt=[t_ for t_ in sp.Delaunay(q).simplices if Path(q).contains_point(q[t_].mean(0))]; F=[]
    for a,b,c in Tt: w=(q[b]-q[a])[0]*(q[c]-q[a])[1]-(q[c]-q[a])[0]*(q[b]-q[a])[1]; a,b,c=(a,b,c) if w>0 else (a,c,b); F+=[[a,b,c],[a+m,c+m,b+m]]
    for k in range(m): k2=(k+1)%m; F+=[[k,k+m,k2+m],[k,k2+m,k2]]
    add(s,'Keystone (talus)' if i==n//2 else 'Arch stones (tarsals and metatarsals)',fixn(V,np.array(F)),'#d8553f' if i==n//2 else ['#cdbf9e','#bfae88'][i%2])
add(s,'Tie rod (plantar fascia)',join(cyl((-.80,-.46,0),(.80,-.46,0),.035),ball((-.82,-.46,0),.06,14),ball((.82,-.46,0),.06,14)),'#efe2c6','gloss'); add(s,'Load (body weight)',rbox((0,.52,0),(.42,.36,.42),.05),'#8a6040'); add(s,'Banks (heel and toes)',rbox((-.93,-.62,0),(.42,.22,.66),.05),'#7fae6a'); add(s,'Banks (heel and toes)',rbox((.93,-.62,0),(.42,.22,.66),.05),'#7fae6a')
# ribs: a bucket handle
s='bucket'; add(s,'Bucket (chest)',lathe([(.004,-.95),(.42,-.95),(.60,.18),(.64,.18),(.64,.24),(.57,.24),(.39,-.90),(.004,-.90)],52),'#8fa6ad','metal'); add(s,'Handle down (breathing out)',rot(torus((0,.16,0),.655,.026,1,4,176),'y',-90),'#d8553f','gloss'); add(s,'Handle up (breathing in)',rot(rot(torus((0,.16,0),.655,.026,1,4,176),'y',-90),'x',-48,(0,.16,0)),'#5f9e4a','gloss'); add(s,'Hinges (rib joints)',join(ball((-.655,.17,0),.062,16),ball((.655,.17,0),.062,16)),'#3d4a4a','metal')
# skull and meninges: a crash helmet
s='helmet'; dome=lambda r0,r1:lathe([(r*np.sin(t),r*1.08*np.cos(t)) for r,ts in((r1,np.linspace(.005,1.9,26)),(r0,np.linspace(1.9,.005,26))) for t in ts],52,48,312)
add(s,'Hard shell (skull)',dome(.80,.88),'#d8553f','gloss'); add(s,'Tough lining (dura mater)',dome(.765,.795),'#efe2c6'); add(s,'Foam (cerebrospinal fluid)',dome(.64,.76),'#8fcbd8','membrane'); add(s,'Head (brain)',sdf(lambda X:dball(X,(0,-.02,0),(.60,.62,.60))-.018*np.sin(X[:,0]*22+3*np.sin(X[:,1]*9))*np.sin(X[:,2]*20+3*np.sin(X[:,0]*8)),(-.66,-.7,-.66),(.66,.66,.66),90),'#e6b7a6','membrane',T=9000,err=.01); add(s,'Chin strap',torus((0,-.18,0),.80,.03,2,192,348),'#3d4a4a')
# artery: a garden hose furred with limescale
s='hose'; pth=[(-1.0,.30,0),(-.55,.30,0),(-.1,.05,0),(.35,-.05,0),(.95,-.05,0)]; add(s,'Tap (heart)',join(cyl((-1.0,.62,0),(-1.0,.28,0),.09),cyl((-1.22,.46,0),(-.98,.46,0),.075),rbox((-1.0,.70,0),(.34,.07,.07),.03)),'#c9a95e','metal'); add(s,'Hose wall (artery wall)',tube(pth[:4],.17,26,n=60),'#5f9e4a','gloss'); add(s,'Hose wall (artery wall)',mv(rot(lathe([(.13,0),(.17,0),(.17,.62),(.13,.62)],40,60,300),'z',-90),(.36,-.05,0)) if 0 else mv(rot(rot(lathe([(.13,0),(.17,0),(.17,.66),(.13,.66)],40,60,300),'z',-90),'y',0),(.34,-.05,0)),'#5f9e4a','gloss'); add(s,'Limescale (fatty plaque)',sdf(lambda X:smin(dball(X,(.66,-.155,0),(.20,.085,.11)),dball(X,(.60,.05,-.05),(.14,.05,.08)),.03)+.008*np.sin(X[:,0]*60)*np.sin(X[:,2]*50),(.38,-.3,-.18),(.94,.14,.18),70),'#efd489','fat',T=2600); add(s,'Water (blood)',join(*[tube([(.98,-.05,0),(1.2,.02+.06*k,.05*np.sin(k*2)),(1.42,-.05+.13*k,.1*np.sin(k*2))],[.03,.02,.006],8) for k in range(-2,3)]),'#6fb7d2','gloss')
# heartbeat: falling dominoes
s='dominoes'
for i in range(9): 
    x=-.92+i*.2; tilt=[-62,-54,-44,-26,-8,0,0,0,0][i]; nm='First push (SA node)' if i==0 else 'Slow gate (AV node)' if i==4 else 'Atrial wave' if i<4 else 'Ventricular wave'; add(s,nm,mv(rot(rbox((0,.24 if i!=4 else .29,0),(.075,.48 if i!=4 else .58,.30),.02),'z',tilt),(x,-.30,0)),{'First push (SA node)':'#f1c93f','Slow gate (AV node)':'#4d8f86','Atrial wave':'#e08a7c','Ventricular wave':'#c2473c'}[nm],'gloss')
add(s,'Table',rbox((0,-.36,0),(2.2,.10,.62),.03),'#8a6040'); add(s,'Finger',join(tube([(-1.45,.34,0),(-1.25,.26,0),(-1.09,.16,0)],[.085,.08,.06],16)),'#c08a66','membrane')
# lymph node: an airport security gate
s='checkpoint'; add(s,'Conveyor belt (lymph flow)',rbox((0,-.42,0),(2.1,.12,.46),.04),'#3d4a4a'); add(s,'Scanner window',rbox((0,-.02,.34),(.50,.70,.05),.02),'#cfe9ea','glass'); add(s,'Scanner arch (node)',join(rbox((-.26,-.02,.34),(.06,.74,.09),.02),rbox((.26,-.02,.34),(.06,.74,.09),.02),rbox((0,-.02,-.34),(.56,.74,.09),.03),rbox((0,.38,0),(.56,.12,.77),.04)),'#4d8f86','gloss')
for x,c,h_ in((-.86,'#c9a95e',.22),(-.50,'#7b4a9e',.28),(.52,'#c9a95e',.24),(.86,'#5b84b8',.2)): add(s,'Luggage (lymph contents)',join(rbox((x,-.36+h_/2,0),(.24,h_,.3),.04),torus((x,-.35+h_,0),.05,.012,2,0,180)),c,'gloss')
add(s,'Suspicious bag (bacterium)',join(rbox((.0,-.24,0),(.26,.24,.3),.05),torus((0,-.11,0),.05,.012,2,0,180)),'#c2203a','gloss')
for x,z,c in((.42,.62,'#5f9e4a'),(-.42,.62,'#5b84b8')): add(s,'Guards (B and T cells)',join(ball((x,.10,z),.10,18),tube([(x,-.05,z),(x,-.42,z),(x,-.62,z)],[.09,.13,.12],14)),c,'gloss')
# elbow muscles: a crane boom with two ropes
s='boom'; add(s,'Post (humerus)',rbox((-.45,.15,0),(.13,1.5,.13),.03),'#e9dcc3'); add(s,'Boom (forearm)',rot(rbox((.12,-.56,0),(1.5,.11,.11),.03),'z',14,(-.45,-.56,0)),'#d9c6a3'); add(s,'Pivot (elbow joint)',mv(rot(lathe(rim(.12,-.10,.10,.02),28),'x',90),(-.45,-.56,0)),'#7f8a8c','metal'); add(s,'Front rope (biceps)',tube([(-.42,.84,.02),(-.22,.2,.02),(-.10,-.44,.0)],[.05,.085,.03],14),'#c2473c','gloss'); add(s,'Back rope (triceps)',tube([(-.50,.84,-.02),(-.72,.2,-.02),(-.68,-.60,0)],[.035,.045,.03],12),'#8c3a34','gloss'); add(s,'Load (hand)',join(rbox((.86,-.42,0),(.26,.26,.26),.04),cyl((.86,-.24,0),(.86,-.10,0),.02)),'#5b84b8','gloss'); add(s,'Base',rbox((-.45,-.98,0),(.8,.12,.6),.04),'#3d6e68')
for a_ in(-1,1): add(s,'Base',tube([(-.45+a_*.3,-.95,0),(-.45,-.62,0)],.03,8),'#3d6e68')
# cortex: a sheet of paper crumpled to fit the box
s='paper'
def crumple(X):
    r=np.linalg.norm(X-np.array([0,-.35,0]),axis=1); d=norm(X-np.array([0,-.35,0])); a=np.zeros(len(X)); q=np.random.default_rng(1)
    for f_,w in((2.2,.12),(4,.075),(7,.04)):
        for _ in range(5): k=norm(q.normal(size=3))*f_; a+=w*np.abs(np.sin(d@k+q.uniform(0,6)))
    return (r-.30-a*.55)*.6
add(s,'Crumpled paper (folded cortex)',sdf(crumple,(-.72,-1.05,-.72),(.72,.38,.72),110),'#efe6d2',T=14000,err=.006); add(s,'Small box (skull)',join(rbox((0,-.99,0),(1.3,.05,1.1),.02),rbox((0,-.6,-.55),(1.3,.80,.05),.02),rbox((-.65,-.6,0),(.05,.80,1.1),.02),rbox((.65,-.6,0),(.05,.80,1.1),.02)),'#b98a5f')
g=np.linspace(-1,1,40); sh_=np.array([[x*.82,.72+.035*np.sin(x*4+z*2)+.02*np.cos(z*6),z*.5] for x in g for z in g]); k=40; Fs=[[i*k+j,i*k+j+1,(i+1)*k+j+1] for i in range(k-1) for j in range(k-1)]+[[i*k+j,(i+1)*k+j+1,(i+1)*k+j] for i in range(k-1) for j in range(k-1)]; Fs=np.array(Fs); Vv=np.vstack([sh_,sh_-np.array([0,.012,0])]); add(s,'Flat sheet (unfolded cortex)',(Vv,np.vstack([Fs,Fs[:,::-1]+k*k])),'#f7f0de',T=3000)
pickle.dump(A,open('analog.pkl','wb')); c=collections.Counter()
for p in A: c[p['space']]+=len(p['F'])
print(len(c),dict(c))
