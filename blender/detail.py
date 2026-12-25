"""Detail models from the Human Reference Atlas (female): opened kidney, eye, knee, node, cord, female body."""
import raw,re,pickle,numpy as np,collections,ao,time
from geom import weld,simp,compact,area
_,f=raw.female()
def side(o): n=o['name'].lower(); return 'L' if 'left' in n else 'R' if 'right' in n else ('L' if o['V'][:,0].mean()>0 else 'R')
R={}   # space -> rules (regex, name, mat, max tris, {sub})
R['kidney']=[(r'outer cortex of kidney','Renal cortex','kidney',5200),(r'renal column','Renal column','kidneycol',5200),(r'renal pyramid','Renal pyramid','pyramid',620),(r'renal papilla','Renal papilla','papilla',90),(r'minor calyx','Minor calyx','ureter',520),(r'major calyx','Major calyx','ureter',620),(r'renal pelvis','Renal pelvis','ureter',1500),(r'kidney capsule','Renal capsule','capsule',2400),(r'left ureter$','Ureter','ureter',900),(r'left renal artery','Renal artery','artery',1800),(r'left renal vein','Renal vein','vein',1300)]
R['eye']=[(r'left sclera$','Sclera','sclera',3600),(r'left cornea$','Cornea','cornea',2100),(r'corneoscleral','Limbus','sclera',900),(r'left iris','Iris','iris',4200),(r'left ciliary body','Ciliary body','deep',2600),(r'left ciliary muscle','Ciliary muscle','muscle',3600),(r'ciliary processes','Ciliary processes','deep',4200),(r'^left lens$','Lens','cornea',888),(r'suspensory ligament of left lens','Zonular fibres','tendon',2200),(r'aqueous humor of left','Aqueous humour','glass',900),(r'left vitreous','Vitreous body','glass',2400),(r'left retina$','Retina','retina',3800),(r'left fovea','Fovea','fovea',182),(r'left macula','Macula','macula',488),(r'left optic disc','Optic disc','nerve',900),(r'left optic nerve$','Optic nerve','nerve',1600),(r'left choroid$','Choroid','choroid',3600),(r'left ora serrata','Ora serrata','retina',1100),(r'left bulbar conj','Conjunctiva','membrane',1700),(r'^eye trabecular','Trabecular meshwork','tendon',1800),(r'left scleral venous','Canal of Schlemm','vein',1800),(r'left central retinal artery','Central retinal artery','artery',956),(r'left central retinal vein','Central retinal vein','vein',456),(r'^left (inferior|superior) oblique$|^left (inferior|lateral|medial|superior) rectus$','=','muscle',1300)]
R['knee']=[(r'^left femur$','Femur','bone',1961),(r'^left tibia$','Tibia','bone',766),(r'^left fibula$','Fibula','bone',334),(r'^left patella$','Patella','bone',404),(r'articular cartilage of distal epiphysis of left','Articular cartilage','cartilage',288),(r'^articular disk of knee','Menisci','cartilage',942),(r'left anterior cruciate lig','Anterior cruciate ligament','tendon',460),(r'left posterior cruciate lig','Posterior cruciate ligament','tendon',480),(r'left fibular collateral','Fibular (lateral) collateral ligament','tendon',368),(r'left tibial collateral','Tibial (medial) collateral ligament','tendon',368),(r'left patellar ligament','Patellar ligament','tendon',252),(r'tendon of left quadriceps','Quadriceps tendon','tendon',321)]
R['node']=[(r'^capsule of lymph node','Node capsule','capsule',2000),(r'medulla of lymph','Medulla','gland',7000),(r'lymph node follicle','Lymphoid follicle (B cells)','follicle',3400),(r'T cell domain','Paracortex (T cells)','tcell',4200),(r'^afferent lymph','Afferent lymphatic vessel','lymph',994),(r'^efferent lymph','Efferent lymphatic vessel','lymph',1800)]
R['cord']=[(r'segment of cervical spinal cord|spinal cord segment','@seg','nerve',420),(r'^(thoracic vertebra|lumbar vertebra|mammalian cervical vertebra|vertebral bone) \d+$','@vert','bone',1100),(r'fused sacrum','Sacrum','bone',1800),(r'coccyx','Coccyx','bone',500)]
R['female']=[(r'^skin of body','Skin','skin',9000),(r'interlobar adipose tissue of (left|right) mammary','Breast fat','fat',3200),(r'^mammary lobe','Mammary gland lobes','gland',5200),(r'main lactiferous duct','Lactiferous ducts','duct',2600),(r'lactiferous sinus','Lactiferous sinuses','duct',900),(r'areolar tubercle|areola$','Areola','lip',500),(r'nipple','Nipple','lip',400),(r'suspensory ligament of (left|right) breast','Suspensory ligaments of breast','tendon',2600),
 (r'(anterior|posterior) wall of uterus|fundus of uterus|body of uterus|lower uterine segment|cornua','Uterus','uterus',1500),(r'uterine cervix|external cervical os|internal cervical os|cervicovaginal','Cervix','cervix',1200),(r'^vagina$','Vagina','repro',1500),(r'uterine tube$','Uterine (fallopian) tube','tube',1400),(r'^(left|right) ovary$','Ovary','ovary',366),(r'ovarian ligament','Ovarian ligament','tendon',140),(r'suspensory ligament of (left|right) ovary','Suspensory ligament of ovary','tendon',300),(r'round ligament of uterus','Round ligament of uterus','tendon',400),(r'broad ligament|mesosalpinx|mesovarium','Broad ligament','membrane',2400),(r'cardinal ligament','Cardinal ligament','tendon',500),(r'uterosacral','Uterosacral ligament','tendon',300),(r'(left|right) uterine artery','Uterine artery','artery',500),(r'(left|right) uterine vein','Uterine vein','vein',500),
 (r'fundus of urinary bladder|trigone|urinary bladder neck','Urinary bladder','bladder',2600),(r'^rectum$','Rectum','colon',1400),(r'^sigmoid colon','Sigmoid colon','colon',1800),(r'^(ascending|transverse|descending) colon$|^caecum$|^vermiform appendix$|hepatic flexure|splenic flexure','Colon','colon',1100),(r'^ileum$','Ileum','gut',4200),(r'^jejunum$','Jejunum','gut',3400),(r'part of duodenum$|duodenal ampulla','Duodenum','gut',500),(r'^(body|head|tail) of pancreas|uncinate','Pancreas','pancreas',600),(r'^capsule of the liver','Liver','liver',4000),(r'^gallbladder$','Gallbladder','bile',800),(r'surface of spleen|hilum of spleen','Spleen','spleen',700),
 (r'kidney capsule','Kidney','kidney',1600),(r'^(left|right) ureter$','Ureter','ureter',900),(r'heart (left|right) ventricle','Ventricles','heart',1800),(r'(left|right) cardiac atrium','Atria','heart',1500),(r'^(ascending|arch of|descending) aorta','Aorta','artery',800),(r'pulmonary trunk','Pulmonary trunk','pulmart',700),(r'(superior|inferior) vena cava','Venae cavae','vein',800),(r'bronchopulmonary segment','Lung','lung',480),(r'^trachea$','Trachea','airway',900),
 (r'^(thoracic vertebra|lumbar vertebra|mammalian cervical vertebra|vertebral bone) \d+$','Vertebral column','bone',620),(r'fused sacrum','Sacrum','bone',1600),(r'^coccyx','Coccyx','bone',400),(r'^(left|right) femur$','Femur','bone',1100),(r'^(left|right) tibia$','Tibia','bone',500),(r'^(left|right) fibula$','Fibula','bone',300),(r'^(left|right) patella$','Patella','bone',240)]
