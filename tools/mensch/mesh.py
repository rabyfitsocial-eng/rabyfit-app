from pk import pack, A as AS
from mathutils.kdtree import KDTree
TG={'macrodetails/caucasian-male-young':.62,'macrodetails/african-male-young':.38,'macrodetails/universal-male-young-maxmuscle-averageweight':1,
 'torso/torso-muscle-pectoral-incr':.7,'torso/torso-muscle-dorsi-incr':.8,'torso/torso-vshape-incr':.4,'head/head-square':.35,'chin/chin-width-incr':.25,'chin/chin-prominent-incr':.25,'chin/chin-bones-incr':.3,'neck/neck-scale-horiz-incr':.45,'neck/neck-scale-depth-incr':.35}
for s in 'lr':
    for k,w in(('upperarm-muscle',.8),('upperarm-shoulder-muscle',.8),('lowerarm-muscle',.7),('upperleg-muscle',.7),('lowerleg-muscle',.7)): TG[f'armslegs/{s}-{k}-incr']=w
    TG[f'cheek/{s}-cheek-bones-incr']=.3; TG[f'cheek/{s}-cheek-volume-decr']=.3
bm,ba=pack('base.pack'); BV=ba['positions'].reshape(-1,3).astype(float).copy(); tm,ta=pack('targets.pack')
def dec(k,o,n): return np.cumsum(ta[k+'lo'][o:o+n].astype(int)|(ta[k+'hi'][o:o+n].astype(int)<<8)).astype(np.uint16).astype(np.int16)
for k,w in TG.items():
    o,n,s=tm['targets'][k]; i=np.cumsum(ta['idx'][o:o+n].astype(int)); BV[i]+=np.stack([dec(c,o,n) for c in 'xyz'],1)*s*w
conv=lambda P: np.stack([P[:,0],-P[:,2],P[:,1]],1)*.1
def fit(m,a):
    R=a['refs'].reshape(-1,3); W=a['weights'].reshape(-1,3); O=a['offsets'].reshape(-1,3); S=np.array([abs(BV[e[0],k]-BV[e[1],k])/e[2] if e else 1 for k,e in enumerate(m['scale'])])
    return conv((BV[R]*W[...,None]).sum(1)+O*S),R,W
bones=[b['name'] for b in bm['bones']]; WB=np.zeros((len(BV),len(bones))); np.add.at(WB,(np.repeat(np.arange(len(BV)),np.diff(ba['wOff'].astype(int))),ba['wBone']),ba['wVal'])
JM={k:conv(BV[v].mean(0)[None])[0] for k,v in bm['joints'].items()}
# ---------- Knochen zu Abschnitten der Anatomie-Figur ----------
SEG=['torso','head']+[f'{k}{s}' for s in 'LR' for k in('clav','ua','fa','hand','f1','f2','th','sh','ft','toe')]
def seg_of(n):
    s=n[-1] if n[-2:-1]=='.' else ''; b=n.split('.')[0]
    for rx,k in((r'^(shoulder|clavicle)','clav'),(r'^upperarm','ua'),(r'^lowerarm','fa'),(r'^(wrist|metacarpal)','hand'),(r'^finger1','hand'),(r'^finger\d-1','f1'),(r'^finger\d-[23]','f2'),(r'^upperleg','th'),(r'^lowerleg','sh'),(r'^foot','ft'),(r'^toe','toe')):
        if re.match(rx,b): return k+s
    if re.match(r'^(spine|root|pelvis|breast)',b): return 'torso'
    return 'head'
S2=np.array([SEG.index(seg_of(n)) for n in bones])
def segw(R,W):
    w=(WB[R]*W[...,None]).sum(1); o=np.zeros((len(R),len(SEG))); np.add.at(o.T,S2,w.T); return o/np.maximum(o.sum(1),1e-9)[:,None]
# ---------- in Haltung und Maße der Anatomie-Figur bringen ----------
def frame(a,b,ref=(0,-1,0)):
    z=(b-a)/np.linalg.norm(b-a); x=np.cross(z,ref); x/=np.linalg.norm(x); return np.stack([x,np.cross(z,x),z],1)
def seg_map(a,b,A_,B_,rs=1.0,ref=(0,-1,0)):
    F=frame(a,b,ref); G=frame(A_,B_,ref); L=np.linalg.norm(B_-A_)/np.linalg.norm(b-a); M=G@np.diag([rs,rs,L])@F.T; return M,A_-M@a
