"""Compile content/*.txt into app/data/*.json and check every reference against the 3D model."""
import json,re,glob,os,sys,collections
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; AT=json.load(open(W+'public/models/atlas.json')); OUT=W+'public/data/'; os.makedirs(OUT,exist_ok=True)
ST=[(s[0],s[1],s[2] if len(s)>2 else 'body') for s in AT['structs']]; NM=collections.defaultdict(set)
for n,sy,sp in ST: NM[n.lower()].add(sp)
SUB=collections.defaultdict(set); MATS=set(AT['mats'])
for k,p in AT['packs'].items():
    for r in p['parts']: SUB[ST[r[0]][0].lower()].add(AT['subs'][r[2]].lower())
sets={}; err=[]; where=''
def bad(m): err.append(f'{where}: {m}')
def ok(sel):
    s=sel.strip().lstrip('-')
    if not s: return False
    if s[0]=='@': return s[1:] in sets
    m=re.match(r'(sys|pack|mat|space):(.+)$',s)
    if m: return {'sys':any(x[1]==m[2] for x in ST),'pack':m[2] in AT['packs'],'mat':m[2] in MATS,'space':m[2] in AT['packs']}[m[1]]
    sp=None
    if '|' in s: sp,s=s.split('|',1)
    s=re.sub(r':[LR]$','',s); sub=None
    if '/' in s: s,sub=s.rsplit('/',1)
    k=s.lower(); return k in NM and (sp is None or sp in NM[k]) and (sub is None or any(sub.lower() in x for x in SUB[k]))
def chk(L):
    for x in L:
        if not ok(x): bad('unknown structure "'+x+'"')
    return L
FIG=set(re.findall(r'^  (\w+)(?:\(\) \{|: a =>)',open(W+'public/js/draw.js',encoding='utf-8').read(),re.M))
lst=lambda s:[x.strip() for x in s.split(',') if x.strip()]
def view(line,cur):
    line=un(line)
    if line.startswith('V!'): cur={}; line=line[2:]
    else: cur=dict(cur); line=line[1:]
    for kv in filter(None,(x.strip() for x in line.split(';'))):
        k,_,v=kv.partition('='); k=k.strip(); v=v.strip()
        if k=='half' and v!='-': cur['half']=1; continue
        if v in('','-'): cur.pop({'z':'z'}.get(k,k),None); continue
        if k in('s','g','h','f'): cur[k]=chk(lst(v))
        elif k=='l': cur['l']=lst(v); chk([x.split('>')[0] for x in cur['l']])
        elif k in('az','el','x','d','z','up'): cur[k]=float(v); cur[k]=int(cur[k]) if cur[k]==int(cur[k]) else cur[k]
        elif k=='c': a,b,*r=v.split(':'); cur['c']=[a,float(b)]+([True] if r else [])
        elif k=='fx': cur['fx']=lst(v)
        elif k in('w','b','m','t'): cur[k]=hurt(k,v)
        else: bad('view key '+k)
    return cur
BOX=collections.defaultdict(list)
for k,p in AT['packs'].items():
    for r in p['parts']: BOX[ST[r[0]][0].lower()].append((ST[r[0]][2],'LR'[r[1]-1] if r[1] else '',AT['subs'][r[2]].lower(),r[10:13],r[13:16]))
def parts_of(sel):
    out=[]
    for x in sel.split('+'):
        x=x.strip()
        if x[:1]=='@': out+=[b for y in flat(x[1:]) for b in parts_of(y)]; continue
        sp=None
        if '|' in x: sp,x=x.split('|',1)
        m=re.search(r':([LR])$',x); sd=m[1] if m else ''; x=re.sub(r':[LR]$','',x); sub=''
        if '/' in x: x,sub=x.rsplit('/',1)
        L=[b for b in BOX[x.lower()] if (sp is None or b[0]==sp) and (not sd or b[1] in(sd,'')) and sub.lower() in b[2]]; L=[b for b in L if b[0]=='body'] or L; out+=L
    return out