MID={'Uterus','Cervix','Vagina','Broad ligament','Urinary bladder','Rectum','Sigmoid colon','Colon','Ileum','Jejunum','Duodenum','Pancreas','Liver','Gallbladder','Spleen','Ventricles','Atria','Aorta','Pulmonary trunk','Venae cavae','Trachea','Vertebral column','Sacrum','Coccyx','Skin'}
def ladder(n,o):
    if n=='@seg':
        m=re.match(r'C(\d) segment',o['name']); 
        if m: return 'Cervical cord',f'C{m[1]}'
        m=re.match(r'(\w+) (thoracic|lumbar|sacral) spinal',o['name']); w=dict(first=1,second=2,third=3,fourth=4,fifth=5,sixth=6,seventh=7,eighth=8,ninth=9,tenth=10,eleventh=11,twelfth=12); return m[2].capitalize()+' cord',m[2][0].upper()+str(w[m[1].lower()])
    m=re.match(r'(thoracic vertebra|lumbar vertebra|mammalian cervical vertebra|vertebral bone) (\d+)$',o['name']); i=int(m[2]); k={'thoracic vertebra':'Thoracic','lumbar vertebra':'Lumbar'}.get(m[1],'Cervical'); return k+' vertebrae',k[0]+str(i)
P=[]
for sp,rules in R.items():
    for o in f:
        for r,n,mat,T in rules:
            if not re.search(r,o['name'],re.I): continue
            if sp in('kidney','eye') and side(o)!='L': break
            if sp=='knee' and n in('Menisci',) and side(o)!='L': break
            sub='';s=side(o) if sp in('female',) and n not in MID else ''
            if n[0]=='@': n,sub=ladder(n,o)
            if n=='=': n=re.sub(r'^Left ','',o['name']).capitalize()
            if n=='Uterine (fallopian) tube': sub=o['name'].split(' of ')[0].capitalize()
            if n=='Uterus': sub=re.sub(r' (of|uterine).*','',o['name']).capitalize()
            V,F,N=weld(o['V'],o['F'],o['N']); F2=simp(V,F,T,.04) if len(F)>T*1.1 else F; F2,V,N=compact(F2,V,N); L1=simp(V,F2,max(30,len(F2)*.4),.06)
            if n in('Renal capsule','Node capsule'): V=V+N*.0007
            P.append(dict(space=sp,n=n,s=s,sub=sub,mat=mat,V=V,F=F2,N=N,F1=L1 if len(L1)>12 else F2,raw=o['name'])); break
if __name__=='__main__':
    c=collections.Counter(); 
    for p in P: c[p['space']]+=len(p['F'])
    print(c); g=collections.OrderedDict()
    for i,p in enumerate(P): g.setdefault((p['space'],p['n'],p['s'],p['sub']) if p['space'] not in('knee',) else (p['space'],'k' if p['n'] not in('Articular cartilage','Menisci') else p['n']),[]).append(i)
    r=ao.bake([[(P[i]['V'],P[i]['F']) for i in L] for L in g.values()],samples=40); k=0
    for L in g.values():
        for i in L: P[i]['ao']=np.clip(r[k],0,1); k+=1
    pickle.dump(P,open('detail.pkl','wb')); 
    for sp in R: print(sp,sorted({p['n']+('{'+p['s']+'}' if p['s'] else '') for p in P if p['space']==sp}))