jm=lambda n,s: JM[f'{n}.{s}____head']
ROLL={}; PALM={}
def rotv(ax,d):
    K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); a=math.radians(d); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
MAPS={}; DX=.034
zs=[JM['spine05____head'][2]-.12,(jm('upperleg01','L')[2]),(jm('upperarm01','L')[2]),JM['head____head'][2],JM['head____tail'][2]]
topA=skin[0][:,2].max(); topM=conv(BV)[:13380][:,2].max(); 
for s,sg in(('L',1),('R',-1)):
    j=JN[sg]; S_,E_,W_=jm('upperarm01',s),jm('lowerarm01',s),jm('wrist',s); H_,K_,A_n=jm('upperleg01',s),jm('lowerleg01',s),jm('foot',s)
    dx=np.array([sg*DX,0,0]); MAPS['ua'+s]=seg_map(S_,E_,j['S']+dx,j['E']+dx,1.0); MAPS['fa'+s]=seg_map(E_,W_,j['E']+dx,j['W']+dx,1.0)
    f=j['W']-j['E']; f/=np.linalg.norm(f); fm=W_-E_; fm/=np.linalg.norm(fm); hm=seg_map(W_,W_+fm*.1,j['W']+dx,j['W']+f*.1+dx,1.0)
    g_=lambda rx:[q for q in parts if re.search(rx,q[0],re.I) and side(q[2])==sg]
    mcs={n:g_(rf'{n}.*metacarpal') for n in('second','fifth')}
    if all(mcs.values()):
        la=mcs['fifth'][0][2].mean(0)-mcs['second'][0][2].mean(0)
    else: la=None; print('HAND ohne Knochen',[q[0] for q in parts if re.search('metacarp',q[0],re.I)][:12])
    lm=hm[0]@(jm('finger5-1',s)-jm('finger2-1',s)); fl=f
    pr_=lambda v:(lambda q:q/np.linalg.norm(q))(v-fl*(v@fl))
    DR=0.
    if la is not None: a1,a2=pr_(lm),pr_(la); DR=math.degrees(math.atan2(np.cross(a1,a2)@fl,a1@a2)); print('HANDDREHUNG',s,round(DR,1))
    lq=la-fl*(la@fl); n_=np.cross(fl,lq)*(-1 if s=='L' else 1); PALM[s]=n_/np.linalg.norm(n_)
    ROLL[s]=(DR,fl,j['E']+dx,j['W']+dx)
    Rr=rotv(fl,DR); hm=(Rr@hm[0],Rr@(hm[1]-(j['W']+dx))+(j['W']+dx))
    for k in('hand','f1','f2'): MAPS[k+s]=hm
    MAPS['th'+s]=seg_map(H_,K_,j['H'],j['K'],1.0); MAPS['sh'+s]=seg_map(K_,A_n,j['K'],j['A'],1.0)
    MAPS['ft'+s]=MAPS['toe'+s]=(np.eye(3),j['A']-A_n)
HM=(jm('upperleg01','L')+jm('upperleg01','R'))/2; SM=(jm('upperarm01','L')+jm('upperarm01','R'))/2; HA=(JN[1]['H']+JN[-1]['H'])/2; SA=(JN[1]['S']+JN[-1]['S'])/2
wx=(JN[1]['S'][0]+DX)/jm('upperarm01','L')[0]; hx_=JN[1]['H'][0]/jm('upperleg01','L')[0]; headm=JM['head____head']
print('MASSE',dict(wx=wx,hx=hx_,HM=HM,SM=SM,HA=HA,SA=SA,top=(topA,topM)))
def torso(P,x=1):
    t=(P[:,2]-HM[2])/(SM[2]-HM[2]); q=P.copy(); q[:,2]=HA[2]+t*(SA[2]-HA[2]); tt=np.clip(t,0,1); q[:,1]=P[:,1]-(HM[1]+tt*(SM[1]-HM[1]))+HA[1]+tt*(SA[1]-HA[1])
    q[:,0]=P[:,0]*(1+(wx-1)*np.clip(tt,0,1)*x); return q