def spot(t):
    m=re.match(r'^(.*?)([+%])(-?[\d.]+/-?[\d.]+/-?[\d.]+)$',t); nums=lambda q:[float(v) for v in q.split('/')]
    if not m and re.search('[A-Za-z]',t): t+='+0/0/0'; m=re.match(r'^(.*?)([+%])(-?[\d.]+/-?[\d.]+/-?[\d.]+)$',t)
    if not m: return nums(t)
    L=parts_of(m[1])
    if not L: bad('no place "'+m[1]+'"'); return [0,0,0]
    lo=[min(b[3][i]-b[4][i] for b in L) for i in range(3)]; hi=[max(b[3][i]+b[4][i] for b in L) for i in range(3)]; d=nums(m[3])
    return [round((lo[i]+hi[i])/2+(d[i]/1000 if m[2]=='+' else d[i]*(hi[i]-lo[i])/2),5) for i in range(3)]
def hurt(k,v):
    sel=lambda q:chk([x.strip() for x in q.split('+')]); num=lambda q:[float(x) for x in q.split('/')]; o=[]
    for it in v.split(','):
        f=[x.strip() for x in it.split('^')]
        if k=='w':
            if f[0] not in('dead','red','pale','blood','yellow','black','swell','hole'): bad('injury "'+f[0]+'"')
            o.append([f[0],sel(f[1]),spot(f[2]),float(f[3])/1000]+[float(x) for x in f[4:]])
        elif k=='b': return [sel(f[0]),spot(f[1]),num(f[2])]+[num(x) for x in f[3:]]
        elif k=='m': o.append([sel(f[0]),spot(f[1]) if f[0].startswith('props|') else [x/1000 for x in num(f[1])]]+([float(f[2])] if len(f)>2 else [])+([num(f[3])] if len(f)>3 else []))
        elif k=='t': h=f[1].lstrip('#'); o.append([sel(f[0]),[round(int(h[i:i+2],16)/255,3) for i in(0,2,4)],float(f[2]) if len(f)>2 else 1])
    return o
names=lambda txt:[un(m).split('|')[-1] for m in re.findall(r'\[\[([^\]|]+)(?:\|[^\]]*)?\]\]',txt)]
def links(txt):
    for m in re.findall(r'\[\[([^\]]+)\]\]',txt):
        if not ok(un(m.split('|')[0])): bad('link "'+m+'"')
SP=set(x[2] for x in ST)
INS=collections.defaultdict(set)
for n,_,q in ST: INS[q].add(n.lower())
PR=re.compile(r'(?<![\w-])('+'|'.join(sorted(map(re.escape,SP-{'body'}),key=len,reverse=True))+r')\|([^|,;+>\]=/]+)')
prot=lambda t:PR.sub(lambda m:m[1]+('¦' if re.sub(r':[LR]$','',m[2].strip()).lower() in INS[m[1]] else '|')+m[2],t)
un=lambda t:t.replace('¦','|')
def base(sel):
    s=re.sub(r':[LR]$','',sel.split('|')[-1]); s=s.split('/')[0]; return s
# ---- topic sets
for f in sorted(glob.glob(W+'content/sets*.txt')):
    for ln in open(f,encoding='utf-8'):
        if ln.strip() and ln[0]!='#': sets.setdefault(ln.split('|')[0].strip(),{})
for f in sorted(glob.glob(W+'content/sets*.txt')):
    for ln in open(f,encoding='utf-8'):
        ln=ln.strip()
        if not ln or ln[0]=='#': continue
        p=[x.strip() for x in ln.split('|')]; 
        where=os.path.basename(f)+' '+p[0]; k,t,fl=p[:3]; rest=ln.split('|',3)[3]; seg=re.split(r'\s\|\s',' '+rest); m=lst(seg[0]); s={'n':t,'m':m}
        for x in m:
            if x[0]!='@' and not ok(x): bad('unknown "'+x+'"')
        sets[k]=s
        if 't' in fl: s['t']=1
        if 'g' in fl: s['g']=1
        for q in seg[1:]:
            q=q.strip()
            if q.startswith('v:'): s['v']=view('V'+q[2:],{})
            elif q.startswith('x:'): s['x']=chk(lst(q[2:]))
            elif q.startswith('odd:'): s['odd']=lst(q[4:])
