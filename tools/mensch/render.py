# ---------- Haltung: je Abschnitt eine Drehung aus der Anatomie-Figur ----------
def ring(c,ax,r=.02):
    ax=ax/np.linalg.norm(ax); u=np.cross(ax,[0,1,0]) if abs(ax[1])<.9 else np.cross(ax,[1,0,0]); u/=np.linalg.norm(u); v=np.cross(ax,u); return np.array([c+u*r,c-u*r,c+v*r,c-v*r])
RINGS=[]                                               # (Abschnitt, Lage, Punkte, Klasse)
for zc in(.93,1.02,1.09,1.16,1.26): RINGS.append(('torso',zc,ring(np.array([0,.02,zc]),np.array([0,0,1.]),.015),'body'))
RINGS.append(('head',0,ring(np.array([0,.0,1.62]),np.array([0,0,1.]),.04),'head'))
for s,sg in(('L',1),('R',-1)):
    j=JN[sg]; u=j['E']-j['S']; f=j['W']-j['E']; fn=f/np.linalg.norm(f)
    RINGS.append(('ua'+s,0,ring(j['S']+u*.55,u),'arm'))
    for t in(.18,.45,.72,.97): RINGS.append(('fa'+s,t,ring(j['E']+f*t,f,.012),'arm'))
    RINGS.append(('hand'+s,0,ring(j['W']+fn*.055,f,.012),'arm')); RINGS.append(('f1'+s,0,ring(j['W']+fn*.105,f,.004),'arm')); RINGS.append(('f2'+s,0,ring(j['W']+fn*.15,f,.004),'arm'))
    t_=j['K']-j['H']; k_=j['A']-j['K']; RINGS.append(('th'+s,0,ring(j['H']+t_*.6,t_),'femur')); RINGS.append(('sh'+s,0,ring(j['K']+k_*.5,k_),'femur'))
    RINGS.append(('ft'+s,0,ring(np.array([j['A'][0],(j['A'][1]+j['ball'])/2,.03]),np.array([0,1.,0]),.01),'femur')); RINGS.append(('toe'+s,0,ring(np.array([j['A'][0],j['ball']-.04,.012]),np.array([0,1.,0]),.006),'femur'))
RW=[rig.weights(p,c) for _,_,p,c in RINGS]
for (n,_,p,c),w in zip(RINGS,RW):                       # Finger zählen voll, auch der Daumen darf nicht zurückbleiben
    for sg,s in((1,'L'),(-1,'R')):
        if n in('f1'+s,'f2'+s): w[sg]['f1']=np.ones(4)
        if n=='f2'+s: w[sg]['f2']=np.ones(4)
def kabsch(P,Q):
    a=np.array([(P[0]-P[1]),(P[2]-P[3])]); b=np.array([(Q[0]-Q[1]),(Q[2]-Q[3])])
    f=lambda m:(lambda e1,e2:np.stack([e1,e2,np.cross(e1,e2)],1))(m[0]/np.linalg.norm(m[0]),(m[1]-m[0]*(m[0]@m[1])/(m[0]@m[0]))/np.linalg.norm(m[1]-m[0]*(m[0]@m[1])/(m[0]@m[0])))
    R=f(b)@f(a).T; return R,Q.mean(0)-R@P.mean(0)
def ringweights(P,w):
    o=np.zeros((len(P),len(RINGS)+2)); idx={}
    for k,(n,_,_,_) in enumerate(RINGS): idx.setdefault(n,[]).append(k)
    for k,n in enumerate(SEG):
        if n.startswith('clav'): o[:,len(RINGS)+(0 if n[-1]=='L' else 1)]+=w[:,k]; continue
        I=idx['hand'+n[-1]] if n[:2] in('f1','f2') else idx[n]
        if len(I)==1: o[:,I[0]]+=w[:,k]; continue
        if n=='torso': t=P[:,2]; ps=[RINGS[i][1] for i in I]
        else: j=JN[1 if n[-1]=='L' else -1]; f=j['W']-j['E']; t=(P-j['E'])@f/(f@f); ps=[RINGS[i][1] for i in I]
        t=np.clip(t,ps[0],ps[-1]); q=np.clip(np.searchsorted(ps,t)-1,0,len(ps)-2); ps=np.array(ps); a=(t-ps[q])/(ps[q+1]-ps[q])
        for i in range(len(I)): o[:,I[i]]+=w[:,k]*(np.where(q==i,1-a,0)+np.where(q+1==i,a,0))
    return o