hsc=1.05; hbase=torso(headm[None],0)[0]+np.array([0,0,-.016])
def rest(P,w):
    o=np.zeros_like(P)
    for k,n in enumerate(SEG):
        i=w[:,k]>0
        if not i.any(): continue
        if n in('torso',) or n.startswith('clav'): q=torso(P[i])
        elif n=='head':
            q=(P[i]-headm)*hsc+hbase; lo=torso(P[i]); t=np.clip((P[i][:,2]-headm[2]+.05)/.08,0,1)[:,None]; q=lo*(1-t)+q*t
        else:
            M,c=MAPS[n]; q=P[i]@M.T+c
            if n[:2]=='fa':                              # Drehung der Hand über den Unterarm verteilen
                d,ax,E0,W0=ROLL[n[-1]]; t=np.clip(((q-E0)@ax)/np.linalg.norm(W0-E0),0,1); r_=q-E0; a=np.radians(d*t)[:,None]
                q=E0+r_*np.cos(a)+np.cross(ax,r_)*np.sin(a)+ax*(r_@ax)[:,None]*(1-np.cos(a))
        o[i]+=q*w[i,k][:,None]
    return o
FB=[f'finger{a}-{b}.{s_}' for s_ in 'LR' for a in range(1,6) for b in(1,2,3)]
def load(f):
    m,a=pack(f); P,R,W=fit(m,a); w=segw(R,W); return m,a,rest(P,w),w
LEV=2
def build_mesh(name,f,lev):
    global EX,EXOUT
    m,a,P,w=load(f); fs=a['faceSizes'].astype(int); st=np.concatenate([[0],np.cumsum(fs)]); fv=a['faceVerts'].astype(int)
    me=bpy.data.meshes.new(name); me.from_pydata(P.tolist(),[],[fv[st[i]:st[i+1]].tolist() for i in range(len(fs))])
    uv=me.uv_layers.new(name='uv'); uv.data.foreach_set('uv',a['uvs'].reshape(-1,2)[a['faceUVs'].astype(int)].astype(np.float32).ravel())
    if lev:
        for k in range(len(SEG)): me.attributes.new(f'w{k}','FLOAT','POINT').data.foreach_set('value',w[:,k].astype(np.float32))
        if EX is not None:
            for k in range(EX.shape[1]): me.attributes.new(f'x{k}','FLOAT','POINT').data.foreach_set('value',EX[:,k].astype(np.float32))
        ob=bpy.data.objects.new('tmp',me); sc.collection.objects.link(ob); s=ob.modifiers.new('s','SUBSURF'); s.levels=lev; s.subdivision_type='CATMULL_CLARK'
        me2=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); me=me2; me.name=name
        if EX is not None:
            EXOUT=np.zeros((len(me.vertices),EX.shape[1]),np.float32)
            for k in range(EX.shape[1]): b=np.zeros(len(EXOUT),np.float32); me.attributes[f'x{k}'].data.foreach_get('value',b); EXOUT[:,k]=b
            for k in range(EX.shape[1]): me.attributes.remove(me.attributes[f'x{k}'])
            EX=None
        w=np.zeros((len(me.vertices),len(SEG)),np.float32)
        for k in range(len(SEG)):
            b=np.zeros(len(w),np.float32); at=me.attributes[f'w{k}']; at.data.foreach_get('value',b); w[:,k]=b
        for k in range(len(SEG)): me.attributes.remove(me.attributes[f'w{k}'])
        w/=w.sum(1)[:,None]
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); ob=bpy.data.objects.new(name,me); sc.collection.objects.link(ob)
    P=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',P); return ob,P.reshape(-1,3).astype(float),w.astype(float)
EX=None
_m,_a=pack('proxies/body_male_muscle_13290.pack'); _P,_R,_W=fit(_m,_a); EX=(WB[_R]*_W[...,None]).sum(1)[:,[bones.index(n) for n in FB]]
body,PB,wB=build_mesh('mensch','proxies/body_male_muscle_13290.pack',LEV); EXd=EXOUT
me=body.data; nl=len(me.loops); LV=np.zeros(nl,np.int32); me.loops.foreach_get('vertex_index',LV); QB=LV.reshape(-1,4); ED=np.zeros(len(me.edges)*2,np.int32); me.edges.foreach_get('vertices',ED); ED=ED.reshape(-1,2)
deg=np.bincount(ED.ravel(),minlength=len(PB)).astype(float)
def smooth(x,n):
    x=np.asarray(x,float); one=x.ndim==1; x=x[:,None] if one else x
    for _ in range(n):
        y=x.copy()
        for c in range(x.shape[1]): y[:,c]+=np.bincount(ED[:,0],x[ED[:,1],c],len(x))+np.bincount(ED[:,1],x[ED[:,0],c],len(x))
        x=y/(deg+1)[:,None]
    return x[:,0] if one else x
