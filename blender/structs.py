"""Turn raw mesh names into teachable structures: (key, name, side, sub-label, system, material)."""
import re,json,raw,numpy as np
ORD=dict(first=1,second=2,third=3,fourth=4,fifth=5,sixth=6,seventh=7,eighth=8,ninth=9,tenth=10,eleventh=11,twelfth=12)
BAD=re.compile(r'segment|branch|subdivision|set of|division|tributary|part of|region|trunk of|tree|component|variant|zone|systemic|vasculature|vessel|anatomical|cardinal|network',re.I)
GEN={'artery','vein','organ','hepatic artery','pulmonary artery','pulmonary vein','portal vein','coronary artery','cerebral artery','digital artery','arterial trunk'}
ATL=json.load(open(raw.HA+'atlas.json'))
CON=sorted([(len(c['elements']),c['name'],set(c['elements'])) for c in ATL['concepts']],key=lambda x:x[0])
CN={c[1].lower():c[2] for c in CON}
GOOD=[c for c in CON if not BAD.search(c[1]) and c[0]<60 and c[1].lower() not in GEN]
def cap(s): s=s.strip(); return s[:1].upper()+s[1:]
def key(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def side(name,V):
    s=''
    if re.search(r'\bleft\b',name,re.I): s='L'
    elif re.search(r'\bright\b',name,re.I): s='R'
    n=re.sub(r'\b(left|right)\s+','',name,flags=re.I); n=re.sub(r'\s*\((left|right)\)','',n,flags=re.I)
    if not s:
        c=(V[:,0].min()+V[:,0].max())/2; w=np.ptp(V[:,0])
        if abs(c)>.55*w/1 and abs(c)>.006: s='L' if c>0 else 'R'
    return s,cap(n)
MUSFIX=('fibularis','tibialis','levator scapulae','subscapularis')
PH=('constrictor','stylopharyngeus','salpingopharyngeus','palatopharyngeus')
def vert(n):
    m=re.match(r'(\w+) (cervical|thoracic|lumbar) vertebra$',n,re.I)
    if m: return m[2][0].upper()+str(ORD[m[1].lower()])
def nextv(v):
    seq=['C%d'%i for i in range(1,8)]+['T%d'%i for i in range(1,13)]+['L%d'%i for i in range(1,6)]+['S1']; return seq[seq.index(v)+1]
TREE=[('upper lobe part of right bronchial tree','Upper lobe bronchi','R'),('middle lobe part of right bronchial tree','Middle lobe bronchi','R'),('lower lobe part of right bronchial tree','Lower lobe bronchi','R'),('upper lobe part of left bronchial tree','Upper lobe bronchi','L'),('lower lobe part of left bronchial tree','Lower lobe bronchi','L')]
VES=[(r'jejunum',None),(r'^(anterior|posterior) division of.*renal artery|segmental branch of.*renal artery','Renal artery'),(r'middle cerebral artery','Middle cerebral artery'),(r'posterior cerebral artery','Posterior cerebral artery'),(r'callosomarginal|pericallosal|anterior cerebral artery','Anterior cerebral artery'),(r'anterior choroidal','Anterior choroidal artery'),(r'posterior communicating','Posterior communicating artery'),(r'superior cerebellar','Superior cerebellar artery'),(r'posterior inferior cerebellar','Posterior inferior cerebellar artery'),(r'lateral occipital artery','Posterior cerebral artery'),(r'right posterior interventricular|right coronary|right conus|septal branch of right','Right coronary artery'),(r'anterior interventricular artery|left coronary|circumflex branch of left|septal branch of anterior','Left coronary artery'),(r'lateral circumflex femoral','Lateral circumflex femoral artery'),(r'calcaneal branches of posterior tibial','Posterior tibial artery'),(r'oesophageal branches|esophageal artery','Oesophageal arteries'),(r'digital arter','Digital arteries'),(r'perforating arteries|perforating artery','Perforating arteries'),(r'metacarpal arter','Metacarpal arteries'),(r'metatarsal arter','Metatarsal arteries'),(r'posterior intercostal|anterior intercostal art|intercostal arter','Intercostal arteries'),(r'lobe branch of .*hepatic artery|hepatic artery$|hepatic artery,','Hepatic artery'),(r'thoraco-acromial','Thoraco-acromial artery'),(r'lobar artery|lingular artery|pulmonary artery|segmental artery$|basal segmental artery|subsuperior','Pulmonary artery'),(r'pulmonary trunk','Pulmonary trunk'),(r'gastro-epiploic artery','Gastro-epiploic artery'),(r'pancreaticoduodenal artery','Pancreaticoduodenal arteries'),(r'pancreatic artery','Pancreatic arteries'),(r'cecal artery|appendicular artery|ileocolic artery','Ileocolic artery'),(r'marginal (colic )?artery|marginal artery of colon','Marginal artery of colon'),(r'jejunal|ileal artery','Jejunal and ileal arteries'),(r'^(sulcal )?artery of|parietal artery|temporal artery|frontobasal|prefrontal artery|occipital artery|insular|central sulcus|postcentral|precentral|angular|polar temporal','Cortical arteries'),(r'thalamo|choroidal|central branch','Deep cerebral arteries'),(r'pontine','Pontine arteries'),(r'lumbar artery','Lumbar arteries'),(r'bronchial artery','Bronchial arteries'),(r'genicular artery','Genicular arteries'),(r'ulnar recurrent|radial recurrent|interosseous recurrent|recurrent interosseous|ulnar collateral|collateral artery','Elbow anastomosis arteries'),(r'suprarenal artery','Suprarenal arteries'),(r'sigmoid artery','Sigmoid arteries'),(r'tarsal artery|arcuate artery|deep plantar','Dorsal foot arteries'),(r'celiac','Coeliac trunk'),(r'splenic artery|splenial','Splenic artery')]
VEI=[(r'hepatovenous segment|sector of (left|right) liver|hepatovenous subsector|^right lobe of liver','LIVER'),(r'hepatic vein','Hepatic veins'),(r'portal vein','Hepatic portal vein'),(r'pulmonary vein|lobar vein|basal vein|lingular vein|segmental vein','Pulmonary veins'),(r'digital vein','Digital veins'),(r'metacarpal vein','Metacarpal veins'),(r'metatarsal vein','Metatarsal veins'),(r'intercostal vein','Intercostal veins'),(r'perforating veins','Perforating veins'),(r'lumbar vein$','Lumbar veins'),(r'palmar venous arch|dorsal venous network','Venous arches of hand'),(r'plantar venous arch|dorsal venous arch','Venous arches of foot'),(r'phrenic vein','Phrenic veins'),(r'coronary sinus','Coronary sinus'),(r'cardiac vein|interventricular vein|marginal vein|vein of left ventricle','Cardiac veins'),(r'jejunal|ileal vein','Jejunal and ileal veins'),(r'gastroepiploic vein','Gastro-epiploic vein'),(r'colic vein','Colic veins'),(r'sigmoid vein','Sigmoid veins'),(r'dorsal vein of penis','Dorsal vein of penis')]
def bones(n):
    v=vert(n)
    if v: return v+' vertebra',''
    if n=='Atlas': return 'Atlas (C1)',''
    if n=='Axis': return 'Axis (C2)',''
    m=re.match(r'Intervertebral disk(?: of (.*))?$',n)
    if m:
        t=m[1]; v='T12' if not t else 'C2' if t=='axis' else vert(cap(t)); return f'{v}–{nextv(v)} disc',''
    m=re.match(r'(\w+) rib$',n)
    if m and m[1].lower() in ORD: return f'Rib {ORD[m[1].lower()]}',''
    m=re.match(r'(\w+) costal cartilage$',n)
    if m: return 'Costal cartilages',cap(m[1])
    if 'secondary' in n and 'tooth' in n:
        t=n.replace(' secondary','').replace(' tooth',''); return cap(t),''
    if n.startswith('Sesamoid'): return 'Sesamoid bones of foot',''
    n=re.sub(r'^Navicular bone of foot$','Navicular',n)
    return n.replace('Hip bone','Hip bone'),''
def muscle(n):
    sub=''
    m=re.match(r'(.*?(?:head|part)) of (.*)$',n,re.I)
    if m and 'papillary' not in n.lower(): sub,n=cap(m[1]),cap(m[2])
    m=re.match(r'(First|Second|Third|Fourth) (lumbrical|plantar interosseous) of foot$',n)
    if m: sub=m[1]; n='Lumbricals of foot' if 'lumb' in m[2] else 'Plantar interossei'
    n=re.sub(r'^Set of ','',n); n=cap(n)
    for a,b in [('Flexor accessorius','Quadratus plantae'),('Infraspinatus muscle','Infraspinatus'),('Lumbricals of hand','Lumbricals of hand')]:
        if n==a: n=b
    if n in('Pubococcygeus','Puborectalis','Iliococcygeus'): sub,n=n,'Levator ani'
    if re.search(r'rotator$',n): sub,n=n,'Rotatores'
    if re.search(r'^interspinal',n,re.I): sub,n=n,'Interspinales'
    if re.search(r'intertransversari',n,re.I): sub,n=n,'Intertransversarii'
    if re.search(r'levatores costarum',n,re.I): sub,n=n,'Levatores costarum'
    if re.search(r'^(iliocostalis)',n,re.I): sub,n=n,'Iliocostalis'
    if re.search(r'^(longissimus)',n,re.I): sub,n=n,'Longissimus'
    if re.search(r'^(spinalis)',n,re.I): sub,n=n,'Spinalis'
    if re.search(r'^(semispinalis)',n,re.I): sub,n=n,'Semispinalis'
    m=re.match(r'(External|Internal|Innermost) intercostal muscle$',n,re.I)
    if m: n=m[1].capitalize()+' intercostals'
    m=re.match(r'(Oblique|Straight) part$',sub); 
    if n=='External anal sphincter': sub=''
    return n,sub
# Labels that do not match the shape they sit on in the source data. Each was checked against its partner vein or artery and the bones beside it.
_A=lambda n,sub='':(n,sub,'arterial','artery'); _V=lambda n,sub='':(n,sub,'venous','vein')
FIX={}
for ids,t in [
    ('FJ1720 FJ1720M',_A('Posterior cerebral artery','Thalamoperforating artery')),          # in the brain, not the thigh
    ('FJ1677 FJ1678 FJ1677M FJ1678M',_A('Posterior cerebral artery','Splenial artery')),       # feeds the splenium, not the spleen
    ('FJ2041 FJ2044',_A('Renal artery','Anterior segmental branch of renal artery')),          # in the kidney, not the lung
    ('FJ2094 FJ2203',_A('Deep femoral artery')),('FJ2090 FJ2127',_A('Perforating arteries')),
    ('FJ2091 FJ2195',_A('Lateral circumflex femoral artery','Ascending and transverse branches')),('FJ2078 FJ2158',_A('Medial circumflex femoral artery')),
    ('FJ2093 FJ2197',_A('Fibular artery')),
    ('FJ2058 FJ2064',_A('Metatarsal arteries','Distal perforating arteries')),('FJ2095 FJ2204',_A('Metatarsal arteries','Proximal perforating arteries')),
    ('FJ2072 FJ2141',_A('Digital arteries','Digital arteries of foot')),('FJ2205',_A('Digital arteries','Plantar digital arteries')),
    ('FJ2190 FJ2192',_V('Perforating veins')),('FJ2100 FJ2138',_V('Metatarsal veins','Distal perforating veins')),('FJ2119 FJ2174',_V('Metatarsal veins','Proximal perforating veins')),('FJ2186 FJ2199',_V('Metatarsal veins','Dorsal metatarsal veins')),
    ('FJ3530 FJ3615',_V('Superficial epigastric vein')),('FJ3522 FJ3523 FJ3524',_V('Internal iliac vein','Tributary'))]:
    for i in ids.split(): FIX[i]=t
SWAP={'Flexor pollicis brevis','Middle pharyngeal constrictor','Brachium of superior colliculus','Lumbar veins'}   # left and right exchanged in the source
def mend(i,V,n,s,sub,y,mat):
    x=V[:,0].mean()
    if i in FIX: n,sub,y,mat=FIX[i]; s='L' if x>0 else 'R'
    if n in SWAP and s and (x>0)!=(s=='L'): s='L' if x>0 else 'R'; sub=sub.replace('Left ','@').replace('Right ','Left ').replace('@','Right ')
    return n,s,sub,y,mat
def male(o): return mend(o['id'],o['V'],*male0(o))
def male0(o):
    n0=o['name']; V=o['V']; s,n=side(n0,V); y=o['sys']; l=n.lower(); sub=''
    if y=='skeletal':
        if any(q in l for q in MUSFIX): return n,s,'','muscular','muscle'
        if 'iliotibial' in l: return 'Iliotibial tract',s,'','muscular','tendon'
        if 'gingiva' in l: return 'Gums','', cap(l.replace('gingiva of ','')),'digestive','gum'
        n,sub=bones(n); mat='bone'
        if 'disc' in n or 'cartilage' in n.lower(): mat='cartilage'
        if re.search(r'incisor|canine|molar',n): mat='enamel'
        return n,s if not re.search(r'vertebra|disc|Atlas|Axis|sternum|Manubrium|Xiphoid|Sacrum|Mandible|Hyoid|Vomer|Ethmoid|Sphenoid|Occipital|Frontal|Thyroid|Cricoid',n) else '',sub,'skeletal',mat
    if y=='respiratory':
        if any(q in l for q in PH): return n,s,'','muscular','muscle'
        if 'concha' in l: return n,s,'','skeletal','bone'
        if 'nasal cartilage' in l: return n,s,'','skeletal','cartilage'
        for c,nm,sd in TREE:
            if o['id'] in CN[c]: return nm,sd,cap(re.sub(r' (segmental )?bronchial tree','',l)).strip(),'respiratory','airway'
        if 'main bronchus' in l: return 'Main bronchus',s,'','respiratory','airway'
        if 'epiglottis' in l: return 'Epiglottis','','','respiratory','cartilage'
        if 'trachea' in l: return 'Trachea','','','respiratory','airway'
        return n,s,'','respiratory','airway'
    if y=='muscular' :
        n,sub=muscle(n)
        if 'papillary' in n.lower(): return 'Papillary muscles','',cap(n0),'cardiac','heart'
        return n,s if n not in('Diaphragm','Transverse arytenoid') else '',sub,'muscular','muscle'
    if y=='connective':
        if 'tensor fasciae' in l: return 'Tensor fasciae latae',s,'','muscular','muscle'
        if 'calcaneal tendon' in l: return 'Achilles tendon',s,'','muscular','tendon'
        if 'tendinous arch' in l: return 'Levator ani',s,'Tendinous arch','muscular','tendon'
        return n,s,'','connective','tendon'
    if y=='cardiac':
        if 'ventric' in l and ('lateral' in l or 'third' in l or 'fourth' in l) or 'interventricular foramen' in l:
            return ('Lateral ventricle' if 'lateral' in l else n),s if 'ateral' in l else '','','nervous','csf'
        for q,t in [('aortic valve','Aortic valve'),('pulmonary valve','Pulmonary valve'),('mitral valve','Mitral valve'),('tricuspid valve','Tricuspid valve')]:
            if q in l: return t,'',cap(n0.split(' of ')[0]),'cardiac','valve'
        m=re.match(r'(wall|cavity) of (.*)$',n0,re.I)
        nm={'ventricle':'Ventricles'}.get(m[2],cap(m[2])); return (nm+(' cavity' if m[1].lower()=='cavity' else '')),'','','cardiac','blood' if m[1].lower()=='cavity' else 'heart'
    if y=='arterial':
        if 'aorta' in l: 
            return {'ascending aorta':'Ascending aorta','arch of aorta':'Arch of aorta','descending aorta':'Descending aorta','descending thoracic aorta':'Descending aorta','abdominal aorta':'Abdominal aorta'}.get(l,cap(n)),'','','arterial','artery'
        for r,t in VES:
            if t and re.search(r,n0,re.I):
                blue='Pulmonary' in t; mid=t in('Splenic artery','Coeliac trunk','Marginal artery of colon','Ileocolic artery','Pancreatic arteries','Pancreaticoduodenal arteries','Pulmonary trunk','Hepatic artery','Right coronary artery','Left coronary artery','Jejunal and ileal arteries','Sigmoid arteries','Oesophageal arteries')
                return t,'' if mid else s,'' if key(t)==key(n) else cap(n),'cardiac' if 'coronary' in t else 'arterial','pulmart' if blue else 'artery'
        if BAD.search(n0):
            for k,cn,el in GOOD:
                if o['id'] in el and cn.lower()!='cerebral arterial circle': 
                    s2,b=side(cn,V)
                    for r,t in VES:
                        if t and re.search(r,cn,re.I): b=t
                    return b,s2,cap(n),'cardiac' if 'coronary' in b.lower() else 'arterial','pulmart' if 'ulmonary' in b or 'lobar' in b else 'artery'
        return n,s,'','arterial','artery'
    if y=='venous':
        for r,t in VEI:
            if re.search(r,n0,re.I):
                if t=='LIVER': return 'Liver','',cap(n0.replace('Hepatovenous segment','Segment')),'digestive','liver'
                return t,'' if t in('Hepatic veins','Hepatic portal vein','Cardiac veins','Coronary sinus','Colic veins','Sigmoid veins','Jejunal and ileal veins') else s,'' if key(t)==key(n) else cap(n0),'cardiac' if t in('Cardiac veins','Coronary sinus') else 'venous','pulmvein' if 'Pulmonary' in t else 'portal' if 'portal' in t else 'vein'
        return n,s if not re.search('vena cava|zygos',n) else '','','venous','vein'
    if y=='digestive':
        for r,t,mt in [('jejunum','Jejunum','gut'),('ileum','Ileum','gut'),('taenia','Taeniae coli','tendon'),('caudate lobe of liver','Liver','liver'),('biliary tree|hepatic duct|duct of caudate','Bile ducts','bile'),('cystic duct','Cystic duct','bile'),('gallbladder','Gallbladder','bile'),('pancreatic duct','Pancreatic duct','duct'),('parenchyma of pancreas|^pancreas','Pancreas','pancreas'),('mesentery','Mesentery','fat'),('mesocolon|mesoappendix',None,'fat'),('gland',None,'gland'),('colon|rectum|appendix|ileocecal',None,'colon'),('stomach',None,'stomach'),('duodenum',None,'gut'),('tongue',None,'tongue'),('esophagus','Oesophagus','stomach')]:
            if re.search(r,n0,re.I): return t or n,s if 'gland' in l else '','Caudate lobe' if n0=='Caudate lobe of liver' else '' if (t and key(t)==key(n0)) or not t else cap(n0),'digestive',mt
        return n,s,'','digestive','gut'
    if y=='urinary': return n,s if n not in('Urinary bladder','Urethra') else '','','urinary',{'Kidney':'kidney','Ureter':'ureter'}.get(n,'bladder')
    if y=='endocrine': return n,s if 'renal' in n.lower() else '','','endocrine','gland'
    if y=='lymphatic': return ('Thymus' if 'thymus' in l else 'Spleen'),'','','lymphatic','spleen' if 'spleen' in l else 'gland'
    if y=='integumentary': return n,'','','integumentary','skin' if n=='Skin' else 'hair' if 'air' in l or 'brow' in l else 'lip'
    if y=='reproductive': return n,s if not re.search('penis|Prostate',n) else '','','reproductive','repro'
    if y=='nervous':
        mat='nerve' if re.search(r'nerve|ganglion|chiasm|optic tract',l) else 'white' if re.search('white matter|corpus callosum|commissure|fornix|capsule|stria|peduncle|septum|lamina',l) else 'csf' if re.search('aqueduct|central canal|fossa',l) else 'dura' if 'tentorium' in l else 'deep' if re.search('caudate|putamen|pallidus|thalamus|amygdala|hippocampus|hypothal|geniculate|colliculus|habenula|mammill|cinereum|midbrain|pons|medulla|brachium',l) else 'brain'
        n=re.sub(' of forebrain','',n); 
        if n=='White matter of cerebral hemisphere': n='Cerebral white matter'
        return n,s,'','nervous',mat
    if y=='sensory':
        if 'choroid plexus' in l: return 'Choroid plexus',s,'','nervous','blood'
        if 'retinaculum' in l: return 'Flexor retinaculum',s,'','connective','tendon'
        if 'lacrimal bone' in l: return 'Lacrimal bone',s,'','skeletal','bone'
        if 'external ear' in l: return 'External ear','','','integumentary','skin'
        m='sclera' if 'sclera' in l else 'cornea' if re.search('cornea|chamber|vitreous|lens$',l) else 'iris' if 'iris' in l else 'retina' if 'retina' in l or 'choroid' in l else 'gland' if re.search('lacrimal|nasolac',l) else 'tendon'
        return n,s,'','sensory',m
    return n,s,'',y,'muscle'
def extra(o):
    n0=re.sub(r', nsn$','',o['name']); s,n=side(n0,o['V']); l=n.lower()
    if 'lobe of' in l and 'lung' in l:
        s='R' if 'middle' in l else s; return cap(n0.split(' lobe')[0])+' lobe of lung',s,'','respiratory','lung'
    if 'ligament' in l: return n,s,'','connective','tendon'
    if 'aponeurosis' in l: return 'Epicranial aponeurosis','','','muscular','tendon'
    n,sub=muscle(n)
    if n in('Frontalis','Occipitalis','Temporoparietalis'): sub,n=n,'Occipitofrontalis' if n!='Temporoparietalis' else 'Temporoparietalis'
    if re.search('digastric',n,re.I): n='Digastric'
    return n,s if n!='Orbicularis oris' else '',sub if key(sub)!=key(n) else '','muscular','muscle'
KEEPX=re.compile(r'lobe of (left |right )?lung|latissimus|rectus abdominis|internal oblique|transversus abdominis|pyramidalis|quadratus lumborum|multifidus|temporalis|masseter|pterygoid|buccinator|orbicularis|zygomatic|levator (labii|anguli)|depressor|mentalis|risorius|nasalis|procerus|corrugator|frontalis|occipitalis|temporoparietalis|aponeurosis of epicranius|inguinal ligament|extensor digitorum brevis|dorsal interossei of (left|right) foot|longus colli|spinalis cervicis',re.I)