NR=[n for n,_,_,_ in RINGS]; PARENT=[]
for k,n in enumerate(NR):
    if k==0: PARENT.append(None)
    elif n in('torso','head'): PARENT.append(k-1)
    elif n[:2]=='ua': PARENT.append(4)
    elif n[:2]=='th': PARENT.append(0)
    else: PARENT.append(k-1)
PARENT+=[4,4]
def r2q(R):
    from mathutils import Matrix
    q=Matrix(R.tolist()).to_quaternion(); return np.array([q.w,q.x,q.y,q.z])
def qmul(a,b): w,x,y,z=np.moveaxis(a,-1,0); W,X,Y,Z=np.moveaxis(b,-1,0); return np.stack([w*W-x*X-y*Y-z*Z,w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W],-1)
def dq(T):
    out=[]
    for R,t in T: q=r2q(R); out.append(np.concatenate([q,.5*qmul(np.array([0,*t]),q)]))
    return np.array(out)
def transforms(q):
    T=[kabsch(p,rig.pose(p,w,q)) for (_,_,p,_),w in zip(RINGS,RW)]; top=T[4]
    for s,sg in(('L',1),('R',-1)):                       # Schultergürtel folgt dem Rumpf und hebt sich mit dem Arm
        j=JN[sg]; w=rig.weights(j['S'][None],'arm'); a=rig.pose(j['S'][None],w,q)[0]; b=top[0]@j['S']+top[1]; T.append((top[0],top[1]+(a-b)*.6))
    return T
def deform(P,W,T):
    D=dq(T)                                               # Vorzeichen vom Rumpf nach außen durchreichen, sonst knickt die Haut
    for k,pa in enumerate(PARENT):
        if pa is not None and D[k,:4]@D[pa,:4]<0: D[k]*=-1
    B=W@D; n=np.linalg.norm(B[:,:4],axis=1)[:,None]; B=B/n; r,d=B[:,:4],B[:,4:]
    v=P; w=r[:,:1]; u=r[:,1:]; c=np.cross(u,v)+w*v; o=v+2*np.cross(u,c); t=2*(w*d[:,1:]-d[:,:1]*u+np.cross(u,d[:,1:])); return o+t
# Stützhände liegen flach auf dem Boden (oder der Bank), auch wenn das Handgelenk etwas höher steht
SOHLE=.010; AUFLAGE=[]
FLACH={'pushup','pike_pushup','sprawl_iv','burpee_iv','mob_cat_cow','bird_dog','mob_t_spine','mob_lunge_rot','three_point_start','mob_90_90','plank','glute_bridge','glute_bridge_single','side_plank','row_db','office_calf'}
def aufsetzen(d,sh):
    """Was von einer Stützhand noch unter der Fläche läge, liegt auf ihr auf"""
    while AUFLAGE:
        s,z=AUFLAGE.pop(); h=(wB[:,[SEG.index(k+s) for k in('hand','f1','f2')]].sum(1)>.5); d[0][h,2]=np.maximum(d[0][h,2],z+sh[2]+.002*np.clip(NB[h]@PALM[s]<0,0,1))
    return d