def vnorm(P,Q=QB):
    n=np.cross(P[Q[:,2]]-P[Q[:,0]],P[Q[:,3]]-P[Q[:,1]]); o=np.stack([sum(np.bincount(Q[:,k],n[:,c],len(P)) for k in range(4)) for c in range(3)],1); return o/np.maximum(np.linalg.norm(o,axis=1),1e-12)[:,None]
NB=vnorm(PB)
if NB[PB[:,2].argmax()][2]<0: NB=-NB
# ---------- welcher Muskel liegt unter der Haut ----------
GR=[('pectorals','pectoralis major'),('deltoids','deltoid'),('biceps','biceps brachii|brachialis'),('triceps','triceps brachii'),('forearms','brachioradialis|carpi|digitorum (superf|prof)|extensor digitorum$|palmaris|pronator|anconeus'),
 ('trapezius_rhomboids','trapez|rhomboid'),('infra','infraspin|teres'),('latissimus','latissimus'),('erector_spinae','spinalis|iliocost|longissimus|serratus post'),('obliques','external oblique|serratus ant'),('neck','sternocleid|scalen|splenius|hyoid'),
 ('gluteals','gluteus'),('quadriceps','vastus|rectus femoris'),('adductors','adductor|gracilis|pectineus'),('hip_flexors','sartorius|tensor'),('hamstrings','biceps femoris|semitend|semimem'),('calves','gastrocn|soleus|plantaris'),('shin','tibialis|fibularis|digitorum longus|hallucis longus')]
VV=[];FF=[];OW=[];o=0;KEEP={}
for ob in objs:
    g=next((i for i,(_,rx) in enumerate(GR) if re.search(rx,ob.name,re.I)),-1)
    if g<0: continue
    m_=ob.data; v=np.zeros(len(m_.vertices)*3,np.float32); m_.vertices.foreach_get('co',v); v=v.reshape(-1,3); f=np.zeros(len(m_.polygons)*3,np.int32); m_.polygons.foreach_get('vertices',f); f=f.reshape(-1,3); VV.append(v);FF.append(f+o);OW+=[g]*len(f);o+=len(v)
MB=BVHTree.FromPolygons(np.concatenate(VV).tolist(),np.concatenate(FF).tolist()); OW=np.array(OW)
armw=sum(wB[:,SEG.index(k+'L')]-wB[:,SEG.index(k+'R')] for k in('ua','fa','hand','f1','f2')); PQ=PB-np.stack([armw*DX,0*armw,0*armw],1)
own=np.full(len(PB),-1); dst=np.zeros(len(PB))
for i,(p,n) in enumerate(zip(PQ,NB)):
    if wB[i,SEG.index('head')]>.9: continue
    h=MB.ray_cast(Vector(p+n*.03),Vector(-n),.10)
    if h[0] is None: h=MB.find_nearest(Vector(p),.05)
    if h[0] is not None: own[i]=OW[h[2]]
GI={g:i for i,(g,_) in enumerate(GR)}; x,y,z=PB.T
# gerader Bauchmuskel
fr=(NB[:,1]<-.25)&(np.abs(x)<.082-.02*np.clip((1.05-z)/.12,0,1))&(z>.94)&(z<1.29)&(y<0)
own[fr&(own!=GI['pectorals'])]=len(GR); names=[g for g,_ in GR]+['abdominals']
own[(own==GI['trapezius_rhomboids'])&(NB[:,1]<-.2)&(z<1.42)]=-1
MK=np.stack([smooth(own==i,10) for i in range(len(names))],1); MK/=np.maximum(MK.sum(1),.6)[:,None]
print('MUSKELPUNKTE',{n:int((own==i).sum()) for i,n in enumerate(names)})
# ---------- Muskeln modellieren ----------
BULK=dict(pectorals=.0135,deltoids=.0125,biceps=.016,triceps=.015,forearms=.008,trapezius_rhomboids=.015,infra=.009,latissimus=.016,erector_spinae=.006,obliques=.003,neck=.007,gluteals=.006,quadriceps=.013,adductors=.003,hip_flexors=.003,hamstrings=.011,calves=.010,shin=.003,abdominals=.004)
add_=np.zeros(len(PB))
for i,n in enumerate(names):
    core=smooth((own==i).astype(float),45); q=np.clip((core-.35)/.6,0,1); add_+=BULK[n]*(q*q*(3-2*q))