def flat(k,d=0):
    o=[]
    for x in sets[k]['m']:
        if x.startswith('-@'): r=set(flat(x[2:],d+1)); o=[y for y in o if y not in r]
        elif x[0]=='-': o=[y for y in o if y!=x[1:]]
        elif x[0]=='@': o+=[y for y in flat(x[1:],d+1) if y not in o]
        elif x not in o: o.append(x)
    return o
for k in sets:
    if not any(re.match(r'(sys|pack|mat|space):',x) for x in sets[k]['m']) and sets[k].get('t') or sets[k].get('g'): sets[k]['m']=flat(k)
# ---- notes
info={}
for f in sorted(glob.glob(W+'content/info*.txt')):
    for ln in open(f,encoding='utf-8'):
        ln=ln.rstrip('\n')
        if not ln.strip() or ln[0]=='#': continue
        p=[x.strip() for x in ln.split('|')]; where=os.path.basename(f)+' '+p[1][:30]
        if '/' in p[1]:                                                 # space/Name: a note for one close-up model
            sp,n=p[1].split('/',1); p[1]=sp+'|'+n
            if sp not in NM.get(n.lower(),()): bad('note for unknown "'+p[1]+'"')
        elif p[1].lower() not in NM: bad('note for unknown "'+p[1]+'"')
        if p[1] in info: bad('two notes for '+p[1])
        info[p[1]]={'d':p[6],'o':p[2],'i':p[3],'n':p[4],'a':p[5]} if p[0]=='m' else {'d':p[2]}
        x=p[7] if p[0]=='m' and len(p)>7 else p[3] if p[0]=='i' and len(p)>3 else ''
        if x: info[p[1]]['x']=x
        for v in(info[p[1]]['d'],x): links(v)
# ---- word help: plain meanings for the words a beginner may not know
words=[]; taken={}
for f in glob.glob(W+'content/words.txt'):
    for ln in open(f,encoding='utf-8'):
        if not ln.strip() or ln[0]=='#': continue
        a,b=[x.strip() for x in ln.split('|',1)]; v=[x.strip() for x in a.split(',')]; where='word '+v[0]
        for x in v:
            if x.lower() in taken: bad('"'+x+'" explained twice')
            taken[x.lower()]=1
        words.append([v,b])
# ---- the games
cells=lambda ln:[x.strip() for x in re.split(r'(?<=\s)\|(?=\s|$)',ln.rstrip('\n')+' ')]
def rows(f):
    global where
    if not os.path.exists(W+'content/'+f): return
    for no,ln in enumerate(open(W+'content/'+f,encoding='utf-8'),1):
        if ln.strip() and ln[0]!='#': where=f'{f}:{no}'; yield ln.rstrip('\n')
vw=lambda t:view('V'+t.lstrip()[1:],{})
def named(x):                                                          # "Heart=Ventricles+Left atrium" or just "Femur:L"
    n,_,q=x.partition('='); q=q.strip() or n.strip(); chk(q.split('+')); return dict(n=(n.strip() if _ else base(q.split('+')[0])),a=q.split('+'))
def basket(t):
    if t.strip()[:1]=='"': return [[y.strip() for y in x.split('>',1)] for x in t.strip()[1:].split(';')]
    o=[]
    for x in lst(t): o+=flat(x[1:]) if x[0]=='@' else chk([x])
    return o
games=dict(hunt=[],build=[],move=[],trail=[],call=[],sort=[],dig=[]); ids=set(); GN=collections.Counter()
def new(game,key,**o):
    if game+key in ids: bad('level "'+key+'" is there twice')
    ids.add(game+key); games[game].append(dict(id=key,**o)); return games[game][-1]