def flat_hands(mid,T,sh,props):
    if mid not in FLACH: return T
    from mathutils import Matrix
    T=list(T); P0,W0=PARTS[0][0],PARTS[0][2]; arm=wB[:,[SEG.index(k+s) for s in 'LR' for k in('ua','fa','hand','f1','f2')]].sum(1)<.05
    floor=(deform(PH[arm],W0[arm],T)+sh)[:,2].min()-SOHLE; tu=T[4][0]@np.array([0,0,1.])
    for s,sg in(('L',1),('R',-1)):
        if mid=='row_db':
            if sg==-1: continue
            c,z=props['box'][0]; fl_=c[2]+z[2]/2
        else: fl_=floor if mid!='office_calf' else max(c[2]+z[2]/2 for c,z in props['box'])
        k=NR.index('hand'+s); R,t=T[k]; W=JN[sg]['W']; w_=R@W+t; h=w_[2]+sh[2]-fl_; a=1-ss(.13,.24,np.float64(h))
        if a<=0: continue
        f0=ROLL[s][1]; d=R@f0; fw=np.array([tu[0],tu[1],0.]); fw/=max(np.linalg.norm(fw),1e-6); hz=np.array([d[0],d[1],0.])
        v=fw*.35+hz if mid not in('mob_90_90',) else hz; v=v+np.array([0,0,0]); v/=np.linalg.norm(v)
        si=min(max((h-.035)/.12,0),.85); d1=v*math.sqrt(1-si*si)-np.array([0,0,si])
        n0=PALM[s]; n1=np.array([0,0,-1.]); n1=n1-d1*(n1@d1); n1/=np.linalg.norm(n1)
        F=lambda x,y:np.stack([x,y,np.cross(x,y)],1); R1=F(d1,n1)@F(f0,n0).T
        q=Matrix(R.tolist()).to_quaternion().slerp(Matrix(R1.tolist()).to_quaternion(),float(a)); R2=np.array(q.to_matrix()); T[k]=(R2,w_-R2@W)
        AUFLAGE.append((s,fl_-sh[2]))
        print('FLACH',mid,s,round(float(h),3),round(float(a),2))
    return T
# ---------- Materialien ----------
def img(f,cs='sRGB'):
    i=bpy.data.images.load(AS+'textures/'+f,check_existing=True); i.colorspace_settings.name=cs; return i
def nmat(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes['Principled BSDF']
def tex(N,f): t=N.new('ShaderNodeTexImage'); t.image=img(f); return t
def mx(N,L,f,a,c,mode='MIX'):
    x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type=mode
    for s,v in((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],c)):
        if hasattr(v,'node'): L.new(v,s)
        elif isinstance(v,tuple): s.default_value=(*v,1)
        else: s.default_value=v
    return x.outputs[2]