# Relief der echten Muskeln: Abstand zur Anatomie ohne die groben Unterschiede
VF=np.concatenate(VV); 
rel=np.zeros(len(PB)); ok=np.zeros(len(PB))
for i,(p,n) in enumerate(zip(PQ,NB)):
    if own[i]<0: continue
    h=MB.ray_cast(Vector(p+n*.03),Vector(-n),.08)
    if h[0] is not None: rel[i]=.03-h[3]; ok[i]=1
def hp(r,o,a,b):
    lo=smooth(r*o,b)/np.maximum(smooth(o,b),1e-3); hi=smooth(r*o,a)/np.maximum(smooth(o,a),1e-3); return np.clip(hi-lo,-.006,.006)*np.clip(smooth(o,b)*1.6-.6,0,1)
relief=hp(rel,ok,5,70)
# Bauchmuskeln in Feldern
ab=np.zeros(len(PB)); lines=(1.00,1.065,1.125,1.185,1.25)
for a_z,b_z in zip(lines[:-1],lines[1:]):
    for s in(1,-1):
        u=np.clip(1-np.abs((s*x-.036)/.034)**4,0,1)*np.clip(1-np.abs((z-(a_z+b_z)/2)/((b_z-a_z)/2))**4,0,1); ab+=u*(NB[:,1]<-.2)*(y<0)*(own==len(GR))
ab=smooth(ab,6)
hands=wB[:,[SEG.index(k+s) for s in 'LR' for k in('hand','f1','f2','ft','toe')]].sum(1); keep=np.clip(1-hands*1.5-wB[:,1]*1.5,0,1)
D_=(add_+relief*1.5+ab*.009-.002*(own==len(GR)))*keep
PH=PB+NB*D_[:,None]; NH=vnorm(PH); NH*=np.sign((NH*NB).sum(1)).mean() and 1
if NH[PH[:,2].argmax()][2]<0: NH=-NH
# Faserkoordinaten vom nächsten Muskelpunkt
fa=[];
for ob in objs:
    g=next((i for i,(_,rx) in enumerate(GR) if re.search(rx,ob.name,re.I)),-1)
    if g<0: continue
    b_=np.zeros(len(ob.data.vertices)*3,np.float32); q_=ob.data.attributes.get('fib'); q_ and q_.data.foreach_get('vector',b_); fa.append(b_.reshape(-1,3))

# ---------- Finger um einen Griff schließen ----------
def rotm(ax,d):
    ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); a=math.radians(d); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def fist(P,amts):
    P=P.copy()
    for s,sg in(('L',1),('R',-1)):
        amt=amts[0 if s=='L' else 1]
        M,c=MAPS['hand'+s]; jp=lambda n:M@JM[n]+c
        k2,k5=jp(f'finger2-1.{s}____head'),jp(f'finger5-1.{s}____head'); lat=k5-k2; wr=jp(f'wrist.{s}____head'); fwd=(k2+k5)/2-wr
        chain=[jp(f'finger3-{b}.{s}____head') for b in(1,2,3)]+[jp(f'finger3-3.{s}____tail')]
        bend=np.cross(chain[1]-chain[0],chain[3]-chain[2]); ax=lat if bend@lat>0 else -lat; pn=np.cross(ax,fwd)  # Richtung der Handfläche
        for a in range(1,6):
            T=np.eye(3); t=np.zeros(3); base=P.copy(); acc=[]
            for b,d in zip((1,2,3),(62,88,52) if a>1 else (18,30,40)):
                h=jp(f'finger{a}-{b}.{s}____head'); axx=ax
                if a==1: d1=jp(f'finger1-3.{s}____tail')-jp(f'finger1-1.{s}____head'); axx=np.cross(d1,(pn/np.linalg.norm(pn)*.6-lat/np.linalg.norm(lat)*-.6))
                Rl=rotm(axx,d*amt); T2=T@Rl; t2=T@(h-Rl@h)+t; T,t=T2,t2; acc.append((T,t))
            w=EXd[:,[FB.index(f'finger{a}-{b}.{s}') for b in(1,2,3)]]
            for k in range(3): P+=(base@acc[k][0].T+acc[k][1]-base)*w[:,k][:,None]
    return P