for ln in rows('g_hunt.txt'):
    c=cells(ln); m=chk(lst(c[4])); L=new('hunt',c[0],g=c[1],t=c[2],set=c[3],m=m)
    if c[3] not in sets: bad('no set '+c[3])
    if not 4<=len(m)<=8: bad('4 to 8 parts, please')
    if len(c)>5 and c[5]: L['v']=vw(c[5])
for ln in rows('g_build.txt'):
    c=cells(ln); L=new('build',c[0],t=c[1],s=c[2],p=[named(x) for x in c[3].split(';')],v=vw(c[4]))
for ln in rows('g_move.txt'):
    if ln[0]=='@': c=cells(ln[1:]); L=new('move',c[0],t=c[1],s=c[2],q=[]); continue
    c=cells(ln); o=chk(lst(c[3])); chk([c[2]]); L['q'].append(dict(t=c[0],q=c[1],a=c[2],o=o,y=c[4])); GN['movements']+=1
    if len(o)!=3 or c[2] in o: bad('three others, please')
for ln in rows('g_trail.txt'):
    if ln[0]=='@': c=cells(ln[1:]); L=new('trail',c[0],t=c[1],who=c[2],s=c[3],v=vw(c[4]),o=[]); L.update(dict(path=c[5]) if len(c)>5 and c[5] else {}); continue
    c=cells(ln); x=named(c[0]); L['o'].append(dict(n=x['n'],a='+'.join(x['a']),f=c[1])); GN['stops']+=1
for ln in rows('g_call.txt'):
    if ln[0]=='@': c=cells(ln[1:]); L=new('call',c[0],t=c[1],s=c[2],q=[]); continue
    c=cells(ln); o=[named(x) for x in lst(c[7])]; m=re.match(r'^(.*?)\s*\((\w{4})\)$',c[0]) or bad('no look for '+c[0]); q=dict(n=m[1],look=m[2],age=int(c[1]),w=c[2],x=c[3],k=[[y.strip() for y in x.split(':',1)] for x in c[4:6]],a=named(c[6]),o=o,d=c[8],y=c[9],do=c[10]); GN['patients']+=1; links(c[9])
    if len(o)!=3 or q['a']['n'] in [x['n'] for x in o]: bad('three others, please')
    for x in c[11:]:
        if x[:2]=='R ': q['r']={k:v for k,v in view('V'+x[1:],{}).items()}
        elif x[:2]=='Q ': q['q']=x[2:].strip()
        elif x: bad('cannot read '+x[:30])
    L['q'].append(q)
for ln in rows('g_sort.txt'):
    c=cells(ln); a,b=[x.partition('=') for x in c[2:4]]; L=new('sort',c[0],t=c[1],l=a[0].strip(),r=b[0].strip(),a=basket(a[2]),b=basket(b[2]),y=c[4])
    if len(c)>5 and c[5]: L['v']=vw(c[5])
    if isinstance(L['a'][0],list): continue
    if set(L['a'])&set(L['b']): bad('in both baskets: '+', '.join(set(L['a'])&set(L['b'])))
par=json.load(open(W+'tools/par.json')) if os.path.exists(W+'tools/par.json') else {}
for ln in rows('g_dig.txt'):
    c=cells(ln); L=new('dig',c[0],t=c[1],s=c[2],a=chk([c[3]]),v=vw(c[4]),no=chk(lst(c[5])),bone=chk(lst(c[6])),y=c[7]); L.update(par=par.get(c[0],{'n':4,'by':[]}))