O=json.loads(os.environ.get('MENSCH','{}'))
m,N,L,b=nmat('menschhaut'); col=mx(N,L,O.get('dunkel',FG['haut'][2]),tex(N,FG['haut'][0]).outputs[0],tex(N,FG['haut'][1]).outputs[0])
at=N.new('ShaderNodeAttribute'); at.attribute_name='aktiv'; fb=N.new('ShaderNodeAttribute'); fb.attribute_name='faser'; nf=N.new('ShaderNodeTexNoise'); nf.inputs['Scale'].default_value=.35; nf.inputs['Detail'].default_value=2; L.new(fb.outputs['Vector'],nf.inputs[0])
hot=mx(N,L,nf.outputs[0],(.30,.022,.010),(.66,.095,.035)); hot=mx(N,L,O.get('rot',.66),col,hot); L.new(mx(N,L,at.outputs['Fac'],col,hot),b.inputs['Base Color'])
b.inputs['Roughness'].default_value=.53; b.inputs['Specular IOR Level'].default_value=.42; b.inputs['Coat Weight'].default_value=.03; b.inputs['Coat Roughness'].default_value=.35; b.inputs['Subsurface Weight'].default_value=.10; b.inputs['Subsurface Radius'].default_value=(.010,.004,.002); b.inputs['Subsurface Scale'].default_value=1
uvn=N.new('ShaderNodeUVMap'); no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=1000; no.inputs['Detail'].default_value=4; L.new(uvn.outputs[0],no.inputs[0]); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.0008; L.new(no.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
me.materials.clear(); me.materials.append(m)
me.attributes.new('aktiv','FLOAT','POINT'); me.attributes.new('faser','FLOAT_VECTOR','POINT')
fp=np.concatenate(fa); kd=KDTree(len(VF[::3]))
for i,v in enumerate(VF[::3]): kd.insert(v,i)
kd.balance(); fx=np.array([fp[::3][kd.find(Vector(p))[1]] if own[i]>=0 else (0,0,0) for i,p in enumerate(PQ)]); me.attributes['faser'].data.foreach_set('vector',fx.astype(np.float32).ravel())
PARTS=[(body,PH,ringweights(PB,wB))]
def part(f,t,rough,lev=0,alpha=True,tint=None):
    ob,P,w=build_mesh(f,'proxies/'+f+'.pack',lev); m,N,L,b=nmat(f); tt=tex(N,t); c=tt.outputs[0]
    if tint: c=mx(N,L,1.,c,tint,'MULTIPLY')
    L.new(c,b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.12 if 'hair' in f else .5
    if alpha: L.new(tt.outputs[1],b.inputs['Alpha'])
    ob.data.materials.clear(); ob.data.materials.append(m); PARTS.append((ob,P,ringweights(P,w))); return ob
part('eyes_high-poly','eyes_brown.png',.08,1,True); part('eyebrows_eyebrow001','eyebrows_eyebrow001.png',.8,0,True,(.3,.25,.22)); part('eyelashes_eyelashes01','eyelashes_eyelashes01.png',.8)
if O.get('haar',FG['haar'])!='none': part('hair_'+O.get('haar',FG['haar']),f"hair_{O.get('haar',FG['haar'])}.png",.85,0,True,(.16,.115,.095))
# ---------- Kleidung: Haut in einem Bereich, etwas abgehoben. feld(P)>0 ist innen, der Rand wird genau auf 0 gezogen ----------
arm_=wB[:,[SEG.index(k+s) for s in 'LR' for k in('ua','fa','hand','f1','f2')]].sum(1); KLEIDER=[]
def luecken(fc,n=6000):
    """Kleine Löcher im Stoff schließen: Flächen, die ganz vom Stoff umschlossen sind"""
    key=lambda f: {tuple(k) for k in np.sort(f,1)}
    drin=key(fc); rest=np.array([f for f in QB if tuple(sorted(f)) not in drin]); p=np.arange(len(PB))
    while True:
        a=p[rest].min(1); alt=p.copy(); np.minimum.at(p,rest.ravel(),np.repeat(a,rest.shape[1])); p=p[p]
        if (p==alt).all(): break
    r=p[rest[:,0]]; k,c=np.unique(r,return_counts=True); return np.concatenate([fc,rest[np.isin(r,k[c<n])]])
def saum_glatt(q,F,rand,innen):
    """Rand als weiche Linie, darunter gespannter Stoff statt durchgedrückter Körperform"""
    e=np.concatenate([F[:,[i,(i+1)%F.shape[1]]] for i in range(F.shape[1])]); e.sort(1); e,c=np.unique(e,axis=0,return_counts=True); R=e[c==1]; am=np.zeros(len(q),bool); am[R]=True
    def lauf(q,E,wo,n):
        g=np.maximum(np.bincount(E.ravel(),minlength=len(q)),1)[:,None]
        for _ in range(n):
            m=np.zeros_like(q); np.add.at(m,E[:,0],q[E[:,1]]); np.add.at(m,E[:,1],q[E[:,0]]); q=np.where(wo[:,None],.5*q+.5*m/g,q)
        return q
    return lauf(lauf(q,R,am,rand),e,~am,innen)
def kleid(name,feld,weite,zug,glatt,dicke,form=None,spannung=0):
    global PH
    d=feld(PB)
    inn=(d>0)&(arm_<.35)
    fc=QB[inn[QB].any(1)&(arm_[QB]<.6).all(1)&(d[QB]>(-.006 if spannung else -.02)).all(1)]; fc=luecken(fc) if spannung else fc; u=np.unique(fc); mp=-np.ones(len(PB),int); mp[u]=np.arange(len(u))
    sP=smooth(PB+NB*(np.minimum(add_,.006)*keep)[:,None],glatt); sN=smooth(NB,max(3,min(glatt//2,30))); sN/=np.linalg.norm(sN,axis=1)[:,None]
    pos=sP+sN*(smooth(np.maximum(np.einsum('ij,ij->i',PH-sP,sN),0),0 if glatt<40 else 140)+weite+zug*np.clip((.86-PB[:,2])/.16,0,1))[:,None]; q=(pos if form is None else form)[u]
    for _ in range(4):
        f0=feld(q); g=np.stack([(feld(q+e)-f0)/1e-4 for e in np.eye(3)*1e-4],1); st=np.minimum(f0,0)/np.maximum((g*g).sum(1),.05); q=q-g*np.clip(st,-.006,0)[:,None]
    if spannung:
        q=saum_glatt(q,mp[fc],60,spannung)
        for sg in(1,-1):                                                # Sporttop: gleichmäßig gewölbt, ohne Spitze
            c=np.where((q[:,0]*sg>.03)&(q[:,2]>1.18)&(q[:,2]<1.33)&(q[:,1]<0))[0]
            if not len(c): continue
            s0=q[c[np.argmin(q[c,1])]]; r=np.hypot(q[:,0]-s0[0],q[:,2]-s0[2]); vorn=q[:,1]<s0[1]+.06
            A_=lambda k:np.stack([np.ones(len(k)),q[k,0]-s0[0],q[k,2]-s0[2],(q[k,0]-s0[0])**2,(q[k,2]-s0[2])**2,(q[k,0]-s0[0])*(q[k,2]-s0[2])],1)
            ring_=np.where(vorn&(r>.026)&(r<.055))[0]; k=np.where(vorn&(r<.05))[0]; f=np.linalg.lstsq(A_(ring_),q[ring_,1],rcond=None)[0]; g=1-ss(.026,.05,r[k]); q[k,1]=q[k,1]*(1-g)+(A_(k)@f)*g
    hm=bpy.data.meshes.new(name); hm.from_pydata(q.tolist(),[],mp[fc].tolist()); hm.polygons.foreach_set('use_smooth',[True]*len(hm.polygons)); ob=bpy.data.objects.new(name,hm); sc.collection.objects.link(ob); s_=ob.modifiers.new('d','SOLIDIFY'); s_.thickness=dicke; s_.offset=-1
    m,N,L,b=nmat(name); at=N.new('ShaderNodeAttribute'); at.attribute_name='aktiv'; L.new(mx(N,L,at.outputs['Fac'],(.022,.019,.018),STOFFROT),b.inputs['Base Color']); b.inputs['Roughness'].default_value=.72; b.inputs['Sheen Weight'].default_value=.12
    hm.materials.append(m); hm.attributes.new('aktiv','FLOAT','POINT'); PARTS.append((ob,q,ringweights(PB,wB)[u])); KLEIDER.append((hm,u)); PH=PH-NB*(np.clip(d/.02,0,1)*inn*(.014 if spannung else .004 if form is None else .012))[:,None]; return m,N,L,b,hm,u
def schuhe():
    """Schlichter Sportschuh: Querschnitte entlang des Fußes, darunter eine helle Sohle"""
    global PH
    foot=wB[:,[SEG.index(k+s) for s in 'LR' for k in('ft','toe')]].sum(1); kd=KDTree(len(PB))
    for i,v in enumerate(PB): kd.insert(v,i)
    kd.balance(); V=[];F=[];M=[];T=[]; nt,na=90,40; glatt=lambda q:np.convolve(np.pad(q,6,mode='edge'),np.ones(13)/13,'valid')
    for sg in(1,-1):
        P=PB[(PB[:,0]*sg>0)&(foot>.3)&(PB[:,2]<.10)]; z0=P[:,2].min()-.010; y1,y0=P[:,1].max()+.012,P[:,1].min()-.014; t=np.linspace(0,1,nt); y=y1+(y0-y1)*t
        lo=[];hi=[];h=[]
        for yy in y:
            q=P[np.abs(P[:,1]-np.clip(yy,y0+.03,y1-.025))<.012]; lo.append(q[:,0].min()); hi.append(q[:,0].max()); h.append(q[:,2].max())
        lo,hi,h=(glatt(glatt(np.array(k))) for k in(lo,hi,h)); cx,w=(lo+hi)/2,(hi-lo)/2+.005; h=np.maximum(np.minimum(h,.098)+.007-z0,.052); e=np.clip(1-np.abs(2*t-1)**5,0,1)**(1/2.4); eh=np.clip(1-np.abs(2*t-1)**9,0,1)**.5
        for sole in(0,1):
            o=len(V); a=np.linspace(0,np.pi,na) if not sole else np.linspace(0,2*np.pi,na)
            for i in range(nt):
                c_,s_=np.cos(a),np.sin(a); ww=w[i]*e[i]
                if sole: x=cx[i]+np.sign(c_)*np.abs(c_)**.35*(ww+.006*e[i]); zz=z0+.0135+np.sign(s_)*np.abs(s_)**.35*.0135+.010*max(0,(t[i]-.75)/.25)**2
                else: x=cx[i]+np.sign(c_)*np.abs(c_)**.75*ww; zz=z0+.016+np.abs(s_)**.62*(h[i]-.016)*eh[i]
                V+=[(x[k],y[i],zz[k]) for k in range(na)]
                M+=[1. if sole else .55*float(.40<t[i]<.66 and abs(c_[k])<.34 and (t[i]-.40)*nt%6<2.2) for k in range(na)]
            F+=[(o+i*na+k,o+i*na+k+1,o+(i+1)*na+k+1,o+(i+1)*na+k) for i in range(nt-1) for k in range(na-1)]
    V=np.array(V); hm=bpy.data.meshes.new('schuh'); hm.from_pydata(V.tolist(),[],F); hm.polygons.foreach_set('use_smooth',[True]*len(F)); ob=bpy.data.objects.new('schuh',hm); sc.collection.objects.link(ob)
    m,N,L,b=nmat('schuh'); hm.attributes.new('sohle','FLOAT','POINT').data.foreach_set('value',np.array(M,np.float32)); a_=N.new('ShaderNodeAttribute'); a_.attribute_name='sohle'
    L.new(mx(N,L,a_.outputs['Fac'],(.018,.015,.014),(.42,.36,.29)),b.inputs['Base Color']); b.inputs['Roughness'].default_value=.65; hm.materials.append(m)
    near=np.array([kd.find(Vector((v[0],v[1],max(v[2],.02))))[1] for v in V]); PARTS.append((ob,V,ringweights(PB,wB)[near])); PH=PH-NB*(np.clip((.10-PB[:,2])/.03,0,1)*(foot>.1)*.004)[:,None]
STOFFROT=(.20,.040,.022); HO=FG['hose']; hem=O.get('saum',HO['saum'])
schuhe()
kleid('hose',lambda P: np.minimum(P[:,2]-hem,HO['bund']+.02*ss(-.03,.05,P[:,1])-P[:,2]),HO['weite'],HO['zug'],HO['glatt'],.004 if HO['zug'] else .002)
if FG['oberteil']:
    def top_(P):
        x,y,z=np.abs(P[:,0]),P[:,1],P[:,2]; v=ss(-.02,.06,y)                 # 0 vorn, 1 hinten
        aus=1.335+np.maximum(0,(x-.030)/.03)**2*.10                       # Ausschnitt vorn
        rue=1.345+np.maximum(0,(x-.018)/.034)**2*.10
        hals=aus*(1-v)+rue*v; seite=.150-.062*np.clip((z-1.30)/.12,0,1)-.018*v*np.clip((z-1.30)/.10,0,1)  # Träger werden nach oben schmal
        return np.minimum(np.minimum(z-1.175,np.minimum(hals,1.50)-z),seite+2*np.maximum(0,1.28-z)-x)
    kleid('top',top_,.0065,0,140,.002,spannung=260)
for ob in objs: ob.hide_render=True
# ---------- Bilder ----------
MEHR={'abdominals':['abdominals','obliques'],'trapezius_rhomboids':['trapezius_rhomboids','infra'],'hip_mobility':['hip_flexors','gluteals'],'spine_mobility':['erector_spinae']}
info={}
os.makedirs(CFG['dir'],exist_ok=True)
sc.view_settings.look='AgX - Medium High Contrast'; sc.cycles.transparent_max_bounces=12; sc.cycles.max_bounces=4
if 'karte' in CFG: exec(open(MENSCHDIR+'karte.py').read()); karte(CFG['karte'],A.w,A.h); sys.exit()
for mid in CFG['only']:
    m=dict(moves[mid],mid=mid); ids=O.get('mus') or m['mus'].get(mid,[]); act=np.zeros(len(PB))
    for i in ids:
        for g in MEHR.get(i,[i]):
            if g in names: act=np.maximum(act,np.clip((smooth(own==names.index(g),5)-.35)/.3,0,1))
    zP=PB[:,2]; aX=np.abs(PB[:,0]); hin=(NB[:,1]>0)&(armw==0)  # Rückenstrecker und Gesäß sind im Datensatz teils verdeckt
    if {'erector_spinae','spine_mobility'}&set(ids): act=np.maximum(act,smooth(hin&(zP>.98)&(zP<1.40)&(aX<.035+.045*np.clip((1.24-zP)/.2,0,1)),10))
    if {'gluteals','hip_mobility'}&set(ids): act=np.maximum(act,smooth(hin&(zP>.815)&(zP<1.03)&(aX<.2),10))
    if 'full_body' in ids: act=np.maximum(act,.6*np.clip(smooth(own>=0,10),0,1))
    act*=keep
    if 'neck' in ids: act=np.maximum(act,smooth((zP>1.45)&(zP<1.575)&(aX<.10)&~((NB[:,1]<-.1)&(zP>1.545)),8))
    me.attributes['aktiv'].data.foreach_set('value',act.astype(np.float32)); [h_.attributes['aktiv'].data.foreach_set('value',(act[u_]*.8).astype(np.float32)) for h_,u_ in KLEIDER]
    built=[(lambda b_:(b_[0],b_[1],b_[2]))(build(m,t)) for t in CFG['frames']]; bpy.context.view_layer.update()
    right=np.array(cam.matrix_world.to_3x3()@Vector((1,0,0))); upv=np.array(cam.matrix_world.to_3x3()@Vector((0,1,0))); bk=np.array(cam.matrix_world.to_3x3()@Vector((0,0,1)))
    pz=built[0][2]; em=EIGEN.get(mid,{}); hold=1. if any(k in pz for k in('bar','db','rack','dbv','kb')) or pz.get('cyl') or (pz.get('line') and mid!='pallof') or mid=='shadow_rounds' else .22
    if em.get('boden') or m.get('boden') or m['a'].get('boden'): hold=0.
    am=(0. if 'db' in pz and len(pz['db'])==1 else hold,hold); PARTS[0]=(body,fist(PH,am),PARTS[0][2]); DP=[(lambda T:aufsetzen([deform(P,W,T)+sh for _,P,W in PARTS],sh))(flat_hands(mid,transforms(q),sh,p_)) for q,sh,p_ in built]
    al=np.concatenate([np.concatenate([x_[::9] for x_ in d_]+prop_points(p_)) for d_,(_,_,p_) in zip(DP,built)]); x0,x1=(al@right).min()-.04,(al@right).max()+.04; y0,y1=(al@upv).min()-.04,(al@upv).max()+.04
    if 'zoom' in O: h_=y1-y0; y0=y1-h_*O['zoom']
    wd,hg=x1-x0,y1-y0; px=CFG.get('px',400)/max(hg,wd*.72); sc.render.resolution_x=round(wd*px/2)*2; sc.render.resolution_y=round(hg*px/2)*2; cd.ortho_scale=hg; cam.location=Vector(right*(x0+x1)/2+upv*(y0+y1)/2+bk*6)
    for i,((q,sh,props),d_) in enumerate(zip(built,DP)):
        for (ob,_,_),v in zip(PARTS,d_): ob.data.vertices.foreach_set('co',v.astype(np.float32).ravel()); ob.data.update()
        make_props(props,first=i==0); sc.render.filepath=os.path.join(CFG['dir'],f'{mid}_{i:02d}.png'); bpy.ops.render.render(write_still=True)
    clear_props()