# ---- courses
idx=[]; tot=collections.Counter()
order=open(W+'content/order.txt').read().split() if os.path.exists(W+'content/order.txt') else []
for cid in order:
    f=W+f'content/c_{cid}.txt'
    if not os.path.exists(f): continue
    C=None;L=None;cur={}
    for no,ln in enumerate(open(f,encoding='utf-8'),1):
        ln=ln.rstrip('\n'); where=f'{cid}:{no}'
        if not ln.strip() or ln[0]=='#': continue
        ln=prot(ln) if ln[0] in 'V!~' else re.sub(r'\[\[[^\]]+\]\]',lambda m:prot(m[0]),ln); t,b=ln[0],ln[1:].strip()
        if ln.startswith('@course'): p=ln[7:].strip().split('|'); C=dict(id=cid,t=p[0],s=p[1],lessons=[])
        elif ln.startswith('@lesson'): p=ln[7:].strip().split('|'); L=dict(t=p[0],m=int(p[1]),s=[],k=[]); C['lessons'].append(L); cur={}; back=[]
        elif ln.startswith('V)'): cur=back.pop() if back else bad('V) without V(') or cur
        elif ln.startswith('V('): back.append(cur); cur=view('V'+ln[2:].lstrip(),cur)
        elif t=='V': cur=view(ln,cur)
        elif t in '-+"': p=b.split('|',1); links(p[1]); L['s'].append(dict(k={'-':'say','+':'clinic','"':'memo'}[t],t=p[0].strip(),x=p[1].strip(),v=cur)); L['k']+= [x for x in names(p[1])]
        elif t=='&': (L['s'] or bad('nothing to explain') or [{}])[-1]['e']=b; links(b)                                     # more about the card above
        elif t in'%^': p=b.split('|',1); links(p[1]); L['s'].append(dict(k={'%':'eg','^':'try'}[t],t=p[0].strip(),x=p[1].strip(),v=cur)); L['k']+=names(p[1])
        elif t=='$':
            p=[x.strip() for x in b.split('|')]
            if len(p)<4: bad('a case needs a title, a place and time, a story and a lesson'); continue
            links(p[2]); links(p[3]); L['s'].append(dict(k='case',t=p[0],w=p[1],x=p[2],y=p[3],v=cur)); tot['cases']+=1
            if len(p)>4: L['s'][-1]['u']=[x.strip() for x in p[4].split('>',1)]; tot['sources']+=1
        elif t=='*':
            p=[x.strip() for x in b.split('|')]; q=p[-1]; sp='|'.join(p[1:-1]); kd=sp.split(':')[0]; links(q); tot['drawings']+=1
            if kd not in FIG: bad('no drawing "'+kd+'"')
            L['s'].append(dict(k='fig',t=p[0],d=sp,x=q,v=cur))
        elif t=='/': L['s'].append(dict(k='sum',t='In short',p=[x.strip() for x in b.split(';') if x.strip()],v=cur)); [links(x) for x in L['s'][-1]['p']]
        elif t=='.': p=b.split('|',1); L['s'].append(dict(k='say',t=p[0].strip(),x='',r=[[y.strip() for y in x.split('=',1)] for x in p[1].split(';')],v=cur))
        elif t=='~':
            p=b.split('|'); sp=p[1].strip(); w=view('V'+(p[4] if len(p)>4 else ''),{}); w.setdefault('s',['space:'+sp]); w.setdefault('az',22); w.setdefault('el',14); w.setdefault('z',1.1)
            if sp not in SP: bad('space '+sp)
            links(p[2]); pr=[]
            for x in p[3].split(';'):
                q=[un(y.strip()) for y in x.split('>')]; a=[n for n,_,s in ST if s==sp and n.lower().startswith(q[0].lower())]
                if not a: bad(f'no part "{q[0]}" in {sp}'); continue
                sel=(q[2] if len(q)>2 else q[1]); chk(sel.split('+')); pr.append([a[0],q[1],sel])
            L['s'].append(dict(k='like',t=p[0].strip(),m=sp,x=p[2].strip(),p=pr,w=w,v=cur))
        elif t=='?':
            p=[x.strip() for x in b.split('|')]; y=p.pop()[1:].strip() if p[-1].startswith('!') else bad('no reason') or ''; o=p[1:]; r=[i for i,x in enumerate(o) if x.startswith('*')]
            if len(r)!=1: bad('needs one right answer')
            links(y); L['s'].append(dict(k='pick',q=p[0],o=[x.lstrip('*').strip() for x in o],a=r[0] if r else 0,y=y,v=cur)); tot['q']+=1
        elif t=='!' and len(b.split('|'))<3: bad('short line: '+b)
        elif t=='!': p=[x.strip() for x in b.split('|')]; p[1]=un(p[1]); chk(p[1].split('+')); links(p[2]); L['s'].append(dict(k='tap',q=p[0],a=[x.strip() for x in p[1].split('+')],y=p[2],n=[base(x) for x in p[1].split('+') if x.strip()[0] not in '@s' or ok(x) and base(x).lower() in NM][:3],v=cur)); tot['q']+=1
        elif t=='>': p=b.rsplit('|',1); q,o=p[0].split('|',1); L['s'].append(dict(k='order',q=q.strip(),o=[x.strip() for x in o.split('>')],y=p[1].strip(),v=cur)); links(p[1]); tot['q']+=1
        elif t=='=': p=b.split('|'); L['s'].append(dict(k='match',q=p[0].strip(),p=[[y.strip() for y in x.split('=',1)] for x in p[1].split(';')],y=p[2].strip(),v=cur)); links(p[2]); tot['q']+=1
        else: bad('cannot read '+ln[:40])
    if not C: continue
    for L in C['lessons']:
        k=[]; nw=sum(len(' '.join(str(s.get(z,'')) for z in 'txyqd').split()) for s in L['s']); nq=sum(s['k'] in('pick','tap','order','match') for s in L['s']); L['m']=max(4,round(nw/190+nq*.3+len(L['s'])*.12)); tot['words']+=nw
        for s in L['s']:
            for x in s['v'].get('l',[])+(s['a'] if s['k']=='tap' else []): k.append(base(x.split('>')[0]))
        k=[x for x in L['k']+k if x and x[0]!='@' and ':' not in x and x.lower() in NM and NM[x.lower()]!={'props'}]; canon={n.lower():n for n,_,_ in ST}; L['k']=list(dict.fromkeys(canon[x.lower()] for x in k)); tot['steps']+=len(L['s']); tot['lessons']+=1
        for s in L['s']:
            if s['k']=='tap': s['n']=[canon[x.lower()] for x in s['n'] if x.lower() in canon]
            if not s['v'].get('s') and not s['v'].get('g'): bad(f"{L['t']}: step without a picture")
    json.dump(C,open(OUT+f'course-{cid}.json','w'),ensure_ascii=False,separators=(',',':'))
    idx.append(dict(id=cid,t=C['t'],s=C['s'],lessons=[dict(t=l['t'],m=l['m'],q=sum(x['k'] in('pick','tap','order','match') for x in l['s']),c=sum(x['k']=='case' and not x['w'].lower().startswith('typical') for x in l['s']),k=l['k']) for l in C['lessons']]))
paths=json.load(open(W+'tools/paths.json'))
seen=json.load(open(W+'tools/hide.json')); hide,peel=seen['hide'],seen['peel']                       # structures nobody could tap from outside: asked by name instead (made by a render check)
json.dump(dict(sets=sets,courses=idx,paths=paths,hide=hide,peel=peel),open(OUT+'core.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(info,open(OUT+'info.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(games,open(OUT+'games.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(words,open(OUT+'words.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(idx),'courses',dict(tot),'|',len(words),'words',len(sets),'sets',len(info),'notes','| levels',{k:len(v) for k,v in games.items()},dict(GN)); print('\n'.join(err[:60]) if err else 'all references found'); print(len(err),'problems')

if '--view' in sys.argv:                                                          # the picture tool (look.py) asks for a few views
    err.clear(); json.dump([[x.split('|',1)[0],view(prot('V'+x.split('|',1)[1]),{})] for x in open(sys.argv[sys.argv.index('--view')+1],encoding='utf-8').read().split('\n') if x.strip()],open('/tmp/views.json','w')); print('\n'.join(err) or 'views fine')

from stamp import stamp
if err: sys.exit('Fix these, then run it again.')
stamp(W+'public')
